import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Play, Plus, Send, Square, X } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import type { PaginatedResponse } from '@/types/erp';
import type { TaskItem } from '@/types/level2';
import type { ActiveTimerItem, TimesheetItem, WorklogItem } from '@/types/level3';

export const TimeTrackingPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'worklogs' | 'timesheets'>('worklogs');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [minutes, setMinutes] = useState('60');
  const [description, setDescription] = useState('');
  const [isBillable, setIsBillable] = useState(true);

  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const [periodStart, setPeriodStart] = useState(weekAgo);
  const [periodEnd, setPeriodEnd] = useState(today);

  const tasksQuery = useQuery({
    queryKey: ['tasks', 'selector-list'],
    queryFn: async () => unwrap<PaginatedResponse<TaskItem>>(await api.get('/tasks?limit=100')),
  });

  const activeTimerQuery = useQuery({
    queryKey: ['worklogs', 'active-timer'],
    queryFn: async () => unwrap<ActiveTimerItem | null>(await api.get('/worklogs/active-timer')),
  });

  const worklogsQuery = useQuery({
    queryKey: ['worklogs'],
    queryFn: async () =>
      unwrap<{
        items: WorklogItem[];
        summary: { totalMinutes: number; billableMinutes: number; nonBillableMinutes: number };
      }>(await api.get('/worklogs')),
  });

  const timesheetsQuery = useQuery({
    queryKey: ['timesheets'],
    enabled: tab === 'timesheets',
    queryFn: async () => unwrap<TimesheetItem[]>(await api.get('/timesheets')),
  });

  const startTimerMutation = useMutation({
    mutationFn: () => api.post(`/tasks/${selectedTaskId}/timer/start`, { description }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['worklogs'] });
      toast({ title: 'Timer started', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Cannot start timer', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const stopTimerMutation = useMutation({
    mutationFn: (taskId: string) => api.post(`/tasks/${taskId}/timer/stop`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['worklogs'] });
      toast({ title: 'Timer stopped & worklog saved', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const logManualMutation = useMutation({
    mutationFn: () =>
      api.post(`/tasks/${selectedTaskId}/worklogs`, {
        durationMinutes: Number(minutes),
        description,
        isBillable,
        workDate: today,
      }),
    onSuccess: () => {
      setDescription('');
      void queryClient.invalidateQueries({ queryKey: ['worklogs'] });
      toast({ title: 'Worklog recorded', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const createTimesheetMutation = useMutation({
    mutationFn: () => api.post('/timesheets', { periodStart, periodEnd }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['timesheets'] });
      toast({ title: 'Timesheet generated from worklogs', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const submitTsMutation = useMutation({
    mutationFn: (id: string) => api.post(`/timesheets/${id}/submit`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['timesheets'] });
      toast({ title: 'Timesheet submitted for approval', variant: 'success' });
    },
  });

  const reviewTsMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      api.post(`/timesheets/${id}/${decision}`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['timesheets'] });
      toast({ title: 'Timesheet reviewed', variant: 'success' });
    },
  });

  const fmtHours = (mins: number) => `${(mins / 60).toFixed(1)}h`;
  const summary = worklogsQuery.data?.summary;
  const activeTimer = activeTimerQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Time Tracking & Timesheets"
        description="Track live task effort, log billable work, and submit weekly timesheets for manager approval."
      />

      {activeTimer && (
        <div className="erp-card border-[#14B8A6] bg-[#ECFDFB] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-3 w-3 rounded-full bg-[#14B8A6] animate-pulse" />
            <div>
              <p className="text-sm font-bold text-[#20243A]">
                Timer running on {activeTimer.task?.taskKey}: {activeTimer.task?.title}
              </p>
              <p className="text-xs text-[#788096]">Started at {new Date(activeTimer.startedAt).toLocaleTimeString()}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => stopTimerMutation.mutate(activeTimer.taskId)}
            className="erp-btn-danger py-1.5 text-xs"
          >
            <Square className="h-3.5 w-3.5" /> Stop &amp; Log
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Logged" value={fmtHours(summary?.totalMinutes ?? 0)} icon={<Clock className="h-5 w-5" />} accent="primary" />
        <StatCard label="Billable Hours" value={fmtHours(summary?.billableMinutes ?? 0)} icon={<Check className="h-5 w-5" />} accent="success" />
        <StatCard label="Non-Billable" value={fmtHours(summary?.nonBillableMinutes ?? 0)} icon={<Clock className="h-5 w-5" />} accent="secondary" />
      </div>

      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('worklogs')}
          className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'worklogs' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}
        >
          Worklogs &amp; Timer
        </button>
        <button
          type="button"
          onClick={() => setTab('timesheets')}
          className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'timesheets' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}
        >
          Timesheets &amp; Approvals
        </button>
      </div>

      {tab === 'worklogs' ? (
        <div className="space-y-6">
          <div className="erp-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#20243A]">Log Time or Start Live Timer</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select className="erp-input sm:col-span-2" value={selectedTaskId} onChange={(e) => setSelectedTaskId(e.target.value)}>
                <option value="">Select task...</option>
                {(tasksQuery.data?.items ?? []).map((t) => (
                  <option key={t.id} value={t.id}>{t.taskKey} — {t.title}</option>
                ))}
              </select>
              <input type="number" min={1} className="erp-input" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="Minutes" />
              <input className="erp-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Work note..." />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-[#20243A] cursor-pointer">
                <input type="checkbox" checked={isBillable} onChange={(e) => setIsBillable(e.target.checked)} className="rounded border-slate-300 text-[#635BDB]" />
                Billable work
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!selectedTaskId || Boolean(activeTimer) || startTimerMutation.isPending}
                  onClick={() => startTimerMutation.mutate()}
                  className="erp-btn-secondary text-xs"
                >
                  <Play className="h-3.5 w-3.5 text-[#14B8A6]" /> Start Timer
                </button>
                <button
                  type="button"
                  disabled={!selectedTaskId || logManualMutation.isPending}
                  onClick={() => logManualMutation.mutate()}
                  className="erp-btn-primary text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Log Entry
                </button>
              </div>
            </div>
          </div>

          <div className="erp-card divide-y divide-slate-100">
            {(worklogsQuery.data?.items ?? []).map((w) => (
              <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                <div>
                  <p className="font-semibold text-[#20243A]">
                    <span className="text-xs font-bold text-[#635BDB] mr-1.5">{w.task?.taskKey}</span>
                    {w.task?.title}
                  </p>
                  <p className="text-xs text-[#788096]">
                    {w.employee?.firstName} {w.employee?.lastName} • {formatDate(w.workDate)} {w.description ? `• ${w.description}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${w.isBillable ? 'bg-emerald-50 text-[#16A34A]' : 'bg-slate-100 text-[#788096]'}`}>
                    {w.isBillable ? 'Billable' : 'Non-billable'}
                  </span>
                  <span className="font-bold text-[#20243A]">{w.durationMinutes}m</span>
                </div>
              </div>
            ))}
            {(worklogsQuery.data?.items ?? []).length === 0 && (
              <p className="p-8 text-center text-sm text-[#788096]">No worklogs recorded yet.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="erp-card p-5 flex flex-wrap items-end gap-3">
            <div>
              <label className="erp-label">Period Start</label>
              <input type="date" className="erp-input" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Period End</label>
              <input type="date" className="erp-input" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
            </div>
            <button type="button" onClick={() => createTimesheetMutation.mutate()} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> Sync My Timesheet
            </button>
          </div>

          <div className="erp-card divide-y divide-slate-100">
            {(timesheetsQuery.data ?? []).map((ts) => (
              <div key={ts.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                <div>
                  <p className="font-semibold text-[#20243A]">
                    {ts.employee?.firstName} {ts.employee?.lastName} • {formatDate(ts.periodStart)} – {formatDate(ts.periodEnd)}
                  </p>
                  <p className="text-xs text-[#788096]">
                    Total: {fmtHours(ts.totalMinutes)} (Billable: {fmtHours(ts.billableMinutes)})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={ts.status} />
                  {ts.status === 'draft' && (
                    <button type="button" onClick={() => submitTsMutation.mutate(ts.id)} className="erp-btn-primary py-1.5 text-xs">
                      <Send className="h-3.5 w-3.5" /> Submit
                    </button>
                  )}
                  {ts.status === 'submitted' && hasPermission('task.review') && (
                    <>
                      <button type="button" onClick={() => reviewTsMutation.mutate({ id: ts.id, decision: 'approve' })} className="erp-btn-secondary py-1.5 text-xs text-[#16A34A]">
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button type="button" onClick={() => reviewTsMutation.mutate({ id: ts.id, decision: 'reject' })} className="erp-btn-secondary py-1.5 text-xs text-[#EF4444]">
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {(timesheetsQuery.data ?? []).length === 0 && (
              <p className="p-8 text-center text-sm text-[#788096]">No timesheets yet. Click &ldquo;Sync My Timesheet&rdquo; to generate one from your logged work.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
