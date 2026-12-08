'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  cn,
  formatCountdown,
  formatRelativeTime,
  isStockStale,
} from '@/lib/utils';
import type { SosStatus, UrgencyLevel, VerificationStatus } from '@/types/raktsetu';

export function UrgencyBadge({ urgency }: { urgency: UrgencyLevel }) {
  if (urgency === 'Critical') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-white shadow-xs">
        <AlertTriangle className="h-3.5 w-3.5" />
        CRITICAL
      </span>
    );
  }
  if (urgency === 'Urgent') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        <Clock className="h-3.5 w-3.5" />
        URGENT
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
      PLANNED
    </span>
  );
}

export function SosStatusBadge({ status }: { status: SosStatus }) {
  const styles: Record<SosStatus, string> = {
    Pending: 'border-red-200 bg-red-50 text-red-700',
    Accepted: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Fulfilled: 'border-slate-200 bg-slate-100 text-slate-700',
    Expired: 'border-amber-200 bg-amber-50 text-amber-800',
    Cancelled: 'border-slate-200 bg-slate-100 text-slate-500',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        styles[status]
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          status === 'Pending' && 'animate-pulse bg-red-600',
          status === 'Accepted' && 'bg-emerald-600',
          status === 'Fulfilled' && 'bg-slate-500',
          status === 'Expired' && 'bg-amber-600',
          status === 'Cancelled' && 'bg-slate-400'
        )}
      />
      {status}
    </span>
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
        <ShieldCheck className="h-3.5 w-3.5" />
        Verified License
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
        <XCircle className="h-3.5 w-3.5" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
      <ShieldAlert className="h-3.5 w-3.5" />
      Pending Review
    </span>
  );
}

export function StockFreshnessBadge({
  lastVerifiedAt,
  nowMs,
}: {
  lastVerifiedAt: string | null;
  nowMs: number;
}) {
  const stale = isStockStale(lastVerifiedAt, nowMs);
  const label = formatRelativeTime(lastVerifiedAt, nowMs);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium tabular-nums',
        stale
          ? 'border-amber-200 bg-amber-50 text-amber-800'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      )}
      title={
        lastVerifiedAt
          ? `Last verified at ${new Date(lastVerifiedAt).toLocaleString()}`
          : 'Stock has not been verified yet'
      }
    >
      {stale ? (
        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
      ) : (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
      )}
      <span>Verified {label}</span>
    </span>
  );
}

export function ReservationCountdown({
  expiresAt,
  nowMs,
}: {
  expiresAt: string | null;
  nowMs: number;
}) {
  const { label, isExpired, isUrgent } = formatCountdown(expiresAt, nowMs);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold tabular-nums',
        isExpired
          ? 'border-slate-300 bg-slate-100 text-slate-600'
          : isUrgent
            ? 'border-red-300 bg-red-50 text-red-700'
            : 'border-emerald-300 bg-emerald-50 text-emerald-800'
      )}
    >
      <Clock className="h-3.5 w-3.5" />
      {isExpired ? 'Hold Expired' : `60-Min Lock: ${label}`}
    </span>
  );
}
