import type { FoodItem, MealType } from './types';

export function nutrientsFor(food: Pick<FoodItem, 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber'>, grams: number) {
  const k = (Number.isFinite(grams) ? grams : 0) / 100;
  const r1 = (n: number) => Math.round(n * k * 10) / 10;
  return { calories: Math.round(food.kcal * k), protein: r1(food.protein), carbs: r1(food.carbs), fat: r1(food.fat), fiber: r1(food.fiber) };
}

export function defaultMealType(date = new Date()): MealType {
  const h = date.getHours();
  if (h < 10) return 'Café da manhã';
  if (h < 15) return 'Almoço';
  if (h < 18) return 'Lanche';
  return 'Jantar';
}

export const MEAL_TYPE_META: Record<MealType, { emoji: string; color: string }> = {
  'Café da manhã': { emoji: '☕', color: 'from-amber-400 to-orange-500' },
  'Almoço': { emoji: '🍛', color: 'from-emerald-400 to-green-600' },
  'Lanche': { emoji: '🍎', color: 'from-pink-400 to-rose-500' },
  'Jantar': { emoji: '🌙', color: 'from-indigo-400 to-violet-600' },
};
