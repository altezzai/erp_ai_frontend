/**
 * Feature toggle configuration for the simplified Employee Management workspace.
 * Flip any module to `true` to re-enable it in both the sidebar and router.
 */
export const ENABLED_MODULES = {
  // Core Employee Management (enabled)
  dashboard: true,
  myWork: true,
  employees: true,
  departments: true,
  teams: true,
  organization: true,
  attendance: true,
  timeTracking: true,
  projects: true,
  tasks: true,
  finance: true,
  roles: true,
  trash: true,
  settings: true,

  // Advanced ERP & Agile modules (hidden to keep the workspace simple)
  boards: false,
  workflows: false,
  calendar: false,
  agileReports: false,
  workload: false,
  goals: false,
  employeeReports: false,
  operations: false,
  analytics: false,
  aiAssistant: false,
  crm: false,
  clientPortal: false,
  documents: false,
  portfolio: false,
  enterprise: false,
} as const;

export type ModuleKey = keyof typeof ENABLED_MODULES;

export function isModuleEnabled(module: ModuleKey): boolean {
  return ENABLED_MODULES[module];
}
