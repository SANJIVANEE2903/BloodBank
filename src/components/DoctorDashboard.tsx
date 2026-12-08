'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Radio,
  Search,
  Send,
  ShieldCheck,
  XCircle,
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
  type UrgencyLevel,
} from '@/types/raktsetu';

export function DoctorDashboard() {
  const {
    snapshot,
    nowMs,
    activeOrganization,
    activeProfile,
    createSosBroadcast,
    cancelSosRequest,
    pushToast,
  } = useRaktSetu();

  const hospitals = useMemo(
    () =>
      snapshot.organizations.filter(
        (o) => o.type === 'hospital' && o.verification_status === 'approved'
      ),
    [snapshot.organizations]
  );

  const currentHospital =
    (activeOrganization?.type === 'hospital' ? activeOrganization : null) ??
    hospitals[0] ??
    null;

  // SOS Form State
  const [sosBloodGroup, setSosBloodGroup] = useState<BloodGroup>('O-');
  const [sosComponent, setSosComponent] = useState<BloodComponent>('PRBC');
  const [sosUnits, setSosUnits] = useState<number>(2);
  const [sosUrgency, setSosUrgency] = useState<UrgencyLevel>('Critical');
  const [sosNote, setSosNote] = useState<string>('');
  const [customLat, setCustomLat] = useState<number | null>(null);
  const [customLng, setCustomLng] = useState<number | null>(null);
  const [customLocationLabel, setCustomLocationLabel] = useState<string | null>(null);
  const [sendingSos, setSendingSos] = useState(false);

  // Nearby Blood Bank Search Filters
  const [filterGroup, setFilterGroup] = useState<BloodGroup | 'ALL'>('ALL');
  const [filterComponent, setFilterComponent] = useState<BloodComponent>('PRBC');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyInStock, setOnlyInStock] = useState(false);

  const originLat = customLat ?? currentHospital?.latitude ?? 18.5256;
  const originLng = customLng ?? currentHospital?.longitude ?? 73.8732;
  const originAddress =
    customLocationLabel ??
    currentHospital?.address ??
    '212 Station Road, Near Sassoon Chowk, Pune';

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      pushToast({
        type: 'error',
        title: 'Geolocation Unsupported',
        description: 'Using hospital registered coordinates.',
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomLat(Number(pos.coords.latitude.toFixed(5)));
        setCustomLng(Number(pos.coords.longitude.toFixed(5)));
        setCustomLocationLabel(
          `Live GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        );
        pushToast({
          type: 'success',
          title: 'Hospital GPS Updated',
          description: 'Nearby blood banks re-sorted by live distance.',
        });
      },
      () => {
        pushToast({
          type: 'info',
          title: 'GPS Permission Declined',
          description: 'Continuing with hospital registered address coordinates.',
        });
      }
    );
  };

  const handleSendSos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentHospital) {
      pushToast({
        type: 'error',
        title: 'Hospital Required',
        description: 'Your hospital registration must be approved before broadcasting SOS.',
      });
      return;
    }
    setSendingSos(true);
    try {
      await createSosBroadcast({
        hospital_id: currentHospital.id,
        requested_by: activeProfile?.id ?? null,
        doctor_name: activeProfile?.full_name ?? 'On-Duty ER Physician',
        blood_group: sosBloodGroup,
        component: sosComponent,
        units_needed: sosUnits,
        urgency: sosUrgency,
        hospital_name: currentHospital.name,
        hospital_address: originAddress,
        hospital_latitude: originLat,
        hospital_longitude: originLng,
        patient_note: sosNote.trim() || undefined,
      });
      setSosNote('');
    } finally {
      setSendingSos(false);
    }
  };

  // Hospital's SOS Requests (Real-Time)
  const hospitalSosRequests = useMemo(() => {
    return snapshot.sosRequests
      .filter((r) => !currentHospital || r.hospital_id === currentHospital.id)
      .map((r) => {
        const acceptedBank = r.accepted_by_bank_id
          ? snapshot.organizations.find((o) => o.id === r.accepted_by_bank_id) ?? null
          : null;
        const distanceKm = acceptedBank
          ? calculateDistanceKm(
              r.hospital_latitude,
              r.hospital_longitude,
              acceptedBank.latitude,
              acceptedBank.longitude
            )
          : undefined;
        return { ...r, acceptedBank, distanceKm };
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [snapshot.sosRequests, snapshot.organizations, currentHospital]);

  // Approved Blood Banks Sorted by Distance
  const sortedBloodBanks = useMemo(() => {
    const banks = snapshot.organizations.filter(
      (o) => o.type === 'blood_bank' && o.verification_status === 'approved'
    );

    return banks
      .map((bank) => {
        const bankInv = snapshot.inventory.filter((i) => i.blood_bank_id === bank.id);
        const distanceKm = calculateDistanceKm(
          originLat,
          originLng,
          bank.latitude,
          bank.longitude
        );
        const matchingItems = bankInv.filter(
          (i) =>
            i.component === filterComponent &&
            (filterGroup === 'ALL' || i.blood_group === filterGroup)
        );
        const matchingUnits = matchingItems.reduce((sum, i) => sum + i.units_available, 0);
        return {
          bank,
          inventory: bankInv,
          matchingItems,
          matchingUnits,
          distanceKm,
        };
      })
      .filter(({ bank, matchingUnits }) => {
        if (onlyInStock && matchingUnits === 0) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          return (
            bank.name.toLowerCase().includes(q) ||
            bank.address.toLowerCase().includes(q) ||
            bank.city.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [
    snapshot.organizations,
    snapshot.inventory,
    originLat,
    originLng,
    filterComponent,
    filterGroup,
    onlyInStock,
    searchQuery,
  ]);

  if (activeOrganization && activeOrganization.verification_status !== 'approved') {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-xs">
        <ShieldCheck className="mx-auto h-10 w-10 text-amber-600" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">
          Hospital Verification {activeOrganization.verification_status}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {activeOrganization.name} (License: {activeOrganization.license_number}) must be approved by
          a Super Admin before broadcasting SOS alerts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Grid: 1-Click Emergency SOS Broadcast + Live Reservation Tracker */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 1-Click Emergency SOS Broadcast */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-red-600 text-white">
                  <Radio className="h-3.5 w-3.5" />
                </span>
                <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                  1-Click Emergency SOS Broadcast
                </h1>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Alerts all verified blood banks simultaneously. First responder locks units for 60 min.
              </p>
            </div>
          </div>

          <form onSubmit={handleSendSos} className="mt-4 space-y-4">
            {/* Blood Group Selector */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Blood Group Needed
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {BLOOD_GROUPS.map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setSosBloodGroup(bg)}
                    className={cn(
                      'rounded-lg border py-2 text-sm font-bold transition-colors',
                      sosBloodGroup === bg
                        ? 'border-red-600 bg-red-600 text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-white'
                    )}
                  >
                    {bg}
                  </button>
                ))}
              </div>
            </div>

            {/* Component & Units */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Blood Component
                </label>
                <select
                  value={sosComponent}
                  onChange={(e) => setSosComponent(e.target.value as BloodComponent)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  {BLOOD_COMPONENTS.map((comp) => (
                    <option key={comp} value={comp}>
                      {comp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Units Needed
                </label>
                <div className="flex items-center rounded-lg border border-slate-200 bg-white">
                  <button
                    type="button"
                    onClick={() => setSosUnits((u) => Math.max(1, u - 1))}
                    className="px-3.5 py-2 text-base font-bold text-slate-700 hover:bg-slate-50"
                    aria-label="Decrease units"
                  >
                    -
                  </button>
                  <span className="flex-1 text-center text-sm font-bold tabular-nums text-slate-900">
                    {sosUnits} {sosUnits === 1 ? 'Unit' : 'Units'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSosUnits((u) => Math.min(20, u + 1))}
                    className="px-3.5 py-2 text-base font-bold text-slate-700 hover:bg-slate-50"
                    aria-label="Increase units"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Patient Urgency */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Patient Urgency
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['Critical', 'Urgent', 'Planned'] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setSosUrgency(level)}
                    className={cn(
                      'rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors',
                      sosUrgency === level
                        ? level === 'Critical'
                          ? 'border-red-600 bg-red-600 text-white'
                          : level === 'Urgent'
                            ? 'border-amber-500 bg-amber-500 text-white'
                            : 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {/* Hospital Location */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-slate-600" />
                  Hospital Dispatch Location
                </span>
                <button
                  type="button"
                  onClick={handleUseMyGps}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Crosshair className="h-3 w-3" />
                  Use Live GPS
                </button>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-900">
                {currentHospital?.name ?? 'Select Hospital'}
              </p>
              <p className="text-xs text-slate-500">{originAddress}</p>
            </div>

            {/* Optional Note */}
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Clinical / Ward Note (Optional)
              </label>
              <input
                type="text"
                value={sosNote}
                onChange={(e) => setSosNote(e.target.value)}
                placeholder="e.g., OT-3 Trauma Bay, crossmatch sample ready"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={sendingSos}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-red-700 active:bg-red-800 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {sendingSos
                ? 'Broadcasting SOS...'
                : `Send SOS Broadcast (${sosUnits}x ${sosBloodGroup} ${sosComponent})`}
            </button>
          </form>
        </section>

        {/* Real-Time SOS Status & 60-Min Reservation Lock Tracker */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                Live SOS Broadcast Tracker
              </h2>
              <p className="text-xs text-slate-500">
                Updates instantly when a blood bank accepts and places a 60-minute unit hold.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Real-Time Active
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {hospitalSosRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                No SOS broadcasts sent from {currentHospital?.name ?? 'this hospital'} yet.
              </div>
            ) : (
              hospitalSosRequests.map((req) => (
                <div
                  key={req.id}
                  className={cn(
                    'rounded-xl border p-4 transition-all',
                    req.status === 'Accepted'
                      ? 'border-emerald-300 bg-emerald-50/40'
                      : req.status === 'Pending' && req.urgency === 'Critical'
                        ? 'border-red-200 bg-red-50/30'
                        : 'border-slate-200 bg-white'
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-sm font-extrabold text-white">
                        {req.blood_group}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {req.units_needed} {req.units_needed === 1 ? 'Unit' : 'Units'} •{' '}
                        {req.component}
                      </span>
                      <UrgencyBadge urgency={req.urgency} />
                      <SosStatusBadge status={req.status} />
                    </div>
                    <span className="text-xs text-slate-500">
                      {formatRelativeTime(req.created_at, nowMs)}
                    </span>
                  </div>

                  {req.patient_note && (
                    <p className="mt-2 text-xs font-medium text-slate-700">
                      Note: {req.patient_note}
                    </p>
                  )}

                  {/* Real-Time Accepted Reservation Lock Panel */}
                  {req.status === 'Accepted' && req.acceptedBank && (
                    <div className="mt-3 rounded-xl border border-emerald-200 bg-white p-3.5 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                            Units Reserved & Locked
                          </p>
                          <p className="text-sm font-bold text-slate-900">
                            {req.acceptedBank.name}
                            {req.distanceKm !== undefined && (
                              <span className="ml-2 text-xs font-semibold text-slate-500">
                                ({req.distanceKm} km away)
                              </span>
                            )}
                          </p>
                        </div>
                        <ReservationCountdown
                          expiresAt={req.reservation_expires_at}
                          nowMs={nowMs}
                        />
                      </div>

                      <p className="mt-1.5 text-xs text-slate-600">
                        {req.acceptedBank.address}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href={`tel:${req.acceptedBank.contact_phone.replace(/\s+/g, '')}`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 sm:flex-none"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          Call {req.acceptedBank.contact_phone}
                        </a>
                        <a
                          href={getGoogleMapsUrl(
                            req.acceptedBank.latitude,
                            req.acceptedBank.longitude,
                            req.acceptedBank.name
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 sm:flex-none"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          Google Maps Directions
                          <ExternalLink className="h-3 w-3 text-slate-400" />
                        </a>
                      </div>
                    </div>
                  )}

                  {req.status === 'Pending' && (
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <span className="text-xs font-medium text-slate-500">
                        Broadcasting to {sortedBloodBanks.length} verified blood banks...
                      </span>
                      <button
                        type="button"
                        onClick={() => void cancelSosRequest(req.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel SOS
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Nearby Blood Banks Sorted by Distance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Nearby Verified Blood Banks (Sorted by Distance)
            </h2>
            <p className="text-xs text-slate-500">
              Live component inventory and stock verification timestamps relative to{' '}
              <span className="font-semibold text-slate-700">
                {currentHospital?.name ?? 'Hospital'}
              </span>
              .
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 lg:w-auto">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search blood bank or area..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <select
              value={filterGroup}
              onChange={(e) => setFilterGroup(e.target.value as BloodGroup | 'ALL')}
              aria-label="Filter by blood group"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">All Blood Groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>

            <select
              value={filterComponent}
              onChange={(e) => setFilterComponent(e.target.value as BloodComponent)}
              aria-label="Filter by blood component"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800"
            >
              {BLOOD_COMPONENTS.map((comp) => (
                <option key={comp} value={comp}>
                  {comp}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyInStock}
              onChange={(e) => setOnlyInStock(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-slate-900"
            />
            Show only banks with available units for selected filter
          </label>
          <span className="text-xs font-semibold text-slate-500">
            {sortedBloodBanks.length} blood banks
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {sortedBloodBanks.map(({ bank, matchingItems, matchingUnits, distanceKm }) => (
            <article
              key={bank.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold tabular-nums text-white">
                        {distanceKm} km
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                        {bank.name}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{bank.address}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                      License: {bank.license_number} • {bank.operating_hours}
                    </p>
                  </div>

                  <StockFreshnessBadge
                    lastVerifiedAt={bank.last_verified_at}
                    nowMs={nowMs}
                  />
                </div>

                {/* Component Inventory Mini Grid */}
                <div className="mt-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      {filterComponent} Stock
                    </span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {matchingUnits} units total
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {matchingItems
                      .sort(
                        (a, b) =>
                          BLOOD_GROUPS.indexOf(a.blood_group) -
                          BLOOD_GROUPS.indexOf(b.blood_group)
                      )
                      .map((item) => {
                        const expDays = daysUntilExpiry(item.nearest_expiry_date);
                        const lowStock = item.units_available <= 2;
                        return (
                          <div
                            key={item.id}
                            className={cn(
                              'rounded-lg border px-2 py-1.5 text-center',
                              item.units_available === 0
                                ? 'border-red-200 bg-red-50/50'
                                : lowStock
                                  ? 'border-amber-200 bg-amber-50/60'
                                  : 'border-slate-200 bg-slate-50'
                            )}
                          >
                            <div className="text-[11px] font-bold text-slate-600">
                              {item.blood_group}
                            </div>
                            <div
                              className={cn(
                                'text-sm font-extrabold tabular-nums',
                                item.units_available === 0
                                  ? 'text-red-600'
                                  : 'text-slate-900'
                              )}
                            >
                              {item.units_available}
                            </div>
                            {item.units_reserved > 0 && (
                              <div className="text-[10px] font-semibold text-emerald-700">
                                {item.units_reserved} held
                              </div>
                            )}
                            {expDays !== null && expDays <= 3 && (
                              <div className="flex items-center justify-center gap-0.5 text-[10px] font-semibold text-amber-700">
                                <AlertTriangle className="h-2.5 w-2.5" />
                                {expDays}d exp
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <a
                  href={`tel:${bank.contact_phone.replace(/\s+/g, '')}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Phone className="h-3.5 w-3.5" />
                  {bank.contact_phone}
                </a>
                <a
                  href={getGoogleMapsUrl(bank.latitude, bank.longitude, bank.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Navigate
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
