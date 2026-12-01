import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { DB } from '../db';
import { getConsents, getUser, getUserData, nowIso, audit } from '../db';
import type { AuthedRequest } from '../auth';
import { HttpError, asyncHandler, uuid, validate } from '../http';
import { buildContext, getSuggestions, getAnalysis, chatReply, recognizeMeal, sinceDate } from '../ai/engine';
import { AIProviderError, geminiEnabled } from '../ai/gemini';
import { AI_DISCLAIMER } from '../ai/guardrails';
import { chatMessageSchema } from '../../src/lib/validations';
import { config } from '../config';

const uid = (req: unknown) => (req as AuthedRequest).userId;

export function aiRoutes(db: DB) {
  const r = Router();

  // Limite por usuário autenticado para proteger a cota do provedor de IA (Quadro 10 — prevenção).
  r.use(
    rateLimit({
      windowMs: 60 * 60 * 1000,
      limit: 120,
      keyGenerator: (req) => uid(req),
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Você atingiu o limite de uso do assistente nesta hora. Tente novamente mais tarde.' },
    })
  );

  // Consentimento específico para envio de dados ao serviço de IA (LGPD art. 11, I).
  r.use((req, _res, next) => {
    if (!getConsents(db, uid(req)).ai_processing)
      return next(new HttpError(403, 'Para usar os recursos de IA, autorize o processamento por IA em Configurações › Privacidade.'));
    next();
  });

  const context = (userId: string) => {
    const user = getUser(db, userId);
    if (!user) throw new HttpError(401, 'Sessão expirada');
    return buildContext(user, getUserData(db, userId, sinceDate(15)));
  };

  const handleAiError = (err: unknown) => {
    if (err instanceof AIProviderError) throw new HttpError(err.status, err.message);
    throw err;
  };

  r.get('/status', (_req, res) => res.json({ provider: geminiEnabled() ? 'gemini' : 'local', model: geminiEnabled() ? config.geminiModel : null, disclaimer: AI_DISCLAIMER }));

  r.post(
    '/suggestions',
    asyncHandler(async (req, res) => {
      const focus = req.body?.focus === 'protein' ? 'protein' : undefined;
      const result = await getSuggestions(context(uid(req)), focus).catch(handleAiError);
      res.json({ ...result, disclaimer: AI_DISCLAIMER });
    })
  );

  r.post(
    '/analysis',
    asyncHandler(async (req, res) => {
      const result = await getAnalysis(context(uid(req))).catch(handleAiError);
      res.json({ ...result, disclaimer: AI_DISCLAIMER });
    })
  );

  /* ---------- Assistente conversacional (RF15) ---------- */
  r.get('/chat', (req, res) => {
    const rows = db.prepare('SELECT id, role, content, created_at FROM chat_messages WHERE user_id = ? ORDER BY created_at ASC, rowid ASC LIMIT 200').all(uid(req)) as any[];
    res.json({ messages: rows.map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.created_at })), retentionDays: config.chatRetentionDays, dailyLimit: config.chatDailyLimit });
  });

  r.post(
    '/chat',
    asyncHandler(async (req, res) => {
      const userId = uid(req);
      const { message } = validate(chatMessageSchema, req.body);
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const count = (db.prepare(`SELECT COUNT(*) AS n FROM chat_messages WHERE user_id = ? AND role = 'user' AND created_at >= ?`).get(userId, since) as any).n;
      if (count >= config.chatDailyLimit) throw new HttpError(429, `Limite diário de ${config.chatDailyLimit} mensagens atingido. Volte amanhã!`);
      const history = (db.prepare('SELECT role, content FROM chat_messages WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 10').all(userId) as any[]).reverse();
      const reply = await chatReply(context(userId), history, message).catch(handleAiError);
      const insert = db.prepare('INSERT INTO chat_messages (id, user_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)');
      const userMsg = { id: uuid(), role: 'user' as const, content: message, createdAt: nowIso() };
      insert.run(userMsg.id, userId, userMsg.role, userMsg.content, userMsg.createdAt);
      const botMsg = { id: uuid(), role: 'assistant' as const, content: reply!.content, createdAt: nowIso() };
      insert.run(botMsg.id, userId, botMsg.role, botMsg.content, botMsg.createdAt);
      if (reply!.guardrail) audit(db, userId, 'chat.guardrail', { type: reply!.guardrail });
      res.json({ messages: [userMsg, botMsg], provider: reply!.provider, guardrail: reply!.guardrail ?? null });
    })
  );

  r.delete('/chat', (req, res) => {
    db.prepare('DELETE FROM chat_messages WHERE user_id = ?').run(uid(req));
    audit(db, uid(req), 'chat.history_deleted');
    res.status(204).end();
  });

  /* ---------- Reconhecimento de refeição por foto (RF14) ---------- */
  const visionBody = z.object({
    image: z.string().min(100, 'Imagem inválida').max(6_000_000, 'Imagem muito grande'),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  });

  r.post(
    '/vision',
    asyncHandler(async (req, res) => {
      const userId = uid(req);
      const body = validate(visionBody, req.body);
      const base64 = body.image.replace(/^data:[^;]+;base64,/, '');
      const started = Date.now();
      const result = await recognizeMeal({ mimeType: body.mimeType, base64 }).catch(handleAiError);
      const durationMs = Date.now() - started;
      const id = uuid();
      // A imagem não é armazenada (RNF11): apenas o resultado do reconhecimento.
      db.prepare('INSERT INTO meal_recognitions (id, user_id, provider, items, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        id,
        userId,
        result!.provider,
        JSON.stringify(result!.items.map((i) => ({ label: i.label, grams: i.grams, confidence: i.confidence, foodId: i.food?.id ?? null }))),
        durationMs,
        nowIso()
      );
      res.json({ recognitionId: id, durationMs, ...result, disclaimer: 'Porções e alimentos estimados por IA: revise antes de salvar. Os nutrientes são calculados pela base TACO.' });
    })
  );

  r.post('/vision/:id/confirm', (req, res) => {
    const corrections = validate(
      z.object({
        items: z.array(z.object({ foodId: z.string().nullable(), grams: z.number(), originalLabel: z.string().nullable().optional(), edited: z.boolean() })).max(20),
      }),
      req.body
    );
    const result = db
      .prepare('UPDATE meal_recognitions SET corrections = ?, confirmed = 1 WHERE id = ? AND user_id = ?')
      .run(JSON.stringify(corrections.items), req.params.id, uid(req));
    if (!result.changes) throw new HttpError(404, 'Reconhecimento não encontrado');
    res.json({ ok: true });
  });

  r.get('/vision/stats', (req, res) => {
    const rows = db.prepare('SELECT items, corrections, confirmed, duration_ms FROM meal_recognitions WHERE user_id = ?').all(uid(req)) as any[];
    const confirmed = rows.filter((r) => r.confirmed);
    const edited = confirmed.flatMap((r) => JSON.parse(r.corrections || '[]')).filter((c: any) => c.edited).length;
    const totalItems = confirmed.flatMap((r) => JSON.parse(r.corrections || '[]')).length;
    res.json({
      recognitions: rows.length,
      confirmed: confirmed.length,
      correctedItemsPct: totalItems ? Math.round((edited / totalItems) * 100) : 0,
      avgDurationMs: rows.length ? Math.round(rows.reduce((s, r) => s + r.duration_ms, 0) / rows.length) : 0,
    });
  });

  return r;
}
