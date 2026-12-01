import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { subDays } from 'date-fns';
import type { User, DailyLog, Meal, ActivityLog, Consents, ConsentType } from './types';
import { api, tokenStore } from './api';
import { toDateKey } from './analytics';
import type { RegisterFormData } from './validations';

type Status = 'loading' | 'anonymous' | 'ready';

type State = {
  status: Status;
  user: User | null;
  consents: Consents;
  dailyLogs: DailyLog[];
  meals: Meal[];
  activities: ActivityLog[];
  darkMode: boolean;
};

type Action =
  | { type: 'SESSION'; user: User; consents: Consents }
  | { type: 'DATA'; meals: Meal[]; activities: ActivityLog[]; dailyLogs: DailyLog[] }
  | { type: 'ANONYMOUS' }
  | { type: 'SET_USER'; user: User }
  | { type: 'SET_CONSENTS'; consents: Consents }
  | { type: 'UPSERT_MEALS'; meals: Meal[] }
  | { type: 'REMOVE_MEAL'; id: string }
  | { type: 'UPSERT_ACTIVITY'; activity: ActivityLog }
  | { type: 'REMOVE_ACTIVITY'; id: string }
  | { type: 'UPSERT_DAILY'; log: DailyLog }
  | { type: 'TOGGLE_DARK_MODE' };

const DARK_KEY = 'nutrifit.dark';
const noConsents: Consents = { terms: false, health_data: false, ai_processing: false };

const initialState: State = {
  status: tokenStore.get() ? 'loading' : 'anonymous',
  user: null,
  consents: noConsents,
  dailyLogs: [],
  meals: [],
  activities: [],
  darkMode: localStorage.getItem(DARK_KEY) === '1' || (localStorage.getItem(DARK_KEY) === null && window.matchMedia?.('(prefers-color-scheme: dark)').matches),
};

const byTime = <T,>(key: keyof T) => (a: T, b: T) => String(a[key]).localeCompare(String(b[key]));

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SESSION':
      return { ...state, user: action.user, consents: action.consents };
    case 'DATA':
      return { ...state, status: 'ready', meals: action.meals, activities: action.activities, dailyLogs: action.dailyLogs };
    case 'ANONYMOUS':
      return { ...initialState, status: 'anonymous', darkMode: state.darkMode };
    case 'SET_USER':
      return { ...state, user: action.user };
    case 'SET_CONSENTS':
      return { ...state, consents: action.consents };
    case 'UPSERT_MEALS': {
      const ids = new Set(action.meals.map((m) => m.id));
      return { ...state, meals: [...state.meals.filter((m) => !ids.has(m.id)), ...action.meals].sort(byTime<Meal>('consumedAt')) };
    }
    case 'REMOVE_MEAL':
      return { ...state, meals: state.meals.filter((m) => m.id !== action.id) };
    case 'UPSERT_ACTIVITY':
      return {
        ...state,
        activities: [...state.activities.filter((a) => a.id !== action.activity.id), action.activity].sort(byTime<ActivityLog>('performedAt')),
      };
    case 'REMOVE_ACTIVITY':
      return { ...state, activities: state.activities.filter((a) => a.id !== action.id) };
    case 'UPSERT_DAILY':
      return { ...state, dailyLogs: [...state.dailyLogs.filter((l) => l.date !== action.log.date), action.log].sort(byTime<DailyLog>('date')) };
    case 'TOGGLE_DARK_MODE':
      return { ...state, darkMode: !state.darkMode };
    default:
      return state;
  }
}

type MealInput = Omit<Meal, 'id'>;
type ActivityInput = Omit<ActivityLog, 'id'>;
type ProfileInput = Pick<User, 'fullName' | 'birthDate' | 'gender' | 'height' | 'targetWeight' | 'activityLevel'> & { goals?: User['goals'] };
type AuthResponse = { token: string; user: User; consents: Consents };

