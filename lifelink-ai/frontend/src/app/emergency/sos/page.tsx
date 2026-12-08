'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Navigation, Phone, Radio, Send } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LeafletMap } from '@/components/maps/LeafletMap';
import { GlassCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';
import type { BloodGroup, ComponentCode, NearbyBloodBank, UrgencyLevel } from '@/types';

function SosContent() {
  const searchParams = useSearchParams();
  const { session, loginAsDemo, pushToast } = useLifeLink();

  const [patientName, setPatientName] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(
    (searchParams.get('bg') as BloodGroup) || 'O-'
  );
  const [componentCode, setComponentCode] = useState<ComponentCode>(
    (searchParams.get('comp') as ComponentCode) || 'PRBC'
  );
  const [unitsNeeded, setUnitsNeeded] = useState<number>(
    Number(searchParams.get('units')) || 2
  );
  const [urgency, setUrgency] = useState<UrgencyLevel>('Critical');
  const [hospitalName, setHospitalName] = useState(
    searchParams.get('hospital') || 'City General Trauma Hospital'
  );
  const [district, setDistrict] = useState('Pune');
  const [notes, setNotes] = useState('');
  const [banks, setBanks] = useState<NearbyBloodBank[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ blood_banks: NearbyBloodBank[] }>(
      `/blood-banks/nearby?blood_group=${encodeURIComponent(bloodGroup)}&component_code=${componentCode}`
    )
      .then((d) => setBanks(d.blood_banks))
      .catch(() => setBanks([]));
  }, [bloodGroup, componentCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeSession = session ?? {
      profile_id: 'demo-patient-1',
      email: 'patient@lifelink.demo',
      full_name: 'Rohan Kulkarni',
      role: 'patient' as const,
    };
    if (!session) loginAsDemo('patient');

    setSubmitting(true);
    try {
      const res = await apiFetch<{ id: string; status: string }>(
        '/requests',
        {
          method: 'POST',
          body: JSON.stringify({
            patient_name: patientName || 'Emergency Trauma Patient',
            blood_group: bloodGroup,
            component_code: componentCode,
            units_needed: unitsNeeded,
            urgency,
            hospital_name: hospitalName,
            district,
            latitude: 18.5256,
            longitude: 73.8732,
            is_sos: true,
            notes,
          }),
        },
        activeSession
      );
      pushToast({
        type: 'success',
        title: 'Emergency SOS Broadcast Created',
        description: `Request ${res.id.slice(0, 8)} is ${res.status}. Open Patient or Hospital portal to run Smart Matching.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'SOS Submission Error',
        description: err instanceof Error ? err.message : 'Ensure FastAPI is running on :8000',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell
      title="Emergency SOS Dispatch"
      subtitle="Submit urgent blood requests and view nearby verified blood banks on OpenStreetMap"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-5">
          <div className="flex items-center gap-2 text-red-400">
            <Radio className="h-5 w-5" />
            <h2 className="text-base font-bold text-white">1-Click Emergency SOS Form</h2>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <input
              type="text"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Patient Name / Case ID"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />

            <div className="grid grid-cols-4 gap-1.5">
              {(['O-', 'O+', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] as BloodGroup[]).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBloodGroup(bg)}
                  className={`rounded-lg py-2 text-xs font-bold ${
                    bloodGroup === bg
                      ? 'bg-red-600 text-white'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={componentCode}
                onChange={(e) => setComponentCode(e.target.value as ComponentCode)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
              >
                <option value="PRBC">PRBC (Packed RBC)</option>
                <option value="PLATELETS">Platelets</option>
                <option value="FFP">FFP (Plasma)</option>
                <option value="WHOLE_BLOOD">Whole Blood</option>
              </select>

              <input
                type="number"
                min={1}
                max={20}
                value={unitsNeeded}
                onChange={(e) => setUnitsNeeded(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-red-300"
              >
                <option value="Critical">Critical (Immediate)</option>
                <option value="High">High (Within 4h)</option>
                <option value="Moderate">Moderate</option>
                <option value="Planned">Planned</option>
              </select>

              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="District"
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>

            <input
              type="text"
              required
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              placeholder="Hospital Name"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ward / OT notes (optional)"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 hover:bg-red-500 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Broadcasting...' : 'Broadcast Emergency SOS'}
            </button>
          </form>
        </GlassCard>

        <GlassCard className="space-y-4 lg:col-span-7">
          <h2 className="text-base font-bold text-white">
            Nearby Verified Blood Banks (OpenStreetMap)
          </h2>
          <LeafletMap
            markers={[
              { id: 'hosp-origin', title: hospitalName, subtitle: 'Requesting Hospital', lat: 18.5256, lng: 73.8732, kind: 'hospital' },
              ...banks.map((b) => ({
                id: b.id,
                title: b.name,
                subtitle: `${b.distance_km} km • ${b.total_available_units} matching units`,
                lat: b.latitude,
                lng: b.longitude,
                kind: 'blood_bank' as const,
              })),
            ]}
          />

          <div className="space-y-2.5">
            {banks.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-white">
                    {b.name} <span className="text-cyan-400">({b.distance_km} km)</span>
                  </p>
                  <p className="text-slate-400">{b.address}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-cyan-500/15 px-2 py-1 font-bold text-cyan-300">
                    {b.total_available_units}u {bloodGroup}
                  </span>
                  <a
                    href={`tel:${b.phone}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-slate-200 hover:border-cyan-400"
                  >
                    <Phone className="h-3.5 w-3.5" /> Call
                  </a>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${b.latitude},${b.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 font-bold text-slate-950"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Route
                  </a>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </DashboardShell>
  );
}

export default function EmergencySosPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-400">Loading SOS Console...</div>}>
      <SosContent />
    </Suspense>
  );
}
