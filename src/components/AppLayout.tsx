import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Apple,
  Home,
  LayoutDashboard,
  UtensilsCrossed,
  Dumbbell,
  Sparkles,
  FileBarChart,
  Bell,
  Settings,
  Moon,
  Sun,
  LogOut,
  MoreHorizontal,
  CheckCheck,
  type LucideIcon,
} from 'lucide-react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useStore } from '@/lib/store';
import { useAlerts } from '@/hooks/use-alerts';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

type NavItem = { to: string; label: string; icon: LucideIcon };

const NAV: NavItem[] = [
  { to: '/', label: 'Início', icon: Home },
  { to: '/painel', label: 'Painel', icon: LayoutDashboard },
  { to: '/refeicoes', label: 'Refeições', icon: UtensilsCrossed },
  { to: '/atividades', label: 'Atividades', icon: Dumbbell },
  { to: '/assistente', label: 'Assistente IA', icon: Sparkles },
  { to: '/relatorios', label: 'Relatórios', icon: FileBarChart },
  { to: '/alertas', label: 'Alertas', icon: Bell },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
];
const MOBILE_MAIN = ['/', '/painel', '/refeicoes', '/assistente'];

export function AppLayout({ children }: { children: ReactNode }) {
  const { state, actions } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const alerts = useAlerts(navigate);
  const firstName = state.user?.fullName.split(' ')[0] ?? '';
  const initials = (state.user?.fullName ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Barra lateral (desktop) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r bg-card print:!hidden">
        <div className="flex h-16 items-center gap-2 px-6 border-b">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 shadow">
            <Apple className="h-5 w-5 text-white" />
          </span>
          <span className="text-xl font-bold tracking-tight">NutriFit</span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )
              }
            >
              <item.icon className="h-5 w-5" />
              {item.label}
              {item.to === '/alertas' && alerts.unread > 0 && (
                <span className="ml-auto rounded-full bg-destructive px-2 text-xs text-destructive-foreground">{alerts.unread}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="m-3 rounded-xl bg-gradient-to-br from-primary/15 to-info/10 p-4 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground mb-1">Seus dados, seu controle</p>
          Dados isolados por usuário, consentimento revogável e exportação em Configurações.
        </div>
      </aside>

      <div className="lg:pl-64 print:!pl-0">
        {/* Topo */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/70 sm:px-6 print:hidden">
          <div className="flex items-center gap-2 lg:hidden">
            <Apple className="h-7 w-7 text-primary" />
            <span className="text-lg font-bold">NutriFit</span>
          </div>
          <p className="hidden lg:block text-sm text-muted-foreground">
            Olá, <span className="font-semibold text-foreground">{firstName}</span> 👋
          </p>
          <div className="ml-auto flex items-center gap-1">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative" aria-label="Alertas">
                  <Bell className="h-5 w-5" />
                  {alerts.unread > 0 && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white animate-pop">
                      {alerts.unread}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="flex items-center justify-between border-b px-4 py-3">
                  <p className="font-semibold text-sm">Alertas</p>
                  {alerts.unread > 0 && (
                    <button className="text-xs text-primary flex items-center gap-1" onClick={alerts.markAllRead}>
                      <CheckCheck className="h-3.5 w-3.5" /> Marcar como lidos
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {alerts.items.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Nenhum alerta por enquanto 🌱</p>}
                  {alerts.items.slice(0, 8).map((a) => (
                    <button
                      key={a.id}
                      onClick={() => a.action && navigate(a.action)}
                      className={cn('w-full text-left px-4 py-3 border-b last:border-0 hover:bg-muted/60 transition', !a.readAt && 'bg-primary/5')}
                    >
                      <p className="text-sm font-medium">{a.title}</p>
                      <p className="text-xs text-muted-foreground line-clamp-2">{a.body}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{formatDistanceToNow(parseISO(a.createdAt), { locale: ptBR, addSuffix: true })}</p>
                    </button>
                  ))}
                </div>
                <div className="border-t p-2">
                  <Button variant="ghost" size="sm" className="w-full" onClick={() => navigate('/alertas')}>
                    Ver todos e configurar lembretes
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
            <Button variant="ghost" size="icon" onClick={actions.toggleDarkMode} aria-label="Alternar tema">
              {state.darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-sm font-bold text-white shadow">
                  {initials}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="text-sm">{state.user?.fullName}</p>
                  <p className="text-xs font-normal text-muted-foreground">{state.user?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/configuracoes')}>
                  <Settings className="mr-2 h-4 w-4" /> Configurações
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/relatorios')}>
                  <FileBarChart className="mr-2 h-4 w-4" /> Relatório para nutricionista
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={actions.logout} className="text-destructive">
                  <LogOut className="mr-2 h-4 w-4" /> Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main key={location.pathname} className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Navegação inferior (celular — RNF06) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)] print:hidden">
        <div className="grid grid-cols-5">
          {NAV.filter((n) => MOBILE_MAIN.includes(n.to)).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => cn('flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium', isActive ? 'text-primary' : 'text-muted-foreground')}
            >
              <item.icon className="h-5 w-5" />
              {item.label.replace(' IA', '')}
            </NavLink>
          ))}
          <button onClick={() => setMoreOpen(true)} className="relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-muted-foreground">
            <MoreHorizontal className="h-5 w-5" />
            Mais
            {alerts.unread > 0 && <span className="absolute right-5 top-2 h-2 w-2 rounded-full bg-destructive" />}
          </button>
        </div>
      </nav>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl">
          <SheetHeader>
            <SheetTitle>Mais opções</SheetTitle>
          </SheetHeader>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {NAV.filter((n) => !MOBILE_MAIN.includes(n.to)).map((item) => (
              <button
                key={item.to}
                onClick={() => {
                  navigate(item.to);
                  setMoreOpen(false);
                }}
                className="flex items-center gap-3 rounded-2xl border p-4 text-left text-sm font-medium hover:bg-muted"
              >
                <item.icon className="h-5 w-5 text-primary" />
                {item.label}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
