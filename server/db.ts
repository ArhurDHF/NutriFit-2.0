import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { FOOD_ROWS } from './catalog';
import { slugify, normalize } from './foods';
import type { Meal, ActivityLog, DailyLog, User, Goals, NotificationSettings, Consents, ConsentType } from '../src/lib/types';
import { DEFAULT_GOALS } from '../src/lib/analytics';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../src/lib/alert-rules';

export type DB = DatabaseSync;

const SCHEMA = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  birth_date TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT 'other',
  height REAL NOT NULL DEFAULT 0,
  target_weight REAL NOT NULL DEFAULT 0,
  activity_level TEXT NOT NULL DEFAULT 'moderate',
  goals TEXT NOT NULL,
  profile_completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('terms','health_data','ai_processing')),
  granted INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_consents_user ON consents(user_id, type, id);

CREATE TABLE IF NOT EXISTS daily_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  weight REAL,
  water_ml INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  UNIQUE(user_id, date)
);

CREATE TABLE IF NOT EXISTS meals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  meal_type TEXT NOT NULL,
  name TEXT NOT NULL,
  calories REAL NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  fiber REAL NOT NULL DEFAULT 0,
  grams REAL,
  portions REAL NOT NULL DEFAULT 1,
  food_id TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  consumed_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_meals_user_date ON meals(user_id, date);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  activity_type TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  calories_burned REAL NOT NULL,
  intensity TEXT NOT NULL,
  notes TEXT,
  performed_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activities_user_date ON activity_logs(user_id, date);

CREATE TABLE IF NOT EXISTS food_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_norm TEXT NOT NULL,
  category TEXT NOT NULL,
  kcal REAL NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  fiber REAL NOT NULL,
  portion_label TEXT NOT NULL,
  portion_grams REAL NOT NULL,
  source TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_user ON chat_messages(user_id, created_at);

CREATE TABLE IF NOT EXISTS notification_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  settings TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS alert_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  key TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  action TEXT,
  created_at TEXT NOT NULL,
  read_at TEXT,
  UNIQUE(user_id, key)
);

CREATE TABLE IF NOT EXISTS meal_recognitions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  items TEXT NOT NULL,
  corrections TEXT,
  confirmed INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  action TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL
);
`;

export function openDatabase(file: string): DB {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  seedFoods(db);
  return db;
}

function seedFoods(db: DB) {
  const insert = db.prepare(
    `INSERT OR REPLACE INTO food_items (id, name, name_norm, category, kcal, protein, carbs, fat, fiber, portion_label, portion_grams, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  db.exec('BEGIN');
  for (const [name, category, kcal, p, c, f, fiber, label, grams, source] of FOOD_ROWS) {
    insert.run(slugify(name), name, normalize(name), category, kcal, p, c, f, fiber, label, grams, source ?? 'TACO 4ª ed.');
  }
  db.exec('COMMIT');
}

export const nowIso = () => new Date().toISOString();

export function audit(db: DB, userId: string | null, action: string, details?: unknown) {
  db.prepare('INSERT INTO audit_log (user_id, action, details, created_at) VALUES (?, ?, ?, ?)').run(
    userId,
    action,
    details ? JSON.stringify(details) : null,
    nowIso()
  );
}

/* ----------------------------- Mapeadores ------------------------------ */
type Row = Record<string, any>;

export function rowToUser(r: Row): User {
  return {
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    birthDate: r.birth_date,
    gender: r.gender,
    height: r.height,
    targetWeight: r.target_weight,
    activityLevel: r.activity_level,
    goals: { ...DEFAULT_GOALS, ...JSON.parse(r.goals || '{}') } as Goals,
    profileCompleted: !!r.profile_completed,
    createdAt: r.created_at,
  };
}

export const rowToMeal = (r: Row): Meal => ({
  id: r.id,
  mealType: r.meal_type,
  name: r.name,
  calories: r.calories,
  protein: r.protein,
  carbs: r.carbs,
  fat: r.fat,
  fiber: r.fiber,
  grams: r.grams,
  portions: r.portions,
  foodId: r.food_id,
  source: r.source,
  consumedAt: r.consumed_at,
});

export const rowToActivity = (r: Row): ActivityLog => ({
  id: r.id,
  activityType: r.activity_type,
  durationMin: r.duration_min,
  caloriesBurned: r.calories_burned,
  intensity: r.intensity,
  notes: r.notes,
  performedAt: r.performed_at,
});

export const rowToDailyLog = (r: Row): DailyLog => ({
  date: r.date,
  weight: r.weight,
  waterIntake: r.water_ml,
  notes: r.notes,
});

/* ------------------- Consultas sempre filtradas por user_id (equivalente às políticas RLS) ------------------- */

export function getUser(db: DB, userId: string): User | null {
  const r = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Row | undefined;
  return r ? rowToUser(r) : null;
}

export function getUserData(db: DB, userId: string, fromDate = '0000-00-00') {
  const meals = (db.prepare('SELECT * FROM meals WHERE user_id = ? AND date >= ? ORDER BY consumed_at').all(userId, fromDate) as Row[]).map(rowToMeal);
  const activities = (
    db.prepare('SELECT * FROM activity_logs WHERE user_id = ? AND date >= ? ORDER BY performed_at').all(userId, fromDate) as Row[]
  ).map(rowToActivity);
  const dailyLogs = (db.prepare('SELECT * FROM daily_logs WHERE user_id = ? AND date >= ? ORDER BY date').all(userId, fromDate) as Row[]).map(
    rowToDailyLog
  );
  return { meals, activities, dailyLogs };
}

export function getConsents(db: DB, userId: string): Consents {
  const rows = db
    .prepare(
      `SELECT type, granted FROM consents c WHERE user_id = ? AND id = (SELECT MAX(id) FROM consents WHERE user_id = c.user_id AND type = c.type)`
    )
    .all(userId) as Row[];
  const result: Consents = { terms: false, health_data: false, ai_processing: false };
  for (const r of rows) result[r.type as ConsentType] = !!r.granted;
  return result;
}

export function setConsent(db: DB, userId: string, type: ConsentType, granted: boolean) {
  db.prepare('INSERT INTO consents (user_id, type, granted, created_at) VALUES (?, ?, ?, ?)').run(userId, type, granted ? 1 : 0, nowIso());
}

export function getNotificationSettings(db: DB, userId: string): NotificationSettings {
  const r = db.prepare('SELECT settings FROM notification_settings WHERE user_id = ?').get(userId) as Row | undefined;
  return { ...DEFAULT_NOTIFICATION_SETTINGS, ...(r ? JSON.parse(r.settings) : {}) };
}
