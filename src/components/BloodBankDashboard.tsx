'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Lock,
  Minus,
  Navigation,
  Plus,
  Radio,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  ReservationCountdown,
  SosStatusBadge,
  StockFreshnessBadge,
  UrgencyBadge,
} from '@/components/StatusBadges';
import { useRaktSetu } from '@/context/RaktSetuContext';
import {
  calculateDistanceKm,
  cn,
  daysUntilExpiry,
  formatRelativeTime,
  getGoogleMapsUrl,
} from '@/lib/utils';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  type BloodComponent,
  type BloodGroup,
  type BloodInventoryItem,
} from '@/types/raktsetu';

export function BloodBankDashboard() {
  const {
    snapshot,
    nowMs,
    activeOrganization,
    adjustUnits,
    updateNearestExpiry,
    confirmStockAccuracy,
    acceptSosRequest,
    fulfillReservation,
  } = useRaktSetu();

  const approvedBanks = useMemo(
    () =>
      snapshot.organizations.filter(
        (o) => o.type === 'blood_bank' && o.verification_status === 'approved'
      ),
    [snapshot.organizations]
  );

  const currentBank =
    (activeOrganization?.type === 'blood_bank' ? activeOrganization : null) ??
    approvedBanks[0] ??
    null;

  const [selectedComponent, setSelectedComponent] = useState<BloodComponent>('PRBC');
  const [confirmingStock, setConfirmingStock] = useState(false);
  const [processingSosId, setProcessingSosId] = useState<string | null>(null);

  const bankInventory = useMemo(() => {
    if (!currentBank) return [];
    return snapshot.inventory.filter((i) => i.blood_bank_id === currentBank.id);
  }, [snapshot.inventory, currentBank]);

  const inventoryMap = useMemo(() => {
    const map = new Map<string, BloodInventoryItem>();
    for (const item of bankInventory) {
      map.set(`${item.blood_group}::${item.component}`, item);
    }
    return map;
  }, [bankInventory]);

  const stats = useMemo(() => {
    const totalAvailable = bankInventory.reduce((sum, i) => sum + i.units_available, 0);
    const totalReserved = bankInventory.reduce((sum, i) => sum + i.units_reserved, 0);
    const expiringSoon = bankInventory.filter((i) => {
      const days = daysUntilExpiry(i.nearest_expiry_date);
      return i.units_available > 0 && days !== null && days <= 3;
    }).length;
    return { totalAvailable, totalReserved, expiringSoon };
  }, [bankInventory]);

  const incomingSos = useMemo(() => {
    const urgencyRank = { Critical: 0, Urgent: 1, Planned: 2 };
    return snapshot.sosRequests
      .filter((r) => r.status === 'Pending')
      .map((r) => {
        const distanceKm = currentBank
          ? calculateDistanceKm(
              currentBank.latitude,
              currentBank.longitude,
              r.hospital_latitude,
              r.hospital_longitude
            )
          : 0;
        const matchingItem = inventoryMap.get(`${r.blood_group}::${r.component}`);
        const availableHere = matchingItem?.units_available ?? 0;
        return { ...r, distanceKm, availableHere };
      })
      .sort((a, b) => {
        const uDiff = urgencyRank[a.urgency] - urgencyRank[b.urgency];
        if (uDiff !== 0) return uDiff;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [snapshot.sosRequests, currentBank, inventoryMap]);

  const activeHolds = useMemo(() => {
    if (!currentBank) return [];
    return snapshot.sosRequests
      .filter((r) => r.accepted_by_bank_id === currentBank.id && r.status === 'Accepted')
      .sort(
        (a, b) =>
          new Date(a.reservation_expires_at ?? 0).getTime() -
          new Date(b.reservation_expires_at ?? 0).getTime()
      );
  }, [snapshot.sosRequests, currentBank]);

  if (!currentBank) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        No approved blood bank profile found.
      </div>
    );
  }

  if (currentBank.verification_status !== 'approved') {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-xs">
        <ShieldCheck className="mx-auto h-10 w-10 text-amber-600" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">
          License Verification {currentBank.verification_status}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {currentBank.name} ({currentBank.license_number}) is pending Super Admin approval.
        </p>
      </div>
    );
  }

  const handleConfirmStock = async () => {
    setConfirmingStock(true);
    try {
      await confirmStockAccuracy(currentBank.id);
    } finally {
      setConfirmingStock(false);
    }
  };

  const handleAcceptSos = async (requestId: string) => {
    setProcessingSosId(requestId);
    try {
      await acceptSosRequest(requestId, currentBank.id);
    } finally {
      setProcessingSosId(null);
    }
  };

  const handleFulfill = async (requestId: string) => {
    setProcessingSosId(requestId);
    try {
      await fulfillReservation(requestId, currentBank.id);
    } finally {
      setProcessingSosId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Facility Verification & KPI Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                {currentBank.name}
              </h1>
              <StockFreshnessBadge
                lastVerifiedAt={currentBank.last_verified_at}
                nowMs={nowMs}
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {currentBank.address} • License:{' '}
              <span className="font-mono font-semibold text-slate-700">
                {currentBank.license_number}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleConfirmStock()}
            disabled={confirmingStock}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {confirmingStock ? 'Confirming...' : 'Confirm Stock Accuracy'}
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Available Units</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
              {stats.totalAvailable}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
            <p className="text-xs font-medium text-emerald-800">60-Min Locked Holds</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-emerald-800">
              {stats.totalReserved}
            </p>
          </div>
          <div
            className={cn(
              'rounded-xl border p-3',
              incomingSos.length > 0
                ? 'border-red-200 bg-red-50/60'
                : 'border-slate-200 bg-slate-50'
            )}
          >
            <p
              className={cn(
                'text-xs font-medium',
                incomingSos.length > 0 ? 'text-red-700' : 'text-slate-500'
              )}
            >
              Incoming SOS Alerts
            </p>
            <p
              className={cn(
                'mt-1 text-xl font-extrabold tabular-nums',
                incomingSos.length > 0 ? 'text-red-700' : 'text-slate-900'
              )}
            >
              {incomingSos.length}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
            <p className="text-xs font-medium text-amber-800">Expiring ≤ 3 Days</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-amber-800">
              {stats.expiringSoon} batches
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Split: Live Incoming SOS Feed + 8x4 Component Inventory */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Live Incoming SOS Requests & Active 60-Min Holds */}
        <section className="space-y-4 xl:col-span-5">
          {/* Incoming SOS Feed */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-red-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Live Incoming Emergency SOS
                </h2>
              </div>
              <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-red-700">
                {incomingSos.length} Pending
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {incomingSos.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No pending emergency SOS requests right now.
                </div>
              ) : (
                incomingSos.map((req) => {
                  const canFulfill = req.availableHere >= req.units_needed;
                  const isBusy = processingSosId === req.id;

                  return (
                    <div
                      key={req.id}
                      className={cn(
                        'rounded-xl border p-3.5',
                        req.urgency === 'Critical'
                          ? 'border-red-200 bg-red-50/30'
                          : 'border-slate-200 bg-white'
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-slate-900 px-2 py-0.5 text-sm font-extrabold text-white">
                            {req.blood_group}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {req.units_needed}u {req.component}
                          </span>
                          <UrgencyBadge urgency={req.urgency} />
                        </div>
                        <span className="text-xs font-medium text-slate-500">
                          {formatRelativeTime(req.created_at, nowMs)}
                        </span>
                      </div>

                      <div className="mt-2">
                        <p className="text-xs font-bold text-slate-900">
                          {req.hospital_name}{' '}
                          <span className="font-semibold text-slate-500">
                            ({req.distanceKm} km away)
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          Requested by {req.doctor_name}
                        </p>
                        {req.patient_note && (
                          <p className="mt-1 rounded-md bg-slate-100/80 px-2 py-1 text-xs text-slate-700">
                            {req.patient_note}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                        <span
                          className={cn(
                            'text-xs font-semibold tabular-nums',
                            canFulfill ? 'text-emerald-700' : 'text-red-600'
                          )}
                        >
                          Your stock: {req.availableHere}u {req.blood_group} {req.component}
                        </span>

                        <button
                          type="button"
                          disabled={!canFulfill || isBusy}
                          onClick={() => void handleAcceptSos(req.id)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors',
                            canFulfill
                              ? 'bg-slate-900 text-white hover:bg-slate-800'
                              : 'cursor-not-allowed bg-slate-100 text-slate-400'
                          )}
                        >
                          <Lock className="h-3.5 w-3.5" />
                          {isBusy
                            ? 'Locking Units...'
                            : canFulfill
                              ? `Accept & Hold ${req.units_needed}u (60m)`
                              : 'Insufficient Stock'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Active 60-Min Reservation Locks */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Active 60-Minute Unit Locks
              </h2>
              <span className="text-xs font-semibold text-emerald-700">
                {activeHolds.length} active
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {activeHolds.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  Accepted SOS requests will appear here with a 60-minute reservation hold.
                </p>
              ) : (
                activeHolds.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                          {req.blood_group}
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          {req.units_needed}u {req.component}
                        </span>
                        <SosStatusBadge status={req.status} />
                      </div>
                      <ReservationCountdown
                        expiresAt={req.reservation_expires_at}
                        nowMs={nowMs}
                      />
                    </div>

                    <p className="mt-2 text-xs font-semibold text-slate-800">
                      For: {req.hospital_name} ({req.doctor_name})
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={processingSosId === req.id}
                        onClick={() => void handleFulfill(req.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        Mark Dispatched / Fulfilled
                      </button>
                      <a
                        href={getGoogleMapsUrl(
                          req.hospital_latitude,
                          req.hospital_longitude,
                          req.hospital_name
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Hospital Map
                        <ExternalLink className="h-3 w-3 text-slate-400" />
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* 8 Blood Groups x 4 Components Inventory Control */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 xl:col-span-7">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                Component Stock & Nearest Expiry
              </h2>
              <p className="text-xs text-slate-500">
                Adjust units (+/-) across 8 blood groups and 4 components, then confirm accuracy.
              </p>
            </div>
          </div>

          {/* 4 Component Selector Tabs */}
          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 sm:grid-cols-4">
            {BLOOD_COMPONENTS.map((comp) => {
              const compTotal = bankInventory
                .filter((i) => i.component === comp)
                .reduce((sum, i) => sum + i.units_available, 0);
              const isSelected = selectedComponent === comp;
              return (
                <button
                  key={comp}
                  type="button"
                  onClick={() => setSelectedComponent(comp)}
                  className={cn(
                    'flex items-center justify-between rounded-lg px-3 py-2 text-xs font-bold transition-colors',
                    isSelected
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  )}
                >
                  <span>{comp}</span>
                  <span
                    className={cn(
                      'rounded-md px-1.5 py-0.5 text-[11px] tabular-nums',
                      isSelected ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                    )}
                  >
                    {compTotal}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 8 Blood Group Cards for Selected Component */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {BLOOD_GROUPS.map((bg: BloodGroup) => {
              const item = inventoryMap.get(`${bg}::${selectedComponent}`);
              const units = item?.units_available ?? 0;
              const reserved = item?.units_reserved ?? 0;
              const expiry = item?.nearest_expiry_date ?? '';
              const expDays = daysUntilExpiry(expiry || null);
              const isCriticalStock = units <= 1;
              const isExpiringSoon = expDays !== null && expDays <= 3 && units > 0;

              return (
                <div
                  key={`${bg}-${selectedComponent}`}
                  className={cn(
                    'rounded-xl border p-3.5 transition-colors',
                    isCriticalStock
                      ? 'border-red-200 bg-red-50/40'
                      : 'border-slate-200 bg-white'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          'flex h-10 w-12 items-center justify-center rounded-lg text-base font-extrabold',
                          isCriticalStock
                            ? 'bg-red-600 text-white'
                            : 'bg-slate-900 text-white'
                        )}
                      >
                        {bg}
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-slate-500">
                          {selectedComponent}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-extrabold tabular-nums text-slate-900">
                            {units} <span className="text-xs font-medium text-slate-500">avail</span>
                          </span>
                          {reserved > 0 && (
                            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
                              {reserved} held
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* +/- Stepper Controls */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={units === 0}
                        onClick={() =>
                          void adjustUnits(currentBank.id, bg, selectedComponent, -1)
                        }
                        aria-label={`Decrease ${bg} ${selectedComponent}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 active:bg-slate-100 disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void adjustUnits(currentBank.id, bg, selectedComponent, 1)
                        }
                        aria-label={`Increase ${bg} ${selectedComponent}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800 active:bg-slate-950"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Nearest Expiry Date Logger */}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Nearest Expiry:
                    </label>
                    <div className="flex items-center gap-1.5">
                      {isExpiringSoon && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">
                          <AlertTriangle className="h-3 w-3" />
                          {expDays! <= 0 ? 'Expired' : `${expDays}d left`}
                        </span>
                      )}
                      <input
                        type="date"
                        value={expiry}
                        onChange={(e) =>
                          void updateNearestExpiry(
                            currentBank.id,
                            bg,
                            selectedComponent,
                            e.target.value || null
                          )
                        }
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold tabular-nums text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
