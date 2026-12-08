'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Bot,
  FileUp,
  Navigation,
  Phone,
  Radio,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { LeafletMap } from '@/components/maps/LeafletMap';
import { GlassCard, SkeletonCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { API_BASE_URL, apiFetch } from '@/lib/api';
import type { BloodRequestItem, NearbyBloodBank } from '@/types';

const LIFECYCLE_STEPS = [
  'Pending Verification',
  'Verified',
  'Matching Donors',
  'Donors Notified',
  'Donor Accepted',
  'Blood Arranged',
  'Completed',
];

export default function PatientDashboardPage() {
  const { session, loginAsDemo, setAssistantOpen, pushToast } = useLifeLink();
  const [requests, setRequests] = useState<BloodRequestItem[]>([]);
  const [banks, setBanks] = useState<NearbyBloodBank[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const canAccess = session && (session.role === 'patient' || session.role === 'admin');

  const loadData = useCallback(async () => {
    if (!canAccess || !session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [reqRes, bankRes] = await Promise.all([
        apiFetch<{ requests: BloodRequestItem[] }>('/requests', {}, session),
        apiFetch<{ blood_banks: NearbyBloodBank[] }>('/blood-banks/nearby'),
      ]);
      setRequests(reqRes.requests);
      setBanks(bankRes.blood_banks);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to Load Patient Portal',
        description: err instanceof Error ? err.message : 'Ensure FastAPI is running on :8000',
      });
    } finally {
      setLoading(false);
    }
  }, [canAccess, pushToast, session]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCancel = async (requestId: string) => {
    if (!session) return;
    try {
      await apiFetch(
        `/requests/${requestId}/status`,
        { method: 'PATCH', body: JSON.stringify({ status: 'Cancelled' }) },
        session
      );
      pushToast({ type: 'info', title: 'Request Cancelled' });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Cancel Failed',
        description: err instanceof Error ? err.message : 'Unable to cancel',
      });
    }
  };

  const handleDocumentUpload = async (requestId: string, file: File | undefined) => {
    if (!file || !session) return;
    setUploadingId(requestId);
    try {
      const form = new FormData();
      form.append('file', file);
      const headers = new Headers();
      if (session.token) {
        headers.set('Authorization', `Bearer ${session.token}`);
      } else {
        headers.set('X-Dev-User-Id', session.profile_id);
        headers.set('X-Dev-Role', session.role);
        headers.set('X-Dev-Email', session.email);
      }
      const res = await fetch(`${API_BASE_URL}/requests/${requestId}/documents`, {
        method: 'POST',
        headers,
        body: form,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || 'Document upload failed');
      }
      const data = (await res.json()) as { file_hash: string; duplicate_detected: boolean };
      pushToast({
        type: data.duplicate_detected ? 'info' : 'success',
        title: data.duplicate_detected ? 'Document Uploaded (Duplicate Hash Flagged)' : 'Medical Document Uploaded',
        description: `SHA-256: ${data.file_hash.slice(0, 14)}...`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Upload Failed',
        description: err instanceof Error ? err.message : 'Allowed: PDF, PNG, JPEG, WEBP (<= 5MB)',
      });
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <DashboardShell
      title="Patient & Family Portal"
      subtitle="Track live emergency request status, upload requisition slips, and locate verified blood banks"
    >
      {!canAccess ? (
        <GlassCard className="mx-auto max-w-xl text-center">
          <Activity className="mx-auto h-10 w-10 text-cyan-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Patient Role Session Required</h2>
          <p className="mt-1 text-xs text-slate-400">
            Activate the Demo Patient session to track SOS broadcasts, matched donor responses, and document uploads.
          </p>
          <button
            type="button"
            onClick={() => loginAsDemo('patient')}
            className="mt-4 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            Activate Demo Patient (Rohan Kulkarni)
          </button>
        </GlassCard>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonCard className="h-48" />
          <SkeletonCard className="h-48" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/emergency/sos"
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-red-600/25 hover:bg-red-500"
              >
                <Radio className="h-4 w-4" /> New 1-Click Emergency SOS
              </Link>
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-slate-900 px-4 py-2.5 text-xs font-bold text-cyan-300 hover:bg-slate-800"
              >
                <Bot className="h-4 w-4" /> Voice / Text AI Triage (EN/HI/MR)
              </button>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:border-cyan-400"
            >
              Refresh Status
            </button>
          </div>

          {/* Active Requests */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-white">Your Blood Requests ({requests.length})</h2>
            {requests.length === 0 ? (
              <GlassCard className="text-center">
                <p className="text-xs text-slate-400">
                  No requests submitted yet. Use Emergency SOS or the AI Assistant to create a blood request.
                </p>
              </GlassCard>
            ) : (
              requests.map((req) => {
                const activeStepIdx = LIFECYCLE_STEPS.indexOf(req.status);
                const isCancelled = req.status === 'Cancelled';
                return (
                  <GlassCard key={req.id} className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-red-600/20 px-2.5 py-0.5 text-xs font-bold text-red-300">
                            {req.blood_group} • {req.component_code} • {req.units_needed}u
                          </span>
                          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                            {req.urgency}
                          </span>
                          {req.is_sos && (
                            <span className="rounded-full bg-red-500/25 px-2 py-0.5 text-[10px] font-extrabold text-red-200">
                              SOS
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-white">
                          {req.patient_name} — {req.hospital_name}
                        </h3>
                        <p className="text-xs text-slate-400">
                          District: {req.district} • Created {new Date(req.created_at).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-slate-800">
                          <FileUp className="h-3.5 w-3.5" />
                          <span>{uploadingId === req.id ? 'Uploading...' : 'Upload Requisition'}</span>
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            className="hidden"
                            onChange={(e) => void handleDocumentUpload(req.id, e.target.files?.[0])}
                          />
                        </label>
                        {!isCancelled && req.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => void handleCancel(req.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-red-500/50 hover:text-red-300"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Cancel
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 8-State Lifecycle Bar */}
                    {isCancelled ? (
                      <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300">
                        Status: Cancelled
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                        {LIFECYCLE_STEPS.map((step, idx) => {
                          const reached = activeStepIdx >= idx;
                          return (
                            <div
                              key={step}
                              className={`rounded-lg border px-2 py-1.5 text-center text-[10px] font-bold ${
                                reached
                                  ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                                  : 'border-slate-800 bg-slate-900/60 text-slate-500'
                              }`}
                            >
                              {step}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Matched Donors (Privacy Protected) */}
                    <div className="border-t border-slate-800 pt-3">
                      <p className="text-xs font-bold text-slate-300">
                        Compatible Donor Matches ({req.matches.length})
                      </p>
                      {req.matches.length === 0 ? (
                        <p className="mt-1 text-[11px] text-slate-400">
                          Awaiting hospital / blood bank Smart Matching run.
                        </p>
                      ) : (
                        <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                          {req.matches.map((m) => (
                            <div
                              key={m.match_id}
                              className="rounded-xl border border-slate-800 bg-slate-900/75 p-3 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-white">{m.donor_label}</span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                                    m.consent_status === 'accepted'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  {m.consent_status}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-slate-400">
                                Group {m.blood_group} • {m.distance_km} km • Match Score {m.match_score}
                              </p>
                              {m.contact_phone ? (
                                <a
                                  href={`tel:${m.contact_phone}`}
                                  className="mt-2 inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300"
                                >
                                  <Phone className="h-3 w-3" /> {m.contact_phone} (Consent Shared)
                                </a>
                              ) : (
                                <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                                  <ShieldCheck className="h-3 w-3 text-cyan-400" /> Contact masked until donor consents
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </GlassCard>
                );
              })
            )}
          </div>

          {/* Nearby Verified Blood Banks */}
          <GlassCard className="space-y-4">
            <h2 className="text-base font-bold text-white">Nearby Verified Blood Banks</h2>
            <LeafletMap
              markers={banks.map((b) => ({
                id: b.id,
                title: b.name,
                subtitle: `${b.distance_km} km • ${b.total_available_units} units available`,
                lat: b.latitude,
                lng: b.longitude,
                kind: 'blood_bank',
              }))}
            />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {banks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {b.name} <span className="text-cyan-400">({b.distance_km} km)</span>
                    </p>
                    <p className="text-slate-400">{b.address}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${b.phone}`}
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-slate-200 hover:border-cyan-400"
                    >
                      <Phone className="h-3.5 w-3.5" />
                    </a>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${b.latitude},${b.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-cyan-500 px-2.5 py-1.5 font-bold text-slate-950"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}
    </DashboardShell>
  );
}
