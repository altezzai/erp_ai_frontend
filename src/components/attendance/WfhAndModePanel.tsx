import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Check, Globe, Home, Plus, RotateCcw, X } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { DepartmentSelector } from '@/components/common/DepartmentSelector';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { FormDialog } from '@/components/common/FormDialog';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { formatDate, getApiErrorMessage } from '@/lib/utils';

interface ModeBucket {
  days: number;
  hours: number;
}

interface ModeTotals {
  office: ModeBucket;
  wfh: ModeBucket;
  remote: ModeBucket;
  totalDays: number;
  totalHours: number;
}

interface EmployeeModeRow extends ModeTotals {
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    profilePhotoUrl?: string | null;
    workPolicy?: 'office_only' | 'hybrid' | 'remote';
    department?: { id: string; name: string } | null;
  };
}

interface WfhRequestItem {
  id: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string | null;
  createdAt: string;
  employee?: {
    id: string;
    employeeCode?: string;
    firstName: string;
    lastName: string;
    department?: { name: string } | null;
  } | null;
}

function getMonthBounds(): { start: string; end: string } {
  const now = new Date();
  const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const end = now.toISOString().slice(0, 10);
  return { start, end };
}

export const WfhAndModePanel: React.FC = () => {
  const { user, hasPermission, hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const hasEmployeeProfile = Boolean(user?.employee?.id);
  const canApproveWfh = Boolean(
    user?.isSuperAdmin ||
      hasRole('org_admin') ||
      hasRole('hr_admin') ||
      hasPermission('attendance.manage') ||
      hasPermission('leave.approve'),
  );
  const canViewOrgModeSummary = Boolean(user?.isSuperAdmin || hasPermission('attendance.manage'));

  const initialBounds = getMonthBounds();
  const [startDate, setStartDate] = useState(initialBounds.start);
  const [endDate, setEndDate] = useState(initialBounds.end);
  const [departmentId, setDepartmentId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [wfhStatusFilter, setWfhStatusFilter] = useState('');

  // Request WFH modal
  const [requestOpen, setRequestOpen] = useState(false);
  const [reqStartDate, setReqStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [reqEndDate, setReqEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reqReason, setReqReason] = useState('');

  const orgModeQuery = useQuery({
    queryKey: ['attendance', 'mode-summary', { startDate, endDate, departmentId, employeeId }],
    enabled: canViewOrgModeSummary,
    queryFn: async () =>
      unwrap<{ totals: ModeTotals; items: EmployeeModeRow[] }>(
        await api.get('/attendance/mode-summary', {
          params: {
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            departmentId: departmentId || undefined,
            employeeId: employeeId || undefined,
          },
        }),
      ),
  });

  const myModeQuery = useQuery({
    queryKey: ['attendance', 'mode-summary', 'my', { startDate, endDate }],
    enabled: !canViewOrgModeSummary && hasEmployeeProfile,
    queryFn: async () =>
      unwrap<{ totals: ModeTotals }>(
        await api.get('/attendance/mode-summary/my', {
          params: {
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          },
        }),
      ),
  });

  const wfhRequestsQuery = useQuery({
    queryKey: ['wfh-requests', { status: wfhStatusFilter }],
    queryFn: async () =>
      unwrap<WfhRequestItem[]>(
        await api.get('/wfh-requests', {
          params: { status: wfhStatusFilter || undefined },
        }),
      ),
  });

  const createWfhMutation = useMutation({
    mutationFn: () =>
      api.post('/wfh-requests', {
        startDate: reqStartDate,
        endDate: reqEndDate,
        reason: reqReason.trim(),
      }),
    onSuccess: () => {
      setRequestOpen(false);
      setReqReason('');
      void queryClient.invalidateQueries({ queryKey: ['wfh-requests'] });
      toast({
        title: 'WFH request submitted',
        description: 'Admins/HR have been notified by email for approval.',
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Request failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const reviewWfhMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      api.patch(`/wfh-requests/${id}/${decision}`, {}),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['wfh-requests'] });
      toast({
        title: vars.decision === 'approve' ? 'WFH request approved' : 'WFH request rejected',
        description: 'The employee has been notified by email.',
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Action failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const totals = canViewOrgModeSummary ? orgModeQuery.data?.totals : myModeQuery.data?.totals;

  const setPreset = (preset: 'week' | 'month') => {
    const now = new Date();
    const end = now.toISOString().slice(0, 10);
    if (preset === 'week') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      setStartDate(d.toISOString().slice(0, 10));
      setEndDate(end);
    } else {
      const b = getMonthBounds();
      setStartDate(b.start);
      setEndDate(b.end);
    }
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Category-Wise Attendance Summary (Office / WFH / Remote) */}
      <div className="space-y-4">
        <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#20243A]">
              Work Mode Breakdown (Office vs WFH vs Remote)
            </h2>
            <p className="text-xs text-[#788096]">
              Total days and hours logged per category for the selected date range.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Start date"
              className="erp-input w-auto py-1.5 text-xs"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <span className="text-xs text-[#788096]">to</span>
            <input
              type="date"
              aria-label="End date"
              className="erp-input w-auto py-1.5 text-xs"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
            <button type="button" onClick={() => setPreset('week')} className="erp-btn-secondary py-1.5 px-2.5 text-xs">
              Last 7d
            </button>
            <button type="button" onClick={() => setPreset('month')} className="erp-btn-secondary py-1.5 px-2.5 text-xs">
              This Month
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label={`Office (${totals?.office.days ?? 0}d)`}
            value={`${totals?.office.hours ?? 0}h`}
            icon={<Building2 className="h-5 w-5" />}
            accent="primary"
          />
          <StatCard
            label={`Work From Home (${totals?.wfh.days ?? 0}d)`}
            value={`${totals?.wfh.hours ?? 0}h`}
            icon={<Home className="h-5 w-5" />}
            accent="secondary"
          />
          <StatCard
            label={`Remote (${totals?.remote.days ?? 0}d)`}
            value={`${totals?.remote.hours ?? 0}h`}
            icon={<Globe className="h-5 w-5" />}
            accent="teal"
          />
        </div>

        {canViewOrgModeSummary && (
          <div className="erp-card overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3.5 bg-slate-50/50">
              <DepartmentSelector
                value={departmentId}
                onChange={setDepartmentId}
                placeholder="All Departments"
                className="w-auto min-w-[160px] py-1.5 text-xs bg-white"
              />
              <EmployeeSelector
                value={employeeId}
                onChange={setEmployeeId}
                placeholder="All Employees"
                className="w-auto min-w-[170px] py-1.5 text-xs bg-white"
              />
              {(departmentId || employeeId) && (
                <button
                  type="button"
                  onClick={() => {
                    setDepartmentId('');
                    setEmployeeId('');
                  }}
                  className="erp-btn-secondary py-1.5 px-2.5 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Clear
                </button>
              )}
            </div>

            {orgModeQuery.isLoading ? (
              <div className="p-5"><LoadingSkeleton rows={4} /></div>
            ) : (orgModeQuery.data?.items ?? []).length === 0 ? (
              <p className="p-6 text-center text-xs text-[#788096]">No attendance data in this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#788096] border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3">Employee</th>
                      <th className="px-5 py-3">Office</th>
                      <th className="px-5 py-3">WFH</th>
                      <th className="px-5 py-3">Remote</th>
                      <th className="px-5 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(orgModeQuery.data?.items ?? []).map((row) => (
                      <tr key={row.employee.id} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              firstName={row.employee.firstName}
                              lastName={row.employee.lastName}
                              src={row.employee.profilePhotoUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#20243A] truncate">
                                {row.employee.firstName} {row.employee.lastName}
                              </p>
                              <p className="text-xs text-[#788096] truncate">
                                {row.employee.employeeCode}
                                {row.employee.department?.name ? ` • ${row.employee.department.name}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-xs">
                          <span className="font-semibold text-[#20243A]">{row.office.days}d</span>
                          <span className="text-[#788096] ml-1">({row.office.hours}h)</span>
                        </td>
                        <td className="px-5 py-3 text-xs">
                          <span className="font-semibold text-[#3985E8]">{row.wfh.days}d</span>
                          <span className="text-[#788096] ml-1">({row.wfh.hours}h)</span>
                        </td>
                        <td className="px-5 py-3 text-xs">
                          <span className="font-semibold text-[#14B8A6]">{row.remote.days}d</span>
                          <span className="text-[#788096] ml-1">({row.remote.hours}h)</span>
                        </td>
                        <td className="px-5 py-3 text-right text-xs font-bold text-[#20243A]">
                          {row.totalDays}d • {row.totalHours}h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 2: WFH Requests & Approvals */}
      <div className="erp-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-slate-50/50">
          <div>
            <h3 className="text-sm font-semibold text-[#20243A]">
              {canApproveWfh ? 'Organization WFH Requests' : 'My WFH Requests'}
            </h3>
            <p className="text-xs text-[#788096]">
              Office-only employees must have an approved WFH request before checking in from home.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <FilterDropdown
              label="Status"
              value={wfhStatusFilter}
              onChange={setWfhStatusFilter}
              options={[
                { label: 'Pending', value: 'pending' },
                { label: 'Approved', value: 'approved' },
                { label: 'Rejected', value: 'rejected' },
              ]}
            />
            {hasEmployeeProfile && (
              <button type="button" onClick={() => setRequestOpen(true)} className="erp-btn-primary py-1.5 px-3 text-xs">
                <Plus className="h-3.5 w-3.5" /> Request WFH
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {(wfhRequestsQuery.data ?? []).map((req) => (
            <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
              <div className="min-w-0">
                <p className="font-semibold text-[#20243A]">
                  {req.employee ? `${req.employee.firstName} ${req.employee.lastName} • ` : ''}
                  Work From Home ({req.totalDays}d)
                </p>
                <p className="text-xs text-[#788096] mt-0.5">
                  {formatDate(req.startDate)} → {formatDate(req.endDate)} • {req.reason}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StatusBadge status={req.status} />
                {req.status === 'pending' && canApproveWfh && (
                  <>
                    <button
                      type="button"
                      disabled={reviewWfhMutation.isPending}
                      onClick={() => reviewWfhMutation.mutate({ id: req.id, decision: 'approve' })}
                      className="erp-btn-secondary py-1 text-xs text-[#16A34A] hover:bg-emerald-50"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      disabled={reviewWfhMutation.isPending}
                      onClick={() => reviewWfhMutation.mutate({ id: req.id, decision: 'reject' })}
                      className="erp-btn-secondary py-1 text-xs text-[#EF4444] hover:bg-red-50"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
          {!wfhRequestsQuery.isLoading && (wfhRequestsQuery.data ?? []).length === 0 && (
            <p className="p-8 text-center text-sm text-[#788096]">No WFH requests found.</p>
          )}
        </div>
      </div>

      {/* Request WFH Modal */}
      <FormDialog
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title="Request Work From Home"
        description="Your request will be emailed to Admin/HR for approval."
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createWfhMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="erp-label">Start Date *</label>
              <input
                required
                type="date"
                className="erp-input"
                value={reqStartDate}
                onChange={(e) => {
                  setReqStartDate(e.target.value);
                  if (reqEndDate < e.target.value) setReqEndDate(e.target.value);
                }}
              />
            </div>
            <div>
              <label className="erp-label">End Date *</label>
              <input
                required
                type="date"
                min={reqStartDate}
                className="erp-input"
                value={reqEndDate}
                onChange={(e) => setReqEndDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="erp-label">Reason *</label>
            <textarea
              required
              rows={3}
              className="erp-input"
              placeholder="Please provide a clear reason for working from home..."
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRequestOpen(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={createWfhMutation.isPending || !reqReason.trim()}
              className="erp-btn-primary"
            >
              {createWfhMutation.isPending ? 'Submitting...' : 'Submit WFH Request'}
            </button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
};
