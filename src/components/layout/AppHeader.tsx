import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, HelpCircle, LogOut, Menu, PanelLeftOpen, Settings, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api, unwrap } from '@/lib/api';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { UserAvatar } from '@/components/common/UserAvatar';
import type { NotificationItem } from '@/types/erp';

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  'my-work': 'My Work',
  projects: 'Projects',
  boards: 'Agile Boards',
  tasks: 'Tasks',
  workflows: 'Workflows',
  'time-tracking': 'Time Tracking',
  calendar: 'Calendar & Timeline',
  reports: 'Agile Reports',
  attendance: 'Attendance & Leave',
  workload: 'Workload & Performance',
  goals: 'Goals & Skills',
  'employee-reports': 'Work Reports & 1:1s',
  operations: 'Approvals, Alerts & Automation',
  analytics: 'Management Analytics',
  crm: 'CRM & Customers',
  'client-portal': 'Client Portal',
  finance: 'Finance & Billing',
  documents: 'Documents & Contracts',
  portfolio: 'Portfolio & Capacity',
  'ai-assistant': 'AI Assistant',
  enterprise: 'Enterprise Hub',
  organization: 'Organization',
  employees: 'Employees',
  departments: 'Departments',
  teams: 'Teams',
  roles: 'Roles & Permissions',
  trash: 'Trash',
  settings: 'Settings',
};

export const AppHeader: React.FC<{
  desktopSidebarOpen: boolean;
  onToggleDesktopSidebar: () => void;
  onOpenMobileSidebar: () => void;
}> = ({ desktopSidebarOpen, onToggleDesktopSidebar, onOpenMobileSidebar }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen && !profileOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifOpen && notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileOpen && profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen, profileOpen]);

  const segments = location.pathname.split('/').filter(Boolean);
  const crumbs = segments.map((seg, idx) => ({
    label: ROUTE_LABELS[seg] || (seg.length > 20 ? 'Details' : seg),
    to: idx < segments.length - 1 ? `/${segments.slice(0, idx + 1).join('/')}` : undefined,
  }));

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () =>
      unwrap<{ items: NotificationItem[]; unreadCount: number }>(await api.get('/notifications')),
    refetchInterval: 60_000,
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="shrink-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 backdrop-blur px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        {!desktopSidebarOpen && (
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            className="hidden lg:inline-flex rounded-lg p-2 text-[#788096] hover:bg-slate-100 hover:text-[#20243A] transition"
            title="Show sidebar"
            aria-label="Show sidebar"
          >
            <PanelLeftOpen className="h-5 w-5" />
          </button>
        )}
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden rounded-lg p-2 text-[#788096] hover:bg-slate-100"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Breadcrumb items={crumbs.length > 0 ? crumbs : [{ label: 'Dashboard' }]} />
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            className="relative rounded-xl p-2 text-[#788096] hover:bg-slate-100 hover:text-[#20243A] transition"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            {(notifData?.unreadCount ?? 0) > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-[#EF4444]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="text-sm font-semibold text-[#20243A]">Notifications</span>
                {(notifData?.unreadCount ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllMutation.mutate()}
                    className="text-xs font-medium text-[#635BDB] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {(notifData?.items ?? []).length === 0 ? (
                  <p className="p-5 text-center text-xs text-[#788096]">You are all caught up!</p>
                ) : (
                  notifData!.items.map((n) => (
                    <div
                      key={n.id}
                      className={`px-4 py-3 text-xs ${n.isRead ? 'bg-white' : 'bg-[#F1F0FE]/40'}`}
                    >
                      <p className="font-semibold text-[#20243A]">{n.title}</p>
                      <p className="mt-0.5 text-[#788096]">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <a
          href="/api/docs"
          target="_blank"
          rel="noreferrer"
          className="rounded-xl p-2 text-[#788096] hover:bg-slate-100 hover:text-[#20243A] transition"
          title="API Documentation & Help"
          aria-label="Help"
        >
          <HelpCircle className="h-5 w-5" />
        </a>

        {/* Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 rounded-xl p-1.5 hover:bg-slate-100 transition"
          >
            <UserAvatar
              firstName={user?.firstName}
              lastName={user?.lastName}
              src={user?.avatarUrl}
              size="sm"
            />
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-[#20243A] leading-tight">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-[11px] text-[#788096] leading-tight">
                {user?.roles?.[0]?.name || 'Member'}
              </p>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white shadow-xl py-2 z-50">
              <div className="border-b border-slate-100 px-4 py-2.5">
                <p className="text-xs font-semibold text-[#20243A] truncate">{user?.email}</p>
                <p className="text-[11px] text-[#788096]">{user?.organization?.name}</p>
              </div>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#20243A] hover:bg-slate-50"
              >
                <UserIcon className="h-4 w-4 text-[#788096]" /> My Profile
              </Link>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#20243A] hover:bg-slate-50"
              >
                <Settings className="h-4 w-4 text-[#788096]" /> Account Settings
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-[#EF4444] hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
