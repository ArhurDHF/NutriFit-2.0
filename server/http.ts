import crypto from 'node:crypto';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import type { Request, Response, NextFunction } from 'express';
import { subDays } from 'date-fns';
import type { DB } from './db';
import { getUser, getUserData, getNotificationSettings, nowIso } from './db';
import { evaluateAlerts } from '../src/lib/alert-rules';
import { toDateKey } from '../src/lib/analytics';
import type { AlertEvent } from '../src/lib/types';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function validate<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const first = result.error.errors[0];
    throw new HttpError(400, first?.message || 'Dados inválidos');
  }
  return result.data;
}

export const uuid = () => crypto.randomUUID();

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError) return res.status(400).json({ error: err.errors[0]?.message || 'Dados inválidos' });
  if ((err as any)?.type === 'entity.too.large') return res.status(413).json({ error: 'Arquivo muito grande. Envie uma imagem menor.' });
  if ((err as any)?.status && (err as any).status < 500) return res.status((err as any).status).json({ error: (err as Error).message });
  console.error('[api] erro inesperado:', err);
  res.status(500).json({ error: 'Erro interno. Tente novamente.' });
}

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res, next).catch(next);

const rowToAlert = (r: any): AlertEvent => ({
  id: r.id,
  type: r.type,
  title: r.title,
  body: r.body,
  action: r.action,
  createdAt: r.created_at,
  readAt: r.read_at,
});

/** Avalia as regras de alerta do usuário e grava os novos eventos (alert_events). */
export function runAlertsForUser(db: DB, userId: string, now = new Date()): AlertEvent[] {
  const user = getUser(db, userId);
  if (!user || !user.profileCompleted) return [];
  const data = getUserData(db, userId, toDateKey(subDays(now, 21)));
  const today = toDateKey(now);
  const weekAgo = subDays(now, 7).toISOString();
  const recent = db.prepare('SELECT key, created_at FROM alert_events WHERE user_id = ? AND created_at >= ?').all(userId, weekAgo) as any[];
  const sentToday = recent.filter((r) => toDateKey(new Date(r.created_at)) === today).length;
  const candidates = evaluateAlerts({
    now,
    goals: user.goals,
    settings: getNotificationSettings(db, userId),
    ...data,
    sentKeys: new Set(recent.map((r) => r.key)),
    sentToday,
  });
  const insert = db.prepare(
    'INSERT OR IGNORE INTO alert_events (id, user_id, type, key, title, body, action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const created: AlertEvent[] = [];
  for (const c of candidates) {
    const id = uuid();
    const createdAt = nowIso();
    const r = insert.run(id, userId, c.type, c.key, c.title, c.body, c.action ?? null, createdAt);
    if (r.changes) created.push({ id, type: c.type, title: c.title, body: c.body, action: c.action ?? null, createdAt, readAt: null });
  }
  return created;
}

export function listAlerts(db: DB, userId: string, limit = 30): AlertEvent[] {
  return (db.prepare('SELECT * FROM alert_events WHERE user_id = ? ORDER BY created_at DESC LIMIT ?').all(userId, limit) as any[]).map(rowToAlert);
}
