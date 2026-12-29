import type { Employee } from './erp';

export type PriorityLevel = 'lowest' | 'low' | 'medium' | 'high' | 'highest';

export type ProjectStatus =
  | 'planning'
  | 'not_started'
  | 'in_progress'
  | 'on_hold'
  | 'under_review'
  | 'completed'
  | 'cancelled'
  | 'archived';

export type ProjectMemberRole =
  | 'project_manager'
  | 'project_lead'
  | 'developer'
  | 'designer'
  | 'tester'
  | 'contributor'
  | 'viewer';

export interface ProjectCategory {
  id: string;
  name: string;
  code: string;
  color: string;
  description?: string | null;
}

export interface ProjectMemberItem {
  id: string;
  projectId: string;
  employeeId: string;
  projectRole: ProjectMemberRole;
  joinedAt: string;
  employee: Employee;
  workload?: { openTasks: number; completedTasks: number; totalHours: number };
}

export interface ProjectItem {
  id: string;
  name: string;
  projectKey: string;
  description?: string | null;
  logoUrl?: string | null;
  categoryId?: string | null;
  category?: ProjectCategory | null;
  projectType: string;
  priority: PriorityLevel;
  status: ProjectStatus;
  startDate?: string | null;
  endDate?: string | null;
  projectManagerId?: string | null;
  projectManager?: Employee | null;
  projectLeadId?: string | null;
  projectLead?: Employee | null;
  departmentId?: string | null;
  department?: { id: string; name: string; code?: string } | null;
  teamId?: string | null;
  team?: { id: string; name: string; code?: string } | null;
  visibility: 'organization' | 'private' | 'team';
  budget?: number | null;
  goals?: string | null;
  members?: ProjectMemberItem[];
  memberCount?: number;
  taskCount?: number;
  completedTaskCount?: number;
  progress?: number;
  createdAt: string;
}

export interface ProjectMilestone {
  id: string;
  projectId: string;
  name: string;
  description?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  status: 'upcoming' | 'in_progress' | 'completed' | 'delayed';
  ownerEmployeeId?: string | null;
  owner?: Employee | null;
  taskCount?: number;
  completedTaskCount?: number;
  progress?: number;
}

export interface TaskTypeItem {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  isSubtaskType: boolean;
}

export interface TaskStatusItem {
  id: string;
  name: string;
  slug: string;
  category: 'todo' | 'in_progress' | 'review' | 'done' | 'blocked' | 'cancelled';
  color: string;
  sortOrder: number;
  isDefault: boolean;
  isClosed: boolean;
}

export interface TaskLabelItem {
  id: string;
  name: string;
  color: string;
}

export interface TaskChecklistItemModel {
  id: string;
  checklistId: string;
  title: string;
  isCompleted: boolean;
  sortOrder: number;
}

export interface TaskChecklistModel {
  id: string;
  title: string;
  items: TaskChecklistItemModel[];
}

export interface TaskWatcherItem {
  id: string;
  userId: string;
  user: { id: string; firstName: string; lastName: string; email: string; avatarUrl?: string | null };
}

export interface TaskCommentItem {
  id: string;
  taskId: string;
  parentCommentId?: string | null;
  authorUserId: string;
  body: string;
  isEdited: boolean;
  createdAt: string;
  author: { id: string; firstName: string; lastName: string; email: string; avatarUrl?: string | null };
  reactions?: Array<{ id: string; emoji: string; userId: string }>;
  replies?: TaskCommentItem[];
}

export interface TaskAttachmentItem {
  id: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
  uploader?: { id: string; firstName: string; lastName: string };
}

export interface TaskHistoryItem {
  id: string;
  actionType: string;
  fieldChanged?: string | null;
  previousValue?: string | null;
  newValue?: string | null;
  summary: string;
  createdAt: string;
  user?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null;
}

export interface ProjectActivityItem {
  id: string;
  activityType: string;
  summary: string;
  createdAt: string;
  user?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null;
  task?: { id: string; taskKey: string; title: string } | null;
}

export interface TaskItem {
  id: string;
  projectId: string;
  project?: { id: string; name: string; projectKey: string };
  taskNumber: number;
  taskKey: string;
  title: string;
  description?: string | null;
  taskTypeId: string;
  taskType?: TaskTypeItem;
  statusId: string;
  status?: TaskStatusItem;
  priority: PriorityLevel;
  reporterEmployeeId?: string | null;
  reporter?: Employee | null;
  primaryAssigneeId?: string | null;
  primaryAssignee?: Employee | null;
  assignees?: Employee[];
  parentTaskId?: string | null;
  parentTask?: { id: string; taskKey: string; title: string } | null;
  subtasks?: TaskItem[];
  subtaskCount?: number;
  completedSubtaskCount?: number;
  subtaskProgress?: number;
  milestoneId?: string | null;
  milestone?: ProjectMilestone | null;
  labels?: TaskLabelItem[];
  checklists?: TaskChecklistModel[];
  checklistProgress?: number;
  watchers?: TaskWatcherItem[];
  dependencies?: Array<{
    id: string;
    linkType: string;
    sourceTask?: { id: string; taskKey: string; title: string };
    targetTask?: { id: string; taskKey: string; title: string };
  }>;
  startDate?: string | null;
  dueDate?: string | null;
  estimatedHours?: number | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskReminderItem {
  id: string;
  taskId: string;
  reminderType: 'manual' | 'due_today';
  reminderDate: string;
  message?: string | null;
  recipientEmails: string[];
  recipientCount: number;
  emailsSentCount: number;
  emailsFailedCount: number;
  sentBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  createdAt: string;
}

export interface SendTaskReminderResponse {
  reminder: TaskReminderItem;
  emailsSent: number;
  emailsFailed: number;
  recipients: Array<{
    employeeId: string;
    name: string;
    email: string;
    emailSent: boolean;
    error?: string;
  }>;
}
