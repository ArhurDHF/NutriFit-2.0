import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Loader2, Apple } from 'lucide-react';
import { useStore } from './lib/store';
import { AppLayout } from './components/AppLayout';

// Carregamento sob demanda das páginas (B25): cada tela vira um pacote separado.
const AuthPage = lazy(() => import('./pages/AuthPage'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const HomePage = lazy(() => import('./pages/HomePage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const MealsPage = lazy(() => import('./pages/MealsPage'));
const ActivitiesPage = lazy(() => import('./pages/ActivitiesPage'));
const AssistantPage = lazy(() => import('./pages/AssistantPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const AlertsPage = lazy(() => import('./pages/AlertsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

function Splash() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background">
      <Apple className="h-12 w-12 text-primary animate-pulse" />
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  );
}

export function PageFallback() {
  return (
    <div className="flex items-center justify-center py-24">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}

export default function App() {
  const { state } = useStore();

  if (state.status === 'loading') return <Splash />;

  if (state.status === 'anonymous' || !state.user) {
    return (
      <Suspense fallback={<Splash />}>
        <AuthPage />
      </Suspense>
    );
  }

  if (!state.user.profileCompleted) {
    return (
      <Suspense fallback={<Splash />}>
        <Onboarding />
      </Suspense>
    );
  }

  return (
    <AppLayout>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/painel" element={<DashboardPage />} />
          <Route path="/refeicoes" element={<MealsPage />} />
          <Route path="/atividades" element={<ActivitiesPage />} />
          <Route path="/assistente" element={<AssistantPage />} />
          <Route path="/relatorios" element={<ReportsPage />} />
          <Route path="/alertas" element={<AlertsPage />} />
          <Route path="/configuracoes" element={<SettingsPage />} />
          <Route path="/entrar" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AppLayout>
  );
}
