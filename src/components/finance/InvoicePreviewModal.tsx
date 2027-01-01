import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, X } from 'lucide-react';
import { amountToInrWords, formatInr } from '@/lib/amountToWords';
import type { Organization } from '@/types/erp';

export interface InvoicePreviewItem {
  id?: string;
  description: string;
  hsnCode?: string | null;
  quantity: number;
  unitPrice: number;
  taxRate?: number;
  lineTotal?: number;
}

export interface InvoicePreviewData {
  id: string;
  invoiceNumber: string;
  invoiceDate?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  createdAt?: string | null;
  status?: string;
  currency?: string;
  projectName?: string | null;
  project?: { id: string; name: string } | null;
  taxType?: 'IGST' | 'CGST_SGST' | 'NONE' | string;
  taxRate?: number;
  subtotal?: number;
  taxAmount?: number;
  totalAmount: number;
  balanceDue?: number;
  termsAndConditions?: string | null;
  notes?: string | null;
  includeSignature?: boolean;
  customer?: {
    id?: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    billingAddress?: string | null;
    address?: string | null;
    gstin?: string | null;
  } | null;
  organization?: Partial<Organization> | null;
  items?: InvoicePreviewItem[];
}

interface InvoicePreviewModalProps {
  invoice: InvoicePreviewData | null;
  fallbackOrg?: Partial<Organization> | null;
  onClose: () => void;
}

function formatInvoiceDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function buildOrgAddressLines(org?: Partial<Organization> | null): string[] {
  if (!org) return [];
  const lines: string[] = [];
  if (org.address) {
    lines.push(...org.address.split('\n').map((l) => l.trim()).filter(Boolean));
  }
  const cityLine = [org.city, org.state, org.postalCode].filter(Boolean).join(', ');
  if (cityLine) lines.push(cityLine);
  if (org.country && !cityLine.toLowerCase().includes(org.country.toLowerCase())) {
    lines.push(org.country);
  }
  return lines;
}

