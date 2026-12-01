import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import type { AlertEvent } from '@/lib/types';

const POLL_MS = 5 * 60 * 1000;

async function showBrowserNotification(alert: AlertEvent) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options = { body: alert.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: alert.id, data: { url: alert.action || '/' } };
  const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => undefined);
  if (reg) reg.showNotification(alert.title, options);
  else new Notification(alert.title, options);
}

/** Consulta os alertas inteligentes periodicamente e os exibe no app e como notificação do navegador. */
export function useAlerts(onNavigate: (path: string) => void) {
  const [items, setItems] = useState<AlertEvent[]>([]);
  const [unread, setUnread] = useState(0);
  const navRef = useRef(onNavigate);
  navRef.current = onNavigate;

  const refresh = useCallback(async () => {
    try {
      const res = await api<{ items: AlertEvent[]; created: AlertEvent[]; unread: number }>('/alerts');
      setItems(res.items);
      setUnread(res.unread);
      for (const a of res.created) {
        toast(a.title, {
          description: a.body,
          duration: 8000,
          action: a.action ? { label: 'Abrir', onClick: () => navRef.current(a.action!) } : undefined,
        });
        showBrowserNotification(a);
      }
    } catch {
      /* silencioso: alertas são complementares */
    }
  }, []);

  const markAllRead = useCallback(async () => {
    await api('/alerts/read', { method: 'POST', body: {} });
    setUnread(0);
    setItems((list) => list.map((a) => ({ ...a, readAt: a.readAt ?? new Date().toISOString() })));
  }, []);

  useEffect(() => {
    refresh();
    const id = window.setInterval(refresh, POLL_MS);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  return { items, unread, refresh, markAllRead };
}
