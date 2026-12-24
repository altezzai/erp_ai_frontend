import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Handshake, Plus, Rocket, Target, Users } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { useToast } from '@/components/common/ToastNotification';

export const CrmCustomersPage: React.FC = () => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const showToast = (title: string, variant: 'success' | 'error' | 'warning' | 'info' = 'info') => toast({ title, variant });
  const [tab, setTab] = useState<'leads' | 'opportunities' | 'customers'>('leads');
  const [leadForm, setLeadForm] = useState({ leadName: '', companyName: '', email: '', estimatedValue: '25000', source: 'Inbound' });
  const [oppForm, setOppForm] = useState({ title: '', expectedValue: '40000', customerId: '' });
  const [custForm, setCustForm] = useState({ name: '', industry: '', email: '' });

  const { data: dashboard } = useQuery({
    queryKey: ['crm-dashboard'],
    queryFn: async () => unwrap<any>(await api.get('/crm/dashboard')),
  });
  const { data: leads = [] } = useQuery({
    queryKey: ['crm-leads'],
    queryFn: async () => unwrap<any[]>(await api.get('/crm/leads')),
  });
  const { data: opportunities = [] } = useQuery({
    queryKey: ['crm-opportunities'],
    queryFn: async () => unwrap<any[]>(await api.get('/crm/opportunities')),
  });
  const { data: customers = [] } = useQuery({
    queryKey: ['crm-customers'],
    queryFn: async () => unwrap<any[]>(await api.get('/customers')),
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ['crm-dashboard'] });
    void qc.invalidateQueries({ queryKey: ['crm-leads'] });
    void qc.invalidateQueries({ queryKey: ['crm-opportunities'] });
    void qc.invalidateQueries({ queryKey: ['crm-customers'] });
  };

  const createLead = useMutation({
    mutationFn: () => api.post('/crm/leads', { ...leadForm, estimatedValue: Number(leadForm.estimatedValue || 0) }),
    onSuccess: () => {
      setLeadForm({ leadName: '', companyName: '', email: '', estimatedValue: '25000', source: 'Inbound' });
      invalidateAll();
      showToast('Lead added to pipeline', 'success');
    },
  });

  const createOpp = useMutation({
    mutationFn: () =>
      api.post('/crm/opportunities', {
        title: oppForm.title,
        expectedValue: Number(oppForm.expectedValue || 0),
        customerId: oppForm.customerId || undefined,
      }),
    onSuccess: () => {
      setOppForm({ title: '', expectedValue: '40000', customerId: '' });
      invalidateAll();
      showToast('Opportunity created', 'success');
    },
  });

  const updateStage = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) => api.patch(`/crm/opportunities/${id}/stage`, { stage }),
    onSuccess: () => {
      invalidateAll();
      showToast('Opportunity stage updated', 'success');
    },
  });

  const convertProject = useMutation({
    mutationFn: (id: string) => api.post(`/crm/opportunities/${id}/convert-project`, {}),
    onSuccess: () => {
      invalidateAll();
      showToast('Won opportunity converted into a live ERP project!', 'success');
    },
    onError: (err: any) => showToast(err?.response?.data?.message || 'Conversion failed', 'error'),
  });

  const createCustomer = useMutation({
    mutationFn: () => api.post('/customers', custForm),
    onSuccess: () => {
      setCustForm({ name: '', industry: '', email: '' });
      invalidateAll();
      showToast('Customer created', 'success');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="CRM & Customers"
        description="Manage sales leads, pipeline opportunities, customer accounts, and one-click Won-to-Project conversion."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Leads" value={dashboard?.totalLeads ?? 0} icon={<Target className="h-5 w-5" />} accent="primary" />
        <StatCard label="Customers" value={dashboard?.totalCustomers ?? 0} icon={<Building2 className="h-5 w-5" />} accent="secondary" />
        <StatCard label="Active Pipeline" value={`$${(dashboard?.pipelineValue ?? 0).toLocaleString()}`} icon={<Handshake className="h-5 w-5" />} accent="teal" />
        <StatCard label="Won Revenue" value={`$${(dashboard?.wonValue ?? 0).toLocaleString()}`} icon={<Users className="h-5 w-5" />} accent="success" />
      </div>

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        {(['leads', 'opportunities', 'customers'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-xl px-4 py-2 text-sm font-medium capitalize transition ${
              tab === t ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] hover:bg-slate-100'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'leads' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><Plus className="h-4 w-4" /> New Lead</h3>
            <input className="erp-input" placeholder="Contact Name" value={leadForm.leadName} onChange={(e) => setLeadForm({ ...leadForm, leadName: e.target.value })} />
            <input className="erp-input" placeholder="Company Name" value={leadForm.companyName} onChange={(e) => setLeadForm({ ...leadForm, companyName: e.target.value })} />
            <input className="erp-input" placeholder="Email" value={leadForm.email} onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })} />
            <input className="erp-input" type="number" placeholder="Est. Deal Value" value={leadForm.estimatedValue} onChange={(e) => setLeadForm({ ...leadForm, estimatedValue: e.target.value })} />
            <button type="button" onClick={() => createLead.mutate()} disabled={!leadForm.leadName || !leadForm.companyName} className="erp-btn-primary w-full">
              Add Lead
            </button>
          </div>
          <div className="lg:col-span-2 erp-card p-5">
            <h3 className="font-semibold text-[#20243A] mb-3">Leads Pipeline ({leads.length})</h3>
            <div className="divide-y divide-slate-100">
              {leads.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#788096]">No leads recorded yet.</p>
              ) : (
                leads.map((l) => (
                  <div key={l.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-sm text-[#20243A]">{l.leadName} · <span className="text-[#635BDB]">{l.companyName}</span></p>
                      <p className="text-xs text-[#788096]">{l.email || 'No email'} · Source: {l.source || 'Direct'}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-[#20243A]">${Number(l.estimatedValue || 0).toLocaleString()}</p>
                      <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#20243A]">{l.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'opportunities' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">New Opportunity</h3>
            <input className="erp-input" placeholder="Deal Title" value={oppForm.title} onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })} />
            <input className="erp-input" type="number" placeholder="Expected Value" value={oppForm.expectedValue} onChange={(e) => setOppForm({ ...oppForm, expectedValue: e.target.value })} />
            <select className="erp-input" value={oppForm.customerId} onChange={(e) => setOppForm({ ...oppForm, customerId: e.target.value })}>
              <option value="">Link Existing Customer (optional)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <button type="button" onClick={() => createOpp.mutate()} disabled={!oppForm.title} className="erp-btn-primary w-full">
              Create Opportunity
            </button>
          </div>
          <div className="lg:col-span-2 erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Opportunities ({opportunities.length})</h3>
            {opportunities.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#788096]">No opportunities yet.</p>
            ) : (
              opportunities.map((o) => (
                <div key={o.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-[#20243A]">{o.title}</p>
                    <p className="text-xs text-[#788096]">
                      ${Number(o.expectedValue || 0).toLocaleString()} · Probability: {o.probability}%
                      {o.customer ? ` · ${o.customer.name}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      className="erp-input py-1 text-xs w-32"
                      value={o.stage}
                      onChange={(e) => updateStage.mutate({ id: o.id, stage: e.target.value })}
                    >
                      {['discovery', 'proposal', 'negotiation', 'won', 'lost'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {o.stage === 'won' && !o.convertedProjectId && (
                      <button
                        type="button"
                        onClick={() => convertProject.mutate(o.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#14B8A6] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                      >
                        <Rocket className="h-3.5 w-3.5" /> Convert to Project
                      </button>
                    )}
                    {o.convertedProjectId && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">Project Created</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Add Customer</h3>
            <input className="erp-input" placeholder="Company Name" value={custForm.name} onChange={(e) => setCustForm({ ...custForm, name: e.target.value })} />
            <input className="erp-input" placeholder="Industry" value={custForm.industry} onChange={(e) => setCustForm({ ...custForm, industry: e.target.value })} />
            <input className="erp-input" placeholder="Billing Email" value={custForm.email} onChange={(e) => setCustForm({ ...custForm, email: e.target.value })} />
            <button type="button" onClick={() => createCustomer.mutate()} disabled={!custForm.name} className="erp-btn-primary w-full">
              Save Customer
            </button>
          </div>
          <div className="lg:col-span-2 erp-card p-5">
            <h3 className="font-semibold text-[#20243A] mb-3">Customer Directory ({customers.length})</h3>
            <div className="divide-y divide-slate-100">
              {customers.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#788096]">No customers yet.</p>
              ) : (
                customers.map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-sm text-[#20243A]">{c.name} <span className="text-xs text-[#788096]">({c.code})</span></p>
                      <p className="text-xs text-[#788096]">{c.industry || 'General'} · {c.email || 'No email'}</p>
                    </div>
                    <span className="rounded-full bg-[#F1F0FE] px-2.5 py-0.5 text-xs font-medium text-[#635BDB] capitalize">{c.status}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
