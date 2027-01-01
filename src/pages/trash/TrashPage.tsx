import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CheckSquare,
  FileText,
  FolderKanban,
  Network,
  RotateCcw,
  Trash2,
  Users,
  UsersRound,
} from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { formatInr } from '@/lib/amountToWords';
import { formatDate, formatDateTime, getApiErrorMessage } from '@/lib/utils';

type TrashTabKey = 'employees' | 'departments' | 'teams' | 'projects' | 'tasks' | 'invoices' | 'customers';

interface TrashedEmployee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  department?: { name: string } | null;
  designation?: { name: string } | null;
  deletedAt: string;
}

interface TrashedDepartment {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  status?: string;
  deletedAt: string;
}

interface TrashedTeam {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  department?: { name: string } | null;
  deletedAt: string;
}

interface TrashedProject {
  id: string;
  name: string;
  projectKey: string;
  status?: string;
  priority?: string;
  category?: { name: string } | null;
  deletedAt: string;
}

interface TrashedTask {
  id: string;
  taskKey: string;
  title: string;
  priority?: string;
  dueDate?: string | null;
  project?: { name: string; projectKey?: string } | null;
  deletedAt: string;
}

interface TrashedInvoice {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  status?: string;
  dueDate?: string | null;
  customer?: { id: string; name: string } | null;
  deletedAt: string;
}

interface TrashedCustomer {
  id: string;
  name: string;
  code?: string | null;
  gstin?: string | null;
  email?: string | null;
  phone?: string | null;
  billingAddress?: string | null;
  deletedAt: string;
}

type AnyTrashedItem =
  | TrashedEmployee
  | TrashedDepartment
  | TrashedTeam
  | TrashedProject
  | TrashedTask
  | TrashedInvoice
  | TrashedCustomer;

interface TabConfig {
  key: TrashTabKey;
  label: string;
  singular: string;
  permissions: string[];
  endpoint: string;
  icon: React.ReactNode;
  invalidateKeys: string[][];
}

const TAB_CONFIGS: TabConfig[] = [
  {
    key: 'employees',
    label: 'Employees',
    singular: 'employee',
    permissions: ['employees:delete'],
    endpoint: '/employees',
    icon: <Users className="h-4 w-4" />,
    invalidateKeys: [['employees'], ['employees-selector'], ['dashboard']],
  },
  {
    key: 'departments',
    label: 'Departments',
    singular: 'department',
    permissions: ['departments:delete'],
    endpoint: '/departments',
    icon: <Network className="h-4 w-4" />,
    invalidateKeys: [['departments'], ['departments-selector'], ['dashboard']],
  },
  {
    key: 'teams',
    label: 'Teams',
    singular: 'team',
    permissions: ['teams:delete'],
    endpoint: '/teams',
    icon: <UsersRound className="h-4 w-4" />,
    invalidateKeys: [['teams'], ['teams-selector'], ['dashboard']],
  },
  {
    key: 'projects',
    label: 'Projects',
    singular: 'project',
    permissions: ['project.delete'],
    endpoint: '/projects',
    icon: <FolderKanban className="h-4 w-4" />,
    invalidateKeys: [['projects'], ['projects-selector'], ['tasks']],
  },
  {
    key: 'tasks',
    label: 'Tasks',
    singular: 'task',
    permissions: ['task.delete'],
    endpoint: '/tasks',
    icon: <CheckSquare className="h-4 w-4" />,
    invalidateKeys: [['tasks'], ['my-work'], ['projects']],
  },
  {
    key: 'invoices',
    label: 'Invoices',
    singular: 'invoice',
    permissions: ['finance.manage'],
    endpoint: '/invoices',
    icon: <FileText className="h-4 w-4" />,
    invalidateKeys: [['invoices-list'], ['billing-dashboard']],
  },
  {
    key: 'customers',
    label: 'Customers',
    singular: 'customer',
    permissions: ['crm.manage', 'finance.manage'],
    endpoint: '/customers',
    icon: <Building2 className="h-4 w-4" />,
    invalidateKeys: [['crm-customers'], ['invoices-list']],
  },
];

