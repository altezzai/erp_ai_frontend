import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FolderKanban, LifeBuoy, ShieldCheck } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { useToast } from '@/components/common/ToastNotification';

export const ClientPortalPage: React.FC = () => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const showToast = (title: string, variant: 'success' | 'error' | 'warning' | 'info' = 'info') => toast({ title, variant });
  const [supportForm, setSupportForm] = useState({ subject: '', description: '', priority: 'medium' });

  const { data: dashboard } = useQuery({
    queryKey: ['client-portal-dashboard'],
    queryFn: async () => unwrap<any>(await api.get('/client-portal/dashboard')),
  });

  const reviewDeliverable = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approved' | 'changes_requested' }) =>
      api.patch(`/client-portal/deliverable-approvals/${id}/review`, { decision }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['client-portal-dashboard'] });
      showToast('Deliverable decision recorded', 'success');
    },
  });

  const submitSupport = useMutation({
    mutationFn: () => api.post('/client-portal/support-requests', supportForm),
    onSuccess: () => {
      setSupportForm({ subject: '', description: '', priority: 'medium' });
      void qc.invalidateQueries({ queryKey: ['client-portal-dashboard'] });
      showToast('Support request submitted', 'success');
    },
    onError: (e: any) => showToast(e?.response?.data?.message || 'Unable to submit request', 'error'),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Portal"
        description="External customer workspace showing only authorized projects, deliverable approvals, and support requests."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Assigned Projects" value={dashboard?.assignedProjectsCount ?? 0} icon={<FolderKanban className="h-5 w-5" />} accent="primary" />
        <StatCard label="Pending Deliverables" value={dashboard?.pendingDeliverables ?? 0} icon={<CheckCircle2 className="h-5 w-5" />} accent="warning" />
        <StatCard label="Open Support Requests" value={dashboard?.openSupportRequests ?? 0} icon={<LifeBuoy className="h-5 w-5" />} accent="teal" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="erp-card p-5 space-y-3">
          <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#14B8A6]" /> Deliverable Approvals</h3>
          {(dashboard?.deliverables || []).length === 0 ? (
            <p className="text-sm text-[#788096] py-6 text-center">No client deliverables assigned to your account.</p>
          ) : (
            dashboard.deliverables.map((d: any) => (
              <div key={d.id} className="rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-sm text-[#20243A]">{d.title}</p>
                  <p className="text-xs text-[#788096]">{d.description || 'Ready for client sign-off'}</p>
                </div>
                {d.status === 'pending' ? (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => reviewDeliverable.mutate({ id: d.id, decision: 'approved' })} className="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white">
                      Approve
                    </button>
                    <button type="button" onClick={() => reviewDeliverable.mutate({ id: d.id, decision: 'changes_requested' })} className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-white">
                      Request Changes
                    </button>
                  </div>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-[#20243A]">{d.status}</span>
                )}
              </div>
            ))
          )}
        </div>

        <div className="erp-card p-5 space-y-3">
          <h3 className="font-semibold text-[#20243A]">Submit Support Request</h3>
          <input className="erp-input" placeholder="Subject" value={supportForm.subject} onChange={(e) => setSupportForm({ ...supportForm, subject: e.target.value })} />
          <textarea className="erp-input min-h-[90px]" placeholder="Describe your request..." value={supportForm.description} onChange={(e) => setSupportForm({ ...supportForm, description: e.target.value })} />
          <select className="erp-input" value={supportForm.priority} onChange={(e) => setSupportForm({ ...supportForm, priority: e.target.value })}>
            {['low', 'medium', 'high', 'urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <button type="button" onClick={() => submitSupport.mutate()} disabled={!supportForm.subject || !supportForm.description} className="erp-btn-primary w-full">
            Create Support Ticket
          </button>
        </div>
      </div>
    </div>
  );
};
