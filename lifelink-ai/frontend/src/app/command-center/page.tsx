'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, Building2, Clock, RefreshCw, Siren, Truck } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LeafletMap } from '@/components/maps/LeafletMap';
import { DataTable } from '@/components/ui/DataTable';
import { DateRangeFilter, filterByDatePreset, type DatePreset } from '@/components/ui/DateRangeFilter';
import { ErrorState, GlassCard, SkeletonCard, StatCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';

interface CommandCenterData {
  kpis: {
    active_sos: number;
    open_requests: number;
    verified_banks: number;
    verified_hospitals: number;
    shortage_alerts_count: number;
    avg_response_minutes: number;
    active_transports: number;
    pending_fraud_alerts: number;
  };
  requests: {
    id: string;
    patient_name: string;
    blood_group: string;
    units_needed: number;
    urgency: string;
    status: string;
    hospital_name: string;
    district: string;
    latitude: number;
    longitude: number;
    is_sos: boolean;
    created_at: string;
  }[];
  blood_banks: { id: string; name: string; district: string; verification_status: string; latitude: number; longitude: number }[];
  hospitals: { id: string; name: string; district: string; verification_status: string; latitude: number; longitude: number }[];
  shortage_alerts: { blood_bank_id: string; blood_bank_name: string; district: string; blood_group: string; units_available: number; expiry_date: string }[];
  supply_demand: { blood_group: string; supply_units: number; demand_units: number }[];
  activity_timeline: { id: string; action: string; entity_type: string; entity_id: string | null; created_at: string }[];
}

export default function CommandCenterPage() {
  const { session, loginAsDemo } = useLifeLink();
  const [data, setData] = useState<CommandCenterData | null>(null);
  const [districtFilter, setDistrictFilter] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canAccess = session && ['admin', 'hospital', 'blood_bank'].includes(session.role);

  const loadOverview = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    setError(null);
    try {
      const qs = districtFilter ? `?district=${encodeURIComponent(districtFilter)}` : '';
      const res = await apiFetch<CommandCenterData>(`/command-center/overview${qs}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Command Center');
    } finally {
      setLoading(false);
    }
  }, [canAccess, districtFilter]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const filteredRequests = data ? filterByDatePreset(data.requests, datePreset, (r) => r.created_at) : [];

  const mapMarkers = data
    ? [
        ...data.blood_banks.map((b) => ({
          id: b.id,
          title: b.name,
          subtitle: `Blood Bank · ${b.verification_status}`,
          lat: b.latitude,
          lng: b.longitude,
          kind: 'blood_bank' as const,
        })),
        ...data.hospitals.map((h) => ({
          id: h.id,
          title: h.name,
          subtitle: `Hospital · ${h.verification_status}`,
          lat: h.latitude,
          lng: h.longitude,
          kind: 'hospital' as const,
        })),
      ]
    : [];

  return (
    <DashboardShell title="LifeLink Command Center" subtitle="Centralized emergency operations, regional supply/demand & live telemetry">
      {!canAccess ? (
        <GlassCard className="max-w-lg">
          <h2 className="text-base font-bold">Operations Access Required</h2>
          <p className="mt-1 text-xs text-[#91A4BB]">Sign in as Admin, Hospital, or Blood Bank to open the centralized Command Center.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => loginAsDemo('admin')} className="rounded-xl bg-[#16C7E8] px-4 py-2 text-xs font-semibold text-[#0B1220]">
              Demo Admin
            </button>
            <button type="button" onClick={() => loginAsDemo('hospital')} className="rounded-xl border border-[#16C7E8]/30 px-4 py-2 text-xs font-semibold text-[#16C7E8]">
              Demo Hospital
            </button>
          </div>
        </GlassCard>
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadOverview} />
      ) : data ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by district"
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="rounded-xl border border-[#16C7E8]/20 bg-[#101B2D] px-3 py-2 text-xs"
              >
                <option value="">All Districts</option>
                <option value="Pune">Pune</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Nagpur">Nagpur</option>
              </select>
              <DateRangeFilter value={datePreset} onChange={setDatePreset} />
            </div>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#16C7E8]/25 bg-[#101B2D] px-3 py-2 text-xs font-semibold text-[#16C7E8]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Telemetry
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Active SOS Requests" value={data.kpis.active_sos} icon={<Siren className="h-4 w-4" />} tone="red" />
            <StatCard label="Avg Response Time" value={`${data.kpis.avg_response_minutes} min`} icon={<Clock className="h-4 w-4" />} tone="cyan" />
            <StatCard label="Shortage Alerts" value={data.kpis.shortage_alerts_count} icon={<AlertTriangle className="h-4 w-4" />} tone="amber" />
            <StatCard label="Active Transports" value={data.kpis.active_transports} icon={<Truck className="h-4 w-4" />} tone="emerald" />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <GlassCard className="lg:col-span-7">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Building2 className="h-4 w-4 text-[#16C7E8]" /> Interactive Regional Map</h2>
              <LeafletMap markers={mapMarkers} heightClass="h-80" />
            </GlassCard>

            <GlassCard className="lg:col-span-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Activity className="h-4 w-4 text-[#16C7E8]" /> Regional Supply vs. Demand</h2>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.supply_demand}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(145,164,187,0.15)" />
                    <XAxis dataKey="blood_group" stroke="#91A4BB" fontSize={11} />
                    <YAxis stroke="#91A4BB" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#101B2D', border: '1px solid rgba(22,199,232,0.3)', borderRadius: '12px' }} />
                    <Legend />
                    <Bar dataKey="supply_units" name="Supply" fill="#16C7E8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="demand_units" name="Demand" fill="#F04452" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <GlassCard className="lg:col-span-8">
              <h2 className="mb-3 text-sm font-bold">Live Emergency Request Priorities</h2>
              <DataTable
                data={filteredRequests}
                rowKey={(r) => r.id}
                searchPlaceholder="Search patient, hospital, or blood group..."
                searchText={(r) => `${r.patient_name} ${r.hospital_name} ${r.blood_group} ${r.urgency} ${r.status}`}
                columns={[
                  { key: 'patient', header: 'Patient / Hospital', render: (r) => <div><p className="font-semibold">{r.patient_name}</p><p className="text-[11px] text-[#91A4BB]">{r.hospital_name} · {r.district}</p></div> },
                  { key: 'group', header: 'Blood', render: (r) => <span className="font-bold text-[#F04452]">{r.blood_group} ({r.units_needed}u)</span> },
                  { key: 'urgency', header: 'Priority', render: (r) => <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.urgency === 'Critical' ? 'bg-[#F04452]/20 text-[#F04452]' : 'bg-amber-500/20 text-amber-200'}`}>{r.urgency}</span> },
                  { key: 'status', header: 'Status', render: (r) => <span className="text-xs text-[#16C7E8]">{r.status}</span> },
                ]}
              />
            </GlassCard>

            <GlassCard className="lg:col-span-4">
              <h2 className="mb-3 text-sm font-bold">Real-Time Activity & Shortages</h2>
              <div className="space-y-2.5">
                {data.shortage_alerts.slice(0, 4).map((s, idx) => (
                  <div key={`${s.blood_bank_id}-${s.blood_group}-${idx}`} className="rounded-xl border border-[#F04452]/30 bg-[#F04452]/10 p-2.5 text-xs">
                    <p className="font-semibold text-[#F04452]">Low Stock: {s.blood_group} ({s.units_available}u)</p>
                    <p className="text-[11px] text-[#91A4BB]">{s.blood_bank_name} · {s.district}</p>
                  </div>
                ))}
                {data.activity_timeline.slice(0, 5).map((a) => (
                  <div key={a.id} className="rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/70 p-2.5 text-xs">
                    <p className="font-medium text-[#F5F8FC]">{a.action.replace(/_/g, ' ')}</p>
                    <p className="text-[10px] text-[#91A4BB]">{a.entity_type} · {new Date(a.created_at).toLocaleTimeString()}</p>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      ) : null}
    </DashboardShell>
  );
}
