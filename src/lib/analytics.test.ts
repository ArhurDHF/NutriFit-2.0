import { describe, it, expect } from 'vitest';
import {
  calculateDailyTotals,
  compareWeeks,
  generateInsights,
  computeStreak,
  suggestGoals,
  habitualMealTimes,
  buildPeriodReport,
  percentChange,
  DEFAULT_GOALS,
} from './analytics';
import { evaluateAlerts, isQuietHour, DEFAULT_NOTIFICATION_SETTINGS } from './alert-rules';
import type { Meal } from './types';

const meal = (consumedAt: string, calories: number, protein = 0, mealType: Meal['mealType'] = 'Almoço'): Meal => ({
  id: Math.random().toString(36),
  mealType,
  name: 'Teste',
  calories,
  protein,
  carbs: 0,
  fat: 0,
  fiber: 0,
  grams: 100,
  portions: 1,
  source: 'manual',
  consumedAt,
});

const today = new Date('2026-06-10T15:00:00');

describe('calculateDailyTotals', () => {
  it('considera apenas refeições da data, inclusive perto da meia-noite', () => {
    const meals = [meal('2026-06-10T00:05:00', 300, 10), meal('2026-06-10T23:59:00', 200, 5), meal('2026-06-09T23:59:59', 999, 50)];
    const t = calculateDailyTotals(meals, '2026-06-10');
    expect(t.calories).toBe(500);
    expect(t.protein).toBe(15);
  });
});

describe('compareWeeks', () => {
  it('retorna variação zero quando a semana anterior não tem dados', () => {
    const cmp = compareWeeks([meal('2026-06-10T12:00:00', 2000)], [], today);
    expect(cmp.caloriesDiff).toBe(0);
    expect(cmp.currentWeek).toHaveLength(7);
  });

  it('calcula variação percentual entre as janelas de 7 dias', () => {
    const cmp = compareWeeks([meal('2026-06-10T12:00:00', 1100), meal('2026-06-02T12:00:00', 1000)], [], today);
    expect(cmp.caloriesDiff).toBeCloseTo(10);
    expect(percentChange(50, 0)).toBe(0);
  });
});

describe('generateInsights (Quadro 4)', () => {
  it('alerta proteína abaixo de 80% e informa proximidade da meta', () => {
    const ins = generateInsights([meal('2026-06-10T12:00:00', 1700, 50)], [], { dailyProtein: 100, dailyCalories: 2000 }, today);
    expect(ins.map((i) => i.id)).toEqual(expect.arrayContaining(['protein-low', 'near-goal']));
  });

  it('não gera alertas de meta quando as metas não estão definidas', () => {
    const ins = generateInsights([meal('2026-06-10T12:00:00', 1700, 50)], [], undefined, today);
    expect(ins.find((i) => i.id === 'protein-low')).toBeUndefined();
    expect(ins.find((i) => i.id === 'near-goal')).toBeUndefined();
  });

  it('concede consistência com 3 dias entre 90% e 110% da meta', () => {
    const meals = ['2026-06-10', '2026-06-09', '2026-06-08'].map((d) => meal(`${d}T12:00:00`, 2000));
    const ins = generateInsights(meals, [], { dailyCalories: 2050 }, today);
    expect(ins.some((i) => i.id === 'consistency')).toBe(true);
  });
});

