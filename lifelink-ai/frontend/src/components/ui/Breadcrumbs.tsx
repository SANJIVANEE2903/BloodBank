'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Home } from 'lucide-react';

const LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  donor: 'Donor',
  patient: 'Patient',
  hospital: 'Hospital',
  'blood-bank': 'Blood Bank',
  organizer: 'Camp Organizer',
  admin: 'Admin',
  volunteer: 'Volunteer',
  transport: 'Transport Partner',
  'command-center': 'Command Center',
  'family-control-room': 'Family Control Room',
  'regional-intelligence': 'Regional Intelligence',
  impact: 'Life Impact',
  emergency: 'Emergency',
  sos: 'SOS Console',
  camps: 'Donation Camps',
  auth: 'Account',
  login: 'Sign In',
  register: 'Register',
};

export function Breadcrumbs() {
  const pathname = usePathname() || '/';
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[#91A4BB]">
      <Link href="/" className="inline-flex items-center gap-1 hover:text-[#16C7E8]">
        <Home className="h-3.5 w-3.5" />
        <span>Home</span>
      </Link>
      {segments.map((seg, idx) => {
        const href = '/' + segments.slice(0, idx + 1).join('/');
        const isLast = idx === segments.length - 1;
        const label = LABELS[seg] || seg.replace(/-/g, ' ');
        return (
          <React.Fragment key={href}>
            <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
            {isLast ? (
              <span className="font-semibold capitalize text-[#F5F8FC]">{label}</span>
            ) : (
              <Link href={href} className="capitalize hover:text-[#16C7E8]">
                {label}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
