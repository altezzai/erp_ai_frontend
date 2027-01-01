export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface RoleSummary {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isSystem?: boolean;
  isSuperAdmin?: boolean;
  status?: 'active' | 'inactive';
  memberCount?: number;
  permissionCount?: number;
  permissions?: PermissionItem[];
  users?: UserSummary[];
}

export interface PermissionItem {
  id: string;
  module: string;
  action: string;
  key: string;
  description?: string | null;
}

export type WorkPolicy = 'office_only' | 'hybrid' | 'remote';

export interface UserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string | null;
  phone?: string | null;
  status: 'active' | 'inactive' | 'pending';
  organizationId: string;
  organization?: Organization | null;
  roles: RoleSummary[];
  permissions: string[];
  isSuperAdmin: boolean;
  lastLoginAt?: string | null;
  employee?: {
    id: string;
    employeeCode: string;
    departmentId?: string | null;
    designationId?: string | null;
    reportingManagerId?: string | null;
    workPolicy?: WorkPolicy;
  } | null;
}

export interface Organization {
  id: string;
  name: string;
  code: string;
  logoUrl?: string | null;
  signatureUrl?: string | null;
  email?: string | null;
  billingEmail?: string | null;
  gstin?: string | null;
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  timezone: string;
  currency: string;
  financialYearStartMonth: number;
  financialYearLabel: string;
  workingDays: string[];
  workingHours: { start: string; end: string };
  holidayCalendar: Array<{ date: string; name: string }>;
  officeGeofenceEnabled?: boolean;
  officeLatitude?: number | null;
  officeLongitude?: number | null;
  officeRadiusMeters?: number;
  officeLocationLabel?: string | null;
  settings: Record<string, unknown>;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface Designation {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  level: number;
  status: 'active' | 'inactive';
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  parentDepartmentId?: string | null;
  parentDepartment?: { id: string; name: string; code: string } | null;
  subDepartments?: Array<{ id: string; name: string; code: string; status: string }>;
  headEmployeeId?: string | null;
  headEmployee?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    profilePhotoUrl?: string | null;
  } | null;
  employees?: Employee[];
  employeeCount?: number;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface EmployeeDocument {
  id: string;
  title: string;
  category: string;
  fileName: string;
  fileUrl: string;
  mimeType?: string | null;
  fileSize: number;
  createdAt: string;
}

export interface Employee {
  id: string;
  employeeCode: string;
  userId?: string | null;
  firstName: string;
  lastName: string;
  profilePhotoUrl?: string | null;
  email: string;
  phone?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  designationId?: string | null;
  designation?: Designation | null;
  departmentId?: string | null;
  department?: { id: string; name: string; code: string } | null;
  reportingManagerId?: string | null;
  reportingManager?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    profilePhotoUrl?: string | null;
  } | null;
  joiningDate?: string | null;
  employmentType: 'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant';
  employmentStatus: 'active' | 'inactive' | 'on_leave' | 'probation' | 'terminated';
  workPolicy?: WorkPolicy;
  workLocation?: string | null;
  skills: string[];
  experienceYears: number;
  emergencyContact?: { name: string; relationship: string; phone: string } | null;
  address?: { street?: string; city?: string; state?: string; country?: string; postalCode?: string } | null;
  user?: {
    id: string;
    email: string;
    status: string;
    lastLoginAt?: string | null;
    roles?: RoleSummary[];
  } | null;
  teams?: Array<{ id: string; name: string; code: string; status: string }>;
  documents?: EmployeeDocument[];
  createdAt: string;
}

export interface Team {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  departmentId?: string | null;
  department?: { id: string; name: string; code: string } | null;
  leaderEmployeeId?: string | null;
  leader?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    profilePhotoUrl?: string | null;
  } | null;
  members?: Employee[];
  memberCount?: number;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface ActivityLogItem {
  id: string;
  entityType: string;
  entityId?: string | null;
  action: string;
  summary: string;
  createdAt: string;
  actor?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    avatarUrl?: string | null;
  } | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'danger';
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}
