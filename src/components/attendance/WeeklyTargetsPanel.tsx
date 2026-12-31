import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Save,
  SlidersHorizontal,
  Target,
  Trash2,
  Users,
} from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { StatCard } from '@/components/common/StatCard';
import { UserAvatar } from '@/components/common/UserAvatar';
import { DepartmentSelector } from '@/components/common/DepartmentSelector';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { FormDialog } from '@/components/common/FormDialog';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { getMondayIso, shiftWeekIso } from '@/components/attendance/MyWeeklyTargetCard';
import { formatDate, getApiErrorMessage } from '@/lib/utils';

interface WeeklyTargetRow {
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    email?: string;
    profilePhotoUrl?: string | null;
    department?: { id: string; name: string } | null;
    designation?: { id: string; name: string } | null;
  };
  targetHours: number;
  workedMinutes: number;
  workedHours: number;
  remainingHours: number;
  extraHours: number;
  progressPercent: number;
  status: 'achieved' | 'pending';
  targetSource: 'employee_override' | 'week_override' | 'default';
  overrideReason?: string | null;
  overrideId?: string | null;
}

interface WeeklyTargetsResponse {
  weekStart: string;
  weekEnd: string;
  defaultWeeklyTargetHours: number;
  orgWeekOverride?: {
    id: string;
    targetHours: number;
    reason?: string | null;
  } | null;
  summary: {
    totalEmployees: number;
    achievedCount: number;
    pendingCount: number;
  };
  items: WeeklyTargetRow[];
}

