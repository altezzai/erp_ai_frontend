import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useToast } from '@/components/common/ToastNotification';
import { FormDialog } from '@/components/common/FormDialog';
import { ProjectSelector } from '@/components/projects/ProjectSelector';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { getApiErrorMessage } from '@/lib/utils';
import type { PriorityLevel, TaskLabelItem, TaskTypeItem } from '@/types/level2';

export interface QuickCreateTaskProps {
  open: boolean;
  onClose: () => void;
  defaultProjectId?: string;
}

/**
 * Simple 5-field Quick Create Task modal with expandable "More options"
 * so employees and managers can create a task in seconds.
 */
export const QuickCreateTask: React.FC<QuickCreateTaskProps> = ({
  open,
  onClose,
  defaultProjectId = '',
}) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [dueDate, setDueDate] = useState('');

  // Expandable "More options"
  const [showMore, setShowMore] = useState(false);
  const [description, setDescription] = useState('');
  const [taskTypeId, setTaskTypeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('');
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [checklistInput, setChecklistInput] = useState('');
  const [checklistItems, setChecklistItems] = useState<string[]>([]);

  const typesQuery = useQuery({
    queryKey: ['task-config', 'types'],
    enabled: open && showMore,
    queryFn: async () => unwrap<TaskTypeItem[]>(await api.get('/task-config/types')),
  });

  const labelsQuery = useQuery({
    queryKey: ['task-labels'],
    enabled: open && showMore,
    queryFn: async () => unwrap<TaskLabelItem[]>(await api.get('/task-labels')),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/tasks', {
        title,
        projectId: projectId || defaultProjectId,
        assigneeIds: assigneeId ? [assigneeId] : [],
        primaryAssigneeId: assigneeId || null,
        priority,
        dueDate: dueDate || null,
        description: description || undefined,
        taskTypeId: taskTypeId || undefined,
        startDate: startDate || null,
        estimatedHours: estimatedHours ? Number(estimatedHours) : null,
        labelIds: selectedLabels,
        checklistItems,
      }),
    onSuccess: (res) => {
      const created = unwrap<{ taskKey: string; title: string }>(res);
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['my-work'] });
      toast({
        title: `Task ${created.taskKey} created`,
        description: created.title,
        variant: 'success',
      });
      setTitle('');
      setDescription('');
      setDueDate('');
      setChecklistItems([]);
      setSelectedLabels([]);
      onClose();
    },
    onError: (err) => toast({ title: 'Could not create task', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const addChecklistLine = () => {
    if (!checklistInput.trim()) return;
    setChecklistItems((prev) => [...prev, checklistInput.trim()]);
    setChecklistInput('');
  };

  const toggleLabel = (id: string) => {
    setSelectedLabels((prev) => (prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id]));
  };

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Quick Create Task"
      description="Create a task in seconds. Expand More options only when needed."
      maxWidth="md"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMutation.mutate();
        }}
        className="space-y-4"
      >
        <div>
          <label className="erp-label">Task Title *</label>
          <input
            required
            autoFocus
            className="erp-input"
            placeholder="e.g. Implement OAuth refresh flow"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="erp-label">Project *</label>
            <ProjectSelector
              value={projectId || defaultProjectId}
              onChange={setProjectId}
              disabled={Boolean(defaultProjectId)}
            />
          </div>
          <div>
            <label className="erp-label">Assignee</label>
            <EmployeeSelector value={assigneeId} onChange={setAssigneeId} placeholder="Unassigned" />
          </div>
          <div>
            <label className="erp-label">Priority</label>
            <select
              className="erp-input"
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
            >
              <option value="lowest">Lowest</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="highest">Highest</option>
            </select>
          </div>
          <div>
            <label className="erp-label">Due Date</label>
            <input
              type="date"
              className="erp-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        </div>

        {/* Expandable More Options */}
        <div className="border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#635BDB] hover:underline"
          >
            {showMore ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            {showMore ? 'Hide more options' : 'More options (description, type, labels, checklist)'}
          </button>

          {showMore && (
            <div className="mt-4 space-y-4 rounded-xl bg-slate-50/70 border border-slate-100 p-4">
              <div>
                <label className="erp-label">Description</label>
                <textarea
                  rows={3}
                  className="erp-input bg-white"
                  placeholder="Add context, acceptance criteria, or links..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="erp-label">Task Type</label>
                  <select className="erp-input bg-white" value={taskTypeId} onChange={(e) => setTaskTypeId(e.target.value)}>
                    <option value="">Default (Task)</option>
                    {(typesQuery.data ?? [])
                      .filter((t) => !t.isSubtaskType)
                      .map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="erp-label">Start Date</label>
                  <input type="date" className="erp-input bg-white" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <div>
                  <label className="erp-label">Est. Hours</label>
                  <input type="number" min={0} step={0.5} className="erp-input bg-white" placeholder="e.g. 4" value={estimatedHours} onChange={(e) => setEstimatedHours(e.target.value)} />
                </div>
              </div>

              {(labelsQuery.data ?? []).length > 0 && (
                <div>
                  <label className="erp-label">Labels</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(labelsQuery.data ?? []).map((label) => {
                      const active = selectedLabels.includes(label.id);
                      return (
                        <button
                          key={label.id}
                          type="button"
                          onClick={() => toggleLabel(label.id)}
                          className={`rounded-full px-2.5 py-1 text-xs font-medium border transition ${
                            active ? 'text-white border-transparent' : 'bg-white text-[#788096] border-slate-200'
                          }`}
                          style={active ? { backgroundColor: label.color } : undefined}
                        >
                          {label.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="erp-label">Initial Checklist</label>
                <div className="flex gap-2">
                  <input
                    className="erp-input bg-white flex-1"
                    placeholder="Add a checklist step..."
                    value={checklistInput}
                    onChange={(e) => setChecklistInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addChecklistLine();
                      }
                    }}
                  />
                  <button type="button" onClick={addChecklistLine} className="erp-btn-secondary px-3">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                {checklistItems.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {checklistItems.map((item, idx) => (
                      <li key={idx} className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-xs border border-slate-100">
                        <span>{item}</span>
                        <button type="button" onClick={() => setChecklistItems((prev) => prev.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-[#EF4444]">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="erp-btn-secondary">Cancel</button>
          <button
            type="submit"
            disabled={!title.trim() || !(projectId || defaultProjectId) || createMutation.isPending}
            className="erp-btn-primary"
          >
            {createMutation.isPending ? 'Creating...' : 'Create Task'}
          </button>
        </div>
      </form>
    </FormDialog>
  );
};
