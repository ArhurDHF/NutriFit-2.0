import { useState } from 'react';
import { addDays, format, parseISO, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { UtensilsCrossed, ChevronLeft, ChevronRight, Camera, Plus, Pencil, Trash2, Sparkles, BookOpen, Search, PenLine } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/lib/store';
import { calculateDailyTotals, mealsOn, toDateKey, calculatePercentage } from '@/lib/analytics';
import { MEAL_TYPES, type Meal, type MealType } from '@/lib/types';
import { MEAL_TYPE_META } from '@/lib/nutrition';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { PageHeader, EmptyState, fmt } from '@/components/common';
import { AddMealDialog } from '@/components/AddMealDialog';
import { PhotoMealDialog } from '@/components/PhotoMealDialog';

const SOURCE_BADGE: Record<Meal['source'], { label: string; icon: typeof Camera }> = {
  photo: { label: 'Foto', icon: Camera },
  ai: { label: 'IA', icon: Sparkles },
  recipe: { label: 'Receita', icon: BookOpen },
  search: { label: 'TACO', icon: Search },
  manual: { label: 'Manual', icon: PenLine },
};

export default function MealsPage() {
  const { state, actions } = useStore();
  const goals = state.user!.goals;
  const [date, setDate] = useState(toDateKey(new Date()));
  const [addOpen, setAddOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [mealType, setMealType] = useState<MealType | undefined>();
  const [editing, setEditing] = useState<Meal | null>(null);
  const [toDelete, setToDelete] = useState<Meal | null>(null);
  const isToday = date === toDateKey(new Date());
  const meals = mealsOn(state.meals, date);
  const t = calculateDailyTotals(state.meals, date);

  const openAdd = (type?: MealType) => {
    setEditing(null);
    setMealType(type);
    setAddOpen(true);
  };

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await actions.deleteMeal(toDelete.id);
      toast.success('Refeição excluída');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setToDelete(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={UtensilsCrossed}
        title="Refeições"
        subtitle="Busque na base TACO, use receitas ou fotografe o prato."
        actions={
          <>
            <Button variant="outline" onClick={() => setPhotoOpen(true)}>
              <Camera className="mr-2 h-4 w-4" /> Por foto
            </Button>
            <Button onClick={() => openAdd()}>
              <Plus className="mr-2 h-4 w-4" /> Registrar
            </Button>
          </>
        }
      />

      {/* Navegação por data */}
      <div className="flex items-center gap-2 rounded-2xl border bg-card p-2 shadow-sm">
        <Button variant="ghost" size="icon" onClick={() => setDate(toDateKey(subDays(parseISO(date), 1)))} aria-label="Dia anterior">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 text-center">
          <p className="font-semibold capitalize">{isToday ? 'Hoje' : format(parseISO(date), "EEEE", { locale: ptBR })}</p>
          <p className="text-xs text-muted-foreground">{format(parseISO(date), "d 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>
        </div>
        <Input type="date" value={date} max={toDateKey(new Date())} onChange={(e) => e.target.value && setDate(e.target.value)} className="hidden w-40 sm:block" />
        <Button variant="ghost" size="icon" disabled={isToday} onClick={() => setDate(toDateKey(addDays(parseISO(date), 1)))} aria-label="Próximo dia">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      {/* Resumo do dia */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Calorias', v: t.calories, g: goals.dailyCalories, unit: 'kcal', color: 'bg-primary' },
          { label: 'Proteínas', v: t.protein, g: goals.dailyProtein, unit: 'g', color: 'bg-chart-protein' },
          { label: 'Carboidratos', v: t.carbs, g: goals.dailyCarbs, unit: 'g', color: 'bg-chart-carbs' },
          { label: 'Gorduras', v: t.fat, g: goals.dailyFat, unit: 'g', color: 'bg-chart-fat' },
        ].map((m) => (
          <div key={m.label} className="rounded-2xl border bg-card p-4 shadow-sm">
            <p className="text-xs text-muted-foreground">{m.label}</p>
            <p className="text-xl font-bold">
              {fmt(m.v)} <span className="text-sm font-normal text-muted-foreground">/ {fmt(m.g)} {m.unit}</span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className={`h-full ${m.color} transition-all duration-700`} style={{ width: `${calculatePercentage(m.v, m.g)}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {MEAL_TYPES.map((type) => {
          const list = meals.filter((m) => m.mealType === type);
          const kcal = list.reduce((s, m) => s + m.calories, 0);
          return (
            <section key={type} className="rounded-2xl border bg-card shadow-sm animate-fade-up">
              <header className="flex items-center gap-3 border-b p-4">
                <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${MEAL_TYPE_META[type].color} text-lg`}>{MEAL_TYPE_META[type].emoji}</span>
                <div className="flex-1">
                  <p className="font-semibold">{type}</p>
                  <p className="text-xs text-muted-foreground">
                    {list.length} {list.length === 1 ? 'item' : 'itens'} · {fmt(kcal)} kcal
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => openAdd(type)}>
                  <Plus className="h-4 w-4" />
                </Button>
              </header>
              <div className="divide-y">
                {list.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nenhum registro.</p>}
                {list.map((m) => {
                  const src = SOURCE_BADGE[m.source] ?? SOURCE_BADGE.manual;
                  return (
                    <div key={m.id} className="group flex items-center gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{m.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {m.consumedAt.slice(11, 16)} · P {fmt(m.protein, 1)} g · C {fmt(m.carbs, 1)} g · G {fmt(m.fat, 1)} g
                        </p>
                      </div>
                      <Badge variant="outline" className="hidden gap-1 sm:inline-flex">
                        <src.icon className="h-3 w-3" /> {src.label}
                      </Badge>
                      <span className="w-16 text-right text-sm font-semibold">{fmt(m.calories)} kcal</span>
                      <div className="flex opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => {
                            setEditing(m);
                            setAddOpen(true);
                          }}
                          aria-label="Editar"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setToDelete(m)} aria-label="Excluir">
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {meals.length === 0 && (
        <EmptyState icon={UtensilsCrossed} title="Nenhuma refeição neste dia">
          Toque em <strong>Registrar</strong> ou <strong>Por foto</strong> para começar.
        </EmptyState>
      )}

      <AddMealDialog open={addOpen} onOpenChange={setAddOpen} date={date} initialMealType={mealType} editing={editing} />
      <PhotoMealDialog open={photoOpen} onOpenChange={setPhotoOpen} date={date} />
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir refeição?</AlertDialogTitle>
            <AlertDialogDescription>“{toDelete?.name}” será removida e os indicadores serão recalculados.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