export const WeeklyTargetsPanel: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canManage = hasPermission('attendance.manage');
  const currentMonday = getMondayIso();

  const [weekStart, setWeekStart] = useState(currentMonday);
  const [departmentId, setDepartmentId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Edit Default Target modal
  const [defaultModalOpen, setDefaultModalOpen] = useState(false);
  const [defaultHoursInput, setDefaultHoursInput] = useState('40');

  // Set Week Override modal
  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [overrideScope, setOverrideScope] = useState<'org' | 'employee'>('org');
  const [overrideEmployeeId, setOverrideEmployeeId] = useState('');
  const [overrideTargetHours, setOverrideTargetHours] = useState('32');
  const [overrideReason, setOverrideReason] = useState('');

  const targetsQuery = useQuery({
    queryKey: ['attendance', 'weekly-targets', { weekStart, departmentId, employeeId, statusFilter }],
    queryFn: async () =>
      unwrap<WeeklyTargetsResponse>(
        await api.get('/attendance/weekly-targets', {
          params: {
            weekStart,
            departmentId: departmentId || undefined,
            employeeId: employeeId || undefined,
            status: statusFilter || undefined,
          },
        }),
      ),
  });

  const updateDefaultMutation = useMutation({
    mutationFn: () =>
      api.put('/attendance/weekly-targets/default', {
        defaultWeeklyTargetHours: Number(defaultHoursInput),
      }),
    onSuccess: () => {
      setDefaultModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'weekly-targets'] });
      void queryClient.invalidateQueries({ queryKey: ['organization', 'current'] });
      toast({
        title: 'Default weekly target updated',
        description: `Default set to ${defaultHoursInput}h/week.`,
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const saveOverrideMutation = useMutation({
    mutationFn: () =>
      api.post('/attendance/weekly-targets/overrides', {
        weekStartDate: weekStart,
        employeeId: overrideScope === 'employee' ? overrideEmployeeId : null,
        targetHours: Number(overrideTargetHours),
        reason: overrideReason.trim() || undefined,
      }),
    onSuccess: () => {
      setOverrideModalOpen(false);
      setOverrideReason('');
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'weekly-targets'] });
      toast({ title: 'Weekly target override saved', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Override failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteOverrideMutation = useMutation({
    mutationFn: (overrideId: string) => api.delete(`/attendance/weekly-targets/overrides/${overrideId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'weekly-targets'] });
      toast({ title: 'Override removed', description: 'Reverted to default weekly target.', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Remove failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const data = targetsQuery.data;

  const openDefaultModal = () => {
    setDefaultHoursInput(String(data?.defaultWeeklyTargetHours ?? 40));
    setDefaultModalOpen(true);
  };

  const openOrgOverrideModal = () => {
    setOverrideScope('org');
    setOverrideEmployeeId('');
    setOverrideTargetHours(String(data?.orgWeekOverride?.targetHours ?? data?.defaultWeeklyTargetHours ?? 32));
    setOverrideReason(data?.orgWeekOverride?.reason ?? '');
    setOverrideModalOpen(true);
  };

  const openEmployeeOverrideModal = (row: WeeklyTargetRow) => {
    setOverrideScope('employee');
    setOverrideEmployeeId(row.employee.id);
    setOverrideTargetHours(String(row.targetHours));
    setOverrideReason(row.targetSource === 'employee_override' ? row.overrideReason ?? '' : '');
    setOverrideModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Week Picker & Management Header */}
      <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftWeekIso(w, -1))}
            className="erp-btn-secondary p-2"
            title="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="px-2">
            <p className="text-sm font-bold text-[#20243A]">
              {data ? `${formatDate(data.weekStart)} – ${formatDate(data.weekEnd)}` : formatDate(weekStart)}
            </p>
            <p className="text-[11px] text-[#788096]">Monday to Sunday</p>
          </div>
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftWeekIso(w, 1))}
            className="erp-btn-secondary p-2"
            title="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {weekStart !== currentMonday && (
            <button
              type="button"
              onClick={() => setWeekStart(currentMonday)}
              className="erp-btn-secondary py-1.5 px-3 text-xs"
            >
              This Week
            </button>
          )}
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={openDefaultModal} className="erp-btn-secondary text-xs">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#635BDB]" />
              Default: {data?.defaultWeeklyTargetHours ?? 40}h/wk
            </button>
            <button type="button" onClick={openOrgOverrideModal} className="erp-btn-primary text-xs">
              <Plus className="h-3.5 w-3.5" /> Set Week Override
            </button>
          </div>
        )}
      </div>

      {/* Org-wide Week Override Banner */}
      {data?.orgWeekOverride && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#635BDB]/25 bg-[#F1F0FE]/70 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-[#20243A]">
            <Target className="h-4 w-4 text-[#635BDB] shrink-0" />
            <span>
              <strong>Company-wide target for this week: {data.orgWeekOverride.targetHours}h</strong>
              {data.orgWeekOverride.reason ? ` — ${data.orgWeekOverride.reason}` : ''}
            </span>
          </div>
          {canManage && (
            <button
              type="button"
              disabled={deleteOverrideMutation.isPending}
              onClick={() => deleteOverrideMutation.mutate(data.orgWeekOverride!.id)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium text-[#EF4444] hover:bg-red-50 transition"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove Override
            </button>
          )}
        </div>
      )}

      {/* Summary Cards */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Tracked Employees"
            value={data.summary.totalEmployees}
            icon={<Users className="h-5 w-5" />}
            accent="primary"
          />
          <StatCard
            label="Target Achieved"
            value={data.summary.achievedCount}
            icon={<CheckCircle2 className="h-5 w-5" />}
            accent="success"
          />
          <StatCard
            label="Target Pending"
            value={data.summary.pendingCount}
            icon={<Clock className="h-5 w-5" />}
            accent="warning"
          />
        </div>
      )}

      {/* Filters & Table */}
      <div className="erp-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 px-5 py-3.5 bg-slate-50/50">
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
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { label: 'Achieved', value: 'achieved' },
              { label: 'Pending', value: 'pending' },
            ]}
          />
        </div>

        {targetsQuery.isLoading ? (
          <div className="p-5"><LoadingSkeleton rows={5} /></div>
        ) : (data?.items ?? []).length === 0 ? (
          <p className="p-8 text-center text-sm text-[#788096]">No employees match the selected filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#788096] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">Target</th>
                  <th className="px-5 py-3 w-56">Worked Progress</th>
                  <th className="px-5 py-3">Balance</th>
                  <th className="px-5 py-3">Status</th>
                  {canManage && <th className="px-5 py-3 text-right">Override</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.items ?? []).map((row) => {
                  const achieved = row.status === 'achieved';
                  const pct = Math.min(100, Math.max(0, row.progressPercent));
                  return (
                    <tr key={row.employee.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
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

                      <td className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          <span className="font-semibold text-[#20243A]">{row.targetHours}h</span>
                          {row.targetSource !== 'default' && (
                            <span className="ml-1.5 rounded-md bg-[#F1F0FE] px-1.5 py-0.5 text-[10px] font-semibold text-[#635BDB]">
                              {row.targetSource === 'employee_override' ? 'Custom' : 'Week'}
                            </span>
                          )}
                          {row.overrideReason && (
                            <p className="text-[11px] text-[#788096] truncate max-w-[180px]" title={row.overrideReason}>
                              {row.overrideReason}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-[#20243A]">{row.workedHours}h</span>
                            <span className="text-[#788096]">{row.progressPercent}%</span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                achieved ? 'bg-[#16A34A]' : 'bg-[#635BDB]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-xs">
                        {achieved ? (
                          <span className="font-semibold text-[#16A34A]">
                            {row.extraHours > 0 ? `+${row.extraHours}h extra` : 'On target'}
                          </span>
                        ) : (
                          <span className="font-medium text-amber-700">{row.remainingHours}h left</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            achieved
                              ? 'bg-emerald-50 text-[#16A34A]'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {achieved ? 'Achieved' : 'Pending'}
                        </span>
                      </td>

                      {canManage && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEmployeeOverrideModal(row)}
                              className="rounded-lg p-1.5 text-[#788096] hover:bg-[#F1F0FE] hover:text-[#635BDB]"
                              title="Set custom target for this employee & week"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {row.targetSource === 'employee_override' && row.overrideId && (
                              <button
                                type="button"
                                disabled={deleteOverrideMutation.isPending}
                                onClick={() => deleteOverrideMutation.mutate(row.overrideId!)}
                                className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444]"
                                title="Remove custom override"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Default Weekly Target Modal */}
      <FormDialog
        open={defaultModalOpen}
        onClose={() => setDefaultModalOpen(false)}
        title="Default Weekly Target Hours"
        description="Applies automatically to every week unless a week or employee override is set."
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateDefaultMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Default Weekly Hours (1–100) *</label>
            <input
              required
              type="number"
              min={1}
              max={100}
              step={0.5}
              className="erp-input"
              value={defaultHoursInput}
              onChange={(e) => setDefaultHoursInput(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDefaultModalOpen(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={updateDefaultMutation.isPending} className="erp-btn-primary">
              <Save className="h-4 w-4" />
              {updateDefaultMutation.isPending ? 'Saving...' : 'Save Default'}
            </button>
          </div>
        </form>
      </FormDialog>

      {/* Set Week Override Modal */}
      <FormDialog
        open={overrideModalOpen}
        onClose={() => setOverrideModalOpen(false)}
        title="Set Weekly Target Override"
        description={`Adjust target hours for the week of ${formatDate(weekStart)} (e.g. holiday week, approved leave, or extra hours).`}
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveOverrideMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Applies To</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOverrideScope('org')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  overrideScope === 'org'
                    ? 'bg-[#F1F0FE] border-[#635BDB] text-[#635BDB]'
                    : 'bg-white border-slate-200 text-[#788096]'
                }`}
              >
                All Employees (Company)
              </button>
              <button
                type="button"
                onClick={() => setOverrideScope('employee')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  overrideScope === 'employee'
                    ? 'bg-[#F1F0FE] border-[#635BDB] text-[#635BDB]'
                    : 'bg-white border-slate-200 text-[#788096]'
                }`}
              >
                Specific Employee
              </button>
            </div>
          </div>

          {overrideScope === 'employee' && (
            <div>
              <label className="erp-label">Employee *</label>
              <EmployeeSelector
                value={overrideEmployeeId}
                onChange={setOverrideEmployeeId}
                placeholder="Select employee"
              />
            </div>
          )}

          <div>
            <label className="erp-label">Target Hours for This Week *</label>
            <input
              required
              type="number"
              min={0}
              max={100}
              step={0.5}
              className="erp-input"
              value={overrideTargetHours}
              onChange={(e) => setOverrideTargetHours(e.target.value)}
            />
          </div>

          <div>
            <label className="erp-label">Reason (optional)</label>
            <input
              type="text"
              className="erp-input"
              placeholder="e.g. Holiday week / 2 days leave / Extra sprint hours"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setOverrideModalOpen(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveOverrideMutation.isPending || (overrideScope === 'employee' && !overrideEmployeeId)}
              className="erp-btn-primary"
            >
              <Save className="h-4 w-4" />
              {saveOverrideMutation.isPending ? 'Saving...' : 'Save Override'}
            </button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
};
