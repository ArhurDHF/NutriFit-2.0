import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { WeeklyComparison as WeeklyComparisonType } from '@/lib/dashboard-utils';
import { ArrowUp, ArrowDown, Minus, GitCompare } from 'lucide-react';
import { cn } from '@/lib/utils';

interface WeekComparisonProps {
  comparison: WeeklyComparisonType;
}

interface StatItemProps {
  label: string;
  diff: number;
  unit?: string;
  invertColors?: boolean;
}

function StatItem({ label, diff, unit = '%', invertColors = false }: StatItemProps) {
  const isPositive = diff > 0;
  const isNeutral = Math.abs(diff) < 1;
  
  // For calories/carbs, decrease might be good (if trying to lose weight)
  // For protein, increase is usually good
  const goodChange = invertColors ? !isPositive : isPositive;
  
  const getStatusColor = () => {
    if (isNeutral) return 'text-muted-foreground';
    return goodChange ? 'text-success' : 'text-destructive';
  };
  
  const getBgColor = () => {
    if (isNeutral) return 'bg-muted/50';
    return goodChange ? 'bg-success/10' : 'bg-destructive/10';
  };

  return (
    <div className={cn('p-4 rounded-xl text-center', getBgColor())}>
      <p className="text-sm text-muted-foreground mb-1">{label}</p>
      <div className={cn('flex items-center justify-center gap-1', getStatusColor())}>
        {isNeutral ? (
          <Minus className="h-4 w-4" />
        ) : isPositive ? (
          <ArrowUp className="h-4 w-4" />
        ) : (
          <ArrowDown className="h-4 w-4" />
        )}
        <span className="text-xl font-bold">
          {isNeutral ? '0' : Math.abs(diff).toFixed(0)}{unit}
        </span>
      </div>
    </div>
  );
}

export function WeekComparison({ comparison }: WeekComparisonProps) {
  const currentTotal = comparison.currentWeek.reduce((sum, d) => sum + d.calories, 0);
  const previousTotal = comparison.previousWeek.reduce((sum, d) => sum + d.calories, 0);
  
  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <GitCompare className="h-5 w-5 text-primary" />
          Comparação Semanal
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Weekly summary */}
        <div className="grid grid-cols-2 gap-4 p-4 bg-muted/30 rounded-xl">
          <div className="text-center">
            <p className="text-sm text-muted-foreground">Semana Atual</p>
            <p className="text-2xl font-bold text-foreground">{currentTotal.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">calorias totais</p>
          </div>
          <div className="text-center">
            <p className="text-sm text-muted-foreground">Semana Anterior</p>
            <p className="text-2xl font-bold text-foreground">{previousTotal.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">calorias totais</p>
          </div>
        </div>

        {/* Comparison stats */}
        <div className="grid grid-cols-2 gap-3">
          <StatItem label="Calorias" diff={comparison.caloriesDiff} />
          <StatItem label="Proteína" diff={comparison.proteinDiff} invertColors />
          <StatItem label="Carboidratos" diff={comparison.carbsDiff} />
          <StatItem label="Gordura" diff={comparison.fatDiff} />
        </div>

        {/* Legend */}
        <div className="flex justify-center gap-6 pt-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <ArrowUp className="h-3 w-3 text-success" />
            <span>Aumento</span>
          </div>
          <div className="flex items-center gap-1">
            <ArrowDown className="h-3 w-3 text-destructive" />
            <span>Redução</span>
          </div>
          <div className="flex items-center gap-1">
            <Minus className="h-3 w-3" />
            <span>Estável</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
