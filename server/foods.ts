import type { FoodItem } from '../src/lib/types';
import { FOOD_ROWS, RECIPES } from './catalog';

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(text: string): string {
  return normalize(text).replace(/[\s]+/g, '-').replace(/-+/g, '-');
}

function trigrams(text: string): Set<string> {
  const s = `  ${normalize(text)} `;
  const set = new Set<string>();
  for (let i = 0; i < s.length - 2; i++) set.add(s.slice(i, i + 3));
  return set;
}

/** Similaridade por trigramas (mesma ideia da extensão pg_trgm do PostgreSQL). */
export function similarity(a: string, b: string): number {
  const ta = trigrams(a);
  const tb = trigrams(b);
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / (ta.size + tb.size - inter || 1);
}

export const FOODS: FoodItem[] = FOOD_ROWS.map(([name, category, kcal, protein, carbs, fat, fiber, portionLabel, portionGrams, source]) => ({
  id: slugify(name),
  name,
  category,
  kcal,
  protein,
  carbs,
  fat,
  fiber,
  portionLabel,
  portionGrams,
  source: source ?? 'TACO 4ª ed.',
}));

const FOOD_BY_NAME = new Map(FOODS.map((f) => [f.name, f]));
const FOOD_BY_ID = new Map(FOODS.map((f) => [f.id, f]));

export const getFoodById = (id: string) => FOOD_BY_ID.get(id) ?? null;
export const getFoodByName = (name: string) => FOOD_BY_NAME.get(name) ?? null;

function score(food: FoodItem, q: string): number {
  const name = normalize(food.name);
  if (name === q) return 3;
  if (name.startsWith(q)) return 2.5;
  const words = q.split(' ');
  if (words.every((w) => name.includes(w))) return 2 - name.length / 200;
  if (name.split(' ').some((w) => w.startsWith(q))) return 1.8;
  return similarity(name, q);
}

export function searchFoods(query: string, limit = 20, category?: string): FoodItem[] {
  const q = normalize(query);
  const pool = category ? FOODS.filter((f) => f.category === category) : FOODS;
  if (!q) return pool.slice(0, limit);
  return pool
    .map((f) => ({ f, s: score(f, q) }))
    .filter((x) => x.s >= 0.25)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.f);
}

/** Associa um rótulo livre (por ex. vindo da IA de visão) ao alimento mais parecido da base. */
export function bestFoodMatch(label: string): { food: FoodItem; score: number } | null {
  const q = normalize(label);
  let best: { food: FoodItem; score: number } | null = null;
  for (const f of FOODS) {
    const s = Math.min(1, score(f, q) / 2);
    const sim = Math.max(s, similarity(f.name, q));
    if (!best || sim > best.score) best = { food: f, score: sim };
  }
  return best && best.score >= 0.2 ? best : null;
}

export function nutrientsFor(food: FoodItem, grams: number) {
  const k = grams / 100;
  const r1 = (n: number) => Math.round(n * k * 10) / 10;
  return {
    calories: Math.round(food.kcal * k),
    protein: r1(food.protein),
    carbs: r1(food.carbs),
    fat: r1(food.fat),
    fiber: r1(food.fiber),
  };
}

export function computeItems(items: { food: string; grams: number }[]) {
  const total = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  const detailed = items.map((it) => {
    const food = getFoodByName(it.food);
    if (!food) throw new Error(`Alimento não encontrado na base: ${it.food}`);
    const n = nutrientsFor(food, it.grams);
    total.calories += n.calories;
    total.protein += n.protein;
    total.carbs += n.carbs;
    total.fat += n.fat;
    total.fiber += n.fiber;
    return { name: food.name, grams: it.grams, ...n };
  });
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return {
    items: detailed,
    calories: Math.round(total.calories),
    protein: r1(total.protein),
    carbs: r1(total.carbs),
    fat: r1(total.fat),
    fiber: r1(total.fiber),
  };
}

export function getRecipes() {
  return RECIPES.map((r) => {
    const n = computeItems(r.items);
    return { ...r, ...n, totalCalories: n.calories, servings: 1 };
  });
}

export const FOOD_CATEGORIES = [...new Set(FOODS.map((f) => f.category))];
