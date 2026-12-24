import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Eye, GitBranch, List, Plus, Trash2 } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/FormDialog';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { DepartmentSelector } from '@/components/common/DepartmentSelector';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import type { Department, PaginatedResponse } from '@/types/erp';

interface TreeNode {
  id: string;
  name: string;
  code: string;
  status: string;
  employeeCount: number;
  headEmployee: { firstName: string; lastName: string } | null;
  children: TreeNode[];
}

export const DepartmentsPage: React.FC = () => {
  const [params] = useSearchParams();
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'list' | 'hierarchy'>('list');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(params.get('action') === 'add');
  const [editing, setEditing] = useState<Department | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [parentDepartmentId, setParentDepartmentId] = useState('');
  const [headEmployeeId, setHeadEmployeeId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['departments', { page, search, status }],
    queryFn: async () =>
      unwrap<PaginatedResponse<Department>>(
        await api.get('/departments', { params: { page, limit: 10, search: search || undefined, status: status || undefined } }),
      ),
  });

  const hierarchyQuery = useQuery({
    queryKey: ['departments', 'hierarchy'],
    enabled: viewMode === 'hierarchy',
    queryFn: async () => unwrap<TreeNode[]>(await api.get('/departments/hierarchy')),
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCode('');
    setDescription('');
    setParentDepartmentId('');
    setHeadEmployeeId('');
    setDialogOpen(true);
  };

  const openEdit = (dept: Department) => {
    setEditing(dept);
    setName(dept.name);
    setCode(dept.code);
    setDescription(dept.description ?? '');
    setParentDepartmentId(dept.parentDepartmentId ?? '');
    setHeadEmployeeId(dept.headEmployeeId ?? '');
    setDialogOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name,
        code,
        description: description || undefined,
        parentDepartmentId: parentDepartmentId || null,
        headEmployeeId: headEmployeeId || null,
      };
      if (editing) {
        return api.patch(`/departments/${editing.id}`, payload);
      }
      return api.post('/departments', payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
      void queryClient.invalidateQueries({ queryKey: ['departments-selector'] });
      setDialogOpen(false);
      toast({
        title: editing ? 'Department updated' : 'Department created',
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Save failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/departments/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
      setDeleteTarget(null);
      toast({ title: 'Department deleted', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Cannot delete department', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const columns: ColumnDef<Department>[] = [
    {
      key: 'name',
      header: 'Department',
      render: (d) => (
        <div>
          <Link to={`/departments/${d.id}`} className="font-semibold text-[#20243A] hover:text-[#635BDB]">
            {d.name}
          </Link>
          <p className="text-xs text-[#788096]">{d.code}</p>
        </div>
      ),
    },
    {
      key: 'head',
      header: 'Department Head',
      render: (d) =>
        d.headEmployee ? (
          <span className="text-sm text-[#20243A]">
            {d.headEmployee.firstName} {d.headEmployee.lastName}
          </span>
        ) : (
          <span className="text-xs text-[#788096]">Unassigned</span>
        ),
    },
    {
      key: 'parent',
      header: 'Parent',
      render: (d) => (
        <span className="text-xs text-[#788096]">{d.parentDepartment?.name || 'Top-level'}</span>
      ),
    },
    {
      key: 'employees',
      header: 'Employees',
      render: (d) => (
        <span className="rounded-md bg-[#F1F0FE] px-2.5 py-0.5 text-xs font-semibold text-[#635BDB]">
          {d.employeeCount ?? 0}
        </span>
      ),
    },
    { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
    { key: 'createdAt', header: 'Created', render: (d) => <span className="text-xs text-[#788096]">{formatDate(d.createdAt)}</span> },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (d) => (
        <div className="inline-flex items-center gap-1">
          <Link to={`/departments/${d.id}`} className="rounded-lg p-1.5 text-[#788096] hover:bg-slate-100 hover:text-[#635BDB]" title="View details">
            <Eye className="h-4 w-4" />
          </Link>
          {hasPermission('departments:edit') && (
            <button type="button" onClick={() => openEdit(d)} className="rounded-lg p-1.5 text-[#788096] hover:bg-slate-100 hover:text-[#3985E8]" title="Edit">
              <Edit2 className="h-4 w-4" />
            </button>
          )}
          {hasPermission('departments:delete') && (
            <button type="button" onClick={() => setDeleteTarget(d)} className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444]" title="Delete">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const renderTreeNode = (node: TreeNode, depth = 0) => (
    <div key={node.id} style={{ marginLeft: depth * 24 }} className="mt-2.5">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div>
          <Link to={`/departments/${node.id}`} className="text-sm font-semibold text-[#20243A] hover:text-[#635BDB]">
            {node.name} <span className="text-xs font-normal text-[#788096]">({node.code})</span>
          </Link>
          <p className="text-xs text-[#788096]">
            Head: {node.headEmployee ? `${node.headEmployee.firstName} ${node.headEmployee.lastName}` : 'Unassigned'} • {node.employeeCount} employee(s)
          </p>
        </div>
        <StatusBadge status={node.status} />
      </div>
      {node.children.map((child) => renderTreeNode(child, depth + 1))}
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Departments"
        description="Organize your company hierarchy, department heads, and member assignments."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${viewMode === 'list' ? 'bg-[#635BDB] text-white' : 'text-[#788096]'}`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('hierarchy')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${viewMode === 'hierarchy' ? 'bg-[#635BDB] text-white' : 'text-[#788096]'}`}
              >
                <GitBranch className="h-3.5 w-3.5" /> Hierarchy
              </button>
            </div>
            {hasPermission('departments:create') && (
              <button type="button" onClick={openCreate} className="erp-btn-primary">
                <Plus className="h-4 w-4" /> New Department
              </button>
            )}
          </>
        }
      />

      {viewMode === 'list' ? (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          rowKey={(d) => d.id}
          isLoading={isLoading}
          pagination={data?.meta}
          onPageChange={setPage}
          emptyTitle="No departments yet"
          emptyDescription="Create your first department to organize teams and employees."
          toolbar={
            <>
              <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search departments..." className="w-full sm:w-72" />
              <FilterDropdown
                label="Status"
                value={status}
                onChange={(v) => { setStatus(v); setPage(1); }}
                options={[{ label: 'Active', value: 'active' }, { label: 'Inactive', value: 'inactive' }]}
              />
            </>
          }
        />
      ) : (
        <div className="erp-card p-6">
          <h2 className="text-sm font-semibold text-[#20243A] mb-3">Organization Department Tree</h2>
          {(hierarchyQuery.data ?? []).map((node) => renderTreeNode(node))}
          {(hierarchyQuery.data ?? []).length === 0 && (
            <p className="text-sm text-[#788096]">No departments to display.</p>
          )}
        </div>
      )}

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? 'Edit Department' : 'Create Department'}
        description="Define department identity, parent hierarchy, and leadership."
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
              <label className="erp-label">Department Name</label>
              <input required className="erp-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Software Development" />
            </div>
            <div>
              <label className="erp-label">Department Code</label>
              <input required className="erp-input uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. ENG" />
            </div>
          </div>
          <div>
            <label className="erp-label">Description</label>
            <textarea rows={3} className="erp-input" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">Parent Department</label>
              <DepartmentSelector value={parentDepartmentId} onChange={setParentDepartmentId} excludeId={editing?.id} placeholder="None (Top-level)" />
            </div>
            <div>
              <label className="erp-label">Department Head</label>
              <EmployeeSelector value={headEmployeeId} onChange={setHeadEmployeeId} placeholder="Unassigned" />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setDialogOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={saveMutation.isPending} className="erp-btn-primary">
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Department"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Departments with active employees, sub-departments, or teams cannot be deleted until reassigned.`}
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
