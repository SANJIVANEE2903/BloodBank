'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, FileLock2, Plus, ShieldCheck, UserPlus, Users, X } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { EmptyState, ErrorState, GlassCard, SkeletonCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';

interface FamilyCircleItem {
  id: string;
  name: string;
  patient_profile_id: string;
  coordinator_profile_id: string | null;
  request: {
    id: string;
    patient_name: string;
    blood_group: string;
    status: string;
    hospital_name: string;
    urgency: string;
  } | null;
  members: {
    id: string;
    member_name: string;
    invited_email: string;
    relationship: string;
    is_coordinator: boolean;
    consent_status: 'invited' | 'accepted' | 'revoked';
    can_view_documents: boolean;
  }[];
  shared_documents: { permission_id: string; document_id: string; mime_type: string; verified: boolean }[];
}

export default function FamilyControlRoomPage() {
  const { session, loginAsDemo, pushToast } = useLifeLink();
  const [circles, setCircles] = useState<FamilyCircleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [circleName, setCircleName] = useState('');
  const [inviteForm, setInviteForm] = useState({ circleId: '', email: '', name: '', relationship: 'Sibling', isCoordinator: false });

  const loadCircles = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ circles: FamilyCircleItem[] }>('/family/circles');
      setCircles(res.circles);
      if (res.circles[0] && !inviteForm.circleId) {
        setInviteForm((f) => ({ ...f, circleId: res.circles[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Family Control Room');
    } finally {
      setLoading(false);
    }
  }, [session, inviteForm.circleId]);

  useEffect(() => {
    loadCircles();
  }, [loadCircles]);

  async function createCircle(e: React.FormEvent) {
    e.preventDefault();
    if (!circleName.trim()) return;
    try {
      await apiFetch('/family/circles', { method: 'POST', body: JSON.stringify({ name: circleName.trim() }) });
      setCircleName('');
      pushToast({ type: 'success', title: 'Family Control Room created' });
      loadCircles();
    } catch (err) {
      pushToast({ type: 'error', title: 'Failed to create circle', description: err instanceof Error ? err.message : undefined });
    }
  }

  async function inviteMember(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteForm.circleId || !inviteForm.email || !inviteForm.name) return;
    try {
      await apiFetch(`/family/circles/${inviteForm.circleId}/invite`, {
        method: 'POST',
        body: JSON.stringify({
          invited_email: inviteForm.email,
          member_name: inviteForm.name,
          relationship: inviteForm.relationship,
          is_coordinator: inviteForm.isCoordinator,
          can_view_documents: false,
        }),
      });
      setInviteForm((f) => ({ ...f, email: '', name: '' }));
      pushToast({ type: 'success', title: 'Family member invited (awaiting consent)' });
      loadCircles();
    } catch (err) {
      pushToast({ type: 'error', title: 'Invite failed', description: err instanceof Error ? err.message : undefined });
    }
  }

  async function respondConsent(memberId: string, consent_status: 'accepted' | 'revoked') {
    try {
      await apiFetch(`/family/members/${memberId}/consent`, {
        method: 'PATCH',
        body: JSON.stringify({ consent_status }),
      });
      pushToast({ type: 'info', title: `Consent updated: ${consent_status}` });
      loadCircles();
    } catch (err) {
      pushToast({ type: 'error', title: 'Consent update failed', description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <DashboardShell title="Family Emergency Control Room" subtitle="Consent-scoped care circles, coordinator assignment & permissioned document sharing">
      {!session ? (
        <GlassCard className="max-w-lg">
          <h2 className="text-base font-bold">Sign In Required</h2>
          <p className="mt-1 text-xs text-[#91A4BB]">Sensitive patient data is protected by explicit consent and access control.</p>
          <button type="button" onClick={() => loginAsDemo('patient')} className="mt-4 rounded-xl bg-[#16C7E8] px-4 py-2 text-xs font-semibold text-[#0B1220]">
            Quick-Login as Demo Patient
          </button>
        </GlassCard>
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-2"><SkeletonCard /><SkeletonCard /></div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadCircles} />
      ) : (
        <div className="space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-[#16C7E8]/25 bg-[#16C7E8]/10 p-4 text-xs">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#16C7E8]" />
            <p className="text-[#F5F8FC]">
              <strong>Privacy & Consent Safeguard:</strong> Invited family members cannot view medical documents unless they accept consent and the patient owner explicitly grants document permission.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <GlassCard>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Plus className="h-4 w-4 text-[#16C7E8]" /> Create Care Circle</h2>
              <form onSubmit={createCircle} className="flex gap-2">
                <input
                  type="text"
                  aria-label="Care circle name"
                  value={circleName}
                  onChange={(e) => setCircleName(e.target.value)}
                  placeholder="e.g. Kulkarni Emergency Care Circle"
                  className="flex-1 rounded-xl border border-[#16C7E8]/20 bg-[#0B1220] px-3 py-2 text-xs"
                />
                <button type="submit" className="rounded-xl bg-[#16C7E8] px-4 py-2 text-xs font-semibold text-[#0B1220]">
                  Create
                </button>
              </form>
            </GlassCard>

            <GlassCard>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><UserPlus className="h-4 w-4 text-[#16C7E8]" /> Invite Family Member / Coordinator</h2>
              <form onSubmit={inviteMember} className="grid gap-2 sm:grid-cols-2">
                <select
                  aria-label="Select care circle"
                  value={inviteForm.circleId}
                  onChange={(e) => setInviteForm((f) => ({ ...f, circleId: e.target.value }))}
                  className="rounded-xl border border-[#16C7E8]/20 bg-[#0B1220] px-3 py-2 text-xs sm:col-span-2"
                >
                  <option value="">Select care circle...</option>
                  {circles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input
                  type="text"
                  aria-label="Member name"
                  value={inviteForm.name}
                  onChange={(e) => setInviteForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Member full name"
                  className="rounded-xl border border-[#16C7E8]/20 bg-[#0B1220] px-3 py-2 text-xs"
                />
                <input
                  type="email"
                  aria-label="Member email"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="Email address"
                  className="rounded-xl border border-[#16C7E8]/20 bg-[#0B1220] px-3 py-2 text-xs"
                />
                <label className="flex items-center gap-2 text-xs text-[#91A4BB]">
                  <input
                    type="checkbox"
                    checked={inviteForm.isCoordinator}
                    onChange={(e) => setInviteForm((f) => ({ ...f, isCoordinator: e.target.checked }))}
                  />
                  Assign as Family Coordinator
                </label>
                <button type="submit" className="rounded-xl bg-[#20C997] px-4 py-2 text-xs font-semibold text-[#0B1220]">
                  Send Consent Invite
                </button>
              </form>
            </GlassCard>
          </div>

          {circles.length === 0 ? (
            <EmptyState title="No care circles yet" description="Create a Family Control Room above to coordinate with relatives." />
          ) : (
            <div className="space-y-4">
              {circles.map((c) => (
                <GlassCard key={c.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-base font-bold"><Users className="h-4 w-4 text-[#16C7E8]" /> {c.name}</h3>
                    {c.request && (
                      <span className="rounded-full bg-[#F04452]/20 px-3 py-1 text-xs font-semibold text-[#F04452]">
                        {c.request.blood_group} · {c.request.status}
                      </span>
                    )}
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {c.members.map((m) => (
                      <div key={m.id} className="flex items-center justify-between rounded-xl border border-[#16C7E8]/15 bg-[#0B1220]/70 p-3 text-xs">
                        <div>
                          <p className="font-semibold">{m.member_name} {m.is_coordinator && <span className="text-[#16C7E8]">(Coordinator)</span>}</p>
                          <p className="text-[11px] text-[#91A4BB]">{m.invited_email} · {m.relationship} · Consent: {m.consent_status}</p>
                        </div>
                        <div className="flex gap-1.5">
                          {m.consent_status !== 'accepted' && (
                            <button type="button" aria-label="Accept consent" onClick={() => respondConsent(m.id, 'accepted')} className="rounded-lg bg-[#20C997]/20 p-1.5 text-[#20C997]">
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {m.consent_status !== 'revoked' && (
                            <button type="button" aria-label="Revoke consent" onClick={() => respondConsent(m.id, 'revoked')} className="rounded-lg bg-[#F04452]/20 p-1.5 text-[#F04452]">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-xs text-[#91A4BB]">
                    <FileLock2 className="h-4 w-4 text-[#16C7E8]" />
                    <span>Shared permissioned documents: {c.shared_documents.length}</span>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
