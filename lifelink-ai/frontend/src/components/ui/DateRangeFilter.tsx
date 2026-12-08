'use client';

import React from 'react';
import { Calendar } from 'lucide-react';

export type DatePreset = '7d' | '30d' | '90d' | 'all';

export function DateRangeFilter({
  value,
  onChange,
}: {
  value: DatePreset;
  onChange: (next: DatePreset) => void;
}) {
  const options: { id: DatePreset; label: string }[] = [
    { id: '7d', label: '7 Days' },
    { id: '30d', label: '30 Days' },
    { id: '90d', label: '90 Days' },
    { id: 'all', label: 'All Time' },
  ];

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-[#16C7E8]/20 bg-[#0B1220]/70 p-1">
      <Calendar className="ml-1.5 h-3.5 w-3.5 text-[#16C7E8]" />
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`focus-ring rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            value === opt.id
              ? 'bg-[#16C7E8]/20 text-[#16C7E8]'
              : 'text-[#91A4BB] hover:text-[#F5F8FC]'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function filterByDatePreset<T>(
  items: T[],
  preset: DatePreset,
  getDate: (item: T) => string | undefined | null
): T[] {
  if (preset === 'all') return items;
  const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return items.filter((item) => {
    const raw = getDate(item);
    if (!raw) return true;
    const ts = new Date(raw).getTime();
    return Number.isNaN(ts) || ts >= cutoff;
  });
}
