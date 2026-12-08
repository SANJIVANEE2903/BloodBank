'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarHeart,
  CheckCircle2,
  MapPin,
  PlusCircle,
  QrCode,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { DemandForecastChart } from '@/components/charts/DemandCharts';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LeafletMap } from '@/components/maps/LeafletMap';
import { GlassCard, SkeletonCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';
import type { DemandForecastResponse, DonationCampItem, NearbyBloodBank } from '@/types';

interface CampRegistrationRow {
  id: string;
  camp_id: string;
  donor_name: string;
  blood_group: string;
  time_slot: string;
  qr_attendance_code: string;
  attendance_status: string;
  certificate_url: string | null;
  created_at: string;
}

export default function OrganizerDashboardPage() {
  const { session, loginAsDemo, pushToast } = useLifeLink();
  const [camps, setCamps] = useState<DonationCampItem[]>([]);
  const [banks, setBanks] = useState<NearbyBloodBank[]>([]);
  const [selectedCampId, setSelectedCampId] = useState<string>('');
  const [registrations, setRegistrations] = useState<CampRegistrationRow[]>([]);
  const [qrInput, setQrInput] = useState('');
  const [forecast, setForecast] = useState<DemandForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Create Camp form
  const [title, setTitle] = useState('');
  const [district, setDistrict] = useState('Pune');
  const [venueAddress, setVenueAddress] = useState('');
  const [partnerBankId, setPartnerBankId] = useState('bank-1');
  const [capacity, setCapacity] = useState(120);
  const [creating, setCreating] = useState(false);

  const canAccess = session && (session.role === 'organizer' || session.role === 'admin');

  const loadRegistrations = useCallback(
    async (campId: string) => {
      if (!campId || !canAccess || !session) return;
      try {
        const res = await apiFetch<{ registrations: CampRegistrationRow[] }>(
          `/camps/${campId}/registrations`,
          {},
          session
        );
        setRegistrations(res.registrations);
      } catch {
        setRegistrations([]);
      }
    },
    [canAccess, session]
  );

  const loadData = useCallback(async () => {
    if (!canAccess || !session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [campsRes, banksRes, fcRes] = await Promise.all([
        apiFetch<{ camps: DonationCampItem[] }>('/camps'),
        apiFetch<{ blood_banks: NearbyBloodBank[] }>('/blood-banks/nearby'),
        apiFetch<DemandForecastResponse>('/analytics/demand/forecast?district=Pune&blood_group=O+&horizon=weekly'),
      ]);
      setCamps(campsRes.camps);
      setBanks(banksRes.blood_banks);
      setForecast(fcRes);
      const firstId = selectedCampId || campsRes.camps[0]?.id || '';
      if (firstId) {
        setSelectedCampId(firstId);
        await loadRegistrations(firstId);
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to Load Camp Organizer Portal',
        description: err instanceof Error ? err.message : 'Ensure FastAPI is running on :8000',
      });
    } finally {
      setLoading(false);
    }
  }, [canAccess, loadRegistrations, pushToast, selectedCampId, session]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateCamp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setCreating(true);
    const start = new Date(Date.now() + 3 * 86400_000);
    const end = new Date(start.getTime() + 6 * 3600_000);
    try {
      const res = await apiFetch<{ id: string; title: string }>(
        '/camps',
        {
          method: 'POST',
          body: JSON.stringify({
            title,
            description: 'Community blood donation drive coordinated via LifeLink AI.',
            partner_bank_id: partnerBankId || null,
            district,
            venue_address: venueAddress,
            latitude: 18.5245,
            longitude: 73.8512,
            start_time: start.toISOString(),
            end_time: end.toISOString(),
            capacity,
            slots: ['09:00-11:00', '11:00-13:00', '14:00-16:00'],
          }),
        },
        session
      );
      setTitle('');
      setVenueAddress('');
      setSelectedCampId(res.id);
      pushToast({ type: 'success', title: 'Donation Camp Published', description: res.title });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Camp Creation Failed',
        description: err instanceof Error ? err.message : 'Unable to publish camp',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCheckIn = async (code: string) => {
    if (!session || !selectedCampId || !code.trim()) return;
    try {
      const res = await apiFetch<{ status: string; certificate_url: string }>(
        `/camps/${selectedCampId}/check-in`,
        { method: 'POST', body: JSON.stringify({ qr_attendance_code: code.trim() }) },
        session
      );
      setQrInput('');
      pushToast({
        type: 'success',
        title: 'Donor Checked In (+100 Points)',
        description: `Certificate issued: ${res.certificate_url}`,
      });
      await Promise.all([loadRegistrations(selectedCampId), loadData()]);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Check-In Failed',
        description: err instanceof Error ? err.message : 'Invalid QR attendance code',
      });
    }
  };

  return (
    <DashboardShell
      title="Camp Organizer Portal"
      subtitle="Publish blood donation camps, scan donor QR attendance passes, and align drives with ML demand forecasts"
    >
      {!canAccess ? (
        <GlassCard className="mx-auto max-w-xl text-center">
          <UserCheck className="mx-auto h-10 w-10 text-cyan-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Camp Organizer Session Required</h2>
          <p className="mt-1 text-xs text-slate-400">
            Activate the Demo Organizer session to create camps, manage slot bookings, and run QR attendance check-ins.
          </p>
          <button
            type="button"
            onClick={() => loginAsDemo('organizer')}
            className="mt-4 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            Activate Demo Organizer (Vikram Patil)
          </button>
        </GlassCard>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonCard className="h-56" />
          <SkeletonCard className="h-56" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Create Camp + Map */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassCard className="lg:col-span-5">
              <div className="flex items-center gap-2 text-emerald-400">
                <PlusCircle className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">Publish Donation Camp</h2>
              </div>

              <form onSubmit={handleCreateCamp} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Camp Title (e.g. Tech Park Blood Drive)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  placeholder="Venue Address"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="District"
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    min={10}
                    max={1000}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    placeholder="Capacity"
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                  />
                </div>
                <select
                  value={partnerBankId}
                  onChange={(e) => setPartnerBankId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-cyan-200"
                >
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      Partner Bank: {b.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={creating}
                  className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {creating ? 'Publishing...' : 'Create & Publish Camp'}
                </button>
              </form>
            </GlassCard>

            <GlassCard className="space-y-4 lg:col-span-7">
              <h2 className="text-base font-bold text-white">Published Camps Map ({camps.length})</h2>
              <LeafletMap
                markers={camps.map((c) => ({
                  id: c.id,
                  title: c.title,
                  subtitle: `${c.booked_count}/${c.capacity} slots booked`,
                  lat: c.latitude,
                  lng: c.longitude,
                  kind: 'camp',
                }))}
              />
            </GlassCard>
          </div>

          {/* QR Check-In Desk & Registrations */}
          <GlassCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-cyan-300">
                <QrCode className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">QR Attendance Check-In Desk</h2>
              </div>
              <select
                value={selectedCampId}
                onChange={(e) => {
                  setSelectedCampId(e.target.value);
                  void loadRegistrations(e.target.value);
                }}
                className="rounded-xl border border-cyan-500/30 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
              >
                {camps.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.booked_count}/{c.capacity})
                  </option>
                ))}
              </select>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCheckIn(qrInput);
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Enter or scan QR code (e.g. LLAI-CAMP-...)"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                Verify &amp; Check In Donor
              </button>
            </form>

            {registrations.length === 0 ? (
              <p className="text-xs text-slate-400">
                No donor registrations for this camp yet. Book a slot from /camps to test live check-in.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Donor</th>
                      <th className="py-2 pr-3">Group</th>
                      <th className="py-2 pr-3">Slot</th>
                      <th className="py-2 pr-3">QR Code</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {registrations.map((r) => (
                      <tr key={r.id} className="border-b border-slate-800/60 text-slate-200">
                        <td className="py-2 pr-3 font-semibold">{r.donor_name}</td>
                        <td className="py-2 pr-3 font-bold text-red-400">{r.blood_group}</td>
                        <td className="py-2 pr-3">{r.time_slot}</td>
                        <td className="py-2 pr-3 font-mono text-[11px] text-cyan-300">
                          {r.qr_attendance_code}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                              r.attendance_status === 'donated'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {r.attendance_status}
                          </span>
                        </td>
                        <td className="py-2">
                          {r.attendance_status === 'donated' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Certified
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleCheckIn(r.qr_attendance_code)}
                              className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950"
                            >
                              Check In
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>

          {/* Active Camps Summary + AI Recommendation */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassCard className="space-y-3 lg:col-span-5">
              <h2 className="text-base font-bold text-white">Your Scheduled Drives</h2>
              {camps.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/75 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                      <CalendarHeart className="h-3.5 w-3.5" /> {c.district}
                    </span>
                    <span className="font-bold text-cyan-300">
                      {c.booked_count}/{c.capacity} booked
                    </span>
                  </div>
                  <p className="mt-1 font-bold text-white">{c.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                    <MapPin className="h-3 w-3" /> {c.venue_address}
                  </p>
                </div>
              ))}
            </GlassCard>

            <GlassCard className="space-y-4 lg:col-span-7">
              <div className="flex items-center gap-2 text-cyan-300">
                <TrendingUp className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">AI Camp Demand Recommendation</h2>
              </div>
              {forecast && <DemandForecastChart data={forecast} />}
            </GlassCard>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
