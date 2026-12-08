import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSeedSnapshot } from '@/lib/data/seed';
import type {
  BloodComponent,
  BloodGroup,
  BloodInventoryItem,
  CreateSosInput,
  Organization,
  RaktSetuSnapshot,
  RegisterOrganizationInput,
  Reservation,
  SosRequest,
} from '@/types/raktsetu';

const DEMO_STORAGE_KEY = 'raktsetu_demo_snapshot_v1';
const BROADCAST_CHANNEL_NAME = 'raktsetu_realtime_sync';

function releaseExpiredInSnapshot(snapshot: RaktSetuSnapshot): {
  snapshot: RaktSetuSnapshot;
  changed: boolean;
} {
  const now = Date.now();
  let changed = false;

  const updatedReservations: Reservation[] = snapshot.reservations.map((res) => {
    if (res.status === 'Active' && new Date(res.expires_at).getTime() <= now) {
      changed = true;
      return { ...res, status: 'Expired' };
    }
    return res;
  });

  if (!changed) {
    return { snapshot, changed: false };
  }

  const expiredBySosId = new Set(
    updatedReservations
      .filter((r) => r.status === 'Expired')
      .map((r) => r.sos_request_id)
  );

  const newlyExpiredReservations = snapshot.reservations.filter(
    (r) => r.status === 'Active' && new Date(r.expires_at).getTime() <= now
  );

  const updatedInventory = snapshot.inventory.map((item) => {
    const matching = newlyExpiredReservations.filter(
      (r) =>
        r.blood_bank_id === item.blood_bank_id &&
        r.blood_group === item.blood_group &&
        r.component === item.component
    );
    if (matching.length === 0) return item;
    const restoredUnits = matching.reduce((sum, r) => sum + r.units_held, 0);
    return {
      ...item,
      units_available: item.units_available + restoredUnits,
      units_reserved: Math.max(0, item.units_reserved - restoredUnits),
      updated_at: new Date().toISOString(),
    };
  });

  const updatedSos = snapshot.sosRequests.map((req) => {
    if (req.status === 'Accepted' && expiredBySosId.has(req.id)) {
      return { ...req, status: 'Expired' as const };
    }
    return req;
  });

  return {
    snapshot: {
      ...snapshot,
      inventory: updatedInventory,
      sosRequests: updatedSos,
      reservations: updatedReservations,
    },
    changed: true,
  };
}

