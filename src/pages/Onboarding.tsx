import { useMemo, useState } from 'react';
import { Apple, ArrowLeft, ArrowRight, Check, Loader2, Flame, Scale, Target, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/lib/store';
import { calculateAge, calculateBMI, calculateBMR, suggestGoals, toDateKey } from '@/lib/analytics';
import { profileSchema, goalsSchema } from '@/lib/validations';
import type { ActivityLevel, Gender, Goals, WeightGoal } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { FormField, GoalsEditor, NativeSelect } from '@/components/FormBits';
import { activityLevelLabel, fmt } from '@/components/common';
import { cn } from '@/lib/utils';

const GOAL_OPTIONS: { value: WeightGoal; label: string; text: string; icon: typeof Minus }[] = [
  { value: 'lose', label: 'Perder peso', text: 'Déficit moderado de ~500 kcal', icon: TrendingDown },
  { value: 'maintain', label: 'Manter', text: 'Equilíbrio entre consumo e gasto', icon: Minus },
  { value: 'gain', label: 'Ganhar massa', text: 'Superávit leve de ~300 kcal', icon: TrendingUp },
];

export default function Onboarding() {
  const { state, actions } = useStore();
  const user = state.user!;
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [p, setP] = useState({
    gender: 'female' as Gender,
    height: 165,
    weight: 70,
    targetWeight: 65,
    activityLevel: 'moderate' as ActivityLevel,
  });
  const [weightGoal, setWeightGoal] = useState<WeightGoal>('lose');
  const age = calculateAge(user.birthDate);
  const suggested = useMemo(
    () => suggestGoals({ weightKg: p.weight, heightCm: p.height, age, gender: p.gender, activityLevel: p.activityLevel, weightGoal }),
    [p, age, weightGoal]
  );
  const [goals, setGoals] = useState<Goals | null>(null);
  const effectiveGoals = goals ?? suggested;

  function next() {
    if (step === 0) {
      const parsed = profileSchema.safeParse({ fullName: user.fullName, birthDate: user.birthDate, ...p });
      const weightOk = p.weight >= 20 && p.weight <= 500;
      if (!parsed.success || !weightOk) {
        const errs: Record<string, string> = {};
        parsed.error?.errors.forEach((e) => (errs[String(e.path[0])] ||= e.message));
        if (!weightOk) errs.weight = 'Peso deve estar entre 20 e 500 kg';
        return setErrors(errs);
      }
    }
    if (step === 1) setGoals(null);
    setErrors({});
    setStep((s) => s + 1);
  }

  async function finish() {
    const parsed = goalsSchema.safeParse(effectiveGoals);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.errors.forEach((e) => (errs[String(e.path[0])] ||= e.message));
      return setErrors(errs);
    }
    setSaving(true);
    try {
      await actions.updateProfile({
        fullName: user.fullName,
        birthDate: user.birthDate,
        gender: p.gender,
        height: p.height,
        targetWeight: p.targetWeight,
        activityLevel: p.activityLevel,
        goals: parsed.data,
      });
      await actions.saveDaily(toDateKey(new Date()), { weight: p.weight });
      toast.success('Tudo pronto! Bem-vindo(a) ao NutriFit 🎉');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const bmi = calculateBMI(p.weight, p.height);
  const bmr = Math.round(calculateBMR(p.weight, p.height, age, p.gender));

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-background to-teal-50 dark:from-emerald-950/30 dark:via-background dark:to-teal-950/30 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl border bg-card p-6 shadow-xl sm:p-10 animate-fade-up">
        <div className="flex items-center gap-2 mb-6">
          <Apple className="h-7 w-7 text-primary" />
          <span className="font-bold text-lg">NutriFit</span>
          <span className="ml-auto text-sm text-muted-foreground">Passo {step + 1} de 3</span>
        </div>
        <Progress value={((step + 1) / 3) * 100} className="mb-8 h-2" />

        {step === 0 && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold">Olá, {user.fullName.split(' ')[0]}! Conte um pouco sobre você</h1>
              <p className="text-muted-foreground">Usamos esses dados apenas para calcular suas metas sugeridas.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Sexo biológico" htmlFor="gender">
                <NativeSelect id="gender" value={p.gender} onChange={(e) => setP({ ...p, gender: e.target.value as Gender })}>
                  <option value="female">Feminino</option>
                  <option value="male">Masculino</option>
                  <option value="other">Prefiro não informar</option>
                </NativeSelect>
              </FormField>
              <FormField label="Nível de atividade" htmlFor="activityLevel" error={errors.activityLevel}>
                <NativeSelect id="activityLevel" value={p.activityLevel} onChange={(e) => setP({ ...p, activityLevel: e.target.value as ActivityLevel })}>
                  {Object.entries(activityLevelLabel).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField label="Altura (cm)" htmlFor="height" error={errors.height}>
                <Input id="height" type="number" value={p.height} onChange={(e) => setP({ ...p, height: Number(e.target.value) })} />
              </FormField>
              <FormField label="Peso atual (kg)" htmlFor="weight" error={errors.weight}>
                <Input id="weight" type="number" step="0.1" value={p.weight} onChange={(e) => setP({ ...p, weight: Number(e.target.value) })} />
              </FormField>
              <FormField label="Peso desejado (kg)" htmlFor="targetWeight" error={errors.targetWeight}>
                <Input id="targetWeight" type="number" step="0.1" value={p.targetWeight} onChange={(e) => setP({ ...p, targetWeight: Number(e.target.value) })} />
              </FormField>
              <div className="rounded-xl bg-muted/50 p-4 text-sm">
                <p className="text-muted-foreground">IMC atual</p>
                <p className="text-2xl font-bold">{bmi || '—'}</p>
                <p className="text-xs text-muted-foreground">Indicador geral; não é diagnóstico.</p>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold">Qual é o seu objetivo?</h1>
              <p className="text-muted-foreground">Você pode mudar isso quando quiser.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {GOAL_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setWeightGoal(o.value)}
                  className={cn(
                    'rounded-2xl border-2 p-5 text-left transition hover:shadow-md',
                    weightGoal === o.value ? 'border-primary bg-primary/5' : 'border-border'
                  )}
                >
                  <o.icon className={cn('h-7 w-7 mb-3', weightGoal === o.value ? 'text-primary' : 'text-muted-foreground')} />
                  <p className="font-semibold">{o.label}</p>
                  <p className="text-xs text-muted-foreground mt-1">{o.text}</p>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-muted/50 p-3">
                <Flame className="mx-auto h-5 w-5 text-warning" />
                <p className="text-xs text-muted-foreground mt-1">Metabolismo basal</p>
                <p className="font-bold">{fmt(bmr)} kcal</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <Target className="mx-auto h-5 w-5 text-primary" />
                <p className="text-xs text-muted-foreground mt-1">Meta sugerida</p>
                <p className="font-bold">{fmt(suggested.dailyCalories)} kcal</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <Scale className="mx-auto h-5 w-5 text-info" />
                <p className="text-xs text-muted-foreground mt-1">Diferença p/ alvo</p>
                <p className="font-bold">{fmt(p.weight - p.targetWeight, 1)} kg</p>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold">Suas metas diárias</h1>
              <p className="text-muted-foreground">
                Calculadas pela equação de Mifflin-St Jeor. São um ponto de partida: ajuste à vontade ou conforme orientação do seu nutricionista.
              </p>
            </div>
            <GoalsEditor goals={effectiveGoals} onChange={setGoals} errors={errors} />
          </div>
        )}

        <div className="mt-10 flex justify-between">
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
          </Button>
          {step < 2 ? (
            <Button onClick={next}>
              Continuar <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={finish} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />} Começar a usar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
