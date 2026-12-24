import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, FileCheck2, FileText, Lock } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { useToast } from '@/components/common/ToastNotification';

export const DocumentsContractsPage: React.FC = () => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const showToast = (title: string, variant: 'success' | 'error' | 'warning' | 'info' = 'info') => toast({ title, variant });
  const [docForm, setDocForm] = useState({ title: '', category: 'project_documents', visibility: 'organization', contentText: '' });
  const [contractForm, setContractForm] = useState({ customerId: '', title: '', startDate: '2026-01-01', endDate: '2026-12-31', contractValue: '60000' });

  const { data: documents = [] } = useQuery({
    queryKey: ['enterprise-documents'],
    queryFn: async () => unwrap<any[]>(await api.get('/documents')),
  });
  const { data: contracts = [] } = useQuery({
    queryKey: ['enterprise-contracts'],
    queryFn: async () => unwrap<any[]>(await api.get('/contracts')),
  });
  const { data: expiring = [] } = useQuery({
    queryKey: ['expiring-contracts'],
    queryFn: async () => unwrap<any[]>(await api.get('/contracts/expiring?days=60')),
  });
  const { data: customers = [] } = useQuery({
    queryKey: ['crm-customers'],
    queryFn: async () => unwrap<any[]>(await api.get('/customers')),
  });

  const createDoc = useMutation({
    mutationFn: () => api.post('/documents', docForm),
    onSuccess: () => {
      setDocForm({ title: '', category: 'project_documents', visibility: 'organization', contentText: '' });
      void qc.invalidateQueries({ queryKey: ['enterprise-documents'] });
      showToast('Document saved with version v1', 'success');
    },
  });

  const createContract = useMutation({
    mutationFn: () => api.post('/contracts', { ...contractForm, contractValue: Number(contractForm.contractValue || 0), status: 'active' }),
    onSuccess: () => {
      setContractForm({ customerId: '', title: '', startDate: '2026-01-01', endDate: '2026-12-31', contractValue: '60000' });
      void qc.invalidateQueries({ queryKey: ['enterprise-contracts'] });
      void qc.invalidateQueries({ queryKey: ['expiring-contracts'] });
      showToast('Contract registered', 'success');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents & Contracts"
        description="Centralized document repository with version history, access policies, and customer contract renewal tracking."
      />

      {expiring.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center gap-3 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
          <span><strong>{expiring.length} contract(s)</strong> expiring within 60 days: {expiring.map((c: any) => `${c.contractNumber} (${c.endDate})`).join(', ')}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="erp-card p-5 space-y-4">
          <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><FileText className="h-4 w-4 text-[#635BDB]" /> Document Vault ({documents.length})</h3>
          <div className="space-y-2 border-b border-slate-100 pb-4">
            <input className="erp-input" placeholder="Document Title" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <select className="erp-input" value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}>
                <option value="project_documents">Project Documents</option>
                <option value="customer_contracts">Customer Contracts</option>
                <option value="company_policies">Company Policies</option>
                <option value="proposals">Proposals</option>
              </select>
              <select className="erp-input" value={docForm.visibility} onChange={(e) => setDocForm({ ...docForm, visibility: e.target.value })}>
                <option value="organization">Organization</option>
                <option value="client_shared">Client Shared</option>
                <option value="private">Private</option>
                <option value="restricted_hr">Restricted HR</option>
              </select>
            </div>
            <textarea className="erp-input" placeholder="Document summary or text content (indexed for AI Document Intelligence)" value={docForm.contentText} onChange={(e) => setDocForm({ ...docForm, contentText: e.target.value })} />
            <button type="button" onClick={() => createDoc.mutate()} disabled={!docForm.title} className="erp-btn-primary w-full">Upload Document</button>
          </div>
          <div className="space-y-2">
            {documents.map((d) => (
              <div key={d.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm text-[#20243A]">{d.title} <span className="text-xs text-[#635BDB]">v{d.currentVersion}</span></p>
                  <p className="text-xs text-[#788096]">{d.category}</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-[#20243A]">
                  <Lock className="h-3 w-3" /> {d.visibility}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="erp-card p-5 space-y-4">
          <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><FileCheck2 className="h-4 w-4 text-[#14B8A6]" /> Customer Contracts ({contracts.length})</h3>
          <div className="space-y-2 border-b border-slate-100 pb-4">
            <select className="erp-input" value={contractForm.customerId} onChange={(e) => setContractForm({ ...contractForm, customerId: e.target.value })}>
              <option value="">Select Customer...</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input className="erp-input" placeholder="Contract Title" value={contractForm.title} onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })} />
            <div className="grid grid-cols-3 gap-2">
              <input className="erp-input" type="date" value={contractForm.startDate} onChange={(e) => setContractForm({ ...contractForm, startDate: e.target.value })} />
              <input className="erp-input" type="date" value={contractForm.endDate} onChange={(e) => setContractForm({ ...contractForm, endDate: e.target.value })} />
              <input className="erp-input" type="number" placeholder="Value" value={contractForm.contractValue} onChange={(e) => setContractForm({ ...contractForm, contractValue: e.target.value })} />
            </div>
            <button type="button" onClick={() => createContract.mutate()} disabled={!contractForm.customerId || !contractForm.title} className="erp-btn-primary w-full">Create Contract</button>
          </div>
          <div className="space-y-2">
            {contracts.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm text-[#20243A]">{c.contractNumber} · {c.title}</p>
                  <p className="text-xs text-[#788096]">{c.customer?.name} · {c.startDate} to {c.endDate} · ${Number(c.contractValue).toLocaleString()}</p>
                </div>
                <span className="rounded-full bg-[#F1F0FE] px-2.5 py-0.5 text-xs font-medium capitalize text-[#635BDB]">{c.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
