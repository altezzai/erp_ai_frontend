import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, FolderKanban, Save } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useToast } from '@/components/common/ToastNotification';
import { FormDialog } from '@/components/common/FormDialog';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { DepartmentSelector } from '@/components/common/DepartmentSelector';
import { TeamSelector } from '@/components/common/TeamSelector';
import { getApiErrorMessage } from '@/lib/utils';
import type { PriorityLevel, ProjectCategory, ProjectItem, ProjectStatus } from '@/types/level2';

const PROJECT_TYPES = [
  'Software Development',
  'Website Development',
  'Mobile Application',
  'Internal Project',
  'Marketing Project',
  'Research Project',
  'Client Project',
  'Custom Project',
];

function toDateInput(value?: string | null): string {
  if (!value) return '';
  return value.slice(0, 10);
}

interface EditProjectDialogProps {
  project: ProjectItem | null;
  onClose: () => void;
}

export const EditProjectDialog: React.FC<EditProjectDialogProps> = ({ project, onClose }) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [projectType, setProjectType] = useState('Software Development');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('planning');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [visibility, setVisibility] = useState<'organization' | 'team' | 'private'>('organization');
  const [projectManagerId, setProjectManagerId] = useState('');
  const [projectLeadId, setProjectLeadId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['project-categories'],
    enabled: Boolean(project),
    queryFn: async () => unwrap<ProjectCategory[]>(await api.get('/project-categories')),
  });

  useEffect(() => {
    if (!project) return;
    setName(project.name || '');
    setDescription(project.description || '');
    setProjectType(project.projectType || 'Software Development');
    setCategoryId(project.categoryId || '');
    setStatus(project.status || 'planning');
    setPriority(project.priority || 'medium');
    setVisibility(project.visibility || 'organization');
    setProjectManagerId(project.projectManagerId || '');
    setProjectLeadId(project.projectLeadId || '');
    setDepartmentId(project.departmentId || '');
    setTeamId(project.teamId || '');
    setStartDate(toDateInput(project.startDate));
    setEndDate(toDateInput(project.endDate));
  }, [project]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!project) return;
      return api.patch(`/projects/${project.id}`, {
        name: name.trim(),
        description: description.trim() || null,
        projectType,
        categoryId: categoryId || null,
        status,
        priority,
        visibility,
        projectManagerId: projectManagerId || null,
        projectLeadId: projectLeadId || null,
        departmentId: departmentId || null,
        teamId: teamId || null,
        startDate: startDate || null,
        endDate: endDate || null,
      });
    },
    onSuccess: () => {
      if (project) {
        void queryClient.invalidateQueries({ queryKey: ['projects'] });
        void queryClient.invalidateQueries({ queryKey: ['projects', project.id] });
        void queryClient.invalidateQueries({ queryKey: ['projects', project.id, 'dashboard'] });
        void queryClient.invalidateQueries({ queryKey: ['projects', project.id, 'members'] });
        void queryClient.invalidateQueries({ queryKey: ['projects-selector'] });
      }
      toast({
        title: 'Project updated',
        description: `${name.trim()} has been saved.`,
        variant: 'success',
      });
      onClose();
    },
    onError: (err) =>
      toast({
        title: 'Update failed',
        description: getApiErrorMessage(err, 'Could not update project'),
        variant: 'error',
      }),
  });

  return (
    <FormDialog
      open={Boolean(project)}
      onClose={onClose}
      title={project ? `Edit ${project.name}` : 'Edit Project'}
      description={project ? `Project Key: ${project.projectKey}` : undefined}
      maxWidth="lg"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateMutation.mutate();
        }}
        className="space-y-6"
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#635BDB]">
            <FolderKanban className="h-3.5 w-3.5" /> Project Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="erp-label">Project Name *</label>
              <input required className="erp-input" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="erp-label">Description</label>
              <textarea
                rows={3}
                className="erp-input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Goals, scope, or client details..."
              />
            </div>
            <div>
              <label className="erp-label">Project Type</label>
              <select className="erp-input" value={projectType} onChange={(e) => setProjectType(e.target.value)}>
                {PROJECT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="erp-label">Category</label>
              <select className="erp-input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">No category</option>
                {(categoriesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="erp-label">Status</label>
              <select
                className="erp-input"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              >
                <option value="planning">Planning</option>
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="on_hold">On Hold</option>
                <option value="under_review">Under Review</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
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
              <label className="erp-label">Visibility</label>
              <select
                className="erp-input"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'organization' | 'team' | 'private')}
              >
                <option value="organization">Organization</option>
                <option value="team">Team</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#635BDB]">
            <Calendar className="h-3.5 w-3.5" /> Ownership &amp; Schedule
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">Project Manager</label>
              <EmployeeSelector value={projectManagerId} onChange={setProjectManagerId} placeholder="Select manager" />
            </div>
            <div>
              <label className="erp-label">Project Lead</label>
              <EmployeeSelector value={projectLeadId} onChange={setProjectLeadId} placeholder="Select lead" />
            </div>
            <div>
              <label className="erp-label">Department</label>
              <DepartmentSelector value={departmentId} onChange={setDepartmentId} />
            </div>
            <div>
              <label className="erp-label">Team</label>
              <TeamSelector value={teamId} onChange={setTeamId} />
            </div>
            <div>
              <label className="erp-label">Start Date</label>
              <input type="date" className="erp-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Target End Date</label>
              <input type="date" className="erp-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className="erp-btn-secondary">Cancel</button>
          <button type="submit" disabled={updateMutation.isPending} className="erp-btn-primary">
            <Save className="h-4 w-4" />
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </FormDialog>
  );
};
