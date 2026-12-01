import { useEffect, useMemo, useState } from 'react';
import { format, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Dumbbell, Flame, Timer, Trash2, Loader2, Plus, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useStore } from '@/lib/store';
import { api } from '@/lib/api';
import { activitiesOn, dayOf, latestWeight, toDateKey, formatDateLabel, calculatePercentage } from '@/lib/analytics';
import { activitySchema } from '@/lib/validations';
import type { Intensity } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { PageHeader, EmptyState, StatCard, fmt, intensityLabel } from '@/components/common';
import { FormField } from '@/components/FormBits';
import { cn } from '@/lib/utils';

type CatalogItem = { name: string; description: string; met: Record<Intensity, number> };

const EMOJI: Record<string, string> = {
  Caminhada: '🚶',
  Corrida: '🏃',
  Ciclismo: '🚴',
  Natação: '🏊',
  Musculação: '🏋️',
  Yoga: '🧘',
  'Treino HIIT': '⚡',
  Futebol: '⚽',
  Dança: '💃',
  Pilates: '🤸',
  'Funcional / Crossfit': '🔥',
  Spinning: '🚲',
  Lutas: '🥊',
  'Tarefas domésticas': '🧹',
};

export default function ActivitiesPage() {
  const { state, actions } = useStore();
  const goals = state.user!.goals;
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [selected, setSelected] = useState<CatalogItem | null>(null);
  const [duration, setDuration] = useState(30);
  const [intensity, setIntensity] = useState<Intensity>('moderate');
  const [date, setDate] = useState(toDateKey(new Date()));
  const [time, setTime] = useState(format(new Date(), 'HH:mm'));
  const [notes, setNotes] = useState('');
  const [override, setOverride] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const weight = latestWeight(state.dailyLogs) ?? state.user!.targetWeight;

  useEffect(() => {
    api<{ items: CatalogItem[] }>('/activities/catalog').then((r) => setCatalog(r.items)).catch(() => undefined);
  }, []);

  const estimated = selected ? Math.round(selected.met[intensity] * weight * (duration / 60)) : 0;
  const calories = override ?? estimated;

  const last7 = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = toDateKey(subDays(new Date(), 6 - i));
        const list = activitiesOn(state.activities, d);
        return { date: d, label: formatDateLabel(d), minutes: list.reduce((s, a) => s + a.durationMin, 0), kcal: list.reduce((s, a) => s + a.caloriesBurned, 0) };
      }),
    [state.activities]
  );
  const weekMinutes = last7.reduce((s, d) => s + d.minutes, 0);
  const weekKcal = last7.reduce((s, d) => s + d.kcal, 0);
  const history = [...state.activities].reverse().slice(0, 15);

  async function save() {
    if (!selected) return;
    const payload = { activityType: selected.name, durationMin: duration, caloriesBurned: calories, intensity, notes: notes || null, performedAt: `${date}T${time}:00` };
    const parsed = activitySchema.safeParse(payload);
    if (!parsed.success) return toast.error(parsed.error.errors[0]?.message);
    setSaving(true);
    try {
      await actions.addActivity(parsed.data);
      toast.success(`${selected.name} registrada: ${calories} kcal 💪`);
      setSelected(null);
      setNotes('');
      setOverride(null);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={Dumbbell} title="Atividades físicas" subtitle="Gasto calórico estimado por MET × peso corporal × duração (Compêndio de Atividades Físicas)." />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard icon={Timer} label="Minutos nos últimos 7 dias" value={`${weekMinutes} min`} tone="info" hint={<Progress value={calculatePercentage(weekMinutes, goals.weeklyExercise)} className="h-1.5" />} />
        <StatCard icon={Flame} label="Gasto nos últimos 7 dias" value={`${fmt(weekKcal)} kcal`} tone="warning" />
        <StatCard
          icon={Trophy}
          label="Meta semanal"
          value={`${goals.weeklyExercise} min`}
          tone="primary"
          hint={weekMinutes >= goals.weeklyExercise ? '🎉 Meta da semana atingida!' : `Faltam ${goals.weeklyExercise - weekMinutes} min`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="border-0 shadow-sm lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{selected ? `Registrar ${selected.name.toLowerCase()}` : 'Escolha a atividade'}</CardTitle>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {catalog.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => {
                      setSelected(c);
                      setOverride(null);
                    }}
                    className="flex items-center gap-2 rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:border-primary hover:shadow-sm"
                  >
                    <span className="text-2xl">{EMOJI[c.name] ?? '🏅'}</span>
                    <span>
                      <span className="block text-sm font-semibold">{c.name}</span>
                      <span className="block text-[11px] text-muted-foreground">{c.description}</span>
                    </span>
                  </button>
                ))}
                {catalog.length === 0 && <Loader2 className="col-span-full mx-auto my-6 h-6 w-6 animate-spin text-muted-foreground" />}
              </div>
            ) : (
              <div className="space-y-5 animate-fade-up">
                <div>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="font-medium">Duração</span>
                    <span className="font-bold text-primary">{duration} min</span>
                  </div>
                  <Slider value={[duration]} min={5} max={180} step={5} onValueChange={([v]) => (setDuration(v), setOverride(null))} />
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium">Intensidade</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['low', 'moderate', 'high'] as Intensity[]).map((i) => (
                      <button
                        key={i}
                        onClick={() => (setIntensity(i), setOverride(null))}
                        className={cn('rounded-xl border-2 py-2 text-sm font-medium transition', intensity === i ? 'border-primary bg-primary/10 text-primary' : 'border-border')}
                      >
                        {intensityLabel[i]}
                        <span className="block text-[10px] font-normal text-muted-foreground">MET {selected.met[i]}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <FormField label="Data" htmlFor="adate">
                    <Input id="adate" type="date" value={date} max={toDateKey(new Date())} onChange={(e) => setDate(e.target.value)} />
                  </FormField>
                  <FormField label="Horário" htmlFor="atime">
                    <Input id="atime" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                  </FormField>
                  <FormField label="Calorias (kcal)" htmlFor="akcal" hint={`Estimado p/ ${fmt(weight, 1)} kg`}>
                    <Input id="akcal" type="number" value={calories} onChange={(e) => setOverride(Number(e.target.value))} />
                  </FormField>
                </div>
                <FormField label="Observações (opcional)" htmlFor="anotes">
                  <Textarea id="anotes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: treino de pernas, 5 km no parque..." />
                </FormField>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => setSelected(null)}>
                    Voltar
                  </Button>
                  <Button className="flex-1" onClick={save} disabled={saving}>
                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />} Registrar {calories} kcal
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Minutos por dia</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last7}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} axisLine={false} tickLine={false} width={30} />
                <Tooltip cursor={{ fill: 'hsl(var(--muted))' }} contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12 }} formatter={(v: number) => [`${v} min`, 'Duração']} />
                <Bar dataKey="minutes" fill="hsl(var(--info))" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Histórico</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {history.length === 0 && <EmptyState icon={Dumbbell} title="Nenhuma atividade registrada" />}
          {history.map((a) => (
            <div key={a.id} className="group flex items-center gap-3 py-3">
              <span className="text-2xl">{EMOJI[a.activityType] ?? '🏅'}</span>
              <div className="flex-1">
                <p className="text-sm font-medium">{a.activityType}</p>
                <p className="text-xs text-muted-foreground">
                  {format(new Date(`${dayOf(a.performedAt)}T12:00:00`), "d 'de' MMM", { locale: ptBR })} · {a.durationMin} min · {intensityLabel[a.intensity]}
                  {a.notes ? ` · ${a.notes}` : ''}
                </p>
              </div>
              <span className="text-sm font-semibold text-warning">{fmt(a.caloriesBurned)} kcal</span>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 sm:opacity-0 sm:group-hover:opacity-100"
                onClick={() => actions.deleteActivity(a.id).then(() => toast.success('Atividade excluída')).catch((e) => toast.error(e.message))}
                aria-label="Excluir"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
