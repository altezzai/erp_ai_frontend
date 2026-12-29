import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ProjectSelector } from '@/components/projects/ProjectSelector';
import { TaskPriorityBadge, TaskStatusBadge, TaskTypeIcon } from '@/components/projects/ProjectBadges';
import { QuickCreateTask } from '@/components/tasks/QuickCreateTask';
import { TaskDetailDrawer } from '@/components/tasks/TaskDetailDrawer';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import type { PaginatedResponse } from '@/types/erp';
import type { TaskItem, TaskStatusItem } from '@/types/level2';

export const TasksPage: React.FC = () => {
  const { id: routeTaskId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState('');
  const [statusId, setStatusId] = useState('');
  const [priority, setPriority] = useState('');
  const [dueFilter, setDueFilter] = useState('');
  const [page, setPage] = useState(1);

  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(routeTaskId ?? params.get('taskId'));

  useEffect(() => {
    const target = routeTaskId ?? params.get('taskId');
    if (target) {
      setSelectedTaskId(target);
    }
  }, [routeTaskId, params]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatusId, setBulkStatusId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const tasksQuery = useQuery({
    queryKey: ['tasks', { page, search, projectId, statusId, priority, dueFilter }],
    queryFn: async () =>
      unwrap<PaginatedResponse<TaskItem>>(
        await api.get('/tasks', {
          params: {
            page,
            search: search || undefined,
            projectId: projectId || undefined,
            statusId: statusId || undefined,
            priority: priority || undefined,
            dueFilter: dueFilter || undefined,
          },
        }),
      ),
  });

  const statusesQuery = useQuery({
    queryKey: ['task-config', 'statuses'],
    queryFn: async () => unwrap<TaskStatusItem[]>(await api.get('/task-config/statuses')),
  });

  const bulkMutation = useMutation({
    mutationFn: () => api.post('/tasks/bulk', { taskIds: selectedIds, statusId: bulkStatusId }),
    onSuccess: () => {
      setSelectedIds([]);
      setBulkStatusId('');
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({ title: 'Bulk status update applied', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Bulk update failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/tasks/${id}`),
    onSuccess: (_, deletedId) => {
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((x) => x !== deletedId));
      if (selectedTaskId === deletedId) {
        setSelectedTaskId(null);
        setParams({});
      }
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['my-work'] });
      toast({ title: 'Task deleted', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(ids.map((id) => api.delete(`/tasks/${id}`)));
    },
    onSuccess: (_, ids) => {
      setBulkDeleteOpen(false);
      setSelectedIds([]);
      if (selectedTaskId && ids.includes(selectedTaskId)) {
        setSelectedTaskId(null);
        setParams({});
      }
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['my-work'] });
      toast({ title: `Deleted ${ids.length} task(s)`, variant: 'success' });
    },
    onError: (err) => toast({ title: 'Bulk delete failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const clearFilters = () => {
    setSearch('');
    setProjectId('');
    setStatusId('');
    setPriority('');
    setDueFilter('');
    setPage(1);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const columns: ColumnDef<TaskItem>[] = [
    {
      key: 'select',
      header: '',
      className: 'w-10',
      render: (t) => (
        <input
          type="checkbox"
          checked={selectedIds.includes(t.id)}
          onChange={() => toggleSelect(t.id)}
          className="h-4 w-4 rounded border-slate-300 text-[#635BDB]"
          aria-label={`Select ${t.taskKey}`}
        />
      ),
    },
    {
      key: 'title',
      header: 'Task',
      render: (t) => (
        <button
          type="button"
          onClick={() => {
            setSelectedTaskId(t.id);
            setParams({ taskId: t.id });
          }}
          className="flex items-center gap-2.5 text-left group"
        >
          <TaskTypeIcon type={t.taskType} />
          <div>
            <p className="font-semibold text-[#20243A] group-hover:text-[#635BDB]">
              <span className="text-xs font-bold text-[#635BDB] mr-1.5">{t.taskKey}</span>
              {t.title}
            </p>
            <p className="text-xs text-[#788096]">
              {t.project?.name}
              {(t.subtaskCount ?? 0) > 0 ? ` • ${t.completedSubtaskCount}/${t.subtaskCount} subtasks` : ''}
            </p>
          </div>
        </button>
      ),
    },
    { key: 'status', header: 'Status', render: (t) => <TaskStatusBadge status={t.status} /> },
    { key: 'priority', header: 'Priority', render: (t) => <TaskPriorityBadge priority={t.priority} /> },
    {
      key: 'assignee',
      header: 'Assignee',
      render: (t) =>
        t.primaryAssignee ? (
          <div className="flex items-center gap-2">
            <UserAvatar
              firstName={t.primaryAssignee.firstName}
              lastName={t.primaryAssignee.lastName}
              src={t.primaryAssignee.profilePhotoUrl}
              size="sm"
            />
            <span className="text-xs text-[#20243A]">{t.primaryAssignee.firstName} {t.primaryAssignee.lastName}</span>
          </div>
        ) : (
          <span className="text-xs text-[#788096]">Unassigned</span>
        ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (t) => <span className="text-xs text-[#788096]">{formatDate(t.dueDate)}</span>,
    },
    ...(hasPermission('task.delete')
      ? [
          {
            key: 'actions',
            header: 'Actions',
            className: 'text-right w-20',
            render: (t: TaskItem) => (
              <button
                type="button"
                onClick={() => setDeleteTarget(t)}
                className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444] transition"
                title={`Delete ${t.taskKey}`}
                aria-label={`Delete ${t.taskKey}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title="Tasks & Issues"
        description="Search, filter, bulk-update, and manage tasks across all your accessible projects."
        actions={
          hasPermission('task.create') && (
            <button type="button" onClick={() => setQuickCreateOpen(true)} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> Quick Create Task
            </button>
          )
        }
      />

      {selectedIds.length > 0 && (hasPermission('task.update') || hasPermission('task.delete')) && (
        <div className="mb-4 erp-card bg-[#F1F0FE]/60 border-[#635BDB]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#635BDB]">
            {selectedIds.length} task(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {hasPermission('task.update') && (
              <>
                <select
                  className="erp-input w-44 py-1.5 text-xs bg-white"
                  value={bulkStatusId}
                  onChange={(e) => setBulkStatusId(e.target.value)}
                >
                  <option value="">Change status to...</option>
                  {(statusesQuery.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!bulkStatusId || bulkMutation.isPending}
                  onClick={() => bulkMutation.mutate()}
                  className="erp-btn-primary py-1.5 text-xs"
                >
                  Apply
                </button>
              </>
            )}
            {hasPermission('task.delete') && (
              <button
                type="button"
                disabled={bulkDeleteMutation.isPending}
                onClick={() => setBulkDeleteOpen(true)}
                className="erp-btn-danger py-1.5 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete ({selectedIds.length})
              </button>
            )}
          </div>
        </div>
      )}

      <DataTable
        columns={columns}
        data={tasksQuery.data?.items ?? []}
        rowKey={(t) => t.id}
        isLoading={tasksQuery.isLoading}
        pagination={tasksQuery.data?.meta}
        onPageChange={setPage}
        emptyTitle="No matching tasks"
        emptyDescription="Create a new task or adjust your filters to see work items."
        toolbar={
          <div className="flex flex-wrap items-center gap-2.5 w-full">
            <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search key, title..." className="w-full sm:w-60" />
            <ProjectSelector value={projectId} onChange={(v) => { setProjectId(v); setPage(1); }} placeholder="All Projects" className="w-auto min-w-[160px]" />
            <FilterDropdown
              label="Statuses"
              value={statusId}
              onChange={(v) => { setStatusId(v); setPage(1); }}
              options={(statusesQuery.data ?? []).map((s) => ({ label: s.name, value: s.id }))}
            />
            <FilterDropdown
              label="Priority"
              value={priority}
              onChange={(v) => { setPriority(v); setPage(1); }}
              options={[
                { label: 'Highest', value: 'highest' },
                { label: 'High', value: 'high' },
                { label: 'Medium', value: 'medium' },
                { label: 'Low', value: 'low' },
                { label: 'Lowest', value: 'lowest' },
              ]}
            />
            <FilterDropdown
              label="Schedule"
              value={dueFilter}
              onChange={(v) => { setDueFilter(v); setPage(1); }}
              options={[
                { label: 'Overdue', value: 'overdue' },
                { label: 'Due Today', value: 'today' },
                { label: 'Upcoming', value: 'upcoming' },
              ]}
            />
            {(search || projectId || statusId || priority || dueFilter) && (
              <button type="button" onClick={clearFilters} className="erp-btn-secondary px-3 py-2 text-xs">
                <RotateCcw className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>
        }
      />

      <QuickCreateTask open={quickCreateOpen} onClose={() => setQuickCreateOpen(false)} />
      <TaskDetailDrawer
        taskId={selectedTaskId}
        onClose={() => {
          setSelectedTaskId(null);
          if (routeTaskId) {
            navigate('/tasks', { replace: true });
          } else {
            setParams({});
          }
        }}
        onSelectTask={setSelectedTaskId}
      />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteTaskMutation.mutate(deleteTarget.id)}
        title="Delete Task"
        description={`Are you sure you want to delete "${deleteTarget?.taskKey}: ${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        isLoading={deleteTaskMutation.isPending}
      />

      <ConfirmationDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={() => bulkDeleteMutation.mutate(selectedIds)}
        title={`Delete ${selectedIds.length} Task(s)`}
        description={`Are you sure you want to permanently delete ${selectedIds.length} selected task(s)? This action cannot be undone.`}
        confirmLabel="Delete All"
        isLoading={bulkDeleteMutation.isPending}
      />
    </div>
  );
};
