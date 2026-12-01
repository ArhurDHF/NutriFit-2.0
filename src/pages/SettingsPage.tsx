import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Settings, User, Target, ShieldCheck, KeyRound, Download, Trash2, Loader2, Moon, Sun, Wand2, LogOut, Database, History } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/lib/store';
import { api, downloadJson } from '@/lib/api';
import { profileSchema, goalsSchema } from '@/lib/validations';
import { calculateAge, latestWeight, suggestGoals, toDateKey } from '@/lib/analytics';
import type { ActivityLevel, Gender, Goals, WeightGoal } from '@/lib/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormField, GoalsEditor, NativeSelect } from '@/components/FormBits';
import { PageHeader, activityLevelLabel, weightGoalLabel } from '@/components/common';
import { PrivacyPolicyContent } from '@/components/PrivacyPolicy';

type Errors = Record<string, string | undefined>;
const toErrors = (issues: { path: (string | number)[]; message: string }[]) => {
  const e: Errors = {};
  issues.forEach((i) => (e[String(i.path[0])] ||= i.message));
  return e;
};

export default function SettingsPage() {
  const { state, actions } = useStore();
  const user = state.user!;
  const [profile, setProfile] = useState({
    fullName: user.fullName,
    birthDate: user.birthDate,
    gender: user.gender,
    height: user.height,
    targetWeight: user.targetWeight,
    activityLevel: user.activityLevel,
  });
  const [goals, setGoals] = useState<Goals>(user.goals);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState<{ counts: Record<string, number> } | null>(null);
  const [history, setHistory] = useState<{ type: string; granted: boolean; createdAt: string }[]>([]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });

  const loadPrivacy = () => {
    api<{ counts: Record<string, number> }>('/privacy/summary').then(setSummary).catch(() => undefined);
    api<{ history: { type: string; granted: boolean; createdAt: string }[] }>('/privacy/consents').then((r) => setHistory(r.history)).catch(() => undefined);
  };
  useEffect(loadPrivacy, [state.consents]);

  async function saveProfile(withGoals = false) {
    const p = profileSchema.safeParse(profile);
    const g = goalsSchema.safeParse(goals);
    if (!p.success) return setErrors(toErrors(p.error.errors));
    if (withGoals && !g.success) return setErrors(toErrors(g.error.errors));
    setErrors({});
    setSaving(true);
    try {
      await actions.updateProfile({ ...p.data, goals: withGoals && g.success ? g.data : user.goals });
      toast.success(withGoals ? 'Metas atualizadas' : 'Perfil atualizado');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function recalc() {
    const weight = latestWeight(state.dailyLogs) ?? profile.targetWeight;
    setGoals(
      suggestGoals({ weightKg: weight, heightCm: profile.height, age: calculateAge(profile.birthDate), gender: profile.gender, activityLevel: profile.activityLevel, weightGoal: goals.weightGoal })
    );
    toast.info('Metas recalculadas — revise e salve.');
  }

  async function changePassword() {
    try {
      await api('/auth/change-password', { method: 'POST', body: { currentPassword: pw.current, newPassword: pw.next } });
      toast.success('Senha alterada');
      setPw({ current: '', next: '' });
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function deleteAccount() {
    try {
      await api('/privacy/account', { method: 'DELETE', body: { password } });
      toast.success('Conta e dados excluídos definitivamente.');
      actions.logout();
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  const CONSENT_LABEL: Record<string, string> = { terms: 'Termos e política', health_data: 'Dados de saúde', ai_processing: 'Processamento por IA' };

  return (
    <div className="space-y-6">
      <PageHeader icon={Settings} title="Configurações" subtitle="Perfil, metas, aparência e privacidade." />

      <Tabs defaultValue="profile">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-auto">
          <TabsTrigger value="profile">
            <User className="mr-1.5 h-4 w-4" /> Perfil
          </TabsTrigger>
          <TabsTrigger value="goals">
            <Target className="mr-1.5 h-4 w-4" /> Metas
          </TabsTrigger>
          <TabsTrigger value="privacy">
            <ShieldCheck className="mr-1.5 h-4 w-4" /> Privacidade
          </TabsTrigger>
          <TabsTrigger value="account">
            <KeyRound className="mr-1.5 h-4 w-4" /> Conta
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Dados do perfil</CardTitle>
              <CardDescription>{user.email}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Nome completo" error={errors.fullName} htmlFor="fullName">
                  <Input id="fullName" value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} />
                </FormField>
                <FormField label="Data de nascimento" error={errors.birthDate} htmlFor="birthDate">
                  <Input id="birthDate" type="date" value={profile.birthDate} onChange={(e) => setProfile({ ...profile, birthDate: e.target.value })} />
                </FormField>
                <FormField label="Sexo biológico" htmlFor="gender">
                  <NativeSelect id="gender" value={profile.gender} onChange={(e) => setProfile({ ...profile, gender: e.target.value as Gender })}>
                    <option value="female">Feminino</option>
                    <option value="male">Masculino</option>
                    <option value="other">Prefiro não informar</option>
                  </NativeSelect>
                </FormField>
                <FormField label="Nível de atividade" htmlFor="activity">
                  <NativeSelect id="activity" value={profile.activityLevel} onChange={(e) => setProfile({ ...profile, activityLevel: e.target.value as ActivityLevel })}>
                    {Object.entries(activityLevelLabel).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Altura (cm)" error={errors.height} htmlFor="height">
                  <Input id="height" type="number" value={profile.height} onChange={(e) => setProfile({ ...profile, height: Number(e.target.value) })} />
                </FormField>
                <FormField label="Peso-alvo (kg)" error={errors.targetWeight} htmlFor="targetWeight">
                  <Input id="targetWeight" type="number" step="0.1" value={profile.targetWeight} onChange={(e) => setProfile({ ...profile, targetWeight: Number(e.target.value) })} />
                </FormField>
              </div>
              <Button onClick={() => saveProfile(false)} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar perfil
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="goals">
          <Card className="border-0 shadow-sm">
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle className="text-base">Metas diárias e semanais</CardTitle>
                <CardDescription>Você define suas metas; o NutriFit mostra o progresso (não prescreve dietas).</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={recalc}>
                <Wand2 className="mr-2 h-4 w-4" /> Sugerir
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField label="Objetivo" htmlFor="weightGoal">
                <NativeSelect id="weightGoal" value={goals.weightGoal} onChange={(e) => setGoals({ ...goals, weightGoal: e.target.value as WeightGoal })} className="sm:w-64">
                  {Object.entries(weightGoalLabel).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <GoalsEditor goals={goals} onChange={setGoals} errors={errors} />
              <Button onClick={() => saveProfile(true)} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar metas
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-0 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Consentimentos</CardTitle>
                <CardDescription>LGPD, art. 11, I — consentimento específico e revogável.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3 rounded-xl border p-3">
                  <div className="flex-1">
                    <p className="text-sm font-semibold">Dados de saúde (alimentação e peso)</p>
                    <p className="text-xs text-muted-foreground">Necessário para o funcionamento. Para revogar, exclua a conta.</p>
                  </div>
                  <Badge>Concedido</Badge>
                </div>
                <div className="flex items-center gap-3 rounded-xl border p-3">
                  <div className="flex-1">
                    <p className="text-sm font-semibold">Processamento por IA</p>
                    <p className="text-xs text-muted-foreground">Sugestões, análise, chat e foto. Envia apenas metas e totais.</p>
                  </div>
                  <Switch
                    checked={state.consents.ai_processing}
                    onCheckedChange={(v) =>
                      actions
                        .setConsent('ai_processing', v)
                        .then(() => toast.success(v ? 'Autorização concedida' : 'Autorização revogada — recursos de IA desativados'))
                        .catch((e) => toast.error(e.message))
                    }
                  />
                </div>
                {history.length > 0 && (
                  <div className="pt-2">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <History className="h-3.5 w-3.5" /> Histórico
                    </p>
                    <ul className="max-h-32 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                      {history.map((h, i) => (
                        <li key={i}>
                          {format(parseISO(h.createdAt), 'dd/MM/yyyy HH:mm')} — {CONSENT_LABEL[h.type]}: {h.granted ? 'concedido' : 'revogado'}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Database className="h-5 w-5" /> Seus dados
                </CardTitle>
                <CardDescription>Direitos do titular (LGPD, art. 18): acesso, portabilidade e eliminação.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {summary && (
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    {[
                      ['Refeições', summary.counts.meals],
                      ['Atividades', summary.counts.activities],
                      ['Dias', summary.counts.dailyLogs],
                      ['Mensagens', summary.counts.chatMessages],
                      ['Alertas', summary.counts.alerts],
                      ['Fotos analisadas', summary.counts.recognitions],
                    ].map(([l, v]) => (
                      <div key={l as string} className="rounded-xl bg-muted/50 p-2">
                        <p className="text-lg font-bold text-foreground">{v}</p>
                        {l}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => downloadJson('/privacy/export', `nutrifit-dados-${toDateKey(new Date())}.json`).then(() => toast.success('Exportação concluída')).catch((e) => toast.error(e.message))}>
                    <Download className="mr-2 h-4 w-4" /> Exportar meus dados (JSON)
                  </Button>
                  <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
                    <Trash2 className="mr-2 h-4 w-4" /> Excluir conta
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Política de privacidade</CardTitle>
            </CardHeader>
            <CardContent>
              <PrivacyPolicyContent />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-0 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Aparência</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 rounded-xl border p-3">
                  {state.darkMode ? <Moon className="h-5 w-5 text-indigo-400" /> : <Sun className="h-5 w-5 text-warning" />}
                  <span className="flex-1 text-sm font-medium">Tema escuro</span>
                  <Switch checked={state.darkMode} onCheckedChange={actions.toggleDarkMode} />
                </div>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Alterar senha</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input type="password" placeholder="Senha atual" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
                <Input type="password" placeholder="Nova senha (mín. 6)" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
                <div className="flex gap-2">
                  <Button onClick={changePassword} disabled={!pw.current || pw.next.length < 6}>
                    Alterar senha
                  </Button>
                  <Button variant="ghost" onClick={actions.logout}>
                    <LogOut className="mr-2 h-4 w-4" /> Sair
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir conta definitivamente?</DialogTitle>
            <DialogDescription>Todos os seus registros, conversas e alertas serão apagados. Essa ação não pode ser desfeita. Exporte seus dados antes, se quiser.</DialogDescription>
          </DialogHeader>
          <Input type="password" placeholder="Confirme sua senha" value={password} onChange={(e) => setPassword(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={deleteAccount} disabled={!password}>
              Excluir tudo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
