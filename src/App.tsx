import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/components/common/ToastNotification';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { AppLayout } from '@/components/layout/AppLayout';
import { isModuleEnabled, type ModuleKey } from '@/config/modules';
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
import { TrashPage } from '@/pages/trash/TrashPage';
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

const ModuleRoute: React.FC<{ module: ModuleKey; children: React.ReactNode }> = ({
  module,
  children,
}) => {
  if (!isModuleEnabled(module)) {
    return <Navigate to="/dashboard" replace />;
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
                <Route path="my-work" element={<ModuleRoute module="myWork"><MyWorkPage /></ModuleRoute>} />
                <Route path="projects" element={<ModuleRoute module="projects"><ProjectsPage /></ModuleRoute>} />
                <Route path="projects/:id" element={<ModuleRoute module="projects"><ProjectDetailPage /></ModuleRoute>} />
                <Route path="boards" element={<ModuleRoute module="boards"><BoardsPage /></ModuleRoute>} />
                <Route path="boards/:id" element={<ModuleRoute module="boards"><BoardDetailPage /></ModuleRoute>} />
                <Route path="tasks" element={<ModuleRoute module="tasks"><TasksPage /></ModuleRoute>} />
                <Route path="tasks/:id" element={<ModuleRoute module="tasks"><TasksPage /></ModuleRoute>} />
                <Route path="workflows" element={<ModuleRoute module="workflows"><WorkflowsPage /></ModuleRoute>} />
                <Route path="time-tracking" element={<ModuleRoute module="timeTracking"><TimeTrackingPage /></ModuleRoute>} />
                <Route path="calendar" element={<ModuleRoute module="calendar"><CalendarTimelinePage /></ModuleRoute>} />
                <Route path="reports" element={<ModuleRoute module="agileReports"><AgileReportsPage /></ModuleRoute>} />
                <Route path="attendance" element={<ModuleRoute module="attendance"><AttendanceLeavePage /></ModuleRoute>} />
                <Route path="leave" element={<Navigate to="/attendance" replace />} />
                <Route path="workload" element={<ModuleRoute module="workload"><WorkloadPerformancePage /></ModuleRoute>} />
                <Route path="goals" element={<ModuleRoute module="goals"><GoalsSkillsPage /></ModuleRoute>} />
                <Route path="employee-reports" element={<ModuleRoute module="employeeReports"><ReportsFeedbackPage /></ModuleRoute>} />
                <Route path="meetings" element={<Navigate to="/employee-reports" replace />} />
                <Route path="operations" element={<ModuleRoute module="operations"><ApprovalsAlertsAutomationPage /></ModuleRoute>} />
                <Route path="analytics" element={<ModuleRoute module="analytics"><ManagementAnalyticsPage /></ModuleRoute>} />
                <Route path="crm" element={<ModuleRoute module="crm"><CrmCustomersPage /></ModuleRoute>} />
                <Route path="customers" element={<Navigate to="/crm" replace />} />
                <Route path="client-portal" element={<ModuleRoute module="clientPortal"><ClientPortalPage /></ModuleRoute>} />
                <Route path="finance" element={<ModuleRoute module="finance"><FinanceBillingPage /></ModuleRoute>} />
                <Route path="invoices" element={<Navigate to="/finance" replace />} />
                <Route path="documents" element={<ModuleRoute module="documents"><DocumentsContractsPage /></ModuleRoute>} />
                <Route path="portfolio" element={<ModuleRoute module="portfolio"><PortfolioResourcesPage /></ModuleRoute>} />
                <Route path="resources" element={<Navigate to="/portfolio" replace />} />
                <Route path="ai-assistant" element={<ModuleRoute module="aiAssistant"><AiAssistantPage /></ModuleRoute>} />
                <Route path="enterprise" element={<ModuleRoute module="enterprise"><EnterpriseHubPage /></ModuleRoute>} />
                <Route path="organization" element={<ModuleRoute module="organization"><OrganizationPage /></ModuleRoute>} />
                <Route path="departments" element={<ModuleRoute module="departments"><DepartmentsPage /></ModuleRoute>} />
                <Route path="departments/:id" element={<ModuleRoute module="departments"><DepartmentDetailPage /></ModuleRoute>} />
                <Route path="employees" element={<ModuleRoute module="employees"><EmployeesPage /></ModuleRoute>} />
                <Route path="employees/:id" element={<ModuleRoute module="employees"><EmployeeDetailPage /></ModuleRoute>} />
                <Route path="teams" element={<ModuleRoute module="teams"><TeamsPage /></ModuleRoute>} />
                <Route path="teams/:id" element={<ModuleRoute module="teams"><TeamDetailPage /></ModuleRoute>} />
                <Route path="roles" element={<ModuleRoute module="roles"><RolesPage /></ModuleRoute>} />
                <Route path="trash" element={<ModuleRoute module="trash"><TrashPage /></ModuleRoute>} />
                <Route path="settings" element={<ModuleRoute module="settings"><SettingsPage /></ModuleRoute>} />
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
