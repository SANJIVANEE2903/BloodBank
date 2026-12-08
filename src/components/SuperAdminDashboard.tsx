'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FileBadge2,
  MapPin,
  Phone,
  PlusCircle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { VerificationBadge } from '@/components/StatusBadges';
import { useRaktSetu } from '@/context/RaktSetuContext';
import { cn, formatRelativeTime } from '@/lib/utils';
import type { VerificationStatus } from '@/types/raktsetu';

interface SuperAdminDashboardProps {
  onOpenRegisterModal: () => void;
}

export function SuperAdminDashboard({ onOpenRegisterModal }: SuperAdminDashboardProps) {
  const { snapshot, nowMs, reviewOrganization } = useRaktSetu();
  const [filterStatus, setFilterStatus] = useState<VerificationStatus | 'all'>('all');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const orgs = snapshot.organizations;
    return {
      pending: orgs.filter((o) => o.verification_status === 'pending').length,
      approvedBanks: orgs.filter(
        (o) => o.type === 'blood_bank' && o.verification_status === 'approved'
      ).length,
      approvedHospitals: orgs.filter(
        (o) => o.type === 'hospital' && o.verification_status === 'approved'
      ).length,
      rejected: orgs.filter((o) => o.verification_status === 'rejected').length,
    };
  }, [snapshot.organizations]);

  const filteredOrgs = useMemo(() => {
    const order = { pending: 0, approved: 1, rejected: 2 };
    return snapshot.organizations
      .filter((o) => filterStatus === 'all' || o.verification_status === filterStatus)
      .sort((a, b) => {
        const sDiff = order[a.verification_status] - order[b.verification_status];
        if (sDiff !== 0) return sDiff;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [snapshot.organizations, filterStatus]);

  const handleApprove = async (orgId: string) => {
    setBusyId(orgId);
    try {
      await reviewOrganization(orgId, 'approved');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (orgId: string) => {
    setBusyId(orgId);
    try {
      await reviewOrganization(
        orgId,
        'rejected',
        rejectionReason.trim() || 'License number could not be verified with SBTC registry.'
      );
      setRejectingId(null);
      setRejectionReason('');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & KPI Cards */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-slate-900" />
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                Super Admin — License & Facility Governance
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Verify submitted official Blood Bank & Hospital license numbers before granting access to the live SOS network.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenRegisterModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            <PlusCircle className="h-4 w-4" />
            Add Test Registration
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
            <p className="text-xs font-medium text-amber-800">Pending Review</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-amber-900">
              {counts.pending}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
            <p className="text-xs font-medium text-emerald-800">Approved Blood Banks</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-emerald-900">
              {counts.approvedBanks}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Approved Hospitals</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
              {counts.approvedHospitals}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Rejected</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
              {counts.rejected}
            </p>
          </div>
        </div>
      </section>

      {/* Filter Tabs & Registration List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            Hospital & Blood Bank Registrations
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilterStatus(status)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors',
                  filterStatus === status
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                )}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {filteredOrgs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              No facilities match this filter.
            </div>
          ) : (
            filteredOrgs.map((org) => {
              const isBusy = busyId === org.id;
              const isRejecting = rejectingId === org.id;

              return (
                <div
                  key={org.id}
                  className={cn(
                    'rounded-xl border p-4',
                    org.verification_status === 'pending'
                      ? 'border-amber-200 bg-amber-50/30'
                      : 'border-slate-200 bg-white'
                  )}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                          <Building2 className="h-3 w-3" />
                          {org.type === 'blood_bank' ? 'Blood Bank' : 'Hospital'}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                          {org.name}
                        </h3>
                        <VerificationBadge status={org.verification_status} />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900">
                          <FileBadge2 className="h-3.5 w-3.5 text-slate-500" />
                          License: {org.license_number}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {org.contact_phone}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {org.address}
                        </span>
                      </div>

                      {org.rejection_reason && (
                        <p className="text-xs font-medium text-red-700">
                          Rejection reason: {org.rejection_reason}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-400">
                        Submitted {formatRelativeTime(org.created_at, nowMs)}
                        {org.reviewed_at &&
                          ` • Reviewed ${formatRelativeTime(org.reviewed_at, nowMs)}`}
                      </p>
                    </div>

                    {/* Approve / Reject Actions */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {org.verification_status !== 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleApprove(org.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve License
                        </button>
                      )}
                      {org.verification_status !== 'rejected' && !isRejecting && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingId(org.id);
                            setRejectionReason('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Rejection Reason Prompt */}
                  {isRejecting && (
                    <div className="mt-3 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50/50 p-3 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Enter license rejection reason (optional)..."
                        className="flex-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-red-500 focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmReject(org.id)}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                        >
                          Confirm Rejection
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingId(null)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
