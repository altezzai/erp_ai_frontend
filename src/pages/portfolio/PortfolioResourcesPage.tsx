import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Layers, Users } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { useToast } from '@/components/common/ToastNotification';

export const PortfolioResourcesPage: React.FC = () => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const showToast = (title: string, variant: 'success' | 'error' | 'warning' | 'info' = 'info') => toast({ title, variant });
  const [tab, setTab] = useState<'portfolios' | 'resources'>('portfolios');
  const [portfolioForm, setPortfolioForm] = useState({ name: '', budget: '150000', description: '' });
  const [allocForm, setAllocForm] = useState({ employeeId: '', projectId: '', allocationPercent: '50', startDate: '2026-05-01', endDate: '2026-06-30' });

  const { data: portfolios = [] } = useQuery({
    queryKey: ['portfolios'],
    queryFn: async () => unwrap<any[]>(await api.get('/portfolios')),
  });
  const { data: capacity } = useQuery({
    queryKey: ['resource-capacity'],
    queryFn: async () => unwrap<any>(await api.get('/resource-planning/capacity')),
  });
  const { data: projects = [] } = useQuery({
    queryKey: ['projects-mini'],
    queryFn: async () => {
      const res = unwrap<any>(await api.get('/projects'));
      return Array.isArray(res) ? res : res?.items || [];
    },
  });

  const createPortfolio = useMutation({
    mutationFn: () => api.post('/portfolios', { ...portfolioForm, budget: Number(portfolioForm.budget || 0) }),
    onSuccess: () => {
      setPortfolioForm({ name: '', budget: '150000', description: '' });
      void qc.invalidateQueries({ queryKey: ['portfolios'] });
      showToast('Portfolio created', 'success');
    },
  });

  const createAllocation = useMutation({
    mutationFn: () =>
      api.post('/resource-planning/allocations', {
        ...allocForm,
        allocationPercent: Number(allocForm.allocationPercent),
      }),
    onSuccess: (res: any) => {
      void qc.invalidateQueries({ queryKey: ['resource-capacity'] });
      const warn = res?.data?.data?.overallocatedWarning;
      showToast(warn ? 'Allocation saved (Warning: Employee exceeds 100% capacity)' : 'Resource allocation saved', warn ? 'warning' : 'success');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Portfolios & Resource Capacity"
        description="Manage strategic project portfolios, budgets, and leave-aware employee capacity allocations."
      />

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatCard label="Portfolios" value={portfolios.length} icon={<Layers className="h-5 w-5" />} accent="primary" />
        <StatCard label="Available Staff" value={capacity?.availableCount ?? 0} icon={<Users className="h-5 w-5" />} accent="success" />
        <StatCard label="Fully Allocated" value={capacity?.fullyAllocatedCount ?? 0} icon={<Briefcase className="h-5 w-5" />} accent="secondary" />
        <StatCard label="Overallocated" value={capacity?.overallocatedCount ?? 0} icon={<Users className="h-5 w-5" />} accent="danger" />
      </div>

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        {(['portfolios', 'resources'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-xl px-4 py-2 text-sm font-medium capitalize transition ${
              tab === t ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] hover:bg-slate-100'
            }`}
          >
            {t === 'portfolios' ? 'Project Portfolios' : 'Resource Capacity'}
          </button>
        ))}
      </div>

      {tab === 'portfolios' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Create Portfolio</h3>
            <input className="erp-input" placeholder="Portfolio Name" value={portfolioForm.name} onChange={(e) => setPortfolioForm({ ...portfolioForm, name: e.target.value })} />
            <input className="erp-input" type="number" placeholder="Budget (USD)" value={portfolioForm.budget} onChange={(e) => setPortfolioForm({ ...portfolioForm, budget: e.target.value })} />
            <textarea className="erp-input" placeholder="Strategic description" value={portfolioForm.description} onChange={(e) => setPortfolioForm({ ...portfolioForm, description: e.target.value })} />
            <button type="button" onClick={() => createPortfolio.mutate()} disabled={!portfolioForm.name} className="erp-btn-primary w-full">Save Portfolio</button>
          </div>
          <div className="lg:col-span-2 erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Enterprise Portfolios ({portfolios.length})</h3>
            {portfolios.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#788096]">No portfolios created yet.</p>
            ) : (
              portfolios.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm text-[#20243A]">{p.name}</p>
                    <p className="text-xs text-[#788096]">{p.projectCount} project(s) · {p.openRisks} open risk(s) · Budget: ${Number(p.budget || 0).toLocaleString()}</p>
                  </div>
                  <span className="rounded-full bg-[#F1F0FE] px-2.5 py-0.5 text-xs font-medium capitalize text-[#635BDB]">{p.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Allocate Resource</h3>
            <select className="erp-input" value={allocForm.employeeId} onChange={(e) => setAllocForm({ ...allocForm, employeeId: e.target.value })}>
              <option value="">Select Employee...</option>
              {(capacity?.employees || []).map((e: any) => <option key={e.employeeId} value={e.employeeId}>{e.name} ({e.allocatedPercent}%)</option>)}
            </select>
            <select className="erp-input" value={allocForm.projectId} onChange={(e) => setAllocForm({ ...allocForm, projectId: e.target.value })}>
              <option value="">Select Project...</option>
              {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input className="erp-input" type="number" placeholder="Allocation %" value={allocForm.allocationPercent} onChange={(e) => setAllocForm({ ...allocForm, allocationPercent: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input className="erp-input" type="date" value={allocForm.startDate} onChange={(e) => setAllocForm({ ...allocForm, startDate: e.target.value })} />
              <input className="erp-input" type="date" value={allocForm.endDate} onChange={(e) => setAllocForm({ ...allocForm, endDate: e.target.value })} />
            </div>
            <button type="button" onClick={() => createAllocation.mutate()} disabled={!allocForm.employeeId || !allocForm.projectId} className="erp-btn-primary w-full">Assign Allocation</button>
          </div>
          <div className="lg:col-span-2 erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Team Capacity Matrix ({capacity?.asOfDate})</h3>
            {(capacity?.employees || []).map((e: any) => (
              <div key={e.employeeId} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-sm text-[#20243A]">{e.name}</p>
                  <p className="text-xs text-[#788096]">Allocated: {e.allocatedPercent}% · Available: {e.availablePercent}%</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                  e.status === 'overallocated' ? 'bg-red-50 text-red-700' : e.status === 'on_leave' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
                }`}>
                  {e.status.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
