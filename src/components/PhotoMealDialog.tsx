import { useEffect, useRef, useState } from 'react';
import { Camera, Upload, Loader2, Trash2, Plus, ShieldCheck, AlertTriangle, Sparkles, RefreshCw, Check } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { api } from '@/lib/api';
import { prepareImage } from '@/lib/image';
import { useStore } from '@/lib/store';
import type { FoodItem, MealType, RecognizedItem } from '@/lib/types';
import { MEAL_TYPES } from '@/lib/types';
import { nutrientsFor, defaultMealType } from '@/lib/nutrition';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { FormField, NativeSelect } from '@/components/FormBits';
import { FoodPicker } from '@/components/AddMealDialog';
import { cn } from '@/lib/utils';

type Row = { key: string; label: string; grams: number; originalGrams: number; confidence: number; food: FoodItem | null; originalFoodId: string | null };
type VisionResponse = { recognitionId: string; durationMs: number; provider: string; demo: boolean; items: RecognizedItem[]; disclaimer: string };

export function PhotoMealDialog({ open, onOpenChange, date }: { open: boolean; onOpenChange: (o: boolean) => void; date: string }) {
  const { actions, state } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<'pick' | 'loading' | 'review'>('pick');
  const [preview, setPreview] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [result, setResult] = useState<VisionResponse | null>(null);
  const [mealType, setMealType] = useState<MealType>(defaultMealType());
  const [progress, setProgress] = useState(0);
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStage('pick');
      setPreview(null);
      setRows([]);
      setResult(null);
      setPickerFor(null);
      setMealType(defaultMealType());
    }
  }, [open]);

  useEffect(() => {
    if (stage !== 'loading') return;
    setProgress(5);
    const id = setInterval(() => setProgress((p) => Math.min(92, p + (100 - p) * 0.08)), 300);
    return () => clearInterval(id);
  }, [stage]);

  async function onFile(file?: File) {
    if (!file) return;
    if (!state.consents.ai_processing) {
      toast.error('Autorize o processamento por IA em Configurações › Privacidade para usar o registro por foto.');
      return;
    }
    try {
      const img = await prepareImage(file);
      setPreview(img.preview);
      setStage('loading');
      const res = await api<VisionResponse>('/ai/vision', { method: 'POST', body: { image: img.base64, mimeType: img.mimeType } });
      setResult(res);
      setRows(
        res.items.map((i, idx) => ({
          key: `${idx}-${i.label}`,
          label: i.label,
          grams: i.grams,
          originalGrams: i.grams,
          confidence: i.confidence,
          food: i.food,
          originalFoodId: i.food?.id ?? null,
        }))
      );
      setProgress(100);
      setStage('review');
      if (res.items.length === 0) toast.info('Não identificamos alimentos nesta foto. Adicione os itens manualmente.');
    } catch (err) {
      toast.error((err as Error).message);
      setStage('pick');
    }
  }

  const totals = rows.reduce(
    (acc, r) => {
      if (!r.food) return acc;
      const n = nutrientsFor(r.food, r.grams);
      return { calories: acc.calories + n.calories, protein: acc.protein + n.protein, carbs: acc.carbs + n.carbs, fat: acc.fat + n.fat };
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  async function confirm() {
    const valid = rows.filter((r) => r.food && r.grams > 0);
    if (!valid.length) return toast.error('Adicione ao menos um alimento');
    setSaving(true);
    const time = date === format(new Date(), 'yyyy-MM-dd') ? format(new Date(), 'HH:mm:ss') : '12:00:00';
    try {
      await actions.addMeals(
        valid.map((r) => ({
          mealType,
          name: `${r.food!.name} (${r.grams} g)`,
          ...nutrientsFor(r.food!, r.grams),
          grams: r.grams,
          portions: 1,
          foodId: r.food!.id,
          source: 'photo' as const,
          consumedAt: `${date}T${time}`,
        }))
      );
      if (result) {
        await api(`/ai/vision/${result.recognitionId}/confirm`, {
          method: 'POST',
          body: {
            items: valid.map((r) => ({
              foodId: r.food!.id,
              grams: r.grams,
              originalLabel: r.originalFoodId ? r.label : null,
              edited: r.food!.id !== r.originalFoodId || r.grams !== r.originalGrams,
            })),
          },
        }).catch(() => undefined);
      }
      toast.success(`${valid.length} alimento(s) registrados por foto 📸`);
      onOpenChange(false);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-primary" /> Registrar por foto
          </DialogTitle>
          <DialogDescription>A IA identifica os alimentos e estima as porções. Você revisa antes de salvar.</DialogDescription>
        </DialogHeader>

        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

        {stage === 'pick' && (
          <div className="space-y-4">
            <button
              onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 p-10 transition hover:bg-primary/10"
            >
              <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                <Camera className="h-8 w-8" />
              </span>
              <span className="font-semibold">Tirar foto ou escolher da galeria</span>
              <span className="text-xs text-muted-foreground">JPG, PNG ou WEBP</span>
            </button>
            <div className="flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
              A imagem é reduzida no seu aparelho, perde os metadados (como localização) e não é armazenada — serve apenas para o reconhecimento.
            </div>
          </div>
        )}

        {stage === 'loading' && (
          <div className="space-y-4 text-center">
            {preview && <img src={preview} alt="Prato" className="mx-auto max-h-56 rounded-2xl object-cover shadow" />}
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="h-4 w-4 animate-pulse text-primary" /> Identificando alimentos e porções...
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        {stage === 'review' && (
          <div className="space-y-4 animate-fade-up">
            <div className="flex gap-4">
              {preview && <img src={preview} alt="Prato" className="h-28 w-28 shrink-0 rounded-2xl object-cover shadow" />}
              <div className="flex-1 space-y-2">
                <FormField label="Refeição" htmlFor="ptype">
                  <NativeSelect id="ptype" value={mealType} onChange={(e) => setMealType(e.target.value as MealType)}>
                    {MEAL_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </NativeSelect>
                </FormField>
                <p className="text-xs text-muted-foreground">
                  Reconhecido em {((result?.durationMs ?? 0) / 1000).toFixed(1)} s · {result?.provider === 'gemini' ? 'Google Gemini' : 'modo demonstração'}
                </p>
              </div>
            </div>

            {result?.demo && (
              <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs">
                <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
                <span>
                  <strong>Modo demonstração:</strong> sem chave do Gemini configurada no servidor, exibimos um prato de exemplo. Defina <code>GEMINI_API_KEY</code> para o
                  reconhecimento real.
                </span>
              </div>
            )}

            <div className="space-y-2">
              {rows.map((r) => {
                const n = r.food ? nutrientsFor(r.food, r.grams) : null;
                const low = r.confidence < 0.6;
                return (
                  <div key={r.key} className={cn('rounded-xl border p-3', low && 'border-warning/60 bg-warning/5')}>
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{r.food?.name ?? <span className="text-destructive">Sem correspondência: {r.label}</span>}</p>
                        <p className="text-xs text-muted-foreground">
                          IA: “{r.label}” ·{' '}
                          <span className={cn('font-medium', low ? 'text-warning' : 'text-primary')}>
                            {Math.round(r.confidence * 100)}% de confiança{low && ' — confira'}
                          </span>
                        </p>
                      </div>
                      <Input
                        type="number"
                        className="w-20"
                        value={r.grams}
                        onChange={(e) => setRows((list) => list.map((x) => (x.key === r.key ? { ...x, grams: Number(e.target.value) } : x)))}
                        aria-label="Gramas"
                      />
                      <span className="text-xs text-muted-foreground">g</span>
                      <Button variant="ghost" size="icon" onClick={() => setPickerFor(pickerFor === r.key ? null : r.key)} aria-label="Trocar alimento">
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))} aria-label="Remover">
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    {n && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {n.calories} kcal · P {n.protein} g · C {n.carbs} g · G {n.fat} g
                      </p>
                    )}
                    {pickerFor === r.key && (
                      <div className="mt-3">
                        <FoodPicker
                          autoFocus
                          onPick={(f) => {
                            setRows((list) => list.map((x) => (x.key === r.key ? { ...x, food: f } : x)));
                            setPickerFor(null);
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              {pickerFor === 'new' ? (
                <FoodPicker
                  autoFocus
                  onPick={(f) => {
                    setRows((list) => [...list, { key: `new-${Date.now()}`, label: 'adicionado manualmente', grams: f.portionGrams, originalGrams: -1, confidence: 1, food: f, originalFoodId: null }]);
                    setPickerFor(null);
                  }}
                />
              ) : (
                <Button variant="outline" size="sm" onClick={() => setPickerFor('new')}>
                  <Plus className="mr-1 h-4 w-4" /> Adicionar item que faltou
                </Button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2 rounded-2xl bg-gradient-to-r from-primary/10 to-info/10 p-3 text-center">
              <div>
                <p className="text-lg font-bold text-primary">{totals.calories}</p>
                <p className="text-[11px] text-muted-foreground">kcal</p>
              </div>
              <div>
                <p className="text-lg font-bold">{Math.round(totals.protein)} g</p>
                <p className="text-[11px] text-muted-foreground">Proteína</p>
              </div>
              <div>
                <p className="text-lg font-bold">{Math.round(totals.carbs)} g</p>
                <p className="text-[11px] text-muted-foreground">Carbo</p>
              </div>
              <div>
                <p className="text-lg font-bold">{Math.round(totals.fat)} g</p>
                <p className="text-[11px] text-muted-foreground">Gordura</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{result?.disclaimer}</p>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => fileRef.current?.click()}>
                <Upload className="mr-2 h-4 w-4" /> Outra foto
              </Button>
              <Button className="flex-1" onClick={confirm} disabled={saving}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />} Confirmar e salvar
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
