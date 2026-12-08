'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { RaktSetuRepository } from '@/lib/data/repository';
import { createSeedSnapshot, DEMO_PROFILES } from '@/lib/data/seed';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import type {
  BloodComponent,
  BloodGroup,
  CreateSosInput,
  Organization,
  Profile,
  RaktSetuSnapshot,
  RegisterOrganizationInput,
  UserRole,
} from '@/types/raktsetu';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface RaktSetuContextValue {
  snapshot: RaktSetuSnapshot;
  loading: boolean;
  isLiveSupabase: boolean;
  nowMs: number;
  activeRole: UserRole;
  activeProfile: Profile | null;
  activeOrganization: Organization | null;
  setDemoRole: (role: UserRole) => void;
  setDemoOrganizationId: (orgId: string) => void;
  refreshSnapshot: () => Promise<void>;
  signOut: () => Promise<void>;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  // Actions
  adjustUnits: (
    bloodBankId: string,
    bloodGroup: BloodGroup,
    component: BloodComponent,
    delta: number
  ) => Promise<void>;
  updateNearestExpiry: (
    bloodBankId: string,
    bloodGroup: BloodGroup,
    component: BloodComponent,
    nearestExpiryDate: string | null
  ) => Promise<void>;
  confirmStockAccuracy: (bloodBankId: string) => Promise<void>;
  createSosBroadcast: (input: CreateSosInput) => Promise<void>;
  acceptSosRequest: (requestId: string, bankId: string) => Promise<void>;
  fulfillReservation: (requestId: string, bankId: string) => Promise<void>;
  cancelSosRequest: (requestId: string) => Promise<void>;
  reviewOrganization: (
    orgId: string,
    status: 'approved' | 'rejected',
    reason?: string
  ) => Promise<void>;
  registerOrganization: (input: RegisterOrganizationInput) => Promise<Organization>;
  resetDemoData: () => void;
}

const RaktSetuContext = createContext<RaktSetuContextValue | null>(null);

