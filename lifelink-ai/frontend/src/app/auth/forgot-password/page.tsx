'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { useLifeLink } from '@/context/LifeLinkContext';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';

export default function ForgotPasswordPage() {
  const { pushToast } = useLifeLink();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      pushToast({
        type: 'info',
        title: 'Supabase Required',
        description: 'Password reset emails are dispatched via Supabase Auth once configured.',
      });
      return;
    }
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      pushToast({ type: 'error', title: 'Reset Failed', description: error.message });
      return;
    }
    setSent(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="glass-panel w-full max-w-md rounded-2xl p-6">
        <Link href="/auth/login" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
        <h1 className="mt-3 text-lg font-bold text-white">Reset Password</h1>
        {sent ? (
          <p className="mt-3 text-xs text-emerald-300">
            Password reset link sent to {email}.
          </p>
        ) : (
          <form onSubmit={handleReset} className="mt-4 space-y-3">
            <div className="relative">
              <Mail className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter registered email"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950"
            >
              Send Reset Link
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
