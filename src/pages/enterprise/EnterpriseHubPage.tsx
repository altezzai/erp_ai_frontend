import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building, Download, Plug, Shield, Sparkles } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { useToast } from '@/components/common/ToastNotification';

export const EnterpriseHubPage: React.FC = () => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const showToast = (title: string, variant: 'success' | 'error' | 'warning' | 'info' = 'info') => toast({ title, variant });
  const [tab, setTab] = useState<'branches' | 'integrations' | 'bi' | 'audit' | 'saas'>('branches');
  const [branchForm, setBranchForm] = useState({ name: '', code: '', city: '', country: '', timezone: 'UTC' });
  const [reportCategory, setReportCategory] = useState<'employee' | 'project' | 'finance' | 'customer' | 'organization'>('project');
  const [reportData, setReportData] = useState<any>(null);

  const { data: branches = [] } = useQuery({
    queryKey: ['branches-list'],
    queryFn: async () => unwrap<any[]>(await api.get('/branches')),
  });
  const { data: providers = [] } = useQuery({
    queryKey: ['integration-providers'],
    queryFn: async () => unwrap<any[]>(await api.get('/integrations/providers')),
  });
  const { data: connected = [] } = useQuery<any[]>({
    queryKey: ['integrations-connected'],
    queryFn: async () => {
      try {
        return unwrap<any[]>(await api.get('/integrations'));
      } catch {
        return [];
      }
    },
  });
  const { data: auditEvents = [] } = useQuery<any[]>({
    queryKey: ['audit-events'],
    queryFn: async () => {
      try {
        return unwrap<any[]>(await api.get('/audit/events?limit=30'));
      } catch {
        return [];
      }
    },
  });
  const { data: plans = [] } = useQuery<any[]>({
    queryKey: ['saas-plans'],
    queryFn: async () => {
      try {
        return unwrap<any[]>(await api.get('/platform/subscription-plans'));
      } catch {
        return [];
      }
    },
  });
  const { data: platformUsage } = useQuery<any>({
    queryKey: ['saas-usage'],
    queryFn: async () => {
      try {
        return unwrap<any>(await api.get('/platform/usage'));
      } catch {
        return null;
      }
    },
  });

  const createBranch = useMutation({
    mutationFn: () => api.post('/branches', branchForm),
    onSuccess: () => {
      setBranchForm({ name: '', code: '', city: '', country: '', timezone: 'UTC' });
      void qc.invalidateQueries({ queryKey: ['branches-list'] });
      showToast('Branch created', 'success');
    },
    onError: (e: any) => showToast(e?.response?.data?.message || 'Branch creation failed', 'error'),
  });

  const connectProvider = useMutation({
    mutationFn: (provider: string) => api.post(`/integrations/${provider}/connect`, { config: { enabled: true } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['integrations-connected'] });
      showToast('Integration connected', 'success');
    },
  });

  const disconnectProvider = useMutation({
    mutationFn: (id: string) => api.delete(`/integrations/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['integrations-connected'] });
      showToast('Integration disconnected and credentials revoked', 'success');
    },
  });

  const runBiReport = useMutation({
    mutationFn: () => api.get(`/bi-reports/run?category=${reportCategory}`),
    onSuccess: (res) => setReportData(unwrap<any>(res)),
    onError: (e: any) => showToast(e?.response?.data?.message || 'Report access denied', 'error'),
  });

  const exportCsv = async () => {
    const res = unwrap<{ filename: string; csv: string }>(await api.get(`/bi-reports/export-csv?category=${reportCategory}`));
    const blob = new Blob([res.csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enterprise Hub"
        description="Multi-branch management, BI custom reporting, third-party integrations, audit governance, and SaaS administration."
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'branches', label: 'Branches' },
          { id: 'integrations', label: 'Integrations' },
          { id: 'bi', label: 'BI Reports' },
          { id: 'audit', label: 'Audit & Governance' },
          { id: 'saas', label: 'SaaS Platform' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === t.id ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'branches' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><Building className="h-4 w-4" /> Add Branch</h3>
            <input className="erp-input" placeholder="Branch Name" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} />
            <input className="erp-input" placeholder="Code (e.g. NYC, LON)" value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input className="erp-input" placeholder="City" value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} />
              <input className="erp-input" placeholder="Country" value={branchForm.country} onChange={(e) => setBranchForm({ ...branchForm, country: e.target.value })} />
            </div>
            <input className="erp-input" placeholder="Timezone (e.g. America/New_York)" value={branchForm.timezone} onChange={(e) => setBranchForm({ ...branchForm, timezone: e.target.value })} />
            <button type="button" onClick={() => createBranch.mutate()} disabled={!branchForm.name || !branchForm.code} className="erp-btn-primary w-full">Create Branch</button>
          </div>
          <div className="lg:col-span-2 erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Organization Branches ({branches.length})</h3>
            {branches.map((b) => (
              <div key={b.id} className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm text-[#20243A]">{b.name} <span className="text-xs text-[#635BDB]">({b.code})</span></p>
                  <p className="text-xs text-[#788096]">{b.city || '—'}, {b.country || '—'} · {b.timezone} · {b.employeeCount} staff · {b.projectCount} projects</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 capitalize">{b.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'integrations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {providers.map((p) => {
            const active = connected.find((c) => c.provider === p.provider && c.status === 'connected');
            return (
              <div key={p.provider} className="erp-card p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-sm text-[#20243A] flex items-center gap-2"><Plug className="h-4 w-4 text-[#635BDB]" /> {p.displayName}</h4>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-[#788096]'}`}>
                      {active ? 'Connected' : 'Available'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#788096]">{p.description}</p>
                </div>
                {active ? (
                  <button type="button" onClick={() => disconnectProvider.mutate(active.id)} className="rounded-xl border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">
                    Disconnect &amp; Revoke
                  </button>
                ) : (
                  <button type="button" onClick={() => connectProvider.mutate(p.provider)} className="erp-btn-primary text-xs py-1.5">
                    Connect {p.displayName}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'bi' && (
        <div className="erp-card p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select className="erp-input w-56" value={reportCategory} onChange={(e) => setReportCategory(e.target.value as any)}>
              <option value="project">Project Report</option>
              <option value="employee">Employee Report</option>
              <option value="finance">Financial Report</option>
              <option value="customer">Customer Report</option>
              <option value="organization">Organization / Branch Report</option>
            </select>
            <button type="button" onClick={() => runBiReport.mutate()} className="erp-btn-primary">Run Report</button>
            <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#20243A] hover:bg-slate-50">
              <Download className="h-4 w-4" /> Export CSV
            </button>
          </div>
          {reportData && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[#788096]">
                    {reportData.columns.map((c: string) => <th key={c} className="py-2 px-3 font-semibold uppercase">{c}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportData.rows.map((r: any, i: number) => (
                    <tr key={i}>
                      {reportData.columns.map((c: string) => <td key={c} className="py-2 px-3 text-[#20243A]">{String(r[c] ?? '—')}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="erp-card p-5 space-y-3">
          <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><Shield className="h-4 w-4 text-[#635BDB]" /> Enterprise Audit Trail ({auditEvents.length})</h3>
          {auditEvents.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#788096]">No audit events recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {auditEvents.map((ev) => (
                <div key={ev.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-[#20243A]">{ev.eventType} · <span className="font-normal text-[#788096]">{ev.summary}</span></p>
                    <p className="text-[11px] text-[#788096]">Entity: {ev.entityType} {ev.entityId ? `(${ev.entityId.slice(0, 8)}...)` : ''}</p>
                  </div>
                  <span className="text-[#788096] whitespace-nowrap">{new Date(ev.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'saas' && (
        <div className="space-y-4">
          {platformUsage && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="erp-card p-4"><p className="text-xs text-[#788096]">Organizations</p><p className="text-xl font-bold text-[#20243A]">{platformUsage.totalOrganizations}</p></div>
              <div className="erp-card p-4"><p className="text-xs text-[#788096]">Active Subscriptions</p><p className="text-xl font-bold text-[#16A34A]">{platformUsage.activeSubscriptions}</p></div>
              <div className="erp-card p-4"><p className="text-xs text-[#788096]">Platform MRR</p><p className="text-xl font-bold text-[#635BDB]">${platformUsage.monthlyRecurringRevenue}</p></div>
              <div className="erp-card p-4"><p className="text-xs text-[#788096]">AI Tokens Used</p><p className="text-xl font-bold text-[#14B8A6]">{platformUsage.totalAiTokens.toLocaleString()}</p></div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {plans.map((plan) => (
              <div key={plan.id} className="erp-card p-4 space-y-2">
                <p className="font-semibold text-[#20243A] flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-[#635BDB]" /> {plan.name}</p>
                <p className="text-2xl font-bold text-[#635BDB]">${Number(plan.monthlyPrice)}<span className="text-xs font-normal text-[#788096]">/mo</span></p>
                <p className="text-[11px] text-[#788096]">Up to {plan.limits?.maxEmployees} staff · {plan.limits?.maxProjects} projects</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
