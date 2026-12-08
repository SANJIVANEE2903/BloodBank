'use client';

import React, { useEffect, useState } from 'react';
import { CalendarHeart, MapPin, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LeafletMap } from '@/components/maps/LeafletMap';
import { GlassCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';
import type { DonationCampItem } from '@/types';

export default function CampsPage() {
  const { session, loginAsDemo, pushToast } = useLifeLink();
  const [camps, setCamps] = useState<DonationCampItem[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Record<string, string>>({});
  const [bookedQr, setBookedQr] = useState<{ code: string; title: string } | null>(null);

  useEffect(() => {
    apiFetch<{ camps: DonationCampItem[] }>('/camps')
      .then((d) => setCamps(d.camps))
      .catch(() => setCamps([]));
  }, []);

  const handleBook = async (camp: DonationCampItem) => {
    const active = session ?? {
      profile_id: 'demo-donor-1',
      email: 'donor@lifelink.demo',
      full_name: 'Aarav Deshmukh',
      role: 'donor' as const,
    };
    if (!session) loginAsDemo('donor');
    const slot = selectedSlot[camp.id] || camp.slots[0] || '09:00-11:00';
    try {
      const res = await apiFetch<{ qr_attendance_code: string }>(
        `/camps/${camp.id}/register`,
        { method: 'POST', body: JSON.stringify({ time_slot: slot }) },
        active
      );
      setBookedQr({ code: res.qr_attendance_code, title: camp.title });
      pushToast({ type: 'success', title: 'Camp Slot Booked', description: `Slot ${slot} confirmed.` });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Booking Failed',
        description: err instanceof Error ? err.message : 'Unable to book slot',
      });
    }
  };

  return (
    <DashboardShell
      title="Blood Donation Camps"
      subtitle="Explore nearby camps on OpenStreetMap and reserve an appointment slot with QR pass"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-6">
          <h2 className="mb-3 text-base font-bold text-white">Camp Locations Map</h2>
          <LeafletMap
            markers={camps.map((c) => ({
              id: c.id,
              title: c.title,
              subtitle: `${c.district} • ${c.booked_count}/${c.capacity} booked`,
              lat: c.latitude,
              lng: c.longitude,
              kind: 'camp',
            }))}
          />
          {bookedQr && (
            <div className="mt-4 flex items-center gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <div className="rounded-lg bg-white p-2">
                <QRCodeSVG value={bookedQr.code} size={76} />
              </div>
              <div>
                <p className="text-xs font-bold text-emerald-300">QR Attendance Pass Ready</p>
                <p className="text-sm font-bold text-white">{bookedQr.title}</p>
                <p className="font-mono text-xs text-slate-300">{bookedQr.code}</p>
              </div>
            </div>
          )}
        </GlassCard>

        <div className="space-y-4 lg:col-span-6">
          {camps.map((camp) => (
            <GlassCard key={camp.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CalendarHeart className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase">{camp.district}</span>
                  </div>
                  <h3 className="mt-1 text-base font-bold text-white">{camp.title}</h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                    <MapPin className="h-3.5 w-3.5" /> {camp.venue_address}
                  </p>
                </div>
                <span className="rounded-full bg-cyan-500/15 px-2.5 py-1 text-xs font-bold text-cyan-300">
                  {camp.booked_count}/{camp.capacity} Slots
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <select
                  value={selectedSlot[camp.id] || camp.slots[0]}
                  onChange={(e) => setSelectedSlot((prev) => ({ ...prev, [camp.id]: e.target.value }))}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
                >
                  {camp.slots.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleBook(camp)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Book Slot &amp; Get QR Pass
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
