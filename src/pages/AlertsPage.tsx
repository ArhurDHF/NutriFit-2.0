import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Bell, BellRing, Droplets, Utensils, Beef, RotateCcw, CalendarDays, Moon, Smartphone, Loader2, CheckCheck, Download, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import type { AlertEvent, AlertType, NotificationSettings } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, EmptyState } from '@/components/common';
import { NativeSelect } from '@/components/FormBits';
import { cn } from '@/lib/utils';

const TYPES: { key: AlertType; setting: keyof NotificationSettings; icon: LucideIcon; title: string; rule: string }[] = [
  { key: 'water', setting: 'water', icon: Droplets, title: 'Hidratação', rule: 'Às 11h, 15h e 18h, se a água estiver abaixo do esperado para o horário.' },
  { key: 'meal', setting: 'meals', icon: Utensils, title: 'Refeição não registrada', rule: '60 min após o seu horário habitual (mediana dos últimos 14 dias).' },
  { key: 'protein', setting: 'protein', icon: Beef, title: 'Proteína do dia', rule: 'Às 17h, se abaixo de 50% da meta — abre o assistente com sugestão de jantar.' },
  { key: 'comeback', setting: 'comeback', icon: RotateCcw, title: 'Retomada da rotina', rule: 'Após 2 dias sem registros, um convite gentil para voltar.' },
  { key: 'weekly', setting: 'weekly', icon: CalendarDays, title: 'Resumo semanal', rule: 'Domingo à noite, com a comparação entre as semanas.' },
];
const ICON_BY_TYPE = Object.fromEntries(TYPES.map((t) => [t.key, t.icon])) as Record<AlertType, LucideIcon>;

type InstallPrompt = Event & { prompt: () => Promise<void> };

export default function AlertsPage() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [saving, setSaving] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('Notification' in window ? Notification.permission : 'unsupported');
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    api<NotificationSettings>('/notifications/settings').then(setSettings).catch((e) => toast.error(e.message));
    api<{ items: AlertEvent[] }>('/alerts').then((r) => setAlerts(r.items)).catch(() => undefined);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as InstallPrompt);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  async function update(patch: Partial<NotificationSettings>) {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    setSaving(true);
    try {
      await api('/notifications/settings', { method: 'PUT', body: next });
    } catch (err) {
      toast.error((err as Error).message);
      setSettings(settings);
    } finally {
      setSaving(false);
    }
  }

  async function requestPermission() {
    if (!('Notification' in window)) return;
    const p = await Notification.requestPermission();
    setPermission(p);
    if (p === 'granted') {
      const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => undefined);
      const opts = { body: 'Você receberá lembretes nos horários configurados.', icon: '/icon-192.png' };
      if (reg) reg.showNotification('NutriFit 🥗 Notificações ativadas', opts);
      else new Notification('NutriFit 🥗 Notificações ativadas', opts);
    }
  }

  async function markAll() {
    await api('/alerts/read', { method: 'POST', body: {} });
    setAlerts((a) => a.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
  }

  const hours = Array.from({ length: 24 }, (_, h) => h);

  return (
    <div className="space-y-6">
      <PageHeader icon={Bell} title="Alertas e lembretes" subtitle="Lembretes calculados a partir dos seus hábitos, com limites para não incomodar." />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card className="border-0 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">Lembretes inteligentes</CardTitle>
                <CardDescription>Cada tipo pode ser ligado ou desligado.</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {saving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                <Switch checked={settings?.enabled ?? false} onCheckedChange={(v) => update({ enabled: v })} disabled={!settings} aria-label="Ativar lembretes" />
              </div>
            </CardHeader>
            <CardContent className={cn('space-y-2', !settings?.enabled && 'opacity-50')}>
              {TYPES.map((t) => (
                <div key={t.key} className="flex items-center gap-3 rounded-xl border p-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                    <t.icon className="h-5 w-5 text-primary" />
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{t.title}</p>
                    <p className="text-xs text-muted-foreground">{t.rule}</p>
                  </div>
                  <Switch checked={!!settings?.[t.setting]} disabled={!settings?.enabled} onCheckedChange={(v) => update({ [t.setting]: v } as Partial<NotificationSettings>)} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Moon className="h-5 w-5 text-indigo-500" /> Silêncio e frequência
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                Não enviar entre
                <NativeSelect className="w-24" value={settings?.quietStart ?? 22} onChange={(e) => update({ quietStart: Number(e.target.value) })}>
                  {hours.map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}h
                    </option>
                  ))}
                </NativeSelect>
                e
                <NativeSelect className="w-24" value={settings?.quietEnd ?? 7} onChange={(e) => update({ quietEnd: Number(e.target.value) })}>
                  {hours.map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}h
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <div className="mb-2 flex justify-between text-sm">
                  <span>Máximo de lembretes por dia</span>
                  <strong className="text-primary">{settings?.maxPerDay ?? 3}</strong>
                </div>
                <Slider value={[settings?.maxPerDay ?? 3]} min={0} max={10} step={1} onValueChange={([v]) => settings && setSettings({ ...settings, maxPerDay: v })} onValueCommit={([v]) => update({ maxPerDay: v })} />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Smartphone className="h-5 w-5 text-info" /> No celular e no navegador
              </CardTitle>
              <CardDescription>Os alertas sempre aparecem aqui e no sino do topo. Ative também as notificações do sistema.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button variant={permission === 'granted' ? 'secondary' : 'default'} onClick={requestPermission} disabled={permission === 'granted' || permission === 'unsupported' || permission === 'denied'}>
                <BellRing className="mr-2 h-4 w-4" />
                {permission === 'granted' ? 'Notificações ativadas' : permission === 'denied' ? 'Bloqueadas no navegador' : permission === 'unsupported' ? 'Não suportado' : 'Ativar notificações'}
              </Button>
              <Button variant="outline" onClick={() => installPrompt?.prompt()} disabled={!installPrompt}>
                <Download className="mr-2 h-4 w-4" /> Instalar app (PWA)
              </Button>
              <p className="w-full text-xs text-muted-foreground">No iPhone, adicione o NutriFit à Tela de Início (Compartilhar › Adicionar à Tela de Início) para receber notificações.</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-0 shadow-sm lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Histórico de alertas</CardTitle>
            <Button variant="ghost" size="sm" onClick={markAll} disabled={!alerts.some((a) => !a.readAt)}>
              <CheckCheck className="mr-1 h-4 w-4" /> Marcar lidos
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {alerts.length === 0 && <EmptyState icon={Bell} title="Nenhum alerta ainda">Os alertas aparecem conforme suas metas e horários habituais.</EmptyState>}
            {alerts.map((a) => {
              const Icon = ICON_BY_TYPE[a.type] ?? Bell;
              return (
                <button key={a.id} onClick={() => a.action && navigate(a.action)} className={cn('flex w-full gap-3 rounded-xl border p-3 text-left transition hover:bg-muted/50', !a.readAt && 'border-primary/30 bg-primary/5')}>
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">
                      {a.title} {!a.readAt && <Badge className="ml-1 h-4 px-1.5 text-[10px]">novo</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground">{a.body}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{formatDistanceToNow(parseISO(a.createdAt), { locale: ptBR, addSuffix: true })}</p>
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
