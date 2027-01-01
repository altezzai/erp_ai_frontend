import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarOff, Check, Clock, LogIn, LogOut, MapPin, Pencil, Plus, RotateCcw, Save, UserCheck, Users, X } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { getCurrentPosition } from '@/lib/geolocation';
import { formatElapsedHms, getElapsedMs, useLiveClock } from '@/hooks/useLiveClock';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/FormDialog';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { UserAvatar } from '@/components/common/UserAvatar';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { DepartmentSelector } from '@/components/common/DepartmentSelector';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { LeavePolicyPanel, type LeaveTypePolicy } from '@/components/attendance/LeavePolicyPanel';
import { MyWeeklyTargetCard } from '@/components/attendance/MyWeeklyTargetCard';
import { WeeklyTargetsPanel } from '@/components/attendance/WeeklyTargetsPanel';
import { WfhAndModePanel } from '@/components/attendance/WfhAndModePanel';
import { formatDate, formatDateTime, getApiErrorMessage } from '@/lib/utils';
import type { PaginatedResponse } from '@/types/erp';

interface TeamAttendanceRecord {
  id: string;
  attendanceDate: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  workedMinutes: number;
  status: string;
  workMode: string;
  notes?: string | null;
  checkInLatitude?: number | null;
  checkInLongitude?: number | null;
  checkInDistanceMeters?: number | null;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    email: string;
    profilePhotoUrl?: string | null;
    department?: { id: string; name: string } | null;
    designation?: { id: string; name: string } | null;
  } | null;
}