describe('streak, metas e hábitos', () => {
  it('conta dias consecutivos mesmo sem registro hoje', () => {
    const meals = ['2026-06-09', '2026-06-08', '2026-06-06'].map((d) => meal(`${d}T12:00:00`, 100));
    expect(computeStreak(meals, [], [], today)).toBe(2);
  });

  it('sugere metas coerentes (Mifflin-St Jeor) com mínimo de 1200 kcal', () => {
    const g = suggestGoals({ weightKg: 70, heightCm: 170, age: 30, gender: 'male', activityLevel: 'moderate', weightGoal: 'maintain' });
    expect(g.dailyCalories).toBeGreaterThan(2400);
    expect(g.dailyCalories).toBeLessThan(2700);
    const low = suggestGoals({ weightKg: 40, heightCm: 145, age: 80, gender: 'female', activityLevel: 'sedentary', weightGoal: 'lose' });
    expect(low.dailyCalories).toBe(1200);
  });

  it('calcula mediana do horário habitual com ao menos 3 amostras', () => {
    const meals = ['2026-06-09T12:00:00', '2026-06-08T12:30:00', '2026-06-07T13:00:00'].map((d) => meal(d, 500));
    expect(habitualMealTimes(meals, today)['Almoço']).toBe(12 * 60 + 30);
    expect(habitualMealTimes(meals.slice(0, 2), today)['Almoço']).toBeUndefined();
  });
});

describe('buildPeriodReport', () => {
  it('agrega médias, aderência e alimentos mais frequentes', () => {
    const meals = [meal('2026-06-10T12:00:00', 2000, 130), meal('2026-06-09T12:00:00', 1000, 40)];
    const r = buildPeriodReport(meals, [], [], DEFAULT_GOALS, new Date('2026-06-04T00:00:00'), today);
    expect(r.days).toBe(7);
    expect(r.daysWithRecords).toBe(2);
    expect(r.averages.calories).toBe(1500);
    expect(r.adherence.caloriesInRange).toBe(50);
    expect(r.topFoods[0]).toMatchObject({ name: 'Teste', count: 2 });
  });
});

describe('evaluateAlerts (Quadro 9)', () => {
  const base = {
    goals: DEFAULT_GOALS,
    settings: DEFAULT_NOTIFICATION_SETTINGS,
    activities: [],
    dailyLogs: [],
    sentKeys: new Set<string>(),
    sentToday: 0,
  };

  it('respeita o horário de silêncio', () => {
    expect(isQuietHour(23, 22, 7)).toBe(true);
    expect(isQuietHour(6, 22, 7)).toBe(true);
    expect(isQuietHour(12, 22, 7)).toBe(false);
    expect(evaluateAlerts({ ...base, now: new Date('2026-06-10T23:00:00'), meals: [] })).toEqual([]);
  });

  it('dispara água às 15h abaixo de 50% e proteína às 17h abaixo de 50%', () => {
    const a15 = evaluateAlerts({ ...base, now: new Date('2026-06-10T15:10:00'), meals: [meal('2026-06-10T08:00:00', 300, 10)] });
    expect(a15.find((a) => a.type === 'water')?.key).toBe('water:2026-06-10:15');
    const a17 = evaluateAlerts({ ...base, now: new Date('2026-06-10T17:10:00'), meals: [meal('2026-06-10T08:00:00', 300, 10)] });
    expect(a17.some((a) => a.type === 'protein')).toBe(true);
  });

  it('limita a 3 notificações por dia e não repete alertas', () => {
    const meals = [meal('2026-06-01T12:00:00', 500)];
    const all = evaluateAlerts({ ...base, now: new Date('2026-06-14T19:30:00'), meals }); // domingo
    expect(all.length).toBeLessThanOrEqual(3);
    const none = evaluateAlerts({ ...base, now: new Date('2026-06-14T19:30:00'), meals, sentToday: 3 });
    expect(none).toEqual([]);
    const keys = new Set(all.map((a) => a.key));
    const again = evaluateAlerts({ ...base, now: new Date('2026-06-14T19:30:00'), meals, sentKeys: keys, sentToday: 0 });
    expect(again.some((a) => keys.has(a.key))).toBe(false);
  });

  it('convida a retomar a rotina após dois dias sem registro', () => {
    const a = evaluateAlerts({ ...base, now: new Date('2026-06-10T10:00:00'), meals: [meal('2026-06-07T12:00:00', 500)] });
    expect(a.some((x) => x.type === 'comeback')).toBe(true);
  });
});
