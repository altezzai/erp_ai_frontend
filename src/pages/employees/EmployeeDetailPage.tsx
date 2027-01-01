import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileText, Mail, Pencil, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { ProfileCard } from '@/components/common/ProfileCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import { FileUploader } from '@/components/common/FileUploader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { FormDialog } from '@/components/common/FormDialog';
import { EditEmployeeDialog } from '@/components/employees/EditEmployeeDialog';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import type { ActivityLogItem, Employee, PaginatedResponse, RoleSummary } from '@/types/erp';

export const EmployeeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const canEdit = hasPermission('employees:edit');
  const canAssignRoles = Boolean(user?.isSuperAdmin || hasPermission('roles:assign') || hasPermission('users:edit'));
  const [docTitle, setDocTitle] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [rolesModalOpen, setRolesModalOpen] = useState(false);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  const { data: emp, isLoading } = useQuery({
    queryKey: ['employees', id],
    queryFn: async () => unwrap<Employee>(await api.get(`/employees/${id}`)),
  });

  const activityQuery = useQuery({
    queryKey: ['employees', id, 'activity'],
    queryFn: async () => unwrap<PaginatedResponse<ActivityLogItem>>(await api.get(`/employees/${id}/activity`)),
  });

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    enabled: rolesModalOpen && canAssignRoles,
    queryFn: async () => unwrap<RoleSummary[]>(await api.get('/roles')),
  });

  const updateRolesMutation = useMutation({
    mutationFn: () =>
      api.put(`/users/${emp?.user?.id}/roles`, {
        roleIds: selectedRoleIds,
      }),
    onSuccess: () => {
      setRolesModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['employees', id] });
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast({ title: 'User roles updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Role update failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const openRolesModal = () => {
    setSelectedRoleIds((emp?.user?.roles ?? []).map((r) => r.id));
    setRolesModalOpen(true);
  };

  const toggleRoleId = (roleId: string) => {
    setSelectedRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((x) => x !== roleId) : [...prev, roleId],
    );
  };

  const statusMutation = useMutation({
    mutationFn: (employmentStatus: string) => api.patch(`/employees/${id}/status`, { employmentStatus }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees', id] });
      toast({ title: 'Employee status updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Status update failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const photoMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.post(`/employees/${id}/photo`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees', id] });
      toast({ title: 'Profile photo updated', variant: 'success' });
    },
  });

  const docUploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      if (docTitle.trim()) fd.append('title', docTitle.trim());
      return api.post(`/employees/${id}/documents`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => {
      setDocTitle('');
      void queryClient.invalidateQueries({ queryKey: ['employees', id] });
      toast({ title: 'Document uploaded', variant: 'success' });
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId: string) => api.delete(`/employees/${id}/documents/${docId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees', id] });
      toast({ title: 'Document deleted', variant: 'success' });
    },
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      api.post('/auth/invitations', {
        email: emp?.email,
        employeeId: emp?.id,
      }),
    onSuccess: () => {
      toast({ title: 'Invitation sent', description: `Activation link generated for ${emp?.email}.`, variant: 'success' });
    },
    onError: (err) => toast({ title: 'Invitation failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  if (isLoading || !emp) return <LoadingSkeleton rows={8} />;

  return (
    <div className="space-y-6">
      <Link to="/employees" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#788096] hover:text-[#635BDB]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Employees
      </Link>

      <ProfileCard
        firstName={emp.firstName}
        lastName={emp.lastName}
        subtitle={`${emp.designation?.name || 'Team Member'} • ${emp.department?.name || 'No Department'} • ${emp.employeeCode}`}
        email={emp.email}
        avatarUrl={emp.profilePhotoUrl}
        status={emp.employmentStatus}
        badges={emp.skills ?? []}
        actions={
          canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setEditOpen(true)} className="erp-btn-primary text-xs py-1.5 px-3">
                <Pencil className="h-3.5 w-3.5" /> Edit Employee
              </button>
              {!emp.user && hasPermission('users:create') && (
                <button type="button" onClick={() => inviteMutation.mutate()} className="erp-btn-secondary text-xs py-1.5 px-3">
                  <Mail className="h-3.5 w-3.5" /> Invite Account
                </button>
              )}
              <select
                aria-label="Employment Status"
                className="erp-input w-auto text-xs py-1.5"
                value={emp.employmentStatus}
                onChange={(e) => statusMutation.mutate(e.target.value)}
              >
                <option value="active">Active</option>
                <option value="probation">Probation</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
                <option value="terminated">Terminated</option>
              </select>
            </div>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-6 lg:col-span-2">
          {/* Personal & Professional Info */}
          <div className="erp-card p-6 grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#788096] mb-3">Personal Information</h3>
              <dl className="space-y-2">
                <div><dt className="text-xs text-[#788096]">Phone</dt><dd className="font-medium text-[#20243A]">{emp.phone || '—'}</dd></div>
                <div><dt className="text-xs text-[#788096]">Gender</dt><dd className="font-medium text-[#20243A]">{emp.gender || '—'}</dd></div>
                <div><dt className="text-xs text-[#788096]">Date of Birth</dt><dd className="font-medium text-[#20243A]">{formatDate(emp.dateOfBirth)}</dd></div>
                <div><dt className="text-xs text-[#788096]">Work Location</dt><dd className="font-medium text-[#20243A]">{emp.workLocation || '—'}</dd></div>
              </dl>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#788096] mb-3">Professional Information</h3>
              <dl className="space-y-2">
                <div><dt className="text-xs text-[#788096]">Employment Type</dt><dd className="font-medium text-[#20243A] capitalize">{emp.employmentType.replace('_', ' ')}</dd></div>
                <div>
                  <dt className="text-xs text-[#788096]">Work Policy</dt>
                  <dd className="font-medium text-[#20243A]">
                    {emp.workPolicy === 'hybrid'
                      ? 'Hybrid (Office / WFH)'
                      : emp.workPolicy === 'remote'
                        ? 'Remote'
                        : 'Office Only'}
                  </dd>
                </div>
                <div><dt className="text-xs text-[#788096]">Joining Date</dt><dd className="font-medium text-[#20243A]">{formatDate(emp.joiningDate)}</dd></div>
                <div><dt className="text-xs text-[#788096]">Experience</dt><dd className="font-medium text-[#20243A]">{emp.experienceYears} year(s)</dd></div>
                <div>
                  <dt className="text-xs text-[#788096]">Reporting Manager</dt>
                  <dd className="font-medium text-[#20243A]">
                    {emp.reportingManager ? `${emp.reportingManager.firstName} ${emp.reportingManager.lastName}` : '—'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Documents */}
          <div className="erp-card p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#20243A]">Employee Documents</h3>
            {canEdit && (
              <div className="space-y-2.5">
                <input
                  className="erp-input"
                  placeholder="Optional document title (e.g. Offer Letter)"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                />
                <FileUploader
                  label="Upload employee document"
                  helperText="PDF, Word, or image up to 5MB"
                  isLoading={docUploadMutation.isPending}
                  onFileSelect={(file) => docUploadMutation.mutate(file)}
                />
              </div>
            )}
            <div className="divide-y divide-slate-100">
              {(emp.documents ?? []).map((doc) => (
                <div key={doc.id} className="flex items-center justify-between py-2.5 text-sm">
                  <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 text-[#20243A] hover:text-[#635BDB]">
                    <FileText className="h-4 w-4 text-[#635BDB]" />
                    <span>{doc.title}</span>
                  </a>
                  {canEdit && (
                    <button type="button" onClick={() => deleteDocMutation.mutate(doc.id)} className="text-slate-400 hover:text-[#EF4444]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              {(emp.documents ?? []).length === 0 && (
                <p className="text-xs text-[#788096]">No documents uploaded yet.</p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Account Info */}
          <div className="erp-card p-6 space-y-3">
            <h3 className="text-sm font-semibold text-[#20243A]">Account Information</h3>
            {emp.user ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#788096]">Status</span>
                  <StatusBadge status={emp.user.status} />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#788096]">System Roles</span>
                    {canAssignRoles && (
                      <button
                        type="button"
                        onClick={openRolesModal}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#635BDB] hover:underline"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Edit Roles
                      </button>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(emp.user.roles ?? []).map((r) => (
                      <span key={r.id} className="rounded-md bg-[#F1F0FE] px-2 py-0.5 text-xs font-medium text-[#635BDB]">
                        {r.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#788096]">
                This employee does not have a workspace login account yet. Use &ldquo;Invite Account&rdquo; to send an activation link.
              </p>
            )}

            {canEdit && (
              <div className="pt-3 border-t border-slate-100">
                <FileUploader
                  accept="image/*"
                  label="Update profile photo"
                  helperText="Square JPG or PNG"
                  isLoading={photoMutation.isPending}
                  onFileSelect={(file) => photoMutation.mutate(file)}
                />
              </div>
            )}
          </div>

          <div className="erp-card p-6">
            <h3 className="text-sm font-semibold text-[#20243A] mb-4">Activity History</h3>
            <ActivityTimeline items={activityQuery.data?.items ?? []} />
          </div>
        </div>
      </div>

      <EditEmployeeDialog employee={editOpen ? emp : null} onClose={() => setEditOpen(false)} />

      <FormDialog
        open={rolesModalOpen}
        onClose={() => setRolesModalOpen(false)}
        title={`Manage Roles — ${emp.firstName} ${emp.lastName}`}
        description="Assign one or more system roles (e.g. Employee + Org Admin)."
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateRolesMutation.mutate();
          }}
          className="space-y-4"
        >
          {rolesQuery.isLoading ? (
            <LoadingSkeleton rows={4} />
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(rolesQuery.data ?? []).map((role) => {
                const checked = selectedRoleIds.includes(role.id);
                return (
                  <label
                    key={role.id}
                    className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition ${
                      checked
                        ? 'border-[#635BDB] bg-[#F1F0FE]/60'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRoleId(role.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#635BDB]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#20243A]">{role.name}</p>
                      {role.description && (
                        <p className="text-xs text-[#788096] mt-0.5">{role.description}</p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setRolesModalOpen(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={selectedRoleIds.length === 0 || updateRolesMutation.isPending}
              className="erp-btn-primary"
            >
              <Save className="h-4 w-4" />
              {updateRolesMutation.isPending ? 'Saving...' : 'Save Roles'}
            </button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
};
