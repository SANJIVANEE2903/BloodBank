'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Award,
  Bell,
  Building2,
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  Command,
  Droplets,
  HeartHandshake,
  Home,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Radio,
  ShieldCheck,
  Stethoscope,
  Sun,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useLifeLink } from '@/context/LifeLinkContext';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { CommandPalette } from '@/components/ui/CommandPalette';
import type { UserRole } from '@/types';

const NAV_ITEMS: { href: string; label: string; icon: React.ReactNode }[] = [
  { href: '/', label: 'Landing Home', icon: <Home className="h-4 w-4 shrink-0" /> },
  { href: '/command-center', label: 'Command Center', icon: <Activity className="h-4 w-4 shrink-0 text-[#16C7E8]" /> },
  { href: '/emergency/sos', label: 'Emergency SOS', icon: <Radio className="h-4 w-4 shrink-0 text-[#F04452]" /> },
  { href: '/family-control-room', label: 'Family Control', icon: <Users className="h-4 w-4 shrink-0 text-[#16C7E8]" /> },
  { href: '/regional-intelligence', label: 'Regional Intel', icon: <MapPin className="h-4 w-4 shrink-0 text-[#20C997]" /> },
  { href: '/camps', label: 'Donation Camps', icon: <CalendarHeart className="h-4 w-4 shrink-0" /> },
  { href: '/impact', label: 'Life Impact', icon: <Award className="h-4 w-4 shrink-0 text-amber-300" /> },
  { href: '/dashboard/donor', label: 'Donor Portal', icon: <HeartHandshake className="h-4 w-4 shrink-0" /> },
  { href: '/dashboard/patient', label: 'Patient Portal', icon: <Activity className="h-4 w-4 shrink-0" /> },
  { href: '/dashboard/hospital', label: 'Hospital Portal', icon: <Stethoscope className="h-4 w-4 shrink-0" /> },
  { href: '/dashboard/blood-bank', label: 'Blood Bank Portal', icon: <Building2 className="h-4 w-4 shrink-0" /> },
  { href: '/dashboard/organizer', label: 'Camp Organizer', icon: <UserCheck className="h-4 w-4 shrink-0" /> },
  { href: '/dashboard/volunteer', label: 'Volunteer Portal', icon: <Users className="h-4 w-4 shrink-0" /> },
  { href: '/dashboard/transport', label: 'Transport Portal', icon: <Truck className="h-4 w-4 shrink-0" /> },
  { href: '/dashboard/admin', label: 'Admin Command', icon: <ShieldCheck className="h-4 w-4 shrink-0" /> },
];

