'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Award,
  Bot,
  Building2,
  Calendar,
  ChevronDown,
  Droplets,
  HeartHandshake,
  MapPin,
  ShieldCheck,
  Siren,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';
import type { DonationCampItem, UserRole } from '@/types';

interface PublicStats {
  verified_hospitals: number;
  verified_blood_banks: number;
  registered_donors: number;
  active_volunteers: number;
  total_blood_units_available: number;
  active_sos_requests: number;
  total_requests_served: number;
  upcoming_camps: number;
  active_transports: number;
  inventory_by_group: { blood_group: string; units: number }[];
}

interface HospitalSummary {
  id: string;
  name: string;
  district: string;
  verification_status: string;
}

const FEATURES = [
  {
    icon: Bot,
    title: 'Multilingual AI Emergency Triage',
    desc: 'Understands English, Hindi & Marathi SOS requests, extracts blood group, component, and hospital, and pre-fills dispatch.',
  },
  {
    icon: Activity,
    title: 'LifeLink Command Center',
    desc: 'Centralized regional ops console with live SOS queues, response-time telemetry, shortage alerts, and Leaflet dispatch maps.',
  },
  {
    icon: Truck,
    title: 'Cold-Chain Blood Transport',
    desc: 'Authorized courier dispatch with QR delivery confirmation and continuous storage temperature logs.',
  },
  {
    icon: Users,
    title: 'Family Emergency Control Room',
    desc: 'Consent-scoped care circles allowing family coordinators to track request progress and view authorized documents.',
  },
  {
    icon: ShieldCheck,
    title: 'Hybrid Fraud & Document Queue',
    desc: 'Isolation Forest + SHA-256 duplicate detection and OCR extraction with mandatory human admin verification.',
  },
  {
    icon: MapPin,
    title: 'Regional Coverage Intelligence',
    desc: 'District-level supply vs. demand analytics, underserved zone detection, and data-backed donation camp recommendations.',
  },
];

const HOW_IT_WORKS = [
  { step: '01', title: 'SOS Broadcast or Hospital Request', desc: 'Patient, family, or hospital submits component-specific blood need via SOS form or AI voice assistant.' },
  { step: '02', title: 'Component & Haversine Matching', desc: 'Engine validates ABO/Rh component rules, checks nearby blood banks, and ranks eligible donors within 50 km.' },
  { step: '03', title: 'Consent & Cold-Chain Dispatch', desc: 'Matched donors or partner blood banks confirm; authorized transport partners deliver with QR verification.' },
  { step: '04', title: 'Verified Impact & Analytics', desc: 'Completion updates inventory ledgers, issues verified certificates, and feeds regional demand intelligence.' },
];

const DEMO_TESTIMONIALS = [
  {
    quote: 'Component-level PRBC vs. Platelets matching cut our emergency coordination time significantly during monsoon trauma surges.',
    author: 'Dr. Ananya Sharma',
    role: 'Trauma Coordinator · Demo Pilot Feedback',
  },
  {
    quote: 'The Family Control Room kept our relatives informed in real time without exposing private medical files to unauthorized users.',
    author: 'Rohan Kulkarni',
    role: 'Patient Caregiver · Demo Pilot Feedback',
  },
  {
    quote: 'QR camp check-in and cold-chain transport logs give our regional blood bank an auditable trail from collection to transfusion.',
    author: 'Priya Nair',
    role: 'Blood Bank Officer · Demo Pilot Feedback',
  },
];

