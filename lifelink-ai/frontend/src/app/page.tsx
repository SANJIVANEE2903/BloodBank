'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bot,
  Building2,
  ChevronDown,
  Droplets,
  HeartHandshake,
  MapPin,
  Radio,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useLifeLink } from '@/context/LifeLinkContext';

const FEATURES = [
  {
    icon: <Radio className="h-5 w-5 text-red-400" />,
    title: '1-Click Emergency SOS',
    desc: 'Broadcast urgent blood requests with component & location precision and track 8 real-time lifecycle states.',
  },
  {
    icon: <Activity className="h-5 w-5 text-cyan-400" />,
    title: 'Smart Donor Matching',
    desc: 'Component-specific ABO/Rh compatibility rules, Haversine distance ranking, and consent-first privacy masking.',
  },
  {
    icon: <Bot className="h-5 w-5 text-blue-400" />,
    title: 'Multilingual AI Assistant',
    desc: 'Voice and text triage in English, Hindi, and Marathi with structured extraction and deterministic fallback.',
  },
  {
    icon: <TrendingUp className="h-5 w-5 text-emerald-400" />,
    title: 'ML Demand Forecasting',
    desc: 'Benchmarks Moving Average, Random Forest, and Gradient Boosting to flag regional shortage risks early.',
  },
  {
    icon: <ShieldAlert className="h-5 w-5 text-amber-400" />,
    title: 'Fraud & Anomaly Guard',
    desc: 'Isolation Forest + duplicate-document hashing flags suspicious bursts for human admin verification.',
  },
  {
    icon: <MapPin className="h-5 w-5 text-cyan-300" />,
    title: 'OpenStreetMap & Camps',
    desc: 'Live Leaflet map of verified blood banks, hospitals, and donation camps with QR check-in passes.',
  },
];

const FAQS = [
  {
    q: 'Does LifeLink AI automatically declare a donor medically eligible?',
    a: 'No. LifeLink AI tracks cooldown intervals as a reminder only. Final medical fitness and crossmatch compatibility must always be confirmed on-site by authorized blood bank personnel.',
  },
  {
    q: 'How is donor privacy protected during emergencies?',
    a: 'Public maps show only anonymized district/area rings. A donor phone number is never revealed to a requester until the donor explicitly accepts the match invitation.',
  },
  {
    q: 'Are urgent requests ever auto-rejected by the Fraud AI?',
    a: 'Never. Suspicious patterns raise a risk score in the Admin Review Queue with plain-English evidence so genuine emergencies are never blocked by an automated model.',
  },
];