function readDemoSnapshot(): RaktSetuSnapshot {
  if (typeof window === 'undefined') {
    return createSeedSnapshot();
  }
  const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
  if (!raw) {
    const seeded = createSeedSnapshot();
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  try {
    const parsed = JSON.parse(raw) as RaktSetuSnapshot;
    const { snapshot, changed } = releaseExpiredInSnapshot(parsed);
    if (changed) {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
    }
    return snapshot;
  } catch {
    const seeded = createSeedSnapshot();
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function writeDemoSnapshot(snapshot: RaktSetuSnapshot) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
  try {
    const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    bc.postMessage({ type: 'SNAPSHOT_UPDATED', timestamp: Date.now() });
    bc.close();
  } catch {
    // BroadcastChannel unavailable in restricted environments
  }
  window.dispatchEvent(new CustomEvent('raktsetu:snapshot-updated'));
}

export const RaktSetuRepository = {
  isLiveSupabase(): boolean {
    return isSupabaseConfigured();
  },

  async getSnapshot(): Promise<RaktSetuSnapshot> {
    if (!isSupabaseConfigured()) {
      return readDemoSnapshot();
    }

    const supabase = createClient();
    await supabase.rpc('release_expired_reservations');

    const [orgsRes, invRes, sosRes, resvRes] = await Promise.all([
      supabase.from('organizations').select('*').order('created_at', { ascending: false }),
      supabase.from('blood_inventory').select('*'),
      supabase.from('sos_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('reservations').select('*').order('created_at', { ascending: false }),
    ]);

    if (orgsRes.error) throw orgsRes.error;
    if (invRes.error) throw invRes.error;
    if (sosRes.error) throw sosRes.error;
    if (resvRes.error) throw resvRes.error;

    return {
      organizations: (orgsRes.data ?? []) as Organization[],
      inventory: (invRes.data ?? []) as BloodInventoryItem[],
      sosRequests: (sosRes.data ?? []) as SosRequest[],
      reservations: (resvRes.data ?? []) as Reservation[],
    };
  },

  subscribe(onUpdate: () => void): () => void {
    if (!isSupabaseConfigured()) {
      const handleCustom = () => onUpdate();
      const handleStorage = (e: StorageEvent) => {
        if (e.key === DEMO_STORAGE_KEY) onUpdate();
      };
      window.addEventListener('raktsetu:snapshot-updated', handleCustom);
      window.addEventListener('storage', handleStorage);

      let bc: BroadcastChannel | null = null;
      try {
        bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        bc.onmessage = () => onUpdate();
      } catch {
        bc = null;
      }

      return () => {
        window.removeEventListener('raktsetu:snapshot-updated', handleCustom);
        window.removeEventListener('storage', handleStorage);
        bc?.close();
      };
    }

    const supabase = createClient();
    const channel = supabase
      .channel('raktsetu-live-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_requests' }, onUpdate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'blood_inventory' }, onUpdate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organizations' }, onUpdate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, onUpdate)
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  },

  async adjustInventoryUnits(params: {
    bloodBankId: string;
    bloodGroup: BloodGroup;
    component: BloodComponent;
    delta: number;
    nearestExpiryDate?: string | null;
  }): Promise<void> {
    if (!isSupabaseConfigured()) {
      const snapshot = readDemoSnapshot();
      const existingIndex = snapshot.inventory.findIndex(
        (i) =>
          i.blood_bank_id === params.bloodBankId &&
          i.blood_group === params.bloodGroup &&
          i.component === params.component
      );

      const now = new Date().toISOString();
      if (existingIndex >= 0) {
        const current = snapshot.inventory[existingIndex];
        const nextUnits = Math.max(0, current.units_available + params.delta);
        snapshot.inventory[existingIndex] = {
          ...current,
          units_available: nextUnits,
          nearest_expiry_date:
            params.nearestExpiryDate !== undefined
              ? params.nearestExpiryDate
              : current.nearest_expiry_date,
          updated_at: now,
        };
      } else {
        snapshot.inventory.push({
          id: `inv-${crypto.randomUUID()}`,
          blood_bank_id: params.bloodBankId,
          blood_group: params.bloodGroup,
          component: params.component,
          units_available: Math.max(0, params.delta),
          units_reserved: 0,
          nearest_expiry_date: params.nearestExpiryDate ?? null,
          updated_at: now,
        });
      }
      writeDemoSnapshot(snapshot);
      return;
    }

    const supabase = createClient();
    const { data: existing, error: fetchErr } = await supabase
      .from('blood_inventory')
      .select('*')
      .eq('blood_bank_id', params.bloodBankId)
      .eq('blood_group', params.bloodGroup)
      .eq('component', params.component)
      .maybeSingle();

    if (fetchErr) throw fetchErr;

    if (existing) {
      const nextUnits = Math.max(0, existing.units_available + params.delta);
      const { error } = await supabase
        .from('blood_inventory')
        .update({
          units_available: nextUnits,
          nearest_expiry_date:
            params.nearestExpiryDate !== undefined
              ? params.nearestExpiryDate
              : existing.nearest_expiry_date,
        })
        .eq('id', existing.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('blood_inventory').insert({
        blood_bank_id: params.bloodBankId,
        blood_group: params.bloodGroup,
        component: params.component,
        units_available: Math.max(0, params.delta),
        units_reserved: 0,
        nearest_expiry_date: params.nearestExpiryDate ?? null,
      });
      if (error) throw error;
    }
  },

  async updateNearestExpiry(params: {
    bloodBankId: string;
    bloodGroup: BloodGroup;
    component: BloodComponent;
    nearestExpiryDate: string | null;
  }): Promise<void> {
    await this.adjustInventoryUnits({
      ...params,
      delta: 0,
    });
  },

  async confirmStockAccuracy(bloodBankId: string): Promise<string> {
    if (!isSupabaseConfigured()) {
      const snapshot = readDemoSnapshot();
      const verifiedAt = new Date().toISOString();
      snapshot.organizations = snapshot.organizations.map((org) =>
        org.id === bloodBankId ? { ...org, last_verified_at: verifiedAt } : org
      );
      writeDemoSnapshot(snapshot);
      return verifiedAt;
    }

    const supabase = createClient();
    const { data, error } = await supabase.rpc('confirm_stock_accuracy', {
      p_bank_id: bloodBankId,
    });
    if (error) throw error;
    return String(data);
  },

  async createSosBroadcast(input: CreateSosInput): Promise<SosRequest> {
    if (!isSupabaseConfigured()) {
      const snapshot = readDemoSnapshot();
      const newReq: SosRequest = {
        id: crypto.randomUUID(),
        hospital_id: input.hospital_id,
        requested_by: input.requested_by,
        doctor_name: input.doctor_name,
        blood_group: input.blood_group,
        component: input.component,
        units_needed: input.units_needed,
        urgency: input.urgency,
        hospital_name: input.hospital_name,
        hospital_address: input.hospital_address,
        hospital_latitude: input.hospital_latitude,
        hospital_longitude: input.hospital_longitude,
        patient_note: input.patient_note ?? null,
        status: 'Pending',
        accepted_by_bank_id: null,
        accepted_at: null,
        reservation_expires_at: null,
        created_at: new Date().toISOString(),
      };
      snapshot.sosRequests = [newReq, ...snapshot.sosRequests];
      writeDemoSnapshot(snapshot);
      return newReq;
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from('sos_requests')
      .insert({
        ...input,
        status: 'Pending',
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as SosRequest;
  },

  async acceptSosRequest(requestId: string, bankId: string): Promise<SosRequest> {
    if (!isSupabaseConfigured()) {
      const snapshot = readDemoSnapshot();
      const reqIdx = snapshot.sosRequests.findIndex((r) => r.id === requestId);
      if (reqIdx < 0) throw new Error('SOS request not found.');
      const req = snapshot.sosRequests[reqIdx];
      if (req.status !== 'Pending') {
        throw new Error(`SOS request has already been ${req.status}.`);
      }

      const invIdx = snapshot.inventory.findIndex(
        (i) =>
          i.blood_bank_id === bankId &&
          i.blood_group === req.blood_group &&
          i.component === req.component
      );
      if (invIdx < 0 || snapshot.inventory[invIdx].units_available < req.units_needed) {
        throw new Error(
          `Insufficient ${req.blood_group} ${req.component} stock at this blood bank to hold ${req.units_needed} unit(s).`
        );
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString();

      snapshot.inventory[invIdx] = {
        ...snapshot.inventory[invIdx],
        units_available: snapshot.inventory[invIdx].units_available - req.units_needed,
        units_reserved: snapshot.inventory[invIdx].units_reserved + req.units_needed,
        updated_at: now.toISOString(),
      };

      const updatedReq: SosRequest = {
        ...req,
        status: 'Accepted',
        accepted_by_bank_id: bankId,
        accepted_at: now.toISOString(),
        reservation_expires_at: expiresAt,
      };
      snapshot.sosRequests[reqIdx] = updatedReq;

      snapshot.reservations.unshift({
        id: crypto.randomUUID(),
        sos_request_id: req.id,
        blood_bank_id: bankId,
        blood_group: req.blood_group,
        component: req.component,
        units_held: req.units_needed,
        status: 'Active',
        created_at: now.toISOString(),
        expires_at: expiresAt,
      });

      writeDemoSnapshot(snapshot);
      return updatedReq;
    }

    const supabase = createClient();
    const { data, error } = await supabase.rpc('accept_sos_request', {
      p_request_id: requestId,
      p_bank_id: bankId,
    });
    if (error) throw error;
    return (data as { request: SosRequest }).request;
  },

  async fulfillReservation(requestId: string, bankId: string): Promise<void> {
    if (!isSupabaseConfigured()) {
      const snapshot = readDemoSnapshot();
      const resIdx = snapshot.reservations.findIndex(
        (r) => r.sos_request_id === requestId && r.blood_bank_id === bankId && r.status === 'Active'
      );
      if (resIdx >= 0) {
        const res = snapshot.reservations[resIdx];
        snapshot.reservations[resIdx] = { ...res, status: 'Fulfilled' };
        snapshot.inventory = snapshot.inventory.map((i) =>
          i.blood_bank_id === bankId &&
          i.blood_group === res.blood_group &&
          i.component === res.component
            ? { ...i, units_reserved: Math.max(0, i.units_reserved - res.units_held) }
            : i
        );
      }
      snapshot.sosRequests = snapshot.sosRequests.map((r) =>
        r.id === requestId ? { ...r, status: 'Fulfilled' } : r
      );
      writeDemoSnapshot(snapshot);
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.rpc('fulfill_sos_reservation', {
      p_request_id: requestId,
      p_bank_id: bankId,
    });
    if (error) throw error;
  },

  async cancelSosRequest(requestId: string): Promise<void> {
    if (!isSupabaseConfigured()) {
      const snapshot = readDemoSnapshot();
      snapshot.sosRequests = snapshot.sosRequests.map((r) =>
        r.id === requestId && r.status === 'Pending' ? { ...r, status: 'Cancelled' } : r
      );
      writeDemoSnapshot(snapshot);
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from('sos_requests')
      .update({ status: 'Cancelled' })
      .eq('id', requestId)
      .eq('status', 'Pending');
    if (error) throw error;
  },

  async reviewOrganization(
    orgId: string,
    status: 'approved' | 'rejected',
    reason?: string
  ): Promise<void> {
    if (!isSupabaseConfigured()) {
      const snapshot = readDemoSnapshot();
      snapshot.organizations = snapshot.organizations.map((org) =>
        org.id === orgId
          ? {
              ...org,
              verification_status: status,
              rejection_reason: status === 'rejected' ? reason ?? 'License verification failed' : null,
              reviewed_at: new Date().toISOString(),
            }
          : org
      );
      writeDemoSnapshot(snapshot);
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.rpc('review_organization_registration', {
      p_org_id: orgId,
      p_status: status,
      p_reason: reason ?? null,
    });
    if (error) throw error;
  },

  async registerOrganization(input: RegisterOrganizationInput): Promise<Organization> {
    if (!isSupabaseConfigured()) {
      const snapshot = readDemoSnapshot();
      const created: Organization = {
        id: crypto.randomUUID(),
        name: input.name,
        type: input.type,
        license_number: input.license_number,
        verification_status: 'pending',
        rejection_reason: null,
        reviewed_by: null,
        reviewed_at: null,
        contact_phone: input.contact_phone,
        contact_email: input.contact_email ?? null,
        address: input.address,
        city: input.city,
        latitude: input.latitude,
        longitude: input.longitude,
        operating_hours: '24x7 Emergency',
        last_verified_at: null,
        created_at: new Date().toISOString(),
      };
      snapshot.organizations = [created, ...snapshot.organizations];
      writeDemoSnapshot(snapshot);
      return created;
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from('organizations')
      .insert({
        ...input,
        verification_status: 'pending',
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as Organization;
  },

  resetDemoData(): void {
    if (typeof window === 'undefined') return;
    const seeded = createSeedSnapshot();
    writeDemoSnapshot(seeded);
  },
};
