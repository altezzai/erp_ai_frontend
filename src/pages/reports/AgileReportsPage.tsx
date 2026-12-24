import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Clock, Flame, TrendingUp } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { ProjectSelector } from '@/components/projects/ProjectSelector';
import type { SprintItem } from '@/types/level3';

export const AgileReportsPage: React.FC = () => {
  const [projectId, setProjectId] = useState('');
  const [selectedSprintId, setSelectedSprintId] = useState('');

  const sprintsQuery = useQuery({
    queryKey: ['sprints', { projectId }],
    queryFn: async () =>
      unwrap<SprintItem[]>(await api.get('/sprints', { params: { projectId: projectId || undefined } })),
  });

  const activeSprintId = selectedSprintId || sprintsQuery.data?.[0]?.id || '';

  const burndownQuery = useQuery({
    queryKey: ['reports', 'burndown', activeSprintId],
    enabled: Boolean(activeSprintId),
    queryFn: async () =>
      unwrap<{
        sprint: { name: string };
        totalPoints: number;
        series: Array<{ date: string; idealRemaining: number; actualRemaining: number; completedCumulative: number }>;
      }>(await api.get('/reports/agile/burndown', { params: { sprintId: activeSprintId } })),
  });

  const velocityQuery = useQuery({
    queryKey: ['reports', 'velocity', projectId],
    queryFn: async () =>
      unwrap<{
        items: Array<{ sprintId: string; name: string; committedPoints: number; completedPoints: number }>;
        averageVelocity: number;
      }>(await api.get('/reports/agile/velocity', { params: { projectId: projectId || undefined } })),
  });

  const cfdQuery = useQuery({
    queryKey: ['reports', 'cfd', projectId],
    queryFn: async () =>
      unwrap<Array<{ statusId: string; name: string; color: string; count: number }>>(
        await api.get('/reports/agile/cumulative-flow', { params: { projectId: projectId || undefined } }),
      ),
  });

  const cycleQuery = useQuery({
    queryKey: ['reports', 'cycle-time', projectId],
    queryFn: async () =>
      unwrap<{ averageLeadTimeHours: number; averageCycleTimeHours: number }>(
        await api.get('/reports/agile/cycle-time', { params: { projectId: projectId || undefined } }),
      ),
  });

  const estActualQuery = useQuery({
    queryKey: ['reports', 'est-actual', projectId],
    queryFn: async () =>
      unwrap<{ totalEstimatedHours: number; totalActualHours: number }>(
        await api.get('/reports/agile/estimated-vs-actual', { params: { projectId: projectId || undefined } }),
      ),
  });

  const burndownSeries = burndownQuery.data?.series ?? [];
  const maxBurndown = Math.max(1, burndownQuery.data?.totalPoints ?? 1);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agile Reports & Analytics"
        description="Real-time Sprint Burndown, Velocity, Cumulative Flow, Cycle Time, Lead Time, and Effort Variance."
        actions={
          <div className="flex flex-wrap gap-2">
            <ProjectSelector value={projectId} onChange={setProjectId} placeholder="All Projects" className="w-48" />
            <select
              className="erp-input w-52"
              value={activeSprintId}
              onChange={(e) => setSelectedSprintId(e.target.value)}
            >
              <option value="">Select Sprint...</option>
              {(sprintsQuery.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Avg Velocity" value={`${velocityQuery.data?.averageVelocity ?? 0} pts`} icon={<TrendingUp className="h-5 w-5" />} accent="primary" />
        <StatCard label="Avg Cycle Time" value={`${cycleQuery.data?.averageCycleTimeHours ?? 0}h`} icon={<Clock className="h-5 w-5" />} accent="secondary" />
        <StatCard label="Avg Lead Time" value={`${cycleQuery.data?.averageLeadTimeHours ?? 0}h`} icon={<Flame className="h-5 w-5" />} accent="teal" />
        <StatCard
          label="Est. vs Actual"
          value={`${estActualQuery.data?.totalActualHours ?? 0}h / ${estActualQuery.data?.totalEstimatedHours ?? 0}h`}
          icon={<BarChart3 className="h-5 w-5" />}
          accent="warning"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sprint Burndown Chart */}
        <div className="erp-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#20243A]">
              Sprint Burndown {burndownQuery.data?.sprint.name ? `— ${burndownQuery.data.sprint.name}` : ''}
            </h2>
            <span className="text-xs text-[#788096]">Ideal vs Remaining (pts)</span>
          </div>
          {burndownSeries.length > 0 ? (
            <div className="space-y-2">
              {burndownSeries.slice(0, 14).map((pt) => (
                <div key={pt.date} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <span className="col-span-3 text-[#788096]">{pt.date.slice(5)}</span>
                  <div className="col-span-7 h-3 rounded-full bg-slate-100 overflow-hidden relative">
                    <div
                      className="h-full bg-[#635BDB]/30 absolute left-0 top-0"
                      style={{ width: `${(pt.idealRemaining / maxBurndown) * 100}%` }}
                    />
                    <div
                      className="h-full bg-[#3985E8] absolute left-0 top-0 rounded-full"
                      style={{ width: `${(pt.actualRemaining / maxBurndown) * 100}%` }}
                    />
                  </div>
                  <span className="col-span-2 text-right font-semibold text-[#20243A]">{pt.actualRemaining}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#788096] py-8 text-center">Select a sprint to view burndown metrics.</p>
          )}
        </div>

        {/* Velocity Chart */}
        <div className="erp-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#20243A]">Sprint Velocity (Committed vs Completed)</h2>
          <div className="space-y-3">
            {(velocityQuery.data?.items ?? []).map((v) => {
              const maxPts = Math.max(1, v.committedPoints, v.completedPoints);
              return (
                <div key={v.sprintId} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#20243A]">{v.name}</span>
                    <span className="text-[#788096]">{v.completedPoints} / {v.committedPoints} pts</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#635BDB] to-[#14B8A6]"
                      style={{ width: `${Math.min(100, (v.completedPoints / maxPts) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {(velocityQuery.data?.items ?? []).length === 0 && (
              <p className="text-xs text-[#788096] py-8 text-center">No active or completed sprints yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Cumulative Flow Distribution */}
      <div className="erp-card p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#20243A]">Cumulative Flow — Current Work in Progress by Status</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(cfdQuery.data ?? []).map((s) => (
            <div key={s.statusId} className="rounded-xl border border-slate-100 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#788096]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                {s.name}
              </div>
              <p className="mt-2 text-2xl font-bold text-[#20243A]">{s.count}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
