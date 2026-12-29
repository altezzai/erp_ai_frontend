import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flag,
  FolderKanban,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { UserAvatar } from '@/components/common/UserAvatar';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { TeamSelector } from '@/components/common/TeamSelector';
import { FormDialog } from '@/components/common/FormDialog';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import {
  ProjectProgress,
  ProjectStatusBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
  TaskTypeIcon,
} from '@/components/projects/ProjectBadges';
import { MilestoneCard } from '@/components/projects/MilestoneCard';
import { EditProjectDialog } from '@/components/projects/EditProjectDialog';
import { QuickCreateTask } from '@/components/tasks/QuickCreateTask';
import { TaskDetailDrawer } from '@/components/tasks/TaskDetailDrawer';
import { formatDate, formatDateTime, getApiErrorMessage } from '@/lib/utils';
import type { Department, PaginatedResponse, Team } from '@/types/erp';
import type {
  ProjectActivityItem,
  ProjectItem,
  ProjectMemberItem,
  ProjectMemberRole,
  ProjectMilestone,
  TaskItem,
} from '@/types/level2';

type ProjectTab = 'overview' | 'tasks' | 'members' | 'activity' | 'milestones' | 'settings';

export const ProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<ProjectTab>('overview');
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Add Member state
  const [addMemberEmpId, setAddMemberEmpId] = useState('');
  const [addMemberTeamId, setAddMemberTeamId] = useState('');
  const [addMemberRole, setAddMemberRole] = useState<ProjectMemberRole>('developer');

  // Add Milestone state
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [msName, setMsName] = useState('');
  const [msDesc, setMsDesc] = useState('');
  const [msDue, setMsDue] = useState('');

  const dashboardQuery = useQuery({
    queryKey: ['projects', id, 'dashboard'],
    queryFn: async () =>
      unwrap<{
        project: ProjectItem;
        stats: {
          totalTasks: number;
          completedTasks: number;
          inProgressTasks: number;
          pendingTasks: number;
          overdueTasks: number;
          highPriorityTasks: number;
          progress: number;
        };
        statusDistribution: Array<{ name: string; color: string; count: number }>;
        upcomingDeadlines: TaskItem[];
        milestones: ProjectMilestone[];
        recentActivities: ProjectActivityItem[];
      }>(await api.get(`/projects/${id}/dashboard`)),
  });

  const tasksQuery = useQuery({
    queryKey: ['tasks', { projectId: id }],
    enabled: tab === 'tasks',
    queryFn: async () =>
      unwrap<PaginatedResponse<TaskItem>>(await api.get('/tasks', { params: { projectId: id } })),
  });

  const membersQuery = useQuery({
    queryKey: ['projects', id, 'members'],
    enabled: tab === 'members',
    queryFn: async () => unwrap<ProjectMemberItem[]>(await api.get(`/projects/${id}/members`)),
  });

  const milestonesQuery = useQuery({
    queryKey: ['projects', id, 'milestones'],
    enabled: tab === 'milestones',
    queryFn: async () => unwrap<ProjectMilestone[]>(await api.get(`/projects/${id}/milestones`)),
  });

  const activitiesQuery = useQuery({
    queryKey: ['projects', id, 'activities'],
    enabled: tab === 'activity',
    queryFn: async () =>
      unwrap<PaginatedResponse<ProjectActivityItem>>(await api.get(`/projects/${id}/activities`)),
  });

  const teamsLookupQuery = useQuery({
    queryKey: ['teams-selector'],
    queryFn: async () => unwrap<PaginatedResponse<Team>>(await api.get('/teams')),
    staleTime: 30_000,
  });

  const departmentsLookupQuery = useQuery({
    queryKey: ['departments-selector'],
    queryFn: async () => unwrap<PaginatedResponse<Department>>(await api.get('/departments')),
    staleTime: 30_000,
  });

  const addMemberMutation = useMutation({
    mutationFn: () =>
      api.post(`/projects/${id}/members`, {
        employeeId: addMemberEmpId || undefined,
        teamId: addMemberTeamId || undefined,
        projectRole: addMemberRole,
      }),
    onSuccess: () => {
      setAddMemberEmpId('');
      setAddMemberTeamId('');
      void queryClient.invalidateQueries({ queryKey: ['projects', id] });
      toast({ title: 'Project members updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed to add member', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: string) => api.delete(`/projects/${id}/members/${memberId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects', id] });
      toast({ title: 'Member removed', variant: 'success' });
    },
  });

  const addMilestoneMutation = useMutation({
    mutationFn: () =>
      api.post(`/projects/${id}/milestones`, {
        name: msName,
        description: msDesc || undefined,
        dueDate: msDue || undefined,
      }),
    onSuccess: () => {
      setMilestoneOpen(false);
      setMsName('');
      setMsDesc('');
      setMsDue('');
      void queryClient.invalidateQueries({ queryKey: ['projects', id] });
      toast({ title: 'Milestone created', variant: 'success' });
    },
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: (msId: string) => api.delete(`/milestones/${msId}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['projects', id] }),
  });

  const archiveMutation = useMutation({
    mutationFn: (isArchived: boolean) =>
      api.post(`/projects/${id}/${isArchived ? 'restore' : 'archive'}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects', id] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      toast({ title: 'Project status updated', variant: 'success' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/projects/${id}`),
    onSuccess: () => {
      setDeleteOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['projects-selector'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({ title: 'Project deleted', variant: 'success' });
      navigate('/projects', { replace: true });
    },
    onError: (err) => toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  if (dashboardQuery.isLoading || !dashboardQuery.data) return <LoadingSkeleton rows={8} />;

  const { project, stats, statusDistribution, upcomingDeadlines, recentActivities } = dashboardQuery.data;

  const assignedTeam =
    project.team ??
    (project.teamId
      ? (teamsLookupQuery.data?.items ?? []).find((t) => t.id === project.teamId) ?? null
      : null);

  const assignedDepartment =
    project.department ??
    (project.departmentId
      ? (departmentsLookupQuery.data?.items ?? []).find((d) => d.id === project.departmentId) ?? null
      : null);

  const tabs: Array<{ key: ProjectTab; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'tasks', label: `Tasks (${stats.totalTasks})` },
    { key: 'members', label: `Members (${project.members?.length ?? 0})` },
    { key: 'milestones', label: 'Milestones' },
    { key: 'activity', label: 'Activity' },
    { key: 'settings', label: 'Settings' },
  ];

  return (
    <div className="space-y-6">
      <Link to="/projects" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#788096] hover:text-[#635BDB]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Projects
      </Link>

      <PageHeader
        title={`${project.name} (${project.projectKey})`}
        description={project.description || project.projectType}
        actions={
          <>
            <ProjectStatusBadge status={project.status} />
            {hasPermission('project.update') && (
              <button type="button" onClick={() => setEditOpen(true)} className="erp-btn-secondary">
                <Pencil className="h-4 w-4" /> Edit Project
              </button>
            )}
            {hasPermission('project.delete') && (
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="erp-btn-secondary text-[#EF4444] hover:bg-red-50 hover:border-red-200"
                title="Delete project"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
            {hasPermission('task.create') && (
              <button type="button" onClick={() => setQuickTaskOpen(true)} className="erp-btn-primary">
                <Plus className="h-4 w-4" /> Add Task
              </button>
            )}
          </>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === t.key ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200 hover:text-[#20243A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard label="Total Tasks" value={stats.totalTasks} icon={<FolderKanban className="h-5 w-5" />} accent="primary" />
            <StatCard label="Completed" value={stats.completedTasks} icon={<CheckCircle2 className="h-5 w-5" />} accent="success" />
            <StatCard label="In Progress" value={stats.inProgressTasks} icon={<Clock className="h-5 w-5" />} accent="secondary" />
            <StatCard label="To Do / Pending" value={stats.pendingTasks} icon={<Flag className="h-5 w-5" />} accent="teal" />
            <StatCard label="Overdue" value={stats.overdueTasks} icon={<AlertCircle className="h-5 w-5" />} accent="danger" />
          </div>

          <div className="erp-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#20243A]">Overall Project Completion</h2>
              <span className="text-xs text-[#788096]">
                {stats.completedTasks} of {stats.totalTasks} active tasks completed
              </span>
            </div>
            <ProjectProgress value={stats.progress} />
          </div>

          {/* Ownership & Team Details */}
          <div className="erp-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#788096]">Project Manager</p>
              {project.projectManager ? (
                <div className="mt-1.5 flex items-center gap-2">
                  <UserAvatar
                    firstName={project.projectManager.firstName}
                    lastName={project.projectManager.lastName}
                    src={project.projectManager.profilePhotoUrl}
                    size="sm"
                  />
                  <span className="font-medium text-[#20243A] truncate">
                    {project.projectManager.firstName} {project.projectManager.lastName}
                  </span>
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-[#788096]">Not assigned</p>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#788096]">Project Lead</p>
              {project.projectLead ? (
                <div className="mt-1.5 flex items-center gap-2">
                  <UserAvatar
                    firstName={project.projectLead.firstName}
                    lastName={project.projectLead.lastName}
                    src={project.projectLead.profilePhotoUrl}
                    size="sm"
                  />
                  <span className="font-medium text-[#20243A] truncate">
                    {project.projectLead.firstName} {project.projectLead.lastName}
                  </span>
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-[#788096]">Not assigned</p>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#788096]">Assigned Team</p>
              {assignedTeam ? (
                <Link
                  to={`/teams/${assignedTeam.id}`}
                  className="mt-1.5 inline-block font-medium text-[#635BDB] hover:underline"
                >
                  {assignedTeam.name}
                </Link>
              ) : (
                <p className="mt-1.5 text-xs text-[#788096]">No team assigned</p>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#788096]">Department</p>
              {assignedDepartment ? (
                <Link
                  to={`/departments/${assignedDepartment.id}`}
                  className="mt-1.5 inline-block font-medium text-[#20243A] hover:text-[#635BDB]"
                >
                  {assignedDepartment.name}
                </Link>
              ) : (
                <p className="mt-1.5 text-xs text-[#788096]">Not assigned</p>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#788096]">Timeline</p>
              <p className="mt-1.5 text-xs font-medium text-[#20243A]">
                {project.startDate || project.endDate
                  ? `${formatDate(project.startDate)} → ${formatDate(project.endDate)}`
                  : 'No dates set'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="erp-card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#20243A]">Task Distribution</h3>
              {statusDistribution.map((s) => (
                <div key={s.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-[#20243A]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.name}
                  </span>
                  <span className="font-semibold text-[#788096]">{s.count}</span>
                </div>
              ))}
              {statusDistribution.length === 0 && <p className="text-xs text-[#788096]">No tasks yet.</p>}
            </div>

            <div className="erp-card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#20243A]">Upcoming Deadlines</h3>
              {upcomingDeadlines.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTaskId(t.id)}
                  className="flex w-full items-center justify-between rounded-lg p-2 text-left hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#20243A]">{t.taskKey} • {t.title}</p>
                    <p className="text-[11px] text-[#788096]">Due {formatDate(t.dueDate)}</p>
                  </div>
                  <TaskPriorityBadge priority={t.priority} />
                </button>
              ))}
              {upcomingDeadlines.length === 0 && <p className="text-xs text-[#788096]">No upcoming deadlines.</p>}
            </div>

            <div className="erp-card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#20243A]">Recent Project Activity</h3>
              <ol className="space-y-3 border-l border-slate-200 ml-2 pl-4">
                {recentActivities.slice(0, 6).map((a) => (
                  <li key={a.id} className="text-xs">
                    <p className="font-medium text-[#20243A]">{a.summary}</p>
                    <p className="text-[#788096]">{formatDateTime(a.createdAt)}</p>
                  </li>
                ))}
                {recentActivities.length === 0 && <p className="text-xs text-[#788096]">No recent activity.</p>}
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* TASKS TAB */}
      {tab === 'tasks' && (
        <div className="erp-card overflow-hidden">
          <div className="divide-y divide-slate-100">
            {(tasksQuery.data?.items ?? []).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTaskId(t.id)}
                className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-50 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <TaskTypeIcon type={t.taskType} />
                  <span className="text-xs font-bold text-[#635BDB] shrink-0">{t.taskKey}</span>
                  <span className="truncate text-sm font-medium text-[#20243A]">{t.title}</span>
                </div>
                <div className="flex items-center gap-3">
                  <TaskPriorityBadge priority={t.priority} />
                  <TaskStatusBadge status={t.status} />
                  {t.primaryAssignee && (
                    <UserAvatar
                      firstName={t.primaryAssignee.firstName}
                      lastName={t.primaryAssignee.lastName}
                      src={t.primaryAssignee.profilePhotoUrl}
                      size="sm"
                    />
                  )}
                  <span className="text-xs text-[#788096] w-24 text-right">{formatDate(t.dueDate)}</span>
                </div>
              </button>
            ))}
            {(tasksQuery.data?.items ?? []).length === 0 && (
              <p className="p-8 text-center text-sm text-[#788096]">No tasks in this project yet. Click &ldquo;Add Task&rdquo; to create one.</p>
            )}
          </div>
        </div>
      )}

      {/* MEMBERS TAB */}
      {tab === 'members' && (
        <div className="space-y-5">
          {hasPermission('project.manage_members') && (
            <div className="erp-card p-5 flex flex-wrap items-end gap-3">
              <div className="w-56">
                <label className="erp-label">Add Employee</label>
                <EmployeeSelector value={addMemberEmpId} onChange={(v) => { setAddMemberEmpId(v); setAddMemberTeamId(''); }} />
              </div>
              <div className="w-56">
                <label className="erp-label">Or Add Entire Team</label>
                <TeamSelector value={addMemberTeamId} onChange={(v) => { setAddMemberTeamId(v); setAddMemberEmpId(''); }} />
              </div>
              <div className="w-44">
                <label className="erp-label">Project Role</label>
                <select className="erp-input" value={addMemberRole} onChange={(e) => setAddMemberRole(e.target.value as ProjectMemberRole)}>
                  <option value="project_manager">Project Manager</option>
                  <option value="project_lead">Project Lead</option>
                  <option value="developer">Developer</option>
                  <option value="designer">Designer</option>
                  <option value="tester">Tester</option>
                  <option value="contributor">Contributor</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>
              <button
                type="button"
                disabled={(!addMemberEmpId && !addMemberTeamId) || addMemberMutation.isPending}
                onClick={() => addMemberMutation.mutate()}
                className="erp-btn-primary"
              >
                <UserPlus className="h-4 w-4" /> Add
              </button>
            </div>
          )}

          <div className="erp-card divide-y divide-slate-100">
            {(membersQuery.data ?? []).map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <UserAvatar firstName={m.employee?.firstName} lastName={m.employee?.lastName} src={m.employee?.profilePhotoUrl} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-[#20243A]">{m.employee?.firstName} {m.employee?.lastName}</p>
                    <p className="text-xs text-[#788096] capitalize">{m.projectRole.replace('_', ' ')} • {m.employee?.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#788096]">
                  <span><strong className="text-[#20243A]">{m.workload?.openTasks ?? 0}</strong> open tasks</span>
                  <span><strong className="text-[#16A34A]">{m.workload?.completedTasks ?? 0}</strong> done</span>
                  {hasPermission('project.manage_members') && (
                    <button type="button" onClick={() => removeMemberMutation.mutate(m.id)} className="text-slate-400 hover:text-[#EF4444]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MILESTONES TAB */}
      {tab === 'milestones' && (
        <div className="space-y-4">
          {hasPermission('project.update') && (
            <div className="flex justify-end">
              <button type="button" onClick={() => setMilestoneOpen(true)} className="erp-btn-primary">
                <Plus className="h-4 w-4" /> New Milestone
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(milestonesQuery.data ?? []).map((ms) => (
              <MilestoneCard
                key={ms.id}
                milestone={ms}
                onDelete={hasPermission('project.update') ? (msId) => deleteMilestoneMutation.mutate(msId) : undefined}
              />
            ))}
            {(milestonesQuery.data ?? []).length === 0 && (
              <p className="text-sm text-[#788096]">No milestones defined for this project yet.</p>
            )}
          </div>
        </div>
      )}

      {/* ACTIVITY TAB */}
      {tab === 'activity' && (
        <div className="erp-card p-6">
          <ol className="space-y-4 border-l border-slate-200 ml-3 pl-5">
            {(activitiesQuery.data?.items ?? []).map((a) => (
              <li key={a.id} className="text-sm">
                <p className="font-medium text-[#20243A]">{a.summary}</p>
                <p className="text-xs text-[#788096]">
                  {a.user ? `${a.user.firstName} ${a.user.lastName} • ` : ''}
                  {formatDateTime(a.createdAt)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <div className="erp-card p-6 max-w-xl space-y-4">
          <h3 className="text-base font-semibold text-[#20243A]">Project Lifecycle</h3>
          <p className="text-xs text-[#788096]">
            Archiving hides the project from active lists while preserving all tasks, comments, and audit history.
          </p>
          {hasPermission('project.archive') && (
            <button
              type="button"
              onClick={() => archiveMutation.mutate(project.status === 'archived')}
              className="erp-btn-secondary"
            >
              {project.status === 'archived' ? (
                <><RotateCcw className="h-4 w-4" /> Restore Project</>
              ) : (
                <><Archive className="h-4 w-4" /> Archive Project</>
              )}
            </button>
          )}
          {hasPermission('project.delete') && (
            <div className="border-t border-slate-100 pt-4 space-y-2">
              <h4 className="text-sm font-semibold text-[#EF4444]">Danger Zone</h4>
              <p className="text-xs text-[#788096]">
                Permanently delete this project. This action cannot be undone.
              </p>
              <button type="button" onClick={() => setDeleteOpen(true)} className="erp-btn-danger">
                <Trash2 className="h-4 w-4" /> Delete Project
              </button>
            </div>
          )}
        </div>
      )}

      <EditProjectDialog project={editOpen ? project : null} onClose={() => setEditOpen(false)} />
      <ConfirmationDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete Project"
        description={`Are you sure you want to delete "${project.name} (${project.projectKey})"? This action cannot be undone.`}
        confirmLabel="Delete Project"
        isLoading={deleteMutation.isPending}
      />
      <QuickCreateTask open={quickTaskOpen} onClose={() => setQuickTaskOpen(false)} defaultProjectId={project.id} />
      <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} onSelectTask={setSelectedTaskId} />

      <FormDialog open={milestoneOpen} onClose={() => setMilestoneOpen(false)} title="Create Milestone" maxWidth="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addMilestoneMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Milestone Name *</label>
            <input required className="erp-input" value={msName} onChange={(e) => setMsName(e.target.value)} placeholder="e.g. Phase 1 Launch" />
          </div>
          <div>
            <label className="erp-label">Description</label>
            <textarea rows={2} className="erp-input" value={msDesc} onChange={(e) => setMsDesc(e.target.value)} />
          </div>
          <div>
            <label className="erp-label">Due Date</label>
            <input type="date" className="erp-input" value={msDue} onChange={(e) => setMsDue(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMilestoneOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={addMilestoneMutation.isPending} className="erp-btn-primary">Create</button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
};
