import type { Employee } from './erp';
import type { TaskItem, TaskStatusItem } from './level2';

export interface BoardColumnItem {
  id: string;
  boardId: string;
  name: string;
  color: string;
  sortOrder: number;
  mappedStatusIds: string[];
  wipLimit?: number | null;
  tasks?: Array<TaskItem & { storyPoints?: number | null; epic?: { id: string; taskKey: string; title: string } | null }>;
  wipExceeded?: boolean;
}

export interface BoardItem {
  id: string;
  projectId: string;
  project?: { id: string; name: string; projectKey: string };
  name: string;
  description?: string | null;
  boardType: 'kanban' | 'scrum';
  visibility: 'project' | 'team' | 'private';
  status: 'active' | 'archived';
  columns: BoardColumnItem[];
  createdAt: string;
}

export interface SprintItem {
  id: string;
  projectId: string;
  boardId: string;
  name: string;
  goal?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status: 'future' | 'active' | 'completed' | 'cancelled';
  committedPoints: number;
  completedPoints: number;
  tasks?: Array<TaskItem & { storyPoints?: number | null }>;
  totalTasks?: number;
  completedTasks?: number;
  totalPoints?: number;
  donePoints?: number;
  progress?: number;
}

export interface WorkflowTransitionItem {
  id: string;
  name: string;
  fromStatusId: string;
  toStatusId: string;
  fromStatus?: TaskStatusItem;
  toStatus?: TaskStatusItem;
  allowedRoleSlugs: string[];
  requireComment: boolean;
  requireApproval: boolean;
}

export interface WorkflowItem {
  id: string;
  name: string;
  description?: string | null;
  version: number;
  status: 'active' | 'inactive';
  isDefault: boolean;
  transitions: WorkflowTransitionItem[];
}

export interface WorklogItem {
  id: string;
  projectId: string;
  taskId: string;
  employeeId: string;
  workDate: string;
  durationMinutes: number;
  description?: string | null;
  isBillable: boolean;
  task?: { id: string; taskKey: string; title: string };
  project?: { id: string; name: string; projectKey: string };
  employee?: Employee;
}

export interface ActiveTimerItem {
  id: string;
  taskId: string;
  startedAt: string;
  description?: string | null;
  task?: { id: string; taskKey: string; title: string };
}

export interface TimesheetItem {
  id: string;
  employeeId: string;
  periodStart: string;
  periodEnd: string;
  totalMinutes: number;
  billableMinutes: number;
  status: 'draft' | 'submitted' | 'approved' | 'rejected';
  reviewNote?: string | null;
  employee?: Employee;
}

export interface CalendarEventItem {
  id: string;
  eventType: 'task' | 'sprint' | 'milestone';
  title: string;
  startDate: string;
  endDate: string;
  color: string;
  projectId: string;
  projectKey?: string;
  entityId: string;
  status?: string;
  isOverdue?: boolean;
}
