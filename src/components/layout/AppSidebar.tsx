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
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  permission?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: <LayoutDashboard className="h-[18px] w-[18px]" />, permission: 'dashboard:view' },
  { label: 'My Work', to: '/my-work', icon: <Briefcase className="h-[18px] w-[18px]" /> },
  { label: 'Projects', to: '/projects', icon: <FolderKanban className="h-[18px] w-[18px]" />, permission: 'project.view' },
  { label: 'Boards', to: '/boards', icon: <Kanban className="h-[18px] w-[18px]" />, permission: 'project.view' },
  { label: 'Tasks', to: '/tasks', icon: <CheckSquare className="h-[18px] w-[18px]" />, permission: 'task.view' },
  { label: 'Workflows', to: '/workflows', icon: <GitMerge className="h-[18px] w-[18px]" />, permission: 'project.view' },
  { label: 'Time & Sheets', to: '/time-tracking', icon: <Clock className="h-[18px] w-[18px]" /> },
  { label: 'Calendar & Timeline', to: '/calendar', icon: <Calendar className="h-[18px] w-[18px]" />, permission: 'task.view' },
  { label: 'Agile Reports', to: '/reports', icon: <BarChart3 className="h-[18px] w-[18px]" />, permission: 'project.view' },
  { label: 'Attendance & Leave', to: '/attendance', icon: <CalendarCheck className="h-[18px] w-[18px]" /> },
  { label: 'Workload & Perf', to: '/workload', icon: <Gauge className="h-[18px] w-[18px]" />, permission: 'workload.view' },
  { label: 'Goals & Skills', to: '/goals', icon: <Target className="h-[18px] w-[18px]" /> },
  { label: 'Work Reports & 1:1s', to: '/employee-reports', icon: <FileSpreadsheet className="h-[18px] w-[18px]" /> },
  { label: 'Approvals & Ops', to: '/operations', icon: <Zap className="h-[18px] w-[18px]" /> },
  { label: 'Mgmt Analytics', to: '/analytics', icon: <LineChart className="h-[18px] w-[18px]" />, permission: 'employee.intelligence.view' },
  { label: 'AI Assistant', to: '/ai-assistant', icon: <Bot className="h-[18px] w-[18px]" />, permission: 'ai.use' },
  { label: 'CRM & Customers', to: '/crm', icon: <Handshake className="h-[18px] w-[18px]" />, permission: 'crm.view' },
  { label: 'Client Portal', to: '/client-portal', icon: <Shield className="h-[18px] w-[18px]" />, permission: 'client_portal.access' },
  { label: 'Finance & Billing', to: '/finance', icon: <DollarSign className="h-[18px] w-[18px]" />, permission: 'finance.view' },
  { label: 'Docs & Contracts', to: '/documents', icon: <FileText className="h-[18px] w-[18px]" />, permission: 'documents.view' },
  { label: 'Portfolio & Capacity', to: '/portfolio', icon: <Layers className="h-[18px] w-[18px]" />, permission: 'portfolio.view' },
  { label: 'Enterprise Hub', to: '/enterprise', icon: <Globe2 className="h-[18px] w-[18px]" />, permission: 'branches.view' },
  { label: 'Organization', to: '/organization', icon: <Building2 className="h-[18px] w-[18px]" />, permission: 'organization:view' },
  { label: 'Employees', to: '/employees', icon: <Users className="h-[18px] w-[18px]" />, permission: 'employees:view' },
  { label: 'Departments', to: '/departments', icon: <Network className="h-[18px] w-[18px]" />, permission: 'departments:view' },
  { label: 'Teams', to: '/teams', icon: <UsersRound className="h-[18px] w-[18px]" />, permission: 'teams:view' },
  { label: 'Roles & Permissions', to: '/roles', icon: <ShieldCheck className="h-[18px] w-[18px]" />, permission: 'roles:view' },
  { label: 'Settings', to: '/settings', icon: <Settings className="h-[18px] w-[18px]" /> },
];

export const AppSidebar: React.FC<{ mobileOpen: boolean; onClose: () => void }> = ({
  mobileOpen,
  onClose,
}) => {
  const { user, hasPermission } = useAuth();
  const visibleItems = NAV_ITEMS.filter((item) => !item.permission || hasPermission(item.permission));

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/80">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          {user?.organization?.logoUrl ? (
            <img
              src={user.organization.logoUrl}
              alt={user.organization.name}
              className="h-9 w-9 rounded-xl object-cover border border-slate-200"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#635BDB] to-[#3985E8] text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#20243A]">
              {user?.organization?.name || 'Altezza ERP'}
            </p>
            <p className="text-[11px] font-medium text-[#788096]">Level 5 Enterprise AI ERP</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[#788096]">
          Workspace
        </p>
        {visibleItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onClose}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all',
                isActive
                  ? 'bg-[#F1F0FE] text-[#635BDB] shadow-xs'
                  : 'text-[#788096] hover:bg-slate-50 hover:text-[#20243A]',
              )
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-100 p-4">
        <div className="rounded-xl bg-gradient-to-br from-[#F1F0FE] to-[#EEF6FE] p-3.5">
          <p className="text-xs font-semibold text-[#20243A]">Level 5 Enterprise &amp; AI</p>
          <p className="mt-1 text-[11px] text-[#788096] leading-relaxed">
            CRM, Finance, Client Portal, Portfolios, Integrations &amp; AI Assistant active.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onClose} />
          <aside className="relative z-50 w-64 max-w-[80vw] h-full">{content}</aside>
        </div>
      )}
    </>
  );
};
