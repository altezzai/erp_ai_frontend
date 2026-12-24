import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar as CalendarIcon, GanttChartSquare } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { ProjectSelector } from '@/components/projects/ProjectSelector';
import { ProjectProgress } from '@/components/projects/ProjectBadges';
import { TaskDetailDrawer } from '@/components/tasks/TaskDetailDrawer';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { formatDate } from '@/lib/utils';
import type { CalendarEventItem } from '@/types/level3';

export const CalendarTimelinePage: React.FC = () => {
  const [view, setView] = useState<'calendar' | 'timeline'>('calendar');
  const [projectId, setProjectId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const calendarQuery = useQuery({
    queryKey: ['calendar', 'events', { projectId }],
    enabled: view === 'calendar',
    queryFn: async () =>
      unwrap<CalendarEventItem[]>(
        await api.get('/calendar/events', { params: { projectId: projectId || undefined } }),
      ),
  });

  const timelineQuery = useQuery({
    queryKey: ['timeline', { projectId }],
    enabled: view === 'timeline',
    queryFn: async () =>
      unwrap<{
        tasks: Array<{
          id: string;
          taskKey: string;
          title: string;
          projectName?: string;
          startDate: string;
          dueDate: string;
          progress: number;
          status?: { name: string; color: string };
        }>;
      }>(await api.get('/timeline', { params: { projectId: projectId || undefined } })),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar & Project Timeline"
        description="Track task deadlines, sprint windows, milestones, and Gantt-style project schedules."
        actions={
          <div className="flex items-center gap-2.5">
            <ProjectSelector value={projectId} onChange={setProjectId} placeholder="All Projects" className="w-48" />
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setView('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${view === 'calendar' ? 'bg-[#635BDB] text-white' : 'text-[#788096]'}`}
              >
                <CalendarIcon className="h-3.5 w-3.5" /> Calendar
              </button>
              <button
                type="button"
                onClick={() => setView('timeline')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${view === 'timeline' ? 'bg-[#635BDB] text-white' : 'text-[#788096]'}`}
              >
                <GanttChartSquare className="h-3.5 w-3.5" /> Timeline
              </button>
            </div>
          </div>
        }
      />

      {view === 'calendar' ? (
        calendarQuery.isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : (
          <div className="erp-card divide-y divide-slate-100">
            {(calendarQuery.data ?? []).map((ev) => (
              <div
                key={ev.id}
                onClick={() => ev.eventType === 'task' && setSelectedTaskId(ev.entityId)}
                className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 ${
                  ev.eventType === 'task' ? 'cursor-pointer hover:bg-slate-50' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: ev.color }} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#20243A]">{ev.title}</p>
                    <p className="text-xs text-[#788096] capitalize">
                      {ev.eventType} {ev.projectKey ? `• ${ev.projectKey}` : ''} {ev.status ? `• ${ev.status}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {ev.isOverdue && (
                    <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-[#EF4444]">Overdue</span>
                  )}
                  <span className="font-medium text-[#20243A]">
                    {formatDate(ev.startDate)} {ev.endDate !== ev.startDate ? `→ ${formatDate(ev.endDate)}` : ''}
                  </span>
                </div>
              </div>
            ))}
            {(calendarQuery.data ?? []).length === 0 && (
              <p className="p-10 text-center text-sm text-[#788096]">No scheduled events in this filter.</p>
            )}
          </div>
        )
      ) : timelineQuery.isLoading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="erp-card p-6 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#788096] border-b border-slate-100 pb-3">
            <span className="font-semibold text-[#20243A]">Schedule Bars (Task Start → Due Date)</span>
            <span>Click any row to open task details</span>
          </div>
          <div className="space-y-3">
            {(timelineQuery.data?.tasks ?? []).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTaskId(t.id)}
                className="w-full text-left rounded-xl border border-slate-100 p-3.5 hover:border-[#635BDB]/40 hover:bg-slate-50/70 transition space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-[#20243A]">
                    <span className="text-xs font-bold text-[#635BDB] mr-1.5">{t.taskKey}</span>
                    {t.title}
                  </span>
                  <span className="text-xs text-[#788096]">
                    {formatDate(t.startDate)} → {formatDate(t.dueDate)}
                  </span>
                </div>
                <ProjectProgress value={t.progress} showLabel={false} />
              </button>
            ))}
            {(timelineQuery.data?.tasks ?? []).length === 0 && (
              <p className="text-center text-sm text-[#788096] py-8">No timeline items available.</p>
            )}
          </div>
        </div>
      )}

      <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} onSelectTask={setSelectedTaskId} />
    </div>
  );
};
