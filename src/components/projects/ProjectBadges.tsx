import React from 'react';
import {
  Bug,
  Bookmark,
  CheckSquare,
  FlaskConical,
  GitBranch,
  LifeBuoy,
  Sparkles,
  TrendingUp,
  Zap,
  ArrowDown,
  ArrowUp,
  Minus,
  ChevronsUp,
  ChevronsDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PriorityLevel, ProjectStatus, TaskStatusItem, TaskTypeItem } from '@/types/level2';

const PRIORITY_CONFIG: Record<PriorityLevel, { label: string; className: string; icon: React.ReactNode }> = {
  lowest: { label: 'Lowest', className: 'bg-slate-100 text-slate-600 border-slate-200', icon: <ChevronsDown className="h-3 w-3" /> },
  low: { label: 'Low', className: 'bg-sky-50 text-sky-700 border-sky-200', icon: <ArrowDown className="h-3 w-3" /> },
  medium: { label: 'Medium', className: 'bg-amber-50 text-amber-700 border-amber-200', icon: <Minus className="h-3 w-3" /> },
  high: { label: 'High', className: 'bg-orange-50 text-orange-700 border-orange-200', icon: <ArrowUp className="h-3 w-3" /> },
  highest: { label: 'Highest', className: 'bg-red-50 text-[#EF4444] border-red-200', icon: <ChevronsUp className="h-3 w-3" /> },
};

export const TaskPriorityBadge: React.FC<{ priority: PriorityLevel; className?: string }> = ({
  priority,
  className,
}) => {
  const cfg = PRIORITY_CONFIG[priority] ?? PRIORITY_CONFIG.medium;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium', cfg.className, className)}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
};

export const TaskStatusBadge: React.FC<{ status?: TaskStatusItem | null; className?: string }> = ({
  status,
  className,
}) => {
  if (!status) return null;
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border', className)}
      style={{
        backgroundColor: `${status.color}15`,
        borderColor: `${status.color}40`,
        color: status.color,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: status.color }} />
      {status.name}
    </span>
  );
};

export const TaskTypeIcon: React.FC<{ type?: TaskTypeItem | null; showLabel?: boolean }> = ({
  type,
  showLabel = false,
}) => {
  const iconName = type?.icon ?? 'check-square';
  const color = type?.color ?? '#3985E8';
  const props = { className: 'h-4 w-4 shrink-0', style: { color } };

  const renderIcon = () => {
    switch (iconName) {
      case 'bug': return <Bug {...props} />;
      case 'sparkles': return <Sparkles {...props} />;
      case 'bookmark': return <Bookmark {...props} />;
      case 'zap': return <Zap {...props} />;
      case 'trending-up': return <TrendingUp {...props} />;
      case 'flask-conical': return <FlaskConical {...props} />;
      case 'life-buoy': return <LifeBuoy {...props} />;
      case 'git-branch': return <GitBranch {...props} />;
      default: return <CheckSquare {...props} />;
    }
  };

  return (
    <span className="inline-flex items-center gap-1.5" title={type?.name ?? 'Task'}>
      {renderIcon()}
      {showLabel && <span className="text-xs font-medium text-[#20243A]">{type?.name ?? 'Task'}</span>}
    </span>
  );
};

const PROJECT_STATUS_STYLES: Record<ProjectStatus, string> = {
  planning: 'bg-[#F1F0FE] text-[#635BDB] border-[#635BDB]/25',
  not_started: 'bg-slate-100 text-slate-600 border-slate-200',
  in_progress: 'bg-[#EEF6FE] text-[#3985E8] border-[#3985E8]/25',
  on_hold: 'bg-amber-50 text-[#F59E0B] border-amber-200',
  under_review: 'bg-purple-50 text-purple-700 border-purple-200',
  completed: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  cancelled: 'bg-red-50 text-[#EF4444] border-red-200',
  archived: 'bg-slate-100 text-[#788096] border-slate-200',
};

export const ProjectStatusBadge: React.FC<{ status: ProjectStatus }> = ({ status }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize',
      PROJECT_STATUS_STYLES[status] ?? PROJECT_STATUS_STYLES.planning,
    )}
  >
    <span className="h-1.5 w-1.5 rounded-full bg-current" />
    {status.replace(/_/g, ' ')}
  </span>
);

export const ProjectProgress: React.FC<{ value: number; showLabel?: boolean }> = ({
  value,
  showLabel = true,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="w-full">
      {showLabel && (
        <div className="flex justify-between text-xs mb-1">
          <span className="text-[#788096]">Progress</span>
          <span className="font-semibold text-[#20243A]">{clamped}%</span>
        </div>
      )}
      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#635BDB] to-[#14B8A6] transition-all duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};
