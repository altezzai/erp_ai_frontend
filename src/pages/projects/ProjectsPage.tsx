import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, LayoutGrid, List, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { FormDialog } from '@/components/common/FormDialog';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { DepartmentSelector } from '@/components/common/DepartmentSelector';
import { TeamSelector } from '@/components/common/TeamSelector';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { EditProjectDialog } from '@/components/projects/EditProjectDialog';
import { ProjectProgress, ProjectStatusBadge, TaskPriorityBadge } from '@/components/projects/ProjectBadges';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import type { PaginatedResponse } from '@/types/erp';
import type { PriorityLevel, ProjectCategory, ProjectItem } from '@/types/level2';

const DEFAULT_TYPES = [
  'Software Development',
  'Website Development',
  'Mobile Application',
  'Internal Project',
  'Marketing Project',
  'Research Project',
  'Client Project',
  'Custom Project',
];

export const ProjectsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [editTarget, setEditTarget] = useState<ProjectItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  // Create Project state
  const [name, setName] = useState('');
  const [projectKey, setProjectKey] = useState('');
  const [description, setDescription] = useState('');
  const [projectType, setProjectType] = useState('Software Development');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [visibility, setVisibility] = useState<'organization' | 'private' | 'team'>('organization');
  const [projectManagerId, setProjectManagerId] = useState('');
  const [projectLeadId, setProjectLeadId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['projects', { page, search, status, categoryId }],
    queryFn: async () =>
      unwrap<PaginatedResponse<ProjectItem>>(
        await api.get('/projects', {
          params: {
            page,
            search: search || undefined,
            status: status || undefined,
            categoryId: categoryId || undefined,
          },
        }),
      ),
  });

  const categoriesQuery = useQuery({
    queryKey: ['project-categories'],
    queryFn: async () => unwrap<ProjectCategory[]>(await api.get('/project-categories')),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/projects', {
        name,
        projectKey: projectKey.toUpperCase(),
        description: description || undefined,
        projectType,
        categoryId: formCategoryId || null,
        priority,
        visibility,
        projectManagerId: projectManagerId || null,
        projectLeadId: projectLeadId || null,
        departmentId: departmentId || null,
        teamId: teamId || null,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setName('');
      setProjectKey('');
      setDescription('');
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['projects-selector'] });
      toast({ title: 'Project created', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Create failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/projects/${id}`),
    onSuccess: () => {
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['projects-selector'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({ title: 'Project deleted', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const columns: ColumnDef<ProjectItem>[] = [
    {
      key: 'name',
      header: 'Project',
      render: (p) => (
        <Link to={`/projects/${p.id}`} className="flex items-center gap-3 group">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F1F0FE] text-xs font-bold text-[#635BDB]">
            {p.projectKey}
          </span>
          <div>
            <p className="font-semibold text-[#20243A] group-hover:text-[#635BDB]">{p.name}</p>
            <p className="text-xs text-[#788096]">{p.projectType}</p>
          </div>
        </Link>
      ),
    },
    { key: 'status', header: 'Status', render: (p) => <ProjectStatusBadge status={p.status} /> },
    { key: 'priority', header: 'Priority', render: (p) => <TaskPriorityBadge priority={p.priority} /> },
    {
      key: 'progress',
      header: 'Progress',
      className: 'w-44',
      render: (p) => <ProjectProgress value={p.progress ?? 0} />,
    },
    {
      key: 'endDate',
      header: 'Target Date',
      render: (p) => <span className="text-xs text-[#788096]">{formatDate(p.endDate)}</span>,
    },
    ...(hasPermission('project.update') || hasPermission('project.delete')
      ? [
          {
            key: 'actions',
            header: 'Actions',
            className: 'text-right w-28',
            render: (p: ProjectItem) => (
              <div className="inline-flex items-center gap-1">
                {hasPermission('project.update') && (
                  <button
                    type="button"
                    onClick={() => setEditTarget(p)}
                    className="rounded-lg p-1.5 text-[#788096] hover:bg-[#F1F0FE] hover:text-[#635BDB] transition"
                    title={`Edit ${p.name}`}
                    aria-label={`Edit ${p.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
                {hasPermission('project.delete') && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(p)}
                    className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444] transition"
                    title={`Delete ${p.name}`}
                    aria-label={`Delete ${p.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  const projects = data?.items ?? [];

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Plan initiatives, track task progress, and coordinate cross-functional teams."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setView('grid')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${view === 'grid' ? 'bg-[#635BDB] text-white' : 'text-[#788096]'}`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Cards
              </button>
              <button
                type="button"
                onClick={() => setView('table')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${view === 'table' ? 'bg-[#635BDB] text-white' : 'text-[#788096]'}`}
              >
                <List className="h-3.5 w-3.5" /> Table
              </button>
            </div>
            {hasPermission('project.create') && (
              <button type="button" onClick={() => setCreateOpen(true)} className="erp-btn-primary">
                <Plus className="h-4 w-4" /> New Project
              </button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <div className="erp-card mb-6 p-4 flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search project name or key..." className="w-full sm:w-72" />
        <FilterDropdown
          label="Status"
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          options={[
            { label: 'Planning', value: 'planning' },
            { label: 'In Progress', value: 'in_progress' },
            { label: 'Under Review', value: 'under_review' },
            { label: 'On Hold', value: 'on_hold' },
            { label: 'Completed', value: 'completed' },
            { label: 'Archived', value: 'archived' },
          ]}
        />
        <FilterDropdown
          label="Categories"
          value={categoryId}
          onChange={(v) => { setCategoryId(v); setPage(1); }}
          options={(categoriesQuery.data ?? []).map((c) => ({ label: c.name, value: c.id }))}
        />
      </div>

      {view === 'grid' ? (
        isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : projects.length === 0 ? (
          <div className="erp-card">
            <EmptyState
              icon={<FolderKanban className="h-7 w-7" />}
              title="No projects yet"
              description="Create your first project with a unique key (like ALT or WEB) to start tracking tasks."
              action={
                hasPermission('project.create') && (
                  <button type="button" onClick={() => setCreateOpen(true)} className="erp-btn-primary">
                    <Plus className="h-4 w-4" /> Create Project
                  </button>
                )
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        )
      ) : (
        <DataTable
          columns={columns}
          data={projects}
          rowKey={(p) => p.id}
          isLoading={isLoading}
          pagination={data?.meta}
          onPageChange={setPage}
        />
      )}

      {/* Create Project Dialog */}
      <FormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Project"
        description="Task identifiers will automatically use the unique project key (e.g. WEB-101)."
        maxWidth="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="erp-label">Project Name *</label>
              <input
                required
                className="erp-input"
                placeholder="e.g. Customer Portal"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!projectKey) {
                    const auto = e.target.value.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
                    if (auto.length >= 2) setProjectKey(auto);
                  }
                }}
              />
            </div>
            <div>
              <label className="erp-label">Project Key *</label>
              <input
                required
                maxLength={10}
                className="erp-input uppercase"
                placeholder="e.g. WEB"
                value={projectKey}
                onChange={(e) => setProjectKey(e.target.value.toUpperCase())}
              />
            </div>
          </div>

          <div>
            <label className="erp-label">Description</label>
            <textarea rows={3} className="erp-input" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="erp-label">Project Type</label>
              <select className="erp-input" value={projectType} onChange={(e) => setProjectType(e.target.value)}>
                {DEFAULT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="erp-label">Category</label>
              <select className="erp-input" value={formCategoryId} onChange={(e) => setFormCategoryId(e.target.value)}>
                <option value="">Uncategorized</option>
                {(categoriesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="erp-label">Priority</label>
              <select className="erp-input" value={priority} onChange={(e) => setPriority(e.target.value as PriorityLevel)}>
                <option value="lowest">Lowest</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="highest">Highest</option>
              </select>
            </div>
            <div>
              <label className="erp-label">Project Manager</label>
              <EmployeeSelector value={projectManagerId} onChange={setProjectManagerId} />
            </div>
            <div>
              <label className="erp-label">Project Lead</label>
              <EmployeeSelector value={projectLeadId} onChange={setProjectLeadId} />
            </div>
            <div>
              <label className="erp-label">Visibility</label>
              <select className="erp-input" value={visibility} onChange={(e) => setVisibility(e.target.value as typeof visibility)}>
                <option value="organization">Organization</option>
                <option value="team">Team</option>
                <option value="private">Private (Members Only)</option>
              </select>
            </div>
            <div>
              <label className="erp-label">Department</label>
              <DepartmentSelector value={departmentId} onChange={setDepartmentId} />
            </div>
            <div>
              <label className="erp-label">Team</label>
              <TeamSelector value={teamId} onChange={setTeamId} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="erp-label">Start</label>
                <input type="date" className="erp-input px-2" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div>
                <label className="erp-label">End</label>
                <input type="date" className="erp-input px-2" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={createMutation.isPending} className="erp-btn-primary">
              {createMutation.isPending ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </FormDialog>

      <EditProjectDialog project={editTarget} onClose={() => setEditTarget(null)} />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Project"
        description={`Are you sure you want to delete "${deleteTarget?.name} (${deleteTarget?.projectKey})"? This action cannot be undone.`}
        confirmLabel="Delete Project"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
