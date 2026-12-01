import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import type { DB } from './db';
import { config } from './config';
import { requireAuth } from './auth';
import { errorHandler } from './http';
import { authRoutes } from './routes/auth';
import { recordRoutes } from './routes/records';
import { aiRoutes } from './routes/ai';
import { engagementRoutes } from './routes/engagement';
import { geminiEnabled } from './ai/gemini';

export function createApp(db: DB, opts: { rateLimit?: boolean } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://images.unsplash.com'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          connectSrc: ["'self'"],
        },
      },
    })
  );
  // Restrição de origem: somente as origens configuradas podem chamar a API.
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || config.allowedOrigins.includes(origin)),
      credentials: false,
    })
  );
  app.use(express.json({ limit: '7mb' }));

  if (opts.rateLimit !== false) {
    app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Muitas requisições. Aguarde alguns minutos.' } }));
    app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { error: 'Muitas tentativas de login. Aguarde 15 minutos.' } }));
    app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, message: { error: 'Muitos cadastros a partir deste endereço. Tente mais tarde.' } }));
  }

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', ai: geminiEnabled() ? 'gemini' : 'local', time: new Date().toISOString() }));
  app.use('/api/auth', authRoutes(db));
  app.use('/api/ai', requireAuth, aiRoutes(db));
  app.use('/api', requireAuth, recordRoutes(db));
  app.use('/api', requireAuth, engagementRoutes(db));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada' }));

  // Em produção, o mesmo servidor entrega o build do front-end (SPA).
  if (fs.existsSync(path.join(config.staticDir, 'index.html'))) {
    app.use(express.static(config.staticDir, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(config.staticDir, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
