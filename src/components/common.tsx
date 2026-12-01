import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PageHeader({ icon: Icon, title, subtitle, actions }: { icon: LucideIcon; title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Icon className="h-5 w-5 text-primary" />
          </span>
          {title}
        </h1>
        {subtitle && <p className="text-muted-foreground mt-1 text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function ProgressRing({
  value,
  size = 120,
  stroke = 10,
  color = 'hsl(var(--primary))',
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          style={{ transition: 'stroke-dashoffset 0.8s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = 'primary',
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'primary' | 'info' | 'warning' | 'destructive' | 'violet';
  className?: string;
}) {
  const tones = {
    primary: 'bg-primary/10 text-primary',
    info: 'bg-info/10 text-info',
    warning: 'bg-warning/10 text-warning',
    destructive: 'bg-destructive/10 text-destructive',
    violet: 'bg-violet-500/10 text-violet-500',
  };
  return (
    <div className={cn('rounded-2xl border bg-card p-4 shadow-sm transition hover:shadow-md', className)}>
      <div className="flex items-center gap-3">
        <span className={cn('inline-flex h-10 w-10 items-center justify-center rounded-xl', tones[tone])}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground truncate">{label}</p>
          <p className="text-xl font-bold text-foreground leading-tight">{value}</p>
        </div>
      </div>
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 text-muted-foreground">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-muted mb-3">
        <Icon className="h-7 w-7 opacity-60" />
      </span>
      <p className="font-medium text-foreground">{title}</p>
      {children && <div className="mt-1 text-sm max-w-sm">{children}</div>}
    </div>
  );
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i} className="text-foreground">{part.slice(2, -2)}</strong>;
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

/** Renderiza o texto simples com marcações leves (**negrito**, listas) retornado pelo assistente. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const lines = text.split('\n');
  const out: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) out.push(<ul key={`ul-${out.length}`} className="list-disc pl-5 space-y-1 my-1">{list}</ul>);
    list = [];
  };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (/^[-•*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      list.push(<li key={i}>{inline(line.replace(/^([-•*]|\d+\.)\s+/, ''))}</li>);
      return;
    }
    flush();
    if (!line) return;
    if (/^\*\*[^*]+\*\*:?$/.test(line) || /^#{1,4}\s/.test(line)) {
      out.push(<p key={i} className="font-semibold text-foreground mt-3 first:mt-0">{line.replace(/^#{1,4}\s/, '').replace(/\*\*/g, '')}</p>);
    } else {
      out.push(<p key={i} className="my-1">{inline(line)}</p>);
    }
  });
  flush();
  return <div className={cn('text-sm leading-relaxed', className)}>{out}</div>;
}

export const fmt = (n: number, digits = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export const intensityLabel = { low: 'Leve', moderate: 'Moderada', high: 'Intensa' } as const;
export const activityLevelLabel = {
  sedentary: 'Sedentário',
  light: 'Leve',
  moderate: 'Moderado',
  very: 'Intenso',
  extra: 'Extra',
} as const;
export const weightGoalLabel = { lose: 'Perder peso', maintain: 'Manter peso', gain: 'Ganhar massa' } as const;
