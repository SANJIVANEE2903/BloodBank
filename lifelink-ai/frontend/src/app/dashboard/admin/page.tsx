'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  FileText,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { DemandForecastChart } from '@/components/charts/DemandCharts';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { GlassCard, SkeletonCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';
import type { BloodGroup, DemandForecastResponse, FraudAlertItem } from '@/types';

interface AdminOverviewResponse {
  kpis: {
    total_users: number;
    active_donors: number;
    verified_hospitals: number;
    verified_blood_banks: number;
    pending_verifications: number;
    total_requests: number;
    emergency_sos_requests: number;
    completed_requests: number;
    suspicious_alerts_pending: number;
    total_blood_units_available: number;
  };
  pending_hospitals: {
    id: string;
    type: 'hospital';
    name: string;
    license_number: string;
    district: string;
    verification_status: string;
  }[];
  pending_blood_banks: {
    id: string;
    type: 'blood_bank';
    name: string;
    license_number: string;
    district: string;
    verification_status: string;
  }[];
}

interface AuditLogRow {
  id: string;
  actor_profile_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

interface DocumentQueueRow {
  ocr_id: string;
  document_id: string;
  request_id: string | null;
  mime_type: string;
  file_hash: string;
  duplicate_count: number;
  verified: boolean;
  extracted_text: string;
  ocr_confidence: number;
  ocr_engine: string;
  review_status: 'pending_review' | 'approved' | 'rejected';
  review_notes: string | null;
  created_at: string;
}

export default function AdminCommandDashboardPage() {
  const { session, loginAsDemo, pushToast } = useLifeLink();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [fraudAlerts, setFraudAlerts] = useState<FraudAlertItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [forecast, setForecast] = useState<DemandForecastResponse | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [docQueue, setDocQueue] = useState<DocumentQueueRow[]>([]);
  const [docNotes, setDocNotes] = useState<Record<string, string>>({});
  const [fcDistrict, setFcDistrict] = useState('Pune');
  const [fcGroup, setFcGroup] = useState<BloodGroup>('O+');
  const [loading, setLoading] = useState(true);

  const canAccess = session && session.role === 'admin';

  const loadData = useCallback(async () => {
    if (!canAccess || !session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [ovRes, fraudRes, auditRes, fcRes, docRes] = await Promise.all([
        apiFetch<AdminOverviewResponse>('/admin/overview', {}, session),
        apiFetch<{ alerts: FraudAlertItem[] }>('/fraud/alerts', {}, session),
        apiFetch<{ audit_logs: AuditLogRow[] }>('/admin/audit-logs', {}, session),
        apiFetch<DemandForecastResponse>(
          `/analytics/demand/forecast?district=${encodeURIComponent(fcDistrict)}&blood_group=${encodeURIComponent(fcGroup)}&horizon=weekly`
        ),
        apiFetch<{ documents: DocumentQueueRow[] }>('/documents/queue', {}, session),
      ]);
      setOverview(ovRes);
      setFraudAlerts(fraudRes.alerts);
      setAuditLogs(auditRes.audit_logs);
      setForecast(fcRes);
      setDocQueue(docRes.documents);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Admin Command Load Error',
        description: err instanceof Error ? err.message : 'Ensure FastAPI is running on :8000',
      });
    } finally {
      setLoading(false);
    }
  }, [canAccess, fcDistrict, fcGroup, pushToast, session]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleVerifyFacility = async (
    facilityType: 'hospital' | 'blood_bank',
    facilityId: string,
    status: 'verified' | 'rejected'
  ) => {
    if (!session) return;
    try {
      await apiFetch(
        `/admin/facilities/${facilityType}/${facilityId}/verify`,
        { method: 'PATCH', body: JSON.stringify({ verification_status: status }) },
        session
      );
      pushToast({
        type: status === 'verified' ? 'success' : 'info',
        title: `Facility Marked ${status.toUpperCase()}`,
      });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Verification Update Failed',
        description: err instanceof Error ? err.message : 'Error updating facility',
      });
    }
  };

  const handleReviewFraud = async (
    alertId: string,
    decision: 'cleared_genuine' | 'confirmed_fraud'
  ) => {
    if (!session) return;
    const notes = (reviewNotes[alertId] || '').trim() || `Reviewed as ${decision} by admin`;
    try {
      await apiFetch(
        `/fraud/alerts/${alertId}/review`,
        {
          method: 'PATCH',
          body: JSON.stringify({ review_status: decision, review_notes: notes }),
        },
        session
      );
      pushToast({
        type: decision === 'cleared_genuine' ? 'success' : 'info',
        title: `Fraud Alert ${decision === 'cleared_genuine' ? 'Cleared' : 'Confirmed'}`,
      });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Fraud Review Failed',
        description: err instanceof Error ? err.message : 'Review notes must be at least 3 characters',
      });
    }
  };

  const handleReviewDocument = async (documentId: string, decision: 'approved' | 'rejected') => {
    if (!session) return;
    const notes = (docNotes[documentId] || '').trim() || `Document ${decision} by admin`;
    try {
      await apiFetch(
        `/documents/${documentId}/review`,
        { method: 'PATCH', body: JSON.stringify({ review_status: decision, review_notes: notes }) },
        session
      );
      pushToast({ type: decision === 'approved' ? 'success' : 'info', title: `Document ${decision}` });
      await loadData();
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Document Review Failed',
        description: err instanceof Error ? err.message : 'Review notes required',
      });
    }
  };

  return (
    <DashboardShell
      title="SBTC Admin Command Center"
      subtitle="Verify facility licenses, review Isolation Forest fraud alerts, benchmark demand ML, and inspect audit logs"
    >
      {!canAccess ? (
        <GlassCard className="mx-auto max-w-xl text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-cyan-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Administrator Session Required</h2>
          <p className="mt-1 text-xs text-slate-400">
            Activate the Demo Admin account (Dr. Arvind Mehta) to verify facilities, review anomaly alerts, and audit system events.
          </p>
          <button
            type="button"
            onClick={() => loginAsDemo('admin')}
            className="mt-4 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            Activate Demo Admin (Dr. Arvind Mehta)
          </button>
        </GlassCard>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPIs */}
          {overview && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <GlassCard>
                <p className="text-xs text-slate-400">Active Donors</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-cyan-300">
                  {overview.kpis.active_donors}
                </p>
                <p className="text-[11px] text-slate-500">{overview.kpis.total_users} total profiles</p>
              </GlassCard>
              <GlassCard>
                <p className="text-xs text-slate-400">Verified Facilities</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-300">
                  {overview.kpis.verified_hospitals + overview.kpis.verified_blood_banks}
                </p>
                <p className="text-[11px] text-slate-500">
                  {overview.kpis.pending_verifications} pending verification
                </p>
              </GlassCard>
              <GlassCard>
                <p className="text-xs text-slate-400">Emergency SOS</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-red-400">
                  {overview.kpis.emergency_sos_requests}
                </p>
                <p className="text-[11px] text-slate-500">
                  {overview.kpis.completed_requests}/{overview.kpis.total_requests} completed
                </p>
              </GlassCard>
              <GlassCard>
                <p className="text-xs text-slate-400">Grid Blood Stock</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-white">
                  {overview.kpis.total_blood_units_available}u
                </p>
                <p className="text-[11px] text-slate-500">Available across verified banks</p>
              </GlassCard>
              <GlassCard>
                <p className="text-xs text-slate-400">Fraud Review Queue</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-300">
                  {overview.kpis.suspicious_alerts_pending}
                </p>
                <p className="text-[11px] text-slate-500">Human verification required</p>
              </GlassCard>
            </div>
          )}

          {/* Facility Verification + Fraud Review */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <GlassCard className="space-y-4 lg:col-span-6">
              <div className="flex items-center gap-2 text-cyan-300">
                <Building2 className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">Facility License Verification</h2>
              </div>

              <div className="space-y-2.5">
                {[...(overview?.pending_hospitals || []), ...(overview?.pending_blood_banks || [])].map((f) => (
                  <div
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/75 p-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                          {f.type.replace('_', ' ')}
                        </span>
                        <span className="font-bold text-white">{f.name}</span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-slate-400">
                        {f.license_number} • {f.district}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                          f.verification_status === 'verified'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : f.verification_status === 'rejected'
                              ? 'bg-red-500/20 text-red-300'
                              : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {f.verification_status}
                      </span>
                      {f.verification_status !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => void handleVerifyFacility(f.type, f.id, 'verified')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Verify
                        </button>
                      )}
                      {f.verification_status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => void handleVerifyFacility(f.type, f.id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 px-2.5 py-1 text-[11px] font-bold text-red-300"
                        >
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            <GlassCard className="space-y-4 lg:col-span-6">
              <div className="flex items-center gap-2 text-amber-300">
                <ShieldAlert className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">Fraud &amp; Anomaly Review Queue</h2>
              </div>
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                Safety Guarantee: Urgent requests are NEVER auto-rejected by ML. Alerts stay queued here for human review.
              </p>

              {fraudAlerts.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
                  No suspicious request patterns flagged yet. High-frequency bursts or duplicate document SHA-256 hashes appear here automatically.
                </div>
              ) : (
                <div className="space-y-3">
                  {fraudAlerts.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">
                          {a.patient_name} ({a.blood_group}) — {a.hospital_name}
                        </span>
                        <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 font-bold tabular-nums text-red-300">
                          Risk {a.risk_score}/100
                        </span>
                      </div>
                      <ul className="list-disc pl-4 text-[11px] text-amber-200">
                        {a.reason_codes.map((rc) => (
                          <li key={rc}>{rc}</li>
                        ))}
                      </ul>
                      {a.review_status === 'pending_review' ? (
                        <div className="space-y-2 pt-1">
                          <input
                            type="text"
                            value={reviewNotes[a.id] || ''}
                            onChange={(e) =>
                              setReviewNotes((prev) => ({ ...prev, [a.id]: e.target.value }))
                            }
                            placeholder="Enter verification note..."
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => void handleReviewFraud(a.id, 'cleared_genuine')}
                              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-slate-950"
                            >
                              Clear as Genuine
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReviewFraud(a.id, 'confirmed_fraud')}
                              className="rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-bold text-white"
                            >
                              Confirm Fraud &amp; Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-emerald-300">
                          Decision: <strong className="uppercase">{a.review_status}</strong> — {a.review_notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>

          {/* Demand Forecasting & Benchmark */}
          <GlassCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-cyan-300">
                <TrendingUp className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">
                  ML Demand Forecasting &amp; Model Benchmarks
                </h2>
              </div>
              <div className="flex gap-2">
                <select
                  value={fcDistrict}
                  onChange={(e) => setFcDistrict(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                >
                  <option value="Pune">Pune</option>
                  <option value="Mumbai">Mumbai</option>
                  <option value="Nagpur">Nagpur</option>
                </select>
                <select
                  value={fcGroup}
                  onChange={(e) => setFcGroup(e.target.value as BloodGroup)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                >
                  {(['O+', 'O-', 'A+', 'B+', 'AB+', 'A-', 'B-', 'AB-'] as BloodGroup[]).map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
            </div>
            {forecast && <DemandForecastChart data={forecast} />}
          </GlassCard>

          {/* Document OCR & Human Verification Queue */}
          <GlassCard className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan-300">
                <FileText className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">Intelligent Document Processing &amp; Verification Queue</h2>
              </div>
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                Never Auto-Approved by OCR/AI
              </span>
            </div>
            {docQueue.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-center text-xs text-slate-400">
                No uploaded medical documents awaiting review.
              </p>
            ) : (
              <div className="space-y-3">
                {docQueue.map((d) => (
                  <div key={d.ocr_id} className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white">
                        Doc {d.document_id.slice(0, 8)} · {d.mime_type} (OCR {Math.round(d.ocr_confidence * 100)}%)
                      </span>
                      <div className="flex items-center gap-2">
                        {d.duplicate_count > 1 && (
                          <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-300">
                            Duplicate Hash ({d.duplicate_count}x)
                          </span>
                        )}
                        <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                          {d.review_status}
                        </span>
                      </div>
                    </div>
                    <p className="rounded-lg bg-slate-950/70 p-2 font-mono text-[11px] text-slate-300">
                      {d.extracted_text}
                    </p>
                    {d.review_status === 'pending_review' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          aria-label="Document review notes"
                          value={docNotes[d.document_id] || ''}
                          onChange={(e) => setDocNotes((prev) => ({ ...prev, [d.document_id]: e.target.value }))}
                          placeholder="Enter human verification note..."
                          className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => void handleReviewDocument(d.document_id, 'approved')}
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-slate-950"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewDocument(d.document_id, 'rejected')}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Audit Logs */}
          <GlassCard className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan-300">
                <FileText className="h-5 w-5" />
                <h2 className="text-base font-bold text-white">Immutable System Audit Logs</h2>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                <Activity className="h-3.5 w-3.5" /> Latest {auditLogs.length} events
              </span>
            </div>
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-950/95">
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Timestamp</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Entity</th>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2">Metadata</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="border-b border-slate-800/60 text-slate-300">
                      <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2 pr-3 font-bold text-cyan-300">{log.action}</td>
                      <td className="py-2 pr-3">
                        {log.entity_type} {log.entity_id ? `(${log.entity_id.slice(0, 8)})` : ''}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px]">
                        {log.actor_profile_id || 'system'}
                      </td>
                      <td className="py-2 font-mono text-[10px] text-slate-400">
                        {JSON.stringify(log.metadata)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>
      )}
    </DashboardShell>
  );
}
