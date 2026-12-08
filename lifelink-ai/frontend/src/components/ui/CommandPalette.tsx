'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Award,
  Building2,
  Calendar,
  Command,
  Droplets,
  HeartHandshake,
  MapPin,
  Search,
  ShieldAlert,
  Siren,
  Truck,
  Users,
} from 'lucide-react';

interface PaletteItem {
  id: string;
  label: string;
  category: string;
  href: string;
  icon: React.ReactNode;
}

const ITEMS: PaletteItem[] = [
  { id: 'cmd', label: 'LifeLink Command Center', category: 'Operations', href: '/command-center', icon: <Activity className="h-4 w-4 text-[#16C7E8]" /> },
  { id: 'sos', label: 'Emergency Blood SOS', category: 'Emergency', href: '/emergency/sos', icon: <Siren className="h-4 w-4 text-[#F04452]" /> },
  { id: 'family', label: 'Family Emergency Control Room', category: 'Operations', href: '/family-control-room', icon: <Users className="h-4 w-4 text-[#16C7E8]" /> },
  { id: 'regional', label: 'Regional Coverage Intelligence', category: 'Analytics', href: '/regional-intelligence', icon: <MapPin className="h-4 w-4 text-[#20C997]" /> },
  { id: 'impact', label: 'Life Impact & Certificates', category: 'Recognition', href: '/impact', icon: <Award className="h-4 w-4 text-amber-300" /> },
  { id: 'camps', label: 'Donation Camps', category: 'Community', href: '/camps', icon: <Calendar className="h-4 w-4 text-[#20C997]" /> },
  { id: 'donor', label: 'Donor Portal', category: 'Dashboards', href: '/dashboard/donor', icon: <HeartHandshake className="h-4 w-4 text-[#16C7E8]" /> },
  { id: 'patient', label: 'Patient Portal', category: 'Dashboards', href: '/dashboard/patient', icon: <Droplets className="h-4 w-4 text-[#F04452]" /> },
  { id: 'hospital', label: 'Hospital Portal', category: 'Dashboards', href: '/dashboard/hospital', icon: <Building2 className="h-4 w-4 text-[#16C7E8]" /> },
  { id: 'bank', label: 'Blood Bank Portal', category: 'Dashboards', href: '/dashboard/blood-bank', icon: <Droplets className="h-4 w-4 text-[#16C7E8]" /> },
  { id: 'organizer', label: 'Camp Organizer Portal', category: 'Dashboards', href: '/dashboard/organizer', icon: <Calendar className="h-4 w-4 text-[#20C997]" /> },
  { id: 'volunteer', label: 'Volunteer Network Portal', category: 'Dashboards', href: '/dashboard/volunteer', icon: <Users className="h-4 w-4 text-[#20C997]" /> },
  { id: 'transport', label: 'Transport Partner Portal', category: 'Dashboards', href: '/dashboard/transport', icon: <Truck className="h-4 w-4 text-[#16C7E8]" /> },
  { id: 'admin', label: 'Admin & Verification Command', category: 'Dashboards', href: '/dashboard/admin', icon: <ShieldAlert className="h-4 w-4 text-amber-300" /> },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ITEMS;
    return ITEMS.filter(
      (i) => i.label.toLowerCase().includes(q) || i.category.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        router.push(filtered[activeIdx].href);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIdx, router, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20"
          role="dialog"
          aria-modal="true"
          aria-label="Global Command Palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            className="glass-panel relative z-10 w-full max-w-xl overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-2 border-b border-[#16C7E8]/15 px-4 py-3">
              <Search className="h-4 w-4 text-[#16C7E8]" />
              <input
                autoFocus
                type="text"
                aria-label="Search commands and pages"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to dashboard, Command Center, SOS, Transport, Family Room..."
                className="w-full bg-transparent text-sm text-[#F5F8FC] outline-none placeholder:text-[#91A4BB]"
              />
              <kbd className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-[#91A4BB]">ESC</kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#91A4BB]">No matching destinations.</p>
              ) : (
                filtered.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      router.push(item.href);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition ${
                      idx === activeIdx
                        ? 'bg-[#16C7E8]/15 text-[#F5F8FC]'
                        : 'text-[#91A4BB] hover:bg-slate-800/60 hover:text-[#F5F8FC]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      {item.icon}
                      {item.label}
                    </span>
                    <span className="rounded-md border border-slate-700/80 px-2 py-0.5 text-[10px] text-[#91A4BB]">
                      {item.category}
                    </span>
                  </button>
                ))
              )}
            </div>
            <div className="flex items-center justify-between border-t border-[#16C7E8]/15 bg-[#0B1220]/70 px-4 py-2 text-[10px] text-[#91A4BB]">
              <span className="flex items-center gap-1">
                <Command className="h-3 w-3" /> Ctrl+K to toggle
              </span>
              <span>↑↓ navigate · Enter open</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
