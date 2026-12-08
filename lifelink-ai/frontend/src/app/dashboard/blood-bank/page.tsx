'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  CheckCircle2,
  Clock,
  FlaskConical,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { DemandForecastChart } from '@/components/charts/DemandCharts';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { GlassCard, SkeletonCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';
import type {
  BloodGroup,
  BloodRequestItem,
  ComponentCode,
  DemandForecastResponse,
  NearbyBloodBank,
} from '@/types';

interface InventoryRow {
  id: string;
  blood_group: BloodGroup;
  component_code: ComponentCode;
  units_available: number;
  units_quarantined: number;
  units_reserved: number;
  collection_date: string;
  expiry_date: string;
  low_stock_alert: boolean;
  expiring_soon: boolean;
}

interface InventoryAnalytics {
  total_available: number;
  total_quarantined: number;
  total_reserved: number;
  low_stock_count: number;
  wastage_units_logged: number;
}

interface MovementRow {
  id: string;
  blood_group: string;
  component_code: string;
  movement_type: string;
  delta_units: number;
  reason: string | null;
  created_at: string;
}

type MovementType =
  | 'collection_quarantine'
  | 'release_to_available'
  | 'dispatch_out'
  | 'transfer_in'
  | 'transfer_out'
  | 'reservation_hold'
  | 'wastage_expired';

export default function BloodBankDashboardPage() {
  const { session, loginAsDemo, pushToast } = useLifeLink();
  const [banks, setBanks] = useState<NearbyBloodBank[]>([]);
  const [selectedBankId, setSelectedBankId] = useState('bank-1');
  const [bankMeta, setBankMeta] = useState<{ id: string; name: string; last_verified_at: string | null } | null>(null);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [analytics, setAnalytics] = useState<InventoryAnalytics | null>(null);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [requests, setRequests] = useState<BloodRequestItem[]>([]);
  const [forecast, setForecast] = useState<DemandForecastResponse | null>(null);
  const [componentFilter, setComponentFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  // Stock movement form
  const [mvGroup, setMvGroup] = useState<BloodGroup>('O-');
  const [mvComp, setMvComp] = useState<ComponentCode>('PRBC');
  const [mvType, setMvType] = useState<MovementType>('collection_quarantine');
  const [mvUnits, setMvUnits] = useState(2);
  const [mvReason, setMvReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canAccess = session && (session.role === 'blood_bank' || session.role === 'admin');

  const loadData = useCallback(async () => {
    if (!canAccess || !session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [banksRes, invRes, anRes, mvRes, reqRes, fcRes] = await Promise.all([
        apiFetch<{ blood_banks: NearbyBloodBank[] }>('/blood-banks/nearby'),
        apiFetch<{ blood_bank: { id: string; name: string; last_verified_at: string | null }; items: InventoryRow[] }>(
          `/inventory/${selectedBankId}`
        ),
        apiFetch<InventoryAnalytics>(`/inventory/${selectedBankId}/analytics`, {}, session),
        apiFetch<{ movements: MovementRow[] }>(`/inventory/${selectedBankId}/movements`, {}, session),
        apiFetch<{ requests: BloodRequestItem[] }>('/requests', {}, session),
        apiFetch<DemandForecastResponse>('/analytics/demand/forecast?district=Pune&blood_group=O-&horizon=weekly'),
      ]);
      setBanks(banksRes.blood_banks);
      setBankMeta(invRes.blood_bank);
      setInventory(invRes.items);
      setAnalytics(anRes);
      setMovements(mvRes.movements);
      setRequests(reqRes.requests);
      setForecast(fcRes);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to Load Blood Bank Inventory',
        description: err instanceof Error ? err.message : 'Ensure FastAPI is running on :8000',
      });
    } finally {
      setLoading(false);
    }
  }, [canAccess, pushToast, selectedBankId, session]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        units_available: number;
        units_quarantined: number;
        units_reserved: number;
      }>(
        '/inventory/movements',
        {
          method: 'POST',
          body: JSON.stringify({
            blood_bank_id: selectedBankId,
            component_code: mvComp,
            blood_group: mvGroup,
            movement_type: mvType,
            units: mvUnits,
            reason: mvReason || `Blood bank ${mvType.replace(/_/g, ' ')}`,
          }),
        },
        session
      );
      setMvReason('');
      pushToast({
        type: 'success',
        title: 'Inventory Movement Recorded',
        description: `${mvGroup} ${mvComp}: Avail ${res.units_available} • Quarantined ${res.units_quarantined} • Reserved ${res.units_reserved}`,
      });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Movement Rejected',
        description: err instanceof Error ? err.message : 'Check available/quarantined units',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (reqId: string, status: string) => {
    if (!session) return;
    try {
      await apiFetch(
        `/requests/${reqId}/status`,
        { method: 'PATCH', body: JSON.stringify({ status }) },
        session
      );
      pushToast({ type: 'success', title: `Request updated to ${status}` });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update Failed',
        description: err instanceof Error ? err.message : 'Unable to update status',
      });
    }
  };

  const filteredInventory =
    componentFilter === 'ALL'
      ? inventory
      : inventory.filter((row) => row.component_code === componentFilter);

  return (
    <DashboardShell
      title="Blood Bank Inventory & Quarantine Lab"
      subtitle="Manage component-level stock, quarantine screening releases, expiry warnings, and hospital dispatches"
    >
      {!canAccess ? (
        <GlassCard className="mx-auto max-w-xl text-center">
          <Building2 className="mx-auto h-10 w-10 text-cyan-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Blood Bank Staff Session Required</h2>
          <p className="mt-1 text-xs text-slate-400">
            Activate the Demo Blood Bank session to manage quarantine-first inventory and emergency dispatches.
          </p>
          <button
            type="button"
            onClick={() => loginAsDemo('blood_bank')}
            className="mt-4 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            Activate Demo Blood Bank (KEM Regional)
          </button>
        </GlassCard>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Bank Selector + Quarantine Policy Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <select
                value={selectedBankId}
                onChange={(e) => setSelectedBankId(e.target.value)}
                className="rounded-xl border border-cyan-500/30 bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
              >
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.district})
                  </option>
                ))}
              </select>
              {bankMeta?.last_verified_at && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                  <Clock className="h-3 w-3" />
                  Stock Verified: {new Date(bankMeta.last_verified_at).toLocaleString()}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              <span>Safety Policy: New collections enter Quarantine first until lab screening passes.</span>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <GlassCard>
              <p className="text-xs text-slate-400">Available Units</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-300">
                {analytics?.total_available ?? 0}
              </p>
            </GlassCard>
            <GlassCard>
              <p className="text-xs text-slate-400">In Quarantine</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-300">
                {analytics?.total_quarantined ?? 0}
              </p>
            </GlassCard>
            <GlassCard>
              <p className="text-xs text-slate-400">Reserved Holds</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-cyan-300">
                {analytics?.total_reserved ?? 0}
              </p>
            </GlassCard>
            <GlassCard>
              <p className="text-xs text-slate-400">Low Stock Slots (&le;2u)</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-red-400">
                {analytics?.low_stock_count ?? 0}
              </p>
            </GlassCard>
            <GlassCard>
              <p className="text-xs text-slate-400">Wastage Logged</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-200">
                {analytics?.wastage_units_logged ?? 0}
              </p>
            </GlassCard>
          </div>

          {/* Movement Form + Inventory Table */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassCard className="lg:col-span-4">
              <div className="flex items-center gap-2 text-cyan-300">
                <FlaskConical className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">Record Stock Movement</h2>
              </div>

              <form onSubmit={handleMovement} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={mvGroup}
                    onChange={(e) => setMvGroup(e.target.value as BloodGroup)}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-red-300"
                  >
                    {(['O-', 'O+', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] as BloodGroup[]).map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>

                  <select
                    value={mvComp}
                    onChange={(e) => setMvComp(e.target.value as ComponentCode)}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="PRBC">PRBC</option>
                    <option value="PLATELETS">Platelets</option>
                    <option value="FFP">FFP</option>
                    <option value="WHOLE_BLOOD">Whole Blood</option>
                  </select>
                </div>

                <select
                  value={mvType}
                  onChange={(e) => setMvType(e.target.value as MovementType)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-cyan-200"
                >
                  <option value="collection_quarantine">1. New Collection → Quarantine</option>
                  <option value="release_to_available">2. Screening Passed → Release to Available</option>
                  <option value="reservation_hold">3. Hospital Hold → Reserve Units</option>
                  <option value="dispatch_out">4. Dispatch Out → Issued to Patient</option>
                  <option value="transfer_in">5. Inter-Bank Transfer In</option>
                  <option value="transfer_out">6. Inter-Bank Transfer Out</option>
                  <option value="wastage_expired">7. Log Expired / Wastage</option>
                </select>

                <input
                  type="number"
                  min={1}
                  max={100}
                  value={mvUnits}
                  onChange={(e) => setMvUnits(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                />

                <input
                  type="text"
                  value={mvReason}
                  onChange={(e) => setMvReason(e.target.value)}
                  placeholder="Batch / Donor ID / Audit Reason"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  {submitting ? 'Logging...' : 'Commit Movement & Verify Timestamp'}
                </button>
              </form>
            </GlassCard>

            <GlassCard className="lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white">Component Inventory Ledger</h2>
                <div className="flex flex-wrap gap-1.5">
                  {['ALL', 'PRBC', 'PLATELETS', 'FFP', 'WHOLE_BLOOD'].map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setComponentFilter(code)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        componentFilter === code
                          ? 'bg-cyan-500 text-slate-950'
                          : 'border border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 max-h-96 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-950/95">
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Group</th>
                      <th className="py-2 pr-3">Component</th>
                      <th className="py-2 pr-3">Avail</th>
                      <th className="py-2 pr-3">Quarantine</th>
                      <th className="py-2 pr-3">Reserved</th>
                      <th className="py-2 pr-3">Expiry</th>
                      <th className="py-2">Alerts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInventory.map((row) => (
                      <tr key={row.id} className="border-b border-slate-800/60 text-slate-200">
                        <td className="py-2 pr-3 font-extrabold text-red-400">{row.blood_group}</td>
                        <td className="py-2 pr-3 font-semibold">{row.component_code}</td>
                        <td className="py-2 pr-3 font-bold tabular-nums text-emerald-300">
                          {row.units_available}
                        </td>
                        <td className="py-2 pr-3 tabular-nums text-amber-300">
                          {row.units_quarantined}
                        </td>
                        <td className="py-2 pr-3 tabular-nums text-cyan-300">{row.units_reserved}</td>
                        <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">
                          {row.expiry_date}
                        </td>
                        <td className="py-2">
                          <div className="flex flex-wrap gap-1">
                            {row.low_stock_alert && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                                <AlertTriangle className="h-2.5 w-2.5" /> Low
                              </span>
                            )}
                            {row.expiring_soon && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                Expiring &le;5d
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          </div>

          {/* Incoming Requests & Movement Audit Trail */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassCard className="space-y-3 lg:col-span-6">
              <h2 className="text-base font-bold text-white">Incoming Hospital SOS Requests</h2>
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      <span className="text-red-400">{req.blood_group}</span> {req.component_code} ({req.units_needed}u) — {req.hospital_name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Status: <strong className="text-cyan-300">{req.status}</strong> • Urgency: {req.urgency}
                    </p>
                  </div>
                  {req.status !== 'Completed' && req.status !== 'Cancelled' && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleStatusUpdate(req.id, 'Blood Arranged')}
                        className="rounded-lg bg-cyan-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950"
                      >
                        Arrange Blood
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleStatusUpdate(req.id, 'Completed')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Dispatched
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </GlassCard>

            <GlassCard className="space-y-3 lg:col-span-6">
              <h2 className="text-base font-bold text-white">Recent Stock Movement Log</h2>
              {movements.length === 0 ? (
                <p className="text-xs text-slate-400">No inventory movements logged in this session yet.</p>
              ) : (
                <div className="max-h-64 space-y-2 overflow-auto">
                  {movements.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">
                          {m.blood_group} {m.component_code} •{' '}
                          <span className="text-cyan-300">{m.movement_type.replace(/_/g, ' ')}</span>
                        </p>
                        <p className="text-[11px] text-slate-400">{m.reason || 'Routine update'}</p>
                      </div>
                      <span
                        className={`font-mono font-bold ${
                          m.delta_units >= 0 ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {m.delta_units >= 0 ? `+${m.delta_units}` : m.delta_units}u
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>

          {/* Demand Forecast */}
          {forecast && (
            <GlassCard className="space-y-4">
              <div className="flex items-center gap-2 text-cyan-300">
                <TrendingUp className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">O- Weekly Demand &amp; Shortage Risk</h2>
              </div>
              <DemandForecastChart data={forecast} />
            </GlassCard>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
