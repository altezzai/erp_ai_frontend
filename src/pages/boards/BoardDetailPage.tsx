import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ListTodo,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { useBoardSocket } from '@/hooks/useBoardSocket';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { UserAvatar } from '@/components/common/UserAvatar';
import { FormDialog } from '@/components/common/FormDialog';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ProjectProgress, TaskPriorityBadge, TaskStatusBadge, TaskTypeIcon } from '@/components/projects/ProjectBadges';
import { QuickCreateTask } from '@/components/tasks/QuickCreateTask';
import { TaskDetailDrawer } from '@/components/tasks/TaskDetailDrawer';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import type { TaskItem } from '@/types/level2';
import type { BoardColumnItem, BoardItem, SprintItem } from '@/types/level3';

type BoardViewTab = 'board' | 'backlog' | 'sprints';

const DraggableTaskCard: React.FC<{
  task: TaskItem & { storyPoints?: number | null; epic?: { id: string; taskKey: string; title: string } | null };
  onOpen: (id: string) => void;
}> = ({ task, onOpen }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(task.id)}
      className={`rounded-xl border bg-white p-3.5 shadow-xs cursor-grab active:cursor-grabbing hover:border-[#635BDB]/50 transition space-y-2.5 ${
        isDragging ? 'opacity-60 ring-2 ring-[#635BDB] z-50' : 'border-slate-200/80'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <TaskTypeIcon type={task.taskType} />
          <span className="text-[11px] font-bold text-[#635BDB]">{task.taskKey}</span>
        </div>
        {task.storyPoints != null && (
          <span className="rounded-full bg-[#F1F0FE] px-2 py-0.5 text-[10px] font-bold text-[#635BDB]">
            {task.storyPoints} pts
          </span>
        )}
      </div>

      <p className="text-sm font-medium text-[#20243A] leading-snug line-clamp-2">{task.title}</p>

      {task.epic && (
        <span className="inline-block rounded-md bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
          {task.epic.taskKey}: {task.epic.title}
        </span>
      )}

      <div className="flex items-center justify-between pt-1">
        <TaskPriorityBadge priority={task.priority} />
        <div className="flex items-center gap-2">
          {task.dueDate && (
            <span className="text-[11px] text-[#788096] inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" /> {formatDate(task.dueDate)}
            </span>
          )}
          {task.primaryAssignee && (
            <UserAvatar
              firstName={task.primaryAssignee.firstName}
              lastName={task.primaryAssignee.lastName}
              src={task.primaryAssignee.profilePhotoUrl}
              size="sm"
            />
          )}
        </div>
      </div>
    </div>
  );
};

const DroppableColumn: React.FC<{
  column: BoardColumnItem;
  onOpenTask: (id: string) => void;
}> = ({ column, onOpenTask }) => {
  const { isOver, setNodeRef } = useDroppable({ id: column.id });
  const tasks = column.tasks ?? [];

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col rounded-2xl border p-3.5 min-w-[290px] w-[300px] shrink-0 transition ${
        isOver ? 'border-[#635BDB] bg-[#F1F0FE]/40' : 'border-slate-200/80 bg-slate-50/70'
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: column.color }} />
          <h3 className="truncate text-xs font-bold uppercase tracking-wider text-[#20243A]">
            {column.name}
          </h3>
          <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-[#788096]">
            {tasks.length}
            {column.wipLimit ? `/${column.wipLimit}` : ''}
          </span>
        </div>
        {column.wipExceeded && (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#F59E0B]" title="WIP limit exceeded">
            <AlertTriangle className="h-3 w-3" /> WIP
          </span>
        )}
      </div>

      <div className="flex-1 space-y-2.5 min-h-[240px]">
        {tasks.map((task) => (
          <DraggableTaskCard key={task.id} task={task} onOpen={onOpenTask} />
        ))}
        {tasks.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-[#788096]">
            Drop tasks here
          </div>
        )}
      </div>
    </div>
  );
};

export const BoardDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useBoardSocket(id);

  const [tab, setTab] = useState<BoardViewTab>('board');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);

  // Sprint modals
  const [createSprintOpen, setCreateSprintOpen] = useState(false);
  const [sprintName, setSprintName] = useState('');
  const [sprintGoal, setSprintGoal] = useState('');
  const [sprintStart, setSprintStart] = useState('');
  const [sprintEnd, setSprintEnd] = useState('');
  const [completeSprintTarget, setCompleteSprintTarget] = useState<SprintItem | null>(null);
  const [incompleteAction, setIncompleteAction] = useState<'backlog' | 'next_sprint'>('backlog');

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const boardTasksQuery = useQuery({
    queryKey: ['boards', id, 'tasks', { search, priority }],
    queryFn: async () =>
      unwrap<{ board: BoardItem; activeSprint: SprintItem | null; columns: BoardColumnItem[] }>(
        await api.get(`/boards/${id}/tasks`, {
          params: { search: search || undefined, priority: priority || undefined },
        }),
      ),
  });

  const backlogQuery = useQuery({
    queryKey: ['boards', id, 'backlog'],
    enabled: tab === 'backlog',
    queryFn: async () => unwrap<{ board: BoardItem; items: TaskItem[] }>(await api.get(`/boards/${id}/backlog`)),
  });

  const sprintsQuery = useQuery({
    queryKey: ['sprints', { boardId: id }],
    enabled: tab === 'backlog' || tab === 'sprints' || boardTasksQuery.data?.board.boardType === 'scrum',
    queryFn: async () => unwrap<SprintItem[]>(await api.get('/sprints', { params: { boardId: id } })),
  });

  const moveMutation = useMutation({
    mutationFn: (payload: { taskId: string; targetColumnId: string }) =>
      api.post(`/boards/${id}/move-task`, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['boards', id] });
    },
    onError: (err) => {
      void queryClient.invalidateQueries({ queryKey: ['boards', id] });
      toast({
        title: 'Move rejected',
        description: getApiErrorMessage(err, 'Workflow or permission rule prevented this move.'),
        variant: 'error',
      });
    },
  });

  const createSprintMutation = useMutation({
    mutationFn: () =>
      api.post('/sprints', {
        boardId: id,
        name: sprintName,
        goal: sprintGoal || undefined,
        startDate: sprintStart || undefined,
        endDate: sprintEnd || undefined,
      }),
    onSuccess: () => {
      setCreateSprintOpen(false);
      setSprintName('');
      setSprintGoal('');
      void queryClient.invalidateQueries({ queryKey: ['sprints'] });
      toast({ title: 'Sprint created', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const addTaskToSprintMutation = useMutation({
    mutationFn: ({ sprintId, taskId }: { sprintId: string; taskId: string }) =>
      api.post(`/sprints/${sprintId}/tasks`, { taskId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['boards', id] });
      void queryClient.invalidateQueries({ queryKey: ['sprints'] });
      toast({ title: 'Task added to sprint', variant: 'success' });
    },
  });

  const startSprintMutation = useMutation({
    mutationFn: (sprintId: string) => api.post(`/sprints/${sprintId}/start`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['boards', id] });
      void queryClient.invalidateQueries({ queryKey: ['sprints'] });
      toast({ title: 'Sprint started!', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Cannot start sprint', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const completeSprintMutation = useMutation({
    mutationFn: () =>
      api.post(`/sprints/${completeSprintTarget?.id}/complete`, { incompleteAction }),
    onSuccess: () => {
      setCompleteSprintTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['boards', id] });
      void queryClient.invalidateQueries({ queryKey: ['sprints'] });
      toast({ title: 'Sprint completed', description: 'Historical velocity preserved.', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const targetColumnId = String(over.id);

    const columns = boardTasksQuery.data?.columns ?? [];
    const currentCol = columns.find((c) => (c.tasks ?? []).some((t) => t.id === taskId));
    if (currentCol?.id === targetColumnId) return;

    // Optimistic UI update with automatic rollback via onError invalidation
    queryClient.setQueryData(
      ['boards', id, 'tasks', { search, priority }],
      (old: { board: BoardItem; activeSprint: SprintItem | null; columns: BoardColumnItem[] } | undefined) => {
        if (!old) return old;
        let movedTask: TaskItem | undefined;
        const stripped = old.columns.map((col) => {
          const found = (col.tasks ?? []).find((t) => t.id === taskId);
          if (found) movedTask = found;
          return { ...col, tasks: (col.tasks ?? []).filter((t) => t.id !== taskId) };
        });
        if (!movedTask) return old;
        return {
          ...old,
          columns: stripped.map((col) =>
            col.id === targetColumnId ? { ...col, tasks: [...(col.tasks ?? []), movedTask!] } : col,
          ),
        };
      },
    );

    moveMutation.mutate({ taskId, targetColumnId });
  };

  if (boardTasksQuery.isLoading || !boardTasksQuery.data) return <LoadingSkeleton rows={6} />;

  const { board, activeSprint, columns } = boardTasksQuery.data;
  const sprints = sprintsQuery.data ?? [];
  const openSprints = sprints.filter((s) => s.status === 'future' || s.status === 'active');

  return (
    <div className="space-y-5">
      <Link to="/boards" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#788096] hover:text-[#635BDB]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Boards
      </Link>

      <PageHeader
        title={board.name}
        description={`${board.project?.name} (${board.project?.projectKey}) • ${board.boardType.toUpperCase()} Board`}
        actions={
          <>
            {board.boardType === 'scrum' && activeSprint && hasPermission('project.update') && (
              <button type="button" onClick={() => setCompleteSprintTarget(activeSprint)} className="erp-btn-secondary">
                <CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Complete Sprint
              </button>
            )}
            {hasPermission('task.create') && (
              <button type="button" onClick={() => setQuickTaskOpen(true)} className="erp-btn-primary">
                <Plus className="h-4 w-4" /> Quick Task
              </button>
            )}
          </>
        }
      />

      {/* Board View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('board')}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === 'board' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'
            }`}
          >
            {board.boardType === 'scrum' ? 'Active Sprint' : 'Kanban Board'}
          </button>
          <button
            type="button"
            onClick={() => setTab('backlog')}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === 'backlog' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'
            }`}
          >
            Backlog &amp; Planning
          </button>
          {board.boardType === 'scrum' && (
            <button
              type="button"
              onClick={() => setTab('sprints')}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                tab === 'sprints' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'
              }`}
            >
              Sprints ({sprints.length})
            </button>
          )}
        </div>

        {tab === 'board' && (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Filter cards..." className="w-52" />
            <FilterDropdown
              label="Priority"
              value={priority}
              onChange={setPriority}
              options={[
                { label: 'Highest', value: 'highest' },
                { label: 'High', value: 'high' },
                { label: 'Medium', value: 'medium' },
                { label: 'Low', value: 'low' },
              ]}
            />
          </div>
        )}
      </div>

      {/* BOARD TAB (Drag-and-Drop Columns) */}
      {tab === 'board' && (
        <div className="space-y-4">
          {board.boardType === 'scrum' && activeSprint && (
            <div className="erp-card p-4 bg-gradient-to-r from-[#F1F0FE]/70 to-[#EEF6FE]/70 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#20243A] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#635BDB]" /> {activeSprint.name}
                </p>
                <p className="text-xs text-[#788096]">
                  {activeSprint.goal || 'Active sprint in progress'} • {formatDate(activeSprint.startDate)} – {formatDate(activeSprint.endDate)}
                </p>
              </div>
              <span className="rounded-full bg-[#16A34A]/10 text-[#16A34A] px-3 py-1 text-xs font-semibold">
                Active Sprint
              </span>
            </div>
          )}

          {board.boardType === 'scrum' && !activeSprint ? (
            <div className="erp-card p-10 text-center space-y-3">
              <p className="text-base font-semibold text-[#20243A]">No active sprint on this Scrum board</p>
              <p className="text-xs text-[#788096]">Switch to Backlog &amp; Planning to create and start a sprint.</p>
              <button type="button" onClick={() => setTab('backlog')} className="erp-btn-primary">
                Go to Backlog
              </button>
            </div>
          ) : (
            <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
              <div className="flex gap-4 overflow-x-auto pb-4">
                {columns.map((col) => (
                  <DroppableColumn key={col.id} column={col} onOpenTask={setSelectedTaskId} />
                ))}
              </div>
            </DndContext>
          )}
        </div>
      )}

      {/* BACKLOG & PLANNING TAB */}
      {tab === 'backlog' && (
        <div className="space-y-6">
          {board.boardType === 'scrum' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#20243A]">Open Sprints</h2>
                {hasPermission('project.update') && (
                  <button type="button" onClick={() => setCreateSprintOpen(true)} className="erp-btn-secondary text-xs">
                    <Plus className="h-3.5 w-3.5" /> Create Sprint
                  </button>
                )}
              </div>
              {openSprints.map((sp) => (
                <div key={sp.id} className="erp-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#20243A]">{sp.name}</p>
                      <p className="text-xs text-[#788096]">
                        {sp.totalTasks ?? 0} task(s) • {sp.totalPoints ?? 0} pts • Status: {sp.status}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {sp.status === 'future' && hasPermission('project.update') && (
                        <button type="button" onClick={() => startSprintMutation.mutate(sp.id)} className="erp-btn-primary py-1.5 text-xs">
                          <Play className="h-3.5 w-3.5" /> Start Sprint
                        </button>
                      )}
                      {sp.status === 'active' && hasPermission('project.update') && (
                        <button type="button" onClick={() => setCompleteSprintTarget(sp)} className="erp-btn-secondary py-1.5 text-xs">
                          Complete Sprint
                        </button>
                      )}
                    </div>
                  </div>
                  <ProjectProgress value={sp.progress ?? 0} />
                </div>
              ))}
            </div>
          )}

          <div className="erp-card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#20243A] flex items-center gap-2">
                <ListTodo className="h-4 w-4 text-[#635BDB]" /> Product Backlog ({backlogQuery.data?.items.length ?? 0})
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {(backlogQuery.data?.items ?? []).map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                  <button type="button" onClick={() => setSelectedTaskId(t.id)} className="flex items-center gap-2.5 text-left min-w-0">
                    <TaskTypeIcon type={t.taskType} />
                    <span className="text-xs font-bold text-[#635BDB]">{t.taskKey}</span>
                    <span className="truncate text-sm font-medium text-[#20243A]">{t.title}</span>
                  </button>
                  <div className="flex items-center gap-2.5">
                    <TaskPriorityBadge priority={t.priority} />
                    <TaskStatusBadge status={t.status} />
                    {board.boardType === 'scrum' && openSprints.length > 0 && (
                      <select
                        className="erp-input w-auto py-1 text-xs"
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            addTaskToSprintMutation.mutate({ sprintId: e.target.value, taskId: t.id });
                          }
                        }}
                      >
                        <option value="">Move to sprint...</option>
                        {openSprints.map((sp) => (
                          <option key={sp.id} value={sp.id}>{sp.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              ))}
              {(backlogQuery.data?.items ?? []).length === 0 && (
                <p className="p-8 text-center text-xs text-[#788096]">Backlog is empty.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SPRINTS HISTORY TAB */}
      {tab === 'sprints' && (
        <div className="space-y-4">
          {sprints.map((sp) => (
            <div key={sp.id} className="erp-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#20243A]">{sp.name}</h3>
                  <p className="text-xs text-[#788096]">
                    {formatDate(sp.startDate)} – {formatDate(sp.endDate)} • Committed {sp.committedPoints} pts • Completed {sp.completedPoints} pts
                  </p>
                </div>
                <span className="rounded-full bg-[#F1F0FE] px-3 py-1 text-xs font-semibold text-[#635BDB] capitalize">
                  {sp.status}
                </span>
              </div>
              <ProjectProgress value={sp.progress ?? 0} />
            </div>
          ))}
        </div>
      )}

      <QuickCreateTask open={quickTaskOpen} onClose={() => setQuickTaskOpen(false)} defaultProjectId={board.projectId} />
      <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} onSelectTask={setSelectedTaskId} />

      <FormDialog open={createSprintOpen} onClose={() => setCreateSprintOpen(false)} title="Create Sprint" maxWidth="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createSprintMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Sprint Name *</label>
            <input required className="erp-input" value={sprintName} onChange={(e) => setSprintName(e.target.value)} placeholder="e.g. Sprint 2" />
          </div>
          <div>
            <label className="erp-label">Sprint Goal</label>
            <textarea rows={2} className="erp-input" value={sprintGoal} onChange={(e) => setSprintGoal(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="erp-label">Start Date</label>
              <input type="date" className="erp-input" value={sprintStart} onChange={(e) => setSprintStart(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">End Date</label>
              <input type="date" className="erp-input" value={sprintEnd} onChange={(e) => setSprintEnd(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateSprintOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={createSprintMutation.isPending} className="erp-btn-primary">Create Sprint</button>
          </div>
        </form>
      </FormDialog>

      <FormDialog
        open={Boolean(completeSprintTarget)}
        onClose={() => setCompleteSprintTarget(null)}
        title={`Complete "${completeSprintTarget?.name}"`}
        description="Choose what should happen to any incomplete tasks. Historical sprint results are preserved."
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="erp-label">Incomplete Tasks Destination</label>
            <select
              className="erp-input"
              value={incompleteAction}
              onChange={(e) => setIncompleteAction(e.target.value as 'backlog' | 'next_sprint')}
            >
              <option value="backlog">Return to Product Backlog</option>
              <option value="next_sprint">Move to Next Future Sprint</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCompleteSprintTarget(null)} className="erp-btn-secondary">Cancel</button>
            <button
              type="button"
              disabled={completeSprintMutation.isPending}
              onClick={() => completeSprintMutation.mutate()}
              className="erp-btn-primary"
            >
              Complete Sprint
            </button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
};
