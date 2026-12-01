import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { LayoutDashboard, Calendar } from 'lucide-react';
import { useStore } from '@/lib/store';
import { calculateDailyTotals, getRangeStats, compareWeeks, generateInsights, computeAchievements, computeStreak, toDateKey } from '@/lib/analytics';
import { DailyProgress } from '@/components/dashboard/DailyProgress';
import { MacronutrientChart } from '@/components/dashboard/MacronutrientChart';
import { WeeklyEvolution } from '@/components/dashboard/WeeklyEvolution';
import { InsightsPanel } from '@/components/dashboard/InsightsPanel';
import { WeekComparison } from '@/components/dashboard/WeekComparison';
import { AIAssistant } from '@/components/dashboard/AIAssistant';
import { Achievements } from '@/components/dashboard/Achievements';
import { PageHeader } from '@/components/common';
import { cn } from '@/lib/utils';

const RANGES = [7, 14, 30] as const;

/** Todos os indicadores são calculados no navegador, sem nova requisição após cada registro (RNF03). */
export default function DashboardPage() {
  const { state } = useStore();
  const { meals, dailyLogs, activities, user } = state;
  const goals = user!.goals;
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const today = toDateKey(new Date());

  const todayStats = useMemo(() => calculateDailyTotals(meals, today, activities, dailyLogs), [meals, today, activities, dailyLogs]);
  const rangeStats = useMemo(() => getRangeStats(meals, dailyLogs, new Date(), range, activities), [meals, dailyLogs, range, activities]);
  const weekComparison = useMemo(() => compareWeeks(meals, dailyLogs), [meals, dailyLogs]);
  const insights = useMemo(() => generateInsights(meals, dailyLogs, goals), [meals, dailyLogs, goals]);
  const achievements = useMemo(() => computeAchievements(meals, activities, dailyLogs, goals), [meals, activities, dailyLogs, goals]);
  const streak = computeStreak(meals, activities, dailyLogs);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={LayoutDashboard}
        title="Painel inteligente"
        subtitle={
          <span className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            <span className="inline-block first-letter:uppercase">{format(new Date(), "EEEE, d 'de' MMMM", { locale: ptBR })}</span>
          </span>
        }
        actions={
          <div className="inline-flex rounded-xl border bg-card p-1">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={cn('rounded-lg px-3 py-1.5 text-sm font-medium transition', range === r ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
              >
                {r} dias
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        <DailyProgress consumed={todayStats.calories} goal={goals.dailyCalories} burned={todayStats.burned} />
        <MacronutrientChart
          protein={todayStats.protein}
          carbs={todayStats.carbs}
          fat={todayStats.fat}
          proteinGoal={goals.dailyProtein}
          carbsGoal={goals.dailyCarbs}
          fatGoal={goals.dailyFat}
        />
        <div className="lg:col-span-2 xl:col-span-1">
          <InsightsPanel insights={insights} />
        </div>
      </div>

      <AIAssistant />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WeeklyEvolution weeklyStats={rangeStats} calorieGoal={goals.dailyCalories} title={range === 7 ? 'Evolução semanal' : `Evolução — últimos ${range} dias`} />
        <WeekComparison comparison={weekComparison} />
      </div>

      <Achievements items={achievements} streak={streak} />
    </div>
  );
}
