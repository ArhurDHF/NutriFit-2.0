import { Router } from 'express';
import { z } from 'zod';
import { subDays, startOfMonth, endOfMonth, parseISO } from 'date-fns';
import type { DB } from '../db';
import { getUser, getUserData, getNotificationSettings, getConsents, setConsent, audit } from '../db';
import { verifyPassword, type AuthedRequest } from '../auth';
import { HttpError, listAlerts, runAlertsForUser, validate } from '../http';
import { notificationSettingsSchema, dateKeySchema } from '../../src/lib/validations';
import { buildPeriodReport, toDateKey } from '../../src/lib/analytics';

const uid = (req: unknown) => (req as AuthedRequest).userId;

export function engagementRoutes(db: DB) {
  const r = Router();

  /* ---------- Alertas inteligentes (RF16) ---------- */
  r.get('/alerts', (req, res) => {
    const userId = uid(req);
    const created = runAlertsForUser(db, userId);
    const items = listAlerts(db, userId);
    res.json({ items, created, unread: items.filter((a) => !a.readAt).length });
  });

  r.post('/alerts/read', (req, res) => {
    const ids = validate(z.array(z.string()).max(100).optional(), req.body?.ids);
    if (ids?.length) {
      const stmt = db.prepare('UPDATE alert_events SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL');
      for (const id of ids) stmt.run(new Date().toISOString(), id, uid(req));
    } else {
      db.prepare('UPDATE alert_events SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(new Date().toISOString(), uid(req));
    }
    res.json({ ok: true });
  });

  r.get('/notifications/settings', (req, res) => res.json(getNotificationSettings(db, uid(req))));

  r.put('/notifications/settings', (req, res) => {
    const s = validate(notificationSettingsSchema, req.body);
    db.prepare('INSERT INTO notification_settings (user_id, settings) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET settings = excluded.settings').run(
      uid(req),
      JSON.stringify(s)
    );
    res.json(s);
  });

  /* ---------- Relatório do período (RF17) ---------- */
  r.get('/reports', (req, res) => {
    const userId = uid(req);
    const user = getUser(db, userId)!;
    const period = req.query.period === 'month' ? 'month' : req.query.period === 'custom' ? 'custom' : 'week';
    const now = new Date();
    let from: Date;
    let to: Date;
    if (period === 'custom') {
      from = parseISO(validate(dateKeySchema, req.query.from));
      to = parseISO(validate(dateKeySchema, req.query.to));
      if (from > to) throw new HttpError(400, 'Data inicial deve ser anterior à final');
      if ((to.getTime() - from.getTime()) / 86400000 > 366) throw new HttpError(400, 'Período máximo de 1 ano');
    } else if (period === 'month') {
      const ref = req.query.ref ? parseISO(validate(dateKeySchema, req.query.ref)) : now;
      from = startOfMonth(ref);
      to = endOfMonth(ref) > now ? now : endOfMonth(ref);
    } else {
      to = now;
      from = subDays(now, 6);
    }
    const data = getUserData(db, userId, toDateKey(subDays(from, 40)));
    const report = buildPeriodReport(data.meals, data.activities, data.dailyLogs, user.goals, from, to);
    res.json({
      period,
      generatedAt: now.toISOString(),
      profile: { fullName: user.fullName, height: user.height, targetWeight: user.targetWeight, activityLevel: user.activityLevel },
      goals: user.goals,
      report,
    });
  });

  /* ---------- Privacidade e direitos do titular (RF13, LGPD art. 18) ---------- */
  r.get('/privacy/consents', (req, res) => {
    const rows = db.prepare('SELECT type, granted, created_at FROM consents WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(uid(req)) as any[];
    res.json({ current: getConsents(db, uid(req)), history: rows.map((r) => ({ type: r.type, granted: !!r.granted, createdAt: r.created_at })) });
  });

  r.put('/privacy/consents', (req, res) => {
    const body = validate(z.object({ type: z.enum(['ai_processing', 'health_data']), granted: z.boolean() }), req.body);
    if (body.type === 'health_data' && !body.granted) {
      throw new HttpError(400, 'Sem o consentimento para dados de saúde não é possível manter a conta ativa. Para revogá-lo, exclua sua conta.');
    }
    setConsent(db, uid(req), body.type, body.granted);
    audit(db, uid(req), body.granted ? 'consent.granted' : 'consent.revoked', { type: body.type });
    res.json({ current: getConsents(db, uid(req)) });
  });

  r.get('/privacy/export', (req, res) => {
    const userId = uid(req);
    const user = getUser(db, userId);
    const data = getUserData(db, userId);
    const q = (sql: string) => db.prepare(sql).all(userId);
    audit(db, userId, 'privacy.export');
    res.setHeader('Content-Disposition', `attachment; filename="nutrifit-dados-${toDateKey(new Date())}.json"`);
    res.json({
      exportedAt: new Date().toISOString(),
      notice: 'Exportação dos seus dados pessoais conforme o art. 18 da LGPD.',
      user,
      consents: q('SELECT type, granted, created_at FROM consents WHERE user_id = ? ORDER BY id'),
      ...data,
      chatMessages: q('SELECT role, content, created_at FROM chat_messages WHERE user_id = ? ORDER BY created_at'),
      notificationSettings: getNotificationSettings(db, userId),
      alertEvents: q('SELECT type, title, body, created_at, read_at FROM alert_events WHERE user_id = ? ORDER BY created_at'),
      mealRecognitions: q('SELECT provider, items, corrections, confirmed, created_at FROM meal_recognitions WHERE user_id = ? ORDER BY created_at'),
      auditLog: q('SELECT action, created_at FROM audit_log WHERE user_id = ? ORDER BY id'),
    });
  });

  r.delete('/privacy/account', (req, res) => {
    const userId = uid(req);
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as any;
    if (!row || !verifyPassword(String(req.body?.password || ''), row.password_hash)) throw new HttpError(400, 'Senha incorreta');
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    db.prepare('UPDATE audit_log SET user_id = NULL WHERE user_id = ?').run(userId);
    audit(db, null, 'account.deleted');
    res.status(204).end();
  });

  r.get('/privacy/summary', (req, res) => {
    const userId = uid(req);
    const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(userId) as any).n as number;
    res.json({
      consents: getConsents(db, userId),
      counts: {
        meals: count('meals'),
        activities: count('activity_logs'),
        dailyLogs: count('daily_logs'),
        chatMessages: count('chat_messages'),
        alerts: count('alert_events'),
        recognitions: count('meal_recognitions'),
      },
    });
  });

  return r;
}
