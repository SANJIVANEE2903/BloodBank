'use client';

import React, { useState } from 'react';
import { BloodBankDashboard } from '@/components/BloodBankDashboard';
import { DoctorDashboard } from '@/components/DoctorDashboard';
import { Navbar } from '@/components/Navbar';
import { RegisterOrganizationModal } from '@/components/RegisterOrganizationModal';
import { SuperAdminDashboard } from '@/components/SuperAdminDashboard';
import { ToastContainer } from '@/components/ToastContainer';
import { useRaktSetu } from '@/context/RaktSetuContext';

export default function HomePage() {
  const { activeRole, loading, isLiveSupabase } = useRaktSetu();
  const [registerOpen, setRegisterOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar onOpenRegisterModal={() => setRegisterOpen(true)} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 sm:px-6 sm:py-6">
        {!isLiveSupabase && (
          <div className="mb-4 flex flex-col gap-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <span>
              <strong className="font-semibold text-slate-900">
                Interactive Sandbox Mode:
              </strong>{' '}
              Pre-seeded with 5 blood banks, 8x4 component stock, and 2 hospitals. Open a second browser tab as{' '}
              <span className="font-semibold text-slate-800">Blood Bank</span> to test real-time SOS &amp; 60-minute unit reservation locks.
            </span>
            <span className="shrink-0 font-mono text-[11px] text-slate-500">
              Add .env.local for Supabase Auth + Postgres
            </span>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        ) : activeRole === 'doctor' ? (
          <DoctorDashboard />
        ) : activeRole === 'blood_bank' ? (
          <BloodBankDashboard />
        ) : (
          <SuperAdminDashboard onOpenRegisterModal={() => setRegisterOpen(true)} />
        )}
      </main>

      <RegisterOrganizationModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
      />
      <ToastContainer />
    </div>
  );
}
