import { useState, type FormEvent } from 'react';
import { Apple, Camera, LineChart, Sparkles, BellRing, ShieldCheck, Loader2, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/lib/store';
import { loginSchema, registerSchema } from '@/lib/validations';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { PrivacyPolicyDialog } from '@/components/PrivacyPolicy';

const FEATURES = [
  { icon: Camera, title: 'Registro por foto', text: 'A IA reconhece o prato; você só confere.' },
  { icon: LineChart, title: 'Painel inteligente', text: 'Metas, tendências e comparação semanal.' },
  { icon: Sparkles, title: 'Assistente 24h', text: 'Respostas com base no que você comeu.' },
  { icon: BellRing, title: 'Lembretes no seu ritmo', text: 'Água e refeições nos seus horários.' },
];

type Errors = Record<string, string | undefined>;

function zodErrors(issues: { path: (string | number)[]; message: string }[]): Errors {
  const out: Errors = {};
  for (const i of issues) {
    const key = i.path.join('.');
    if (!out[key]) out[key] = i.message;
  }
  return out;
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export default function AuthPage() {
  const { actions } = useStore();
  const [tab, setTab] = useState('login');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [form, setForm] = useState({ email: '', password: '', fullName: '', birthDate: '' });
  const [consents, setConsents] = useState({ terms: false, health_data: false, ai_processing: true });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function run(fn: () => Promise<void>) {
    setLoading(true);
    try {
      await fn();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function onLogin(e: FormEvent) {
    e.preventDefault();
    const parsed = loginSchema.safeParse(form);
    if (!parsed.success) return setErrors(zodErrors(parsed.error.errors));
    setErrors({});
    run(() => actions.login(parsed.data.email, parsed.data.password));
  }

  function onRegister(e: FormEvent) {
    e.preventDefault();
    const parsed = registerSchema.safeParse({ ...form, consents });
    if (!parsed.success) return setErrors(zodErrors(parsed.error.errors));
    setErrors({});
    run(async () => {
      await actions.register(parsed.data);
      toast.success('Conta criada! Vamos configurar seu perfil.');
    });
  }

  const passwordInput = (
    <div className="relative">
      <Input id="password" type={showPass ? 'text' : 'password'} value={form.password} onChange={set('password')} placeholder="••••••••" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} />
      <button type="button" onClick={() => setShowPass((s) => !s)} className="absolute right-3 top-2.5 text-muted-foreground" aria-label="Mostrar senha">
        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-emerald-600 via-green-700 to-teal-800 p-12 text-white">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-lime-300/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <Apple className="h-6 w-6" />
          </span>
          <span className="text-2xl font-bold">NutriFit</span>
        </div>
        <div className="relative space-y-8">
          <h1 className="text-4xl font-extrabold leading-tight">
            Coma melhor no dia a dia,
            <br />
            sem precisar fazer contas.
          </h1>
          <div className="grid grid-cols-2 gap-4">
            {FEATURES.map((f, i) => (
              <div key={f.title} className="rounded-2xl bg-white/10 p-4 backdrop-blur animate-fade-up" style={{ animationDelay: `${i * 80}ms` }}>
                <f.icon className="h-6 w-6 mb-2" />
                <p className="font-semibold">{f.title}</p>
                <p className="text-sm text-white/80">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-white/80">
          <ShieldCheck className="h-4 w-4" /> Dados protegidos e tratados conforme a LGPD.
        </p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6 animate-fade-up">
          <div className="text-center lg:text-left">
            <div className="lg:hidden flex justify-center mb-3">
              <Apple className="h-12 w-12 text-primary" />
            </div>
            <h2 className="text-3xl font-bold">{tab === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}</h2>
            <p className="text-muted-foreground mt-1">Seu assistente de nutrição e atividade física.</p>
          </div>

          <Tabs
            value={tab}
            onValueChange={(v) => {
              setTab(v);
              setErrors({});
            }}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Entrar</TabsTrigger>
              <TabsTrigger value="register">Cadastrar</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <form onSubmit={onLogin} className="space-y-4 pt-4" noValidate>
                <Field id="email" label="E-mail" error={errors.email}>
                  <Input id="email" type="email" value={form.email} onChange={set('email')} placeholder="seu@email.com" autoComplete="email" />
                </Field>
                <Field id="password" label="Senha" error={errors.password}>
                  {passwordInput}
                </Field>
                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Entrar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={loading}
                  onClick={() => run(() => actions.login('demo@nutrifit.app', 'demo1234'))}
                >
                  Explorar com a conta de demonstração
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="register">
              <form onSubmit={onRegister} className="space-y-4 pt-4" noValidate>
                <Field id="fullName" label="Nome completo" error={errors.fullName}>
                  <Input id="fullName" value={form.fullName} onChange={set('fullName')} placeholder="Como devemos chamar você?" autoComplete="name" />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field id="email" label="E-mail" error={errors.email}>
                    <Input id="email" type="email" value={form.email} onChange={set('email')} placeholder="seu@email.com" autoComplete="email" />
                  </Field>
                  <Field id="birthDate" label="Data de nascimento" error={errors.birthDate}>
                    <Input id="birthDate" type="date" value={form.birthDate} onChange={set('birthDate')} />
                  </Field>
                </div>
                <Field id="password" label="Senha (mín. 6 caracteres)" error={errors.password}>
                  {passwordInput}
                </Field>

                <div className="space-y-3 rounded-xl border bg-muted/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Consentimentos (LGPD)</p>
                  <label className="flex items-start gap-3 text-sm">
                    <Checkbox checked={consents.terms} onCheckedChange={(v) => setConsents((c) => ({ ...c, terms: !!v }))} className="mt-0.5" />
                    <span>
                      Li e aceito os termos de uso e a{' '}
                      <PrivacyPolicyDialog trigger={<button type="button" className="text-primary underline">política de privacidade</button>} />.
                    </span>
                  </label>
                  {errors['consents.terms'] && <p className="text-xs text-destructive">{errors['consents.terms']}</p>}
                  <label className="flex items-start gap-3 text-sm">
                    <Checkbox checked={consents.health_data} onCheckedChange={(v) => setConsents((c) => ({ ...c, health_data: !!v }))} className="mt-0.5" />
                    <span>
                      <strong>Autorizo o tratamento dos meus dados de alimentação e peso</strong> para cálculo dos meus indicadores (consentimento específico, art. 11).
                    </span>
                  </label>
                  {errors['consents.health_data'] && <p className="text-xs text-destructive">{errors['consents.health_data']}</p>}
                  <label className="flex items-start gap-3 text-sm">
                    <Checkbox checked={consents.ai_processing} onCheckedChange={(v) => setConsents((c) => ({ ...c, ai_processing: !!v }))} className="mt-0.5" />
                    <span>
                      Autorizo o envio dos meus totais (sem nome ou e-mail) ao serviço de IA para sugestões e assistente. <em className="text-muted-foreground">Opcional, revogável.</em>
                    </span>
                  </label>
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Criar conta
                </Button>
                <p className="text-center text-xs text-muted-foreground">Cadastro permitido somente para maiores de 18 anos.</p>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
