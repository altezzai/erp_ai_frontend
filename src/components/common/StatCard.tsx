import React from 'react';
import { cn } from '@/lib/utils';

export interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  accent?: 'primary' | 'secondary' | 'teal' | 'success' | 'warning' | 'danger';
  subtitle?: string;
  className?: string;
}

const ACCENT_STYLES = {
  primary: 'bg-[#F1F0FE] text-[#635BDB]',
  secondary: 'bg-[#EEF6FE] text-[#3985E8]',
  teal: 'bg-[#ECFDFB] text-[#14B8A6]',
  success: 'bg-emerald-50 text-[#16A34A]',
  warning: 'bg-amber-50 text-[#F59E0B]',
  danger: 'bg-red-50 text-[#EF4444]',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon,
  accent = 'primary',
  subtitle,
  className,
}) => (
  <div className={cn('erp-card p-5 transition hover:shadow-soft', className)}>
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[#788096]">{label}</p>
        <p className="mt-2 text-2xl font-bold text-[#20243A]">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-[#788096]">{subtitle}</p>}
      </div>
      <div className={cn('flex h-11 w-11 items-center justify-center rounded-xl shrink-0', ACCENT_STYLES[accent])}>
        {icon}
      </div>
    </div>
  </div>
);
