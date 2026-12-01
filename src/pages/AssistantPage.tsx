import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { Sparkles, Send, Trash2, Loader2, ShieldAlert, Bot, User as UserIcon, Info, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { calculateDailyTotals, toDateKey, calculatePercentage } from '@/lib/analytics';
import type { ChatMessage } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { PageHeader, RichText, fmt } from '@/components/common';
import { cn } from '@/lib/utils';

const QUICK = [
  'Quanto ainda posso comer hoje?',
  'O que comer no jantar para bater a meta de proteína?',
  'Ainda dá para comer um doce?',
  'Como foi minha semana?',
  'Quanta água falta hoje?',
  'Sugestão de lanche para levar ao trabalho',
];

const PROMPTS: Record<string, string> = { 'jantar-proteina': 'O que comer no jantar para bater a meta de proteína?' };

export default function AssistantPage() {
  const { state, actions } = useStore();
  const [params, setParams] = useSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [meta, setMeta] = useState({ retentionDays: 90, dailyLimit: 60 });
  const endRef = useRef<HTMLDivElement>(null);
  const goals = state.user!.goals;
  const t = calculateDailyTotals(state.meals, toDateKey(new Date()), state.activities, state.dailyLogs);
  const enabled = state.consents.ai_processing;

  useEffect(() => {
    if (!enabled) return setLoaded(true);
    api<{ messages: ChatMessage[]; retentionDays: number; dailyLimit: number }>('/ai/chat')
      .then((r) => {
        setMessages(r.messages);
        setMeta({ retentionDays: r.retentionDays, dailyLimit: r.dailyLimit });
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoaded(true));
  }, [enabled]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  useEffect(() => {
    const key = params.get('prompt');
    if (loaded && key && PROMPTS[key]) {
      setParams({}, { replace: true });
      send(PROMPTS[key]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || sending) return;
    setInput('');
    setSending(true);
    const temp: ChatMessage = { id: `tmp-${Date.now()}`, role: 'user', content: message, createdAt: new Date().toISOString() };
    setMessages((m) => [...m, temp]);
    try {
      const res = await api<{ messages: ChatMessage[]; guardrail: string | null }>('/ai/chat', { method: 'POST', body: { message } });
      setMessages((m) => [...m.filter((x) => x.id !== temp.id), ...res.messages]);
    } catch (err) {
      setMessages((m) => m.filter((x) => x.id !== temp.id));
      setInput(message);
      toast.error((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function clearHistory() {
    try {
      await api('/ai/chat', { method: 'DELETE' });
      setMessages([]);
      toast.success('Histórico apagado');
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };

  if (!enabled) {
    return (
      <div className="space-y-6">
        <PageHeader icon={Sparkles} title="Assistente nutricional" />
        <Card className="mx-auto max-w-lg border-0 shadow-sm">
          <CardContent className="space-y-4 p-8 text-center">
            <Lock className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="font-semibold">O assistente precisa da sua autorização</p>
            <p className="text-sm text-muted-foreground">
              Para responder com base nos seus registros, enviamos ao serviço de IA apenas suas metas e totais (sem nome, e-mail ou data de nascimento).
            </p>
            <Button onClick={() => actions.setConsent('ai_processing', true).then(() => toast.success('Autorização concedida')).catch((e) => toast.error(e.message))}>
              Autorizar processamento por IA
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Sparkles}
        title="Assistente nutricional"
        subtitle="Tire dúvidas do dia a dia com base nas suas metas e registros."
        actions={
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={messages.length === 0}>
                <Trash2 className="mr-2 h-4 w-4" /> Apagar histórico
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Apagar todas as conversas?</AlertDialogTitle>
                <AlertDialogDescription>O histórico será excluído definitivamente do servidor.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={clearHistory}>Apagar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="flex h-[calc(100vh-15rem)] min-h-[480px] flex-col border-0 shadow-sm lg:col-span-2">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {loaded && messages.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <span className="mb-3 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-primary text-white shadow-lg">
                  <Bot className="h-8 w-8" />
                </span>
                <p className="text-lg font-semibold">Olá! Como posso ajudar hoje?</p>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">Pergunte sobre suas metas, peça ideias de refeições ou um resumo da semana.</p>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={cn('flex gap-3 animate-fade-up', m.role === 'user' && 'flex-row-reverse')}>
                <span
                  className={cn(
                    'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                    m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-gradient-to-br from-violet-500 to-primary text-white'
                  )}
                >
                  {m.role === 'user' ? <UserIcon className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </span>
                <div
                  className={cn(
                    'max-w-[85%] rounded-2xl px-4 py-3 shadow-sm',
                    m.role === 'user' ? 'rounded-tr-sm bg-primary text-primary-foreground' : 'rounded-tl-sm border bg-card text-muted-foreground'
                  )}
                >
                  {m.role === 'user' ? <p className="text-sm whitespace-pre-wrap">{m.content}</p> : <RichText text={m.content} />}
                  <p className={cn('mt-1 text-[10px]', m.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground')}>{format(parseISO(m.createdAt), 'HH:mm')}</p>
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex gap-3">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-primary text-white">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm border bg-card px-4 py-3">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/60" style={{ animationDelay: `${i * 120}ms` }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t p-3 sm:p-4">
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
              {QUICK.map((q) => (
                <button key={q} onClick={() => send(q)} disabled={sending} className="shrink-0 rounded-full border bg-muted/50 px-3 py-1.5 text-xs transition hover:bg-primary/10 hover:text-primary disabled:opacity-50">
                  {q}
                </button>
              ))}
            </div>
            <form onSubmit={onSubmit} className="flex items-end gap-2">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                maxLength={1000}
                placeholder="Digite sua pergunta..."
                className="min-h-[44px] resize-none"
              />
              <Button type="submit" size="icon" className="h-11 w-11 shrink-0" disabled={sending || !input.trim()} aria-label="Enviar">
                {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </Button>
            </form>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">O que o assistente vê</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                ['Calorias', t.calories, goals.dailyCalories, 'kcal'],
                ['Proteínas', t.protein, goals.dailyProtein, 'g'],
                ['Água', t.water, goals.dailyWater, 'ml'],
              ].map(([label, v, g, u]) => (
                <div key={label as string}>
                  <div className="mb-1 flex justify-between">
                    <span>{label}</span>
                    <span className="text-muted-foreground">
                      {fmt(v as number)} / {fmt(g as number)} {u}
                    </span>
                  </div>
                  <Progress value={calculatePercentage(v as number, g as number)} className="h-1.5" />
                </div>
              ))}
              <p className="flex items-start gap-1.5 pt-1 text-xs text-muted-foreground">
                <Info className="h-3.5 w-3.5 shrink-0" /> Apenas metas e totais calculados pelo NutriFit são enviados — nunca nome, e-mail ou data de nascimento.
              </p>
            </CardContent>
          </Card>
          <Card className="border-0 bg-warning/5 shadow-sm">
            <CardContent className="space-y-2 p-4 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5 font-semibold text-foreground">
                <ShieldAlert className="h-4 w-4 text-warning" /> Limites do assistente
              </p>
              <p>Respostas geradas por IA têm caráter informativo. O assistente não faz diagnóstico, não prescreve dietas e recomenda um profissional quando necessário.</p>
              <p>
                Histórico guardado por {meta.retentionDays} dias · até {meta.dailyLimit} mensagens por dia. Em sofrimento? Ligue <strong>188 (CVV)</strong>.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
