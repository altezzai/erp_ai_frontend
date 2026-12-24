import React from 'react';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, icon, action }) => (
  <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1F0FE] text-[#635BDB]">
      {icon ?? <Inbox className="h-7 w-7" />}
    </div>
    <h3 className="text-base font-semibold text-[#20243A]">{title}</h3>
    {description && <p className="mt-1.5 max-w-md text-sm text-[#788096]">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);