export const AttendanceLeavePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, hasPermission, hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const isAdmin = Boolean(user?.isSuperAdmin || hasRole('org_admin'));
  const showPersonalAttendance = Boolean(user?.employee?.id);
  const geofenceActive = Boolean(user?.organization?.officeGeofenceEnabled);
  const canManageAttendance = hasPermission('attendance.manage');
  const canManageLeave = hasPermission('leave.approve');
  const canViewTeamAttendance = Boolean(
    isAdmin || hasRole('hr_admin') || canManageAttendance || canManageLeave,
  );
  const defaultTab: 'attendance' | 'team' | 'targets' | 'wfh' | 'leave' | 'policy' = showPersonalAttendance
    ? 'attendance'
    : canViewTeamAttendance
      ? 'team'
      : 'leave';

  const resolveTabFromParam = (
    raw: string | null,
  ): 'attendance' | 'team' | 'targets' | 'wfh' | 'leave' | 'policy' | null => {
    if (raw === 'attendance' && showPersonalAttendance) return 'attendance';
    if (raw === 'team' && canViewTeamAttendance) return 'team';
    if (raw === 'targets' && canViewTeamAttendance) return 'targets';
    if (raw === 'wfh') return 'wfh';
    if (raw === 'leave') return 'leave';
    if (raw === 'policy' && canManageLeave) return 'policy';
    return null;
  };

  const [tab, setTab] = useState<'attendance' | 'team' | 'targets' | 'wfh' | 'leave' | 'policy'>(
    () => resolveTabFromParam(searchParams.get('tab')) ?? defaultTab,
  );

  useEffect(() => {
    const fromParam = resolveTabFromParam(searchParams.get('tab'));
    if (fromParam) setTab(fromParam);
  }, [searchParams, showPersonalAttendance, canViewTeamAttendance, canManageLeave]);

  const selectTab = (next: 'attendance' | 'team' | 'targets' | 'wfh' | 'leave' | 'policy') => {
    setTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };
  const [workMode, setWorkMode] = useState<'office' | 'wfh' | 'remote'>('office');
  const [checkInNote, setCheckInNote] = useState('');
  const [geofenceError, setGeofenceError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const workPolicy = user?.employee?.workPolicy ?? 'office_only';

  const wfhTodayQuery = useQuery({
    queryKey: ['wfh-requests', 'today'],
    enabled: showPersonalAttendance && workPolicy === 'office_only',
    queryFn: async () =>
      unwrap<{ hasApprovedWfhToday: boolean }>(await api.get('/wfh-requests/today')),
    retry: false,
  });

  const hasApprovedWfhToday = Boolean(wfhTodayQuery.data?.hasApprovedWfhToday);

  const allowedModes = useMemo<Array<'office' | 'wfh' | 'remote'>>(() => {
    if (workPolicy === 'remote') return ['remote', 'wfh'];
    if (workPolicy === 'hybrid') return ['office', 'wfh'];
    return hasApprovedWfhToday ? ['office', 'wfh'] : ['office'];
  }, [workPolicy, hasApprovedWfhToday]);

  useEffect(() => {
    if (!allowedModes.includes(workMode)) {
      setWorkMode(allowedModes[0]);
    }
  }, [allowedModes, workMode]);

  const needsRemoteNote = workPolicy === 'hybrid' && workMode === 'wfh';

  // Team attendance filters
  const [teamEmployeeId, setTeamEmployeeId] = useState('');
  const [teamDepartmentId, setTeamDepartmentId] = useState('');
  const [teamStartDate, setTeamStartDate] = useState('');
  const [teamEndDate, setTeamEndDate] = useState('');
  const [teamStatus, setTeamStatus] = useState('');
  const [teamWorkMode, setTeamWorkMode] = useState('');
  const [teamPage, setTeamPage] = useState(1);

  // Leave request status filter
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('');

  // HR/Admin attendance edit & manual mark modal
  const [attModalOpen, setAttModalOpen] = useState(false);
  const [editingAttRecord, setEditingAttRecord] = useState<TeamAttendanceRecord | null>(null);
  const [attEmployeeId, setAttEmployeeId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attCheckInTime, setAttCheckInTime] = useState('');
  const [attCheckOutTime, setAttCheckOutTime] = useState('');
  const [attStatus, setAttStatus] = useState<'present' | 'late' | 'half_day' | 'absent' | 'on_leave' | 'wfh'>('present');
  const [attWorkMode, setAttWorkMode] = useState<'office' | 'wfh' | 'remote'>('office');
  const [attNotes, setAttNotes] = useState('');

  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [reason, setReason] = useState('');

  const myAttQuery = useQuery({
    queryKey: ['attendance', 'my'],
    enabled: showPersonalAttendance,
    queryFn: async () =>
      unwrap<{
        today: {
          id: string;
          checkInAt: string | null;
          checkOutAt: string | null;
          workedMinutes: number;
          status: string;
          workMode?: string;
          checkInDistanceMeters?: number | null;
        } | null;
        items: Array<{
          id: string;
          attendanceDate: string;
          checkInAt: string | null;
          checkOutAt: string | null;
          workedMinutes: number;
          status: string;
          workMode: string;
          notes?: string | null;
          checkInDistanceMeters?: number | null;
        }>;
      }>(await api.get('/attendance/my-records')),
  });

  const orgAttQuery = useQuery({
    queryKey: ['attendance', 'summary'],
    enabled: canViewTeamAttendance,
    queryFn: async () =>
      unwrap<{
        stats: { totalActiveEmployees: number; presentCount: number; absentCount: number; onLeaveCount: number; lateCount: number; currentlyWorkingCount: number; attendanceRate: number };
      }>(await api.get('/attendance/summary')),
  });

  const teamAttQuery = useQuery({
    queryKey: [
      'attendance',
      'records',
      { teamPage, teamEmployeeId, teamDepartmentId, teamStartDate, teamEndDate, teamStatus, teamWorkMode },
    ],
    enabled: tab === 'team' && canViewTeamAttendance,
    queryFn: async () =>
      unwrap<PaginatedResponse<TeamAttendanceRecord>>(
        await api.get('/attendance/records', {
          params: {
            page: teamPage,
            limit: 15,
            employeeId: teamEmployeeId || undefined,
            departmentId: teamDepartmentId || undefined,
            startDate: teamStartDate || undefined,
            endDate: teamEndDate || undefined,
            status: teamStatus || undefined,
            workMode: teamWorkMode || undefined,
          },
        }),
      ),
  });

  const leaveTypesQuery = useQuery({
    queryKey: ['leave-types'],
    queryFn: async () => unwrap<LeaveTypePolicy[]>(await api.get('/leave-types')),
  });

  const balancesQuery = useQuery({
    queryKey: ['leave-balances'],
    enabled: tab === 'leave' && showPersonalAttendance,
    queryFn: async () =>
      unwrap<Array<{ id: string; allocatedDays: number; usedDays: number; remainingDays: number; leaveType: { name: string; color: string } }>>(
        await api.get('/leave-balances'),
      ),
  });

  const leaveReqsQuery = useQuery({
    queryKey: ['leave-requests', { status: leaveStatusFilter }],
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
      >(await api.get('/leave-requests', { params: { status: leaveStatusFilter || undefined } })),
  });

  const checkInMutation = useMutation({
    mutationFn: async (selectedMode: 'office' | 'wfh' | 'remote') => {
      setGeofenceError(null);
      const sendWithGps = async () => {
        setLocating(true);
        try {
          const coords = await getCurrentPosition();
          return await api.post('/attendance/check-in', {
            workMode: selectedMode,
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracyMeters: coords.accuracyMeters,
          });
        } finally {
          setLocating(false);
        }
      };

      if (selectedMode === 'office' && geofenceActive) {
        return sendWithGps();
      }

      try {
        return await api.post('/attendance/check-in', {
          workMode: selectedMode,
          notes: checkInNote.trim() || undefined,
        });
      } catch (err) {
        const msg = getApiErrorMessage(err, '').toLowerCase();
        if (selectedMode === 'office' && msg.includes('location')) {
          return sendWithGps();
        }
        throw err;
      }
    },
    onSuccess: () => {
      setGeofenceError(null);
      setCheckInNote('');
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      toast({ title: 'Checked in!', variant: 'success' });
    },
    onError: (err) => {
      const msg = err instanceof Error && !('response' in err)
        ? err.message
        : getApiErrorMessage(err, 'Check-in failed');
      if (workMode === 'office' && (geofenceActive || msg.toLowerCase().includes('location') || msg.toLowerCase().includes('away from the office'))) {
        setGeofenceError(msg);
      }
      toast({ title: 'Check-in failed', description: msg, variant: 'error' });
    },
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

  const isoToLocalTime = (iso?: string | null): string => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const combineDateAndTime = (dateStr: string, timeStr: string): string | null => {
    if (!dateStr || !timeStr) return null;
    const d = new Date(`${dateStr}T${timeStr}:00`);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  };

  const openMarkAttendance = () => {
    setEditingAttRecord(null);
    setAttEmployeeId(teamEmployeeId || '');
    setAttDate(new Date().toISOString().slice(0, 10));
    setAttCheckInTime('09:00');
    setAttCheckOutTime('18:00');
    setAttStatus('present');
    setAttWorkMode('office');
    setAttNotes('');
    setAttModalOpen(true);
  };

  const openEditAttendance = (rec: TeamAttendanceRecord) => {
    setEditingAttRecord(rec);
    setAttEmployeeId(rec.employee?.id || '');
    setAttDate(rec.attendanceDate.slice(0, 10));
    setAttCheckInTime(isoToLocalTime(rec.checkInAt));
    setAttCheckOutTime(isoToLocalTime(rec.checkOutAt));
    setAttStatus((rec.status as typeof attStatus) || 'present');
    setAttWorkMode((rec.workMode as typeof attWorkMode) || 'office');
    setAttNotes(rec.notes || '');
    setAttModalOpen(true);
  };

  const saveAttendanceMutation = useMutation({
    mutationFn: async () => {
      const checkInAt = combineDateAndTime(attDate, attCheckInTime);
      const checkOutAt = combineDateAndTime(attDate, attCheckOutTime);
      if (editingAttRecord) {
        return api.patch(`/attendance/records/${editingAttRecord.id}`, {
          checkInAt,
          checkOutAt,
          status: attStatus,
          workMode: attWorkMode,
          notes: attNotes.trim() || null,
        });
      }
      return api.post('/attendance/records', {
        employeeId: attEmployeeId,
        attendanceDate: attDate,
        checkInAt,
        checkOutAt,
        status: attStatus,
        workMode: attWorkMode,
        notes: attNotes.trim() || undefined,
      });
    },
    onSuccess: () => {
      setAttModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      toast({
        title: editingAttRecord ? 'Attendance record updated' : 'Attendance saved',
        variant: 'success',
      });
    },
    onError: (err) =>
      toast({
        title: 'Could not save attendance',
        description: getApiErrorMessage(err),
        variant: 'error',
      }),
  });

  const todayRec = myAttQuery.data?.today;
  const stats = orgAttQuery.data?.stats;

  const isHeroWorking = Boolean(todayRec?.checkInAt && !todayRec?.checkOutAt);
  const hasOpenTeamShift = Boolean(
    tab === 'team' && (teamAttQuery.data?.items ?? []).some((r) => r.checkInAt && !r.checkOutAt),
  );
  const liveNow = useLiveClock(isHeroWorking || hasOpenTeamShift, isHeroWorking ? 1000 : 15_000);
  const heroLiveTimer = isHeroWorking ? formatElapsedHms(getElapsedMs(todayRec?.checkInAt, liveNow)) : '';

  const setDatePreset = (preset: 'today' | 'week' | 'month') => {
    const now = new Date();
    const end = now.toISOString().slice(0, 10);
    let start = end;
    if (preset === 'week') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      start = d.toISOString().slice(0, 10);
    } else if (preset === 'month') {
      start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    }
    setTeamStartDate(start);
    setTeamEndDate(end);
    setTeamPage(1);
  };

  const clearTeamFilters = () => {
    setTeamEmployeeId('');
    setTeamDepartmentId('');
    setTeamStartDate('');
    setTeamEndDate('');
    setTeamStatus('');
    setTeamWorkMode('');
    setTeamPage(1);
  };

  const teamColumns: ColumnDef<TeamAttendanceRecord>[] = [
    {
      key: 'employee',
      header: 'Employee',
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <UserAvatar
            firstName={r.employee?.firstName}
            lastName={r.employee?.lastName}
            src={r.employee?.profilePhotoUrl}
            size="sm"
          />
          <div className="min-w-0">
            <p className="font-semibold text-[#20243A] truncate">
              {r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : 'Unknown'}
            </p>
            <p className="text-xs text-[#788096] truncate">
              {r.employee?.employeeCode}
              {r.employee?.department?.name ? ` • ${r.employee.department.name}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'attendanceDate',
      header: 'Date',
      render: (r) => <span className="font-medium text-[#20243A]">{formatDate(r.attendanceDate)}</span>,
    },
    {
      key: 'checkInAt',
      header: 'Check In',
      render: (r) => (
        <span className="text-xs text-[#20243A]">
          {r.checkInAt ? new Date(r.checkInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
        </span>
      ),
    },
    {
      key: 'checkOutAt',
      header: 'Check Out',
      render: (r) =>
        r.checkOutAt ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[#20243A]">
              {new Date(r.checkOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            {r.notes?.includes('Auto checked-out at shift end') && (
              <span
                className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[10px] font-semibold text-amber-700"
                title={r.notes}
              >
                Auto Check-out
              </span>
            )}
          </div>
        ) : r.checkInAt ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#16A34A]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A] animate-pulse" /> Working
          </span>
        ) : (
          <span className="text-xs text-[#788096]">—</span>
        ),
    },
    {
      key: 'workedMinutes',
      header: 'Hours',
      render: (r) => {
        if (r.checkInAt && !r.checkOutAt) {
          const hrs = (getElapsedMs(r.checkInAt, liveNow) / 3_600_000).toFixed(1);
          return (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A]">
              {hrs}h <span className="text-[10px] font-medium text-[#16A34A]/80">live</span>
            </span>
          );
        }
        return <span className="text-xs font-semibold text-[#20243A]">{(r.workedMinutes / 60).toFixed(1)}h</span>;
      },
    },
    {
      key: 'workMode',
      header: 'Mode & Notes',
      render: (r) => {
        const cleanNote = r.notes
          ?.replace(/Auto checked-out at shift end/gi, '')
          .replace(/^[\s|•-]+|[\s|•-]+$/g, '')
          .trim();
        return (
          <div className="space-y-0.5 max-w-[200px]">
            <span className="text-xs uppercase font-medium text-[#788096]">{r.workMode}</span>
            {r.checkInDistanceMeters != null && (
              <p className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#635BDB]">
                <MapPin className="h-3 w-3" /> {Math.round(r.checkInDistanceMeters)}m from office
              </p>
            )}
            {cleanNote && (
              <p className="text-[11px] text-[#788096] truncate" title={cleanNote}>
                {cleanNote}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    ...(canManageAttendance
      ? [
          {
            key: 'actions',
            header: 'Actions',
            className: 'text-right w-20',
            render: (r: TeamAttendanceRecord) => (
              <button
                type="button"
                onClick={() => openEditAttendance(r)}
                className="rounded-lg p-1.5 text-[#788096] hover:bg-[#F1F0FE] hover:text-[#635BDB] transition"
                title="Edit attendance record"
                aria-label="Edit attendance record"
              >
                <Pencil className="h-4 w-4" />
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance & Leave Management"
        description={
          showPersonalAttendance
            ? 'Daily check-in/check-out, team availability, leave balances, and manager approvals.'
            : 'Monitor employee attendance logs, review leave requests, and configure organization leave policies.'
        }
        actions={
          showPersonalAttendance ? (
            <button type="button" onClick={() => setLeaveOpen(true)} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> Apply Leave
            </button>
          ) : undefined
        }
      />

      {/* Check-in / Check-out Hero Bar (employees only) */}
      {showPersonalAttendance && (
      <div className="erp-card p-5 space-y-3 bg-gradient-to-r from-[#F1F0FE]/60 to-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[#20243A]">Today&rsquo;s Attendance ({new Date().toLocaleDateString()})</p>
              {isHeroWorking && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#16A34A]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A] animate-pulse" />
                  Working • <span className="font-mono">{heroLiveTimer}</span>
                </span>
              )}
              {todayRec?.checkInDistanceMeters != null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F0FE] px-2 py-0.5 text-[11px] font-medium text-[#635BDB]">
                  <MapPin className="h-3 w-3" /> {Math.round(todayRec.checkInDistanceMeters)}m from office
                </span>
              )}
            </div>
            <p className="text-xs text-[#788096]">
              {todayRec?.checkInAt
                ? `Checked in at ${formatDateTime(todayRec.checkInAt)}${todayRec.checkOutAt ? ` • Checked out at ${formatDateTime(todayRec.checkOutAt)} (${(todayRec.workedMinutes / 60).toFixed(1)}h)` : ' • Currently working'}`
                : workMode === 'office' && geofenceActive
                  ? `Office check-in verifies your location within ${user?.organization?.officeRadiusMeters ?? 200}m of ${user?.organization?.officeLocationLabel || 'the office'}.`
                  : 'You have not checked in yet today.'}
            </p>
            <p className="text-[11px] text-[#788096]">
              Forgot to check out? Open shifts are automatically checked out at shift end (11:55 PM IST).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {!todayRec?.checkInAt && (
              <>
                <select
                  className="erp-input w-40 py-2 text-xs"
                  value={workMode}
                  disabled={allowedModes.length === 1}
                  onChange={(e) => {
                    setWorkMode(e.target.value as typeof workMode);
                    setGeofenceError(null);
                  }}
                >
                  {allowedModes.includes('office') && <option value="office">Office</option>}
                  {allowedModes.includes('wfh') && (
                    <option value="wfh">
                      {hasApprovedWfhToday ? 'Work From Home (Approved)' : 'Work From Home'}
                    </option>
                  )}
                  {allowedModes.includes('remote') && <option value="remote">Remote</option>}
                </select>
                {needsRemoteNote && (
                  <input
                    type="text"
                    aria-label="Reason for WFH or Remote"
                    className="erp-input w-52 py-2 text-xs"
                    placeholder={workMode === 'wfh' ? 'WFH reason (required)...' : 'Remote reason (required)...'}
                    value={checkInNote}
                    onChange={(e) => setCheckInNote(e.target.value)}
                  />
                )}
                <button
                  type="button"
                  onClick={() => checkInMutation.mutate(workMode)}
                  disabled={checkInMutation.isPending || locating || (needsRemoteNote && !checkInNote.trim())}
                  className="erp-btn-primary"
                  title={needsRemoteNote && !checkInNote.trim() ? 'Please enter a short reason first' : undefined}
                >
                  <LogIn className="h-4 w-4" />
                  {locating ? 'Locating...' : checkInMutation.isPending ? 'Checking in...' : 'Check In'}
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

        {geofenceError && !todayRec?.checkInAt && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <span>{geofenceError}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {allowedModes.includes('wfh') ? (
                <button
                  type="button"
                  onClick={() => {
                    setWorkMode('wfh');
                    setGeofenceError(null);
                  }}
                  className="erp-btn-secondary py-1 px-2.5 text-xs bg-white"
                >
                  Switch to WFH
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => selectTab('wfh')}
                  className="erp-btn-secondary py-1 px-2.5 text-xs bg-white"
                >
                  Request WFH
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      )}

      {showPersonalAttendance && <MyWeeklyTargetCard />}

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard label="Present Today" value={stats.presentCount} icon={<UserCheck className="h-5 w-5" />} accent="success" />
          <StatCard label="Currently Working" value={stats.currentlyWorkingCount} icon={<Clock className="h-5 w-5" />} accent="primary" />
          <StatCard label="On Leave" value={stats.onLeaveCount} icon={<CalendarOff className="h-5 w-5" />} accent="secondary" />
          <StatCard label="Late Arrivals" value={stats.lateCount} icon={<Clock className="h-5 w-5" />} accent="warning" />
          <StatCard label="Attendance Rate" value={`${stats.attendanceRate}%`} icon={<Users className="h-5 w-5" />} accent="teal" />
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {showPersonalAttendance && (
          <button
            type="button"
            onClick={() => selectTab('attendance')}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'attendance' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200 hover:text-[#20243A]'}`}
          >
            My Attendance History
          </button>
        )}
        {canViewTeamAttendance && (
          <button
            type="button"
            onClick={() => selectTab('team')}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'team' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200 hover:text-[#20243A]'}`}
          >
            Team Attendance Logs
          </button>
        )}
        {canViewTeamAttendance && (
          <button
            type="button"
            onClick={() => selectTab('targets')}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'targets' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200 hover:text-[#20243A]'}`}
          >
            Weekly Targets
          </button>
        )}
        <button
          type="button"
          onClick={() => selectTab('wfh')}
          className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'wfh' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200 hover:text-[#20243A]'}`}
        >
          WFH &amp; Mode Summary
        </button>
        <button
          type="button"
          onClick={() => selectTab('leave')}
          className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'leave' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200 hover:text-[#20243A]'}`}
        >
          {showPersonalAttendance ? 'Leave Balances & Requests' : 'Leave Requests'}
        </button>
        {canManageLeave && (
          <button
            type="button"
            onClick={() => selectTab('policy')}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === 'policy' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200 hover:text-[#20243A]'}`}
          >
            Leave Policy &amp; Quotas
          </button>
        )}
      </div>

      {tab === 'attendance' && showPersonalAttendance && (
        <div className="erp-card divide-y divide-slate-100">
          {(myAttQuery.data?.items ?? []).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
              <div>
                <p className="font-semibold text-[#20243A]">{formatDate(r.attendanceDate)}</p>
                <p className="text-xs text-[#788096] flex flex-wrap items-center gap-1.5">
                  <span>
                    In: {r.checkInAt ? new Date(r.checkInAt).toLocaleTimeString() : '—'} • Out:{' '}
                    {r.checkOutAt ? new Date(r.checkOutAt).toLocaleTimeString() : '—'} • Mode: {r.workMode.toUpperCase()}
                  </span>
                  {r.notes?.includes('Auto checked-out at shift end') && (
                    <span
                      className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[10px] font-semibold text-amber-700"
                      title={r.notes}
                    >
                      Auto Check-out
                    </span>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {r.checkInDistanceMeters != null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F0FE] px-2 py-0.5 text-[11px] font-medium text-[#635BDB]">
                    <MapPin className="h-3 w-3" /> {Math.round(r.checkInDistanceMeters)}m from office
                  </span>
                )}
                <span className="text-xs font-semibold text-[#20243A]">{(r.workedMinutes / 60).toFixed(1)}h</span>
                <StatusBadge status={r.status} />
              </div>
            </div>
          ))}
          {(myAttQuery.data?.items ?? []).length === 0 && (
            <p className="p-8 text-center text-sm text-[#788096]">No attendance records yet.</p>
          )}
        </div>
      )}

      {tab === 'team' && canViewTeamAttendance && (
        <DataTable
          columns={teamColumns}
          data={teamAttQuery.data?.items ?? []}
          rowKey={(r) => r.id}
          isLoading={teamAttQuery.isLoading}
          pagination={teamAttQuery.data?.meta}
          onPageChange={setTeamPage}
          emptyTitle="No attendance records found"
          emptyDescription="Try adjusting the employee, department, date range, or status filters."
          toolbar={
            <div className="space-y-2.5 w-full">
              <div className="flex flex-wrap items-center gap-2">
                <EmployeeSelector
                  value={teamEmployeeId}
                  onChange={(v) => { setTeamEmployeeId(v); setTeamPage(1); }}
                  placeholder="All Employees"
                  className="w-auto min-w-[170px] py-1.5 text-xs"
                />
                <DepartmentSelector
                  value={teamDepartmentId}
                  onChange={(v) => { setTeamDepartmentId(v); setTeamPage(1); }}
                  placeholder="All Departments"
                  className="w-auto min-w-[160px] py-1.5 text-xs"
                />
                <FilterDropdown
                  label="Status"
                  value={teamStatus}
                  onChange={(v) => { setTeamStatus(v); setTeamPage(1); }}
                  options={[
                    { label: 'Present', value: 'present' },
                    { label: 'Late', value: 'late' },
                    { label: 'Half Day', value: 'half_day' },
                    { label: 'Absent', value: 'absent' },
                    { label: 'On Leave', value: 'on_leave' },
                    { label: 'WFH', value: 'wfh' },
                  ]}
                />
                <FilterDropdown
                  label="Mode"
                  value={teamWorkMode}
                  onChange={(v) => { setTeamWorkMode(v); setTeamPage(1); }}
                  options={[
                    { label: 'Office', value: 'office' },
                    { label: 'WFH', value: 'wfh' },
                    { label: 'Remote', value: 'remote' },
                  ]}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  aria-label="Start Date"
                  className="erp-input w-auto py-1.5 text-xs"
                  value={teamStartDate}
                  onChange={(e) => { setTeamStartDate(e.target.value); setTeamPage(1); }}
                />
                <span className="text-xs text-[#788096]">to</span>
                <input
                  type="date"
                  aria-label="End Date"
                  className="erp-input w-auto py-1.5 text-xs"
                  value={teamEndDate}
                  onChange={(e) => { setTeamEndDate(e.target.value); setTeamPage(1); }}
                />
                <button type="button" onClick={() => setDatePreset('today')} className="erp-btn-secondary py-1.5 px-2.5 text-xs">
                  Today
                </button>
                <button type="button" onClick={() => setDatePreset('week')} className="erp-btn-secondary py-1.5 px-2.5 text-xs">
                  Last 7d
                </button>
                <button type="button" onClick={() => setDatePreset('month')} className="erp-btn-secondary py-1.5 px-2.5 text-xs">
                  This Month
                </button>
                {(teamEmployeeId || teamDepartmentId || teamStartDate || teamEndDate || teamStatus || teamWorkMode) && (
                  <button type="button" onClick={clearTeamFilters} className="erp-btn-secondary py-1.5 px-2.5 text-xs">
                    <RotateCcw className="h-3.5 w-3.5" /> Clear
                  </button>
                )}
                {canManageAttendance && (
                  <button
                    type="button"
                    onClick={openMarkAttendance}
                    className="erp-btn-primary py-1.5 px-3 text-xs ml-auto"
                  >
                    <Plus className="h-3.5 w-3.5" /> Mark Attendance
                  </button>
                )}
              </div>
            </div>
          }
        />
      )}

      {tab === 'targets' && canViewTeamAttendance && <WeeklyTargetsPanel />}

      {tab === 'wfh' && <WfhAndModePanel />}

      {tab === 'leave' && (
        <div className="space-y-6">
          {showPersonalAttendance && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {(balancesQuery.data ?? []).map((b) => (
                <div key={b.id} className="erp-card p-4 space-y-1">
                  <p className="text-xs font-semibold text-[#788096]">{b.leaveType?.name}</p>
                  <p className="text-2xl font-bold text-[#20243A]">{b.remainingDays} <span className="text-xs font-normal text-[#788096]">days left</span></p>
                  <p className="text-[11px] text-[#788096]">Used {b.usedDays} of {b.allocatedDays}</p>
                </div>
              ))}
            </div>
          )}

          <div className="erp-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-slate-50/50">
              <h3 className="text-sm font-semibold text-[#20243A]">
                {hasPermission('leave.approve') ? 'Organization Leave Requests' : 'My Leave Requests'}
              </h3>
              <FilterDropdown
                label="Status"
                value={leaveStatusFilter}
                onChange={setLeaveStatusFilter}
                options={[
                  { label: 'Pending', value: 'pending' },
                  { label: 'Approved', value: 'approved' },
                  { label: 'Rejected', value: 'rejected' },
                ]}
              />
            </div>
            <div className="divide-y divide-slate-100">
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
        </div>
      )}

      {tab === 'policy' && canManageLeave && <LeavePolicyPanel />}

      {/* HR/Admin Edit & Mark Attendance Modal */}
      <FormDialog
        open={attModalOpen}
        onClose={() => setAttModalOpen(false)}
        title={
          editingAttRecord
            ? `Edit Attendance — ${editingAttRecord.employee ? `${editingAttRecord.employee.firstName} ${editingAttRecord.employee.lastName}` : ''}`
            : 'Mark Employee Attendance'
        }
        description={
          editingAttRecord
            ? `Adjust check-in/out times, status, work mode, or notes for ${formatDate(editingAttRecord.attendanceDate)}.`
            : 'Create or update an attendance record for an employee on a specific date.'
        }
        maxWidth="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveAttendanceMutation.mutate();
          }}
          className="space-y-4"
        >
          {!editingAttRecord && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="erp-label">Employee *</label>
                <EmployeeSelector value={attEmployeeId} onChange={setAttEmployeeId} placeholder="Select employee" />
              </div>
              <div>
                <label className="erp-label">Date *</label>
                <input
                  required
                  type="date"
                  className="erp-input"
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">Check-In Time</label>
              <input
                type="time"
                className="erp-input"
                value={attCheckInTime}
                onChange={(e) => setAttCheckInTime(e.target.value)}
              />
            </div>
            <div>
              <label className="erp-label">Check-Out Time</label>
              <input
                type="time"
                className="erp-input"
                value={attCheckOutTime}
                onChange={(e) => setAttCheckOutTime(e.target.value)}
              />
            </div>
            <div>
              <label className="erp-label">Status *</label>
              <select
                required
                className="erp-input"
                value={attStatus}
                onChange={(e) => setAttStatus(e.target.value as typeof attStatus)}
              >
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="half_day">Half Day</option>
                <option value="wfh">WFH</option>
                <option value="on_leave">On Leave</option>
                <option value="absent">Absent</option>
              </select>
            </div>
            <div>
              <label className="erp-label">Work Mode *</label>
              <select
                required
                className="erp-input"
                value={attWorkMode}
                onChange={(e) => setAttWorkMode(e.target.value as typeof attWorkMode)}
              >
                <option value="office">Office</option>
                <option value="wfh">Work From Home</option>
                <option value="remote">Remote</option>
              </select>
            </div>
          </div>

          <div>
            <label className="erp-label">Notes</label>
            <textarea
              rows={2}
              className="erp-input"
              placeholder="Optional reason for adjustment (e.g. Forgot to check out)"
              value={attNotes}
              onChange={(e) => setAttNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAttModalOpen(false)} className="erp-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveAttendanceMutation.isPending || (!editingAttRecord && !attEmployeeId)}
              className="erp-btn-primary"
            >
              <Save className="h-4 w-4" />
              {saveAttendanceMutation.isPending ? 'Saving...' : 'Save Attendance'}
            </button>
          </div>
        </form>
      </FormDialog>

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
              {(leaveTypesQuery.data ?? [])
                .filter((lt) => lt.isActive !== false)
                .map((lt) => (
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
