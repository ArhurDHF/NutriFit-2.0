import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '..');
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const dataDir = process.env.NUTRIFIT_DATA_DIR || path.join(root, 'server', 'data');

function resolveJwtSecret(): string {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  // Sem variável definida, gera um segredo local persistente (nunca versionado).
  const file = path.join(dataDir, '.jwt-secret');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  fs.mkdirSync(dataDir, { recursive: true });
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}

export const config = {
  port: Number(process.env.PORT || 3333),
  dbFile: process.env.DATABASE_FILE || path.join(dataDir, 'nutrifit.db'),
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: '7d',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:8080,http://127.0.0.1:8080,http://localhost:4173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  chatDailyLimit: Number(process.env.CHAT_DAILY_LIMIT || 60),
  chatRetentionDays: Number(process.env.CHAT_RETENTION_DAYS || 90),
  aiTimeoutMs: 15000,
  staticDir: path.join(root, 'dist'),
};
