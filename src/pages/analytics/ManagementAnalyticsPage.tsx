import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FolderKanban,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { getApiErrorMessage } from '@/lib/utils';

export const ManagementAnalyticsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();

  const overviewQuery = useQuery({
    queryKey: ['management-dashboard', 'overview'],
    queryFn: async () =>
      unwrap<{
        summaryCards: {
          totalEmployees: number;
          presentToday: number;
          attendanceRate: number;
          activeProjects: number;
          completedTasks: number;
          pendingTasks: number;
          overdueTasks: number;
          overloadedEmployees: number;
          pendingApprovals: number;
          activeAlerts: number;
          activeAutomationRules: number;
        };
        departmentWorkloads: Array<{
          departmentId: string;
          name: string;
          employeeCount: number;
          activeTasks: number;
          overloadedCount: number;
        }>;
      }>(await api.get('/management-dashboard/overview')),
  });

  const handleExport = async () => {
    try {
      const res = await api.get('/management-dashboard/export/csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'management-analytics.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: 'Export failed', description: getApiErrorMessage(err), variant: 'error' });
    }
  };

  if (overviewQuery.isLoading || !overviewQuery.data) return <LoadingSkeleton rows={6} />;

  const c = overviewQuery.data.summaryCards;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Management Intelligence Dashboard"
        description="Executive view of people, workload, project progress, operational alerts, and automation."
        actions={
          hasPermission('analytics.export') && (
            <button type="button" onClick={handleExport} className="erp-btn-secondary">
              <Download className="h-4 w-4" /> Export CSV
            </button>
          )
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Employees" value={c.totalEmployees} icon={<Users className="h-5 w-5" />} accent="primary" />
        <StatCard label="Present Today" value={`${c.presentToday} (${c.attendanceRate}%)`} icon={<UserCheck className="h-5 w-5" />} accent="success" />
        <StatCard label="Active Projects" value={c.activeProjects} icon={<FolderKanban className="h-5 w-5" />} accent="secondary" />
        <StatCard label="Completed Tasks" value={c.completedTasks} icon={<CheckCircle2 className="h-5 w-5" />} accent="teal" />
        <StatCard label="Overdue Tasks" value={c.overdueTasks} icon={<AlertTriangle className="h-5 w-5" />} accent="danger" />
        <StatCard label="Overloaded Staff" value={c.overloadedEmployees} icon={<Users className="h-5 w-5" />} accent="warning" />
        <StatCard label="Pending Approvals" value={c.pendingApprovals} icon={<ClipboardCheck className="h-5 w-5" />} accent="primary" />
        <StatCard label="Alerts / Rules" value={`${c.activeAlerts} / ${c.activeAutomationRules}`} icon={<Zap className="h-5 w-5" />} accent="teal" />
      </div>

      <div className="erp-card p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#20243A] flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#635BDB]" /> Department Active Tasks &amp; Headcount
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overviewQuery.data.departmentWorkloads}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#788096' }} />
              <YAxis tick={{ fontSize: 12, fill: '#788096' }} />
              <Tooltip />
              <Bar dataKey="employeeCount" name="Employees" fill="#3985E8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="activeTasks" name="Active Tasks" fill="#635BDB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
