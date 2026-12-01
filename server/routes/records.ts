import { Router } from 'express';
import type { DB } from '../db';
import { getUser, getUserData, nowIso, rowToActivity, rowToDailyLog, rowToMeal, audit } from '../db';
import type { AuthedRequest } from '../auth';
import { HttpError, uuid, validate } from '../http';
import { profileUpdateSchema, mealSchema, activitySchema, dailyLogSchema, dateKeySchema } from '../../src/lib/validations';
import { searchFoods, getFoodById, getRecipes, FOOD_CATEGORIES } from '../foods';
import { ACTIVITY_CATALOG } from '../catalog';
import { latestWeight } from '../../src/lib/analytics';
import { z } from 'zod';

const uid = (req: unknown) => (req as AuthedRequest).userId;

export function recordRoutes(db: DB) {
  const r = Router();

  /* ---------- Perfil e metas (RF02, RF03) ---------- */
  r.put('/profile', (req, res) => {
    const data = validate(profileUpdateSchema, req.body);
    const userId = uid(req);
    const current = getUser(db, userId)!;
    const goals = { ...current.goals, ...(data.goals ?? {}) };
    db.prepare(
      `UPDATE users SET full_name = ?, birth_date = ?, gender = ?, height = ?, target_weight = ?, activity_level = ?, goals = ?, profile_completed = 1, updated_at = ? WHERE id = ?`
    ).run(data.fullName, data.birthDate, data.gender, data.height, data.targetWeight, data.activityLevel, JSON.stringify(goals), nowIso(), userId);
    audit(db, userId, 'profile.updated');
    res.json({ user: getUser(db, userId) });
  });

  /* ---------- Carga inicial de dados ---------- */
  r.get('/data', (req, res) => {
    const from = req.query.from ? validate(dateKeySchema, req.query.from) : '0000-00-00';
    res.json(getUserData(db, uid(req), from));
  });

  /* ---------- Refeições (RF04) ---------- */
  r.post('/meals', (req, res) => {
    const m = validate(mealSchema, req.body);
    const id = uuid();
    db.prepare(
      `INSERT INTO meals (id, user_id, date, meal_type, name, calories, protein, carbs, fat, fiber, grams, portions, food_id, source, consumed_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, uid(req), m.consumedAt.slice(0, 10), m.mealType, m.name, m.calories, m.protein, m.carbs, m.fat, m.fiber, m.grams ?? null, m.portions, m.foodId ?? null, m.source, m.consumedAt, nowIso());
    res.status(201).json(rowToMeal(db.prepare('SELECT * FROM meals WHERE id = ?').get(id) as any));
  });

  r.post('/meals/batch', (req, res) => {
    const list = validate(z.array(mealSchema).min(1).max(20), req.body?.meals);
    const insert = db.prepare(
      `INSERT INTO meals (id, user_id, date, meal_type, name, calories, protein, carbs, fat, fiber, grams, portions, food_id, source, consumed_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const ids: string[] = [];
    db.exec('BEGIN');
    try {
      for (const m of list) {
        const id = uuid();
        ids.push(id);
        insert.run(id, uid(req), m.consumedAt.slice(0, 10), m.mealType, m.name, m.calories, m.protein, m.carbs, m.fat, m.fiber, m.grams ?? null, m.portions, m.foodId ?? null, m.source, m.consumedAt, nowIso());
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    const rows = ids.map((id) => rowToMeal(db.prepare('SELECT * FROM meals WHERE id = ?').get(id) as any));
    res.status(201).json(rows);
  });

  r.put('/meals/:id', (req, res) => {
    const m = validate(mealSchema, req.body);
    const result = db
      .prepare(
        `UPDATE meals SET date = ?, meal_type = ?, name = ?, calories = ?, protein = ?, carbs = ?, fat = ?, fiber = ?, grams = ?, portions = ?, food_id = ?, source = ?, consumed_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .run(m.consumedAt.slice(0, 10), m.mealType, m.name, m.calories, m.protein, m.carbs, m.fat, m.fiber, m.grams ?? null, m.portions, m.foodId ?? null, m.source, m.consumedAt, req.params.id, uid(req));
    if (!result.changes) throw new HttpError(404, 'Refeição não encontrada');
    res.json(rowToMeal(db.prepare('SELECT * FROM meals WHERE id = ?').get(req.params.id) as any));
  });

  r.delete('/meals/:id', (req, res) => {
    const result = db.prepare('DELETE FROM meals WHERE id = ? AND user_id = ?').run(req.params.id, uid(req));
    if (!result.changes) throw new HttpError(404, 'Refeição não encontrada');
    res.status(204).end();
  });

  /* ---------- Atividades (RF05) ---------- */
  r.post('/activities', (req, res) => {
    const a = validate(activitySchema, req.body);
    const id = uuid();
    db.prepare(
      `INSERT INTO activity_logs (id, user_id, date, activity_type, duration_min, calories_burned, intensity, notes, performed_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, uid(req), a.performedAt.slice(0, 10), a.activityType, a.durationMin, a.caloriesBurned, a.intensity, a.notes ?? null, a.performedAt, nowIso());
    res.status(201).json(rowToActivity(db.prepare('SELECT * FROM activity_logs WHERE id = ?').get(id) as any));
  });

  r.put('/activities/:id', (req, res) => {
    const a = validate(activitySchema, req.body);
    const result = db
      .prepare(
        `UPDATE activity_logs SET date = ?, activity_type = ?, duration_min = ?, calories_burned = ?, intensity = ?, notes = ?, performed_at = ? WHERE id = ? AND user_id = ?`
      )
      .run(a.performedAt.slice(0, 10), a.activityType, a.durationMin, a.caloriesBurned, a.intensity, a.notes ?? null, a.performedAt, req.params.id, uid(req));
    if (!result.changes) throw new HttpError(404, 'Atividade não encontrada');
    res.json(rowToActivity(db.prepare('SELECT * FROM activity_logs WHERE id = ?').get(req.params.id) as any));
  });

  r.delete('/activities/:id', (req, res) => {
    const result = db.prepare('DELETE FROM activity_logs WHERE id = ? AND user_id = ?').run(req.params.id, uid(req));
    if (!result.changes) throw new HttpError(404, 'Atividade não encontrada');
    res.status(204).end();
  });

  /* ---------- Água, peso e observações (RF06) ---------- */
  r.put('/daily/:date', (req, res) => {
    const date = validate(dateKeySchema, req.params.date);
    const d = validate(dailyLogSchema, req.body);
    const userId = uid(req);
    db.prepare('INSERT OR IGNORE INTO daily_logs (user_id, date) VALUES (?, ?)').run(userId, date);
    if (d.weight !== undefined) db.prepare('UPDATE daily_logs SET weight = ? WHERE user_id = ? AND date = ?').run(d.weight, userId, date);
    if (d.waterIntake !== undefined) db.prepare('UPDATE daily_logs SET water_ml = ? WHERE user_id = ? AND date = ?').run(d.waterIntake, userId, date);
    if (d.notes !== undefined) db.prepare('UPDATE daily_logs SET notes = ? WHERE user_id = ? AND date = ?').run(d.notes, userId, date);
    res.json(rowToDailyLog(db.prepare('SELECT * FROM daily_logs WHERE user_id = ? AND date = ?').get(userId, date) as any));
  });

  /* ---------- Base de alimentos (TACO), receitas e catálogo de atividades ---------- */
  r.get('/foods', (req, res) => {
    const q = String(req.query.q || '').slice(0, 80);
    const category = req.query.category ? String(req.query.category) : undefined;
    res.json({ items: searchFoods(q, Math.min(50, Number(req.query.limit) || 20), category), categories: FOOD_CATEGORIES });
  });

  r.get('/foods/:id', (req, res) => {
    const food = getFoodById(req.params.id);
    if (!food) throw new HttpError(404, 'Alimento não encontrado');
    res.json(food);
  });

  r.get('/recipes', (_req, res) => res.json(getRecipes()));

  r.get('/activities/catalog', (req, res) => {
    const weight = latestWeight(getUserData(db, uid(req)).dailyLogs) ?? getUser(db, uid(req))?.targetWeight ?? 70;
    res.json({ weight, items: ACTIVITY_CATALOG });
  });

  return r;
}
