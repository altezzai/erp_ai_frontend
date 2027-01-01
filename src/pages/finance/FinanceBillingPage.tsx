import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CreditCard,
  DollarSign,
  Eye,
  FileText,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { FormDialog } from '@/components/common/FormDialog';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { SearchInput } from '@/components/common/SearchInput';
import { useToast } from '@/components/common/ToastNotification';
import { ProjectSelector } from '@/components/projects/ProjectSelector';
import { InvoicePreviewModal, type InvoicePreviewData } from '@/components/finance/InvoicePreviewModal';
import { amountToInrWords, formatInr } from '@/lib/amountToWords';
import { formatDate, getApiErrorMessage } from '@/lib/utils';

interface LineItemDraft {
  description: string;
  hsnCode: string;
  quantity: string;
  unitPrice: string;
}

export const FinanceBillingPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const showToast = (title: string, variant: 'success' | 'error' | 'warning' | 'info' = 'info', description?: string) =>
    toast({ title, description, variant });

  const [tab, setTab] = useState<'invoices' | 'customers' | 'expenses'>('invoices');
  const [customerSearch, setCustomerSearch] = useState('');
  const [createInvoiceOpen, setCreateInvoiceOpen] = useState(false);
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [editingInvoiceNumber, setEditingInvoiceNumber] = useState<string | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [deleteInvoiceTarget, setDeleteInvoiceTarget] = useState<InvoicePreviewData | null>(null);
  const [deleteCustomerTarget, setDeleteCustomerTarget] = useState<any | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<InvoicePreviewData | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  // Invoice form state
  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultDueIso = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const [customerId, setCustomerId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [projectName, setProjectName] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(defaultDueIso);
  const [taxType, setTaxType] = useState<'IGST' | 'CGST_SGST' | 'NONE'>('IGST');
  const [taxRate, setTaxRate] = useState('18');
  const [notes, setNotes] = useState('');
  const [termsAndConditions, setTermsAndConditions] = useState('');
  const [includeSignature, setIncludeSignature] = useState(true);
  const [invoiceFormError, setInvoiceFormError] = useState<string | null>(null);
  const [lineItems, setLineItems] = useState<LineItemDraft[]>([
    { description: '', hsnCode: '', quantity: '1', unitPrice: '' },
  ]);

  // Quick Add Customer modal state
  const [custName, setCustName] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custGstin, setCustGstin] = useState('');
  const [custAddress, setCustAddress] = useState('');

  // Expense form state
  const [expForm, setExpForm] = useState({ categoryName: 'Project Expenses', amount: '', description: '' });

  const { data: billingDash } = useQuery({
    queryKey: ['billing-dashboard'],
    queryFn: async () => unwrap<any>(await api.get('/billing/dashboard')),
  });
  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices-list'],
    queryFn: async () => unwrap<InvoicePreviewData[]>(await api.get('/invoices')),
  });
  const { data: expenses = [] } = useQuery({
    queryKey: ['expenses-list'],
    queryFn: async () => unwrap<any[]>(await api.get('/expenses')),
  });
  const { data: customers = [] } = useQuery({
    queryKey: ['crm-customers'],
    queryFn: async () => unwrap<any[]>(await api.get('/customers')),
  });

  const liveTotals = useMemo(() => {
    const subtotal = lineItems.reduce(
      (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
      0,
    );
    const rate = taxType === 'NONE' ? 0 : Number(taxRate) || 0;
    const taxAmount = Number(((subtotal * rate) / 100).toFixed(2));
    const total = Number((subtotal + taxAmount).toFixed(2));
    return { subtotal, rate, taxAmount, total };
  }, [lineItems, taxType, taxRate]);

  const updateLine = (idx: number, patch: Partial<LineItemDraft>) => {
    setLineItems((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const addLine = () => {
    setLineItems((prev) => [...prev, { description: '', hsnCode: '', quantity: '1', unitPrice: '' }]);
  };

  const removeLine = (idx: number) => {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const resetInvoiceForm = () => {
    setEditingInvoiceId(null);
    setEditingInvoiceNumber(null);
    setCustomerId('');
    setProjectId('');
    setProjectName('');
    setInvoiceDate(todayIso);
    setDueDate(defaultDueIso);
    setTaxType('IGST');
    setTaxRate('18');
    setNotes('');
    setTermsAndConditions('');
    setIncludeSignature(true);
    setInvoiceFormError(null);
    setLineItems([{ description: '', hsnCode: '', quantity: '1', unitPrice: '' }]);
  };

  const openCreateInvoiceModal = () => {
    resetInvoiceForm();
    setCreateInvoiceOpen(true);
  };

  const handleOpenEditInvoice = async (inv: InvoicePreviewData) => {
    setLoadingEditId(inv.id);
    setInvoiceFormError(null);
    try {
      let full = inv;
      try {
        full = unwrap<InvoicePreviewData>(await api.get(`/invoices/${inv.id}`));
      } catch {
        // Fallback to list row
      }
      setEditingInvoiceId(full.id);
      setEditingInvoiceNumber(full.invoiceNumber);
      setCustomerId(full.customer?.id || '');
      setProjectId(full.project?.id || '');
      setProjectName(full.projectName || '');
      setInvoiceDate((full.invoiceDate || full.issueDate || todayIso).slice(0, 10));
      setDueDate((full.dueDate || defaultDueIso).slice(0, 10));
      const resolvedTaxType = (full.taxType as 'IGST' | 'CGST_SGST' | 'NONE') || 'IGST';
      setTaxType(resolvedTaxType);
      setTaxRate(String(full.taxRate ?? (resolvedTaxType === 'NONE' ? 0 : 18)));
      setNotes(full.notes || '');
      setTermsAndConditions(full.termsAndConditions || '');
      setIncludeSignature(full.includeSignature !== false);
      const loadedItems = (full.items ?? []).map((it) => ({
        description: it.description || '',
        hsnCode: it.hsnCode || '',
        quantity: String(it.quantity ?? 1),
        unitPrice: String(it.unitPrice ?? ''),
      }));
      setLineItems(
        loadedItems.length > 0
          ? loadedItems
          : [{ description: '', hsnCode: '', quantity: '1', unitPrice: '' }],
      );
      setCreateInvoiceOpen(true);
    } finally {
      setLoadingEditId(null);
    }
  };

  const openCreateCustomerModal = () => {
    setEditingCustomerId(null);
    setCustName('');
    setCustEmail('');
    setCustPhone('');
    setCustGstin('');
    setCustAddress('');
    setAddCustomerOpen(true);
  };

  const openEditCustomerModal = (c: any) => {
    setEditingCustomerId(c.id);
    setCustName(c.name || '');
    setCustEmail(c.email || '');
    setCustPhone(c.phone || '');
    setCustGstin(c.gstin || '');
    setCustAddress(c.billingAddress || c.address || '');
    setAddCustomerOpen(true);
  };

  const createCustomerMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: custName.trim(),
        email: custEmail.trim() || null,
        phone: custPhone.trim() || null,
        gstin: custGstin.trim().toUpperCase() || null,
        billingAddress: custAddress.trim() || null,
      };
      if (editingCustomerId) {
        return unwrap<{ id: string; name: string }>(
          await api.patch(`/customers/${editingCustomerId}`, payload),
        );
      }
      return unwrap<{ id: string; name: string }>(await api.post('/customers', payload));
    },
    onSuccess: (saved) => {
      const wasEdit = Boolean(editingCustomerId);
      void qc.invalidateQueries({ queryKey: ['crm-customers'] });
      void qc.invalidateQueries({ queryKey: ['invoices-list'] });
      if (!wasEdit) setCustomerId(saved.id);
      setAddCustomerOpen(false);
      setEditingCustomerId(null);
      setCustName('');
      setCustEmail('');
      setCustPhone('');
      setCustGstin('');
      setCustAddress('');
      showToast(
        wasEdit ? 'Customer updated' : 'Customer added',
        'success',
        wasEdit ? `${saved.name}'s billing details have been saved.` : `${saved.name} is ready for invoicing.`,
      );
    },
    onError: (e) =>
      showToast(
        editingCustomerId ? 'Failed to update customer' : 'Failed to add customer',
        'error',
        getApiErrorMessage(e),
      ),
  });

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      [c.name, c.gstin, c.email, c.phone, c.billingAddress]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [customers, customerSearch]);

  const createInvoice = useMutation({
    mutationFn: async () => {
      const effectiveRate = taxType === 'NONE' ? 0 : Number(taxRate) || 0;
      const payload = {
        customerId,
        projectId: projectId || null,
        projectName: projectName.trim() || null,
        invoiceDate,
        dueDate,
        currency: 'INR',
        taxType,
        taxRate: effectiveRate,
        notes: notes.trim() || null,
        termsAndConditions: termsAndConditions.trim() || null,
        includeSignature,
        items: lineItems
          .filter((it) => it.description.trim())
          .map((it) => ({
            description: it.description.trim(),
            hsnCode: it.hsnCode.trim() || undefined,
            quantity: Number(it.quantity || 1),
            unitPrice: Number(it.unitPrice || 0),
            taxRate: effectiveRate,
          })),
      };

      if (editingInvoiceId) {
        return unwrap<InvoicePreviewData>(await api.patch(`/invoices/${editingInvoiceId}`, payload));
      }
      return unwrap<InvoicePreviewData>(await api.post('/invoices', { ...payload, finalize: true }));
    },
    onSuccess: (saved) => {
      const wasEdit = Boolean(editingInvoiceId);
      void qc.invalidateQueries({ queryKey: ['invoices-list'] });
      void qc.invalidateQueries({ queryKey: ['billing-dashboard'] });
      setCreateInvoiceOpen(false);
      resetInvoiceForm();
      showToast(
        wasEdit ? 'Tax Invoice updated' : 'Tax Invoice issued',
        'success',
        `${saved.invoiceNumber} is ready to preview & download.`,
      );
      void handleOpenPreview(saved);
    },
    onError: (e) => {
      const msg = getApiErrorMessage(e, editingInvoiceId ? 'Failed to update invoice' : 'Failed to create invoice');
      setInvoiceFormError(msg);
      showToast(editingInvoiceId ? 'Failed to update invoice' : 'Failed to create invoice', 'error', msg);
    },
  });

  const handleOpenPreview = async (inv: InvoicePreviewData) => {
    setLoadingPreviewId(inv.id);
    try {
      const full = unwrap<InvoicePreviewData>(await api.get(`/invoices/${inv.id}`));
      setPreviewInvoice(full);
    } catch {
      // Fallback to list row data if /invoices/:id isn't available yet
      setPreviewInvoice(inv);
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const recordPayment = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) =>
      api.post(`/invoices/${id}/payments`, { amount, paymentMethod: 'bank_transfer' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['invoices-list'] });
      void qc.invalidateQueries({ queryKey: ['billing-dashboard'] });
      showToast('Payment recorded', 'success');
    },
  });

  const deleteInvoiceMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/invoices/${id}`),
    onSuccess: () => {
      setDeleteInvoiceTarget(null);
      void qc.invalidateQueries({ queryKey: ['invoices-list'] });
      void qc.invalidateQueries({ queryKey: ['billing-dashboard'] });
      void qc.invalidateQueries({ queryKey: ['trash', 'invoices'] });
      showToast('Invoice moved to Trash', 'success');
    },
    onError: (e) => showToast('Delete failed', 'error', getApiErrorMessage(e)),
  });

  const deleteCustomerMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/customers/${id}`),
    onSuccess: () => {
      setDeleteCustomerTarget(null);
      void qc.invalidateQueries({ queryKey: ['crm-customers'] });
      void qc.invalidateQueries({ queryKey: ['trash', 'customers'] });
      showToast('Customer moved to Trash', 'success');
    },
    onError: (e) => showToast('Delete failed', 'error', getApiErrorMessage(e)),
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

  const canSubmitInvoice =
    Boolean(customerId) &&
    lineItems.some((it) => it.description.trim() && Number(it.unitPrice) > 0 && Number(it.quantity) > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance, Expenses & Billing"
        description="Issue GST Tax Invoices, preview & download PDFs, track payments, and manage expenses."
        actions={
          tab === 'invoices' ? (
            <button type="button" onClick={openCreateInvoiceModal} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> Create Tax Invoice
            </button>
          ) : tab === 'customers' ? (
            <button type="button" onClick={openCreateCustomerModal} className="erp-btn-primary">
              <UserPlus className="h-4 w-4" /> Add Customer
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Invoiced" value={formatInr(billingDash?.totalInvoiced ?? 0)} icon={<FileText className="h-5 w-5" />} accent="primary" />
        <StatCard label="Total Collected" value={formatInr(billingDash?.totalCollected ?? 0)} icon={<DollarSign className="h-5 w-5" />} accent="success" />
        <StatCard label="Outstanding" value={formatInr(billingDash?.outstandingBalance ?? 0)} icon={<Wallet className="h-5 w-5" />} accent="warning" />
        <StatCard label="Overdue Invoices" value={billingDash?.overdueInvoices ?? 0} icon={<CreditCard className="h-5 w-5" />} accent="danger" />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            { key: 'invoices', label: `Invoices (${invoices.length})` },
            { key: 'customers', label: `Customers (${customers.length})` },
            { key: 'expenses', label: `Expenses (${expenses.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === t.key ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'invoices' && (
        <div className="erp-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-[#20243A]">Tax Invoices ({invoices.length})</h3>
            <p className="text-xs text-[#788096]">
              Seller GSTIN &amp; billing address are pulled from <strong>Organization</strong> settings.
            </p>
          </div>
          {invoices.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#20243A]">No invoices issued yet</p>
              <p className="text-xs text-[#788096]">Click &ldquo;Create Tax Invoice&rdquo; to generate your first GST invoice.</p>
            </div>
          ) : (
            invoices.map((inv) => (
              <div key={inv.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/50 transition">
                <div>
                  <p className="font-semibold text-sm text-[#20243A]">
                    {inv.invoiceNumber} · {inv.customer?.name || 'Customer'}
                    {(inv.project?.name || inv.projectName) && (
                      <span className="ml-2 rounded-md bg-[#F1F0FE] px-2 py-0.5 text-[11px] font-medium text-[#635BDB]">
                        {inv.project?.name || inv.projectName}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[#788096] mt-0.5">
                    Total: <strong className="text-[#20243A]">{formatInr(Number(inv.totalAmount))}</strong> · Balance Due:{' '}
                    {formatInr(Number(inv.balanceDue ?? 0))} · Due {formatDate(inv.dueDate)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-[#20243A]">
                    {inv.status}
                  </span>
                  <button
                    type="button"
                    disabled={loadingPreviewId === inv.id}
                    onClick={() => handleOpenPreview(inv)}
                    className="erp-btn-secondary py-1.5 px-3 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#635BDB]" />
                    {loadingPreviewId === inv.id ? 'Loading...' : 'Preview / PDF'}
                  </button>
                  {inv.status !== 'paid' && (
                    <>
                      <button
                        type="button"
                        disabled={loadingEditId === inv.id}
                        onClick={() => handleOpenEditInvoice(inv)}
                        className="erp-btn-secondary py-1.5 px-3 text-xs"
                        title="Edit unpaid invoice"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#788096]" />
                        {loadingEditId === inv.id ? 'Opening...' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteInvoiceTarget(inv)}
                        className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444] transition"
                        title="Move invoice to Trash"
                        aria-label={`Delete ${inv.invoiceNumber}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  {Number(inv.balanceDue) > 0 && (
                    <button
                      type="button"
                      onClick={() => recordPayment.mutate({ id: inv.id, amount: Number(inv.balanceDue) })}
                      className="rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 transition"
                    >
                      Mark Paid
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'customers' && (
        <div className="erp-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-slate-50/50">
            <div>
              <h3 className="text-sm font-semibold text-[#20243A]">Clients &amp; Customers ({customers.length})</h3>
              <p className="text-xs text-[#788096]">Manage buyer billing addresses, GSTINs, and contact details for Tax Invoices.</p>
            </div>
            <SearchInput
              value={customerSearch}
              onChange={setCustomerSearch}
              placeholder="Search name, GSTIN, email..."
              className="w-full sm:w-64"
            />
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#20243A]">
                {customerSearch ? 'No matching customers' : 'No customers added yet'}
              </p>
              <p className="text-xs text-[#788096]">
                {customerSearch
                  ? 'Try a different search term.'
                  : 'Click "Add Customer" to save client billing details and GSTIN.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredCustomers.map((c) => {
                const invCount = invoices.filter((inv) => inv.customer?.id === c.id).length;
                return (
                  <div
                    key={c.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50/60 transition"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#635BDB] shrink-0" />
                        <p className="text-sm font-semibold text-[#20243A] truncate">{c.name}</p>
                        {c.gstin && (
                          <span className="rounded-md bg-[#F1F0FE] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#635BDB]">
                            GSTIN: {c.gstin}
                          </span>
                        )}
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-[#788096]">
                          {invCount} invoice{invCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      {(c.billingAddress || c.address) && (
                        <p className="text-xs text-[#788096] flex items-start gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-400" />
                          <span className="whitespace-pre-line">{c.billingAddress || c.address}</span>
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#788096]">
                        {c.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3.5 w-3.5 text-slate-400" /> {c.email}
                          </span>
                        )}
                        {c.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-slate-400" /> {c.phone}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditCustomerModal(c)}
                        className="erp-btn-secondary py-1.5 px-3 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#635BDB]" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteCustomerTarget(c)}
                        className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444] transition"
                        title="Move customer to Trash"
                        aria-label={`Delete ${c.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="erp-card p-5 space-y-3 h-fit">
            <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><Receipt className="h-4 w-4" /> Submit Expense</h3>
            <select className="erp-input" value={expForm.categoryName} onChange={(e) => setExpForm({ ...expForm, categoryName: e.target.value })}>
              {['Travel', 'Software Subscriptions', 'Hardware', 'Project Expenses', 'Office Expenses', 'Training'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input className="erp-input" type="number" placeholder="Amount (Rs.)" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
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
                    <p className="font-semibold text-sm text-[#20243A]">{e.categoryName} · {formatInr(Number(e.amount))}</p>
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

      {/* Create / Edit Tax Invoice Modal */}
      <FormDialog
        open={createInvoiceOpen}
        onClose={() => {
          setCreateInvoiceOpen(false);
          resetInvoiceForm();
        }}
        title={editingInvoiceId ? `Edit Tax Invoice — ${editingInvoiceNumber ?? ''}` : 'Create GST Tax Invoice'}
        description="Seller details and GSTIN are loaded automatically from Organization settings."
        maxWidth="xl"
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setInvoiceFormError(null);
            if (!customerId) {
              setInvoiceFormError('Please select or add a Buyer / Customer.');
              return;
            }
            const validItems = lineItems.filter(
              (it) => it.description.trim() && Number(it.quantity) > 0 && Number(it.unitPrice) >= 0 && it.unitPrice !== '',
            );
            if (validItems.length === 0) {
              setInvoiceFormError('Please enter at least one line item with description, quantity, and rate.');
              return;
            }
            createInvoice.mutate();
          }}
          className="space-y-5"
        >
          {invoiceFormError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#EF4444]">
              {invoiceFormError}
            </div>
          )}
          {/* Buyer & Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="erp-label mb-0">Buyer / Customer *</label>
                <button
                  type="button"
                  onClick={openCreateCustomerModal}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#635BDB] hover:underline"
                >
                  <UserPlus className="h-3.5 w-3.5" /> New Customer
                </button>
              </div>
              <select
                required
                className="erp-input"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}{c.gstin ? ` (${c.gstin})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="erp-label">Project (optional)</label>
              <div className="grid grid-cols-2 gap-2">
                <ProjectSelector value={projectId} onChange={setProjectId} placeholder="Pick project" />
                <input
                  className="erp-input"
                  placeholder="Or custom name"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="erp-label">Invoice Date *</label>
              <input
                required
                type="date"
                className="erp-input"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
              />
            </div>

            <div>
              <label className="erp-label">Due Date *</label>
              <input
                required
                type="date"
                className="erp-input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2.5 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <label className="erp-label mb-0">Line Items *</label>
              <button type="button" onClick={addLine} className="inline-flex items-center gap-1 text-xs font-semibold text-[#635BDB] hover:underline">
                <Plus className="h-3.5 w-3.5" /> Add Item
              </button>
            </div>

            <div className="space-y-2">
              {lineItems.map((row, idx) => {
                const rowAmt = (Number(row.quantity) || 0) * (Number(row.unitPrice) || 0);
                return (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-slate-50/50 p-2.5">
                    <input
                      required
                      className="erp-input col-span-12 sm:col-span-5 text-xs bg-white"
                      placeholder="Item / Service description"
                      value={row.description}
                      onChange={(e) => updateLine(idx, { description: e.target.value })}
                    />
                    <input
                      className="erp-input col-span-4 sm:col-span-2 text-xs bg-white"
                      placeholder="HSN / SAC"
                      value={row.hsnCode}
                      onChange={(e) => updateLine(idx, { hsnCode: e.target.value })}
                    />
                    <input
                      required
                      type="number"
                      min={0.01}
                      step="any"
                      className="erp-input col-span-4 sm:col-span-2 text-xs bg-white"
                      placeholder="Qty"
                      value={row.quantity}
                      onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                    />
                    <input
                      required
                      type="number"
                      min={0}
                      step="any"
                      className="erp-input col-span-4 sm:col-span-2 text-xs bg-white"
                      placeholder="Rate (Rs.)"
                      value={row.unitPrice}
                      onChange={(e) => updateLine(idx, { unitPrice: e.target.value })}
                    />
                    <div className="col-span-12 sm:col-span-1 flex items-center justify-between sm:justify-end gap-1">
                      <span className="text-xs font-semibold text-[#20243A] sm:hidden">{formatInr(rowAmt)}</span>
                      {lineItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#EF4444]"
                          title="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* GST & Terms */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Tax Type</label>
                  <select
                    className="erp-input"
                    value={taxType}
                    onChange={(e) => setTaxType(e.target.value as typeof taxType)}
                  >
                    <option value="IGST">IGST</option>
                    <option value="CGST_SGST">CGST + SGST</option>
                    <option value="NONE">No Tax (0%)</option>
                  </select>
                </div>
                <div>
                  <label className="erp-label">Tax Rate (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    disabled={taxType === 'NONE'}
                    className="erp-input"
                    value={taxType === 'NONE' ? '0' : taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="erp-label">Notes (optional)</label>
                <textarea
                  rows={2}
                  className="erp-input text-xs"
                  placeholder="e.g. Bank details, PO reference, or special note for the client..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <div>
                <label className="erp-label">Terms &amp; Conditions</label>
                <textarea
                  rows={2}
                  className="erp-input text-xs"
                  placeholder="e.g. This invoice covers the months of October and November."
                  value={termsAndConditions}
                  onChange={(e) => setTermsAndConditions(e.target.value)}
                />
              </div>
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSignature}
                  onChange={(e) => setIncludeSignature(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#635BDB]"
                />
                <span className="text-[#20243A]">
                  <strong>Include Authorised Signatory signature</strong>
                  {!user?.organization?.signatureUrl && (
                    <span className="block text-[#788096] mt-0.5">
                      Upload a signature image in Organization settings to display it on invoices.
                    </span>
                  )}
                </span>
              </label>
            </div>

            {/* Live Calculation Summary */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#788096]">Subtotal</span>
                <span className="font-semibold text-[#20243A]">{formatInr(liveTotals.subtotal)}</span>
              </div>
              {taxType === 'CGST_SGST' && liveTotals.taxAmount > 0 ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#788096]">CGST ({liveTotals.rate / 2}%)</span>
                    <span className="font-semibold text-[#20243A]">{formatInr(liveTotals.taxAmount / 2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#788096]">SGST ({liveTotals.rate / 2}%)</span>
                    <span className="font-semibold text-[#20243A]">{formatInr(liveTotals.taxAmount / 2)}</span>
                  </div>
                </>
              ) : liveTotals.taxAmount > 0 ? (
                <div className="flex justify-between">
                  <span className="text-[#788096]">IGST ({liveTotals.rate}%)</span>
                  <span className="font-semibold text-[#20243A]">{formatInr(liveTotals.taxAmount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#20243A]">
                <span>Total Amount</span>
                <span className="text-[#635BDB]">{formatInr(liveTotals.total)}</span>
              </div>
              <p className="text-[11px] text-[#788096] pt-1 leading-relaxed">
                {amountToInrWords(liveTotals.total)}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setCreateInvoiceOpen(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmitInvoice || createInvoice.isPending}
              className="erp-btn-primary"
            >
              {createInvoice.isPending
                ? editingInvoiceId
                  ? 'Saving...'
                  : 'Issuing...'
                : editingInvoiceId
                  ? 'Save & Preview Invoice'
                  : 'Issue & Preview Invoice'}
            </button>
          </div>
        </form>
      </FormDialog>

      {/* Add / Edit Customer Modal */}
      <FormDialog
        open={addCustomerOpen}
        onClose={() => {
          setAddCustomerOpen(false);
          setEditingCustomerId(null);
        }}
        title={editingCustomerId ? 'Edit Customer (Buyer)' : 'Add Customer (Buyer)'}
        description="Customer billing address and GSTIN will appear under BUYER / BILL TO on Tax Invoices."
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCustomerMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="erp-label">Customer / Company Name *</label>
            <input
              required
              className="erp-input"
              placeholder="e.g. Prestige Public School, Kozhikode"
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
            />
          </div>
          <div>
            <label className="erp-label">Billing Address</label>
            <textarea
              rows={3}
              className="erp-input text-xs"
              placeholder="Full street address, city, state, PIN code"
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="erp-label">Buyer GSTIN</label>
              <input
                className="erp-input uppercase font-mono text-xs"
                placeholder="Optional"
                value={custGstin}
                onChange={(e) => setCustGstin(e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className="erp-label">Phone</label>
              <input
                className="erp-input"
                placeholder="Optional"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="erp-label">Email</label>
            <input
              type="email"
              className="erp-input"
              placeholder="Optional"
              value={custEmail}
              onChange={(e) => setCustEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddCustomerOpen(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!custName.trim() || createCustomerMutation.isPending}
              className="erp-btn-primary"
            >
              {createCustomerMutation.isPending
                ? editingCustomerId
                  ? 'Saving...'
                  : 'Adding...'
                : editingCustomerId
                  ? 'Save Customer'
                  : 'Add Customer'}
            </button>
          </div>
        </form>
      </FormDialog>

      {/* A4 Tax Invoice Preview & PDF Download Modal */}
      <InvoicePreviewModal
        invoice={previewInvoice}
        fallbackOrg={user?.organization}
        onClose={() => setPreviewInvoice(null)}
      />

      <ConfirmationDialog
        open={Boolean(deleteInvoiceTarget)}
        onClose={() => setDeleteInvoiceTarget(null)}
        onConfirm={() => deleteInvoiceTarget && deleteInvoiceMutation.mutate(deleteInvoiceTarget.id)}
        title="Move Invoice to Trash"
        description={`Move unpaid invoice "${deleteInvoiceTarget?.invoiceNumber}" to Trash? You can restore or permanently delete it later from Trash.`}
        confirmLabel="Move to Trash"
        isLoading={deleteInvoiceMutation.isPending}
      />

      <ConfirmationDialog
        open={Boolean(deleteCustomerTarget)}
        onClose={() => setDeleteCustomerTarget(null)}
        onConfirm={() => deleteCustomerTarget && deleteCustomerMutation.mutate(deleteCustomerTarget.id)}
        title="Move Customer to Trash"
        description={`Move "${deleteCustomerTarget?.name}" to Trash? You can restore or permanently delete them later from Trash.`}
        confirmLabel="Move to Trash"
        isLoading={deleteCustomerMutation.isPending}
      />
    </div>
  );
};
