import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, ClipboardCheck, Play, Plus, Radar, Zap } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/FormDialog';
import { formatDateTime, getApiErrorMessage } from '@/lib/utils';

export const ApprovalsAlertsAutomationPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'approvals' | 'alerts' | 'automation'>('approvals');
  const [ruleOpen, setRuleOpen] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [triggerEvent, setTriggerEvent] = useState('task.overdue');
  const [condField, setCondField] = useState('activeTasks');
  const [condValue, setCondValue] = useState('8');

  const approvalsQuery = useQuery({
    queryKey: ['approvals', 'inbox'],
    enabled: tab === 'approvals',
    queryFn: async () =>
      unwrap<{
        counts: { totalPending: number; leaves: number; attendanceCorrections: number; timesheets: number; reports: number };
        pendingLeaves: Array<{ id: string; startDate: string; endDate: string; employee?: { firstName: string; lastName: string }; leaveType?: { name: string } }>;
        pendingTimesheets: Array<{ id: string; periodStart: string; periodEnd: string; totalMinutes: number; employee?: { firstName: string; lastName: string } }>;
        pendingReports: Array<{ id: string; reportType: string; reportDate: string; employee?: { firstName: string; lastName: string } }>;
      }>(await api.get('/approvals/inbox')),
  });

  const alertsQuery = useQuery({
    queryKey: ['alerts'],
    enabled: tab === 'alerts' && hasPermission('alerts.view'),
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          title: string;
          description: string;
          category: string;
          severity: string;
          triggerRule: string;
          status: string;
          createdAt: string;
        }>
      >(await api.get('/alerts')),
  });

  const rulesQuery = useQuery({
    queryKey: ['automation-rules'],
    enabled: tab === 'automation' && hasPermission('automation.view'),
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          name: string;
          description?: string | null;
          triggerEvent: string;
          isEnabled: boolean;
          executionCount: number;
        }>
      >(await api.get('/automation-rules')),
  });

  const scanMutation = useMutation({
    mutationFn: () => api.post('/alerts/scan'),
    onSuccess: (res) => {
      const data = unwrap<{ generatedCount: number }>(res);
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      toast({ title: `Risk scan complete`, description: `${data.generatedCount} new alert(s) detected.`, variant: 'info' });
    },
  });

  const resolveAlertMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/alerts/${id}`, { status: 'resolved' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      toast({ title: 'Alert resolved', variant: 'success' });
    },
  });

  const createRuleMutation = useMutation({
    mutationFn: () =>
      api.post('/automation-rules', {
        name: ruleName,
        triggerEvent,
        conditions: [{ field: condField, operator: 'gte', value: Number(condValue) || condValue }],
        actions: [{ type: 'create_alert', severity: 'high', category: 'management' }],
      }),
    onSuccess: () => {
      setRuleOpen(false);
      setRuleName('');
      void queryClient.invalidateQueries({ queryKey: ['automation-rules'] });
      toast({ title: 'Automation rule created', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const toggleRuleMutation = useMutation({
    mutationFn: ({ id, isEnabled }: { id: string; isEnabled: boolean }) =>
      api.patch(`/automation-rules/${id}`, { isEnabled }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['automation-rules'] }),
  });

  const testRuleMutation = useMutation({
    mutationFn: (id: string) => api.post(`/automation-rules/${id}/test`, { payload: { activeTasks: 10, statusCategory: 'in_progress' } }),
    onSuccess: (res) => {
      const data = unwrap<{ matched: boolean; execution: { resultSummary: string } }>(res);
      toast({ title: data.matched ? 'Dry-run matched' : 'Dry-run did not match', description: data.execution.resultSummary, variant: 'info' });
    },
  });

  const inbox = approvalsQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Hub — Approvals, Alerts & Automation"
        description="Centralized manager approvals, evidence-backed risk alerts, and no-code workflow automation."
        actions={
          <>
            {tab === 'alerts' && hasPermission('alerts.manage') && (
              <button type="button" onClick={() => scanMutation.mutate()} disabled={scanMutation.isPending} className="erp-btn-primary">
                <Radar className="h-4 w-4" /> Run Risk Scan
              </button>
            )}
            {tab === 'automation' && hasPermission('automation.manage') && (
              <button type="button" onClick={() => setRuleOpen(true)} className="erp-btn-primary">
                <Plus className="h-4 w-4" /> New Automation Rule
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button type="button" onClick={() => setTab('approvals')} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium ${tab === 'approvals' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}>
          <ClipboardCheck className="h-4 w-4" /> Approval Center ({inbox?.counts.totalPending ?? 0})
        </button>
        {hasPermission('alerts.view') && (
          <button type="button" onClick={() => setTab('alerts')} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium ${tab === 'alerts' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}>
            <AlertTriangle className="h-4 w-4" /> Smart Alerts
          </button>
        )}
        {hasPermission('automation.view') && (
          <button type="button" onClick={() => setTab('automation')} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium ${tab === 'automation' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}>
            <Zap className="h-4 w-4" /> Automation Rules
          </button>
        )}
      </div>

      {tab === 'approvals' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="erp-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#20243A]">Pending Leaves ({inbox?.counts.leaves ?? 0})</h3>
            {(inbox?.pendingLeaves ?? []).map((l) => (
              <div key={l.id} className="rounded-xl border border-slate-100 p-3 text-xs">
                <p className="font-semibold text-[#20243A]">{l.employee?.firstName} {l.employee?.lastName}</p>
                <p className="text-[#788096]">{l.leaveType?.name} • {l.startDate} → {l.endDate}</p>
              </div>
            ))}
            {(inbox?.pendingLeaves ?? []).length === 0 && <p className="text-xs text-[#788096]">All clear.</p>}
          </div>

          <div className="erp-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#20243A]">Pending Timesheets ({inbox?.counts.timesheets ?? 0})</h3>
            {(inbox?.pendingTimesheets ?? []).map((ts) => (
              <div key={ts.id} className="rounded-xl border border-slate-100 p-3 text-xs">
                <p className="font-semibold text-[#20243A]">{ts.employee?.firstName} {ts.employee?.lastName}</p>
                <p className="text-[#788096]">{ts.periodStart} → {ts.periodEnd} • {(ts.totalMinutes / 60).toFixed(1)}h</p>
              </div>
            ))}
            {(inbox?.pendingTimesheets ?? []).length === 0 && <p className="text-xs text-[#788096]">All clear.</p>}
          </div>

          <div className="erp-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#20243A]">Unreviewed Reports ({inbox?.counts.reports ?? 0})</h3>
            {(inbox?.pendingReports ?? []).map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-100 p-3 text-xs">
                <p className="font-semibold text-[#20243A]">{r.employee?.firstName} {r.employee?.lastName}</p>
                <p className="text-[#788096] capitalize">{r.reportType} • {r.reportDate}</p>
              </div>
            ))}
            {(inbox?.pendingReports ?? []).length === 0 && <p className="text-xs text-[#788096]">All clear.</p>}
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div className="erp-card divide-y divide-slate-100">
          {(alertsQuery.data ?? []).map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
              <div>
                <p className="font-semibold text-[#20243A]">{a.title}</p>
                <p className="text-xs text-[#788096]">{a.description}</p>
                <p className="text-[11px] text-[#788096] mt-0.5">Rule: {a.triggerRule} • {formatDateTime(a.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={a.status} />
                {a.status !== 'resolved' && hasPermission('alerts.manage') && (
                  <button type="button" onClick={() => resolveAlertMutation.mutate(a.id)} className="erp-btn-secondary py-1 text-xs text-[#16A34A]">
                    <Check className="h-3.5 w-3.5" /> Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
          {(alertsQuery.data ?? []).length === 0 && (
            <p className="p-8 text-center text-sm text-[#788096]">No operational alerts. Click &ldquo;Run Risk Scan&rdquo; to evaluate current organization metrics.</p>
          )}
        </div>
      )}

      {tab === 'automation' && (
        <div className="erp-card divide-y divide-slate-100">
          {(rulesQuery.data ?? []).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
              <div>
                <p className="font-semibold text-[#20243A]">{r.name}</p>
                <p className="text-xs text-[#788096]">
                  WHEN <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[#635BDB]">{r.triggerEvent}</code> • Executed {r.executionCount} time(s)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => testRuleMutation.mutate(r.id)} className="erp-btn-secondary py-1 text-xs">
                  <Play className="h-3.5 w-3.5" /> Test Rule
                </button>
                {hasPermission('automation.manage') && (
                  <button
                    type="button"
                    onClick={() => toggleRuleMutation.mutate({ id: r.id, isEnabled: !r.isEnabled })}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${r.isEnabled ? 'bg-emerald-50 text-[#16A34A]' : 'bg-slate-100 text-[#788096]'}`}
                  >
                    {r.isEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <FormDialog open={ruleOpen} onClose={() => setRuleOpen(false)} title="Create Automation Rule" description="WHEN -> CONDITION -> ACTION no-code rule" maxWidth="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createRuleMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Rule Name *</label>
            <input required className="erp-input" value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="e.g. Overload Escalation" />
          </div>
          <div>
            <label className="erp-label">WHEN Trigger Event</label>
            <select className="erp-input" value={triggerEvent} onChange={(e) => setTriggerEvent(e.target.value)}>
              <option value="task.overdue">Task Overdue</option>
              <option value="workload.threshold_reached">Workload Threshold Reached</option>
              <option value="leave.approved">Leave Approved</option>
              <option value="sprint.completed">Sprint Completed</option>
              <option value="report.submitted">Employee Report Submitted</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="erp-label">Condition Field</label>
              <input className="erp-input" value={condField} onChange={(e) => setCondField(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Threshold (&gt;=)</label>
              <input className="erp-input" value={condValue} onChange={(e) => setCondValue(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRuleOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={createRuleMutation.isPending} className="erp-btn-primary">Save Rule</button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
};