function getItemTitle(tab: TrashTabKey, item: AnyTrashedItem): string {
  switch (tab) {
    case 'employees': {
      const e = item as TrashedEmployee;
      return `${e.firstName} ${e.lastName}`;
    }
    case 'departments':
      return (item as TrashedDepartment).name;
    case 'teams':
      return (item as TrashedTeam).name;
    case 'projects':
      return (item as TrashedProject).name;
    case 'tasks': {
      const t = item as TrashedTask;
      return `${t.taskKey}: ${t.title}`;
    }
    case 'invoices': {
      const inv = item as TrashedInvoice;
      return `${inv.invoiceNumber}${inv.customer?.name ? ` • ${inv.customer.name}` : ''}`;
    }
    case 'customers':
      return (item as TrashedCustomer).name;
  }
}

function getItemMeta(tab: TrashTabKey, item: AnyTrashedItem): string {
  switch (tab) {
    case 'employees': {
      const e = item as TrashedEmployee;
      return [e.employeeCode, e.email, e.department?.name, e.designation?.name].filter(Boolean).join(' • ');
    }
    case 'departments': {
      const d = item as TrashedDepartment;
      return [d.code, d.description].filter(Boolean).join(' • ');
    }
    case 'teams': {
      const t = item as TrashedTeam;
      return [t.code, t.department?.name, t.description].filter(Boolean).join(' • ');
    }
    case 'projects': {
      const p = item as TrashedProject;
      return [p.projectKey, p.category?.name, p.status, p.priority].filter(Boolean).join(' • ');
    }
    case 'tasks': {
      const t = item as TrashedTask;
      return [t.project?.name, t.priority, t.dueDate ? `Due ${formatDate(t.dueDate)}` : null]
        .filter(Boolean)
        .join(' • ');
    }
    case 'invoices': {
      const inv = item as TrashedInvoice;
      return [formatInr(Number(inv.totalAmount)), inv.status, inv.dueDate ? `Due ${formatDate(inv.dueDate)}` : null]
        .filter(Boolean)
        .join(' • ');
    }
    case 'customers': {
      const c = item as TrashedCustomer;
      return [c.gstin ? `GSTIN: ${c.gstin}` : null, c.email, c.phone, c.billingAddress]
        .filter(Boolean)
        .join(' • ');
    }
  }
}

