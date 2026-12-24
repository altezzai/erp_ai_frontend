import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CalendarClock, CheckCircle2, Clock, FolderKanban, ListChecks, Plus } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import {
  ProjectStatusBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
  TaskTypeIcon,
} from '@/components/projects/ProjectBadges';
import { QuickCreateTask } from '@/components/tasks/QuickCreateTask';
import { TaskDetailDrawer } from '@/components/tasks/TaskDetailDrawer';
import { formatDate, formatDateTime } from '@/lib/utils';
import type { ProjectItem, TaskHistoryItem, TaskItem } from '@/types/level2';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'todo', label: 'To Do' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'in_review', label: 'In Review' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
];

export const MyWorkPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const [filter, setFilter] = useState('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

  const summaryQuery = useQuery({
    queryKey: ['my-work', 'summary'],
    queryFn: async () =>
      unwrap<{
        stats: {
          assigned: number;
          dueToday: number;
          upcoming: number;
          overdue: number;
          awaitingReview: number;
          completed: number;
        };
        recentActivity: TaskHistoryItem[];
      }>(await api.get('/my-work/summary')),
  });

  const tasksQuery = useQuery({
    queryKey: ['my-work', 'tasks', filter],
    queryFn: async () =>
      unwrap<TaskItem[]>(
        await api.get('/my-work/tasks', { params: { filter: filter === 'all' ? undefined : filter } }),
      ),
  });

  const projectsQuery = useQuery({
    queryKey: ['my-work', 'projects'],
    queryFn: async () =>
      unwrap<Array<ProjectItem & { myProjectRole: string }>>(await api.get('/my-work/projects')),
  });

  const stats = summaryQuery.data?.stats;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`My Work — ${user?.firstName ?? ''}`}
        description="Focus on your assigned tasks, deadlines, reviews, and active projects."
        actions={
          hasPermission('task.create') && (
            <button type="button" onClick={() => setQuickCreateOpen(true)} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> Quick Task
            </button>
          )
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="Assigned to Me" value={stats?.assigned ?? 0} icon={<ListChecks className="h-5 w-5" />} accent="primary" />
        <StatCard label="Due Today" value={stats?.dueToday ?? 0} icon={<CalendarClock className="h-5 w-5" />} accent="warning" />
        <StatCard label="Overdue" value={stats?.overdue ?? 0} icon={<AlertCircle className="h-5 w-5" />} accent="danger" />
        <StatCard label="Awaiting Review" value={stats?.awaitingReview ?? 0} icon={<Clock className="h-5 w-5" />} accent="secondary" />
        <StatCard label="Completed" value={stats?.completed ?? 0} icon={<CheckCircle2 className="h-5 w-5" />} accent="success" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* My Assigned Tasks */}
        <div className="erp-card lg:col-span-8 overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#20243A]">My Tasks</h2>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    filter === f.key ? 'bg-[#635BDB] text-white' : 'bg-slate-100 text-[#788096] hover:text-[#20243A]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {tasksQuery.isLoading ? (
            <LoadingSkeleton rows={5} />
          ) : (tasksQuery.data ?? []).length === 0 ? (
            <p className="p-10 text-center text-sm text-[#788096]">
              No tasks in this view. You are all clear!
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {(tasksQuery.data ?? []).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTaskId(t.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-50 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TaskTypeIcon type={t.taskType} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#20243A]">
                        <span className="text-xs font-bold text-[#635BDB] mr-1.5">{t.taskKey}</span>
                        {t.title}
                      </p>
                      <p className="text-xs text-[#788096]">{t.project?.name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <TaskPriorityBadge priority={t.priority} />
                    <TaskStatusBadge status={t.status} />
                    <span className="text-xs text-[#788096] w-24 text-right">{formatDate(t.dueDate)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Side Column: My Projects + My Recent Activity */}
        <div className="lg:col-span-4 space-y-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#20243A] flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-[#635BDB]" /> My Projects
            </h3>
            <div className="space-y-2.5">
              {(projectsQuery.data ?? []).map((p) => (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:bg-slate-50 transition"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#20243A]">{p.name}</p>
                    <p className="text-xs text-[#788096] capitalize">
                      {p.projectKey} • {p.myProjectRole.replace('_', ' ')}
                    </p>
                  </div>
                  <ProjectStatusBadge status={p.status} />
                </Link>
              ))}
              {(projectsQuery.data ?? []).length === 0 && (
                <p className="text-xs text-[#788096]">You are not a member of any projects yet.</p>
              )}
            </div>
          </div>

          <div className="erp-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#20243A]">Recent Task Activity</h3>
            <ol className="space-y-3 border-l border-slate-200 ml-2 pl-4">
              {(summaryQuery.data?.recentActivity ?? []).map((a) => (
                <li key={a.id} className="text-xs">
                  <p className="font-medium text-[#20243A]">{a.summary}</p>
                  <p className="text-[#788096]">{formatDateTime(a.createdAt)}</p>
                </li>
              ))}
              {(summaryQuery.data?.recentActivity ?? []).length === 0 && (
                <p className="text-xs text-[#788096]">No recent activity on your tasks.</p>
              )}
            </ol>
          </div>
        </div>
      </div>

      <QuickCreateTask open={quickCreateOpen} onClose={() => setQuickCreateOpen(false)} />
      <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} onSelectTask={setSelectedTaskId} />
    </div>
  );
};
