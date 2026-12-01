import { useEffect, useMemo, useState } from 'react';
import { Search, Loader2, Plus, Clock, BookOpen, PenLine, Check } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import type { FoodItem, Meal, MealType } from '@/lib/types';
import { MEAL_TYPES } from '@/lib/types';
import { nutrientsFor, defaultMealType } from '@/lib/nutrition';
import { mealSchema } from '@/lib/validations';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { FormField, NativeSelect } from '@/components/FormBits';
import { cn } from '@/lib/utils';

export type Recipe = {
  id: string;
  name: string;
  description: string;
  prepTime: string;
  image: string;
  mealTypes: MealType[];
  items: { name: string; grams: number; calories: number }[];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export function useFoodSearch(query: string, category?: string) {
  const [items, setItems] = useState<FoodItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      api<{ items: FoodItem[]; categories: string[] }>(`/foods?q=${encodeURIComponent(query)}&limit=30${category ? `&category=${encodeURIComponent(category)}` : ''}`, {
        signal: ctrl.signal,
      })
        .then((r) => {
          setItems(r.items);
          setCategories(r.categories);
        })
        .catch(() => undefined)
        .finally(() => setLoading(false));
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, category]);
  return { items, categories, loading };
}

export function FoodPicker({ onPick, autoFocus }: { onPick: (f: FoodItem) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<string | undefined>();
  const { items, categories, loading } = useFoodSearch(q, category);
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar na base TACO (ex.: feijão, frango, banana)" className="pl-9" />
        {loading && <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />}
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button onClick={() => setCategory(undefined)} className={cn('shrink-0 rounded-full border px-3 py-1 text-xs', !category ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted')}>
          Todos
        </button>
        {categories.map((c) => (
          <button key={c} onClick={() => setCategory(c)} className={cn('shrink-0 rounded-full border px-3 py-1 text-xs', category === c ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-muted')}>
            {c}
          </button>
        ))}
      </div>
      <div className="max-h-64 overflow-y-auto rounded-xl border divide-y">
        {items.length === 0 && !loading && <p className="p-4 text-center text-sm text-muted-foreground">Nenhum alimento encontrado. Use a aba "Manual".</p>}
        {items.map((f) => (
          <button key={f.id} type="button" onClick={() => onPick(f)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-muted/60 transition">
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{f.name}</p>
              <p className="text-xs text-muted-foreground truncate">
                {f.portionLabel} · {f.source === 'TACO 4ª ed.' ? 'TACO' : 'Ref. complementar'}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-semibold">{f.kcal} kcal</p>
              <p className="text-[11px] text-muted-foreground">por 100 g</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function MacroLine({ n }: { n: { calories: number; protein: number; carbs: number; fat: number } }) {
  return (
    <div className="grid grid-cols-4 gap-2 text-center">
      {[
        ['kcal', n.calories, 'text-primary'],
        ['Proteína', `${n.protein} g`, 'text-chart-protein'],
        ['Carbo', `${n.carbs} g`, 'text-chart-carbs'],
        ['Gordura', `${n.fat} g`, 'text-chart-fat'],
      ].map(([label, value, color]) => (
        <div key={label as string} className="rounded-xl bg-muted/60 py-2">
          <p className={cn('text-lg font-bold', color as string)}>{value}</p>
          <p className="text-[11px] text-muted-foreground">{label}</p>
        </div>
      ))}
    </div>
  );
}

interface AddMealDialogProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  date: string;
  initialMealType?: MealType;
  editing?: Meal | null;
}

export function AddMealDialog({ open, onOpenChange, date, initialMealType, editing }: AddMealDialogProps) {
  const { actions } = useStore();
  const isToday = date === format(new Date(), 'yyyy-MM-dd');
  const [tab, setTab] = useState('search');
  const [mealType, setMealType] = useState<MealType>(initialMealType ?? defaultMealType());
  const [time, setTime] = useState(isToday ? format(new Date(), 'HH:mm') : '12:00');
  const [food, setFood] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState(100);
  const [manual, setManual] = useState({ name: '', calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFood(null);
    setSaving(false);
    if (editing) {
      setTab('manual');
      setMealType(editing.mealType);
      setTime(editing.consumedAt.slice(11, 16));
      setManual({ name: editing.name, calories: editing.calories, protein: editing.protein, carbs: editing.carbs, fat: editing.fat, fiber: editing.fiber });
    } else {
      setTab('search');
      setMealType(initialMealType ?? defaultMealType());
      setTime(isToday ? format(new Date(), 'HH:mm') : '12:00');
      setManual({ name: '', calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
    }
  }, [open, editing, initialMealType, isToday]);

  useEffect(() => {
    if (open && tab === 'recipes' && recipes.length === 0) api<Recipe[]>('/recipes').then(setRecipes).catch(() => undefined);
  }, [open, tab, recipes.length]);

  const computed = useMemo(() => (food ? nutrientsFor(food, grams) : null), [food, grams]);
  const consumedAt = `${date}T${time}:00`;

  async function save(payload: Omit<Meal, 'id'>) {
    const parsed = mealSchema.safeParse(payload);
    if (!parsed.success) return toast.error(parsed.error.errors[0]?.message);
    setSaving(true);
    try {
      if (editing) {
        await actions.updateMeal(editing.id, parsed.data as Omit<Meal, 'id'>);
        toast.success('Refeição atualizada');
      } else {
        await actions.addMeal(parsed.data as Omit<Meal, 'id'>);
        toast.success(`${payload.name.replace(/\s*\(.*\)$/, '')} adicionado ao ${mealType.toLowerCase()}`);
      }
      onOpenChange(false);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const portionButtons = food
    ? [
        { label: '½ porção', g: Math.round(food.portionGrams / 2) },
        { label: '1 porção', g: food.portionGrams },
        { label: '2 porções', g: food.portionGrams * 2 },
        { label: '100 g', g: 100 },
      ]
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? 'Editar refeição' : 'Registrar refeição'}</DialogTitle>
          <DialogDescription>Os nutrientes são calculados automaticamente a partir da porção.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <FormField label="Refeição" htmlFor="mealType">
            <NativeSelect id="mealType" value={mealType} onChange={(e) => setMealType(e.target.value as MealType)}>
              {MEAL_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Horário" htmlFor="time">
            <div className="relative">
              <Clock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="pl-9" />
            </div>
          </FormField>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          {!editing && (
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="search">
                <Search className="mr-1.5 h-4 w-4" /> Buscar
              </TabsTrigger>
              <TabsTrigger value="recipes">
                <BookOpen className="mr-1.5 h-4 w-4" /> Receitas
              </TabsTrigger>
              <TabsTrigger value="manual">
                <PenLine className="mr-1.5 h-4 w-4" /> Manual
              </TabsTrigger>
            </TabsList>
          )}

          <TabsContent value="search" className="space-y-4">
            {!food ? (
              <FoodPicker
                autoFocus
                onPick={(f) => {
                  setFood(f);
                  setGrams(f.portionGrams);
                }}
              />
            ) : (
              <div className="space-y-4 animate-fade-up">
                <div className="flex items-start justify-between gap-3 rounded-xl border bg-primary/5 p-4">
                  <div>
                    <p className="font-semibold">{food.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {food.category} · {food.source} · {food.kcal} kcal/100 g
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setFood(null)}>
                    Trocar
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {portionButtons.map((b) => (
                    <Button key={b.label} type="button" size="sm" variant={grams === b.g ? 'default' : 'outline'} onClick={() => setGrams(b.g)}>
                      {b.label} <span className="ml-1 opacity-70">({b.g} g)</span>
                    </Button>
                  ))}
                </div>
                <FormField label="Quantidade (g ou ml)" htmlFor="grams" hint={`Medida caseira: ${food.portionLabel}`}>
                  <Input id="grams" type="number" min={1} value={grams} onChange={(e) => setGrams(Number(e.target.value))} />
                </FormField>
                {computed && <MacroLine n={computed} />}
                <Button
                  className="w-full"
                  disabled={saving || !grams}
                  onClick={() =>
                    save({
                      mealType,
                      name: `${food.name} (${grams} g)`,
                      ...computed!,
                      grams,
                      portions: Math.round((grams / food.portionGrams) * 100) / 100 || 1,
                      foodId: food.id,
                      source: 'search',
                      consumedAt,
                    })
                  }
                >
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />} Adicionar
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="recipes">
            <div className="grid gap-3 sm:grid-cols-2">
              {recipes.length === 0 && <Loader2 className="mx-auto my-8 h-6 w-6 animate-spin text-muted-foreground sm:col-span-2" />}
              {recipes.map((r) => (
                <div key={r.id} className="overflow-hidden rounded-2xl border bg-card transition hover:shadow-md">
                  <img src={r.image} alt={r.name} loading="lazy" className="h-28 w-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                  <div className="p-3 space-y-2">
                    <div>
                      <p className="font-semibold text-sm">{r.name}</p>
                      <p className="text-xs text-muted-foreground">{r.description}</p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="secondary">{r.calories} kcal</Badge>
                      <Badge variant="secondary">P {r.protein} g</Badge>
                      <Badge variant="secondary">C {r.carbs} g</Badge>
                      <Badge variant="secondary">G {r.fat} g</Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      disabled={saving}
                      onClick={() =>
                        save({
                          mealType,
                          name: r.name,
                          calories: r.calories,
                          protein: r.protein,
                          carbs: r.carbs,
                          fat: r.fat,
                          fiber: r.fiber,
                          grams: r.items.reduce((s, i) => s + i.grams, 0),
                          portions: 1,
                          foodId: null,
                          source: 'recipe',
                          consumedAt,
                        })
                      }
                    >
                      <Plus className="mr-1 h-4 w-4" /> Adicionar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="manual" className="space-y-3">
            <FormField label="Nome" htmlFor="mname">
              <Input id="mname" value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} placeholder="Ex.: Marmita do restaurante" />
            </FormField>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {(['calories', 'protein', 'carbs', 'fat', 'fiber'] as const).map((k) => (
                <FormField key={k} label={{ calories: 'Calorias', protein: 'Proteína (g)', carbs: 'Carbo (g)', fat: 'Gordura (g)', fiber: 'Fibras (g)' }[k]} htmlFor={k}>
                  <Input id={k} type="number" min={0} step="0.1" value={manual[k]} onChange={(e) => setManual({ ...manual, [k]: Number(e.target.value) })} />
                </FormField>
              ))}
            </div>
            <Button
              className="w-full"
              disabled={saving}
              onClick={() =>
                save({
                  mealType,
                  ...manual,
                  calories: Math.round(manual.calories),
                  grams: editing?.grams ?? null,
                  portions: editing?.portions ?? 1,
                  foodId: editing?.foodId ?? null,
                  source: editing?.source ?? 'manual',
                  consumedAt,
                })
              }
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />} {editing ? 'Salvar alterações' : 'Adicionar'}
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
