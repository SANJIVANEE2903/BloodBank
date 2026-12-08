'use client';

import React from 'react';
import Link from 'next/link';
import {
  Building2,
  Droplets,
  LogIn,
  LogOut,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useRaktSetu } from '@/context/RaktSetuContext';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types/raktsetu';

interface NavbarProps {
  onOpenRegisterModal: () => void;
}

const ROLE_TABS: { role: UserRole; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  {
    role: 'doctor',
    label: 'Doctor / Hospital',
    shortLabel: 'Doctor',
    icon: <Stethoscope className="h-4 w-4" />,
  },
  {
    role: 'blood_bank',
    label: 'Blood Bank',
    shortLabel: 'Blood Bank',
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    role: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Admin',
    icon: <ShieldCheck className="h-4 w-4" />,
  },
];

export function Navbar({ onOpenRegisterModal }: NavbarProps) {
  const {
    isLiveSupabase,
    activeRole,
    activeProfile,
    activeOrganization,
    snapshot,
    setDemoRole,
    setDemoOrganizationId,
    signOut,
    resetDemoData,
  } = useRaktSetu();

  const approvedBanks = snapshot.organizations.filter(
    (o) => o.type === 'blood_bank' && o.verification_status === 'approved'
  );
  const approvedHospitals = snapshot.organizations.filter(
    (o) => o.type === 'hospital' && o.verification_status === 'approved'
  );
  const pendingCount = snapshot.organizations.filter(
    (o) => o.verification_status === 'pending'
  ).length;
  const pendingSosCount = snapshot.sosRequests.filter((r) => r.status === 'Pending').length;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl px-3 sm:px-6">
        {/* Top Row */}
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 py-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
              <Droplets className="h-5 w-5 text-red-500" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  RaktSetu
                </span>
                <span
                  className={cn(
                    'rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                    isLiveSupabase
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-700'
                  )}
                >
                  {isLiveSupabase ? 'Supabase Live' : 'Sandbox Mode'}
                </span>
              </div>
              <p className="hidden text-xs text-slate-500 sm:block">
                Real-Time Emergency Blood Bank & Hospital Network
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenRegisterModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Register Facility</span>
              <span className="sm:hidden">Register</span>
            </button>

            {!isLiveSupabase ? (
              <button
                type="button"
                onClick={resetDemoData}
                title="Reset sample seed data"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset Seed</span>
              </button>
            ) : activeProfile ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            ) : (
              <Link
                href="/auth"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            )}
          </div>
        </div>

        {/* Role & Facility Switcher Bar */}
        <div className="flex flex-col gap-2 border-t border-slate-100 py-2 sm:flex-row sm:items-center sm:justify-between">
          {!isLiveSupabase ? (
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 sm:inline-flex">
              {ROLE_TABS.map((tab) => {
                const isActive = activeRole === tab.role;
                const badgeCount =
                  tab.role === 'blood_bank'
                    ? pendingSosCount
                    : tab.role === 'super_admin'
                      ? pendingCount
                      : 0;
                return (
                  <button
                    key={tab.role}
                    type="button"
                    onClick={() => setDemoRole(tab.role)}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm',
                      isActive
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                    )}
                  >
                    {tab.icon}
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                    {badgeCount > 0 && (
                      <span
                        className={cn(
                          'ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums',
                          tab.role === 'blood_bank'
                            ? 'bg-red-600 text-white'
                            : isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-amber-100 text-amber-800'
                        )}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">
                {activeProfile?.full_name ?? 'Guest Viewer'}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium capitalize">
                {activeRole.replace('_', ' ')}
              </span>
            </div>
          )}

          {/* Active Facility Context */}
          {!isLiveSupabase && activeRole === 'doctor' && approvedHospitals.length > 0 && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="active-hospital-select"
                className="shrink-0 text-xs font-medium text-slate-500"
              >
                Acting Hospital:
              </label>
              <select
                id="active-hospital-select"
                value={activeOrganization?.id ?? approvedHospitals[0].id}
                onChange={(e) => setDemoOrganizationId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 sm:w-auto"
              >
                {approvedHospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isLiveSupabase && activeRole === 'blood_bank' && approvedBanks.length > 0 && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="active-bank-select"
                className="shrink-0 text-xs font-medium text-slate-500"
              >
                Acting Blood Bank:
              </label>
              <select
                id="active-bank-select"
                value={activeOrganization?.id ?? approvedBanks[0].id}
                onChange={(e) => setDemoOrganizationId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 sm:w-auto"
              >
                {approvedBanks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
