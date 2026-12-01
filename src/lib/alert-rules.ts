import { subDays, getDay } from 'date-fns';
import type { Meal, DailyLog, ActivityLog, Goals, NotificationSettings, AlertType, MealType } from './types';
import { calculateDailyTotals, compareWeeks, habitualMealTimes, toDateKey, dayOf } from './analytics';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  water: true,
  meals: true,
  protein: true,
  comeback: true,
  weekly: true,
  quietStart: 22,
  quietEnd: 7,
  maxPerDay: 3,
};

export interface AlertCandidate {
  type: AlertType;
  /** Chave única por dia/semana, evita repetir o mesmo alerta. */
  key: string;
  title: string;
  body: string;
  action?: string;
}

export interface AlertContext {
  now: Date;
  goals: Goals;
  settings: NotificationSettings;
  meals: Meal[];
  activities: ActivityLog[];
  dailyLogs: DailyLog[];
  /** Chaves de alertas já enviados (hoje e na semana corrente). */
  sentKeys: Set<string>;
  /** Quantidade de alertas já enviados hoje. */
  sentToday: number;
}

const WATER_CHECKPOINTS: { hour: number; expected: number }[] = [
  { hour: 11, expected: 0.25 },
  { hour: 15, expected: 0.5 },
  { hour: 18, expected: 0.75 },
];

export function isQuietHour(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  return start > end ? hour >= start || hour < end : hour >= start && hour < end;
}

const fmtTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Avalia as regras do Quadro 9 e retorna os alertas que devem ser enviados agora, já respeitando os limites. */
export function evaluateAlerts(ctx: AlertContext): AlertCandidate[] {
  const { now, goals, settings, meals, activities, dailyLogs, sentKeys } = ctx;
  if (!settings.enabled) return [];
  if (isQuietHour(now.getHours(), settings.quietStart, settings.quietEnd)) return [];

  const today = toDateKey(now);
  const hour = now.getHours();
  const minutesNow = hour * 60 + now.getMinutes();
  const stats = calculateDailyTotals(meals, today, activities, dailyLogs);
  const candidates: AlertCandidate[] = [];

  if (settings.water && goals.dailyWater > 0) {
    const checkpoint = [...WATER_CHECKPOINTS].reverse().find((c) => hour >= c.hour);
    if (checkpoint && stats.water < goals.dailyWater * checkpoint.expected) {
      candidates.push({
        type: 'water',
        key: `water:${today}:${checkpoint.hour}`,
        title: 'Hora de se hidratar 💧',
        body: `Você registrou ${stats.water} ml de água. O esperado até as ${checkpoint.hour}h é cerca de ${Math.round(
          goals.dailyWater * checkpoint.expected
        )} ml.`,
        action: '/',
      });
    }
  }

  if (settings.meals) {
    const habitual = habitualMealTimes(meals, now);
    const todayTypes = new Set(meals.filter((m) => dayOf(m.consumedAt) === today).map((m) => m.mealType));
    for (const [type, minutes] of Object.entries(habitual) as [MealType, number][]) {
      if (!todayTypes.has(type) && minutesNow >= minutes + 60) {
        candidates.push({
          type: 'meal',
          key: `meal:${today}:${type}`,
          title: `Registrou seu ${type.toLowerCase()}?`,
          body: `Você costuma registrar essa refeição por volta das ${fmtTime(minutes)}. Leva poucos segundos — pode ser por foto!`,
          action: '/refeicoes',
        });
      }
    }
  }

  if (settings.protein && goals.dailyProtein > 0 && hour >= 17 && stats.protein < goals.dailyProtein * 0.5) {
    candidates.push({
      type: 'protein',
      key: `protein:${today}`,
      title: 'Proteína abaixo da metade da meta',
      body: `Até agora foram ${stats.protein} g de ${goals.dailyProtein} g. Que tal uma sugestão de jantar rico em proteína?`,
      action: '/assistente?prompt=jantar-proteina',
    });
  }

  if (settings.comeback) {
    const hasRecord = (d: string) =>
      meals.some((m) => dayOf(m.consumedAt) === d) ||
      activities.some((a) => dayOf(a.performedAt) === d) ||
      dailyLogs.some((l) => l.date === d && (l.waterIntake > 0 || (l.weight ?? 0) > 0));
    const d1 = toDateKey(subDays(now, 1));
    const d2 = toDateKey(subDays(now, 2));
    const everUsed = meals.length > 0 || activities.length > 0;
    if (everUsed && !hasRecord(today) && !hasRecord(d1) && !hasRecord(d2)) {
      candidates.push({
        type: 'comeback',
        key: `comeback:${today}`,
        title: 'Sentimos sua falta 🌱',
        body: 'Que tal registrar uma refeição hoje? Um registro já ajuda a retomar a rotina.',
        action: '/refeicoes',
      });
    }
  }

  if (settings.weekly && getDay(now) === 0 && hour >= 19) {
    const cmp = compareWeeks(meals, dailyLogs, now);
    const diff = Math.round(cmp.caloriesDiff);
    candidates.push({
      type: 'weekly',
      key: `weekly:${today}`,
      title: 'Seu resumo semanal está pronto 📊',
      body:
        diff === 0
          ? 'Confira no relatório como foi sua semana.'
          : `Suas calorias ${diff > 0 ? 'subiram' : 'caíram'} ${Math.abs(diff)}% em relação à semana anterior. Veja os detalhes.`,
      action: '/relatorios',
    });
  }

  const remaining = Math.max(0, settings.maxPerDay - ctx.sentToday);
  return candidates.filter((c) => !sentKeys.has(c.key)).slice(0, remaining);
}