export const TrashPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const allowedTabs = useMemo(
    () => TAB_CONFIGS.filter((t) => t.permissions.some((p) => hasPermission(p))),
    [hasPermission],
  );

  const requestedTab = params.get('tab') as TrashTabKey | null;
  const initialTab =
    allowedTabs.find((t) => t.key === requestedTab)?.key ?? allowedTabs[0]?.key ?? 'employees';

  const [activeTab, setActiveTab] = useState<TrashTabKey>(initialTab);
  const [search, setSearch] = useState('');
  const [permanentTarget, setPermanentTarget] = useState<AnyTrashedItem | null>(null);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.some((t) => t.key === activeTab)) {
      setActiveTab(allowedTabs[0].key);
    }
  }, [allowedTabs, activeTab]);

  const currentConfig = allowedTabs.find((t) => t.key === activeTab);

  const trashQuery = useQuery({
    queryKey: ['trash', activeTab],
    enabled: Boolean(currentConfig),
    queryFn: async () =>
      unwrap<AnyTrashedItem[]>(await api.get(`${currentConfig!.endpoint}/trash`)),
  });

  const invalidateAfterChange = (config: TabConfig) => {
    void queryClient.invalidateQueries({ queryKey: ['trash', config.key] });
    for (const key of config.invalidateKeys) {
      void queryClient.invalidateQueries({ queryKey: key });
    }
  };

  const restoreMutation = useMutation({
    mutationFn: async (item: AnyTrashedItem) => {
      if (!currentConfig) return;
      await api.post(`${currentConfig.endpoint}/${item.id}/restore`);
      return item;
    },
    onSuccess: (item) => {
      if (!currentConfig || !item) return;
      invalidateAfterChange(currentConfig);
      toast({
        title: `${currentConfig.label.slice(0, -1)} restored`,
        description: `${getItemTitle(currentConfig.key, item)} is active again.`,
        variant: 'success',
      });
    },
    onError: (err) =>
      toast({
        title: 'Restore failed',
        description: getApiErrorMessage(err),
        variant: 'error',
      }),
  });

  const permanentDeleteMutation = useMutation({
    mutationFn: async (item: AnyTrashedItem) => {
      if (!currentConfig) return;
      await api.delete(`${currentConfig.endpoint}/${item.id}/permanent`);
      return item;
    },
    onSuccess: (item) => {
      if (!currentConfig || !item) return;
      setPermanentTarget(null);
      invalidateAfterChange(currentConfig);
      toast({
        title: 'Permanently deleted',
        description: `${getItemTitle(currentConfig.key, item)} has been removed permanently.`,
        variant: 'success',
      });
    },
    onError: (err) =>
      toast({
        title: 'Permanent delete failed',
        description: getApiErrorMessage(err),
        variant: 'error',
      }),
  });

  const items = trashQuery.data ?? [];
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q || !currentConfig) return items;
    return items.filter((item) => {
      const title = getItemTitle(currentConfig.key, item).toLowerCase();
      const meta = getItemMeta(currentConfig.key, item).toLowerCase();
      return title.includes(q) || meta.includes(q);
    });
  }, [items, search, currentConfig]);

  if (allowedTabs.length === 0) {
    return (
      <EmptyState
        title="No access to Trash"
        description="You do not have delete permissions for any module."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trash & Recovery"
        description="Restore accidentally deleted records or permanently delete them to free up emails, codes, and project keys."
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {allowedTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setActiveTab(t.key);
              setSearch('');
              setParams({ tab: t.key });
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === t.key
                ? 'bg-[#635BDB] text-white'
                : 'bg-white text-[#788096] border border-slate-200 hover:text-[#20243A]'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <div className="erp-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-slate-50/50">
          <div className="flex items-center gap-2 text-xs text-[#788096]">
            <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0" />
            <span>
              Items in Trash still reserve unique emails, codes, or project keys until permanently deleted.
            </span>
          </div>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={`Search deleted ${currentConfig?.label.toLowerCase()}...`}
            className="w-full sm:w-64"
          />
        </div>

        {trashQuery.isLoading ? (
          <div className="p-5">
            <LoadingSkeleton rows={5} />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title={`No deleted ${currentConfig?.label.toLowerCase()}`}
              description={
                search
                  ? 'No trashed items match your search.'
                  : `Deleted ${currentConfig?.label.toLowerCase()} will appear here so you can restore or permanently remove them.`
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredItems.map((item) => {
              const title = currentConfig ? getItemTitle(currentConfig.key, item) : '';
              const meta = currentConfig ? getItemMeta(currentConfig.key, item) : '';
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50/70 transition"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-[#20243A] truncate">{title}</p>
                    {meta && <p className="text-xs text-[#788096] truncate">{meta}</p>}
                    <p className="text-[11px] text-[#788096]">
                      Deleted {formatDateTime(item.deletedAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={restoreMutation.isPending}
                      onClick={() => restoreMutation.mutate(item)}
                      className="erp-btn-secondary py-1.5 px-3 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[#635BDB]" /> Restore
                    </button>
                    <button
                      type="button"
                      disabled={permanentDeleteMutation.isPending}
                      onClick={() => setPermanentTarget(item)}
                      className="erp-btn-danger py-1.5 px-3 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Permanently
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmationDialog
        open={Boolean(permanentTarget)}
        onClose={() => setPermanentTarget(null)}
        onConfirm={() => permanentTarget && permanentDeleteMutation.mutate(permanentTarget)}
        title={`Permanently Delete ${currentConfig?.label.slice(0, -1) ?? 'Item'}?`}
        description={
          permanentTarget && currentConfig
            ? `This will permanently delete "${getItemTitle(currentConfig.key, permanentTarget)}" and remove its dependent records from the database. This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Permanently"
        isLoading={permanentDeleteMutation.isPending}
      />
    </div>
  );
};
