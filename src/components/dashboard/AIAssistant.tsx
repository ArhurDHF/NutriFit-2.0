import { useState } from 'react';
import { Sparkles, Utensils, BarChart3, Loader2, Plus, Info } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import type { MealSuggestion } from '@/lib/types';
import { RichText } from '@/components/common';
import { cn } from '@/lib/utils';

type Mode = 'suggestions' | 'analysis';

export function AIAssistant() {
  const { state, actions } = useStore();
  const [mode, setMode] = useState<Mode | null>(null);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<MealSuggestion[]>([]);
  const [analysis, setAnalysis] = useState('');
  const [provider, setProvider] = useState('');
  const [disclaimer, setDisclaimer] = useState('');
  const [added, setAdded] = useState<Set<string>>(new Set());

  async function request(type: Mode) {
    if (!state.consents.ai_processing) {
      toast.error('Autorize o processamento por IA em Configurações › Privacidade.');
      return;
    }
    setMode(type);
    setLoading(true);
    try {
      if (type === 'suggestions') {
        const res = await api<{ suggestions: MealSuggestion[]; provider: string; disclaimer: string }>('/ai/suggestions', { method: 'POST', body: {} });
        setSuggestions(res.suggestions);
        setProvider(res.provider);
        setDisclaimer(res.disclaimer);
        setAdded(new Set());
      } else {
        const res = await api<{ content: string; provider: string; disclaimer: string }>('/ai/analysis', { method: 'POST', body: {} });
        setAnalysis(res.content);
        setProvider(res.provider);
        setDisclaimer(res.disclaimer);
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function addSuggestion(s: MealSuggestion) {
    try {
      await actions.addMeal({
        mealType: s.mealType,
        name: s.name,
        calories: s.calories,
        protein: s.protein,
        carbs: s.carbs,
        fat: s.fat,
        fiber: 0,
        grams: s.items.reduce((sum, i) => sum + i.grams, 0),
        portions: 1,
        foodId: null,
        source: 'ai',
        consumedAt: format(new Date(), "yyyy-MM-dd'T'HH:mm:ss"),
      });
      setAdded((set) => new Set(set).add(s.name));
      toast.success(`${s.name} registrado no ${s.mealType.toLowerCase()}`);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <Card id="assistente-ia" className="border-0 shadow-lg overflow-hidden scroll-mt-20">
      <CardHeader className="pb-3 bg-gradient-to-r from-violet-500/10 via-primary/5 to-transparent">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-violet-500" />
          Assistente IA
          {provider && (
            <Badge variant="outline" className="ml-auto text-[10px] font-normal">
              {provider === 'gemini' ? 'Google Gemini' : 'Motor local NutriFit'}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <div className="flex gap-2">
          <Button variant={mode === 'suggestions' ? 'default' : 'outline'} size="sm" onClick={() => request('suggestions')} disabled={loading} className="flex-1">
            {loading && mode === 'suggestions' ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Utensils className="h-4 w-4 mr-2" />}
            Sugerir refeições
          </Button>
          <Button variant={mode === 'analysis' ? 'default' : 'outline'} size="sm" onClick={() => request('analysis')} disabled={loading} className="flex-1">
            {loading && mode === 'analysis' ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <BarChart3 className="h-4 w-4 mr-2" />}
            Analisar meu dia
          </Button>
        </div>

        {loading && (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        )}

        {!loading && mode === 'suggestions' && suggestions.length > 0 && (
          <div className="grid gap-3 md:grid-cols-3">
            {suggestions.map((s, i) => (
              <div key={s.name} className="flex flex-col rounded-2xl border bg-card p-4 shadow-sm animate-fade-up" style={{ animationDelay: `${i * 80}ms` }}>
                <Badge variant="secondary" className="self-start mb-2">
                  {s.mealType}
                </Badge>
                <p className="font-semibold leading-tight">{s.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{s.items.map((it) => `${it.name} (${it.grams} g)`).join(' · ')}</p>
                <div className="mt-3 grid grid-cols-4 gap-1 text-center text-[11px]">
                  <div className="rounded-lg bg-primary/10 py-1">
                    <b className="block text-sm text-primary">{s.calories}</b>kcal
                  </div>
                  <div className="rounded-lg bg-muted py-1">
                    <b className="block text-sm">{Math.round(s.protein)}</b>P
                  </div>
                  <div className="rounded-lg bg-muted py-1">
                    <b className="block text-sm">{Math.round(s.carbs)}</b>C
                  </div>
                  <div className="rounded-lg bg-muted py-1">
                    <b className="block text-sm">{Math.round(s.fat)}</b>G
                  </div>
                </div>
                <Button size="sm" className="mt-3" variant={added.has(s.name) ? 'secondary' : 'default'} disabled={added.has(s.name)} onClick={() => addSuggestion(s)}>
                  <Plus className="mr-1 h-4 w-4" /> {added.has(s.name) ? 'Registrado' : 'Registrar'}
                </Button>
              </div>
            ))}
          </div>
        )}

        {!loading && mode === 'analysis' && analysis && (
          <div className={cn('p-4 rounded-xl border bg-info/5 border-info/20 text-muted-foreground animate-fade-up')}>
            <RichText text={analysis} />
          </div>
        )}

        {!loading && disclaimer && mode && (
          <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
            <Info className="h-3.5 w-3.5 shrink-0" /> {disclaimer}
          </p>
        )}

        {!mode && (
          <div className="text-center py-6 text-muted-foreground">
            <Sparkles className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Receba sugestões que completam o que falta nas suas metas de hoje ou uma análise do seu dia.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
