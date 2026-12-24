import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Plus, Save, ShieldCheck, Trash2, Users } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { FormDialog } from '@/components/common/FormDialog';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { getApiErrorMessage } from '@/lib/utils';
import type { PermissionItem, RoleSummary } from '@/types/erp';

export const RolesPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [checkedPerms, setCheckedPerms] = useState<Set<string>>(new Set());
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RoleSummary | null>(null);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: async () => unwrap<RoleSummary[]>(await api.get('/roles')),
  });

  const permissionsQuery = useQuery({
    queryKey: ['permissions'],
    queryFn: async () =>
      unwrap<{ items: PermissionItem[]; grouped: Record<string, PermissionItem[]> }>(
        await api.get('/permissions'),
      ),
  });

  const roles = rolesQuery.data ?? [];
  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null;

  useEffect(() => {
    if (selectedRole) {
      setSelectedRoleId(selectedRole.id);
      setCheckedPerms(new Set((selectedRole.permissions ?? []).map((p) => p.id)));
    }
  }, [selectedRole?.id]);

  const togglePerm = (permId: string) => {
    if (selectedRole?.isSuperAdmin) return;
    setCheckedPerms((prev) => {
      const next = new Set(prev);
      if (next.has(permId)) next.delete(permId);
      else next.add(permId);
      return next;
    });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/roles', {
        name: newRoleName,
        description: newRoleDesc || undefined,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setNewRoleName('');
      setNewRoleDesc('');
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast({ title: 'Custom role created', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Create failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const savePermsMutation = useMutation({
    mutationFn: () =>
      api.put(`/roles/${selectedRole?.id}/permissions`, {
        permissionIds: Array.from(checkedPerms),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast({ title: 'Permissions updated', description: `Saved permissions for ${selectedRole?.name}.`, variant: 'success' });
    },
    onError: (err) => toast({ title: 'Save failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/roles/${id}`),
    onSuccess: () => {
      setDeleteTarget(null);
      setSelectedRoleId(null);
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast({ title: 'Role deleted', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  if (rolesQuery.isLoading || permissionsQuery.isLoading) return <LoadingSkeleton rows={8} />;

  const grouped = permissionsQuery.data?.grouped ?? {};

  return (
    <div>
      <PageHeader
        title="Roles & Permissions"
        description="Configure dynamic RBAC roles and manage the module permission matrix."
        actions={
          hasPermission('roles:create') && (
            <button type="button" onClick={() => setCreateOpen(true)} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> Custom Role
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Role List */}
        <div className="erp-card p-4 lg:col-span-4 space-y-2 h-fit">
          <h2 className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-[#788096]">
            Organization Roles ({roles.length})
          </h2>
          {roles.map((role) => {
            const active = selectedRole?.id === role.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => {
                  setSelectedRoleId(role.id);
                  setCheckedPerms(new Set((role.permissions ?? []).map((p) => p.id)));
                }}
                className={`w-full text-left rounded-xl border p-3.5 transition ${
                  active
                    ? 'border-[#635BDB] bg-[#F1F0FE]/60'
                    : 'border-slate-100 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[#20243A] flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#635BDB]" />
                    {role.name}
                  </span>
                  {role.isSuperAdmin && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-[#F59E0B]">
                      <Lock className="h-3 w-3" /> Protected
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#788096] line-clamp-2">{role.description || 'Custom workspace role'}</p>
                <div className="mt-2 flex items-center gap-3 text-[11px] text-[#788096]">
                  <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" /> {role.memberCount ?? 0} members</span>
                  <span>• {role.permissionCount ?? 0} permissions</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Permission Matrix */}
        <div className="erp-card p-6 lg:col-span-8 space-y-5">
          {selectedRole ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[#20243A]">{selectedRole.name}</h2>
                  <p className="text-xs text-[#788096]">{selectedRole.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!selectedRole.isSystem && !selectedRole.isSuperAdmin && hasPermission('roles:delete') && (
                    <button type="button" onClick={() => setDeleteTarget(selectedRole)} className="erp-btn-secondary text-[#EF4444]">
                      <Trash2 className="h-4 w-4" /> Delete
                    </button>
                  )}
                  {!selectedRole.isSuperAdmin && hasPermission('permissions:assign') && (
                    <button
                      type="button"
                      disabled={savePermsMutation.isPending}
                      onClick={() => savePermsMutation.mutate()}
                      className="erp-btn-primary"
                    >
                      <Save className="h-4 w-4" />
                      {savePermsMutation.isPending ? 'Saving...' : 'Save Matrix'}
                    </button>
                  )}
                </div>
              </div>

              {selectedRole.isSuperAdmin && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900">
                  The Super Admin role always retains full organization permissions and is protected against modification or deletion.
                </div>
              )}

              <div className="space-y-4">
                {Object.entries(grouped).map(([moduleName, perms]) => (
                  <div key={moduleName} className="rounded-xl border border-slate-100 p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#20243A] mb-3">
                      {moduleName.replace(/_/g, ' ')}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {perms.map((perm) => {
                        const checked = selectedRole.isSuperAdmin || checkedPerms.has(perm.id);
                        return (
                          <label
                            key={perm.id}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition ${
                              checked
                                ? 'border-[#635BDB]/40 bg-[#F1F0FE]/60 text-[#635BDB]'
                                : 'border-slate-200 bg-white text-[#788096] hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={selectedRole.isSuperAdmin || !hasPermission('permissions:assign')}
                              checked={checked}
                              onChange={() => togglePerm(perm.id)}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-[#635BDB]"
                            />
                            <span className="capitalize">{perm.action}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-[#788096]">Select a role to view its permissions.</p>
          )}
        </div>
      </div>

      <FormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Custom Role"
        description="Define a new role, then configure its permissions in the matrix."
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Role Name</label>
            <input required className="erp-input" value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} placeholder="e.g. Operations Lead" />
          </div>
          <div>
            <label className="erp-label">Description</label>
            <textarea rows={3} className="erp-input" value={newRoleDesc} onChange={(e) => setNewRoleDesc(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={createMutation.isPending} className="erp-btn-primary">Create Role</button>
          </div>
        </form>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Custom Role"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Roles currently assigned to users cannot be deleted.`}
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
