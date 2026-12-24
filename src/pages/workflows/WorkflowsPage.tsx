import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, GitMerge, Link2, Plus } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { FormDialog } from '@/components/common/FormDialog';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ProjectSelector } from '@/components/projects/ProjectSelector';
import { getApiErrorMessage } from '@/lib/utils';
import type { TaskStatusItem } from '@/types/level2';
import type { WorkflowItem } from '@/types/level3';

export const WorkflowsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [wfName, setWfName] = useState('');
  const [wfDesc, setWfDesc] = useState('');

  const [selectedWfId, setSelectedWfId] = useState<string | null>(null);
  const [transName, setTransName] = useState('');
  const [fromStatusId, setFromStatusId] = useState('');
  const [toStatusId, setToStatusId] = useState('');
  const [requireComment, setRequireComment] = useState(false);
  const [assignProjectId, setAssignProjectId] = useState('');

  const workflowsQuery = useQuery({
    queryKey: ['workflows'],
    queryFn: async () => unwrap<WorkflowItem[]>(await api.get('/workflows')),
  });

  const statusesQuery = useQuery({
    queryKey: ['task-config', 'statuses'],
    queryFn: async () => unwrap<TaskStatusItem[]>(await api.get('/task-config/statuses')),
  });

  const workflows = workflowsQuery.data ?? [];
  const activeWf = workflows.find((w) => w.id === selectedWfId) ?? workflows[0] ?? null;

  const createMutation = useMutation({
    mutationFn: () => api.post('/workflows', { name: wfName, description: wfDesc || undefined }),
    onSuccess: () => {
      setCreateOpen(false);
      setWfName('');
      setWfDesc('');
      void queryClient.invalidateQueries({ queryKey: ['workflows'] });
      toast({ title: 'Workflow created', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Create failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const addTransitionMutation = useMutation({
    mutationFn: () =>
      api.post(`/workflows/${activeWf?.id}/transitions`, {
        name: transName,
        fromStatusId,
        toStatusId,
        requireComment,
      }),
    onSuccess: () => {
      setTransName('');
      setFromStatusId('');
      setToStatusId('');
      setRequireComment(false);
      void queryClient.invalidateQueries({ queryKey: ['workflows'] });
      toast({ title: 'Transition added', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const assignMutation = useMutation({
    mutationFn: () => api.post(`/workflows/${activeWf?.id}/assign`, { projectId: assignProjectId }),
    onSuccess: () => {
      setAssignProjectId('');
      toast({ title: 'Workflow assigned to project', description: 'Board moves and status updates now enforce this workflow.', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Assignment failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  if (workflowsQuery.isLoading) return <LoadingSkeleton rows={6} />;

  return (
    <div>
      <PageHeader
        title="Workflow Engine"
        description="Define permitted status transitions, comment requirements, and assign workflows to projects."
        actions={
          hasPermission('project.update') && (
            <button type="button" onClick={() => setCreateOpen(true)} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> New Workflow
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="erp-card p-4 lg:col-span-4 space-y-2 h-fit">
          <h2 className="px-2 pb-1 text-xs font-bold uppercase tracking-wider text-[#788096]">
            Workflows ({workflows.length})
          </h2>
          {workflows.map((wf) => (
            <button
              key={wf.id}
              type="button"
              onClick={() => setSelectedWfId(wf.id)}
              className={`w-full text-left rounded-xl border p-3.5 transition ${
                activeWf?.id === wf.id ? 'border-[#635BDB] bg-[#F1F0FE]/60' : 'border-slate-100 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[#20243A] flex items-center gap-1.5">
                  <GitMerge className="h-4 w-4 text-[#635BDB]" /> {wf.name}
                </span>
                <StatusBadge status={wf.status} />
              </div>
              <p className="mt-1 text-xs text-[#788096]">v{wf.version} • {wf.transitions?.length ?? 0} transition(s)</p>
            </button>
          ))}
        </div>

        <div className="erp-card p-6 lg:col-span-8 space-y-6">
          {activeWf ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[#20243A]">{activeWf.name}</h2>
                  <p className="text-xs text-[#788096]">{activeWf.description || 'Configurable status transition graph'}</p>
                </div>
                {hasPermission('project.update') && (
                  <div className="flex items-center gap-2">
                    <ProjectSelector value={assignProjectId} onChange={setAssignProjectId} placeholder="Assign to project..." className="w-48 text-xs py-1.5" />
                    <button
                      type="button"
                      disabled={!assignProjectId || assignMutation.isPending}
                      onClick={() => assignMutation.mutate()}
                      className="erp-btn-secondary py-1.5 text-xs"
                    >
                      <Link2 className="h-3.5 w-3.5" /> Assign
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#788096]">Allowed Transitions</h3>
                {(activeWf.transitions ?? []).map((tr) => (
                  <div key={tr.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-4 py-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="font-semibold text-[#20243A]">{tr.name}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium">{tr.fromStatus?.name}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#635BDB]" />
                      <span className="rounded-full bg-[#F1F0FE] text-[#635BDB] px-2.5 py-0.5 font-medium">{tr.toStatus?.name}</span>
                    </div>
                    {tr.requireComment && (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-[#F59E0B]">
                        Comment Required
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {hasPermission('project.update') && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addTransitionMutation.mutate();
                  }}
                  className="rounded-xl bg-slate-50 border border-slate-100 p-4 space-y-3"
                >
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#20243A]">Add Transition Rule</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input required className="erp-input bg-white text-xs" placeholder="Transition name" value={transName} onChange={(e) => setTransName(e.target.value)} />
                    <select required className="erp-input bg-white text-xs" value={fromStatusId} onChange={(e) => setFromStatusId(e.target.value)}>
                      <option value="">From status...</option>
                      {(statusesQuery.data ?? []).map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                    <select required className="erp-input bg-white text-xs" value={toStatusId} onChange={(e) => setToStatusId(e.target.value)}>
                      <option value="">To status...</option>
                      {(statusesQuery.data ?? []).map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs text-[#20243A] cursor-pointer">
                      <input type="checkbox" checked={requireComment} onChange={(e) => setRequireComment(e.target.checked)} className="rounded border-slate-300 text-[#635BDB]" />
                      Require comment on transition
                    </label>
                    <button type="submit" disabled={addTransitionMutation.isPending} className="erp-btn-primary py-1.5 text-xs">
                      <Plus className="h-3.5 w-3.5" /> Add Transition
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : (
            <p className="text-sm text-[#788096]">Create your first workflow to configure status transitions.</p>
          )}
        </div>
      </div>

      <FormDialog open={createOpen} onClose={() => setCreateOpen(false)} title="Create Workflow" maxWidth="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Workflow Name *</label>
            <input required className="erp-input" value={wfName} onChange={(e) => setWfName(e.target.value)} placeholder="e.g. Engineering QA Workflow" />
          </div>
          <div>
            <label className="erp-label">Description</label>
            <textarea rows={2} className="erp-input" value={wfDesc} onChange={(e) => setWfDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={createMutation.isPending} className="erp-btn-primary">Create</button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
};
