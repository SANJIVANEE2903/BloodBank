'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';
import type { AuthSession, DemoAccount, NotificationItem, UserRole } from '@/types';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface LifeLinkContextValue {
  session: AuthSession | null;
  demoAccounts: DemoAccount[];
  apiOnline: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  setSession: (session: AuthSession | null) => void;
  loginAsDemo: (role: UserRole) => void;
  logout: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markAllRead: () => Promise<void>;
  toasts: Toast[];
  pushToast: (toast: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const SESSION_KEY = 'lifelink_ai_session_v1';

const FALLBACK_DEMO_ACCOUNTS: DemoAccount[] = [
  { profile_id: 'demo-donor-1', email: 'donor@lifelink.demo', full_name: 'Aarav Deshmukh', role: 'donor', dev_jwt: '' },
  { profile_id: 'demo-patient-1', email: 'patient@lifelink.demo', full_name: 'Rohan Kulkarni', role: 'patient', dev_jwt: '' },
  { profile_id: 'demo-hospital-1', email: 'hospital@lifelink.demo', full_name: 'Dr. Ananya Sharma (City General)', role: 'hospital', dev_jwt: '' },
  { profile_id: 'demo-bank-1', email: 'bank@lifelink.demo', full_name: 'Priya Nair (KEM Blood Bank)', role: 'blood_bank', dev_jwt: '' },
  { profile_id: 'demo-org-1', email: 'organizer@lifelink.demo', full_name: 'Vikram Patil (Youth Red Cross)', role: 'organizer', dev_jwt: '' },
  { profile_id: 'demo-volunteer-1', email: 'volunteer@lifelink.demo', full_name: 'Meera Kulkarni (Volunteer)', role: 'volunteer', dev_jwt: '' },
  { profile_id: 'demo-transport-1', email: 'transport@lifelink.demo', full_name: 'Suresh Pawar (MedExpress Cold-Chain)', role: 'transport', dev_jwt: '' },
  { profile_id: 'demo-admin-1', email: 'admin@lifelink.demo', full_name: 'Dr. Arvind Mehta (SBTC Admin)', role: 'admin', dev_jwt: '' },
];

const LifeLinkContext = createContext<LifeLinkContextValue | null>(null);

export function LifeLinkProvider({ children }: { children: React.ReactNode }) {
  const [session, setSessionState] = useState<AuthSession | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>(FALLBACK_DEMO_ACCOUNTS);
  const [apiOnline, setApiOnline] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setSession = useCallback((next: AuthSession | null) => {
    setSessionState(next);
    if (typeof window !== 'undefined') {
      if (next) window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      else window.localStorage.removeItem(SESSION_KEY);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(SESSION_KEY);
      if (saved) {
        try {
          setSessionState(JSON.parse(saved) as AuthSession);
        } catch {
          window.localStorage.removeItem(SESSION_KEY);
        }
      }
    }

    // Check FastAPI health & load dev/demo accounts if enabled
    apiFetch<{ accounts: DemoAccount[] }>('/auth/demo-accounts')
      .then((data) => {
        setApiOnline(true);
        if (data.accounts?.length) setDemoAccounts(data.accounts);
      })
      .catch(() => {
        setApiOnline(false);
      });

    if (isSupabaseConfigured()) {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth.getSession().then(async ({ data }) => {
        if (data.session?.user) {
          const role = (data.session.user.user_metadata?.role as UserRole) || 'patient';
          setSession({
            profile_id: data.session.user.id,
            email: data.session.user.email || '',
            full_name: data.session.user.user_metadata?.full_name || 'User',
            role,
            token: data.session.access_token,
            isDemo: false,
          });
        }
      });
    }
  }, [setSession]);

  const refreshNotifications = useCallback(async () => {
    if (!session) return;
    try {
      const data = await apiFetch<{ unread_count: number; notifications: NotificationItem[] }>(
        '/notifications',
        {},
        session
      );
      setNotifications(data.notifications);
      setUnreadCount(data.unread_count);
    } catch {
      // silent when backend offline
    }
  }, [session]);

  useEffect(() => {
    void refreshNotifications();
  }, [refreshNotifications]);

  const markAllRead = useCallback(async () => {
    if (!session) return;
    try {
      await apiFetch('/notifications/read', { method: 'PATCH' }, session);
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  }, [session]);

  const loginAsDemo = useCallback(
    (role: UserRole) => {
      const acc = demoAccounts.find((a) => a.role === role) ?? FALLBACK_DEMO_ACCOUNTS.find((a) => a.role === role)!;
      const next: AuthSession = {
        profile_id: acc.profile_id,
        email: acc.email,
        full_name: acc.full_name,
        role: acc.role,
        token: acc.dev_jwt || undefined,
        isDemo: true,
      };
      setSession(next);
      pushToast({
        type: 'info',
        title: `Signed in as ${acc.role.replace('_', ' ').toUpperCase()}`,
        description: `${acc.full_name} (Demo Test Account)`,
      });
    },
    [demoAccounts, pushToast, setSession]
  );

  const logout = useCallback(async () => {
    if (isSupabaseConfigured()) {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    }
    setSession(null);
    setNotifications([]);
    setUnreadCount(0);
  }, [setSession]);

  return (
    <LifeLinkContext.Provider
      value={{
        session,
        demoAccounts,
        apiOnline,
        notifications,
        unreadCount,
        assistantOpen,
        setAssistantOpen,
        setSession,
        loginAsDemo,
        logout,
        refreshNotifications,
        markAllRead,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </LifeLinkContext.Provider>
  );
}

export function useLifeLink() {
  const ctx = useContext(LifeLinkContext);
  if (!ctx) throw new Error('useLifeLink must be used inside LifeLinkProvider');
  return ctx;
}
