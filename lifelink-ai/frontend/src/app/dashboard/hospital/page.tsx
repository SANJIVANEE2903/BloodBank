'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Navigation,
  Phone,
  PlusCircle,
  Radio,
  Sparkles,
  Stethoscope,
  TrendingUp,
} from 'lucide-react';
import { DemandForecastChart } from '@/components/charts/DemandCharts';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LeafletMap } from '@/components/maps/LeafletMap';
import { GlassCard, SkeletonCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';
import type {
  BloodGroup,
  BloodRequestItem,
  ComponentCode,
  DemandForecastResponse,
  NearbyBloodBank,
  UrgencyLevel,
} from '@/types';

interface HospitalItem {
  id: string;
  name: string;
  license_number: string;
  verification_status: string;
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  phone: string;
}

export default function HospitalDashboardPage() {
  const { session, loginAsDemo, pushToast } = useLifeLink();
  const [requests, setRequests] = useState<BloodRequestItem[]>([]);
  const [banks, setBanks] = useState<NearbyBloodBank[]>([]);
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [forecast, setForecast] = useState<DemandForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [matchingId, setMatchingId] = useState<string | null>(null);

  // New Hospital Blood Request form state
  const [patientName, setPatientName] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O-');
  const [componentCode, setComponentCode] = useState<ComponentCode>('PRBC');
  const [unitsNeeded, setUnitsNeeded] = useState(2);
  const [urgency, setUrgency] = useState<UrgencyLevel>('Critical');
  const [hospitalName, setHospitalName] = useState('City General Trauma Hospital');
  const [notes, setNotes] = useState('');

  // Forecast filters
  const [fcDistrict, setFcDistrict] = useState('Pune');
  const [fcGroup, setFcGroup] = useState<BloodGroup>('O+');
  const [fcHorizon, setFcHorizon] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  const canAccess = session && (session.role === 'hospital' || session.role === 'admin');

  const loadData = useCallback(async () => {
    if (!canAccess || !session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [reqRes, bankRes, hospRes, fcRes] = await Promise.all([
        apiFetch<{ requests: BloodRequestItem[] }>('/requests', {}, session),
        apiFetch<{ blood_banks: NearbyBloodBank[] }>('/blood-banks/nearby'),
        apiFetch<{ hospitals: HospitalItem[] }>('/hospitals'),
        apiFetch<DemandForecastResponse>(
          `/analytics/demand/forecast?district=${encodeURIComponent(fcDistrict)}&blood_group=${encodeURIComponent(fcGroup)}&horizon=${fcHorizon}`
        ),
      ]);
      setRequests(reqRes.requests);
      setBanks(bankRes.blood_banks);
      setHospitals(hospRes.hospitals);
      setForecast(fcRes);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to Load Hospital Portal',
        description: err instanceof Error ? err.message : 'Ensure FastAPI is running on :8000',
      });
    } finally {
      setLoading(false);
    }
  }, [canAccess, fcDistrict, fcGroup, fcHorizon, pushToast, session]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    try {
      const res = await apiFetch<{ id: string; status: string }>(
        '/requests',
        {
          method: 'POST',
          body: JSON.stringify({
            patient_name: patientName,
            blood_group: bloodGroup,
            component_code: componentCode,
            units_needed: unitsNeeded,
            urgency,
            hospital_name: hospitalName,
            district: 'Pune',
            latitude: 18.5256,
            longitude: 73.8732,
            is_sos: urgency === 'Critical',
            notes,
          }),
        },
        session
      );
      setPatientName('');
      setNotes('');
      pushToast({
        type: 'success',
        title: 'Hospital Request Broadcasted',
        description: `Request ${res.id.slice(0, 8)} created with status ${res.status}.`,
      });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Request Failed',
        description: err instanceof Error ? err.message : 'Unable to submit request',
      });
    }
  };

  const handleRunMatching = async (requestId: string) => {
    if (!session) return;
    setMatchingId(requestId);
    try {
      const res = await apiFetch<{ request_id: string; status: string; matches: unknown[] }>(
        `/matching/${requestId}/run`,
        { method: 'POST' },
        session
      );
      pushToast({
        type: 'success',
        title: 'Smart Matching Complete',
        description: `${res.matches.length} compatible donor(s) ranked & notified.`,
      });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Matching Failed',
        description: err instanceof Error ? err.message : 'Unable to run matching',
      });
    } finally {
      setMatchingId(null);
    }
  };

  const handleAdvanceStatus = async (requestId: string, status: string) => {
    if (!session) return;
    try {
      await apiFetch(
        `/requests/${requestId}/status`,
        { method: 'PATCH', body: JSON.stringify({ status }) },
        session
      );
      pushToast({ type: 'success', title: `Request Marked ${status}` });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Status Update Failed',
        description: err instanceof Error ? err.message : 'Unable to update status',
      });
    }
  };

  return (
    <DashboardShell
      title="Hospital Clinical Command"
      subtitle="Submit verified blood requests, run Smart Compatibility Matching, and coordinate nearby blood banks"
    >
      {!canAccess ? (
        <GlassCard className="mx-auto max-w-xl text-center">
          <Stethoscope className="mx-auto h-10 w-10 text-cyan-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Hospital Staff Session Required</h2>
          <p className="mt-1 text-xs text-slate-400">
            Activate the Demo Hospital account to broadcast verified requests and run the Smart Donor Matching Engine.
          </p>
          <button
            type="button"
            onClick={() => loginAsDemo('hospital')}
            className="mt-4 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            Activate Demo Hospital (Dr. Ananya Sharma)
          </button>
        </GlassCard>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonCard className="h-56" />
          <SkeletonCard className="h-56" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Row: Create Request + Live Map */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassCard className="lg:col-span-5">
              <div className="flex items-center gap-2 text-red-400">
                <PlusCircle className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">New Verified Hospital Request</h2>
              </div>

              <form onSubmit={handleCreateRequest} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Patient Case ID / Name (e.g. Trauma Case #OT-9)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />

                <div className="grid grid-cols-4 gap-1.5">
                  {(['O-', 'O+', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] as BloodGroup[]).map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setBloodGroup(bg)}
                      className={`rounded-lg py-1.5 text-xs font-bold ${
                        bloodGroup === bg
                          ? 'bg-red-600 text-white'
                          : 'border border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {bg}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={componentCode}
                    onChange={(e) => setComponentCode(e.target.value as ComponentCode)}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-white"
                  >
                    <option value="PRBC">PRBC</option>
                    <option value="PLATELETS">Platelets</option>
                    <option value="FFP">FFP</option>
                    <option value="WHOLE_BLOOD">Whole Blood</option>
                  </select>

                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={unitsNeeded}
                    onChange={(e) => setUnitsNeeded(Number(e.target.value))}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-white"
                  />

                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-red-300"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Planned">Planned</option>
                  </select>
                </div>

                <input
                  type="text"
                  required
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />

                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ward / Crossmatch notes"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-500"
                >
                  <Radio className="h-4 w-4" /> Submit Verified Request
                </button>
              </form>
            </GlassCard>

            <GlassCard className="space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Regional Blood Grid Map</h2>
                <span className="text-xs text-cyan-300">{banks.length} Verified Blood Banks</span>
              </div>
              <LeafletMap
                markers={[
                  ...hospitals.map((h) => ({
                    id: h.id,
                    title: h.name,
                    subtitle: `Hospital (${h.verification_status})`,
                    lat: h.latitude,
                    lng: h.longitude,
                    kind: 'hospital' as const,
                  })),
                  ...banks.map((b) => ({
                    id: b.id,
                    title: b.name,
                    subtitle: `${b.distance_km} km • ${b.total_available_units} units available`,
                    lat: b.latitude,
                    lng: b.longitude,
                    kind: 'blood_bank' as const,
                  })),
                ]}
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {banks.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">{b.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {b.distance_km} km • {b.total_available_units} units
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`tel:${b.phone}`}
                        className="rounded-lg border border-slate-700 p-1.5 text-slate-200 hover:border-cyan-400"
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${b.latitude},${b.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-cyan-500 p-1.5 text-slate-950"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>

          {/* Active Emergency Requests & Smart Donor Matching */}
          <GlassCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-white">
                  Active Emergency Queue &amp; Smart Matching ({requests.length})
                </h2>
                <p className="text-xs text-slate-400">
                  Run component-aware ABO/Rh + Haversine matching. Donor contact details stay masked until consent.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadData()}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-cyan-400"
              >
                Refresh Queue
              </button>
            </div>

            <div className="space-y-3">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-red-600/20 px-2.5 py-0.5 text-xs font-bold text-red-300">
                          {req.blood_group} • {req.component_code} • {req.units_needed}u
                        </span>
                        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                          {req.urgency}
                        </span>
                        <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
                          {req.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-white">
                        {req.patient_name} — {req.hospital_name}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={matchingId === req.id}
                        onClick={() => void handleRunMatching(req.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {matchingId === req.id ? 'Matching...' : 'Run Smart Matching'}
                      </button>

                      {req.status !== 'Completed' && req.status !== 'Cancelled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleAdvanceStatus(req.id, 'Blood Arranged')}
                            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-400"
                          >
                            Mark Arranged
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAdvanceStatus(req.id, 'Completed')}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {req.matches.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 border-t border-slate-800 pt-3 md:grid-cols-2">
                      {req.matches.map((m) => (
                        <div
                          key={m.match_id}
                          className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-white">{m.donor_label}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                                m.consent_status === 'accepted'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {m.consent_status}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-cyan-300 tabular-nums">
                            {m.blood_group} • {m.distance_km} km • Match Score {m.match_score}/100
                          </p>
                          {m.explanation?.reasons && (
                            <p className="mt-1 text-[11px] text-slate-400">
                              {m.explanation.reasons.join(' • ')}
                            </p>
                          )}
                          {m.contact_phone && (
                            <a
                              href={`tel:${m.contact_phone}`}
                              className="mt-2 inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300"
                            >
                              <Phone className="h-3 w-3" /> {m.contact_phone}
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Regional Demand Forecast & Hospital Licenses */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassCard className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-cyan-300">
                  <TrendingUp className="h-5 w-5" />
                  <h2 className="text-base font-bold text-white">ML Regional Demand Forecast</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={fcDistrict}
                    onChange={(e) => setFcDistrict(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                  >
                    <option value="Pune">Pune</option>
                    <option value="Mumbai">Mumbai</option>
                    <option value="Nagpur">Nagpur</option>
                  </select>
                  <select
                    value={fcGroup}
                    onChange={(e) => setFcGroup(e.target.value as BloodGroup)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                  >
                    {(['O+', 'O-', 'A+', 'B+', 'AB+', 'A-', 'B-', 'AB-'] as BloodGroup[]).map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                  <select
                    value={fcHorizon}
                    onChange={(e) => setFcHorizon(e.target.value as 'daily' | 'weekly' | 'monthly')}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>
              {forecast && <DemandForecastChart data={forecast} />}
            </GlassCard>

            <GlassCard className="space-y-3 lg:col-span-4">
              <div className="flex items-center gap-2 text-cyan-300">
                <Building2 className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">Registered Hospitals</h2>
              </div>
              <div className="space-y-2">
                {hospitals.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/75 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{h.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                          h.verification_status === 'verified'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {h.verification_status}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">{h.license_number}</p>
                    <p className="text-[11px] text-slate-400">{h.address}</p>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
