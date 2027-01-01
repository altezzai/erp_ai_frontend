import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  Network,
  UsersRound,
  ShieldCheck,
  Settings,
  X,
  PanelLeftClose,
  Layers,
  FolderKanban,
  CheckSquare,
  Briefcase,
  Kanban,
  GitMerge,
  Clock,
  Calendar,
  BarChart3,
  CalendarCheck,
  Gauge,
  Target,
  FileSpreadsheet,
  Zap,
  LineChart,
  Handshake,
  DollarSign,
  FileText,
  Bot,
  Globe2,
  Shield,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { isModuleEnabled, type ModuleKey } from '@/config/modules';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  module: ModuleKey;
  permission?: string;
  anyPermissions?: string[];
  requiresEmployee?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', to: '/dashboard', module: 'dashboard', icon: <LayoutDashboard className="h-[18px] w-[18px]" />, permission: 'dashboard:view' },
      { label: 'My Work', to: '/my-work', module: 'myWork', icon: <Briefcase className="h-[18px] w-[18px]" />, requiresEmployee: true },
    ],
  },
  {
    title: 'People & HR',
    items: [
      { label: 'Employees', to: '/employees', module: 'employees', icon: <Users className="h-[18px] w-[18px]" />, permission: 'employees:view' },
      { label: 'Departments', to: '/departments', module: 'departments', icon: <Network className="h-[18px] w-[18px]" />, permission: 'departments:view' },
      { label: 'Teams', to: '/teams', module: 'teams', icon: <UsersRound className="h-[18px] w-[18px]" />, permission: 'teams:view' },
      { label: 'Attendance & Leave', to: '/attendance', module: 'attendance', icon: <CalendarCheck className="h-[18px] w-[18px]" /> },
      { label: 'Workload & Perf', to: '/workload', module: 'workload', icon: <Gauge className="h-[18px] w-[18px]" />, permission: 'workload.view' },
      { label: 'Goals & Skills', to: '/goals', module: 'goals', icon: <Target className="h-[18px] w-[18px]" /> },
      { label: 'Work Reports & 1:1s', to: '/employee-reports', module: 'employeeReports', icon: <FileSpreadsheet className="h-[18px] w-[18px]" /> },
    ],
  },
  {
    title: 'Work',
    items: [
      { label: 'Projects', to: '/projects', module: 'projects', icon: <FolderKanban className="h-[18px] w-[18px]" />, permission: 'project.view' },
      { label: 'Tasks', to: '/tasks', module: 'tasks', icon: <CheckSquare className="h-[18px] w-[18px]" />, permission: 'task.view' },
      { label: 'Time & Sheets', to: '/time-tracking', module: 'timeTracking', icon: <Clock className="h-[18px] w-[18px]" /> },
      { label: 'Boards', to: '/boards', module: 'boards', icon: <Kanban className="h-[18px] w-[18px]" />, permission: 'project.view' },
      { label: 'Workflows', to: '/workflows', module: 'workflows', icon: <GitMerge className="h-[18px] w-[18px]" />, permission: 'project.view' },
      { label: 'Calendar & Timeline', to: '/calendar', module: 'calendar', icon: <Calendar className="h-[18px] w-[18px]" />, permission: 'task.view' },
      { label: 'Agile Reports', to: '/reports', module: 'agileReports', icon: <BarChart3 className="h-[18px] w-[18px]" />, permission: 'project.view' },
      { label: 'Approvals & Ops', to: '/operations', module: 'operations', icon: <Zap className="h-[18px] w-[18px]" /> },
      { label: 'Mgmt Analytics', to: '/analytics', module: 'analytics', icon: <LineChart className="h-[18px] w-[18px]" />, permission: 'employee.intelligence.view' },
      { label: 'AI Assistant', to: '/ai-assistant', module: 'aiAssistant', icon: <Bot className="h-[18px] w-[18px]" />, permission: 'ai.use' },
      { label: 'CRM & Customers', to: '/crm', module: 'crm', icon: <Handshake className="h-[18px] w-[18px]" />, permission: 'crm.view' },
      { label: 'Client Portal', to: '/client-portal', module: 'clientPortal', icon: <Shield className="h-[18px] w-[18px]" />, permission: 'client_portal.access' },
      { label: 'Docs & Contracts', to: '/documents', module: 'documents', icon: <FileText className="h-[18px] w-[18px]" />, permission: 'documents.view' },
      { label: 'Portfolio & Capacity', to: '/portfolio', module: 'portfolio', icon: <Layers className="h-[18px] w-[18px]" />, permission: 'portfolio.view' },
      { label: 'Enterprise Hub', to: '/enterprise', module: 'enterprise', icon: <Globe2 className="h-[18px] w-[18px]" />, permission: 'branches.view' },
    ],
  },
  {
    title: 'Company & Admin',
    items: [
      { label: 'Finance & Billing', to: '/finance', module: 'finance', icon: <DollarSign className="h-[18px] w-[18px]" />, permission: 'finance.view' },
      { label: 'Organization', to: '/organization', module: 'organization', icon: <Building2 className="h-[18px] w-[18px]" />, permission: 'organization:view' },
      { label: 'Roles & Permissions', to: '/roles', module: 'roles', icon: <ShieldCheck className="h-[18px] w-[18px]" />, permission: 'roles:view' },
      {
        label: 'Trash',
        to: '/trash',
        module: 'trash',
        icon: <Trash2 className="h-[18px] w-[18px]" />,
        anyPermissions: [
          'employees:delete',
          'departments:delete',
          'teams:delete',
          'project.delete',
          'task.delete',
          'finance.manage',
          'crm.manage',
        ],
      },
      { label: 'Settings', to: '/settings', module: 'settings', icon: <Settings className="h-[18px] w-[18px]" /> },
    ],
  },
];

