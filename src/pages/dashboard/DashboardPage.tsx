import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarOff,
  Check,
  CheckSquare,
  Clock,
  Home,
  Mail,
  Plus,
  Target,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, unwrap } from '@/lib/api';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatCardSkeleton } from '@/components/common/LoadingSkeleton';
import { UserAvatar } from '@/components/common/UserAvatar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import { AttendanceQuickCard } from '@/components/attendance/AttendanceQuickCard';
import { MyWeeklyTargetCard } from '@/components/attendance/MyWeeklyTargetCard';
import { QuickCreateTask } from '@/components/tasks/QuickCreateTask';
import { TaskDetailDrawer } from '@/components/tasks/TaskDetailDrawer';
import { TaskPriorityBadge, TaskStatusBadge } from '@/components/projects/ProjectBadges';
import { isModuleEnabled } from '@/config/modules';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import type { ActivityLogItem, Employee, NotificationItem, PaginatedResponse } from '@/types/erp';
import type { TaskItem } from '@/types/level2';

type DashboardTab = 'admin' | 'hr' | 'employee';

export const DashboardPage: React.FC = () => {
  const { user, hasRole, hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = Boolean(user?.isSuperAdmin || hasRole('org_admin'));
  const isHr = hasRole('hr_admin');
  const hasEmployeeProfile = Boolean(user?.employee?.id);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const availableTabs: Array<{ key: DashboardTab; label: string }> = [
    ...(isAdmin ? [{ key: 'admin' as const, label: 'Org Admin' }] : []),
    ...(!isAdmin && isHr ? [{ key: 'hr' as const, label: 'HR View' }] : []),
    ...(hasEmployeeProfile || (!isAdmin && !isHr) ? [{ key: 'employee' as const, label: 'My Workspace' }] : []),
  ];

  const defaultTab: DashboardTab = availableTabs[0]?.key ?? 'employee';
  const [activeTab, setActiveTab] = useState<DashboardTab>(defaultTab);

  const adminQuery = useQuery({
    queryKey: ['dashboard', 'admin'],
    enabled: activeTab === 'admin',
    queryFn: async () =>
      unwrap<{
        stats: {
          totalEmployees: number;
          activeEmployees: number;
          inactiveEmployees: number;
          totalDepartments: number;
          totalTeams: number;
        };
        recentEmployees: Employee[];
        departmentDistribution: Array<{ id: string; name: string; code: string; count: number }>;
        employeeDistribution: Array<{ type: string; count: number }>;
        recentActivities: ActivityLogItem[];
      }>(await api.get('/dashboard/admin')),
  });

  const attSummaryQuery = useQuery({
    queryKey: ['attendance', 'summary'],
    enabled: activeTab === 'admin' && isModuleEnabled('attendance') && hasPermission('attendance.view'),
    queryFn: async () =>
      unwrap<{
        stats: {
          totalActiveEmployees: number;
          presentCount: number;
          absentCount: number;
          onLeaveCount: number;
          lateCount: number;
          currentlyWorkingCount: number;
          attendanceRate: number;
        };
      }>(await api.get('/attendance/summary')),
    retry: false,
  });

  const pendingLeavesQuery = useQuery({
    queryKey: ['leave-requests', { status: 'pending' }],
    enabled: activeTab === 'admin' && isModuleEnabled('attendance') && hasPermission('leave.approve'),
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
      >(await api.get('/leave-requests', { params: { status: 'pending' } })),
    retry: false,
  });

  const pendingWfhQuery = useQuery({
    queryKey: ['wfh-requests', { status: 'pending' }],
    enabled:
      activeTab === 'admin' &&
      isModuleEnabled('attendance') &&
      (hasPermission('attendance.manage') || hasPermission('leave.approve')),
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
        }>
      >(await api.get('/wfh-requests', { params: { status: 'pending' } })),
    retry: false,
  });

  const reviewWfhMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      api.patch(`/wfh-requests/${id}/${decision}`, {}),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['wfh-requests'] });
      toast({
        title: vars.decision === 'approve' ? 'WFH approved' : 'WFH rejected',
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Action failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const weeklyTargetsQuery = useQuery({
    queryKey: ['attendance', 'weekly-targets', 'dashboard-summary'],
    enabled: activeTab === 'admin' && isModuleEnabled('attendance') && hasPermission('attendance.view'),
    queryFn: async () =>
      unwrap<{
        summary: { totalEmployees: number; achievedCount: number; pendingCount: number };
      }>(await api.get('/attendance/weekly-targets')),
    retry: false,
  });

  const overdueTasksQuery = useQuery({
    queryKey: ['tasks', 'dashboard-overdue'],
    enabled: activeTab === 'admin' && isModuleEnabled('tasks') && hasPermission('task.view'),
    queryFn: async () =>
      unwrap<PaginatedResponse<TaskItem>>(await api.get('/tasks', { params: { dueFilter: 'overdue' } })),
    retry: false,
  });

  const todayTasksQuery = useQuery({
    queryKey: ['tasks', 'dashboard-today'],
    enabled: activeTab === 'admin' && isModuleEnabled('tasks') && hasPermission('task.view'),
    queryFn: async () =>
      unwrap<PaginatedResponse<TaskItem>>(await api.get('/tasks', { params: { dueFilter: 'today' } })),
    retry: false,
  });

  const reviewLeaveMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      api.patch(`/leave-requests/${id}/${decision}`, {}),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'summary'] });
      toast({
        title: vars.decision === 'approve' ? 'Leave approved' : 'Leave rejected',
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Action failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const urgentTasks = React.useMemo(() => {
    const map = new Map<string, TaskItem & { _urgency: 'overdue' | 'today' }>();
    for (const t of overdueTasksQuery.data?.items ?? []) {
      map.set(t.id, { ...t, _urgency: 'overdue' });
    }
    for (const t of todayTasksQuery.data?.items ?? []) {
      if (!map.has(t.id)) map.set(t.id, { ...t, _urgency: 'today' });
    }
    return Array.from(map.values()).slice(0, 6);
  }, [overdueTasksQuery.data, todayTasksQuery.data]);

  const hrQuery = useQuery({
    queryKey: ['dashboard', 'hr'],
    enabled: activeTab === 'hr',
    queryFn: async () =>
      unwrap<{
        stats: {
          totalEmployees: number;
          activeEmployees: number;
          newJoinersCount: number;
          pendingInvitationsCount: number;
        };
        newJoiners: Employee[];
        pendingInvitations: Array<{ id: string; email: string; status: string; createdAt: string }>;
        departmentDistribution: Array<{ id: string; name: string; code: string; count: number }>;
        recentActivities: ActivityLogItem[];
      }>(await api.get('/dashboard/hr')),
  });

  const employeeQuery = useQuery({
    queryKey: ['dashboard', 'employee'],
    enabled: activeTab === 'employee',
    queryFn: async () =>
      unwrap<{
        employee: Employee | null;
        notifications: NotificationItem[];
      }>(await api.get('/dashboard/employee')),
  });

  const myTasksQuery = useQuery({
    queryKey: ['my-work', 'tasks', 'dashboard'],
    enabled: activeTab === 'employee' && hasEmployeeProfile && isModuleEnabled('myWork'),
    queryFn: async () => unwrap<TaskItem[]>(await api.get('/my-work/tasks')),
    retry: false,
  });

  const activeMyTasks = React.useMemo(
    () => (myTasksQuery.data ?? []).filter((t) => !t.completedAt && t.status?.category !== 'done').slice(0, 6),
    [myTasksQuery.data],
  );

  return (
    <div>
      <PageHeader
        title={`Good day, ${user?.firstName ?? 'there'}`}
        description={`${user?.organization?.name || 'Organization'} workspace overview`}
        actions={
          availableTabs.length > 1 ? (
            <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200 shadow-xs">
              {availableTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BDB]/40 ${
                    activeTab === t.key ? 'bg-[#635BDB] text-white' : 'text-[#788096] hover:text-[#20243A]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          ) : undefined
        }
      />

      {activeTab === 'employee' && hasEmployeeProfile && (
        <div className="mb-5 rounded-xl border border-[#635BDB]/15 bg-gradient-to-r from-[#F1F0FE]/80 via-white to-[#EEF6FE]/80 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
            <div className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-[#635BDB] shrink-0" />
              <span className="text-[#788096]">Department:</span>
              <span className="font-semibold text-[#20243A]">
                {employeeQuery.data?.employee?.department?.name || 'Unassigned'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5 text-[#3985E8] shrink-0" />
              <span className="text-[#788096]">Role:</span>
              <span className="font-semibold text-[#20243A]">
                {employeeQuery.data?.employee?.designation?.name || 'Member'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#14B8A6] shrink-0" />
              <span className="text-[#788096]">Reports to:</span>
              <span className="font-semibold text-[#20243A]">
                {employeeQuery.data?.employee?.reportingManager
                  ? `${employeeQuery.data.employee.reportingManager.firstName} ${employeeQuery.data.employee.reportingManager.lastName}`
                  : 'None assigned'}
              </span>
            </div>
          </div>
          <Link to="/settings" className="text-xs font-semibold text-[#635BDB] hover:underline shrink-0">
            My Profile →
          </Link>
        </div>
      )}

      {isModuleEnabled('attendance') && (
        <>
          <AttendanceQuickCard />
          <MyWeeklyTargetCard />
        </>
      )}

      {/* ADMIN DASHBOARD */}
      {activeTab === 'admin' && (
        <div className="space-y-6">
          {adminQuery.isLoading ? (
            <StatCardSkeleton count={5} />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard
                label="Active Employees"
                value={adminQuery.data?.stats.activeEmployees ?? 0}
                icon={<Users className="h-5 w-5" />}
                accent="primary"
              />
              <StatCard
                label="Present Today"
                value={attSummaryQuery.data?.stats.presentCount ?? 0}
                icon={<UserCheck className="h-5 w-5" />}
                accent="success"
              />
              <StatCard
                label="On Leave Today"
                value={attSummaryQuery.data?.stats.onLeaveCount ?? 0}
                icon={<CalendarOff className="h-5 w-5" />}
                accent="secondary"
              />
              <StatCard
                label="Pending Leaves"
                value={(pendingLeavesQuery.data ?? []).length}
                icon={<Clock className="h-5 w-5" />}
                accent={(pendingLeavesQuery.data ?? []).length > 0 ? 'warning' : 'teal'}
              />
              <StatCard
                label="Weekly Target Pending"
                value={weeklyTargetsQuery.data?.summary.pendingCount ?? 0}
                icon={<Target className="h-5 w-5" />}
                accent={(weeklyTargetsQuery.data?.summary.pendingCount ?? 0) > 0 ? 'warning' : 'success'}
              />
            </div>
          )}

          {/* Daily Quick Actions */}
          <div className="erp-card p-5">
            <h2 className="text-sm font-semibold text-[#20243A] mb-3.5">Quick Actions</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {isModuleEnabled('tasks') && hasPermission('task.create') && (
                <button
                  type="button"
                  onClick={() => setQuickTaskOpen(true)}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left hover:border-[#635BDB] hover:bg-[#F1F0FE]/40 transition"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F1F0FE] text-[#635BDB]">
                    <Plus className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-[#20243A]">Assign Task</span>
                </button>
              )}
              {hasPermission('employees:create') && (
                <Link
                  to="/employees?action=add"
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-[#3985E8] hover:bg-[#EEF6FE]/40 transition"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF6FE] text-[#3985E8]">
                    <UserPlus className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-[#20243A]">Add Employee</span>
                </Link>
              )}
              {isModuleEnabled('attendance') && hasPermission('attendance.view') && (
                <Link
                  to="/attendance?tab=team"
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-[#14B8A6] hover:bg-[#ECFDFB]/40 transition"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ECFDFB] text-[#14B8A6]">
                    <CalendarCheck className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-[#20243A]">Attendance Logs</span>
                </Link>
              )}
              {isModuleEnabled('attendance') && hasPermission('attendance.view') && (
                <Link
                  to="/attendance?tab=targets"
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-[#635BDB] hover:bg-[#F1F0FE]/40 transition"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F1F0FE] text-[#635BDB]">
                    <Target className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-[#20243A]">Weekly Targets</span>
                </Link>
              )}
            </div>
          </div>

          {/* Action Required Today: Pending Leaves + Pending WFH + Overdue/Due-Today Tasks */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Pending Leave Approvals */}
            <div className="erp-card p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#20243A] flex items-center gap-2">
                  <CalendarOff className="h-4 w-4 text-[#F59E0B]" />
                  Pending Leaves ({(pendingLeavesQuery.data ?? []).length})
                </h2>
                <Link to="/attendance?tab=leave" className="text-xs font-medium text-[#635BDB] hover:underline">
                  View all
                </Link>
              </div>
              <div className="space-y-2.5 flex-1">
                {(pendingLeavesQuery.data ?? []).slice(0, 5).map((lr) => (
                  <div
                    key={lr.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#20243A] truncate">
                        {lr.employee ? `${lr.employee.firstName} ${lr.employee.lastName}` : 'Employee'} •{' '}
                        <span className="text-[#635BDB]">{lr.leaveType?.name} ({lr.totalDays}d)</span>
                      </p>
                      <p className="text-[#788096] mt-0.5 truncate">
                        {formatDate(lr.startDate)} → {formatDate(lr.endDate)} • {lr.reason}
                      </p>
                    </div>
                    {hasPermission('leave.approve') && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={reviewLeaveMutation.isPending}
                          onClick={() => reviewLeaveMutation.mutate({ id: lr.id, decision: 'approve' })}
                          className="erp-btn-secondary py-1 px-2 text-xs text-[#16A34A] hover:bg-emerald-50"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={reviewLeaveMutation.isPending}
                          onClick={() => reviewLeaveMutation.mutate({ id: lr.id, decision: 'reject' })}
                          className="erp-btn-secondary py-1 px-2 text-xs text-[#EF4444] hover:bg-red-50"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {(pendingLeavesQuery.data ?? []).length === 0 && (
                  <p className="py-6 text-center text-xs text-[#788096]">
                    All caught up — no pending leave requests.
                  </p>
                )}
              </div>
            </div>

            {/* Pending WFH Approvals */}
            <div className="erp-card p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#20243A] flex items-center gap-2">
                  <Home className="h-4 w-4 text-[#3985E8]" />
                  Pending WFH ({(pendingWfhQuery.data ?? []).length})
                </h2>
                <Link to="/attendance?tab=wfh" className="text-xs font-medium text-[#635BDB] hover:underline">
                  View all
                </Link>
              </div>
              <div className="space-y-2.5 flex-1">
                {(pendingWfhQuery.data ?? []).slice(0, 5).map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#20243A] truncate">
                        {req.employee ? `${req.employee.firstName} ${req.employee.lastName}` : 'Employee'} •{' '}
                        <span className="text-[#3985E8]">{req.totalDays}d WFH</span>
                      </p>
                      <p className="text-[#788096] mt-0.5 truncate">
                        {formatDate(req.startDate)} → {formatDate(req.endDate)} • {req.reason}
                      </p>
                    </div>
                    {(hasPermission('attendance.manage') || hasPermission('leave.approve')) && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={reviewWfhMutation.isPending}
                          onClick={() => reviewWfhMutation.mutate({ id: req.id, decision: 'approve' })}
                          className="erp-btn-secondary py-1 px-2 text-xs text-[#16A34A] hover:bg-emerald-50"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={reviewWfhMutation.isPending}
                          onClick={() => reviewWfhMutation.mutate({ id: req.id, decision: 'reject' })}
                          className="erp-btn-secondary py-1 px-2 text-xs text-[#EF4444] hover:bg-red-50"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {(pendingWfhQuery.data ?? []).length === 0 && (
                  <p className="py-6 text-center text-xs text-[#788096]">
                    All caught up — no pending WFH requests.
                  </p>
                )}
              </div>
            </div>

            {/* Overdue & Due-Today Tasks */}
            <div className="erp-card p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#20243A] flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-[#EF4444]" />
                  Overdue &amp; Due Today ({urgentTasks.length})
                </h2>
                <Link to="/tasks" className="text-xs font-medium text-[#635BDB] hover:underline">
                  All tasks
                </Link>
              </div>
              <div className="space-y-2 flex-1">
                {urgentTasks.map((t) => (
                  <Link
                    key={t.id}
                    to={`/tasks/${t.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#20243A] truncate">
                        <span className="text-[#635BDB] mr-1.5">{t.taskKey}</span>
                        {t.title}
                      </p>
                      <p className="text-[11px] text-[#788096] mt-0.5 truncate">
                        {t.primaryAssignee
                          ? `${t.primaryAssignee.firstName} ${t.primaryAssignee.lastName}`
                          : 'Unassigned'}{' '}
                        • Due {formatDate(t.dueDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          t._urgency === 'overdue'
                            ? 'bg-red-50 text-[#EF4444]'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {t._urgency === 'overdue' ? 'Overdue' : 'Today'}
                      </span>
                      <TaskPriorityBadge priority={t.priority} />
                    </div>
                  </Link>
                ))}
                {urgentTasks.length === 0 && (
                  <p className="py-6 text-center text-xs text-[#788096] flex items-center justify-center gap-1.5">
                    <CheckSquare className="h-4 w-4 text-[#16A34A]" /> No overdue or due-today tasks.
                  </p>
                )}
              </div>
            </div>
          </div>

          <QuickCreateTask open={quickTaskOpen} onClose={() => setQuickTaskOpen(false)} />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Department Distribution */}
            <div className="erp-card p-5">
              <h2 className="text-sm font-semibold text-[#20243A] mb-4">Department Distribution</h2>
              <div className="space-y-3">
                {(adminQuery.data?.departmentDistribution ?? []).map((dept) => {
                  const total = Math.max(1, adminQuery.data?.stats.totalEmployees ?? 1);
                  const pct = Math.round((dept.count / total) * 100);
                  return (
                    <div key={dept.id}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-[#20243A]">{dept.name}</span>
                        <span className="text-[#788096]">{dept.count} ({pct}%)</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#635BDB] to-[#3985E8]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
                {(adminQuery.data?.departmentDistribution ?? []).length === 0 && (
                  <p className="text-xs text-[#788096]">No departments created yet.</p>
                )}
              </div>
            </div>

            {/* Recently Added Employees */}
            <div className="erp-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#20243A]">Recently Added Employees</h2>
                <Link to="/employees" className="text-xs font-medium text-[#635BDB] hover:underline">View all</Link>
              </div>
              <div className="space-y-3">
                {(adminQuery.data?.recentEmployees ?? []).map((emp) => (
                  <Link
                    key={emp.id}
                    to={`/employees/${emp.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl p-2 hover:bg-slate-50 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar firstName={emp.firstName} lastName={emp.lastName} src={emp.profilePhotoUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#20243A]">{emp.firstName} {emp.lastName}</p>
                        <p className="truncate text-xs text-[#788096]">{emp.designation?.name || emp.department?.name || emp.employeeCode}</p>
                      </div>
                    </div>
                    <StatusBadge status={emp.employmentStatus} />
                  </Link>
                ))}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="erp-card p-5">
              <h2 className="text-sm font-semibold text-[#20243A] mb-4">Recent Organization Activity</h2>
              <ActivityTimeline items={adminQuery.data?.recentActivities ?? []} />
            </div>
          </div>
        </div>
      )}

      {/* HR DASHBOARD */}
      {activeTab === 'hr' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Headcount" value={hrQuery.data?.stats.totalEmployees ?? 0} icon={<Users className="h-5 w-5" />} accent="primary" />
            <StatCard label="Active Staff" value={hrQuery.data?.stats.activeEmployees ?? 0} icon={<UserCheck className="h-5 w-5" />} accent="success" />
            <StatCard label="New Joiners (30d)" value={hrQuery.data?.stats.newJoinersCount ?? 0} icon={<UserPlus className="h-5 w-5" />} accent="teal" />
            <StatCard label="Pending Invitations" value={hrQuery.data?.stats.pendingInvitationsCount ?? 0} icon={<Mail className="h-5 w-5" />} accent="warning" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="erp-card p-5">
              <h2 className="text-sm font-semibold text-[#20243A] mb-4">Recent New Joiners</h2>
              <div className="space-y-3">
                {(hrQuery.data?.newJoiners ?? []).map((emp) => (
                  <Link key={emp.id} to={`/employees/${emp.id}`} className="flex items-center justify-between rounded-xl p-2 hover:bg-slate-50">
                    <div className="flex items-center gap-3">
                      <UserAvatar firstName={emp.firstName} lastName={emp.lastName} src={emp.profilePhotoUrl} size="sm" />
                      <div>
                        <p className="text-sm font-medium text-[#20243A]">{emp.firstName} {emp.lastName}</p>
                        <p className="text-xs text-[#788096]">{emp.department?.name || 'Unassigned'}</p>
                      </div>
                    </div>
                    <StatusBadge status={emp.employmentStatus} />
                  </Link>
                ))}
                {(hrQuery.data?.newJoiners ?? []).length === 0 && (
                  <p className="text-xs text-[#788096]">No new joiners in the last 30 days.</p>
                )}
              </div>
            </div>

            <div className="erp-card p-5">
              <h2 className="text-sm font-semibold text-[#20243A] mb-4">Pending Account Invitations</h2>
              <div className="space-y-2.5">
                {(hrQuery.data?.pendingInvitations ?? []).map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
                    <span className="text-sm font-medium text-[#20243A]">{inv.email}</span>
                    <StatusBadge status={inv.status} />
                  </div>
                ))}
                {(hrQuery.data?.pendingInvitations ?? []).length === 0 && (
                  <p className="text-xs text-[#788096]">No pending invitations.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EMPLOYEE DASHBOARD */}
      {activeTab === 'employee' && (
        <div className="space-y-6">
          {/* My Tasks Quick Card */}
          {hasEmployeeProfile && isModuleEnabled('myWork') && (
            <div className="erp-card p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#20243A] flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 text-[#635BDB]" />
                  My Open Tasks ({activeMyTasks.length})
                </h3>
                <Link to="/my-work" className="text-xs font-medium text-[#635BDB] hover:underline">
                  View all in My Work
                </Link>
              </div>
              <div className="space-y-2">
                {activeMyTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTaskId(t.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 text-left hover:bg-slate-50 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#20243A] truncate">
                        <span className="text-xs font-bold text-[#635BDB] mr-1.5">{t.taskKey}</span>
                        {t.title}
                      </p>
                      <p className="text-xs text-[#788096] mt-0.5 truncate">
                        {t.project?.name ? `${t.project.name} • ` : ''}
                        {t.dueDate ? `Due ${formatDate(t.dueDate)}` : 'No due date'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <TaskPriorityBadge priority={t.priority} />
                      <TaskStatusBadge status={t.status} />
                    </div>
                  </button>
                ))}
                {!myTasksQuery.isLoading && activeMyTasks.length === 0 && (
                  <p className="py-5 text-center text-xs text-[#788096]">
                    You have no open tasks assigned right now.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="erp-card p-5">
              <h3 className="text-sm font-semibold text-[#20243A] mb-3">My Teams</h3>
              <div className="space-y-2.5">
                {(employeeQuery.data?.employee?.teams ?? []).map((t) => (
                  <Link key={t.id} to={`/teams/${t.id}`} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:bg-slate-50">
                    <div>
                      <p className="text-sm font-semibold text-[#20243A]">{t.name}</p>
                      <p className="text-xs text-[#788096]">{t.code}</p>
                    </div>
                    <StatusBadge status={t.status || 'active'} />
                  </Link>
                ))}
                {(employeeQuery.data?.employee?.teams ?? []).length === 0 && (
                  <p className="text-xs text-[#788096]">You are not assigned to any team yet.</p>
                )}
              </div>
            </div>

            <div className="erp-card p-5">
              <h3 className="text-sm font-semibold text-[#20243A] mb-3">Recent Notifications</h3>
              <div className="space-y-2.5">
                {(employeeQuery.data?.notifications ?? []).map((n) => (
                  <div key={n.id} className="rounded-xl border border-slate-100 p-3">
                    <p className="text-sm font-medium text-[#20243A]">{n.title}</p>
                    <p className="text-xs text-[#788096] mt-0.5">{n.message}</p>
                  </div>
                ))}
                {(employeeQuery.data?.notifications ?? []).length === 0 && (
                  <p className="text-xs text-[#788096]">No recent notifications.</p>
                )}
              </div>
            </div>
          </div>
          <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
        </div>
      )}
    </div>
  );
};
