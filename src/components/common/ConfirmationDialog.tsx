import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { FormDialog } from './FormDialog';

export interface ConfirmationDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  isLoading?: boolean;
  variant?: 'danger' | 'primary';
}

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  isLoading = false,
  variant = 'danger',
}) => (
  <FormDialog open={open} onClose={onClose} title={title} maxWidth="sm">
    <div className="flex items-start gap-3.5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#EF4444]">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <p className="text-sm text-[#788096] leading-relaxed">{description}</p>
    </div>
    <div className="mt-6 flex justify-end gap-2.5">
      <button type="button" onClick={onClose} className="erp-btn-secondary" disabled={isLoading}>
        Cancel
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={isLoading}
        className={variant === 'danger' ? 'erp-btn-danger' : 'erp-btn-primary'}
      >
        {isLoading ? 'Processing...' : confirmLabel}
      </button>
    </div>
  </FormDialog>
);
