import React from 'react';
import { Calendar, Flag, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ProjectProgress } from './ProjectBadges';
import { formatDate } from '@/lib/utils';
import type { ProjectMilestone } from '@/types/level2';

export const MilestoneCard: React.FC<{
  milestone: ProjectMilestone;
  onDelete?: (id: string) => void;
}> = ({ milestone, onDelete }) => (
  <div className="erp-card p-4 space-y-3">
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-start gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F0FE] text-[#635BDB]">
          <Flag className="h-4 w-4" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-[#20243A]">{milestone.name}</h4>
          {milestone.description && (
            <p className="text-xs text-[#788096] mt-0.5 line-clamp-2">{milestone.description}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <StatusBadge status={milestone.status} />
        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(milestone.id)}
            className="rounded p-1 text-slate-400 hover:text-[#EF4444]"
            aria-label="Delete milestone"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>

    <ProjectProgress value={milestone.progress ?? 0} />

    <div className="flex items-center justify-between text-xs text-[#788096]">
      <span className="inline-flex items-center gap-1">
        <Calendar className="h-3.5 w-3.5" /> Due {formatDate(milestone.dueDate)}
      </span>
      <span>
        {milestone.completedTaskCount ?? 0}/{milestone.taskCount ?? 0} tasks
      </span>
    </div>
  </div>
);