export const AppSidebar: React.FC<{
  mobileOpen: boolean;
  desktopOpen: boolean;
  onClose: () => void;
  onHideDesktop: () => void;
}> = ({ mobileOpen, desktopOpen, onClose, onHideDesktop }) => {
  const { user, hasPermission } = useAuth();
  const hasEmployeeProfile = Boolean(user?.employee?.id);
  const visibleSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) =>
        isModuleEnabled(item.module) &&
        (!item.requiresEmployee || hasEmployeeProfile) &&
        (!item.permission || hasPermission(item.permission)) &&
        (!item.anyPermissions || item.anyPermissions.some((p) => hasPermission(p))),
    ),
  })).filter((section) => section.items.length > 0);

  const content = (
    <div className="flex h-full w-64 flex-col bg-white border-r border-slate-200/80">
      <div className="flex h-16 shrink-0 items-center justify-between px-5 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={user?.organization?.logoUrl || '/logo.PNG'}
            alt="Altezzai"
            className="h-10 w-10 shrink-0 rounded-xl bg-white p-1 object-contain border border-slate-200"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#20243A]">Altezzai</p>
            <p className="text-[11px] font-medium text-[#788096]">Employee Management</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onHideDesktop}
          className="hidden lg:inline-flex rounded-lg p-1.5 text-[#788096] hover:bg-slate-100 hover:text-[#20243A] transition"
          title="Hide sidebar"
          aria-label="Hide sidebar"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 overflow-y-auto overscroll-contain space-y-4">
        {visibleSections.map((section, idx) => (
          <div
            key={section.title}
            className={cn('space-y-0.5', idx > 0 && 'border-t border-slate-100 pt-3.5')}
          >
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {section.title}
            </p>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-all',
                    isActive
                      ? 'bg-[#F1F0FE] text-[#635BDB] font-semibold'
                      : 'text-[#647087] hover:bg-slate-50 hover:text-[#20243A]',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[#635BDB]" />
                    )}
                    <span className={cn('shrink-0', isActive ? 'text-[#635BDB]' : 'text-slate-400')}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          'hidden lg:block h-screen shrink-0 overflow-hidden transition-[width] duration-200 ease-in-out',
          desktopOpen ? 'w-64' : 'w-0',
        )}
      >
        {content}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onClose} />
          <aside className="relative z-50 h-full max-w-[80vw]">{content}</aside>
        </div>
      )}
    </>
  );
};