const ALL_ROLES: UserRole[] = [
  'donor',
  'patient',
  'hospital',
  'blood_bank',
  'organizer',
  'volunteer',
  'transport',
  'admin',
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
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('lifelink_theme') : null;
    if (saved === 'light' || saved === 'dark') {
      setTheme(saved);
      document.documentElement.dataset.theme = saved;
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSidebarOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem('lifelink_theme', next);
  }

  return (
    <div className="flex min-h-screen bg-[#0B1220] text-[#F5F8FC]">
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[#16C7E8]/15 bg-[#0B1220]/95 p-3 backdrop-blur-xl transition-all lg:static ${
          collapsed ? 'lg:w-20' : 'w-64'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F04452] to-[#16C7E8] text-white shadow-md">
              <Droplets className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-extrabold tracking-tight text-white">LifeLink AI</span>
                <p className="truncate text-[10px] font-medium text-[#16C7E8]">Emergency Grid</p>
              </div>
            )}
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setSidebarOpen(false)}
            className="focus-ring rounded-lg p-1 text-[#91A4BB] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((c) => !c)}
            className="focus-ring hidden rounded-lg p-1 text-[#91A4BB] hover:bg-[#14243A] hover:text-white lg:block"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="mt-3 flex-1 space-y-1 overflow-y-auto pr-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                onClick={() => setSidebarOpen(false)}
                className={`focus-ring flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border border-[#16C7E8]/30 bg-[#16C7E8]/15 text-[#16C7E8]'
                    : 'text-[#91A4BB] hover:bg-[#14243A]/70 hover:text-[#F5F8FC]'
                }`}
              >
                {item.icon}
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="mt-3 rounded-xl border border-[#16C7E8]/15 bg-[#101B2D]/80 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#91A4BB]">
              Dev Role Quick-Login
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {ALL_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => loginAsDemo(r)}
                  className={`focus-ring rounded-lg px-2 py-1 text-[10px] font-semibold capitalize transition ${
                    session?.role === r
                      ? 'bg-[#16C7E8] text-[#0B1220]'
                      : 'bg-[#0B1220]/70 text-[#91A4BB] hover:bg-[#14243A] hover:text-white'
                  }`}
                >
                  {r.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#16C7E8]/15 bg-[#0B1220]/85 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
              className="focus-ring rounded-lg border border-[#16C7E8]/20 p-2 text-[#91A4BB] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-[#F5F8FC] sm:text-lg">{title}</h1>
              {subtitle && <p className="truncate text-xs text-[#91A4BB]">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Open global command palette"
              onClick={() => setPaletteOpen(true)}
              className="focus-ring hidden items-center gap-1.5 rounded-xl border border-[#16C7E8]/20 bg-[#101B2D] px-3 py-1.5 text-xs text-[#91A4BB] hover:border-[#16C7E8]/40 hover:text-white sm:inline-flex"
            >
              <Command className="h-3.5 w-3.5 text-[#16C7E8]" />
              <span>Quick Jump</span>
              <kbd className="rounded border border-slate-700 px-1 text-[10px]">Ctrl+K</kbd>
            </button>

            <button
              type="button"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={toggleTheme}
              className="focus-ring rounded-xl border border-[#16C7E8]/20 bg-[#101B2D] p-2 text-[#91A4BB] hover:text-white"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="hidden items-center gap-1.5 rounded-full border border-[#16C7E8]/20 bg-[#101B2D] px-2.5 py-1 text-[11px] sm:flex">
              <span className={`h-2 w-2 rounded-full ${apiOnline ? 'bg-[#20C997]' : 'bg-[#F04452]'}`} />
              <span className="text-[#91A4BB]">{apiOnline ? 'API Live' : 'Offline'}</span>
            </div>

            {/* Notification Center */}
            <div className="relative">
              <button
                type="button"
                aria-label="Toggle notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((prev) => !prev)}
                className="focus-ring relative rounded-xl border border-[#16C7E8]/20 bg-[#101B2D] p-2 text-[#91A4BB] hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="tabular-nums absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#F04452] text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Notifications"
                  className="glass-panel fixed right-4 left-4 top-16 z-30 rounded-2xl p-3 sm:absolute sm:left-auto sm:top-12 sm:right-0 sm:w-80"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Notifications</span>
                    <button
                      type="button"
                      onClick={() => markAllRead()}
                      className="text-[11px] font-medium text-[#16C7E8] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#91A4BB]">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            n.is_read
                              ? 'border-slate-800 bg-[#0B1220]/50 text-[#91A4BB]'
                              : 'border-[#16C7E8]/30 bg-[#16C7E8]/10 text-[#F5F8FC]'
                          }`}
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="mt-0.5 text-[11px] opacity-85">{n.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {session ? (
              <div className="flex items-center gap-2 rounded-xl border border-[#16C7E8]/20 bg-[#101B2D] px-2.5 py-1.5">
                <div className="hidden text-right sm:block">
                  <p className="max-w-[130px] truncate text-xs font-semibold text-white">{session.full_name}</p>
                  <p className="text-[10px] capitalize text-[#16C7E8]">{session.role.replace('_', ' ')}</p>
                </div>
                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={() => logout()}
                  className="focus-ring rounded-lg p-1 text-[#91A4BB] hover:bg-[#14243A] hover:text-[#F04452]"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/auth/login"
                className="rounded-xl bg-[#16C7E8] px-3 py-1.5 text-xs font-semibold text-[#0B1220] hover:bg-cyan-300"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Breadcrumbs />
          {children}
        </main>
      </div>
    </div>
  );
}