export const InvoicePreviewModal: React.FC<InvoicePreviewModalProps> = ({
  invoice,
  fallbackOrg,
  onClose,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);

  if (!invoice) return null;

  const org = invoice.organization ?? fallbackOrg;
  const orgName = org?.name || 'Altezzai LLP';
  const orgAddressLines = buildOrgAddressLines(org);
  const orgEmail = org?.billingEmail || org?.email || 'billing@Altezzai.com';
  const orgPhone = org?.phone || '';
  const orgGstin = org?.gstin || '—';
  const logoSrc = org?.logoUrl || '/logo.PNG';

  const items = invoice.items ?? [];
  const computedSubtotal =
    invoice.subtotal !== undefined && invoice.subtotal !== null
      ? Number(invoice.subtotal)
      : items.reduce((sum, it) => sum + Number(it.quantity || 0) * Number(it.unitPrice || 0), 0);

  const computedTotal = Number(invoice.totalAmount || computedSubtotal);
  const computedTax =
    invoice.taxAmount !== undefined && invoice.taxAmount !== null
      ? Number(invoice.taxAmount)
      : Math.max(0, Number((computedTotal - computedSubtotal).toFixed(2)));

  const inferredTaxRate =
    invoice.taxRate !== undefined && invoice.taxRate !== null
      ? Number(invoice.taxRate)
      : items[0]?.taxRate !== undefined
        ? Number(items[0].taxRate)
        : computedSubtotal > 0 && computedTax > 0
          ? Math.round((computedTax / computedSubtotal) * 100)
          : 0;

  const taxType = invoice.taxType || (computedTax > 0 ? 'IGST' : 'NONE');
  const projectLabel = invoice.project?.name || invoice.projectName || '—';
  const invoiceDateStr = formatInvoiceDate(invoice.invoiceDate || invoice.issueDate || invoice.createdAt);
  const dueDateStr = formatInvoiceDate(invoice.dueDate);
  const generatedStr = formatInvoiceDate(invoice.createdAt || new Date().toISOString());
  const buyerAddress = invoice.customer?.billingAddress || invoice.customer?.address || '';
  const notesText = invoice.notes || '';
  const termsText = invoice.termsAndConditions || '';

  const handlePrintPdf = () => {
    const node = sheetRef.current;
    if (!node) return;
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) {
      window.print();
      return;
    }

    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');

    win.document.open();
    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${invoice.invoiceNumber} — ${orgName}</title>
    ${styles}
    <style>
      @page { size: A4; margin: 0; }
      html, body {
        margin: 0;
        padding: 0;
        background: #ffffff;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .invoice-a4 {
        width: 210mm;
        min-height: 297mm;
        margin: 0 auto;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
      }
    </style>
  </head>
  <body>
    ${node.outerHTML}
    <script>
      window.onload = function () {
        setTimeout(function () {
          window.focus();
          window.print();
        }, 250);
      };
    </script>
  </body>
</html>`);
    win.document.close();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[2px] p-4 overflow-y-auto"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex flex-col w-full max-w-4xl max-h-[94vh] rounded-2xl bg-slate-100 shadow-2xl overflow-hidden">
        {/* Modal Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border-b border-slate-200 px-5 py-3.5 shrink-0">
          <div>
            <h2 className="text-sm font-bold text-[#20243A]">
              Tax Invoice Preview — {invoice.invoiceNumber}
            </h2>
            <p className="text-xs text-[#788096]">
              Click &ldquo;Download / Print PDF&rdquo; and choose <strong>Save as PDF</strong> for a crisp A4 PDF.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handlePrintPdf} className="erp-btn-primary text-xs py-2 px-3.5">
              <Download className="h-4 w-4" /> Download / Print PDF
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="erp-btn-secondary text-xs py-2 px-3 hidden sm:inline-flex"
            >
              <Printer className="h-4 w-4" /> Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable A4 Preview Canvas */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div
            ref={sheetRef}
            className="invoice-a4 mx-auto bg-white shadow-lg border border-slate-200 flex flex-col justify-between text-[#1E293B]"
            style={{ maxWidth: '794px', minHeight: '1080px' }}
          >
            <div>
              {/* Top Blue Header Banner */}
              <div className="bg-[#4B9CD3] text-white px-9 py-7 flex flex-col sm:flex-row justify-between gap-6">
                <div className="space-y-2 max-w-sm">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-lg bg-white/95 p-1.5 flex items-center justify-center shrink-0">
                      <img src={logoSrc} alt={orgName} className="h-full w-full object-contain" />
                    </div>
                    <h1 className="text-lg font-bold tracking-tight">{orgName}</h1>
                  </div>
                  <div className="text-[11.5px] leading-relaxed text-white/90 space-y-0.5 pt-1">
                    {orgAddressLines.map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                    {orgPhone && <p>Ph: {orgPhone}</p>}
                    {orgEmail && <p>{orgEmail}</p>}
                  </div>
                </div>

                <div className="sm:text-right space-y-3 shrink-0">
                  <h2 className="text-2xl font-extrabold tracking-wide uppercase">TAX INVOICE</h2>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
                    <span className="text-white/80 sm:text-right">Invoice No</span>
                    <span className="font-bold">{invoice.invoiceNumber}</span>
                    <span className="text-white/80 sm:text-right">Invoice Date</span>
                    <span className="font-semibold">{invoiceDateStr}</span>
                    <span className="text-white/80 sm:text-right">Due Date</span>
                    <span className="font-semibold">{dueDateStr}</span>
                    <span className="text-white/80 sm:text-right">Project</span>
                    <span className="font-semibold">{projectLabel}</span>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="px-9 py-7 space-y-6">
                {/* Seller / Buyer 2-column box */}
                <div className="grid grid-cols-1 sm:grid-cols-2 border border-slate-200 rounded-sm overflow-hidden">
                  <div className="p-4 sm:border-r border-slate-200 space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">
                      SELLER / FROM
                    </p>
                    <p className="text-sm font-bold text-slate-900">{orgName}</p>
                    <div className="text-xs text-slate-600 leading-relaxed space-y-0.5">
                      {orgAddressLines.map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                    </div>
                    <p className="text-xs font-bold text-slate-900 pt-1">GSTIN: {orgGstin}</p>
                  </div>

                  <div className="p-4 border-t sm:border-t-0 border-slate-200 space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">
                      BUYER / BILL TO
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {invoice.customer?.name || 'Customer'}
                    </p>
                    {buyerAddress && (
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {buyerAddress}
                      </p>
                    )}
                    <p className="text-xs font-bold text-slate-900 pt-1">
                      GSTIN: {invoice.customer?.gstin || '-'}
                    </p>
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="overflow-hidden border-b border-slate-200">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#4B9CD3] text-white text-xs font-semibold">
                        <th className="py-2.5 px-3 w-10">#</th>
                        <th className="py-2.5 px-3">Item / Description</th>
                        <th className="py-2.5 px-3 text-center w-24">HSN</th>
                        <th className="py-2.5 px-3 text-right w-20">Qty</th>
                        <th className="py-2.5 px-3 text-right w-28">Rate</th>
                        <th className="py-2.5 px-3 text-right w-32">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {items.map((item, idx) => {
                        const rowAmount = Number(item.quantity || 0) * Number(item.unitPrice || 0);
                        return (
                          <tr key={item.id ?? idx} className="bg-white">
                            <td className="py-3 px-3 text-slate-600">{idx + 1}</td>
                            <td className="py-3 px-3 font-medium text-slate-900">{item.description}</td>
                            <td className="py-3 px-3 text-center text-slate-500">{item.hsnCode || '—'}</td>
                            <td className="py-3 px-3 text-right text-slate-700">{item.quantity}</td>
                            <td className="py-3 px-3 text-right text-slate-700">{formatInr(Number(item.unitPrice))}</td>
                            <td className="py-3 px-3 text-right font-semibold text-slate-900">{formatInr(rowAmount)}</td>
                          </tr>
                        );
                      })}
                      {items.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-400">
                            No line items
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Subtotal & Tax */}
                <div className="flex justify-end">
                  <div className="w-full sm:w-80 space-y-1.5 text-xs">
                    <div className="flex justify-between py-1">
                      <span className="text-slate-600">Subtotal</span>
                      <span className="font-semibold text-slate-900">{formatInr(computedSubtotal)}</span>
                    </div>
                    {computedTax > 0 && taxType === 'CGST_SGST' ? (
                      <>
                        <div className="flex justify-between py-1">
                          <span className="text-slate-600">CGST ({inferredTaxRate / 2}%)</span>
                          <span className="font-semibold text-slate-900">{formatInr(computedTax / 2)}</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-slate-600">SGST ({inferredTaxRate / 2}%)</span>
                          <span className="font-semibold text-slate-900">{formatInr(computedTax / 2)}</span>
                        </div>
                      </>
                    ) : computedTax > 0 ? (
                      <div className="flex justify-between py-1">
                        <span className="text-slate-600">IGST ({inferredTaxRate}%)</span>
                        <span className="font-semibold text-slate-900">{formatInr(computedTax)}</span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Blue Total Amount Bar */}
                <div className="bg-[#4B9CD3] text-white px-4 py-3 flex items-center justify-between text-sm font-bold">
                  <span className="uppercase tracking-wide">TOTAL AMOUNT</span>
                  <span>{formatInr(computedTotal)}</span>
                </div>

                {/* Amount in Words */}
                <div className="bg-slate-50 border border-slate-200 px-4 py-3 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                    AMOUNT IN WORDS
                  </p>
                  <p className="text-xs font-bold text-slate-900">
                    {amountToInrWords(computedTotal)}
                  </p>
                </div>

                {/* Notes */}
                {notesText && (
                  <div className="space-y-1 pt-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-700">
                      NOTES
                    </p>
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                      {notesText}
                    </p>
                  </div>
                )}

                {/* Terms & Conditions */}
                {termsText && (
                  <div className="space-y-1 pt-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-700">
                      TERMS &amp; CONDITIONS
                    </p>
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                      {termsText}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer & Signatory */}
            <div className="px-9 pb-9 pt-6">
              <div className="border-t border-slate-200 pt-5 flex flex-col sm:flex-row justify-between gap-6 items-start sm:items-end">
                <div className="text-[11px] text-slate-500 space-y-0.5">
                  <p className="font-medium text-slate-700">Thank you for your business!</p>
                  <p>Generated by {orgName} Finance · {generatedStr}</p>
                </div>
                <div className="sm:text-right min-w-[200px]">
                  <p className="text-xs font-medium text-slate-700">For {orgName}</p>
                  <div className="h-14 flex items-end sm:justify-end py-1">
                    {invoice.includeSignature !== false && org?.signatureUrl && (
                      <img
                        src={org.signatureUrl}
                        alt="Authorised Signatory"
                        className="max-h-12 max-w-[180px] object-contain"
                      />
                    )}
                  </div>
                  <div className="border-t-2 border-[#1D4ED8] pt-1.5">
                    <p className="text-xs font-bold text-slate-900">Authorised Signatory</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
