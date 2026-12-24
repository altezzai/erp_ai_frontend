import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/components/common/ToastNotification';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/auth/LoginPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { ActivateAccountPage } from '@/pages/auth/ActivateAccountPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { OrganizationPage } from '@/pages/organization/OrganizationPage';
import { DepartmentsPage } from '@/pages/departments/DepartmentsPage';
import { DepartmentDetailPage } from '@/pages/departments/DepartmentDetailPage';
import { EmployeesPage } from '@/pages/employees/EmployeesPage';
import { EmployeeDetailPage } from '@/pages/employees/EmployeeDetailPage';
import { TeamsPage } from '@/pages/teams/TeamsPage';
import { TeamDetailPage } from '@/pages/teams/TeamDetailPage';
import { RolesPage } from '@/pages/roles/RolesPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { ProjectsPage } from '@/pages/projects/ProjectsPage';
import { ProjectDetailPage } from '@/pages/projects/ProjectDetailPage';
import { TasksPage } from '@/pages/tasks/TasksPage';
import { MyWorkPage } from '@/pages/my-work/MyWorkPage';
import { BoardsPage } from '@/pages/boards/BoardsPage';
import { BoardDetailPage } from '@/pages/boards/BoardDetailPage';
import { WorkflowsPage } from '@/pages/workflows/WorkflowsPage';
import { TimeTrackingPage } from '@/pages/time-tracking/TimeTrackingPage';
import { CalendarTimelinePage } from '@/pages/calendar/CalendarTimelinePage';
import { AgileReportsPage } from '@/pages/reports/AgileReportsPage';
import { AttendanceLeavePage } from '@/pages/attendance/AttendanceLeavePage';
import { WorkloadPerformancePage } from '@/pages/workload/WorkloadPerformancePage';
import { ManagementAnalyticsPage } from '@/pages/analytics/ManagementAnalyticsPage';
import { GoalsSkillsPage } from '@/pages/goals/GoalsSkillsPage';
import { ReportsFeedbackPage } from '@/pages/reports/ReportsFeedbackPage';
import { ApprovalsAlertsAutomationPage } from '@/pages/automation/ApprovalsAlertsAutomationPage';

// Level 5 route-based code splitting
const CrmCustomersPage = lazy(() => import('@/pages/crm/CrmCustomersPage').then((m) => ({ default: m.CrmCustomersPage })));
const ClientPortalPage = lazy(() => import('@/pages/client-portal/ClientPortalPage').then((m) => ({ default: m.ClientPortalPage })));
const FinanceBillingPage = lazy(() => import('@/pages/finance/FinanceBillingPage').then((m) => ({ default: m.FinanceBillingPage })));
const DocumentsContractsPage = lazy(() => import('@/pages/documents/DocumentsContractsPage').then((m) => ({ default: m.DocumentsContractsPage })));
const PortfolioResourcesPage = lazy(() => import('@/pages/portfolio/PortfolioResourcesPage').then((m) => ({ default: m.PortfolioResourcesPage })));
const AiAssistantPage = lazy(() => import('@/pages/ai/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage })));
const EnterpriseHubPage = lazy(() => import('@/pages/enterprise/EnterpriseHubPage').then((m) => ({ default: m.EnterpriseHubPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FC]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#635BDB] border-t-transparent" />
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

export const App: React.FC = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense
              fallback={
                <div className="min-h-screen flex items-center justify-center bg-[#F7F8FC]">
                  <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#635BDB] border-t-transparent" />
                </div>
              }
            >
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/activate-account" element={<ActivateAccountPage />} />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="my-work" element={<MyWorkPage />} />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="projects/:id" element={<ProjectDetailPage />} />
                <Route path="boards" element={<BoardsPage />} />
                <Route path="boards/:id" element={<BoardDetailPage />} />
                <Route path="tasks" element={<TasksPage />} />
                <Route path="workflows" element={<WorkflowsPage />} />
                <Route path="time-tracking" element={<TimeTrackingPage />} />
                <Route path="calendar" element={<CalendarTimelinePage />} />
                <Route path="reports" element={<AgileReportsPage />} />
                <Route path="attendance" element={<AttendanceLeavePage />} />
                <Route path="leave" element={<Navigate to="/attendance" replace />} />
                <Route path="workload" element={<WorkloadPerformancePage />} />
                <Route path="goals" element={<GoalsSkillsPage />} />
                <Route path="employee-reports" element={<ReportsFeedbackPage />} />
                <Route path="meetings" element={<Navigate to="/employee-reports" replace />} />
                <Route path="operations" element={<ApprovalsAlertsAutomationPage />} />
                <Route path="analytics" element={<ManagementAnalyticsPage />} />
                <Route path="crm" element={<CrmCustomersPage />} />
                <Route path="customers" element={<Navigate to="/crm" replace />} />
                <Route path="client-portal" element={<ClientPortalPage />} />
                <Route path="finance" element={<FinanceBillingPage />} />
                <Route path="invoices" element={<Navigate to="/finance" replace />} />
                <Route path="documents" element={<DocumentsContractsPage />} />
                <Route path="portfolio" element={<PortfolioResourcesPage />} />
                <Route path="resources" element={<Navigate to="/portfolio" replace />} />
                <Route path="ai-assistant" element={<AiAssistantPage />} />
                <Route path="enterprise" element={<EnterpriseHubPage />} />
                <Route path="organization" element={<OrganizationPage />} />
                <Route path="departments" element={<DepartmentsPage />} />
                <Route path="departments/:id" element={<DepartmentDetailPage />} />
                <Route path="employees" element={<EmployeesPage />} />
                <Route path="employees/:id" element={<EmployeeDetailPage />} />
                <Route path="teams" element={<TeamsPage />} />
                <Route path="teams/:id" element={<TeamDetailPage />} />
                <Route path="roles" element={<RolesPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
