import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Plus, RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useToast } from '@/components/common/ToastNotification';
import { FormDialog } from '@/components/common/FormDialog';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { getApiErrorMessage } from '@/lib/utils';

export interface LeaveTypePolicy {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  color: string;
  defaultDaysPerYear: number;
  isPaid: boolean;
  requiresApproval: boolean;
  carryForwardEnabled: boolean;
  maxCarryForwardDays: number;
  isActive: boolean;
}

interface OrgLeaveBalance {
  id: string;
  year: number;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department?: { id: string; name: string } | null;
  } | null;
  leaveType?: {
    id: string;
    name: string;
    code: string;
    color: string;
  } | null;
}

const COLOR_PRESETS = ['#635BDB', '#3985E8', '#14B8A6', '#16A34A', '#F59E0B', '#EF4444', '#EC4899'];

export const LeavePolicyPanel: React.FC = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const currentYear = new Date().getFullYear();

  // Leave Type modal state
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<LeaveTypePolicy | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeaveTypePolicy | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#635BDB');
  const [defaultDaysPerYear, setDefaultDaysPerYear] = useState('12');
  const [isPaid, setIsPaid] = useState(true);
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [carryForwardEnabled, setCarryForwardEnabled] = useState(false);
  const [maxCarryForwardDays, setMaxCarryForwardDays] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [autoAllocate, setAutoAllocate] = useState(true);

  // Organization Balances state
  const [year, setYear] = useState(currentYear);
  const [filterEmployeeId, setFilterEmployeeId] = useState('');
  const [allocateOpen, setAllocateOpen] = useState(false);
  const [syncAllocatedDays, setSyncAllocatedDays] = useState(false);

  // Inline balance editing
  const [editingBalanceId, setEditingBalanceId] = useState<string | null>(null);
  const [editingAllocatedDays, setEditingAllocatedDays] = useState('');

  const leaveTypesQuery = useQuery({
    queryKey: ['leave-types'],
    queryFn: async () => unwrap<LeaveTypePolicy[]>(await api.get('/leave-types')),
  });

  const orgBalancesQuery = useQuery({
    queryKey: ['leave-balances', 'organization', { year, employeeId: filterEmployeeId }],
    queryFn: async () =>
      unwrap<OrgLeaveBalance[]>(
        await api.get('/leave-balances/organization', {
          params: {
            year,
            employeeId: filterEmployeeId || undefined,
          },
        }),
      ),
  });

  const openCreateType = () => {
    setEditingType(null);
    setName('');
    setCode('');
    setDescription('');
    setColor('#635BDB');
    setDefaultDaysPerYear('12');
    setIsPaid(true);
    setRequiresApproval(true);
    setCarryForwardEnabled(false);
    setMaxCarryForwardDays('0');
    setIsActive(true);
    setAutoAllocate(true);
    setTypeModalOpen(true);
  };

  const openEditType = (lt: LeaveTypePolicy) => {
    setEditingType(lt);
    setName(lt.name);
    setCode(lt.code);
    setDescription(lt.description || '');
    setColor(lt.color || '#635BDB');
    setDefaultDaysPerYear(String(lt.defaultDaysPerYear ?? 0));
    setIsPaid(lt.isPaid);
    setRequiresApproval(lt.requiresApproval);
    setCarryForwardEnabled(lt.carryForwardEnabled);
    setMaxCarryForwardDays(String(lt.maxCarryForwardDays ?? 0));
    setIsActive(lt.isActive);
    setTypeModalOpen(true);
  };

  const saveTypeMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        description: description.trim() || undefined,
        color,
        defaultDaysPerYear: Number(defaultDaysPerYear) || 0,
        isPaid,
        requiresApproval,
        carryForwardEnabled,
        maxCarryForwardDays: carryForwardEnabled ? Number(maxCarryForwardDays) || 0 : 0,
        isActive,
      };
      if (editingType) {
        return api.patch(`/leave-types/${editingType.id}`, payload);
      }
      return api.post('/leave-types', { ...payload, autoAllocate });
    },
    onSuccess: () => {
      setTypeModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['leave-types'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast({
        title: editingType ? 'Leave type updated' : 'Leave type created',
        description: !editingType && autoAllocate ? 'Balances allocated to active employees.' : undefined,
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Save failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteTypeMutation = useMutation({
    mutationFn: async (id: string) =>
      unwrap<{ deleted?: boolean; deactivated?: boolean; message?: string }>(
        await api.delete(`/leave-types/${id}`),
      ),
    onSuccess: (res) => {
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['leave-types'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast({
        title: res.deactivated ? 'Leave type deactivated' : 'Leave type deleted',
        description: res.message,
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const allocateMutation = useMutation({
    mutationFn: () =>
      api.post('/leave-balances/allocate', {
        year,
        employeeId: filterEmployeeId || undefined,
        syncAllocatedDays,
      }),
    onSuccess: () => {
      setAllocateOpen(false);
      setSyncAllocatedDays(false);
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast({
        title: `Leave balances initialized for ${year}`,
        description: filterEmployeeId
          ? 'Updated balances for the selected employee.'
          : 'Synced balances across all active employees.',
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Allocation failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const updateBalanceMutation = useMutation({
    mutationFn: ({ id, allocatedDays }: { id: string; allocatedDays: number }) =>
      api.patch(`/leave-balances/${id}`, { allocatedDays }),
    onSuccess: () => {
      setEditingBalanceId(null);
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast({ title: 'Allocated days updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  return (
    <div className="space-y-6">
      {/* Section 1: Organization Leave Types */}
      <div className="erp-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#20243A] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#635BDB]" /> Organization Leave Policies
            </h2>
            <p className="text-xs text-[#788096] mt-0.5">
              Define your company&rsquo;s leave types and yearly allowances. New employees automatically receive balances from active policies.
            </p>
          </div>
          <button type="button" onClick={openCreateType} className="erp-btn-primary text-xs">
            <Plus className="h-4 w-4" /> Add Leave Type
          </button>
        </div>

        {leaveTypesQuery.isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : (leaveTypesQuery.data ?? []).length === 0 ? (
          <p className="text-sm text-[#788096] py-4 text-center">
            No leave types configured yet. Click &ldquo;Add Leave Type&rdquo; to set up your company leave policy.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {(leaveTypesQuery.data ?? []).map((lt) => (
              <div
                key={lt.id}
                className={`rounded-xl border p-4 space-y-2.5 transition ${
                  lt.isActive ? 'border-slate-200 bg-white' : 'border-slate-200/70 bg-slate-50/70 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: lt.color || '#635BDB' }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#20243A] truncate">{lt.name}</p>
                      <p className="text-[11px] font-mono text-[#788096]">{lt.code}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditType(lt)}
                      className="rounded-lg p-1.5 text-[#788096] hover:bg-[#F1F0FE] hover:text-[#635BDB]"
                      title="Edit leave type"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(lt)}
                      className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444]"
                      title="Delete or deactivate leave type"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {lt.description && <p className="text-xs text-[#788096] line-clamp-2">{lt.description}</p>}

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="rounded-md bg-[#F1F0FE] px-2 py-0.5 text-[11px] font-semibold text-[#635BDB]">
                    {lt.defaultDaysPerYear} days/yr
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#20243A]">
                    {lt.isPaid ? 'Paid' : 'Unpaid'}
                  </span>
                  {lt.requiresApproval && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-[#788096]">
                      Approval req.
                    </span>
                  )}
                  {lt.carryForwardEnabled && (
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] text-[#16A34A]">
                      Carry fwd (max {lt.maxCarryForwardDays}d)
                    </span>
                  )}
                  {!lt.isActive && (
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                      Inactive
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Employee Leave Quotas & Allocations */}
      <div className="erp-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 bg-slate-50/50">
          <div>
            <h2 className="text-base font-bold text-[#20243A]">Employee Leave Quotas ({year})</h2>
            <p className="text-xs text-[#788096] mt-0.5">
              Initialize yearly balances or adjust individual employee allowances.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select year"
              className="erp-input w-24 py-1.5 text-xs bg-white"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <EmployeeSelector
              value={filterEmployeeId}
              onChange={setFilterEmployeeId}
              placeholder="All Employees"
              className="w-auto min-w-[170px] py-1.5 text-xs bg-white"
            />
            <button
              type="button"
              onClick={() => setAllocateOpen(true)}
              className="erp-btn-secondary py-1.5 px-3 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#635BDB]" /> Initialize / Allocate Balances
            </button>
          </div>
        </div>

        {orgBalancesQuery.isLoading ? (
          <div className="p-5"><LoadingSkeleton rows={5} /></div>
        ) : (orgBalancesQuery.data ?? []).length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-[#20243A]">No leave balances found for {year}</p>
            <p className="text-xs text-[#788096]">
              Click &ldquo;Initialize / Allocate Balances&rdquo; to assign yearly leave quotas to your employees.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#788096] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">Leave Type</th>
                  <th className="px-5 py-3">Allocated</th>
                  <th className="px-5 py-3">Used</th>
                  <th className="px-5 py-3">Pending</th>
                  <th className="px-5 py-3">Remaining</th>
                  <th className="px-5 py-3 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(orgBalancesQuery.data ?? []).map((b) => {
                  const isEditing = editingBalanceId === b.id;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/50">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-[#20243A]">
                          {b.employee ? `${b.employee.firstName} ${b.employee.lastName}` : 'Unknown'}
                        </p>
                        <p className="text-xs text-[#788096]">
                          {b.employee?.employeeCode}
                          {b.employee?.department?.name ? ` • ${b.employee.department.name}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center gap-2 font-medium text-[#20243A]">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: b.leaveType?.color || '#635BDB' }}
                          />
                          {b.leaveType?.name}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            step={0.5}
                            className="erp-input w-20 py-1 px-2 text-xs"
                            value={editingAllocatedDays}
                            onChange={(e) => setEditingAllocatedDays(e.target.value)}
                            autoFocus
                          />
                        ) : (
                          <span className="font-semibold text-[#20243A]">{b.allocatedDays}d</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs text-[#788096]">{b.usedDays}d</td>
                      <td className="px-5 py-3 text-xs text-amber-600">{b.pendingDays}d</td>
                      <td className="px-5 py-3">
                        <span className="font-bold text-[#16A34A]">{b.remainingDays}d</span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={updateBalanceMutation.isPending}
                              onClick={() =>
                                updateBalanceMutation.mutate({
                                  id: b.id,
                                  allocatedDays: Number(editingAllocatedDays),
                                })
                              }
                              className="rounded-lg p-1.5 text-[#16A34A] hover:bg-emerald-50"
                              title="Save"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBalanceId(null)}
                              className="rounded-lg p-1.5 text-[#788096] hover:bg-slate-100"
                              title="Cancel"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBalanceId(b.id);
                              setEditingAllocatedDays(String(b.allocatedDays));
                            }}
                            className="rounded-lg p-1.5 text-[#788096] hover:bg-[#F1F0FE] hover:text-[#635BDB]"
                            title="Adjust allocated days"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Leave Type Modal */}
      <FormDialog
        open={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        title={editingType ? `Edit ${editingType.name}` : 'Create Leave Type'}
        description="Configure yearly leave quota and approval rules for your organization."
        maxWidth="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveTypeMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="erp-label">Leave Type Name *</label>
              <input
                required
                className="erp-input"
                placeholder="e.g. Casual Leave"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="erp-label">Code *</label>
              <input
                required
                className="erp-input uppercase"
                placeholder="e.g. CL"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
            </div>
          </div>

          <div>
            <label className="erp-label">Description</label>
            <input
              className="erp-input"
              placeholder="Optional policy notes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">Default Days Per Year *</label>
              <input
                required
                type="number"
                min={0}
                step={0.5}
                className="erp-input"
                value={defaultDaysPerYear}
                onChange={(e) => setDefaultDaysPerYear(e.target.value)}
              />
            </div>
            <div>
              <label className="erp-label">Badge Color</label>
              <div className="flex items-center gap-2 pt-1">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 rounded-full border-2 transition ${
                      color === c ? 'border-[#20243A] scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-6 w-8 cursor-pointer rounded border border-slate-200"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5 text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isPaid}
                onChange={(e) => setIsPaid(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#635BDB]"
              />
              <span className="text-[#20243A]">Paid leave</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={requiresApproval}
                onChange={(e) => setRequiresApproval(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#635BDB]"
              />
              <span className="text-[#20243A]">Requires manager/HR approval</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={carryForwardEnabled}
                onChange={(e) => setCarryForwardEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#635BDB]"
              />
              <span className="text-[#20243A]">Allow carry forward to next year</span>
            </label>
            {carryForwardEnabled && (
              <div className="pl-6">
                <label className="erp-label">Max Carry Forward Days</label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  className="erp-input bg-white w-36"
                  value={maxCarryForwardDays}
                  onChange={(e) => setMaxCarryForwardDays(e.target.value)}
                />
              </div>
            )}
            {editingType ? (
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#635BDB]"
                />
                <span className="text-[#20243A]">Active (employees can apply for this leave type)</span>
              </label>
            ) : (
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAllocate}
                  onChange={(e) => setAutoAllocate(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#635BDB]"
                />
                <span className="text-[#20243A] font-medium">
                  Auto-allocate to all active employees for {currentYear}
                </span>
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTypeModalOpen(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saveTypeMutation.isPending} className="erp-btn-primary">
              {saveTypeMutation.isPending ? 'Saving...' : editingType ? 'Save Policy' : 'Create Leave Type'}
            </button>
          </div>
        </form>
      </FormDialog>

      {/* Allocate Yearly Balances Modal */}
      <FormDialog
        open={allocateOpen}
        onClose={() => setAllocateOpen(false)}
        title={`Initialize Leave Balances (${year})`}
        description={
          filterEmployeeId
            ? 'Creates missing leave balances for the selected employee using active leave policies.'
            : 'Creates missing leave balances for all active employees using active leave policies.'
        }
        maxWidth="sm"
      >
        <div className="space-y-4">
          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={syncAllocatedDays}
              onChange={(e) => setSyncAllocatedDays(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#635BDB]"
            />
            <span className="text-[#20243A]">
              <strong>Also sync existing allocated days</strong> to each leave type&rsquo;s current default days/year.
              <span className="block text-[#788096] mt-0.5">Existing used days are never overwritten.</span>
            </span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAllocateOpen(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              disabled={allocateMutation.isPending}
              onClick={() => allocateMutation.mutate()}
              className="erp-btn-primary"
            >
              {allocateMutation.isPending ? 'Allocating...' : 'Allocate Now'}
            </button>
          </div>
        </div>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteTypeMutation.mutate(deleteTarget.id)}
        title="Delete Leave Type"
        description={`Remove "${deleteTarget?.name}"? If employees have already used it in leave requests, it will be deactivated instead of deleted.`}
        confirmLabel="Remove"
        isLoading={deleteTypeMutation.isPending}
      />
    </div>
  );
};
