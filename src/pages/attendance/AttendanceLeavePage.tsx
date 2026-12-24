import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, Check, Clock, LogIn, LogOut, Plus, UserCheck, Users, X } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/FormDialog';
import { formatDate, formatDateTime, getApiErrorMessage } from '@/lib/utils';

export const AttendanceLeavePage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'attendance' | 'leave'>('attendance');
  const [workMode, setWorkMode] = useState<'office' | 'wfh' | 'remote'>('office');
  const [leaveOpen, setLeaveOpen] = useState(false);

  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [reason, setReason] = useState('');

  const myAttQuery = useQuery({
    queryKey: ['attendance', 'my'],
    queryFn: async () =>
      unwrap<{
        today: { id: string; checkInAt: string | null; checkOutAt: string | null; workedMinutes: number; status: string } | null;
        items: Array<{ id: string; attendanceDate: string; checkInAt: string | null; checkOutAt: string | null; workedMinutes: number; status: string; workMode: string }>;
      }>(await api.get('/attendance/my-records')),
  });

  const orgAttQuery = useQuery({
    queryKey: ['attendance', 'summary'],
    enabled: hasPermission('attendance.view'),
    queryFn: async () =>
      unwrap<{
        stats: { totalActiveEmployees: number; presentCount: number; absentCount: number; onLeaveCount: number; lateCount: number; currentlyWorkingCount: number; attendanceRate: number };
      }>(await api.get('/attendance/summary')),
  });

  const leaveTypesQuery = useQuery({
    queryKey: ['leave-types'],
    queryFn: async () => unwrap<Array<{ id: string; name: string; color: string; defaultDaysPerYear: number }>>(await api.get('/leave-types')),
  });

  const balancesQuery = useQuery({
    queryKey: ['leave-balances'],
    enabled: tab === 'leave',
    queryFn: async () =>
      unwrap<Array<{ id: string; allocatedDays: number; usedDays: number; remainingDays: number; leaveType: { name: string; color: string } }>>(
        await api.get('/leave-balances'),
      ),
  });

  const leaveReqsQuery = useQuery({
    queryKey: ['leave-requests'],
    enabled: tab === 'leave',
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          startDate: string;
          endDate: string;
          totalDays: number;
          reason: string;
          status: string;
          employee?: { firstName: string; lastName: string };
          leaveType?: { name: string; color: string };
        }>
      >(await api.get('/leave-requests')),
  });

  const checkInMutation = useMutation({
    mutationFn: () => api.post('/attendance/check-in', { workMode }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      toast({ title: 'Checked in!', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Check-in failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => api.post('/attendance/check-out', {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      toast({ title: 'Checked out!', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Check-out failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const applyLeaveMutation = useMutation({
    mutationFn: () => api.post('/leave-requests', { leaveTypeId, startDate, endDate, isHalfDay, reason }),
    onSuccess: () => {
      setLeaveOpen(false);
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast({ title: 'Leave request submitted', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Leave request failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const reviewLeaveMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      api.patch(`/leave-requests/${id}/${decision}`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast({ title: 'Leave request updated', variant: 'success' });
    },
  });

  const todayRec = myAttQuery.data?.today;
  const stats = orgAttQuery.data?.stats;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance & Leave Management"
        description="Daily check-in/check-out, team availability, leave balances, and manager approvals."
        actions={
          <button type="button" onClick={() => setLeaveOpen(true)} className="erp-btn-primary">
            <Plus className="h-4 w-4" /> Apply Leave
          </button>
        }
      />

      {/* Check-in / Check-out Hero Bar */}
      <div className="erp-card p-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#F1F0FE]/60 to-white">
        <div className="space-y-1">
          <p className="text-sm font-bold text-[#20243A]">Today&rsquo;s Attendance ({new Date().toLocaleDateString()})</p>
          <p className="text-xs text-[#788096]">
            {todayRec?.checkInAt
              ? `Checked in at ${formatDateTime(todayRec.checkInAt)}${todayRec.checkOutAt ? ` • Checked out at ${formatDateTime(todayRec.checkOutAt)} (${(todayRec.workedMinutes / 60).toFixed(1)}h)` : ' • Currently working'}`
              : 'You have not checked in yet today.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!todayRec?.checkInAt && (
            <>
              <select className="erp-input w-36 py-2 text-xs" value={workMode} onChange={(e) => setWorkMode(e.target.value as typeof workMode)}>
                <option value="office">Office</option>
                <option value="wfh">Work From Home</option>
                <option value="remote">Remote</option>
              </select>
              <button type="button" onClick={() => checkInMutation.mutate()} disabled={checkInMutation.isPending} className="erp-btn-primary">
                <LogIn className="h-4 w-4" /> Check In
              </button>
            </>
          )}
          {todayRec?.checkInAt && !todayRec.checkOutAt && (
            <button type="button" onClick={() => checkOutMutation.mutate()} disabled={checkOutMutation.isPending} className="erp-btn-danger">
              <LogOut className="h-4 w-4" /> Check Out
            </button>
          )}
          {todayRec?.status && <StatusBadge status={todayRec.status} />}
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard label="Present Today" value={stats.presentCount} icon={<UserCheck className="h-5 w-5" />} accent="success" />
          <StatCard label="Currently Working" value={stats.currentlyWorkingCount} icon={<Clock className="h-5 w-5" />} accent="primary" />
          <StatCard label="On Leave" value={stats.onLeaveCount} icon={<CalendarOff className="h-5 w-5" />} accent="secondary" />
          <StatCard label="Late Arrivals" value={stats.lateCount} icon={<Clock className="h-5 w-5" />} accent="warning" />
          <StatCard label="Attendance Rate" value={`${stats.attendanceRate}%`} icon={<Users className="h-5 w-5" />} accent="teal" />
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('attendance')}
          className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'attendance' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}
        >
          My Attendance History
        </button>
        <button
          type="button"
          onClick={() => setTab('leave')}
          className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'leave' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}
        >
          Leave Balances &amp; Requests
        </button>
      </div>

      {tab === 'attendance' ? (
        <div className="erp-card divide-y divide-slate-100">
          {(myAttQuery.data?.items ?? []).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
              <div>
                <p className="font-semibold text-[#20243A]">{formatDate(r.attendanceDate)}</p>
                <p className="text-xs text-[#788096]">
                  In: {r.checkInAt ? new Date(r.checkInAt).toLocaleTimeString() : '—'} • Out:{' '}
                  {r.checkOutAt ? new Date(r.checkOutAt).toLocaleTimeString() : '—'} • Mode: {r.workMode.toUpperCase()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-[#20243A]">{(r.workedMinutes / 60).toFixed(1)}h</span>
                <StatusBadge status={r.status} />
              </div>
            </div>
          ))}
          {(myAttQuery.data?.items ?? []).length === 0 && (
            <p className="p-8 text-center text-sm text-[#788096]">No attendance records yet.</p>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {(balancesQuery.data ?? []).map((b) => (
              <div key={b.id} className="erp-card p-4 space-y-1">
                <p className="text-xs font-semibold text-[#788096]">{b.leaveType?.name}</p>
                <p className="text-2xl font-bold text-[#20243A]">{b.remainingDays} <span className="text-xs font-normal text-[#788096]">days left</span></p>
                <p className="text-[11px] text-[#788096]">Used {b.usedDays} of {b.allocatedDays}</p>
              </div>
            ))}
          </div>

          <div className="erp-card divide-y divide-slate-100">
            {(leaveReqsQuery.data ?? []).map((lr) => (
              <div key={lr.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                <div>
                  <p className="font-semibold text-[#20243A]">
                    {lr.employee ? `${lr.employee.firstName} ${lr.employee.lastName} • ` : ''}
                    {lr.leaveType?.name} ({lr.totalDays}d)
                  </p>
                  <p className="text-xs text-[#788096]">
                    {formatDate(lr.startDate)} → {formatDate(lr.endDate)} • {lr.reason}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={lr.status} />
                  {lr.status === 'pending' && hasPermission('leave.approve') && (
                    <>
                      <button type="button" onClick={() => reviewLeaveMutation.mutate({ id: lr.id, decision: 'approve' })} className="erp-btn-secondary py-1 text-xs text-[#16A34A]">
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button type="button" onClick={() => reviewLeaveMutation.mutate({ id: lr.id, decision: 'reject' })} className="erp-btn-secondary py-1 text-xs text-[#EF4444]">
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {(leaveReqsQuery.data ?? []).length === 0 && (
              <p className="p-8 text-center text-sm text-[#788096]">No leave requests submitted.</p>
            )}
          </div>
        </div>
      )}

      <FormDialog open={leaveOpen} onClose={() => setLeaveOpen(false)} title="Apply for Leave" maxWidth="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyLeaveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Leave Type *</label>
            <select required className="erp-input" value={leaveTypeId} onChange={(e) => setLeaveTypeId(e.target.value)}>
              <option value="">Select leave type...</option>
              {(leaveTypesQuery.data ?? []).map((lt) => (
                <option key={lt.id} value={lt.id}>{lt.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="erp-label">Start Date *</label>
              <input required type="date" className="erp-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">End Date *</label>
              <input required type="date" className="erp-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#20243A] cursor-pointer">
            <input type="checkbox" checked={isHalfDay} onChange={(e) => setIsHalfDay(e.target.checked)} className="rounded border-slate-300 text-[#635BDB]" />
            Half-day leave (0.5 day)
          </label>
          <div>
            <label className="erp-label">Reason *</label>
            <textarea required rows={3} className="erp-input" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLeaveOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={applyLeaveMutation.isPending} className="erp-btn-primary">Submit Request</button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
};
