'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, RefreshCw, Users } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { DataTable } from '@/components/ui/DataTable';
import { ErrorState, GlassCard, SkeletonCard, StatCard } from '@/components/ui/GlassCard';
import { useLifeLink } from '@/context/LifeLinkContext';
import { apiFetch } from '@/lib/api';

interface VolunteerProfileData {
  id: string;
  skills: string[];
  district: string;
  availability_status: 'available' | 'busy' | 'offline';
  verified_hours: number;
  tasks_completed: number;
}

interface VolunteerTaskItem {
  id: string;
  title: string;
  description: string;
  task_type: string;
  district: string;
  status: string;
  verified_hours: number;
  assigned_volunteer_id: string | null;
  created_at: string;
}

export default function VolunteerDashboardPage() {
  const { session, loginAsDemo, pushToast } = useLifeLink();
  const [profile, setProfile] = useState<VolunteerProfileData | null>(null);
  const [tasks, setTasks] = useState<VolunteerTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [skillsInput, setSkillsInput] = useState('First Aid, Camp Coordination');

  const canAccess = session && (session.role === 'volunteer' || session.role === 'admin');

  const loadData = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    setError(null);
    try {
      const [me, taskRes] = await Promise.all([
        apiFetch<VolunteerProfileData>('/volunteers/me'),
        apiFetch<{ tasks: VolunteerTaskItem[] }>('/volunteers/tasks'),
      ]);
      setProfile(me);
      setSkillsInput((me.skills || []).join(', '));
      setTasks(taskRes.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load volunteer portal');
    } finally {
      setLoading(false);
    }
  }, [canAccess]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function updateAvailability(status: 'available' | 'busy' | 'offline') {
    if (!profile) return;
    try {
      await apiFetch('/volunteers/me', {
        method: 'PUT',
        body: JSON.stringify({
          skills: skillsInput.split(',').map((s) => s.trim()).filter(Boolean),
          district: profile.district,
          availability_status: status,
        }),
      });
      pushToast({ type: 'success', title: `Availability set to ${status}` });
      loadData();
    } catch (err) {
      pushToast({ type: 'error', title: 'Update failed', description: err instanceof Error ? err.message : undefined });
    }
  }

  async function claimTask(taskId: string) {
    try {
      await apiFetch(`/volunteers/tasks/${taskId}/claim`, { method: 'POST' });
      pushToast({ type: 'success', title: 'Task claimed' });
      loadData();
    } catch (err) {
      pushToast({ type: 'error', title: 'Could not claim task', description: err instanceof Error ? err.message : undefined });
    }
  }

  return (
    <DashboardShell title="Volunteer Network Portal" subtitle="Emergency assistance, camp support & verified contribution hours">
      {!canAccess ? (
        <GlassCard className="max-w-lg">
          <h2 className="text-base font-bold">Volunteer Access Required</h2>
          <p className="mt-1 text-xs text-[#91A4BB]">Sign in as a Volunteer or Admin to view and claim tasks.</p>
          <button
            type="button"
            onClick={() => loginAsDemo('volunteer')}
            className="mt-4 rounded-xl bg-[#16C7E8] px-4 py-2 text-xs font-semibold text-[#0B1220]"
          >
            Quick-Login as Demo Volunteer
          </button>
        </GlassCard>
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Verified Hours" value={profile?.verified_hours ?? 0} icon={<Clock className="h-4 w-4" />} tone="cyan" />
            <StatCard label="Tasks Completed" value={profile?.tasks_completed ?? 0} icon={<CheckCircle2 className="h-4 w-4" />} tone="emerald" />
            <StatCard label="Open Tasks" value={tasks.filter((t) => t.status === 'open').length} icon={<Users className="h-4 w-4" />} tone="amber" />
            <StatCard label="District" value={profile?.district ?? 'Pune'} icon={<Award className="h-4 w-4" />} tone="cyan" />
          </div>

          <GlassCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold">Volunteer Profile & Availability</h2>
                <p className="text-xs text-[#91A4BB]">Skills: {skillsInput}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(['available', 'busy', 'offline'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateAvailability(st)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize ${
                      profile?.availability_status === st
                        ? 'bg-[#20C997] text-[#0B1220]'
                        : 'border border-[#16C7E8]/20 text-[#91A4BB] hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={loadData}
                  aria-label="Refresh volunteer tasks"
                  className="rounded-xl border border-[#16C7E8]/20 p-2 text-[#16C7E8] hover:bg-[#16C7E8]/10"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </GlassCard>

          <GlassCard>
            <h2 className="mb-3 text-sm font-bold">Emergency & Camp Volunteer Tasks</h2>
            <DataTable
              data={tasks}
              rowKey={(t) => t.id}
              searchPlaceholder="Search tasks by title or district..."
              searchText={(t) => `${t.title} ${t.district} ${t.task_type} ${t.status}`}
              columns={[
                { key: 'title', header: 'Task', render: (t) => <div><p className="font-semibold">{t.title}</p><p className="text-[11px] text-[#91A4BB]">{t.description}</p></div> },
                { key: 'type', header: 'Type', render: (t) => <span className="capitalize">{t.task_type.replace('_', ' ')}</span> },
                { key: 'district', header: 'District', render: (t) => t.district },
                { key: 'status', header: 'Status', render: (t) => <span className="rounded-full bg-[#16C7E8]/15 px-2 py-0.5 text-[11px] capitalize text-[#16C7E8]">{t.status}</span> },
                {
                  key: 'action',
                  header: 'Action',
                  render: (t) =>
                    t.status === 'open' ? (
                      <button
                        type="button"
                        onClick={() => claimTask(t.id)}
                        className="rounded-lg bg-[#16C7E8] px-2.5 py-1 text-[11px] font-semibold text-[#0B1220]"
                      >
                        Claim Task
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#91A4BB]">{t.verified_hours ? `${t.verified_hours}h verified` : 'Assigned'}</span>
                    ),
                },
              ]}
            />
          </GlassCard>
        </div>
      )}
    </DashboardShell>
  );
}
