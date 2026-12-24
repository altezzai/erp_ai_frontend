import React from 'react';
import { cn } from '@/lib/utils';

const VARIANT_MAP: Record<string, string> = {
  active: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  accepted: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  success: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  inactive: 'bg-slate-100 text-[#788096] border-slate-200',
  pending: 'bg-amber-50 text-[#F59E0B] border-amber-200',
  probation: 'bg-amber-50 text-[#F59E0B] border-amber-200',
  on_leave: 'bg-blue-50 text-[#3985E8] border-blue-200',
  terminated: 'bg-red-50 text-[#EF4444] border-red-200',
  revoked: 'bg-red-50 text-[#EF4444] border-red-200',
  failed: 'bg-red-50 text-[#EF4444] border-red-200',
  expired: 'bg-slate-100 text-[#788096] border-slate-200',
};

export interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className }) => {
  const key = status.toLowerCase();
  const label = status.replace(/_/g, ' ');
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize',
        VARIANT_MAP[key] || 'bg-slate-100 text-[#20243A] border-slate-200',
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
};
