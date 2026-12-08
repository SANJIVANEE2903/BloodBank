'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Droplets, Lock, Mail } from 'lucide-react';
import { useLifeLink } from '@/context/LifeLinkContext';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';
import type { UserRole } from '@/types';

export default function LoginPage() {
  const router = useRouter();
  const { demoAccounts, loginAsDemo, setSession, pushToast } = useLifeLink();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      pushToast({
        type: 'info',
        title: 'Supabase Not Configured',
        description: 'Use any Demo Test Account below, or set NEXT_PUBLIC_SUPABASE_URL in .env.local.',
      });
      return;
    }
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const role = (data.user.user_metadata?.role as UserRole) || 'patient';
      setSession({
        profile_id: data.user.id,
        email: data.user.email || email,
        full_name: data.user.user_metadata?.full_name || 'Authenticated User',
        role,
        token: data.session?.access_token,
      });
      router.push(`/dashboard/${role === 'blood_bank' ? 'blood-bank' : role}`);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Login Failed',
        description: err instanceof Error ? err.message : 'Unable to sign in',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="glass-panel w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Droplets className="h-5 w-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-white">Sign In to LifeLink AI</h1>
          </div>
          <Link href="/" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400">
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>

        <form onSubmit={handleSupabaseLogin} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Email</label>
            <div className="relative">
              <Mail className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@hospital.org"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Password</label>
            <div className="relative">
              <Lock className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <Link href="/auth/forgot-password" className="text-cyan-400 hover:underline">
              Forgot password?
            </Link>
            <Link href="/auth/register" className="text-slate-300 hover:text-white">
              Create account
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In with Supabase'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-800 pt-4">
          <p className="text-xs font-bold text-amber-300">
            DEMO / DEVELOPMENT TEST ACCOUNTS (Clearly Marked Local Dev Mode)
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {demoAccounts.map((acc) => (
              <button
                key={acc.profile_id}
                type="button"
                onClick={() => {
                  loginAsDemo(acc.role);
                  router.push(`/dashboard/${acc.role === 'blood_bank' ? 'blood-bank' : acc.role}`);
                }}
                className="rounded-xl border border-slate-700 bg-slate-900/90 p-2.5 text-left hover:border-cyan-400"
              >
                <p className="text-xs font-bold capitalize text-cyan-300">
                  {acc.role.replace('_', ' ')}
                </p>
                <p className="text-[11px] text-slate-300">{acc.full_name}</p>
                <p className="font-mono text-[10px] text-slate-500">{acc.email}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