export default function LandingPage() {
  const { setAssistantOpen, loginAsDemo } = useLifeLink();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-cyan-500/15 bg-slate-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-white">LifeLink AI</span>
              <span className="ml-2 hidden rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 sm:inline">
                v1.0 Intelligent Blood Grid
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-xs font-semibold text-slate-300 md:flex">
            <a href="#how-it-works" className="hover:text-cyan-300">How It Works</a>
            <a href="#features" className="hover:text-cyan-300">AI Modules</a>
            <Link href="/camps" className="hover:text-cyan-300">Donation Camps</Link>
            <Link href="/dashboard/hospital" className="hover:text-cyan-300">Hospitals</Link>
            <Link href="/dashboard/admin" className="hover:text-cyan-300">Admin</Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/emergency/sos"
              className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-red-600/25 hover:bg-red-500"
            >
              Emergency SOS
            </Link>
            <Link
              href="/auth/login"
              className="rounded-xl border border-cyan-500/30 bg-slate-900 px-3.5 py-2 text-xs font-bold text-cyan-300 hover:bg-slate-800"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="space-y-6 lg:col-span-7"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
            Connecting Lives Through Intelligent Blood Donation
          </span>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            AI-Powered Emergency Blood Coordination in{' '}
            <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
              Real Time
            </span>
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            LifeLink AI unifies blood donors, trauma hospitals, licensed blood banks, and camp organizers with
            component-level inventory tracking, smart donor matching, ML demand forecasting, and multilingual
            emergency triage.
          </p>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/emergency/sos"
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 hover:bg-red-500"
            >
              <Radio className="h-4 w-4" />
              Request Emergency Blood
            </Link>
            <Link
              href="/auth/register"
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-5 py-3 text-sm font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              <HeartHandshake className="h-4 w-4" />
              Register as Donor
            </Link>
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-slate-200 hover:border-cyan-500/40"
            >
              <Bot className="h-4 w-4 text-cyan-400" />
              Ask AI Assistant (EN/HI/MR)
            </button>
          </div>

          {/* Instant Demo Portals */}
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              Instant Role Portals (Demo Accounts Ready)
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(
                [
                  ['donor', '/dashboard/donor', 'Donor Portal'],
                  ['patient', '/dashboard/patient', 'Patient Portal'],
                  ['hospital', '/dashboard/hospital', 'Hospital Portal'],
                  ['blood_bank', '/dashboard/blood-bank', 'Blood Bank'],
                  ['organizer', '/dashboard/organizer', 'Camp Organizer'],
                  ['admin', '/dashboard/admin', 'Admin Command'],
                ] as const
              ).map(([role, href, label]) => (
                <Link
                  key={role}
                  href={href}
                  onClick={() => loginAsDemo(role)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400 hover:text-cyan-300"
                >
                  {label}
                  <ArrowRight className="h-3 w-3" />
                </Link>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Animated Blood Connection Visualization */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="glass-panel relative overflow-hidden rounded-3xl p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Live Neural Dispatch Graph
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              Demo Telemetry
            </span>
          </div>

          <svg viewBox="0 0 360 240" className="mt-4 w-full">
            <motion.line
              x1="70" y1="60" x2="180" y2="120"
              stroke="#06b6d4" strokeWidth="2" strokeDasharray="6 4"
              animate={{ strokeDashoffset: [0, -20] }}
              transition={{ repeat: Infinity, duration: 1.6, ease: 'linear' }}
            />
            <motion.line
              x1="290" y1="55" x2="180" y2="120"
              stroke="#ef4444" strokeWidth="2" strokeDasharray="6 4"
              animate={{ strokeDashoffset: [0, -20] }}
              transition={{ repeat: Infinity, duration: 1.4, ease: 'linear' }}
            />
            <motion.line
              x1="80" y1="190" x2="180" y2="120"
              stroke="#3b82f6" strokeWidth="2" strokeDasharray="6 4"
              animate={{ strokeDashoffset: [0, -20] }}
              transition={{ repeat: Infinity, duration: 1.8, ease: 'linear' }}
            />
            <motion.line
              x1="285" y1="185" x2="180" y2="120"
              stroke="#10b981" strokeWidth="2" strokeDasharray="6 4"
              animate={{ strokeDashoffset: [0, -20] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
            />

            <circle cx="180" cy="120" r="34" fill="#0f172a" stroke="#06b6d4" strokeWidth="2.5" />
            <text x="180" y="117" textAnchor="middle" fill="#67e8f9" fontSize="10" fontWeight="bold">LIFELINK</text>
            <text x="180" y="131" textAnchor="middle" fill="#e2e8f0" fontSize="9">AI CORE</text>

            <circle cx="70" cy="60" r="24" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
            <text x="70" y="63" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontWeight="bold">DONORS</text>

            <circle cx="290" cy="55" r="24" fill="#0f172a" stroke="#ef4444" strokeWidth="2" />
            <text x="290" y="58" textAnchor="middle" fill="#fca5a5" fontSize="9" fontWeight="bold">SOS ER</text>

            <circle cx="80" cy="190" r="24" fill="#0f172a" stroke="#3b82f6" strokeWidth="2" />
            <text x="80" y="193" textAnchor="middle" fill="#93c5fd" fontSize="9" fontWeight="bold">BANKS</text>

            <circle cx="285" cy="185" r="24" fill="#0f172a" stroke="#10b981" strokeWidth="2" />
            <text x="285" y="188" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="bold">CAMPS</text>
          </svg>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
              <p className="text-lg font-extrabold tabular-nums text-cyan-300">21</p>
              <p className="text-[11px] text-slate-400">PostgreSQL Tables</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
              <p className="text-lg font-extrabold tabular-nums text-emerald-300">4</p>
              <p className="text-[11px] text-slate-400">AI/ML Engines</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
              <p className="text-lg font-extrabold tabular-nums text-blue-300">3 Lang</p>
              <p className="text-[11px] text-slate-400">EN • HI • MR</p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* How LifeLink AI Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold text-white">How LifeLink AI Works</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-4">
          {[
            ['01', 'SOS or AI Chat', 'Patient or hospital submits an emergency request or chats in EN/HI/MR.'],
            ['02', 'Fraud & Verification', 'Anomaly ML scores risk without blocking urgent care; staff verify documents.'],
            ['03', 'Smart Compatibility Match', 'Component-specific ABO/Rh rules & Haversine distance rank donors and banks.'],
            ['04', 'Consent & Dispatch', 'Donors accept privately; blood banks release tested units from inventory.'],
          ].map(([step, title, body]) => (
            <div key={step} className="glass-panel rounded-2xl p-4">
              <span className="font-mono text-xs font-bold text-cyan-400">STEP {step}</span>
              <h3 className="mt-1 text-sm font-bold text-white">{title}</h3>
              <p className="mt-1.5 text-xs text-slate-400">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Platform Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold text-white">Intelligent Ecosystem Modules</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="glass-panel rounded-2xl p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 border border-slate-800">
                {f.icon}
              </div>
              <h3 className="mt-3 text-base font-bold text-white">{f.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Hospital Partnership & Testimonials */}
      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-12 sm:px-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <div className="flex items-center gap-2 text-cyan-300">
            <Building2 className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Hospital & Blood Bank Network</span>
          </div>
          <h3 className="mt-2 text-xl font-bold text-white">Built for Licensed Clinical Coordination</h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Hospitals and blood banks are onboarded through license verification by platform administrators,
            maintaining component-level quarantine, expiry tracking, and audit-logged stock movements.
          </p>
          <Link
            href="/dashboard/hospital"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            Open Hospital Portal
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="flex items-center gap-2 text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Pilot Feedback (Demo)</span>
          </div>
          <blockquote className="mt-3 text-sm italic text-slate-200">
            &ldquo;Separating PRBC, Platelets, and FFP compatibility while keeping donor contacts masked until consent
            solves two real emergency-room bottlenecks simultaneously.&rdquo;
          </blockquote>
          <p className="mt-2 text-xs font-semibold text-slate-400">
            — Dr. Ananya Sharma, Emergency Trauma Lead (Demo Persona)
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h2 className="text-center text-2xl font-bold text-white">Frequently Asked Questions</h2>
        <div className="mt-6 space-y-3">
          {FAQS.map((item, idx) => (
            <div key={item.q} className="glass-panel rounded-xl">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="flex w-full items-center justify-between p-4 text-left text-sm font-bold text-white"
              >
                <span>{item.q}</span>
                <ChevronDown className={`h-4 w-4 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === idx && (
                <p className="border-t border-slate-800 px-4 py-3 text-xs leading-relaxed text-slate-300">
                  {item.a}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-950/90 py-6 text-center text-xs text-slate-500">
        LifeLink AI — Connecting Lives Through Intelligent Blood Donation • Open-Source Healthcare Coordination Project
      </footer>
    </div>
  );
}
