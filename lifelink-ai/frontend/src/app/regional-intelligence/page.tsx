'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Building2, MapPin, RefreshCw, Sparkles } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LeafletMap } from '@/components/maps/LeafletMap';
import { DataTable } from '@/components/ui/DataTable';
import { ErrorState, GlassCard, SkeletonCard, StatCard } from '@/components/ui/GlassCard';
import { apiFetch } from '@/lib/api';

interface RegionalIntelData {
  districts: {
    district: string;
    verified_blood_banks: number;
    verified_hospitals: number;
    available_units: number;
    open_demand_units: number;
    active_camps: number;
    coverage_ratio: number;
    underserved: boolean;
  }[];
  underserved_districts: string[];
  camp_recommendations: { district: string; reason: string; suggested_target_units: number; priority: string }[];
  total_registered_donors: number;
  blood_bank_locations: { id: string; name: string; district: string; latitude: number; longitude: number; verification_status: string }[];
}

export default function RegionalIntelligencePage() {
  const [data, setData] = useState<RegionalIntelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadIntel = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<RegionalIntelData>('/analytics/regional-coverage');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load regional intelligence');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIntel();
  }, [loadIntel]);

  return (
    <DashboardShell title="Regional Blood Coverage Intelligence" subtitle="District-level supply/demand analytics, underserved area detection & camp recommendations">
      {loading ? (
        <div className="grid gap-4 md:grid-cols-3"><SkeletonCard /><SkeletonCard /><SkeletonCard /></div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadIntel} />
      ) : data ? (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button type="button" onClick={loadIntel} className="inline-flex items-center gap-1.5 rounded-xl border border-[#16C7E8]/25 bg-[#101B2D] px-3 py-2 text-xs font-semibold text-[#16C7E8]">
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Analytics
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Tracked Districts" value={data.districts.length} icon={<MapPin className="h-4 w-4" />} tone="cyan" />
            <StatCard label="Underserved Zones" value={data.underserved_districts.length} icon={<AlertTriangle className="h-4 w-4" />} tone="red" />
            <StatCard label="Camp Recommendations" value={data.camp_recommendations.length} icon={<Sparkles className="h-4 w-4" />} tone="amber" />
            <StatCard label="Registered Donors" value={data.total_registered_donors} icon={<Building2 className="h-4 w-4" />} tone="emerald" />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <GlassCard className="lg:col-span-6">
              <h2 className="mb-3 text-sm font-bold">District Supply vs. Open Demand</h2>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.districts}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(145,164,187,0.15)" />
                    <XAxis dataKey="district" stroke="#91A4BB" fontSize={11} />
                    <YAxis stroke="#91A4BB" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#101B2D', border: '1px solid rgba(22,199,232,0.3)', borderRadius: '12px' }} />
                    <Legend />
                    <Bar dataKey="available_units" name="Available Units" fill="#16C7E8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="open_demand_units" name="Open Demand" fill="#F04452" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-6">
              <h2 className="mb-3 text-sm font-bold">Blood Bank Distribution Map</h2>
              <LeafletMap
                heightClass="h-72"
                markers={data.blood_bank_locations.map((b) => ({
                  id: b.id,
                  title: b.name,
                  subtitle: `${b.district} · ${b.verification_status}`,
                  lat: b.latitude,
                  lng: b.longitude,
                  kind: 'blood_bank' as const,
                }))}
              />
            </GlassCard>
          </div>

          <GlassCard>
            <h2 className="mb-3 text-sm font-bold">Recommended Donation Camp Locations</h2>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {data.camp_recommendations.map((rec) => (
                <div key={rec.district} className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#F5F8FC]">{rec.district}</span>
                    <span className="rounded-full bg-[#F04452]/20 px-2 py-0.5 text-[10px] font-semibold text-[#F04452]">{rec.priority} Priority</span>
                  </div>
                  <p className="mt-1.5 text-[#91A4BB]">{rec.reason}</p>
                  <p className="mt-2 font-semibold text-[#16C7E8]">Suggested Target: {rec.suggested_target_units} units</p>
                </div>
              ))}
            </div>
          </GlassCard>

          <GlassCard>
            <h2 className="mb-3 text-sm font-bold">District Coverage Matrix</h2>
            <DataTable
              data={data.districts}
              rowKey={(d) => d.district}
              searchPlaceholder="Search district..."
              searchText={(d) => d.district}
              columns={[
                { key: 'district', header: 'District', render: (d) => <span className="font-semibold">{d.district}</span> },
                { key: 'banks', header: 'Blood Banks', render: (d) => d.verified_blood_banks },
                { key: 'hospitals', header: 'Hospitals', render: (d) => d.verified_hospitals },
                { key: 'units', header: 'Available Units', render: (d) => <span className="tabular-nums">{d.available_units}</span> },
                { key: 'demand', header: 'Open Demand', render: (d) => <span className="tabular-nums">{d.open_demand_units}</span> },
                { key: 'status', header: 'Coverage', render: (d) => <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${d.underserved ? 'bg-[#F04452]/20 text-[#F04452]' : 'bg-[#20C997]/20 text-[#20C997]'}`}>{d.underserved ? 'Underserved' : 'Adequate'}</span> },
              ]}
            />
          </GlassCard>
        </div>
      ) : null}
    </DashboardShell>
  );
}
