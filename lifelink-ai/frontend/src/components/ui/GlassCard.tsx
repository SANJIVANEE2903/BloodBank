'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function GlassCard({
  children,
  className = '',
  animate = false,
}: {
  children: React.ReactNode;
  className?: string;
  animate?: boolean;
}) {
  if (!animate) {
    return <div className={`glass-panel rounded-2xl p-5 ${className}`}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`glass-panel rounded-2xl p-5 ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'cyan',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'cyan' | 'red' | 'emerald' | 'amber';
}) {
  const toneClasses: Record<string, string> = {
    cyan: 'text-[#16C7E8] bg-[#16C7E8]/10 border-[#16C7E8]/25',
    red: 'text-[#F04452] bg-[#F04452]/10 border-[#F04452]/25',
    emerald: 'text-[#20C997] bg-[#20C997]/10 border-[#20C997]/25',
    amber: 'text-amber-300 bg-amber-500/10 border-amber-500/25',
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="glass-panel rounded-2xl p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#91A4BB]">{label}</p>
          <p className="tabular-nums mt-1.5 text-2xl font-bold text-[#F5F8FC]">{value}</p>
          {hint && <p className="mt-1 truncate text-xs text-[#91A4BB]">{hint}</p>}
        </div>
        {icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${toneClasses[tone]}`}>
            {icon}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function SkeletonCard({ className = 'h-32' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-2xl border border-[#16C7E8]/15 bg-[#101B2D]/80 ${className}`}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#16C7E8]/20 bg-[#0B1220]/50 px-4 py-8 text-center">
      <Inbox className="h-8 w-8 text-[#91A4BB]" />
      <p className="mt-2.5 text-sm font-semibold text-[#F5F8FC]">{title}</p>
      {description && <p className="mt-1 max-w-md text-xs text-[#91A4BB]">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-[#F04452]/30 bg-[#F04452]/10 px-4 py-6 text-center"
    >
      <AlertTriangle className="h-7 w-7 text-[#F04452]" />
      <p className="mt-2 text-sm font-semibold text-[#F5F8FC]">Unable to load data</p>
      <p className="mt-1 max-w-md text-xs text-[#91A4BB]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#F04452]/40 bg-[#F04452]/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#F04452]/30"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      )}
    </div>
  );
}
