import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Eye, Plus, Trash2 } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/FormDialog';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { DepartmentSelector } from '@/components/common/DepartmentSelector';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import type { PaginatedResponse, Team } from '@/types/erp';

export const TeamsPage: React.FC = () => {
  const [params] = useSearchParams();
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(params.get('action') === 'add');
  const [editing, setEditing] = useState<Team | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Team | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [formDeptId, setFormDeptId] = useState('');
  const [leaderEmployeeId, setLeaderEmployeeId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['teams', { page, search, departmentId }],
    queryFn: async () =>
      unwrap<PaginatedResponse<Team>>(
        await api.get('/teams', {
          params: { page, limit: 10, search: search || undefined, departmentId: departmentId || undefined },
        }),
      ),
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCode('');
    setDescription('');
    setFormDeptId('');
    setLeaderEmployeeId('');
    setDialogOpen(true);
  };

  const openEdit = (team: Team) => {
    setEditing(team);
    setName(team.name);
    setCode(team.code);
    setDescription(team.description ?? '');
    setFormDeptId(team.departmentId ?? '');
    setLeaderEmployeeId(team.leaderEmployeeId ?? '');
    setDialogOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name,
        code,
        description: description || undefined,
        departmentId: formDeptId || null,
        leaderEmployeeId: leaderEmployeeId || null,
      };
      return editing ? api.patch(`/teams/${editing.id}`, payload) : api.post('/teams', payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teams'] });
      void queryClient.invalidateQueries({ queryKey: ['teams-selector'] });
      setDialogOpen(false);
      toast({ title: editing ? 'Team updated' : 'Team created', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Save failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/teams/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teams'] });
      setDeleteTarget(null);
      toast({ title: 'Team deleted', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const columns: ColumnDef<Team>[] = [
    {
      key: 'name',
      header: 'Team',
      render: (t) => (
        <div>
          <Link to={`/teams/${t.id}`} className="font-semibold text-[#20243A] hover:text-[#635BDB]">
            {t.name}
          </Link>
          <p className="text-xs text-[#788096]">{t.code}</p>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (t) => <span className="text-sm text-[#20243A]">{t.department?.name || 'Cross-functional'}</span>,
    },
    {
      key: 'leader',
      header: 'Team Leader',
      render: (t) =>
        t.leader ? (
          <span className="text-sm text-[#20243A]">
            {t.leader.firstName} {t.leader.lastName}
          </span>
        ) : (
          <span className="text-xs text-[#788096]">Unassigned</span>
        ),
    },
    {
      key: 'members',
      header: 'Members',
      render: (t) => (
        <span className="rounded-md bg-[#ECFDFB] px-2.5 py-0.5 text-xs font-semibold text-[#14B8A6]">
          {t.memberCount ?? 0}
        </span>
      ),
    },
    { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
    { key: 'createdAt', header: 'Created', render: (t) => <span className="text-xs text-[#788096]">{formatDate(t.createdAt)}</span> },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (t) => (
        <div className="inline-flex items-center gap-1">
          <Link to={`/teams/${t.id}`} className="rounded-lg p-1.5 text-[#788096] hover:bg-slate-100 hover:text-[#635BDB]">
            <Eye className="h-4 w-4" />
          </Link>
          {hasPermission('teams:edit') && (
            <button type="button" onClick={() => openEdit(t)} className="rounded-lg p-1.5 text-[#788096] hover:bg-slate-100 hover:text-[#3985E8]">
              <Edit2 className="h-4 w-4" />
            </button>
          )}
          {hasPermission('teams:delete') && (
            <button type="button" onClick={() => setDeleteTarget(t)} className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444]">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Teams"
        description="Build cross-functional squads, assign team leaders, and manage member rosters."
        actions={
          hasPermission('teams:create') && (
            <button type="button" onClick={openCreate} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> New Team
            </button>
          )
        }
      />

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        rowKey={(t) => t.id}
        isLoading={isLoading}
        pagination={data?.meta}
        onPageChange={setPage}
        emptyTitle="No teams yet"
        emptyDescription="Create your first team to group collaborators and assign a team leader."
        toolbar={
          <>
            <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search teams..." className="w-full sm:w-72" />
            <DepartmentSelector value={departmentId} onChange={(v) => { setDepartmentId(v); setPage(1); }} placeholder="All Departments" className="w-auto min-w-[170px]" />
          </>
        }
      />

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? 'Edit Team' : 'Create Team'}
        description="Team leaders must be active employees in your organization."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">Team Name</label>
              <input required className="erp-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Core Platform" />
            </div>
            <div>
              <label className="erp-label">Team Code</label>
              <input required className="erp-input uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. CORE" />
            </div>
          </div>
          <div>
            <label className="erp-label">Description</label>
            <textarea rows={3} className="erp-input" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">Department</label>
              <DepartmentSelector value={formDeptId} onChange={setFormDeptId} placeholder="Cross-functional" />
            </div>
            <div>
              <label className="erp-label">Team Leader</label>
              <EmployeeSelector value={leaderEmployeeId} onChange={setLeaderEmployeeId} placeholder="Select active leader" />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setDialogOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={saveMutation.isPending} className="erp-btn-primary">
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Team'}
            </button>
          </div>
        </form>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Team"
        description={`Are you sure you want to delete team "${deleteTarget?.name}"? Members will remain in the organization directory.`}
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
