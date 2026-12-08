'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, RefreshCw, ShieldCheck, Thermometer, Truck } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { DataTable } from '@/components/ui/DataTable';
import { ErrorState, GlassCard, SkeletonCard, StatCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';

interface DispatchItem {
  id: string;
  request_id: string;
  patient_name: string;
  blood_group: string;
  hospital_name: string;
  blood_bank_name: string;
  partner_name: string;
  vehicle_number: string;
  status: string;
  qr_delivery_code: string;
  qr_data_url: string;
  temperature_c: number | null;
  created_at: string;
}

export default function TransportDashboardPage() {
  const { session, loginAsDemo, pushToast } = useLifeLink();
  const [dispatches, setDispatches] = useState<DispatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrInput, setQrInput] = useState('');
  const [selectedDispatchId, setSelectedDispatchId] = useState('');
  const [tempInput, setTempInput] = useState('4.2');

  const canAccess = session && ['transport', 'blood_bank', 'hospital', 'admin'].includes(session.role);

  const loadDispatches = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ dispatches: DispatchItem[] }>('/transport/dispatches');
      setDispatches(res.dispatches);
      if (res.dispatches[0] && !selectedDispatchId) {
        setSelectedDispatchId(res.dispatches[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load transport dispatches');
    } finally {
      setLoading(false);
    }
  }, [canAccess, selectedDispatchId]);

  useEffect(() => {
    loadDispatches();
  }, [loadDispatches]);

  async function updateStatus(id: string, status: string) {
    try {
      await apiFetch(`/transport/dispatches/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      pushToast({ type: 'success', title: `Dispatch marked ${status}` });
      loadDispatches();
    } catch (err) {
      pushToast({ type: 'error', title: 'Status update failed', description: err instanceof Error ? err.message : undefined });
    }
  }

  async function confirmQr(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDispatchId || !qrInput.trim()) return;
    try {
      await apiFetch(`/transport/dispatches/${selectedDispatchId}/confirm-qr`, {
        method: 'POST',
        body: JSON.stringify({ qr_delivery_code: qrInput.trim() }),
      });
      pushToast({ type: 'success', title: 'QR Delivery Confirmed' });
      setQrInput('');
      loadDispatches();
    } catch (err) {
      pushToast({ type: 'error', title: 'QR verification failed', description: err instanceof Error ? err.message : undefined });
    }
  }

  async function logTemperature(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDispatchId) return;
    try {
      const res = await apiFetch<{ status: string; temperature_c: number }>(
        `/transport/dispatches/${selectedDispatchId}/temperature`,
        {
          method: 'POST',
          body: JSON.stringify({ temperature_c: Number(tempInput) }),
        }
      );
      pushToast({
        type: res.status === 'normal' ? 'success' : 'error',
        title: `Cold-Chain Logged: ${res.temperature_c}°C (${res.status})`,
      });
      loadDispatches();
    } catch (err) {
      pushToast({ type: 'error', title: 'Temperature log failed', description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <DashboardShell title="Blood Transportation Coordination" subtitle="Authorized cold-chain dispatch, QR delivery confirmation & temperature telemetry">
      {!canAccess ? (
        <GlassCard className="max-w-lg">
          <h2 className="text-base font-bold">Authorized Transport Personnel Only</h2>
          <p className="mt-1 text-xs text-[#91A4BB]">Only verified transport partners, blood banks, hospitals, or admins may coordinate blood transport.</p>
          <button
            type="button"
            onClick={() => loginAsDemo('transport')}
            className="mt-4 rounded-xl bg-[#16C7E8] px-4 py-2 text-xs font-semibold text-[#0B1220]"
          >
            Quick-Login as Demo Transport Partner
          </button>
        </GlassCard>
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadDispatches} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Dispatches" value={dispatches.length} icon={<Truck className="h-4 w-4" />} tone="cyan" />
            <StatCard label="In Transit" value={dispatches.filter((d) => d.status === 'in_transit').length} icon={<Truck className="h-4 w-4" />} tone="amber" />
            <StatCard label="Delivered" value={dispatches.filter((d) => d.status === 'delivered').length} icon={<ShieldCheck className="h-4 w-4" />} tone="emerald" />
            <StatCard label="Cold-Chain Target" value="2°C – 6°C" icon={<Thermometer className="h-4 w-4" />} tone="cyan" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <GlassCard>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold"><QrCode className="h-4 w-4 text-[#16C7E8]" /> QR Delivery Confirmation</h2>
                <button type="button" onClick={loadDispatches} aria-label="Refresh dispatches" className="rounded-lg border border-[#16C7E8]/20 p-1.5 text-[#16C7E8]">
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
              <form onSubmit={confirmQr} className="space-y-3">
                <select
                  aria-label="Select dispatch"
                  value={selectedDispatchId}
                  onChange={(e) => setSelectedDispatchId(e.target.value)}
                  className="w-full rounded-xl border border-[#16C7E8]/20 bg-[#0B1220] px-3 py-2 text-xs"
                >
                  <option value="">Select active dispatch...</option>
                  {dispatches.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.blood_group} · {d.blood_bank_name} → {d.hospital_name} ({d.qr_delivery_code})
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="QR delivery code"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder="Enter QR Delivery Code (e.g. LLAI-TRN-...)"
                    className="flex-1 rounded-xl border border-[#16C7E8]/20 bg-[#0B1220] px-3 py-2 text-xs"
                  />
                  <button type="submit" className="rounded-xl bg-[#20C997] px-4 py-2 text-xs font-semibold text-[#0B1220]">
                    Confirm Delivery
                  </button>
                </div>
              </form>
            </GlassCard>

            <GlassCard>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Thermometer className="h-4 w-4 text-[#16C7E8]" /> Cold-Chain Temperature Telemetry</h2>
              <form onSubmit={logTemperature} className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="0.1"
                  aria-label="Temperature in Celsius"
                  value={tempInput}
                  onChange={(e) => setTempInput(e.target.value)}
                  className="w-32 rounded-xl border border-[#16C7E8]/20 bg-[#0B1220] px-3 py-2 text-xs"
                />
                <span className="text-xs text-[#91A4BB]">°C</span>
                <button type="submit" className="rounded-xl bg-[#16C7E8] px-4 py-2 text-xs font-semibold text-[#0B1220]">
                  Record Temp Log
                </button>
              </form>
              <p className="mt-2 text-[11px] text-[#91A4BB]">PRBC & Whole Blood safe window: 2.0°C to 6.0°C. Out-of-range readings trigger a cold-chain breach alert.</p>
            </GlassCard>
          </div>

          <GlassCard>
            <h2 className="mb-3 text-sm font-bold">Active & Historical Blood Dispatches</h2>
            <DataTable
              data={dispatches}
              rowKey={(d) => d.id}
              searchPlaceholder="Search by hospital, bank, or QR code..."
              searchText={(d) => `${d.hospital_name} ${d.blood_bank_name} ${d.qr_delivery_code} ${d.blood_group}`}
              columns={[
                { key: 'route', header: 'Route', render: (d) => <div><p className="font-semibold">{d.blood_bank_name} → {d.hospital_name}</p><p className="text-[11px] text-[#91A4BB]">{d.blood_group} · {d.qr_delivery_code}</p></div> },
                { key: 'partner', header: 'Partner / Vehicle', render: (d) => <span>{d.partner_name} ({d.vehicle_number})</span> },
                { key: 'temp', header: 'Temp', render: (d) => <span className="tabular-nums">{d.temperature_c !== null ? `${d.temperature_c}°C` : '—'}</span> },
                { key: 'status', header: 'Status', render: (d) => <span className="rounded-full bg-[#16C7E8]/15 px-2 py-0.5 text-[11px] capitalize text-[#16C7E8]">{d.status.replace('_', ' ')}</span> },
                {
                  key: 'actions',
                  header: 'Update',
                  render: (d) => (
                    <div className="flex flex-wrap gap-1.5">
                      {d.status === 'assigned' && (
                        <button type="button" onClick={() => updateStatus(d.id, 'picked_up')} className="rounded-lg bg-amber-500/20 px-2 py-1 text-[11px] text-amber-200">
                          Picked Up
                        </button>
                      )}
                      {d.status === 'picked_up' && (
                        <button type="button" onClick={() => updateStatus(d.id, 'in_transit')} className="rounded-lg bg-[#16C7E8]/20 px-2 py-1 text-[11px] text-[#16C7E8]">
                          In Transit
                        </button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          </GlassCard>
        </div>
      )}
    </DashboardShell>
  );
}
