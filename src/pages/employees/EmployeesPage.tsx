import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, CheckCircle2, Copy, Download, Eye, Mail, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { StatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { FormDialog } from '@/components/common/FormDialog';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { DepartmentSelector } from '@/components/common/DepartmentSelector';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { RoleSelector } from '@/components/common/RoleSelector';
import { FileUploader } from '@/components/common/FileUploader';
import { EditEmployeeDialog } from '@/components/employees/EditEmployeeDialog';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import type { Designation, Employee, PaginatedResponse, WorkPolicy } from '@/types/erp';

export const EmployeesPage: React.FC = () => {
  const [params] = useSearchParams();
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [page, setPage] = useState(1);

  const [addOpen, setAddOpen] = useState(params.get('action') === 'add');
  const [importOpen, setImportOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Employee | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [inviteResultModal, setInviteResultModal] = useState<{
    email: string;
    activationUrl: string;
    emailSent: boolean;
    emailError?: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Onboarding form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [formDeptId, setFormDeptId] = useState('');
  const [designationId, setDesignationId] = useState('');
  const [reportingManagerId, setReportingManagerId] = useState('');
  const [employmentType, setEmploymentType] = useState<'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant'>('full_time');
  const [workPolicy, setWorkPolicy] = useState<WorkPolicy>('office_only');
  const [joiningDate, setJoiningDate] = useState('');
  const [workLocation, setWorkLocation] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [sendInvitation, setSendInvitation] = useState(false);
  const [inviteRoleId, setInviteRoleId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['employees', { page, search, departmentId, employmentStatus, sortBy, sortOrder }],
    queryFn: async () =>
      unwrap<PaginatedResponse<Employee>>(
        await api.get('/employees', {
          params: {
            page,
            search: search || undefined,
            departmentId: departmentId || undefined,
            employmentStatus: employmentStatus || undefined,
            sortBy,
            sortOrder,
          },
        }),
      ),
  });

  const designationsQuery = useQuery({
    queryKey: ['designations'],
    queryFn: async () => unwrap<Designation[]>(await api.get('/designations')),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/employees', {
        firstName,
        lastName,
        email,
        phone: phone || undefined,
        departmentId: formDeptId || null,
        designationId: designationId || null,
        reportingManagerId: reportingManagerId || null,
        employmentType,
        workPolicy,
        joiningDate: joiningDate || undefined,
        workLocation: workLocation || undefined,
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        sendInvitation,
        inviteRoleId: sendInvitation && inviteRoleId ? inviteRoleId : undefined,
      });
      return unwrap<{
        employee: Employee;
        emailSent?: boolean;
        activationUrl?: string;
        invitation?: {
          activationUrl?: string;
          emailSent?: boolean;
          emailError?: string;
        } | null;
      }>(res);
    },
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['employees-selector'] });
      const invitedEmail = res.employee.email;
      const activationUrl = res.invitation?.activationUrl ?? res.activationUrl;
      const emailSent = res.invitation?.emailSent ?? res.emailSent;
      const emailError = res.invitation?.emailError;

      setAddOpen(false);
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('');
      setSkillsText('');
      setSendInvitation(false);

      if (activationUrl) {
        const wasSent = Boolean(emailSent);
        if (wasSent) {
          toast({
            title: 'Employee onboarded & invitation sent',
            description: `Invitation email sent to ${invitedEmail}.`,
            variant: 'success',
          });
        } else {
          toast({
            title: 'Employee created, email not sent',
            description: 'Copy and share the activation link manually with the employee.',
            variant: 'warning',
          });
        }
        setCopiedLink(false);
        setInviteResultModal({
          email: invitedEmail,
          activationUrl,
          emailSent: wasSent,
          emailError,
        });
      } else {
        toast({
          title: 'Employee onboarded',
          description: `${res.employee.firstName} ${res.employee.lastName} added to directory.`,
          variant: 'success',
        });
      }
    },
    onError: (err) => toast({ title: 'Failed to add employee', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/employees/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      setDeleteTarget(null);
      toast({ title: 'Employee removed', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return unwrap<{ importedCount: number; failedCount: number }>(
        await api.post('/employees/import/csv', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        }),
      );
    },
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      setImportOpen(false);
      toast({
        title: 'CSV import completed',
        description: `Imported ${res.importedCount} employee(s). Failed: ${res.failedCount}.`,
        variant: res.failedCount > 0 ? 'warning' : 'success',
      });
    },
    onError: (err) => toast({ title: 'Import failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const handleExport = async () => {
    try {
      const res = await api.get('/employees/export/csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'employees.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: 'Export failed', description: getApiErrorMessage(err), variant: 'error' });
    }
  };

  const handleSort = (key: string) => {
    if (sortBy === key) {
      setSortOrder((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'));
    } else {
      setSortBy(key);
      setSortOrder('ASC');
    }
  };

  const columns: ColumnDef<Employee>[] = [
    {
      key: 'firstName',
      header: 'Employee',
      sortable: true,
      render: (e) => (
        <Link to={`/employees/${e.id}`} className="flex items-center gap-3 group">
          <UserAvatar firstName={e.firstName} lastName={e.lastName} src={e.profilePhotoUrl} size="sm" />
          <div>
            <p className="font-semibold text-[#20243A] group-hover:text-[#635BDB]">
              {e.firstName} {e.lastName}
            </p>
            <p className="text-xs text-[#788096]">{e.employeeCode} • {e.email}</p>
          </div>
        </Link>
      ),
    },
    {
      key: 'department',
      header: 'Department & Role',
      render: (e) => (
        <div>
          <p className="text-sm text-[#20243A]">{e.department?.name || 'Unassigned'}</p>
          <p className="text-xs text-[#788096]">{e.designation?.name || '—'}</p>
        </div>
      ),
    },
    {
      key: 'account',
      header: 'Account',
      render: (e) =>
        e.user ? (
          <StatusBadge status={e.user.status} />
        ) : (
          <span className="text-xs text-[#788096]">No login</span>
        ),
    },
    {
      key: 'employmentStatus',
      header: 'Status',
      sortable: true,
      render: (e) => <StatusBadge status={e.employmentStatus} />,
    },
    {
      key: 'joiningDate',
      header: 'Joined',
      sortable: true,
      render: (e) => <span className="text-xs text-[#788096]">{formatDate(e.joiningDate)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (e) => (
        <div className="inline-flex items-center gap-1">
          <Link to={`/employees/${e.id}`} className="rounded-lg p-1.5 text-[#788096] hover:bg-slate-100 hover:text-[#635BDB]" title="View profile">
            <Eye className="h-4 w-4" />
          </Link>
          {hasPermission('employees:edit') && (
            <button
              type="button"
              onClick={() => setEditTarget(e)}
              className="rounded-lg p-1.5 text-[#788096] hover:bg-[#F1F0FE] hover:text-[#635BDB]"
              title="Edit employee"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {hasPermission('employees:delete') && (
            <button type="button" onClick={() => setDeleteTarget(e)} className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444]" title="Delete">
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
        title="Employee Directory"
        description="Manage employee profiles, reporting lines, onboarding, and bulk CSV operations."
        actions={
          <>
            {hasPermission('employees:export') && (
              <button type="button" onClick={handleExport} className="erp-btn-secondary">
                <Download className="h-4 w-4" /> Export CSV
              </button>
            )}
            {hasPermission('employees:create') && (
              <>
                <button type="button" onClick={() => setImportOpen(true)} className="erp-btn-secondary">
                  <Upload className="h-4 w-4" /> Bulk Import
                </button>
                <button type="button" onClick={() => setAddOpen(true)} className="erp-btn-primary">
                  <Plus className="h-4 w-4" /> Add Employee
                </button>
              </>
            )}
          </>
        }
      />

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        rowKey={(e) => e.id}
        isLoading={isLoading}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSort}
        pagination={data?.meta}
        onPageChange={setPage}
        emptyTitle="No employees found"
        emptyDescription="Add your first employee or import a CSV directory to get started."
        toolbar={
          <div className="flex flex-wrap items-center gap-3 w-full">
            <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, email, code..." className="w-full sm:w-64" />
            <DepartmentSelector value={departmentId} onChange={(v) => { setDepartmentId(v); setPage(1); }} placeholder="All Departments" className="w-auto min-w-[170px]" />
            <FilterDropdown
              label="Status"
              value={employmentStatus}
              onChange={(v) => { setEmploymentStatus(v); setPage(1); }}
              options={[
                { label: 'Active', value: 'active' },
                { label: 'Probation', value: 'probation' },
                { label: 'On Leave', value: 'on_leave' },
                { label: 'Inactive', value: 'inactive' },
              ]}
            />
          </div>
        }
      />

      {/* Add Employee Onboarding Dialog */}
      <FormDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Onboard New Employee"
        description="Create an employee profile. Account invitations are opt-in and never created automatically."
        maxWidth="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">First Name</label>
              <input required className="erp-input" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Last Name</label>
              <input required className="erp-input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Work Email</label>
              <input required type="email" className="erp-input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Phone</label>
              <input className="erp-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Department</label>
              <DepartmentSelector value={formDeptId} onChange={setFormDeptId} />
            </div>
            <div>
              <label className="erp-label">Designation</label>
              <select className="erp-input" value={designationId} onChange={(e) => setDesignationId(e.target.value)}>
                <option value="">Select designation</option>
                {(designationsQuery.data ?? []).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="erp-label">Reporting Manager</label>
              <EmployeeSelector value={reportingManagerId} onChange={setReportingManagerId} />
            </div>
            <div>
              <label className="erp-label">Employment Type</label>
              <select className="erp-input" value={employmentType} onChange={(e) => setEmploymentType(e.target.value as typeof employmentType)}>
                <option value="full_time">Full Time</option>
                <option value="part_time">Part Time</option>
                <option value="contract">Contract</option>
                <option value="intern">Intern</option>
                <option value="consultant">Consultant</option>
              </select>
            </div>
            <div>
              <label className="erp-label">Work Policy</label>
              <select className="erp-input" value={workPolicy} onChange={(e) => setWorkPolicy(e.target.value as WorkPolicy)}>
                <option value="office_only">Office Only (WFH needs approval)</option>
                <option value="hybrid">Hybrid (Office or WFH)</option>
                <option value="remote">Remote (No office geofence)</option>
              </select>
            </div>
            <div>
              <label className="erp-label">Joining Date</label>
              <input type="date" className="erp-input" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Work Location</label>
              <input className="erp-input" value={workLocation} onChange={(e) => setWorkLocation(e.target.value)} placeholder="e.g. San Francisco HQ / Remote" />
            </div>
          </div>

          <div>
            <label className="erp-label">Skills (comma separated)</label>
            <input className="erp-input" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="TypeScript, React, Product Design" />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <label className="flex items-center gap-2.5 text-sm font-medium text-[#20243A] cursor-pointer">
              <input
                type="checkbox"
                checked={sendInvitation}
                onChange={(e) => setSendInvitation(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#635BDB]"
              />
              <Mail className="h-4 w-4 text-[#635BDB]" />
              Send account activation invitation email
            </label>
            {sendInvitation && (
              <div>
                <label className="erp-label">Assign System Role</label>
                <RoleSelector value={inviteRoleId} onChange={setInviteRoleId} placeholder="Default (Employee)" />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={createMutation.isPending} className="erp-btn-primary">
              {createMutation.isPending ? 'Creating...' : 'Create Employee'}
            </button>
          </div>
        </form>
      </FormDialog>

      {/* Bulk CSV Import Dialog */}
      <FormDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Import Employees (CSV)"
        description="CSV headers supported: firstName, lastName, email, phone, workLocation, joiningDate"
        maxWidth="sm"
      >
        <FileUploader
          accept=".csv,text/csv"
          label="Choose CSV file to import"
          helperText="UTF-8 comma-separated values"
          isLoading={importMutation.isPending}
          onFileSelect={(file) => importMutation.mutate(file)}
        />
      </FormDialog>

      {/* Generated Activation Link Modal */}
      <FormDialog
        open={Boolean(inviteResultModal)}
        onClose={() => setInviteResultModal(null)}
        title={inviteResultModal?.emailSent ? 'Invitation Email Sent' : 'Invitation Created — Email Not Sent'}
        description={
          inviteResultModal?.emailSent
            ? `An activation email was sent to ${inviteResultModal.email}. You can also copy the link below as a backup.`
            : `The employee was created, but the invitation email to ${inviteResultModal?.email} could not be sent. Share this activation link manually.`
        }
        maxWidth="sm"
      >
        {inviteResultModal && (
          <div className="space-y-3">
            {inviteResultModal.emailSent ? (
              <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span>Invitation email delivered to <strong>{inviteResultModal.email}</strong>.</span>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Email delivery failed</p>
                  {inviteResultModal.emailError && (
                    <p className="mt-0.5 text-amber-800">{inviteResultModal.emailError}</p>
                  )}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs break-all font-mono text-[#20243A]">
              {inviteResultModal.activationUrl}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(inviteResultModal.activationUrl);
                  setCopiedLink(true);
                  toast({ title: 'Activation link copied', variant: 'success' });
                }}
                className="erp-btn-secondary"
              >
                {copiedLink ? <Check className="h-4 w-4 text-[#16A34A]" /> : <Copy className="h-4 w-4" />}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
              <button type="button" onClick={() => setInviteResultModal(null)} className="erp-btn-primary">
                Done
              </button>
            </div>
          </div>
        )}
      </FormDialog>

      <EditEmployeeDialog employee={editTarget} onClose={() => setEditTarget(null)} />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Remove Employee"
        description={`Are you sure you want to remove ${deleteTarget?.firstName} ${deleteTarget?.lastName} from the active directory?`}
        confirmLabel="Remove"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