function useActions(dispatch: React.Dispatch<Action>, state: State) {
  const loadData = useCallback(async () => {
    const data = await api<{ meals: Meal[]; activities: ActivityLog[]; dailyLogs: DailyLog[] }>(`/data?from=${toDateKey(subDays(new Date(), 120))}`);
    dispatch({ type: 'DATA', ...data });
  }, [dispatch]);

  const startSession = useCallback(
    async (res: AuthResponse) => {
      tokenStore.set(res.token);
      dispatch({ type: 'SESSION', user: res.user, consents: res.consents });
      await loadData();
    },
    [dispatch, loadData]
  );

  return useMemo(
    () => ({
      loadData,
      async restore() {
        try {
          const me = await api<{ user: User; consents: Consents }>('/auth/me');
          dispatch({ type: 'SESSION', ...me });
          await loadData();
        } catch {
          tokenStore.clear();
          dispatch({ type: 'ANONYMOUS' });
        }
      },
      async login(email: string, password: string) {
        await startSession(await api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }));
      },
      async register(data: RegisterFormData) {
        await startSession(await api<AuthResponse>('/auth/register', { method: 'POST', body: data }));
      },
      logout() {
        tokenStore.clear();
        dispatch({ type: 'ANONYMOUS' });
      },
      async updateProfile(profile: ProfileInput) {
        const { user } = await api<{ user: User }>('/profile', { method: 'PUT', body: profile });
        dispatch({ type: 'SET_USER', user });
        return user;
      },
      async addMeal(meal: MealInput) {
        const created = await api<Meal>('/meals', { method: 'POST', body: meal });
        dispatch({ type: 'UPSERT_MEALS', meals: [created] });
        return created;
      },
      async addMeals(meals: MealInput[]) {
        const created = await api<Meal[]>('/meals/batch', { method: 'POST', body: { meals } });
        dispatch({ type: 'UPSERT_MEALS', meals: created });
        return created;
      },
      async updateMeal(id: string, meal: MealInput) {
        const updated = await api<Meal>(`/meals/${id}`, { method: 'PUT', body: meal });
        dispatch({ type: 'UPSERT_MEALS', meals: [updated] });
      },
      async deleteMeal(id: string) {
        await api(`/meals/${id}`, { method: 'DELETE' });
        dispatch({ type: 'REMOVE_MEAL', id });
      },
      async addActivity(activity: ActivityInput) {
        const created = await api<ActivityLog>('/activities', { method: 'POST', body: activity });
        dispatch({ type: 'UPSERT_ACTIVITY', activity: created });
      },
      async updateActivity(id: string, activity: ActivityInput) {
        const updated = await api<ActivityLog>(`/activities/${id}`, { method: 'PUT', body: activity });
        dispatch({ type: 'UPSERT_ACTIVITY', activity: updated });
      },
      async deleteActivity(id: string) {
        await api(`/activities/${id}`, { method: 'DELETE' });
        dispatch({ type: 'REMOVE_ACTIVITY', id });
      },
      /** Atualização otimista: o painel reage na hora e o servidor confirma em seguida. */
      async saveDaily(date: string, patch: Partial<Omit<DailyLog, 'date'>>) {
        const current = state.dailyLogs.find((l) => l.date === date) ?? { date, weight: null, waterIntake: 0, notes: null };
        dispatch({ type: 'UPSERT_DAILY', log: { ...current, ...patch } });
        try {
          const saved = await api<DailyLog>(`/daily/${date}`, { method: 'PUT', body: patch });
          dispatch({ type: 'UPSERT_DAILY', log: saved });
        } catch (err) {
          dispatch({ type: 'UPSERT_DAILY', log: current });
          throw err;
        }
      },
      async setConsent(type: ConsentType, granted: boolean) {
        const { current } = await api<{ current: Consents }>('/privacy/consents', { method: 'PUT', body: { type, granted } });
        dispatch({ type: 'SET_CONSENTS', consents: current });
      },
      toggleDarkMode() {
        dispatch({ type: 'TOGGLE_DARK_MODE' });
      },
    }),
    [dispatch, loadData, startSession, state.dailyLogs]
  );
}

type StoreValue = { state: State; actions: ReturnType<typeof useActions> };
const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const actions = useActions(dispatch, state);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.darkMode);
    localStorage.setItem(DARK_KEY, state.darkMode ? '1' : '0');
  }, [state.darkMode]);

  useEffect(() => {
    if (tokenStore.get()) actions.restore();
    const onUnauthorized = () => dispatch({ type: 'ANONYMOUS' });
    window.addEventListener('nutrifit:unauthorized', onUnauthorized);
    return () => window.removeEventListener('nutrifit:unauthorized', onUnauthorized);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <StoreContext.Provider value={{ state, actions }}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider');
  return ctx;
}
