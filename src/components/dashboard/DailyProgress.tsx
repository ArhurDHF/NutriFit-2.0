import { Flame, Target } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { calculatePercentage } from '@/lib/dashboard-utils';

interface DailyProgressProps {
  consumed: number;
  goal: number;
  burned: number;
}

export function DailyProgress({ consumed, goal, burned }: DailyProgressProps) {
  const percentage = calculatePercentage(consumed, goal);
  const remaining = Math.max(goal - consumed, 0);

  return (
    <Card className="border-0 shadow-lg bg-gradient-to-br from-card to-secondary/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Target className="h-5 w-5 text-primary" />
          Resumo Diário
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Main calories display */}
        <div className="text-center">
          <div className="relative inline-flex items-center justify-center">
            <svg className="w-32 h-32 transform -rotate-90">
              <circle
                className="text-muted"
                strokeWidth="8"
                stroke="currentColor"
                fill="transparent"
                r="56"
                cx="64"
                cy="64"
              />
              <circle
                className="text-primary transition-all duration-500"
                strokeWidth="8"
                strokeDasharray={`${percentage * 3.52} 352`}
                strokeLinecap="round"
                stroke="currentColor"
                fill="transparent"
                r="56"
                cx="64"
                cy="64"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-3xl font-bold text-foreground">{consumed}</span>
              <span className="text-xs text-muted-foreground">de {goal} kcal</span>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Progresso</span>
            <span className="font-medium text-foreground">{percentage.toFixed(0)}%</span>
          </div>
          <Progress value={percentage} className="h-3" />
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-secondary/50 rounded-xl p-3 text-center">
            <p className="text-2xl font-bold text-primary">{consumed}</p>
            <p className="text-xs text-muted-foreground">Consumido</p>
          </div>
          <div className="bg-secondary/50 rounded-xl p-3 text-center">
            <div className="flex items-center justify-center gap-1">
              <Flame className="h-4 w-4 text-destructive" />
              <p className="text-2xl font-bold text-destructive">{burned}</p>
            </div>
            <p className="text-xs text-muted-foreground">Queimado</p>
          </div>
          <div className="bg-secondary/50 rounded-xl p-3 text-center">
            <p className="text-2xl font-bold text-info">{remaining}</p>
            <p className="text-xs text-muted-foreground">Restante</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