const FAQS = [
  {
    q: 'Does AI automatically approve medical documents or transfusion decisions?',
    a: 'No. AI/OCR extracts fields and flags potential duplicates or anomalies, but every medical document, facility license, fraud alert, and transfusion decision requires explicit human medical or admin approval.',
  },
  {
    q: 'How is donor and patient privacy protected?',
    a: 'Donor contact details remain masked until explicit match consent is accepted. Family Control Room access is gated by explicit patient consent and per-document permissions.',
  },
  {
    q: 'Which languages and accessibility features are supported?',
    a: 'LifeLink AI supports English, Hindi, and Marathi in both the AI Emergency Assistant and Accessibility Mode, alongside high-contrast mode, low-bandwidth mode, keyboard navigation, and large 1-tap SOS controls.',
  },
  {
    q: 'Are the statistics on this homepage real?',
    a: 'Yes. Platform counters and blood availability bars are fetched directly from the FastAPI /api/v1/public/stats endpoint backed by the database. Demo testimonials are explicitly labeled as Demo Pilot Feedback.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { loginAsDemo, setAssistantOpen, apiOnline } = useLifeLink();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [hospitals, setHospitals] = useState<HospitalSummary[]>([]);
  const [camps, setCamps] = useState<DonationCampItem[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedNode, setSelectedNode] = useState<'banks' | 'hospitals' | 'donors' | 'transport'>('banks');

  useEffect(() => {
    apiFetch<PublicStats>('/public/stats').then(setStats).catch(() => setStats(null));
    apiFetch<{ hospitals: HospitalSummary[] }>('/hospitals')
      .then((res) => setHospitals(res.hospitals.filter((h) => h.verification_status === 'verified')))
      .catch(() => setHospitals([]));
    apiFetch<{ camps: DonationCampItem[] }>('/camps')
      .then((res) => setCamps(res.camps))
      .catch(() => setCamps([]));
  }, []);

  function enterRole(role: UserRole, path: string) {
    loginAsDemo(role);
    router.push(path);
  }

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F5F8FC]">
      {/* 1. Premium Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#16C7E8]/15 bg-[#0B1220]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F04452] to-[#16C7E8] shadow-md">
              <Droplets className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight">LifeLink AI</p>
              <p className="text-[11px] text-[#91A4BB]">Emergency Blood Ecosystem</p>
            </div>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-5 text-xs font-medium text-[#91A4BB] lg:flex">
            <Link href="/command-center" className="hover:text-[#16C7E8]">Command Center</Link>
            <Link href="/regional-intelligence" className="hover:text-[#16C7E8]">Regional Intel</Link>
            <Link href="/family-control-room" className="hover:text-[#16C7E8]">Family Room</Link>
            <Link href="/camps" className="hover:text-[#16C7E8]">Camps</Link>
            <Link href="/impact" className="hover:text-[#16C7E8]">Life Impact</Link>
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#16C7E8]/20 bg-[#101B2D] px-2.5 py-1 text-[11px] text-[#91A4BB] sm:inline-flex">
              <span className={`h-2 w-2 rounded-full ${apiOnline ? 'bg-[#20C997]' : 'bg-[#F04452]'}`} />
              {apiOnline ? 'Live DB' : 'Offline'}
            </span>
            <Link
              href="/auth/login"
              className="rounded-xl border border-[#16C7E8]/25 px-3 py-2 text-xs font-semibold text-[#F5F8FC] hover:bg-[#14243A]"
            >
              Sign In
            </Link>
            <Link
              href="/emergency/sos"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F04452] px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500"
            >
              <Siren className="h-3.5 w-3.5" /> Emergency SOS
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 2, 3, 4, 5. Animated Hero + Interactive Blood Network Visualization + Strong CTAs */}
        <section className="mx-auto max-w-7xl px-4 pt-10 pb-12 sm:px-6 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-7"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-[#16C7E8]/30 bg-[#16C7E8]/10 px-3 py-1 text-xs font-medium text-[#16C7E8]">
                <Sparkles className="h-3.5 w-3.5" /> Intelligent Blood Donation & Emergency Coordination
              </span>
              <h1 className="mt-4 text-3xl leading-tight font-bold tracking-tight sm:text-5xl">
                Every Second Counts.{' '}
                <span className="bg-gradient-to-r from-[#16C7E8] via-cyan-200 to-[#F04452] bg-clip-text text-transparent">
                  Verified Blood Dispatch
                </span>{' '}
                at Regional Scale.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#91A4BB] sm:text-base">
                Connecting hospitals, blood banks, voluntary donors, cold-chain transport partners, and families on one
                secure platform with AI emergency triage, component compatibility, and real-time command operations.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/emergency/sos"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F04452] px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-red-500"
                >
                  <Siren className="h-4 w-4" /> Request Emergency Blood
                </Link>
                <Link
                  href="/auth/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#16C7E8] px-5 py-3 text-sm font-semibold text-[#0B1220] hover:bg-cyan-300"
                >
                  <HeartHandshake className="h-4 w-4" /> Register as Donor
                </Link>
                <button
                  type="button"
                  onClick={() => setAssistantOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#16C7E8]/30 bg-[#101B2D] px-5 py-3 text-sm font-semibold text-[#16C7E8] hover:bg-[#14243A]"
                >
                  <Bot className="h-4 w-4" /> AI Triage (EN/HI/MR)
                </button>
              </div>
            </motion.div>

            {/* Interactive Blood Network Visualization */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.08 }}
              className="glass-panel rounded-3xl p-5 lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold tracking-wider text-[#16C7E8] uppercase">
                  Interactive Network Topology
                </p>
                <span className="rounded-full bg-[#20C997]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#20C997]">
                  Live DB Linked
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {[
                  { id: 'banks', label: 'Blood Banks', val: stats?.verified_blood_banks ?? '—', desc: 'Component-level stock & quarantine ledgers' },
                  { id: 'hospitals', label: 'Hospitals', val: stats?.verified_hospitals ?? '—', desc: 'Verified trauma & ICU blood requisitions' },
                  { id: 'donors', label: 'Donors', val: stats?.registered_donors ?? '—', desc: 'Cooldown-safe ABO/Rh smart matching' },
                  { id: 'transport', label: 'Cold-Chain', val: stats?.active_transports ?? '—', desc: 'QR-verified courier & temp telemetry' },
                ].map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNode(node.id as typeof selectedNode)}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      selectedNode === node.id
                        ? 'border-[#16C7E8] bg-[#16C7E8]/15'
                        : 'border-[#16C7E8]/15 bg-[#0B1220]/70 hover:border-[#16C7E8]/40'
                    }`}
                  >
                    <p className="text-xs text-[#91A4BB]">{node.label}</p>
                    <p className="tabular-nums mt-1 text-2xl font-bold text-[#F5F8FC]">{node.val}</p>
                  </button>
                ))}
              </div>
              <div className="mt-4 rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/80 p-3.5 text-xs text-[#91A4BB]">
                {selectedNode === 'banks' && 'Blood Banks track Whole Blood, PRBC, Platelets & FFP with mandatory quarantine before release.'}
                {selectedNode === 'hospitals' && 'Verified Hospitals trigger priority SOS requests, smart donor matching, and cold-chain dispatch.'}
                {selectedNode === 'donors' && 'Donors stay private until explicit match consent and earn medically safe milestone recognition.'}
                {selectedNode === 'transport' && 'Authorized Transport Partners log cold-chain temperatures and confirm delivery via QR code.'}
              </div>
            </motion.div>
          </div>
        </section>

        {/* 6. Real-Time Platform Statistics from Actual DB */}
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Blood Units Available', val: stats?.total_blood_units_available ?? '—', tone: 'text-[#16C7E8]' },
              { label: 'Verified Hospitals', val: stats?.verified_hospitals ?? '—', tone: 'text-[#F5F8FC]' },
              { label: 'Verified Blood Banks', val: stats?.verified_blood_banks ?? '—', tone: 'text-[#20C997]' },
              { label: 'Active SOS Queue', val: stats?.active_sos_requests ?? '—', tone: 'text-[#F04452]' },
              { label: 'Registered Donors', val: stats?.registered_donors ?? '—', tone: 'text-[#F5F8FC]' },
              { label: 'Active Volunteers', val: stats?.active_volunteers ?? '—', tone: 'text-[#20C997]' },
            ].map((s) => (
              <div key={s.label} className="glass-panel rounded-2xl p-4">
                <p className="text-[11px] text-[#91A4BB]">{s.label}</p>
                <p className={`tabular-nums mt-1.5 text-2xl font-bold ${s.tone}`}>{s.val}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. AI & Platform Feature Showcase */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">Core & Advanced Capabilities</h2>
              <p className="mt-1 text-sm text-[#91A4BB]">Engineered for clinical safety, privacy, and sub-minute coordination.</p>
            </div>
            <Link href="/command-center" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16C7E8] hover:underline">
              Open Command Center <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="glass-panel rounded-2xl p-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#16C7E8]/15 text-[#16C7E8]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-base font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#91A4BB]">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 8. How LifeLink AI Works */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <h2 className="text-2xl font-bold">How LifeLink AI Works</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => (
              <div key={item.step} className="glass-panel rounded-2xl p-5">
                <span className="tabular-nums text-xs font-bold text-[#16C7E8]">STEP {item.step}</span>
                <h3 className="mt-2 text-sm font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#91A4BB]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 9. Blood Availability Visualization (Live DB Recharts) */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold">Live Regional Blood Availability</h2>
                  <p className="text-xs text-[#91A4BB]">Aggregated available units across verified blood banks</p>
                </div>
                <Link href="/regional-intelligence" className="text-xs font-semibold text-[#16C7E8] hover:underline">
                  Full Coverage Map →
                </Link>
              </div>
              <div className="h-64 w-full">
                {stats?.inventory_by_group && stats.inventory_by_group.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.inventory_by_group}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(145,164,187,0.15)" />
                      <XAxis dataKey="blood_group" stroke="#91A4BB" fontSize={12} />
                      <YAxis stroke="#91A4BB" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#101B2D',
                          border: '1px solid rgba(22,199,232,0.3)',
                          borderRadius: '12px',
                          color: '#F5F8FC',
                        }}
                      />
                      <Bar dataKey="units" fill="#16C7E8" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-[#91A4BB]">
                    Start the FastAPI backend (:8000) to view live inventory distribution.
                  </div>
                )}
              </div>
            </div>

            {/* 10. Hospital Partnerships */}
            <div className="glass-panel rounded-2xl p-5 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">Verified Hospital Partners</h2>
                <Building2 className="h-4 w-4 text-[#16C7E8]" />
              </div>
              <div className="space-y-2.5">
                {hospitals.length === 0 ? (
                  <p className="text-xs text-[#91A4BB]">Connect backend to view verified partner hospitals.</p>
                ) : (
                  hospitals.slice(0, 4).map((h) => (
                    <div key={h.id} className="flex items-center justify-between rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/70 px-3.5 py-2.5">
                      <div>
                        <p className="text-xs font-semibold text-[#F5F8FC]">{h.name}</p>
                        <p className="text-[11px] text-[#91A4BB]">{h.district}</p>
                      </div>
                      <span className="rounded-full bg-[#20C997]/15 px-2 py-0.5 text-[10px] font-semibold text-[#20C997]">
                        Verified
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold text-[#91A4BB]">Quick Role Portals (Local Demo)</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { role: 'donor' as UserRole, label: 'Donor', path: '/dashboard/donor' },
                    { role: 'patient' as UserRole, label: 'Patient', path: '/dashboard/patient' },
                    { role: 'hospital' as UserRole, label: 'Hospital', path: '/dashboard/hospital' },
                    { role: 'blood_bank' as UserRole, label: 'Blood Bank', path: '/dashboard/blood-bank' },
                    { role: 'organizer' as UserRole, label: 'Organizer', path: '/dashboard/organizer' },
                    { role: 'volunteer' as UserRole, label: 'Volunteer', path: '/dashboard/volunteer' },
                    { role: 'transport' as UserRole, label: 'Transport', path: '/dashboard/transport' },
                    { role: 'admin' as UserRole, label: 'Admin', path: '/dashboard/admin' },
                  ].map((r) => (
                    <button
                      key={r.role}
                      type="button"
                      onClick={() => enterRole(r.role, r.path)}
                      className="rounded-lg border border-[#16C7E8]/20 bg-[#0B1220]/70 px-2.5 py-1.5 text-left text-xs font-medium hover:border-[#16C7E8] hover:text-[#16C7E8]"
                    >
                      {r.label} →
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 11. Donation Campaign Showcase & 12. Community Impact */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="glass-panel rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">Upcoming Donation Camps</h2>
                <Link href="/camps" className="text-xs font-semibold text-[#16C7E8] hover:underline">
                  View All Camps →
                </Link>
              </div>
              <div className="space-y-3">
                {camps.length === 0 ? (
                  <p className="text-xs text-[#91A4BB]">No published camps loaded yet.</p>
                ) : (
                  camps.slice(0, 3).map((c) => (
                    <div key={c.id} className="rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/70 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">{c.title}</p>
                          <p className="mt-0.5 text-xs text-[#91A4BB]">{c.venue_address} · {c.district}</p>
                        </div>
                        <Calendar className="h-4 w-4 shrink-0 text-[#20C997]" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">Community Impact & Recognition</h2>
                <Award className="h-5 w-5 text-amber-300" />
              </div>
              <p className="text-xs leading-relaxed text-[#91A4BB]">
                Donors, camp organizers, and volunteers earn verified milestone badges and downloadable certificates.
                Medical eligibility and minimum cooldown intervals are strictly enforced—never incentivizing unsafe donation frequency.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/70 p-3">
                  <p className="text-[11px] text-[#91A4BB]">Total Requests Logged</p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-[#16C7E8]">{stats?.total_requests_served ?? '—'}</p>
                </div>
                <div className="rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/70 p-3">
                  <p className="text-[11px] text-[#91A4BB]">Upcoming Drives</p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-[#20C997]">{stats?.upcoming_camps ?? '—'}</p>
                </div>
              </div>
              <Link
                href="/impact"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#16C7E8]/15 px-4 py-2 text-xs font-semibold text-[#16C7E8] hover:bg-[#16C7E8]/25"
              >
                Explore Impact & Certificates <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* 13. Testimonials (Clearly Labeled Demo Content) */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold">Pilot Feedback</h2>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-200">
              Clearly Labeled Demo Testimonials
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {DEMO_TESTIMONIALS.map((t) => (
              <div key={t.author} className="glass-panel rounded-2xl p-5">
                <p className="text-xs leading-relaxed text-[#F5F8FC]">&ldquo;{t.quote}&rdquo;</p>
                <p className="mt-4 text-xs font-semibold text-[#16C7E8]">{t.author}</p>
                <p className="text-[11px] text-[#91A4BB]">{t.role}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 14. Accessible FAQ Section */}
        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <h2 className="text-2xl font-bold">Frequently Asked Questions</h2>
          <div className="mt-4 space-y-2.5">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="glass-panel rounded-2xl">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-semibold"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-[#16C7E8] transition ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <p className="px-5 pb-4 text-xs leading-relaxed text-[#91A4BB]">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* 15. Professional Footer */}
      <footer className="border-t border-[#16C7E8]/15 bg-[#0B1220] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-xs text-[#91A4BB] sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-semibold text-[#F5F8FC]">LifeLink AI — Intelligent Blood Donation & Emergency Response</p>
            <p className="mt-1">Medical decisions remain under licensed clinical supervision. Privacy & consent enforced.</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href="/command-center" className="hover:text-[#16C7E8]">Command Center</Link>
            <Link href="/regional-intelligence" className="hover:text-[#16C7E8]">Regional Intel</Link>
            <Link href="/family-control-room" className="hover:text-[#16C7E8]">Family Room</Link>
            <Link href="/camps" className="hover:text-[#16C7E8]">Camps</Link>
            <Link href="/emergency/sos" className="hover:text-[#F04452]">Emergency SOS</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
