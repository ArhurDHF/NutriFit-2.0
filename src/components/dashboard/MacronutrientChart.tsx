import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { calculatePercentage } from '@/lib/dashboard-utils';
import { Beef, Wheat, Droplets } from 'lucide-react';

interface MacronutrientChartProps {
  protein: number;
  carbs: number;
  fat: number;
  proteinGoal: number;
  carbsGoal: number;
  fatGoal: number;
}

export function MacronutrientChart({
  protein,
  carbs,
  fat,
  proteinGoal,
  carbsGoal,
  fatGoal,
}: MacronutrientChartProps) {
  const pieData = [
    { name: 'Proteína', value: protein * 4, grams: protein, color: 'hsl(var(--chart-protein))' },
    { name: 'Carboidratos', value: carbs * 4, grams: carbs, color: 'hsl(var(--chart-carbs))' },
    { name: 'Gordura', value: fat * 9, grams: fat, color: 'hsl(var(--chart-fat))' },
  ];

  const macros = [
    {
      name: 'Proteína',
      current: protein,
      goal: proteinGoal,
      icon: Beef,
      color: 'text-info',
      bgColor: 'bg-info/10',
      progressColor: 'bg-info',
    },
    {
      name: 'Carboidratos',
      current: carbs,
      goal: carbsGoal,
      icon: Wheat,
      color: 'text-warning',
      bgColor: 'bg-warning/10',
      progressColor: 'bg-warning',
    },
    {
      name: 'Gordura',
      current: fat,
      goal: fatGoal,
      icon: Droplets,
      color: 'text-destructive',
      bgColor: 'bg-destructive/10',
      progressColor: 'bg-destructive',
    },
  ];

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-card border border-border rounded-lg p-3 shadow-lg">
          <p className="font-medium text-foreground">{data.name}</p>
          <p className="text-sm text-muted-foreground">{data.grams}g ({data.value} kcal)</p>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold">Macronutrientes</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Pie Chart */}
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={70}
                paddingAngle={5}
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Macro bars */}
        <div className="space-y-4">
          {macros.map((macro) => {
            const percentage = calculatePercentage(macro.current, macro.goal);
            const Icon = macro.icon;
            
            return (
              <div key={macro.name} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`p-1.5 rounded-lg ${macro.bgColor}`}>
                      <Icon className={`h-4 w-4 ${macro.color}`} />
                    </div>
                    <span className="text-sm font-medium text-foreground">{macro.name}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{macro.current}g</span> / {macro.goal}g
                  </span>
                </div>
                <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className={`absolute h-full ${macro.progressColor} transition-all duration-500 rounded-full`}
                    style={{ width: `${Math.min(percentage, 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex justify-center gap-4 pt-2">
          {pieData.map((item) => (
            <div key={item.name} className="flex items-center gap-1.5">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: item.color }}
              />
              <span className="text-xs text-muted-foreground">{item.name}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
