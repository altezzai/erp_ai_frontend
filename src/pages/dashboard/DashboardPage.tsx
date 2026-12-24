import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Users,
  UserCheck,
  UserX,
  Network,
  UsersRound,
  UserPlus,
  Mail,
  Sparkles,
  Briefcase,
  Building2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatCardSkeleton } from '@/components/common/LoadingSkeleton';
import { UserAvatar } from '@/components/common/UserAvatar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import type { ActivityLogItem, Employee, NotificationItem } from '@/types/erp';

type DashboardTab = 'admin' | 'hr' | 'employee';

export const DashboardPage: React.FC = () => {
  const { user, hasRole, hasPermission } = useAuth();
  const isAdmin = user?.isSuperAdmin || hasRole('org_admin');
  const isHr = hasRole('hr_admin');

  const defaultTab: DashboardTab = isAdmin ? 'admin' : isHr ? 'hr' : 'employee';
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

  return (
    <div>
      <PageHeader
        title={`Good day, ${user?.firstName ?? 'there'}`}
        description={`${user?.organization?.name || 'Organization'} workspace overview`}
        actions={
          <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200 shadow-xs">
            {(isAdmin || isHr) && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeTab === 'admin' ? 'bg-[#635BDB] text-white' : 'text-[#788096] hover:text-[#20243A]'
                }`}
              >
                Org Admin
              </button>
            )}
            {(isAdmin || isHr) && (
              <button
                type="button"
                onClick={() => setActiveTab('hr')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeTab === 'hr' ? 'bg-[#635BDB] text-white' : 'text-[#788096] hover:text-[#20243A]'
                }`}
              >
                HR View
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('employee')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === 'employee' ? 'bg-[#635BDB] text-white' : 'text-[#788096] hover:text-[#20243A]'
              }`}
            >
              My Workspace
            </button>
          </div>
        }
      />

      {/* ADMIN DASHBOARD */}
      {activeTab === 'admin' && (
        <div className="space-y-6">
          {adminQuery.isLoading ? (
            <StatCardSkeleton count={5} />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard label="Total Employees" value={adminQuery.data?.stats.totalEmployees ?? 0} icon={<Users className="h-5 w-5" />} accent="primary" />
              <StatCard label="Active Employees" value={adminQuery.data?.stats.activeEmployees ?? 0} icon={<UserCheck className="h-5 w-5" />} accent="success" />
              <StatCard label="Inactive / Leave" value={adminQuery.data?.stats.inactiveEmployees ?? 0} icon={<UserX className="h-5 w-5" />} accent="warning" />
              <StatCard label="Departments" value={adminQuery.data?.stats.totalDepartments ?? 0} icon={<Network className="h-5 w-5" />} accent="secondary" />
              <StatCard label="Teams" value={adminQuery.data?.stats.totalTeams ?? 0} icon={<UsersRound className="h-5 w-5" />} accent="teal" />
            </div>
          )}

          {/* Quick Actions */}
          <div className="erp-card p-5">
            <h2 className="text-sm font-semibold text-[#20243A] mb-3.5">Quick Actions</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {hasPermission('employees:create') && (
                <Link to="/employees?action=add" className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-[#635BDB] hover:bg-[#F1F0FE]/40 transition">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F1F0FE] text-[#635BDB]"><UserPlus className="h-4 w-4" /></div>
                  <span className="text-sm font-medium text-[#20243A]">Add Employee</span>
                </Link>
              )}
              {hasPermission('departments:create') && (
                <Link to="/departments?action=add" className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-[#3985E8] hover:bg-[#EEF6FE]/40 transition">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF6FE] text-[#3985E8]"><Network className="h-4 w-4" /></div>
                  <span className="text-sm font-medium text-[#20243A]">Create Department</span>
                </Link>
              )}
              {hasPermission('teams:create') && (
                <Link to="/teams?action=add" className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-[#14B8A6] hover:bg-[#ECFDFB]/40 transition">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ECFDFB] text-[#14B8A6]"><UsersRound className="h-4 w-4" /></div>
                  <span className="text-sm font-medium text-[#20243A]">Create Team</span>
                </Link>
              )}
              {hasPermission('users:create') && (
                <Link to="/settings?tab=invitations" className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 hover:border-[#635BDB] hover:bg-[#F1F0FE]/40 transition">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F1F0FE] text-[#635BDB]"><Mail className="h-4 w-4" /></div>
                  <span className="text-sm font-medium text-[#20243A]">Invite User</span>
                </Link>
              )}
            </div>
          </div>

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

          {/* Level 2 Extension Slot */}
          <div className="erp-card border-dashed border-slate-300 bg-gradient-to-r from-white to-[#F1F0FE]/40 p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1F0FE] text-[#635BDB]">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#20243A]">Project &amp; Task Modules Ready (Level 2)</p>
                <p className="text-xs text-[#788096]">
                  This dashboard slot is reserved for live projects, sprint velocity, and ticket queues in Level 2.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#F1F0FE] px-3 py-1 text-xs font-medium text-[#635BDB]">Coming Next</span>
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
          <div className="erp-card p-6 bg-gradient-to-r from-[#635BDB] to-[#3985E8] text-white">
            <h2 className="text-xl font-bold">Welcome to {user?.organization?.name}, {user?.firstName}!</h2>
            <p className="mt-1 text-sm text-white/85">
              Here is your personal workspace profile, reporting line, and team overview.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard
              label="Department"
              value={employeeQuery.data?.employee?.department?.name || 'Unassigned'}
              icon={<Building2 className="h-5 w-5" />}
              accent="primary"
            />
            <StatCard
              label="Designation"
              value={employeeQuery.data?.employee?.designation?.name || 'Member'}
              icon={<Briefcase className="h-5 w-5" />}
              accent="secondary"
            />
            <StatCard
              label="Reporting Manager"
              value={
                employeeQuery.data?.employee?.reportingManager
                  ? `${employeeQuery.data.employee.reportingManager.firstName} ${employeeQuery.data.employee.reportingManager.lastName}`
                  : 'None assigned'
              }
              icon={<Users className="h-5 w-5" />}
              accent="teal"
            />
          </div>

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
        </div>
      )}
    </div>
  );
};
