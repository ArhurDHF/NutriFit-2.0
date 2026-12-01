import { Router } from 'express';
import type { DB } from '../db';
import { audit, getConsents, getUser, nowIso, setConsent } from '../db';
import { hashPassword, verifyPassword, signToken, requireAuth, type AuthedRequest } from '../auth';
import { HttpError, uuid, validate } from '../http';
import { loginSchema, registerSchema } from '../../src/lib/validations';
import { DEFAULT_GOALS } from '../../src/lib/analytics';

export function authRoutes(db: DB) {
  const r = Router();

  r.post('/register', (req, res) => {
    const data = validate(registerSchema, req.body);
    const email = data.email.toLowerCase();
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'Este e-mail já está cadastrado');
    const id = uuid();
    const now = nowIso();
    db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, birth_date, goals, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, email, hashPassword(data.password), data.fullName, data.birthDate, JSON.stringify(DEFAULT_GOALS), now, now);
    setConsent(db, id, 'terms', true);
    setConsent(db, id, 'health_data', true);
    setConsent(db, id, 'ai_processing', data.consents.ai_processing);
    audit(db, id, 'account.created', { consents: data.consents });
    res.status(201).json({ token: signToken(id), user: getUser(db, id), consents: getConsents(db, id) });
  });

  r.post('/login', (req, res) => {
    const data = validate(loginSchema, req.body);
    const row = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(data.email.toLowerCase()) as any;
    if (!row || !verifyPassword(data.password, row.password_hash)) {
      audit(db, null, 'auth.failed', { email: data.email.toLowerCase() });
      throw new HttpError(401, 'E-mail ou senha incorretos');
    }
    audit(db, row.id, 'auth.login');
    res.json({ token: signToken(row.id), user: getUser(db, row.id), consents: getConsents(db, row.id) });
  });

  r.get('/me', requireAuth, (req, res) => {
    const { userId } = req as AuthedRequest;
    const user = getUser(db, userId);
    if (!user) throw new HttpError(401, 'Sessão expirada. Entre novamente.');
    res.json({ user, consents: getConsents(db, userId) });
  });

  r.post('/change-password', requireAuth, (req, res) => {
    const { userId } = req as AuthedRequest;
    const current = String(req.body?.currentPassword || '');
    const next = validate(loginSchema.shape.password, req.body?.newPassword);
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as any;
    if (!row || !verifyPassword(current, row.password_hash)) throw new HttpError(400, 'Senha atual incorreta');
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(next), nowIso(), userId);
    audit(db, userId, 'auth.password_changed');
    res.json({ ok: true });
  });

  return r;
}
