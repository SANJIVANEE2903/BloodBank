'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Droplets } from 'lucide-react';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';
import type { BloodGroup, UserRole } from '@/types';

export default function RegisterPage() {
  const { pushToast } = useLifeLink();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('donor');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [district, setDistrict] = useState('Pune');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      pushToast({
        type: 'info',
        title: 'Supabase Auth Required for Live Signup',
        description: 'Set NEXT_PUBLIC_SUPABASE_URL & ANON_KEY in .env.local, or use Demo Accounts on /auth/login.',
      });
      return;
    }
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName, role } },
      });
      if (error) throw error;
      if (data.session?.access_token) {
        await apiFetch(
          '/auth/bootstrap',
          {
            method: 'POST',
            body: JSON.stringify({
              full_name: fullName,
              role,
              district,
              blood_group: role === 'donor' ? bloodGroup : undefined,
            }),
          },
          {
            profile_id: data.user!.id,
            email,
            full_name: fullName,
            role,
            token: data.session.access_token,
          }
        );
      }
      pushToast({
        type: 'success',
        title: 'Registration Submitted',
        description: 'Check your email to verify your account before signing in.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Registration Error',
        description: err instanceof Error ? err.message : 'Unable to register',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="glass-panel w-full max-w-md rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Droplets className="h-5 w-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-white">Create LifeLink AI Account</h1>
          </div>
          <Link href="/auth/login" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400">
            <ArrowLeft className="h-3.5 w-3.5" /> Login
          </Link>
        </div>

        <form onSubmit={handleRegister} className="mt-5 space-y-3">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 chars)"
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
            >
              <option value="donor">Blood Donor</option>
              <option value="patient">Patient / Family</option>
              <option value="hospital">Hospital Staff</option>
              <option value="blood_bank">Blood Bank Staff</option>
              <option value="organizer">Camp Organizer</option>
            </select>

            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="District"
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </div>

          {role === 'donor' && (
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-cyan-300"
            >
              {(['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] as BloodGroup[]).map((bg) => (
                <option key={bg} value={bg}>Blood Group: {bg}</option>
              ))}
            </select>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {loading ? 'Creating Account...' : 'Register Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
