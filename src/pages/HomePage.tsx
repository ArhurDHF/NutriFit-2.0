import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Camera, Search, Droplets, Dumbbell, Sparkles, Plus, Minus, Scale, Flame, Utensils, GlassWater, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/lib/store';
import { calculateDailyTotals, computeStreak, generateInsights, latestWeight, mealsOn, toDateKey, calculatePercentage } from '@/lib/analytics';
import { MEAL_TYPES } from '@/lib/types';
import { MEAL_TYPE_META } from '@/lib/nutrition';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ProgressRing, fmt } from '@/components/common';
import { InsightsPanel } from '@/components/dashboard/InsightsPanel';
import { AddMealDialog } from '@/components/AddMealDialog';
import { PhotoMealDialog } from '@/components/PhotoMealDialog';

export default function HomePage() {
  const { state, actions } = useStore();
  const navigate = useNavigate();
  const { user, meals, activities, dailyLogs } = state;
  const goals = user!.goals;
  const today = toDateKey(new Date());
  const t = calculateDailyTotals(meals, today, activities, dailyLogs);
  const streak = computeStreak(meals, activities, dailyLogs);
  const insights = useMemo(() => generateInsights(meals, dailyLogs, goals), [meals, dailyLogs, goals]);
  const lastWeight = latestWeight(dailyLogs);
  const todayLog = dailyLogs.find((l) => l.date === today);
  const [weight, setWeight] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const todayMeals = mealsOn(meals, today);
  const pct = goals.dailyCalories ? Math.round((t.calories / goals.dailyCalories) * 100) : 0;
  const remaining = goals.dailyCalories - t.calories;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  const changeWater = (delta: number) => {
    const value = Math.max(0, Math.min(10000, t.water + delta));
    actions.saveDaily(today, { waterIntake: value }).catch((e) => toast.error(e.message));
    if (delta > 0 && value >= goals.dailyWater && t.water < goals.dailyWater) toast.success('Meta de água atingida! 💧🎉');
  };

  const saveWeight = () => {
    const w = parseFloat(weight.replace(',', '.'));
    if (!(w >= 20 && w <= 500)) return toast.error('Informe um peso entre 20 e 500 kg');
    actions
      .saveDaily(today, { weight: w })
      .then(() => {
        toast.success('Peso registrado');
        setWeight('');
      })
      .catch((e) => toast.error(e.message));
  };

  const quick = [
    { icon: Camera, label: 'Foto do prato', onClick: () => setPhotoOpen(true), tone: 'from-emerald-500 to-green-600' },
    { icon: Search, label: 'Buscar alimento', onClick: () => setAddOpen(true), tone: 'from-sky-500 to-blue-600' },
    { icon: Dumbbell, label: 'Atividade', onClick: () => navigate('/atividades'), tone: 'from-orange-500 to-amber-600' },
    { icon: Sparkles, label: 'Perguntar à IA', onClick: () => navigate('/assistente'), tone: 'from-violet-500 to-purple-600' },
  ];

  return (
    <div className="space-y-6">
      {/* Destaque do dia */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-green-600 to-teal-700 p-6 text-white shadow-lg animate-fade-up">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex-1">
            <p className="text-sm text-white/80 first-letter:uppercase">{format(new Date(), "EEEE, d 'de' MMMM", { locale: ptBR })}</p>
            <h1 className="mt-1 text-3xl font-bold">
              {greeting}, {user!.fullName.split(' ')[0]}!
            </h1>
            <p className="mt-2 text-white/90">
              {t.calories === 0
                ? 'Que tal começar registrando sua primeira refeição do dia?'
                : remaining > 0
                  ? `Faltam ${fmt(remaining)} kcal para sua meta de hoje.`
                  : `Você passou ${fmt(-remaining)} kcal da meta — tudo bem, o que conta é a semana.`}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm backdrop-blur">
                <Flame className="h-4 w-4 text-amber-300" /> {streak} {streak === 1 ? 'dia' : 'dias'} seguidos
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm backdrop-blur">
                <Dumbbell className="h-4 w-4" /> {fmt(t.burned)} kcal gastas
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm backdrop-blur">
                <Droplets className="h-4 w-4" /> {fmt(t.water)} ml
              </span>
            </div>
          </div>
          <div className="flex justify-center">
            <ProgressRing value={pct} size={150} stroke={12} color="white">
              <span className="text-3xl font-extrabold">{fmt(t.calories)}</span>
              <span className="text-xs text-white/80">de {fmt(goals.dailyCalories)} kcal</span>
              <span className="mt-1 text-xs font-semibold">{pct}%</span>
            </ProgressRing>
          </div>
        </div>
      </section>

      {/* Ações rápidas */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {quick.map((q, i) => (
          <button
            key={q.label}
            onClick={q.onClick}
            className="group flex items-center gap-3 rounded-2xl border bg-card p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md animate-fade-up"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${q.tone} text-white shadow`}>
              <q.icon className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold">{q.label}</span>
          </button>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Macros */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Macronutrientes de hoje</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { label: 'Proteínas', v: t.protein, g: goals.dailyProtein, color: 'bg-chart-protein' },
              { label: 'Carboidratos', v: t.carbs, g: goals.dailyCarbs, color: 'bg-chart-carbs' },
              { label: 'Gorduras', v: t.fat, g: goals.dailyFat, color: 'bg-chart-fat' },
            ].map((m) => (
              <div key={m.label}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-medium">{m.label}</span>
                  <span className="text-muted-foreground">
                    {fmt(m.v)} / {fmt(m.g)} g
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div className={`h-full rounded-full ${m.color} transition-all duration-700`} style={{ width: `${calculatePercentage(m.v, m.g)}%` }} />
                </div>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">Fibras: {fmt(t.fiber, 1)} g</p>
          </CardContent>
        </Card>

        {/* Água */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <GlassWater className="h-5 w-5 text-info" /> Hidratação
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-end justify-between">
              <p className="text-3xl font-bold text-info">
                {(t.water / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}{' '}
                <span className="text-base font-medium text-muted-foreground">/ {(goals.dailyWater / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1 })} L</span>
              </p>
              <span className="text-sm text-muted-foreground">{Math.round(calculatePercentage(t.water, goals.dailyWater))}%</span>
            </div>
            <Progress value={calculatePercentage(t.water, goals.dailyWater)} className="h-3 [&>div]:bg-info" />
            <div className="flex gap-2">
              <Button variant="outline" size="icon" className="shrink-0" onClick={() => changeWater(-250)} aria-label="Remover 250 ml">
                <Minus className="h-4 w-4" />
              </Button>
              <Button variant="secondary" className="flex-1" onClick={() => changeWater(250)}>
                <Plus className="mr-1 h-4 w-4" /> Copo 250 ml
              </Button>
              <Button variant="secondary" className="flex-1" onClick={() => changeWater(500)}>
                <Plus className="mr-1 h-4 w-4" /> Garrafa 500 ml
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Peso */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Scale className="h-5 w-5 text-violet-500" /> Peso
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-end gap-4">
              <div>
                <p className="text-xs text-muted-foreground">{todayLog?.weight ? 'Hoje' : 'Último registro'}</p>
                <p className="text-3xl font-bold">{lastWeight ? `${fmt(lastWeight, 1)} kg` : '—'}</p>
              </div>
              <div className="pb-1 text-sm text-muted-foreground">
                Alvo: <strong className="text-foreground">{fmt(user!.targetWeight, 1)} kg</strong>
                {lastWeight && <span className="block text-xs">faltam {fmt(Math.abs(lastWeight - user!.targetWeight), 1)} kg</span>}
              </div>
            </div>
            <div className="flex gap-2">
              <Input type="number" step="0.1" inputMode="decimal" placeholder="Ex.: 70,5" value={weight} onChange={(e) => setWeight(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveWeight()} />
              <Button onClick={saveWeight} disabled={!weight}>
                Salvar
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-0 shadow-sm lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Utensils className="h-5 w-5 text-primary" /> Refeições de hoje
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/refeicoes')}>
              Ver todas <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {MEAL_TYPES.map((type) => {
              const list = todayMeals.filter((m) => m.mealType === type);
              const kcal = list.reduce((s, m) => s + m.calories, 0);
              return (
                <div key={type} className="flex items-center gap-3 rounded-xl border p-3">
                  <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${MEAL_TYPE_META[type].color} text-lg`}>
                    {MEAL_TYPE_META[type].emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{type}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {list.length ? list.map((m) => m.name.replace(/\s*\(.*\)$/, '')).join(', ') : 'Nada registrado ainda'}
                    </p>
                  </div>
                  <span className="text-sm font-semibold">{kcal ? `${fmt(kcal)} kcal` : ''}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
        <InsightsPanel insights={insights} />
      </div>

      <AddMealDialog open={addOpen} onOpenChange={setAddOpen} date={today} />
      <PhotoMealDialog open={photoOpen} onOpenChange={setPhotoOpen} date={today} />
    </div>
  );
}
