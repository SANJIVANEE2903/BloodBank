'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Bell,
  Building2,
  CalendarHeart,
  Droplets,
  HeartHandshake,
  Home,
  LogOut,
  Menu,
  Radio,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import { useLifeLink } from '@/context/LifeLinkContext';
import type { UserRole } from '@/types';

const NAV_ITEMS: { href: string; label: string; icon: React.ReactNode; role?: UserRole }[] = [
  { href: '/', label: 'Landing Home', icon: <Home className="h-4 w-4" /> },
  { href: '/emergency/sos', label: 'Emergency SOS', icon: <Radio className="h-4 w-4 text-red-400" /> },
  { href: '/camps', label: 'Donation Camps', icon: <CalendarHeart className="h-4 w-4" /> },
  { href: '/dashboard/donor', label: 'Donor Portal', icon: <HeartHandshake className="h-4 w-4" />, role: 'donor' },
  { href: '/dashboard/patient', label: 'Patient Portal', icon: <Activity className="h-4 w-4" />, role: 'patient' },
  { href: '/dashboard/hospital', label: 'Hospital Portal', icon: <Stethoscope className="h-4 w-4" />, role: 'hospital' },
  { href: '/dashboard/blood-bank', label: 'Blood Bank Portal', icon: <Building2 className="h-4 w-4" />, role: 'blood_bank' },
  { href: '/dashboard/organizer', label: 'Camp Organizer', icon: <UserCheck className="h-4 w-4" />, role: 'organizer' },
  { href: '/dashboard/admin', label: 'Admin Command', icon: <ShieldCheck className="h-4 w-4" />, role: 'admin' },
];

export function DashboardShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { session, apiOnline, unreadCount, notifications, markAllRead, loginAsDemo, logout } = useLifeLink();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-cyan-500/15 bg-slate-950/95 p-4 backdrop-blur-xl transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-white">LifeLink AI</span>
              <p className="text-[10px] font-medium text-cyan-400">Intelligent Blood Grid</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border border-cyan-500/30 bg-cyan-500/15 text-cyan-300'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Dev Role Quick-Login
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {(['donor', 'patient', 'hospital', 'blood_bank', 'organizer', 'admin'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => loginAsDemo(r)}
                className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold capitalize transition ${
                  session?.role === r
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {r.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-cyan-500/15 bg-slate-950/80 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-800 p-2 text-slate-300 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-white sm:text-lg">{title}</h1>
              {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
                apiOnline
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {apiOnline ? 'FastAPI Connected' : 'API Offline (Start :8000)'}
            </span>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:border-cyan-500/40"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="glass-panel absolute right-0 mt-2 w-80 rounded-xl p-3 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-bold text-white">Notifications</span>
                    <button
                      type="button"
                      onClick={() => void markAllRead()}
                      className="text-[11px] font-semibold text-cyan-400 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="rounded-lg border border-slate-800 bg-slate-900/80 p-2 text-xs">
                          <p className="font-semibold text-white">{n.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">{n.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {session ? (
              <div className="flex items-center gap-2">
                <span className="hidden rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 md:inline">
                  {session.full_name}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:text-white"
                  title="Sign Out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/auth/login"
                className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
