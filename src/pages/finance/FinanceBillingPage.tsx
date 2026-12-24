import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, DollarSign, FileText, Receipt, Wallet } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { useToast } from '@/components/common/ToastNotification';

export const FinanceBillingPage: React.FC = () => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const showToast = (title: string, variant: 'success' | 'error' | 'warning' | 'info' = 'info') => toast({ title, variant });
  const [tab, setTab] = useState<'invoices' | 'expenses'>('invoices');
  const [expForm, setExpForm] = useState({ categoryName: 'Project Expenses', amount: '', description: '' });
  const [invForm, setInvForm] = useState({ customerId: '', itemDescription: 'Software Development Milestone', quantity: '1', unitPrice: '5000', taxRate: '0' });

  const { data: billingDash } = useQuery({
    queryKey: ['billing-dashboard'],
    queryFn: async () => unwrap<any>(await api.get('/billing/dashboard')),
  });
  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices-list'],
    queryFn: async () => unwrap<any[]>(await api.get('/invoices')),
  });
  const { data: expenses = [] } = useQuery({
    queryKey: ['expenses-list'],
    queryFn: async () => unwrap<any[]>(await api.get('/expenses')),
  });
  const { data: customers = [] } = useQuery({
    queryKey: ['crm-customers'],
    queryFn: async () => unwrap<any[]>(await api.get('/customers')),
  });

  const createInvoice = useMutation({
    mutationFn: () =>
      api.post('/invoices', {
        customerId: invForm.customerId,
        finalize: true,
        items: [
          {
            description: invForm.itemDescription,
            quantity: Number(invForm.quantity || 1),
            unitPrice: Number(invForm.unitPrice || 0),
            taxRate: Number(invForm.taxRate || 0),
          },
        ],
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['invoices-list'] });
      void qc.invalidateQueries({ queryKey: ['billing-dashboard'] });
      showToast('Invoice created & finalized', 'success');
    },
    onError: (e: any) => showToast(e?.response?.data?.message || 'Failed to create invoice', 'error'),
  });

  const recordPayment = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) =>
      api.post(`/invoices/${id}/payments`, { amount, paymentMethod: 'bank_transfer' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['invoices-list'] });
      void qc.invalidateQueries({ queryKey: ['billing-dashboard'] });
      showToast('Payment recorded', 'success');
    },
  });

  const createExpense = useMutation({
    mutationFn: () =>
      api.post('/expenses', {
        categoryName: expForm.categoryName,
        amount: Number(expForm.amount),
        description: expForm.description,
      }),
    onSuccess: () => {
      setExpForm({ categoryName: 'Project Expenses', amount: '', description: '' });
      void qc.invalidateQueries({ queryKey: ['expenses-list'] });
      showToast('Expense submitted for approval', 'success');
    },
  });

  const reviewExpense = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'reject' }) => api.patch(`/expenses/${id}/${action}`, {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['expenses-list'] });
      showToast('Expense status updated', 'success');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance, Expenses & Billing"
        description="Decimal-safe customer invoicing, payment tracking, finalized-invoice audit controls, and employee expense approvals."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Invoiced" value={`$${(billingDash?.totalInvoiced ?? 0).toLocaleString()}`} icon={<FileText className="h-5 w-5" />} accent="primary" />
        <StatCard label="Total Collected" value={`$${(billingDash?.totalCollected ?? 0).toLocaleString()}`} icon={<DollarSign className="h-5 w-5" />} accent="success" />
        <StatCard label="Outstanding" value={`$${(billingDash?.outstandingBalance ?? 0).toLocaleString()}`} icon={<Wallet className="h-5 w-5" />} accent="warning" />
        <StatCard label="Overdue Invoices" value={billingDash?.overdueInvoices ?? 0} icon={<CreditCard className="h-5 w-5" />} accent="danger" />
      </div>

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        {(['invoices', 'expenses'] as const).map((t) => (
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

      {tab === 'invoices' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Create Invoice</h3>
            <select className="erp-input" value={invForm.customerId} onChange={(e) => setInvForm({ ...invForm, customerId: e.target.value })}>
              <option value="">Select Customer...</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input className="erp-input" placeholder="Line item description" value={invForm.itemDescription} onChange={(e) => setInvForm({ ...invForm, itemDescription: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input className="erp-input" type="number" placeholder="Qty" value={invForm.quantity} onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })} />
              <input className="erp-input" type="number" placeholder="Unit Price" value={invForm.unitPrice} onChange={(e) => setInvForm({ ...invForm, unitPrice: e.target.value })} />
            </div>
            <button type="button" onClick={() => createInvoice.mutate()} disabled={!invForm.customerId} className="erp-btn-primary w-full">
              Issue Invoice
            </button>
          </div>
          <div className="lg:col-span-2 erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Invoices ({invoices.length})</h3>
            {invoices.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#788096]">No invoices issued yet.</p>
            ) : (
              invoices.map((inv) => (
                <div key={inv.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-[#20243A]">{inv.invoiceNumber} · {inv.customer?.name || 'Customer'}</p>
                    <p className="text-xs text-[#788096]">
                      Total: {inv.currency} {Number(inv.totalAmount).toLocaleString()} · Balance Due: {inv.currency} {Number(inv.balanceDue).toLocaleString()} · Due {inv.dueDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-[#20243A]">{inv.status}</span>
                    {Number(inv.balanceDue) > 0 && (
                      <button
                        type="button"
                        onClick={() => recordPayment.mutate({ id: inv.id, amount: Number(inv.balanceDue) })}
                        className="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white"
                      >
                        Mark Paid
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><Receipt className="h-4 w-4" /> Submit Expense</h3>
            <select className="erp-input" value={expForm.categoryName} onChange={(e) => setExpForm({ ...expForm, categoryName: e.target.value })}>
              {['Travel', 'Software Subscriptions', 'Hardware', 'Project Expenses', 'Office Expenses', 'Training'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input className="erp-input" type="number" placeholder="Amount (USD)" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
            <textarea className="erp-input" placeholder="Description" value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} />
            <button type="button" onClick={() => createExpense.mutate()} disabled={!expForm.amount} className="erp-btn-primary w-full">
              Submit Expense
            </button>
          </div>
          <div className="lg:col-span-2 erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A]">Expense Requests ({expenses.length})</h3>
            {expenses.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#788096]">No expense requests submitted yet.</p>
            ) : (
              expenses.map((e) => (
                <div key={e.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-[#20243A]">{e.categoryName} · ${Number(e.amount).toLocaleString()}</p>
                    <p className="text-xs text-[#788096]">{e.employee ? `${e.employee.firstName} ${e.employee.lastName}` : 'Employee'} · {e.expenseDate} · {e.description || 'No description'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize">{e.status}</span>
                    {e.status === 'submitted' && (
                      <>
                        <button type="button" onClick={() => reviewExpense.mutate({ id: e.id, action: 'approve' })} className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-xs font-medium text-white">Approve</button>
                        <button type="button" onClick={() => reviewExpense.mutate({ id: e.id, action: 'reject' })} className="rounded-lg bg-[#EF4444] px-2.5 py-1 text-xs font-medium text-white">Reject</button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
