import { useEffect, useState } from 'react';
import { format, parseISO, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { FileBarChart, Printer, Download, Share2, Loader2, Flame, Beef, Droplets, Scale, Target, Dumbbell, CalendarCheck, TrendingUp, TrendingDown } from 'lucide-react';
import { toast } from 'sonner';
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { api, triggerDownload } from '@/lib/api';
import type { PeriodReport } from '@/lib/analytics';
import { toDateKey } from '@/lib/analytics';
import type { Goals } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { PageHeader, StatCard, fmt, activityLevelLabel, weightGoalLabel } from '@/components/common';
import { cn } from '@/lib/utils';

type ReportResponse = {
  period: string;
  generatedAt: string;
  profile: { fullName: string; height: number; targetWeight: number; activityLevel: keyof typeof activityLevelLabel };
  goals: Goals;
  report: PeriodReport;
};

const PERIODS = [
  { id: 'week', label: 'Últimos 7 dias' },
  { id: 'month', label: 'Mês atual' },
  { id: 'custom', label: 'Personalizado' },
] as const;

const d = (s: string) => format(parseISO(s), "d 'de' MMM", { locale: ptBR });

export default function ReportsPage() {
  const [period, setPeriod] = useState<'week' | 'month' | 'custom'>('week');
  const [from, setFrom] = useState(toDateKey(subDays(new Date(), 29)));
  const [to, setTo] = useState(toDateKey(new Date()));
  const [data, setData] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const qs = period === 'custom' ? `period=custom&from=${from}&to=${to}` : `period=${period}`;
    api<ReportResponse>(`/reports?${qs}`)
      .then(setData)
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, [period, from, to]);

  const r = data?.report;
  const g = data?.goals;

  function exportCsv() {
    if (!r) return;
    const header = 'data;calorias;proteinas_g;carboidratos_g;gorduras_g;fibras_g;agua_ml;gasto_kcal;peso_kg';
    const rows = r.daily.map((x) => [x.date, x.calories, x.protein, x.carbs, x.fat, x.fiber, x.water, x.burned, x.weight ?? ''].join(';'));
    triggerDownload(new Blob(['\ufeff' + [header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }), `nutrifit-relatorio-${r.from}-a-${r.to}.csv`);
  }

  async function share() {
    if (!r || !g) return;
    const text = `Relatório NutriFit (${d(r.from)} a ${d(r.to)})
• Média: ${r.averages.calories} kcal/dia (meta ${g.dailyCalories})
• Proteína média: ${r.averages.protein} g (meta ${g.dailyProtein} g)
• Dias na faixa calórica: ${r.adherence.caloriesInRange}%
• Água média: ${r.averages.water} ml
• Exercício: ${r.totals.exerciseMinutes} min
${r.weight.change != null ? `• Peso: ${r.weight.start} → ${r.weight.end} kg (${r.weight.change > 0 ? '+' : ''}${r.weight.change} kg)` : ''}`;
    if (navigator.share) await navigator.share({ title: 'Relatório NutriFit', text }).catch(() => undefined);
    else {
      await navigator.clipboard.writeText(text);
      toast.success('Resumo copiado para a área de transferência');
    }
  }

  const macroData = r
    ? [
        { name: 'Proteínas', value: r.macroSplit.protein, color: 'hsl(var(--chart-protein))' },
        { name: 'Carboidratos', value: r.macroSplit.carbs, color: 'hsl(var(--chart-carbs))' },
        { name: 'Gorduras', value: r.macroSplit.fat, color: 'hsl(var(--chart-fat))' },
      ]
    : [];

  return (
    <div className="space-y-6 print:space-y-4">
      <PageHeader
        icon={FileBarChart}
        title="Relatório do período"
        subtitle="Resumo para acompanhar sua evolução e levar ao seu nutricionista."
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="outline" size="sm" onClick={share} disabled={!r}>
              <Share2 className="mr-2 h-4 w-4" /> Compartilhar
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!r}>
              <Download className="mr-2 h-4 w-4" /> CSV
            </Button>
            <Button size="sm" onClick={() => window.print()} disabled={!r}>
              <Printer className="mr-2 h-4 w-4" /> Imprimir / PDF
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <div className="inline-flex rounded-xl border bg-card p-1">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={cn('rounded-lg px-3 py-1.5 text-sm font-medium transition', period === p.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              {p.label}
            </button>
          ))}
        </div>
        {period === 'custom' && (
          <div className="flex items-center gap-2">
            <Input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className="w-40" />
            <span className="text-muted-foreground">até</span>
            <Input type="date" value={to} min={from} max={toDateKey(new Date())} onChange={(e) => e.target.value && setTo(e.target.value)} className="w-40" />
          </div>
        )}
        {loading && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      </div>

      {r && g && data && (
        <>
          <Card className="border-0 shadow-sm">
            <CardContent className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-lg font-semibold">{data.profile.fullName}</p>
                <p className="text-sm text-muted-foreground">
                  {d(r.from)} a {d(r.to)} de {format(parseISO(r.to), 'yyyy')} · {r.daysWithRecords} de {r.days} dias com registro
                </p>
              </div>
              <div className="text-sm text-muted-foreground sm:text-right">
                <p>
                  Objetivo: <strong className="text-foreground">{weightGoalLabel[g.weightGoal]}</strong> · Atividade: {activityLevelLabel[data.profile.activityLevel]}
                </p>
                <p>Altura {data.profile.height} cm · Peso-alvo {data.profile.targetWeight} kg</p>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={Flame} label="Média de calorias" value={`${fmt(r.averages.calories)} kcal`} hint={`Meta: ${fmt(g.dailyCalories)} kcal`} />
            <StatCard icon={Beef} label="Média de proteínas" value={`${fmt(r.averages.protein, 1)} g`} tone="info" hint={`Meta: ${g.dailyProtein} g`} />
            <StatCard icon={Droplets} label="Média de água" value={`${fmt(r.averages.water)} ml`} tone="info" hint={`Meta: ${fmt(g.dailyWater)} ml`} />
            <StatCard
              icon={Scale}
              label="Variação de peso"
              value={r.weight.change != null ? `${r.weight.change > 0 ? '+' : ''}${fmt(r.weight.change, 1)} kg` : '—'}
              tone="violet"
              hint={r.weight.start != null ? `${fmt(r.weight.start, 1)} → ${fmt(r.weight.end!, 1)} kg` : 'Sem pesagens no período'}
            />
            <StatCard icon={Dumbbell} label="Exercício" value={`${r.totals.exerciseMinutes} min`} tone="warning" hint={`${r.totals.activities} atividades · ${fmt(r.totals.burned)} kcal`} />
            <StatCard icon={CalendarCheck} label="Refeições registradas" value={r.totals.meals} hint={`Fibras: ${fmt(r.averages.fiber, 1)} g/dia`} />
            <StatCard
              icon={r.previousPeriodCaloriesChange >= 0 ? TrendingUp : TrendingDown}
              label="vs. período anterior"
              value={`${r.previousPeriodCaloriesChange > 0 ? '+' : ''}${fmt(r.previousPeriodCaloriesChange, 1)}%`}
              tone="primary"
              hint="Total de calorias"
            />
            <StatCard icon={Target} label="Dias na faixa calórica" value={`${r.adherence.caloriesInRange}%`} hint="Entre 90% e 110% da meta" />
          </div>

          <div className="grid gap-6 lg:grid-cols-3 print:grid-cols-3">
            <Card className="border-0 shadow-sm lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Calorias por dia × meta</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={r.daily.map((x) => ({ ...x, label: format(parseISO(x.date), 'dd/MM'), goal: g.dailyCalories }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12 }} />
                    <Bar dataKey="calories" name="Calorias" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                    <Line dataKey="goal" name="Meta" stroke="hsl(var(--muted-foreground))" strokeDasharray="5 5" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Distribuição de macronutrientes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={macroData} dataKey="value" innerRadius={45} outerRadius={70} paddingAngle={3}>
                        {macroData.map((m) => (
                          <Cell key={m.name} fill={m.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => `${v}%`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1 text-sm">
                  {macroData.map((m) => (
                    <div key={m.name} className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ background: m.color }} />
                      {m.name}
                      <span className="ml-auto font-semibold">{m.value}%</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Aderência às metas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  ['Calorias dentro da faixa (90–110%)', r.adherence.caloriesInRange],
                  ['Meta de proteína atingida', r.adherence.proteinReached],
                  ['Meta de água atingida', r.adherence.waterReached],
                ].map(([label, v]) => (
                  <div key={label as string}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{label}</span>
                      <span className="font-semibold">{v}%</span>
                    </div>
                    <Progress value={v as number} className="h-2" />
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-2 pt-2 text-sm">
                  {r.mealTypeDistribution.map((m) => (
                    <div key={m.mealType} className="rounded-xl bg-muted/50 p-2">
                      <p className="text-xs text-muted-foreground">{m.mealType}</p>
                      <p className="font-semibold">{fmt(m.calories / Math.max(1, r.daysWithRecords))} kcal/dia</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Alimentos mais frequentes</CardTitle>
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2">Alimento</th>
                      <th className="py-2 text-right">Vezes</th>
                      <th className="py-2 text-right">kcal total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.topFoods.map((f) => (
                      <tr key={f.name} className="border-b last:border-0">
                        <td className="py-2">{f.name}</td>
                        <td className="py-2 text-right">{f.count}</td>
                        <td className="py-2 text-right">{fmt(f.calories)}</td>
                      </tr>
                    ))}
                    {r.topFoods.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-muted-foreground">
                          Sem refeições no período
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            Gerado pelo NutriFit em {format(parseISO(data.generatedAt), "dd/MM/yyyy 'às' HH:mm")}. Valores calculados a partir dos registros do usuário e da base TACO; não
            constituem diagnóstico ou prescrição.
          </p>
        </>
      )}
    </div>
  );
}
