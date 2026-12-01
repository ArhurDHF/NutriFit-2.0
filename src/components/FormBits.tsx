import type { ReactNode, SelectHTMLAttributes } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Goals } from '@/lib/types';
import { cn } from '@/lib/utils';

export function NativeSelect({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select
      {...props}
      className={cn(
        'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
        className
      )}
    >
      {children}
    </select>
  );
}

export function FormField({ label, error, hint, children, htmlFor }: { label: string; error?: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

const GOAL_FIELDS: { key: keyof Omit<Goals, 'weightGoal'>; label: string; unit: string; step?: number }[] = [
  { key: 'dailyCalories', label: 'Calorias', unit: 'kcal/dia' },
  { key: 'dailyProtein', label: 'Proteínas', unit: 'g/dia' },
  { key: 'dailyCarbs', label: 'Carboidratos', unit: 'g/dia' },
  { key: 'dailyFat', label: 'Gorduras', unit: 'g/dia' },
  { key: 'dailyWater', label: 'Água', unit: 'ml/dia', step: 50 },
  { key: 'weeklyExercise', label: 'Exercício', unit: 'min/semana', step: 10 },
];

export function GoalsEditor({ goals, onChange, errors = {} }: { goals: Goals; onChange: (g: Goals) => void; errors?: Record<string, string | undefined> }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {GOAL_FIELDS.map((f) => (
        <FormField key={f.key} label={`${f.label} (${f.unit})`} error={errors[f.key]} htmlFor={f.key}>
          <Input
            id={f.key}
            type="number"
            inputMode="numeric"
            step={f.step ?? 1}
            value={Number.isFinite(goals[f.key]) ? goals[f.key] : ''}
            onChange={(e) => onChange({ ...goals, [f.key]: e.target.value === '' ? NaN : Number(e.target.value) })}
          />
        </FormField>
      ))}
    </div>
  );
}
