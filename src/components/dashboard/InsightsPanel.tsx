import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Insight } from '@/lib/dashboard-utils';
import { 
  Trophy, 
  AlertCircle, 
  TrendingUp, 
  TrendingDown, 
  Target, 
  Flame,
  Lightbulb 
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface InsightsPanelProps {
  insights: Insight[];
}

const iconMap = {
  trophy: Trophy,
  alert: AlertCircle,
  'trending-up': TrendingUp,
  'trending-down': TrendingDown,
  target: Target,
  flame: Flame,
};

const typeStyles = {
  success: {
    bg: 'bg-success/10',
    border: 'border-success/20',
    icon: 'text-success',
    text: 'text-success',
  },
  warning: {
    bg: 'bg-warning/10',
    border: 'border-warning/20',
    icon: 'text-warning',
    text: 'text-warning',
  },
  info: {
    bg: 'bg-info/10',
    border: 'border-info/20',
    icon: 'text-info',
    text: 'text-info',
  },
};

export function InsightsPanel({ insights }: InsightsPanelProps) {
  if (insights.length === 0) {
    return (
      <Card className="border-0 shadow-lg">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-warning" />
            Insights Automáticos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Lightbulb className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>Continue registrando suas refeições para receber insights personalizados!</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-warning" />
          Insights Automáticos
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {insights.map((insight) => {
          const Icon = iconMap[insight.icon];
          const styles = typeStyles[insight.type];
          
          return (
            <div
              key={insight.id}
              className={cn(
                'flex items-start gap-3 p-4 rounded-xl border transition-all hover:scale-[1.01]',
                styles.bg,
                styles.border
              )}
            >
              <div className={cn('p-2 rounded-lg', styles.bg)}>
                <Icon className={cn('h-5 w-5', styles.icon)} />
              </div>
              <p className="text-sm text-foreground leading-relaxed pt-1">
                {insight.message}
              </p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
