import { format, subDays, parseISO, differenceInYears, eachDayOfInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type {
  Meal,
  DailyLog,
  ActivityLog,
  Goals,
  ActivityLevel,
  Gender,
  WeightGoal,
  MealType,
} from './types';

export interface DailyStats {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  burned: number;
  water: number;
  weight?: number;
}

export interface WeeklyComparison {
  currentWeek: DailyStats[];
  previousWeek: DailyStats[];
  caloriesDiff: number;
  proteinDiff: number;
  carbsDiff: number;
  fatDiff: number;
}

export interface Insight {
  id: string;
  type: 'success' | 'warning' | 'info';
  message: string;
  icon: 'trophy' | 'alert' | 'trending-up' | 'trending-down' | 'target' | 'flame';
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  icon: 'trophy' | 'flame' | 'droplets' | 'dumbbell' | 'target' | 'star';
}

export const DEFAULT_GOALS: Goals = {
  dailyCalories: 2000,
  dailyProtein: 120,
  dailyCarbs: 250,
  dailyFat: 65,
  dailyWater: 2000,
  weeklyExercise: 150,
  weightGoal: 'maintain',
};

const round1 = (n: number) => Math.round(n * 10) / 10;

export const toDateKey = (d: Date) => format(d, 'yyyy-MM-dd');
export const toLocalDateTime = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm:ss");
export const dayOf = (isoLocal: string | undefined | null) => (isoLocal ? isoLocal.slice(0, 10) : '');

export function mealsOn(meals: Meal[], date: string): Meal[] {
  return meals.filter((m) => dayOf(m.consumedAt) === date);
}

export function activitiesOn(activities: ActivityLog[], date: string): ActivityLog[] {
  return activities.filter((a) => dayOf(a.performedAt) === date);
}

/** Totais do dia: soma das refeições cuja data de consumo é a data informada (Quadro 5). */
export function calculateDailyTotals(
  meals: Meal[],
  date: string,
  activities: ActivityLog[] = [],
  dailyLogs: DailyLog[] = []
): DailyStats {
  const dayMeals = mealsOn(meals, date);
  const log = dailyLogs.find((l) => l.date === date);
  return {
    date,
    calories: Math.round(dayMeals.reduce((s, m) => s + m.calories, 0)),
    protein: round1(dayMeals.reduce((s, m) => s + m.protein, 0)),
    carbs: round1(dayMeals.reduce((s, m) => s + m.carbs, 0)),
    fat: round1(dayMeals.reduce((s, m) => s + m.fat, 0)),
    fiber: round1(dayMeals.reduce((s, m) => s + (m.fiber || 0), 0)),
    burned: Math.round(activitiesOn(activities, date).reduce((s, a) => s + a.caloriesBurned, 0)),
    water: log?.waterIntake ?? 0,
    weight: log?.weight ?? undefined,
  };
}

/** Série diária terminando em `endDate`, incluindo dias sem registro (valor zero). */
export function getRangeStats(
  meals: Meal[],
  dailyLogs: DailyLog[],
  endDate: Date,
  days = 7,
  activities: ActivityLog[] = []
): DailyStats[] {
  const stats: DailyStats[] = [];
  for (let i = days - 1; i >= 0; i--) {
    stats.push(calculateDailyTotals(meals, toDateKey(subDays(endDate, i)), activities, dailyLogs));
  }
  return stats;
}

export function getWeeklyStats(meals: Meal[], dailyLogs: DailyLog[], endDate: Date, activities: ActivityLog[] = []) {
  return getRangeStats(meals, dailyLogs, endDate, 7, activities);
}

function sumStats(days: DailyStats[]) {
  return days.reduce(
    (acc, d) => ({
      calories: acc.calories + d.calories,
      protein: acc.protein + d.protein,
      carbs: acc.carbs + d.carbs,
      fat: acc.fat + d.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

/** Variação percentual; zero quando não há dados anteriores (Quadro 5). */
export function percentChange(current: number, previous: number): number {
  return previous > 0 ? ((current - previous) / previous) * 100 : 0;
}

export function compareWeeks(meals: Meal[], dailyLogs: DailyLog[], today: Date = new Date()): WeeklyComparison {
  const currentWeek = getWeeklyStats(meals, dailyLogs, today);
  const previousWeek = getWeeklyStats(meals, dailyLogs, subDays(today, 7));
  const cur = sumStats(currentWeek);
  const prev = sumStats(previousWeek);
  return {
    currentWeek,
    previousWeek,
    caloriesDiff: percentChange(cur.calories, prev.calories),
    proteinDiff: percentChange(cur.protein, prev.protein),
    carbsDiff: percentChange(cur.carbs, prev.carbs),
    fatDiff: percentChange(cur.fat, prev.fat),
  };
}

/** Regras determinísticas do Quadro 4 do TG. */
export function generateInsights(
  meals: Meal[],
  dailyLogs: DailyLog[],
  goals: Partial<Goals> | undefined,
  today: Date = new Date()
): Insight[] {
  const insights: Insight[] = [];
  const g = goals || {};
  const todayKey = toDateKey(today);
  const todayStats = calculateDailyTotals(meals, todayKey);

  if (g.dailyProtein && todayStats.protein < g.dailyProtein * 0.8) {
    insights.push({
      id: 'protein-low',
      type: 'warning',
      message: `Seu consumo de proteína hoje (${todayStats.protein} g) está abaixo de 80% da meta de ${g.dailyProtein} g.`,
      icon: 'alert',
    });
  } else if (g.dailyProtein && todayStats.protein >= g.dailyProtein) {
    insights.push({
      id: 'protein-goal',
      type: 'success',
      message: 'Parabéns! Você atingiu sua meta de proteína hoje!',
      icon: 'trophy',
    });
  }

  const last3 = [0, 1, 2].map((i) => calculateDailyTotals(meals, toDateKey(subDays(today, i))));
  const consistent = last3.every((d) =>
    g.dailyCalories ? d.calories >= g.dailyCalories * 0.9 && d.calories <= g.dailyCalories * 1.1 : d.calories > 0
  );
  if (consistent && last3.some((d) => d.calories > 0)) {
    insights.push({
      id: 'consistency',
      type: 'success',
      message: 'Você manteve consistência alimentar nos últimos 3 dias! 🎯',
      icon: 'flame',
    });
  }

  const comparison = compareWeeks(meals, dailyLogs, today);
  if (comparison.caloriesDiff > 10) {
    insights.push({
      id: 'calories-increase',
      type: 'info',
      message: `Seu consumo calórico aumentou ${comparison.caloriesDiff.toFixed(0)}% em relação aos 7 dias anteriores.`,
      icon: 'trending-up',
    });
  } else if (comparison.caloriesDiff < -10) {
    insights.push({
      id: 'calories-decrease',
      type: 'info',
      message: `Seu consumo calórico diminuiu ${Math.abs(comparison.caloriesDiff).toFixed(0)}% em relação aos 7 dias anteriores.`,
      icon: 'trending-down',
    });
  }

  if (g.dailyCalories) {
    const pct = (todayStats.calories / g.dailyCalories) * 100;
    if (pct >= 80 && pct < 100) {
      insights.push({
        id: 'near-goal',
        type: 'info',
        message: `Você está a ${Math.round(g.dailyCalories - todayStats.calories)} kcal da sua meta diária!`,
        icon: 'target',
      });
    }
  }

  return insights;
}

/** Dias consecutivos (até hoje ou ontem) com ao menos um registro. */
export function computeStreak(
  meals: Meal[],
  activities: ActivityLog[],
  dailyLogs: DailyLog[],
  today: Date = new Date()
): number {
  const active = new Set<string>([
    ...meals.map((m) => dayOf(m.consumedAt)),
    ...activities.map((a) => dayOf(a.performedAt)),
    ...dailyLogs.filter((l) => l.waterIntake > 0 || (l.weight ?? 0) > 0).map((l) => l.date),
  ]);
  let start = 0;
  if (!active.has(toDateKey(today))) start = 1;
  let streak = 0;
  for (let i = start; i < 3650; i++) {
    if (active.has(toDateKey(subDays(today, i)))) streak++;
    else break;
  }
  return streak;
}

export function computeAchievements(
  meals: Meal[],
  activities: ActivityLog[],
  dailyLogs: DailyLog[],
  goals: Goals,
  today: Date = new Date()
): Achievement[] {
  const streak = computeStreak(meals, activities, dailyLogs, today);
  const todayStats = calculateDailyTotals(meals, toDateKey(today), activities, dailyLogs);
  const weekMinutes = activities
    .filter((a) => dayOf(a.performedAt) > toDateKey(subDays(today, 7)))
    .reduce((s, a) => s + a.durationMin, 0);
  const insights = generateInsights(meals, dailyLogs, goals, today);
  return [
    { id: 'first-meal', title: 'Primeiro passo', description: 'Registrou a primeira refeição', unlocked: meals.length > 0, icon: 'star' },
    { id: 'streak-3', title: 'Embalado', description: '3 dias seguidos registrando', unlocked: streak >= 3, icon: 'flame' },
    { id: 'streak-7', title: 'Semana completa', description: '7 dias seguidos registrando', unlocked: streak >= 7, icon: 'flame' },
    { id: 'protein', title: 'Proteína em dia', description: 'Meta de proteína atingida hoje', unlocked: goals.dailyProtein > 0 && todayStats.protein >= goals.dailyProtein, icon: 'target' },
    { id: 'water', title: 'Bem hidratado', description: 'Meta de água atingida hoje', unlocked: goals.dailyWater > 0 && todayStats.water >= goals.dailyWater, icon: 'droplets' },
    { id: 'active-week', title: 'Semana ativa', description: `${goals.weeklyExercise} min de exercício em 7 dias`, unlocked: goals.weeklyExercise > 0 && weekMinutes >= goals.weeklyExercise, icon: 'dumbbell' },
    { id: 'consistency', title: 'Consistência', description: 'Calorias dentro da meta por 3 dias', unlocked: insights.some((i) => i.id === 'consistency'), icon: 'trophy' },
  ];
}

export function calculateAge(birthDate: string, today: Date = new Date()): number {
  try {
    return differenceInYears(today, parseISO(birthDate));
  } catch {
    return 0;
  }
}

const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extra: 1.9,
};

/** Taxa metabólica basal pela equação de Mifflin-St Jeor. */
export function calculateBMR(weightKg: number, heightCm: number, age: number, gender: Gender): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  if (gender === 'male') return base + 5;
  if (gender === 'female') return base - 161;
  return base - 78;
}

/** Metas sugeridas (o usuário pode sempre ajustar; o sistema não prescreve dieta). */
export function suggestGoals(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender;
  activityLevel: ActivityLevel;
  weightGoal: WeightGoal;
}): Goals {
  const { weightKg, heightCm, age, gender, activityLevel, weightGoal } = params;
  const tdee = calculateBMR(weightKg, heightCm, age, gender) * ACTIVITY_FACTORS[activityLevel];
  const adjust = weightGoal === 'lose' ? -500 : weightGoal === 'gain' ? 300 : 0;
  const calories = Math.max(1200, Math.round((tdee + adjust) / 10) * 10);
  const protein = Math.round(weightKg * (weightGoal === 'maintain' ? 1.6 : 2.0));
  const fat = Math.round((calories * 0.25) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return {
    dailyCalories: calories,
    dailyProtein: protein,
    dailyCarbs: carbs,
    dailyFat: fat,
    dailyWater: Math.round((weightKg * 35) / 50) * 50,
    weeklyExercise: 150,
    weightGoal,
  };
}

export function calculateBMI(weightKg: number, heightCm: number): number {
  if (!weightKg || !heightCm) return 0;
  return round1(weightKg / (heightCm / 100) ** 2);
}

export function latestWeight(dailyLogs: DailyLog[]): number | null {
  const withWeight = dailyLogs.filter((l) => (l.weight ?? 0) > 0).sort((a, b) => b.date.localeCompare(a.date));
  return withWeight[0]?.weight ?? null;
}

/** Mediana, em minutos do dia, do horário em que cada tipo de refeição foi registrado. */
export function habitualMealTimes(meals: Meal[], today: Date = new Date(), days = 14): Partial<Record<MealType, number>> {
  const from = toDateKey(subDays(today, days));
  const todayKey = toDateKey(today);
  const byType: Partial<Record<MealType, number[]>> = {};
  const seen = new Set<string>();
  for (const m of meals) {
    const d = dayOf(m.consumedAt);
    if (d <= from || d >= todayKey) continue;
    const key = `${d}|${m.mealType}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const [hh, mm] = m.consumedAt.slice(11, 16).split(':').map(Number);
    (byType[m.mealType] ||= []).push(hh * 60 + mm);
  }
  const result: Partial<Record<MealType, number>> = {};
  for (const [type, values] of Object.entries(byType) as [MealType, number[]][]) {
    if (values.length < 3) continue;
    const s = [...values].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    result[type] = s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
  }
  return result;
}

export interface PeriodReport {
  from: string;
  to: string;
  days: number;
  daysWithRecords: number;
  averages: { calories: number; protein: number; carbs: number; fat: number; fiber: number; water: number; burned: number };
  adherence: { caloriesInRange: number; proteinReached: number; waterReached: number };
  totals: { calories: number; burned: number; exerciseMinutes: number; meals: number; activities: number };
  macroSplit: { protein: number; carbs: number; fat: number };
  weight: { start: number | null; end: number | null; change: number | null };
  topFoods: { name: string; count: number; calories: number }[];
  mealTypeDistribution: { mealType: string; calories: number }[];
  daily: DailyStats[];
  previousPeriodCaloriesChange: number;
}

/** Relatório do período (RF17), agregando os fatos por dia. */
export function buildPeriodReport(
  meals: Meal[],
  activities: ActivityLog[],
  dailyLogs: DailyLog[],
  goals: Goals,
  from: Date,
  to: Date
): PeriodReport {
  const days = eachDayOfInterval({ start: from, end: to }).map(toDateKey);
  const daily = days.map((d) => calculateDailyTotals(meals, d, activities, dailyLogs));
  const recorded = daily.filter((d) => d.calories > 0);
  const n = recorded.length || 1;
  const avg = (fn: (d: DailyStats) => number, list = recorded) => round1(list.reduce((s, d) => s + fn(d), 0) / (list.length || 1));
  const inRange = new Set(days);
  const periodMeals = meals.filter((m) => inRange.has(dayOf(m.consumedAt)));
  const periodActivities = activities.filter((a) => inRange.has(dayOf(a.performedAt)));

  const foodMap = new Map<string, { count: number; calories: number }>();
  for (const m of periodMeals) {
    const key = m.name.replace(/\s*\(.*\)$/, '');
    const cur = foodMap.get(key) || { count: 0, calories: 0 };
    foodMap.set(key, { count: cur.count + 1, calories: cur.calories + m.calories });
  }
  const typeMap = new Map<string, number>();
  for (const m of periodMeals) typeMap.set(m.mealType, (typeMap.get(m.mealType) || 0) + m.calories);

  const totalP = recorded.reduce((s, d) => s + d.protein * 4, 0);
  const totalC = recorded.reduce((s, d) => s + d.carbs * 4, 0);
  const totalF = recorded.reduce((s, d) => s + d.fat * 9, 0);
  const macroTotal = totalP + totalC + totalF || 1;

  const weights = daily.filter((d) => (d.weight ?? 0) > 0);
  const wStart = weights[0]?.weight ?? null;
  const wEnd = weights[weights.length - 1]?.weight ?? null;

  const span = days.length;
  const prevTo = subDays(from, 1);
  const prevFrom = subDays(from, span);
  const prevDays = eachDayOfInterval({ start: prevFrom, end: prevTo }).map(toDateKey);
  const prevCalories = prevDays.reduce((s, d) => s + calculateDailyTotals(meals, d).calories, 0);
  const curCalories = daily.reduce((s, d) => s + d.calories, 0);

  return {
    from: days[0],
    to: days[days.length - 1],
    days: span,
    daysWithRecords: recorded.length,
    averages: {
      calories: Math.round(avg((d) => d.calories)),
      protein: avg((d) => d.protein),
      carbs: avg((d) => d.carbs),
      fat: avg((d) => d.fat),
      fiber: avg((d) => d.fiber),
      water: Math.round(avg((d) => d.water, daily.filter((d) => d.water > 0))),
      burned: Math.round(avg((d) => d.burned, daily)),
    },
    adherence: {
      caloriesInRange: Math.round(
        (recorded.filter((d) => d.calories >= goals.dailyCalories * 0.9 && d.calories <= goals.dailyCalories * 1.1).length / n) * 100
      ),
      proteinReached: Math.round((recorded.filter((d) => d.protein >= goals.dailyProtein).length / n) * 100),
      waterReached: Math.round((daily.filter((d) => d.water >= goals.dailyWater).length / span) * 100),
    },
    totals: {
      calories: curCalories,
      burned: daily.reduce((s, d) => s + d.burned, 0),
      exerciseMinutes: periodActivities.reduce((s, a) => s + a.durationMin, 0),
      meals: periodMeals.length,
      activities: periodActivities.length,
    },
    macroSplit: {
      protein: Math.round((totalP / macroTotal) * 100),
      carbs: Math.round((totalC / macroTotal) * 100),
      fat: Math.round((totalF / macroTotal) * 100),
    },
    weight: { start: wStart, end: wEnd, change: wStart != null && wEnd != null ? round1(wEnd - wStart) : null },
    topFoods: [...foodMap.entries()]
      .map(([name, v]) => ({ name, count: v.count, calories: Math.round(v.calories) }))
      .sort((a, b) => b.count - a.count || b.calories - a.calories)
      .slice(0, 8),
    mealTypeDistribution: [...typeMap.entries()].map(([mealType, calories]) => ({ mealType, calories: Math.round(calories) })),
    daily,
    previousPeriodCaloriesChange: round1(percentChange(curCalories, prevCalories)),
  };
}

export function formatDateLabel(dateStr: string): string {
  try {
    return format(parseISO(dateStr), 'EEE', { locale: ptBR });
  } catch {
    return dateStr;
  }
}

export function calculatePercentage(value: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min((value / goal) * 100, 100);
}
