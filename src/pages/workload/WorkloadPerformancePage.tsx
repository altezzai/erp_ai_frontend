import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, Gauge, Users } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { UserAvatar } from '@/components/common/UserAvatar';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';

const WORKLOAD_BADGE: Record<string, string> = {
  underutilized: 'bg-sky-50 text-[#3985E8] border-sky-200',
  balanced: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  high_workload: 'bg-amber-50 text-[#F59E0B] border-amber-200',
  overloaded: 'bg-red-50 text-[#EF4444] border-red-200',
};

export const WorkloadPerformancePage: React.FC = () => {
  const workloadQuery = useQuery({
    queryKey: ['workload', 'overview'],
    queryFn: async () =>
      unwrap<{
        summary: { totalActiveEmployees: number; underutilized: number; balanced: number; high_workload: number; overloaded: number };
        employees: Array<{
          employee: { id: string; firstName: string; lastName: string; profilePhotoUrl?: string | null; department?: { name: string } | null };
          metrics: { activeTasks: number; overdueTasks: number; estimatedRemainingHours: number; loggedHours30d: number; workloadStatus: string; utilizationPercent: number };
        }>;
      }>(await api.get('/workload/overview')),
  });

  const performanceQuery = useQuery({
    queryKey: ['performance', 'overview'],
    queryFn: async () =>
      unwrap<{
        sampleSize: number;
        averagePerformanceScore: number | null;
        employees: Array<{
          employeeId: string;
          name: string;
          department: string;
          completedTasks: number;
          overdueTasks: number;
          loggedHours: number;
          performanceScore: number | null;
          insufficientData: boolean;
          goalProgress: number;
        }>;
      }>(await api.get('/performance/overview')),
  });

  if (workloadQuery.isLoading) return <LoadingSkeleton rows={6} />;

  const w = workloadQuery.data;
  const chartData = (w?.employees ?? []).slice(0, 12).map((e) => ({
    name: `${e.employee.firstName} ${e.employee.lastName.charAt(0)}.`,
    activeTasks: e.metrics.activeTasks,
    estHours: e.metrics.estimatedRemainingHours,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workload & Performance Intelligence"
        description="Transparent capacity analysis, overload detection, and explainable performance indicators."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Balanced Staff" value={w?.summary.balanced ?? 0} icon={<CheckCircle2 className="h-5 w-5" />} accent="success" />
        <StatCard label="High Workload" value={w?.summary.high_workload ?? 0} icon={<Gauge className="h-5 w-5" />} accent="warning" />
        <StatCard label="Overloaded" value={w?.summary.overloaded ?? 0} icon={<AlertTriangle className="h-5 w-5" />} accent="danger" />
        <StatCard
          label="Avg Performance"
          value={performanceQuery.data?.averagePerformanceScore != null ? `${performanceQuery.data.averagePerformanceScore}%` : 'N/A'}
          icon={<Activity className="h-5 w-5" />}
          accent="primary"
        />
      </div>

      {/* Recharts Workload Distribution */}
      <div className="erp-card p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#20243A] flex items-center gap-2">
          <Users className="h-4 w-4 text-[#635BDB]" /> Active Tasks &amp; Estimated Hours by Employee
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#788096' }} />
              <YAxis tick={{ fontSize: 12, fill: '#788096' }} />
              <Tooltip />
              <Bar dataKey="activeTasks" name="Active Tasks" fill="#635BDB" radius={[6, 6, 0, 0]} />
              <Bar dataKey="estHours" name="Est. Hours" fill="#14B8A6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Employee Workload & Performance Table */}
      <div className="erp-card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-bold text-[#20243A]">Employee Capacity &amp; Explainable Performance Breakdown</h2>
          <p className="text-xs text-[#788096]">
            Employees with fewer than 2 tasks display &ldquo;Insufficient data&rdquo; rather than a misleading score.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#788096]">
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Active Tasks</th>
                <th className="px-5 py-3">Est. Hours</th>
                <th className="px-5 py-3">Workload Status</th>
                <th className="px-5 py-3">Goals</th>
                <th className="px-5 py-3">Performance Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(w?.employees ?? []).map((row) => {
                const perf = performanceQuery.data?.employees.find((p) => p.employeeId === row.employee.id);
                return (
                  <tr key={row.employee.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar firstName={row.employee.firstName} lastName={row.employee.lastName} src={row.employee.profilePhotoUrl} size="sm" />
                        <div>
                          <p className="font-semibold text-[#20243A]">{row.employee.firstName} {row.employee.lastName}</p>
                          <p className="text-xs text-[#788096]">{row.employee.department?.name || 'Unassigned'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-medium">{row.metrics.activeTasks}</td>
                    <td className="px-5 py-3">{row.metrics.estimatedRemainingHours}h</td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${WORKLOAD_BADGE[row.metrics.workloadStatus] ?? ''}`}>
                        {row.metrics.workloadStatus.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs">{perf?.goalProgress ?? 0}%</td>
                    <td className="px-5 py-3">
                      {perf?.insufficientData || perf?.performanceScore == null ? (
                        <span className="text-xs text-[#788096]">Insufficient data</span>
                      ) : (
                        <span className="font-bold text-[#635BDB]">{perf.performanceScore}%</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
