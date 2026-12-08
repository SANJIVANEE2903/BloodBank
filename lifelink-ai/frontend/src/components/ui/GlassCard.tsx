'use client';

import React from 'react';

export function GlassCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`glass-panel rounded-2xl p-5 ${className}`}>
      {children}
    </div>
  );
}

export function SkeletonCard({ className = 'h-32' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-2xl border border-cyan-500/15 bg-slate-900/60 ${className}`}
    />
  );
}