export function RaktSetuProvider({ children }: { children: React.ReactNode }) {
  const liveSupabase = isSupabaseConfigured();
  const [snapshot, setSnapshot] = useState<RaktSetuSnapshot>(() => createSeedSnapshot());
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Demo mode state (defaults to Doctor so emergency search & SOS is ready immediately)
  const [demoRole, setDemoRoleState] = useState<UserRole>('doctor');
  const [demoBankId, setDemoBankId] = useState<string>('11111111-1111-4111-8111-111111111101');
  const [demoHospitalId, setDemoHospitalId] = useState<string>('22222222-2222-4222-8222-222222222201');

  // Supabase Auth state
  const [supabaseProfile, setSupabaseProfile] = useState<Profile | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshSnapshot = useCallback(async () => {
    try {
      const next = await RaktSetuRepository.getSnapshot();
      setSnapshot(next);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load data';
      pushToast({ type: 'error', title: 'Sync Error', description: message });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  // Load Supabase profile if configured
  useEffect(() => {
    if (!liveSupabase) {
      // Restore demo role from URL or sessionStorage if present
      const savedRole = window.sessionStorage.getItem('raktsetu_demo_role') as UserRole | null;
      if (savedRole === 'super_admin' || savedRole === 'blood_bank' || savedRole === 'doctor') {
        setDemoRoleState(savedRole);
      }
      return;
    }

    const supabase = createClient();
    const loadProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setSupabaseProfile(null);
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      setSupabaseProfile((data as Profile | null) ?? null);
    };

    void loadProfile();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void loadProfile();
      void refreshSnapshot();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [liveSupabase, refreshSnapshot]);

  // Initial load + realtime subscription
  useEffect(() => {
    void refreshSnapshot();
    const unsubscribe = RaktSetuRepository.subscribe(() => {
      void refreshSnapshot();
    });
    return unsubscribe;
  }, [refreshSnapshot]);

  // 1-second timer for live countdowns & last_verified_at relative timestamps
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Periodically check expired 60-minute reservations in demo mode
  useEffect(() => {
    if (liveSupabase) return;
    const hasExpiring = snapshot.reservations.some(
      (r) => r.status === 'Active' && new Date(r.expires_at).getTime() <= nowMs
    );
    if (hasExpiring) {
      void refreshSnapshot();
    }
  }, [liveSupabase, nowMs, refreshSnapshot, snapshot.reservations]);

  const setDemoRole = useCallback((role: UserRole) => {
    setDemoRoleState(role);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('raktsetu_demo_role', role);
    }
  }, []);

  const setDemoOrganizationId = useCallback(
    (orgId: string) => {
      const org = snapshot.organizations.find((o) => o.id === orgId);
      if (!org) return;
      if (org.type === 'blood_bank') setDemoBankId(org.id);
      if (org.type === 'hospital') setDemoHospitalId(org.id);
    },
    [snapshot.organizations]
  );

  const activeRole: UserRole = liveSupabase
    ? supabaseProfile?.role ?? 'doctor'
    : demoRole;

  const activeProfile: Profile | null = useMemo(() => {
    if (liveSupabase) return supabaseProfile;
    const base = DEMO_PROFILES[demoRole];
    if (demoRole === 'blood_bank') {
      return { ...base, organization_id: demoBankId };
    }
    if (demoRole === 'doctor') {
      return { ...base, organization_id: demoHospitalId };
    }
    return base;
  }, [liveSupabase, supabaseProfile, demoRole, demoBankId, demoHospitalId]);

  const activeOrganization: Organization | null = useMemo(() => {
    if (!activeProfile?.organization_id) return null;
    return (
      snapshot.organizations.find((o) => o.id === activeProfile.organization_id) ?? null
    );
  }, [activeProfile, snapshot.organizations]);

  const signOut = useCallback(async () => {
    if (!liveSupabase) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setSupabaseProfile(null);
  }, [liveSupabase]);

  const adjustUnits = useCallback(
    async (
      bloodBankId: string,
      bloodGroup: BloodGroup,
      component: BloodComponent,
      delta: number
    ) => {
      try {
        await RaktSetuRepository.adjustInventoryUnits({
          bloodBankId,
          bloodGroup,
          component,
          delta,
        });
        await refreshSnapshot();
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Inventory Update Failed',
          description: err instanceof Error ? err.message : 'Unable to update stock',
        });
      }
    },
    [pushToast, refreshSnapshot]
  );

  const updateNearestExpiry = useCallback(
    async (
      bloodBankId: string,
      bloodGroup: BloodGroup,
      component: BloodComponent,
      nearestExpiryDate: string | null
    ) => {
      try {
        await RaktSetuRepository.updateNearestExpiry({
          bloodBankId,
          bloodGroup,
          component,
          nearestExpiryDate,
        });
        await refreshSnapshot();
        pushToast({
          type: 'success',
          title: 'Expiry Logged',
          description: `${bloodGroup} ${component} nearest expiry updated.`,
        });
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Expiry Update Failed',
          description: err instanceof Error ? err.message : 'Unable to update expiry date',
        });
      }
    },
    [pushToast, refreshSnapshot]
  );

  const confirmStockAccuracy = useCallback(
    async (bloodBankId: string) => {
      try {
        await RaktSetuRepository.confirmStockAccuracy(bloodBankId);
        await refreshSnapshot();
        pushToast({
          type: 'success',
          title: 'Stock Accuracy Confirmed',
          description: 'Verification timestamp broadcast to nearby hospitals.',
        });
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Verification Failed',
          description: err instanceof Error ? err.message : 'Could not confirm stock',
        });
      }
    },
    [pushToast, refreshSnapshot]
  );

  const createSosBroadcast = useCallback(
    async (input: CreateSosInput) => {
      try {
        await RaktSetuRepository.createSosBroadcast(input);
        await refreshSnapshot();
        pushToast({
          type: 'info',
          title: 'Emergency SOS Broadcast Sent',
          description: `${input.units_needed} unit(s) of ${input.blood_group} ${input.component} (${input.urgency}) sent to blood banks.`,
        });
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'SOS Broadcast Failed',
          description: err instanceof Error ? err.message : 'Unable to send SOS broadcast',
        });
        throw err;
      }
    },
    [pushToast, refreshSnapshot]
  );

  const acceptSosRequest = useCallback(
    async (requestId: string, bankId: string) => {
      try {
        await RaktSetuRepository.acceptSosRequest(requestId, bankId);
        await refreshSnapshot();
        pushToast({
          type: 'success',
          title: 'SOS Accepted — 60-Min Hold Active',
          description: 'Units deducted & locked for 60 minutes. Doctor notified in real time.',
        });
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Cannot Accept SOS',
          description: err instanceof Error ? err.message : 'Insufficient inventory or already accepted',
        });
      }
    },
    [pushToast, refreshSnapshot]
  );

  const fulfillReservation = useCallback(
    async (requestId: string, bankId: string) => {
      try {
        await RaktSetuRepository.fulfillReservation(requestId, bankId);
        await refreshSnapshot();
        pushToast({
          type: 'success',
          title: 'Units Dispatched & Fulfilled',
          description: 'Reservation lock closed and marked fulfilled.',
        });
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Fulfillment Error',
          description: err instanceof Error ? err.message : 'Could not fulfill reservation',
        });
      }
    },
    [pushToast, refreshSnapshot]
  );

  const cancelSosRequest = useCallback(
    async (requestId: string) => {
      try {
        await RaktSetuRepository.cancelSosRequest(requestId);
        await refreshSnapshot();
        pushToast({
          type: 'info',
          title: 'SOS Request Cancelled',
        });
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Cancel Failed',
          description: err instanceof Error ? err.message : 'Could not cancel request',
        });
      }
    },
    [pushToast, refreshSnapshot]
  );

  const reviewOrganization = useCallback(
    async (orgId: string, status: 'approved' | 'rejected', reason?: string) => {
      try {
        await RaktSetuRepository.reviewOrganization(orgId, status, reason);
        await refreshSnapshot();
        pushToast({
          type: status === 'approved' ? 'success' : 'info',
          title: status === 'approved' ? 'License Approved' : 'Registration Rejected',
          description:
            status === 'approved'
              ? 'Facility is now active on the RaktSetu emergency network.'
              : 'Facility registration was marked rejected.',
        });
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Review Action Failed',
          description: err instanceof Error ? err.message : 'Could not update organization status',
        });
      }
    },
    [pushToast, refreshSnapshot]
  );

  const registerOrganization = useCallback(
    async (input: RegisterOrganizationInput) => {
      const created = await RaktSetuRepository.registerOrganization(input);
      await refreshSnapshot();
      pushToast({
        type: 'info',
        title: 'Registration Submitted',
        description: `${created.name} is awaiting Super Admin license verification.`,
      });
      return created;
    },
    [pushToast, refreshSnapshot]
  );

  const resetDemoData = useCallback(() => {
    RaktSetuRepository.resetDemoData();
    void refreshSnapshot();
    pushToast({
      type: 'info',
      title: 'Seed Data Reset',
      description: 'Restored 5 blood banks, 2 hospitals, and initial SOS feed.',
    });
  }, [pushToast, refreshSnapshot]);

  return (
    <RaktSetuContext.Provider
      value={{
        snapshot,
        loading,
        isLiveSupabase: liveSupabase,
        nowMs,
        activeRole,
        activeProfile,
        activeOrganization,
        setDemoRole,
        setDemoOrganizationId,
        refreshSnapshot,
        signOut,
        toasts,
        dismissToast,
        pushToast,
        adjustUnits,
        updateNearestExpiry,
        confirmStockAccuracy,
        createSosBroadcast,
        acceptSosRequest,
        fulfillReservation,
        cancelSosRequest,
        reviewOrganization,
        registerOrganization,
        resetDemoData,
      }}
    >
      {children}
    </RaktSetuContext.Provider>
  );
}

export function useRaktSetu() {
  const ctx = useContext(RaktSetuContext);
  if (!ctx) {
    throw new Error('useRaktSetu must be used inside RaktSetuProvider');
  }
  return ctx;
}
