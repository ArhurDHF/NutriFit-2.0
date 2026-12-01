import { Trophy, Flame, Droplets, Dumbbell, Target, Star, Award } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Achievement } from '@/lib/analytics';
import { cn } from '@/lib/utils';

const ICONS = { trophy: Trophy, flame: Flame, droplets: Droplets, dumbbell: Dumbbell, target: Target, star: Star };

export function Achievements({ items, streak }: { items: Achievement[]; streak: number }) {
  const unlocked = items.filter((i) => i.unlocked).length;
  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Award className="h-5 w-5 text-warning" />
          Conquistas
          <span className="ml-auto text-sm font-normal text-muted-foreground">
            {unlocked}/{items.length}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mb-4 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-orange-500/15 to-amber-400/10 p-3">
          <Flame className="h-8 w-8 text-orange-500" />
          <div>
            <p className="text-2xl font-extrabold leading-none">{streak}</p>
            <p className="text-xs text-muted-foreground">dias seguidos registrando</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          {items.map((a) => {
            const Icon = ICONS[a.icon];
            return (
              <div
                key={a.id}
                title={a.description}
                className={cn(
                  'flex flex-col items-center rounded-xl border p-3 text-center transition',
                  a.unlocked ? 'border-warning/40 bg-warning/10' : 'opacity-50 grayscale'
                )}
              >
                <Icon className={cn('h-6 w-6', a.unlocked ? 'text-warning' : 'text-muted-foreground')} />
                <p className="mt-1 text-xs font-semibold leading-tight">{a.title}</p>
                <p className="text-[10px] text-muted-foreground leading-tight">{a.description}</p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
