'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Award, Download, HeartPulse, ShieldCheck, Users } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { EmptyState, ErrorState, GlassCard, SkeletonCard, StatCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';

interface MyImpactData {
  total_donations: number;
  estimated_lives_impacted: number;
  volunteer_hours: number;
  volunteer_tasks_completed: number;
  cooldown_satisfied: boolean;
  next_eligible_date: string | null;
  medical_safeguard_notice: string;
  badges: { id: string; badge_code: string; title: string; description: string; awarded_at: string }[];
  certificates: { id: string; certificate_code: string; category: string; title: string; issued_at: string }[];
}

interface CommunityImpactData {
  total_verified_donations: number;
  estimated_lives_impacted: number;
  total_volunteer_hours: number;
  active_donors: number;
  certificates_issued: number;
  medical_safeguard_notice: string;
}

export default function ImpactPage() {
  const { session, loginAsDemo, pushToast } = useLifeLink();
  const [myImpact, setMyImpact] = useState<MyImpactData | null>(null);
  const [community, setCommunity] = useState<CommunityImpactData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadImpact = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const comm = await apiFetch<CommunityImpactData>('/impact/community');
      setCommunity(comm);
      if (session) {
        const mine = await apiFetch<MyImpactData>('/impact/me');
        setMyImpact(mine);
      } else {
        setMyImpact(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load impact data');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadImpact();
  }, [loadImpact]);

  function downloadCertificateSvg(cert: { certificate_code: string; title: string; category: string; issued_at: string }) {
    const holder = session?.full_name || 'LifeLink AI Contributor';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="560" viewBox="0 0 900 560">
      <rect width="900" height="560" fill="#0B1220"/>
      <rect x="24" y="24" width="852" height="512" rx="24" fill="#101B2D" stroke="#16C7E8" stroke-width="2"/>
      <text x="450" y="95" text-anchor="middle" fill="#16C7E8" font-family="Arial, sans-serif" font-size="18" font-weight="bold">LIFELINK AI · VERIFIED RECOGNITION CERTIFICATE</text>
      <text x="450" y="165" text-anchor="middle" fill="#F5F8FC" font-family="Arial, sans-serif" font-size="34" font-weight="bold">${holder}</text>
      <text x="450" y="230" text-anchor="middle" fill="#91A4BB" font-family="Arial, sans-serif" font-size="18">Awarded for: ${cert.title}</text>
      <text x="450" y="285" text-anchor="middle" fill="#20C997" font-family="Arial, sans-serif" font-size="16">Category: ${cert.category.toUpperCase()} · Code: ${cert.certificate_code}</text>
      <text x="450" y="345" text-anchor="middle" fill="#91A4BB" font-family="Arial, sans-serif" font-size="14">Issued on ${new Date(cert.issued_at).toLocaleDateString()}</text>
      <text x="450" y="470" text-anchor="middle" fill="#91A4BB" font-family="Arial, sans-serif" font-size="12">Issued in accordance with clinical cooldown &amp; safety guidelines.</text>
    </svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cert.certificate_code}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ type: 'success', title: 'Certificate downloaded', description: `${cert.certificate_code}.svg` });
  }

  return (
    <DashboardShell title="Life Impact & Recognition" subtitle="Verified donation milestones, volunteer achievement badges & downloadable certificates">
      {loading ? (
        <div className="grid gap-4 md:grid-cols-3"><SkeletonCard /><SkeletonCard /><SkeletonCard /></div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadImpact} />
      ) : (
        <div className="space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-[#20C997]/30 bg-[#20C997]/10 p-4 text-xs">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#20C997]" />
            <p className="text-[#F5F8FC]">
              <strong>Medical Safety Policy:</strong> {myImpact?.medical_safeguard_notice || community?.medical_safeguard_notice}
            </p>
          </div>

          {community && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Community Verified Donations" value={community.total_verified_donations} icon={<HeartPulse className="h-4 w-4" />} tone="red" />
              <StatCard label="Estimated Lives Impacted" value={community.estimated_lives_impacted} icon={<Users className="h-4 w-4" />} tone="emerald" />
              <StatCard label="Verified Volunteer Hours" value={community.total_volunteer_hours} icon={<Award className="h-4 w-4" />} tone="cyan" />
              <StatCard label="Certificates Issued" value={community.certificates_issued} icon={<Award className="h-4 w-4" />} tone="amber" />
            </div>
          )}

          {!session ? (
            <GlassCard className="max-w-lg">
              <h2 className="text-base font-bold">View Your Personal Contribution Dashboard</h2>
              <p className="mt-1 text-xs text-[#91A4BB]">Sign in as a Donor or Volunteer to view your badges and download verified certificates.</p>
              <button type="button" onClick={() => loginAsDemo('donor')} className="mt-4 rounded-xl bg-[#16C7E8] px-4 py-2 text-xs font-semibold text-[#0B1220]">
                Quick-Login as Demo Donor
              </button>
            </GlassCard>
          ) : myImpact ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <GlassCard>
                <h2 className="mb-3 text-sm font-bold">Personal Contribution & Cooldown Status</h2>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/70 p-3">
                    <p className="text-[#91A4BB]">My Donations</p>
                    <p className="tabular-nums mt-1 text-xl font-bold text-[#16C7E8]">{myImpact.total_donations}</p>
                  </div>
                  <div className="rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/70 p-3">
                    <p className="text-[#91A4BB]">Cooldown Safe</p>
                    <p className={`mt-1 text-sm font-bold ${myImpact.cooldown_satisfied ? 'text-[#20C997]' : 'text-amber-300'}`}>
                      {myImpact.cooldown_satisfied ? 'Eligible' : `Wait until ${myImpact.next_eligible_date}`}
                    </p>
                  </div>
                </div>
                <h3 className="mt-4 mb-2 text-xs font-semibold text-[#91A4BB]">Achievement Badges</h3>
                {myImpact.badges.length === 0 ? (
                  <EmptyState title="No badges earned yet" description="Complete verified donations or volunteer tasks to unlock milestones." />
                ) : (
                  <div className="space-y-2">
                    {myImpact.badges.map((b) => (
                      <div key={b.id} className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                        <p className="font-semibold text-amber-200">{b.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#91A4BB]">{b.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>

              <GlassCard>
                <h2 className="mb-3 text-sm font-bold">Downloadable Verified Certificates</h2>
                {myImpact.certificates.length === 0 ? (
                  <EmptyState title="No certificates issued yet" description="Check in at a donation camp or complete a verified volunteer task to receive a certificate." />
                ) : (
                  <div className="space-y-2.5">
                    {myImpact.certificates.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/70 p-3 text-xs">
                        <div>
                          <p className="font-semibold">{c.title}</p>
                          <p className="text-[11px] text-[#91A4BB]">{c.certificate_code} · {new Date(c.issued_at).toLocaleDateString()}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadCertificateSvg(c)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#16C7E8] px-3 py-1.5 text-[11px] font-semibold text-[#0B1220]"
                        >
                          <Download className="h-3.5 w-3.5" /> Download
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            </div>
          ) : null}
        </div>
      )}
    </DashboardShell>
  );
}
