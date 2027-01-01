import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CheckSquare,
  Copy,
  Download,
  Eye,
  EyeOff,
  History,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { UserAvatar } from '@/components/common/UserAvatar';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { FileUploader } from '@/components/common/FileUploader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import {
  ProjectProgress,
  TaskPriorityBadge,
  TaskStatusBadge,
  TaskTypeIcon,
} from '@/components/projects/ProjectBadges';
import { formatDate, formatDateTime, getApiErrorMessage } from '@/lib/utils';
import type {
  PriorityLevel,
  SendTaskReminderResponse,
  TaskAttachmentItem,
  TaskCommentItem,
  TaskHistoryItem,
  TaskItem,
  TaskReminderItem,
  TaskStatusItem,
} from '@/types/level2';

export interface TaskDetailDrawerProps {
  taskId: string | null;
  onClose: () => void;
  onSelectTask?: (taskId: string) => void;
}

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  taskId,
  onClose,
}) => {
  const { user, hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Managers & Admins (anyone who can assign tasks) can edit priority, due date, estimates, and clone tasks
  const canManageTask = Boolean(user?.isSuperAdmin || hasPermission('task.assign'));

  const [newCheckItem, setNewCheckItem] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [activeBottomTab, setActiveBottomTab] = useState<'comments' | 'activity'>('comments');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [reminderMessage, setReminderMessage] = useState('');
  const [selectedReminderAssigneeIds, setSelectedReminderAssigneeIds] = useState<string[]>([]);

  const taskQuery = useQuery({
    queryKey: ['tasks', taskId],
    enabled: Boolean(taskId),
    queryFn: async () => unwrap<TaskItem>(await api.get(`/tasks/${taskId}`)),
  });

  const statusesQuery = useQuery({
    queryKey: ['task-config', 'statuses'],
    enabled: Boolean(taskId),
    queryFn: async () => unwrap<TaskStatusItem[]>(await api.get('/task-config/statuses')),
  });

  const commentsQuery = useQuery({
    queryKey: ['tasks', taskId, 'comments'],
    enabled: Boolean(taskId),
    queryFn: async () => unwrap<TaskCommentItem[]>(await api.get(`/tasks/${taskId}/comments`)),
  });

  const attachmentsQuery = useQuery({
    queryKey: ['tasks', taskId, 'attachments'],
    enabled: Boolean(taskId),
    queryFn: async () => unwrap<TaskAttachmentItem[]>(await api.get(`/tasks/${taskId}/attachments`)),
  });

  const historyQuery = useQuery({
    queryKey: ['tasks', taskId, 'history'],
    enabled: Boolean(taskId) && activeBottomTab === 'activity',
    queryFn: async () => unwrap<TaskHistoryItem[]>(await api.get(`/tasks/${taskId}/history`)),
  });

  const remindersQuery = useQuery({
    queryKey: ['tasks', taskId, 'reminders'],
    enabled: Boolean(taskId) && hasPermission('task.view'),
    queryFn: async () => unwrap<TaskReminderItem[]>(await api.get(`/tasks/${taskId}/reminders`)),
  });

  const refreshTask = () => {
    void queryClient.invalidateQueries({ queryKey: ['tasks', taskId] });
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['my-work'] });
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
  };

  const statusMutation = useMutation({
    mutationFn: (statusId: string) => api.patch(`/tasks/${taskId}/status`, { statusId }),
    onSuccess: () => {
      refreshTask();
      toast({ title: 'Status updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const updateFieldMutation = useMutation({
    mutationFn: (patch: Record<string, unknown>) => api.patch(`/tasks/${taskId}`, patch),
    onSuccess: () => {
      refreshTask();
      toast({ title: 'Task updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const assignMutation = useMutation({
    mutationFn: (employeeId: string) =>
      api.put(`/tasks/${taskId}/assignees`, {
        assigneeIds: employeeId ? [employeeId] : [],
        primaryAssigneeId: employeeId || null,
      }),
    onSuccess: () => {
      refreshTask();
      toast({ title: 'Assignee updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Assign failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const cloneMutation = useMutation({
    mutationFn: () => api.post(`/tasks/${taskId}/clone`),
    onSuccess: () => {
      refreshTask();
      toast({ title: 'Task cloned', variant: 'success' });
    },
  });

  const addChecklistMutation = useMutation({
    mutationFn: () => api.post(`/tasks/${taskId}/checklist-items`, { title: newCheckItem }),
    onSuccess: () => {
      setNewCheckItem('');
      refreshTask();
    },
  });

  const toggleChecklistMutation = useMutation({
    mutationFn: ({ id, isCompleted }: { id: string; isCompleted: boolean }) =>
      api.patch(`/checklist-items/${id}`, { isCompleted }),
    onSuccess: () => refreshTask(),
  });

  const deleteChecklistMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/checklist-items/${id}`),
    onSuccess: () => refreshTask(),
  });

  const addCommentMutation = useMutation({
    mutationFn: () =>
      api.post(`/tasks/${taskId}/comments`, {
        body: commentBody,
        parentCommentId: replyToId,
      }),
    onSuccess: () => {
      setCommentBody('');
      setReplyToId(null);
      void queryClient.invalidateQueries({ queryKey: ['tasks', taskId, 'comments'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks', taskId, 'history'] });
    },
  });

  const reactMutation = useMutation({
    mutationFn: ({ commentId, emoji }: { commentId: string; emoji: string }) =>
      api.post(`/comments/${commentId}/reactions`, { emoji }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['tasks', taskId, 'comments'] }),
  });

  const uploadAttachmentMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.post(`/tasks/${taskId}/attachments`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tasks', taskId, 'attachments'] });
      toast({ title: 'Attachment uploaded', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Upload failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/attachments/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['tasks', taskId, 'attachments'] }),
  });

  const toggleWatchMutation = useMutation({
    mutationFn: (watching: boolean) =>
      watching ? api.delete(`/tasks/${taskId}/watchers/me`) : api.post(`/tasks/${taskId}/watchers`, {}),
    onSuccess: () => refreshTask(),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: () => api.delete(`/tasks/${taskId}`),
    onSuccess: () => {
      setDeleteConfirmOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['my-work'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      toast({ title: 'Task deleted', variant: 'success' });
      onClose();
    },
    onError: (err) => toast({ title: 'Delete failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const sendReminderMutation = useMutation({
    mutationFn: async () => {
      const payload: { message?: string; assigneeIds?: string[] } = {};
      if (reminderMessage.trim()) payload.message = reminderMessage.trim();
      if (selectedReminderAssigneeIds.length > 0) payload.assigneeIds = selectedReminderAssigneeIds;
      return unwrap<SendTaskReminderResponse>(await api.post(`/tasks/${taskId}/remind`, payload));
    },
    onSuccess: (res) => {
      setReminderMessage('');
      setSelectedReminderAssigneeIds([]);
      void queryClient.invalidateQueries({ queryKey: ['tasks', taskId, 'reminders'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks', taskId, 'history'] });

      if (res.emailsFailed > 0) {
        const failedNames = res.recipients
          .filter((r) => !r.emailSent)
          .map((r) => r.name || r.email)
          .join(', ');
        toast({
          title: `Reminded ${res.emailsSent} assignee(s), ${res.emailsFailed} failed`,
          description: failedNames ? `Failed for: ${failedNames}` : 'Some reminder emails could not be delivered.',
          variant: 'warning',
        });
      } else {
        toast({
          title: `Reminder sent to ${res.emailsSent} assignee(s)`,
          description: 'Email reminder delivered.',
          variant: 'success',
        });
      }
    },
    onError: (err) =>
      toast({
        title: 'Could not send reminder',
        description: getApiErrorMessage(err),
        variant: 'error',
      }),
  });

  const handleDownload = async (att: TaskAttachmentItem) => {
    try {
      const res = await api.get(`/attachments/${att.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: att.mimeType }));
      const a = document.createElement('a');
      a.href = url;
      a.download = att.originalName;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: 'Download failed', description: getApiErrorMessage(err), variant: 'error' });
    }
  };

  if (!taskId) return null;

  const task = taskQuery.data;
  const isWatching = Boolean(task?.watchers?.some((w) => w.userId === user?.id));
  const checklistItems = (task?.checklists ?? []).flatMap((c) => c.items ?? []);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <TaskTypeIcon type={task?.taskType} />
            <span className="rounded-md bg-[#F1F0FE] px-2 py-0.5 text-xs font-bold text-[#635BDB]">
              {task?.taskKey ?? '...'}
            </span>
            {task?.project && (
              <span className="text-xs text-[#788096] truncate">{task.project.name}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleWatchMutation.mutate(isWatching)}
              className={`erp-btn-secondary px-2.5 py-1.5 text-xs ${isWatching ? 'border-[#635BDB] text-[#635BDB]' : ''}`}
              title={isWatching ? 'Unwatch task' : 'Watch task'}
            >
              {isWatching ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>{task?.watchers?.length ?? 0}</span>
            </button>
            {canManageTask && hasPermission('task.create') && (
              <button
                type="button"
                onClick={() => cloneMutation.mutate()}
                className="erp-btn-secondary px-2.5 py-1.5 text-xs"
                title="Clone task"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}
            {hasPermission('task.delete') && (
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(true)}
                className="erp-btn-secondary px-2.5 py-1.5 text-xs text-[#EF4444] hover:bg-red-50 hover:border-red-200"
                title="Delete task"
                aria-label="Delete task"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {taskQuery.isLoading || !task ? (
          <LoadingSkeleton rows={8} />
        ) : (
          <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
            {/* Main Column */}
            <div className="lg:col-span-8 p-6 space-y-6 border-r border-slate-100">
              <div>
                <h2 className="text-xl font-bold text-[#20243A]">{task.title}</h2>
                <p className="mt-2 text-sm text-[#788096] whitespace-pre-wrap leading-relaxed">
                  {task.description || 'No description provided yet.'}
                </p>
              </div>

              {/* Checklist */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#20243A] flex items-center gap-1.5">
                    <CheckSquare className="h-4 w-4 text-[#635BDB]" /> Checklist ({checklistItems.filter((i) => i.isCompleted).length}/{checklistItems.length})
                  </h3>
                  {checklistItems.length > 0 && (
                    <span className="text-xs font-semibold text-[#635BDB]">{task.checklistProgress ?? 0}%</span>
                  )}
                </div>
                {checklistItems.length > 0 && <ProjectProgress value={task.checklistProgress ?? 0} showLabel={false} />}
                <div className="space-y-1.5">
                  {checklistItems.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-sm">
                      <label className="flex items-center gap-2.5 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.isCompleted}
                          onChange={(e) => toggleChecklistMutation.mutate({ id: item.id, isCompleted: e.target.checked })}
                          className="h-4 w-4 rounded border-slate-300 text-[#635BDB]"
                        />
                        <span className={item.isCompleted ? 'line-through text-[#788096]' : 'text-[#20243A]'}>
                          {item.title}
                        </span>
                      </label>
                      {canManageTask && (
                        <button type="button" onClick={() => deleteChecklistMutation.mutate(item.id)} className="text-slate-400 hover:text-[#EF4444]">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {(canManageTask || hasPermission('task.update')) && (
                  <div className="flex gap-2">
                    <input
                      className="erp-input text-xs"
                      placeholder="Add checklist item..."
                      value={newCheckItem}
                      onChange={(e) => setNewCheckItem(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newCheckItem.trim()) {
                          e.preventDefault();
                          addChecklistMutation.mutate();
                        }
                      }}
                    />
                    <button
                      type="button"
                      disabled={!newCheckItem.trim()}
                      onClick={() => addChecklistMutation.mutate()}
                      className="erp-btn-secondary px-3 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Private Attachments */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#20243A] flex items-center gap-1.5">
                  <Paperclip className="h-4 w-4 text-[#14B8A6]" /> Attachments ({attachmentsQuery.data?.length ?? 0})
                </h3>
                {hasPermission('task.manage_attachments') && (
                  <FileUploader
                    label="Attach file to task"
                    helperText="Private authenticated storage (PDF, images, docs up to 10MB)"
                    isLoading={uploadAttachmentMutation.isPending}
                    onFileSelect={(file) => uploadAttachmentMutation.mutate(file)}
                  />
                )}
                <div className="space-y-1.5">
                  {(attachmentsQuery.data ?? []).map((att) => (
                    <div key={att.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[#20243A] truncate">{att.originalName}</p>
                        <p className="text-[#788096]">{Math.max(1, Math.round(att.fileSize / 1024))} KB • {formatDateTime(att.createdAt)}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => handleDownload(att)} className="rounded p-1.5 text-[#3985E8] hover:bg-blue-50" title="Download">
                          <Download className="h-4 w-4" />
                        </button>
                        {hasPermission('task.manage_attachments') && (
                          <button type="button" onClick={() => deleteAttachmentMutation.mutate(att.id)} className="rounded p-1.5 text-slate-400 hover:text-[#EF4444]">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reminders */}
              <div className="space-y-3 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#20243A] flex items-center gap-1.5">
                    <Bell className="h-4 w-4 text-[#F59E0B]" /> Reminders ({remindersQuery.data?.length ?? 0})
                  </h3>
                </div>
                <p className="text-xs text-[#788096]">
                  Open tasks automatically send a due-today reminder email to assignees on their due date.
                </p>

                {hasPermission('task.assign') && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                    {(() => {
                      const taskAssignees = (
                        task.assignees && task.assignees.length > 0
                          ? task.assignees
                          : task.primaryAssignee
                            ? [task.primaryAssignee]
                            : []
                      );
                      return (
                        <>
                          {taskAssignees.length > 1 && (
                            <div className="space-y-1.5">
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#788096]">
                                Recipients (leave unchecked to remind all {taskAssignees.length} assignees)
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {taskAssignees.map((emp) => {
                                  const selected = selectedReminderAssigneeIds.includes(emp.id);
                                  return (
                                    <button
                                      key={emp.id}
                                      type="button"
                                      onClick={() =>
                                        setSelectedReminderAssigneeIds((prev) =>
                                          prev.includes(emp.id) ? prev.filter((x) => x !== emp.id) : [...prev, emp.id],
                                        )
                                      }
                                      className={`rounded-full px-2.5 py-1 text-xs font-medium border transition ${
                                        selected
                                          ? 'bg-[#635BDB] text-white border-[#635BDB]'
                                          : 'bg-white text-[#20243A] border-slate-200 hover:border-[#635BDB]'
                                      }`}
                                    >
                                      {emp.firstName} {emp.lastName}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              className="erp-input bg-white text-xs flex-1"
                              placeholder="Optional custom note for assignees..."
                              value={reminderMessage}
                              onChange={(e) => setReminderMessage(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  sendReminderMutation.mutate();
                                }
                              }}
                            />
                            <button
                              type="button"
                              disabled={sendReminderMutation.isPending || taskAssignees.length === 0}
                              onClick={() => sendReminderMutation.mutate()}
                              className="erp-btn-primary py-2 px-3.5 text-xs shrink-0"
                              title={taskAssignees.length === 0 ? 'Assign an employee before sending a reminder' : 'Send email reminder'}
                            >
                              <Bell className="h-3.5 w-3.5" />
                              {sendReminderMutation.isPending ? 'Sending...' : 'Send Reminder'}
                            </button>
                          </div>
                          {taskAssignees.length === 0 && (
                            <p className="text-[11px] text-[#788096]">Assign at least one employee to send a reminder.</p>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                <div className="space-y-2">
                  {(remindersQuery.data ?? []).map((r) => (
                    <div key={r.id} className="rounded-xl border border-slate-100 bg-white p-3 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              r.reminderType === 'manual'
                                ? 'bg-[#F1F0FE] text-[#635BDB]'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {r.reminderType === 'manual' ? 'Manual' : 'Auto · Due Today'}
                          </span>
                          <span className="font-medium text-[#20243A]">
                            {r.sentBy ? `${r.sentBy.firstName} ${r.sentBy.lastName}` : 'System'}
                          </span>
                          <span className="text-[#788096]">{formatDateTime(r.createdAt)}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#16A34A]">
                            <CheckCircle2 className="h-3 w-3" /> {r.emailsSentCount} sent
                          </span>
                          {r.emailsFailedCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                              <AlertTriangle className="h-3 w-3" /> {r.emailsFailedCount} failed
                            </span>
                          )}
                        </div>
                      </div>
                      {r.message && (
                        <p className="text-[#20243A] bg-slate-50 rounded-lg px-2.5 py-1.5 italic">
                          &ldquo;{r.message}&rdquo;
                        </p>
                      )}
                      <p className="text-[11px] text-[#788096] break-all">
                        To: {(r.recipientEmails ?? []).join(', ') || `${r.recipientCount} recipient(s)`}
                      </p>
                    </div>
                  ))}
                  {!remindersQuery.isLoading && (remindersQuery.data ?? []).length === 0 && (
                    <p className="text-xs text-[#788096]">No reminders sent for this task yet.</p>
                  )}
                </div>
              </div>

              {/* Comments / Activity Tabs */}
              <div className="border-t border-slate-100 pt-5 space-y-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveBottomTab('comments')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      activeBottomTab === 'comments' ? 'bg-[#F1F0FE] text-[#635BDB]' : 'text-[#788096] hover:bg-slate-50'
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Comments ({commentsQuery.data?.length ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveBottomTab('activity')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      activeBottomTab === 'activity' ? 'bg-[#F1F0FE] text-[#635BDB]' : 'text-[#788096] hover:bg-slate-50'
                    }`}
                  >
                    <History className="h-3.5 w-3.5" /> History
                  </button>
                </div>

                {activeBottomTab === 'comments' ? (
                  <div className="space-y-4">
                    {hasPermission('task.manage_comments') && (
                      <div className="space-y-2">
                        {replyToId && (
                          <div className="flex items-center justify-between text-xs text-[#635BDB] bg-[#F1F0FE] px-3 py-1 rounded-lg">
                            <span>Replying to a comment</span>
                            <button type="button" onClick={() => setReplyToId(null)} className="underline">Cancel</button>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <input
                            className="erp-input text-sm"
                            placeholder="Write a comment..."
                            value={commentBody}
                            onChange={(e) => setCommentBody(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && commentBody.trim()) {
                                e.preventDefault();
                                addCommentMutation.mutate();
                              }
                            }}
                          />
                          <button
                            type="button"
                            disabled={!commentBody.trim() || addCommentMutation.isPending}
                            onClick={() => addCommentMutation.mutate()}
                            className="erp-btn-primary px-3.5"
                          >
                            <Send className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-3">
                      {(commentsQuery.data ?? []).map((c) => (
                        <div key={c.id} className="rounded-xl border border-slate-100 p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <UserAvatar firstName={c.author?.firstName} lastName={c.author?.lastName} src={c.author?.avatarUrl} size="sm" />
                              <span className="text-xs font-semibold text-[#20243A]">
                                {c.author?.firstName} {c.author?.lastName}
                              </span>
                              <span className="text-[11px] text-[#788096]">{formatDateTime(c.createdAt)}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => reactMutation.mutate({ commentId: c.id, emoji: '👍' })}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] text-[#788096] hover:bg-slate-50"
                              >
                                <ThumbsUp className="h-3 w-3" /> {c.reactions?.length ?? 0}
                              </button>
                              <button
                                type="button"
                                onClick={() => setReplyToId(c.id)}
                                className="text-[11px] font-medium text-[#635BDB] hover:underline"
                              >
                                Reply
                              </button>
                            </div>
                          </div>
                          <p className="text-sm text-[#20243A] whitespace-pre-wrap">{c.body}</p>
                          {(c.replies ?? []).length > 0 && (
                            <div className="ml-6 border-l-2 border-slate-100 pl-3 space-y-2 pt-1">
                              {c.replies!.map((r) => (
                                <div key={r.id} className="text-xs">
                                  <span className="font-semibold text-[#20243A]">{r.author?.firstName} {r.author?.lastName}</span>{' '}
                                  <span className="text-[#788096]">{formatDateTime(r.createdAt)}</span>
                                  <p className="mt-0.5 text-[#20243A]">{r.body}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <ol className="relative space-y-3 border-l border-slate-200 ml-2 pl-4">
                    {(historyQuery.data ?? []).map((h) => (
                      <li key={h.id} className="text-xs">
                        <p className="font-medium text-[#20243A]">{h.summary}</p>
                        <p className="text-[#788096] mt-0.5">
                          {h.user ? `${h.user.firstName} ${h.user.lastName} • ` : ''}
                          {formatDateTime(h.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>

            {/* Side Metadata Column (Inline Editable) */}
            <div className="lg:col-span-4 p-6 bg-slate-50/50 space-y-5 text-sm">
              <div>
                <label className="erp-label">Status</label>
                <select
                  className="erp-input bg-white"
                  disabled={!hasPermission('task.change_status')}
                  value={task.statusId}
                  onChange={(e) => statusMutation.mutate(e.target.value)}
                >
                  {(statusesQuery.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="erp-label">Priority</label>
                {canManageTask ? (
                  <>
                    <select
                      className="erp-input bg-white"
                      disabled={!hasPermission('task.update')}
                      value={task.priority}
                      onChange={(e) => updateFieldMutation.mutate({ priority: e.target.value as PriorityLevel })}
                    >
                      <option value="lowest">Lowest</option>
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="highest">Highest</option>
                    </select>
                    <div className="mt-1.5"><TaskPriorityBadge priority={task.priority} /></div>
                  </>
                ) : (
                  <div className="pt-1"><TaskPriorityBadge priority={task.priority} /></div>
                )}
              </div>

              <div>
                <label className="erp-label">Primary Assignee</label>
                {canManageTask ? (
                  <EmployeeSelector
                    value={task.primaryAssigneeId ?? ''}
                    onChange={(val) => assignMutation.mutate(val)}
                    placeholder="Unassigned"
                    className="bg-white"
                  />
                ) : (
                  <p className="text-sm font-medium text-[#20243A] pt-0.5">
                    {task.primaryAssignee
                      ? `${task.primaryAssignee.firstName} ${task.primaryAssignee.lastName}`
                      : 'Unassigned'}
                  </p>
                )}
              </div>

              <div>
                <label className="erp-label">Due Date</label>
                {canManageTask ? (
                  <input
                    type="date"
                    className="erp-input bg-white"
                    disabled={!hasPermission('task.update')}
                    value={task.dueDate ? task.dueDate.slice(0, 10) : ''}
                    onChange={(e) => updateFieldMutation.mutate({ dueDate: e.target.value || null })}
                  />
                ) : (
                  <p className="text-sm font-medium text-[#20243A] pt-0.5">
                    {formatDate(task.dueDate)}
                  </p>
                )}
              </div>

              <div>
                <label className="erp-label">Estimated Hours</label>
                {canManageTask ? (
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    className="erp-input bg-white"
                    disabled={!hasPermission('task.update')}
                    defaultValue={task.estimatedHours ?? ''}
                    onBlur={(e) =>
                      updateFieldMutation.mutate({
                        estimatedHours: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                ) : (
                  <p className="text-sm font-medium text-[#20243A] pt-0.5">
                    {task.estimatedHours != null ? `${task.estimatedHours}h` : '—'}
                  </p>
                )}
              </div>

              <div className="border-t border-slate-200/70 pt-4 space-y-2 text-xs text-[#788096]">
                <div className="flex justify-between">
                  <span>Reporter</span>
                  <span className="font-medium text-[#20243A]">
                    {task.reporter ? `${task.reporter.firstName} ${task.reporter.lastName}` : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Milestone</span>
                  <span className="font-medium text-[#20243A]">{task.milestone?.name || 'None'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Created</span>
                  <span>{formatDateTime(task.createdAt)}</span>
                </div>
              </div>

              {(task.labels ?? []).length > 0 && (
                <div>
                  <label className="erp-label">Labels</label>
                  <div className="flex flex-wrap gap-1.5">
                    {task.labels!.map((l) => (
                      <span
                        key={l.id}
                        className="rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                        style={{ backgroundColor: l.color }}
                      >
                        {l.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmationDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => deleteTaskMutation.mutate()}
        title="Delete Task"
        description={`Are you sure you want to delete "${task?.taskKey}: ${task?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        isLoading={deleteTaskMutation.isPending}
      />
    </div>,
    document.body,
  );
};
