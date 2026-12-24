import React from 'react';
import { Clock } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import type { ActivityLogItem } from '@/types/erp';

export const ActivityTimeline: React.FC<{ items: ActivityLogItem[]; emptyText?: string }> = ({
  items,
  emptyText = 'No activity recorded yet.',
}) => {
  if (!items || items.length === 0) {
    return <p className="text-sm text-[#788096] py-6 text-center">{emptyText}</p>;
  }

  return (
    <ol className="relative space-y-4 border-l border-slate-200 ml-3 pl-5">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span className="absolute -left-[25px] top-1 flex h-3 w-3 rounded-full bg-[#635BDB] ring-4 ring-white" />
          <p className="text-sm font-medium text-[#20243A]">{item.summary}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#788096]">
            {item.actor && (
              <span>
                by <strong className="font-medium text-[#20243A]">{item.actor.firstName} {item.actor.lastName}</strong>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" /> {formatDateTime(item.createdAt)}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
};
