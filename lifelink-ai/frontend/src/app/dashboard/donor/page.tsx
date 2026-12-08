'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CalendarHeart,
  CheckCircle2,
  HeartHandshake,
  QrCode,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { GlassCard, SkeletonCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';
import type { BloodGroup } from '@/types';

interface DonorMeResponse {
  id: string;
  full_name: string;
  blood_group: BloodGroup;
  is_available: boolean;
  last_donation_date: string | null;
  next_interval_reminder_date: string | null;
  medical_eligibility_confirmed: boolean;
  eligibility_notice: string;
  total_donations: number;
  points: number;
  badges: string[];
  preferred_channel: 'in_app' | 'email' | 'push' | 'all';
  privacy_settings: {
    show_on_leaderboard?: boolean;
    share_district?: boolean;
    consent_before_contact?: boolean;
  };
  qr_token: string;
  history: {
    id: string;
    donation_date: string;
    units_donated: number;
    medically_cleared: boolean;
    certificate_url: string | null;
  }[];
}

interface DonorInvitation {
  match_id: string;
  request_id: string;
  blood_group: string;
  units_needed: number;
  urgency: string;
  hospital_name: string;
  distance_km: number;
  match_score: number;
  consent_status: 'pending' | 'accepted' | 'declined' | 'expired';
  explanation: {
    reasons?: string[];
    disclaimer?: string;
  };
}

interface LeaderboardEntry {
  rank: number;
  display_name: string;
  blood_group: string;
  district: string;
  total_donations: number;
  points: number;
  badges: string[];
}

export default function DonorDashboardPage() {
  const { session, loginAsDemo, pushToast, refreshNotifications } = useLifeLink();
  const [profile, setProfile] = useState<DonorMeResponse | null>(null);
  const [invitations, setInvitations] = useState<DonorInvitation[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canAccess = session && (session.role === 'donor' || session.role === 'admin');

  const loadData = useCallback(async () => {
    if (!canAccess || !session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [meRes, invRes, lbRes] = await Promise.all([
        apiFetch<DonorMeResponse>('/donors/me', {}, session),
        apiFetch<{ invitations: DonorInvitation[] }>('/matching/my-invitations', {}, session),
        apiFetch<{ leaderboard: LeaderboardEntry[] }>('/donors/leaderboard', {}, session),
      ]);
      setProfile(meRes);
      setInvitations(invRes.invitations);
      setLeaderboard(lbRes.leaderboard);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Unable to Load Donor Data',
        description: err instanceof Error ? err.message : 'Ensure FastAPI is running on :8000',
      });
    } finally {
      setLoading(false);
    }
  }, [canAccess, pushToast, session]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateDonor = async (patch: Record<string, unknown>, toastTitle: string) => {
    if (!session) return;
    setSaving(true);
    try {
      await apiFetch(
        '/donors/me',
        { method: 'PUT', body: JSON.stringify(patch) },
        session
      );
      pushToast({ type: 'success', title: toastTitle });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update Failed',
        description: err instanceof Error ? err.message : 'Error updating profile',
      });
    } finally {
      setSaving(false);
    }
  };

  const respondInvitation = async (matchId: string, consent: 'accepted' | 'declined') => {
    if (!session) return;
    try {
      await apiFetch(
        `/matching/${matchId}/respond`,
        { method: 'POST', body: JSON.stringify({ consent_status: consent }) },
        session
      );
      pushToast({
        type: consent === 'accepted' ? 'success' : 'info',
        title: consent === 'accepted' ? 'Emergency Match Accepted' : 'Invitation Declined',
        description:
          consent === 'accepted'
            ? 'Your contact details have been shared with the hospital requester.'
            : 'Thank you for responding promptly.',
      });
      await Promise.all([loadData(), refreshNotifications()]);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Response Failed',
        description: err instanceof Error ? err.message : 'Could not submit response',
      });
    }
  };

  return (
    <DashboardShell
      title="Donor Command Portal"
      subtitle="Manage emergency availability, consent-first match invitations, QR ID card, and donation impact"
    >
      {!canAccess ? (
        <GlassCard className="mx-auto max-w-xl text-center">
          <HeartHandshake className="mx-auto h-10 w-10 text-cyan-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Donor Role Session Required</h2>
          <p className="mt-1 text-xs text-slate-400">
            Sign in with a donor account or switch to the local Demo Donor account to manage availability and invitations.
          </p>
          <button
            type="button"
            onClick={() => loginAsDemo('donor')}
            className="mt-4 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            Activate Demo Donor (Aarav Deshmukh • O-)
          </button>
        </GlassCard>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Medical Disclaimer */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              {profile?.eligibility_notice ||
                'Cooldown tracking is a reminder only. Medical eligibility MUST be confirmed on-site by authorized blood bank personnel before every donation.'}
            </span>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <GlassCard>
              <p className="text-xs text-slate-400">Blood Group &amp; Status</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-2xl font-extrabold text-red-400">{profile?.blood_group}</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void updateDonor(
                      { is_available: !profile?.is_available },
                      profile?.is_available ? 'Marked Unavailable' : 'Marked Available for SOS'
                    )
                  }
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    profile?.is_available
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {profile?.is_available ? 'Available for SOS' : 'Paused'}
                </button>
              </div>
            </GlassCard>

            <GlassCard>
              <p className="text-xs text-slate-400">Completed Donations</p>
              <p className="mt-2 text-2xl font-extrabold tabular-nums text-white">
                {profile?.total_donations ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Est. Next 90d Interval: {profile?.next_interval_reminder_date || 'Eligible Now'}
              </p>
            </GlassCard>

            <GlassCard>
              <p className="text-xs text-slate-400">LifeLink Impact Points</p>
              <p className="mt-2 text-2xl font-extrabold tabular-nums text-cyan-300">
                {profile?.points ?? 0} pts
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {profile?.badges.length ?? 0} milestone badges earned
              </p>
            </GlassCard>

            <GlassCard>
              <p className="text-xs text-slate-400">On-Site Medical Clearance</p>
              <div className="mt-2 flex items-center gap-2">
                <ShieldCheck
                  className={`h-5 w-5 ${
                    profile?.medical_eligibility_confirmed ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                />
                <span className="text-sm font-bold text-white">
                  {profile?.medical_eligibility_confirmed ? 'Cleared by Staff' : 'Pending Checkup'}
                </span>
              </div>
              <Link
                href="/camps"
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:underline"
              >
                <CalendarHeart className="h-3.5 w-3.5" /> Book a Donation Camp
              </Link>
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Emergency Match Invitations */}
            <GlassCard className="lg:col-span-7">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Radio className="h-5 w-5 text-red-400" />
                  <h2 className="text-base font-bold text-white">Emergency Match Invitations</h2>
                </div>
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
                  {invitations.length} total
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Your phone number remains masked until you explicitly click Accept.
              </p>

              <div className="mt-4 space-y-3">
                {invitations.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
                    No active emergency match invitations right now. Keep availability enabled to help nearby trauma requests.
                  </div>
                ) : (
                  invitations.map((inv) => (
                    <div
                      key={inv.match_id}
                      className="rounded-xl border border-slate-800 bg-slate-900/75 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-red-600/20 px-2 py-0.5 text-xs font-bold text-red-300">
                              {inv.blood_group} • {inv.units_needed}u
                            </span>
                            <span className="text-xs font-bold text-amber-300">{inv.urgency}</span>
                            <span className="text-xs text-cyan-300 tabular-nums">
                              {inv.distance_km} km • Score {inv.match_score}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm font-bold text-white">{inv.hospital_name}</p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                            inv.consent_status === 'accepted'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : inv.consent_status === 'declined'
                                ? 'bg-slate-700 text-slate-400'
                                : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {inv.consent_status}
                        </span>
                      </div>

                      {inv.explanation?.reasons && (
                        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-400">
                          {inv.explanation.reasons.map((r) => (
                            <li key={r}>{r}</li>
                          ))}
                        </ul>
                      )}

                      {inv.consent_status === 'pending' && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void respondInvitation(inv.match_id, 'accepted')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Accept &amp; Share Contact
                          </button>
                          <button
                            type="button"
                            onClick={() => void respondInvitation(inv.match_id, 'declined')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Decline
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </GlassCard>

            {/* Digital QR Card + Privacy Settings */}
            <div className="space-y-6 lg:col-span-5">
              <GlassCard>
                <div className="flex items-center gap-2 text-cyan-300">
                  <QrCode className="h-5 w-5" />
                  <h2 className="text-base font-bold text-white">Digital Donor ID Card</h2>
                </div>
                <div className="mt-4 flex items-center gap-4 rounded-xl border border-cyan-500/20 bg-slate-900/80 p-4">
                  <div className="rounded-xl bg-white p-2.5">
                    <QRCodeSVG
                      value={`LIFELINK-DONOR|${profile?.qr_token || 'PENDING'}|${profile?.blood_group || 'O+'}`}
                      size={92}
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-white">{profile?.full_name}</p>
                    <p className="text-xs font-bold text-red-400">Group: {profile?.blood_group}</p>
                    <p className="font-mono text-[11px] text-cyan-300">{profile?.qr_token}</p>
                    <p className="text-[10px] text-slate-400">
                      Present at blood banks or donation camps for instant check-in.
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-bold text-slate-300">Badges Earned</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {profile?.badges.map((b) => (
                      <span
                        key={b}
                        className="inline-flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200"
                      >
                        <Award className="h-3 w-3" /> {b}
                      </span>
                    ))}
                  </div>
                </div>
              </GlassCard>

              <GlassCard>
                <h2 className="text-base font-bold text-white">Privacy &amp; Alert Preferences</h2>
                <div className="mt-3 space-y-2.5 text-xs">
                  <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                    <span className="text-slate-200">Show my name on Donor Leaderboard</span>
                    <input
                      type="checkbox"
                      checked={Boolean(profile?.privacy_settings?.show_on_leaderboard ?? true)}
                      onChange={(e) =>
                        void updateDonor(
                          {
                            privacy_settings: {
                              ...profile?.privacy_settings,
                              show_on_leaderboard: e.target.checked,
                            },
                          },
                          'Leaderboard privacy updated'
                        )
                      }
                      className="h-4 w-4 accent-cyan-500"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                    <span className="text-slate-200">Preferred Alert Channel</span>
                    <select
                      value={profile?.preferred_channel || 'in_app'}
                      onChange={(e) =>
                        void updateDonor(
                          { preferred_channel: e.target.value },
                          'Alert channel updated'
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-semibold text-cyan-300"
                    >
                      <option value="all">All Channels</option>
                      <option value="in_app">In-App Only</option>
                      <option value="push">Push</option>
                      <option value="email">Email</option>
                    </select>
                  </label>
                </div>
              </GlassCard>
            </div>
          </div>

          {/* Leaderboard & History */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassCard className="lg:col-span-7">
              <div className="flex items-center gap-2 text-amber-300">
                <Trophy className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">Community Donor Leaderboard</h2>
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Rank</th>
                      <th className="py-2 pr-3">Donor</th>
                      <th className="py-2 pr-3">Group</th>
                      <th className="py-2 pr-3">Donations</th>
                      <th className="py-2">Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((row) => (
                      <tr key={row.rank} className="border-b border-slate-800/60 text-slate-200">
                        <td className="py-2 pr-3 font-bold text-cyan-300">#{row.rank}</td>
                        <td className="py-2 pr-3 font-semibold">{row.display_name}</td>
                        <td className="py-2 pr-3 font-bold text-red-400">{row.blood_group}</td>
                        <td className="py-2 pr-3 tabular-nums">{row.total_donations}</td>
                        <td className="py-2 font-bold tabular-nums text-emerald-300">{row.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-5">
              <h2 className="text-base font-bold text-white">Donation History</h2>
              <div className="mt-3 space-y-2">
                {!profile?.history?.length ? (
                  <p className="text-xs text-slate-400">
                    No completed donations logged in this cycle yet. Check in at a camp or blood bank to log your contribution.
                  </p>
                ) : (
                  profile.history.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">{h.donation_date}</p>
                        <p className="text-[11px] text-slate-400">
                          {h.units_donated} unit(s) • {h.medically_cleared ? 'Medically Cleared' : 'Recorded'}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                        Verified
                      </span>
                    </div>
                  ))
                )}
              </div>
            </GlassCard>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
