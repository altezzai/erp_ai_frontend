import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Columns3, Kanban, Layers, Plus } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { FormDialog } from '@/components/common/FormDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ProjectSelector } from '@/components/projects/ProjectSelector';
import { getApiErrorMessage } from '@/lib/utils';
import type { BoardItem } from '@/types/level3';

export const BoardsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [filterProjectId, setFilterProjectId] = useState('');
  const [filterType, setFilterType] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [projectId, setProjectId] = useState('');
  const [boardType, setBoardType] = useState<'kanban' | 'scrum'>('kanban');
  const [description, setDescription] = useState('');

  const { data: boards, isLoading } = useQuery({
    queryKey: ['boards', { filterProjectId, filterType }],
    queryFn: async () =>
      unwrap<BoardItem[]>(
        await api.get('/boards', {
          params: {
            projectId: filterProjectId || undefined,
            boardType: filterType || undefined,
          },
        }),
      ),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/boards', {
        name,
        projectId,
        boardType,
        description: description || undefined,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setName('');
      setDescription('');
      void queryClient.invalidateQueries({ queryKey: ['boards'] });
      toast({ title: 'Board created', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Create failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  return (
    <div>
      <PageHeader
        title="Agile Boards"
        description="Manage Kanban flow boards and Scrum sprint boards connected directly to your project tasks."
        actions={
          hasPermission('project.update') && (
            <button type="button" onClick={() => setCreateOpen(true)} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> Create Board
            </button>
          )
        }
      />

      <div className="erp-card mb-6 p-4 flex flex-wrap items-center gap-3">
        <ProjectSelector
          value={filterProjectId}
          onChange={setFilterProjectId}
          placeholder="All Projects"
          className="w-auto min-w-[200px]"
        />
        <select
          className="erp-input w-auto min-w-[160px]"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="">All Board Types</option>
          <option value="kanban">Kanban Boards</option>
          <option value="scrum">Scrum Boards</option>
        </select>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : (boards ?? []).length === 0 ? (
        <div className="erp-card">
          <EmptyState
            icon={<Kanban className="h-7 w-7" />}
            title="No Agile boards yet"
            description="Create a Kanban board for continuous flow or a Scrum board for sprint-based delivery."
            action={
              hasPermission('project.update') && (
                <button type="button" onClick={() => setCreateOpen(true)} className="erp-btn-primary">
                  <Plus className="h-4 w-4" /> Create Board
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {(boards ?? []).map((b) => (
            <Link
              key={b.id}
              to={`/boards/${b.id}`}
              className="erp-card p-5 space-y-4 hover:shadow-soft hover:border-[#635BDB]/40 transition group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
                      b.boardType === 'scrum'
                        ? 'bg-gradient-to-br from-[#635BDB] to-[#14B8A6]'
                        : 'bg-gradient-to-br from-[#3985E8] to-[#635BDB]'
                    }`}
                  >
                    {b.boardType === 'scrum' ? <Layers className="h-5 w-5" /> : <Columns3 className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-[#20243A] group-hover:text-[#635BDB]">
                      {b.name}
                    </h3>
                    <p className="text-xs text-[#788096]">
                      {b.project?.name} ({b.project?.projectKey})
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#F1F0FE] px-2.5 py-0.5 text-xs font-semibold text-[#635BDB] uppercase">
                  {b.boardType}
                </span>
              </div>
              <p className="text-xs text-[#788096] line-clamp-2">
                {b.description || 'Customizable Agile board with live WebSocket sync.'}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                {(b.columns ?? []).map((c) => (
                  <span key={c.id} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#20243A]">
                    {c.name}
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}

      <FormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Agile Board"
        description="Default columns (To Do, In Progress, In Review, Completed) are provisioned automatically."
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Board Name *</label>
            <input required className="erp-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Core Engineering Scrum" />
          </div>
          <div>
            <label className="erp-label">Project *</label>
            <ProjectSelector value={projectId} onChange={setProjectId} />
          </div>
          <div>
            <label className="erp-label">Board Type</label>
            <select className="erp-input" value={boardType} onChange={(e) => setBoardType(e.target.value as 'kanban' | 'scrum')}>
              <option value="kanban">Kanban (Continuous Flow)</option>
              <option value="scrum">Scrum (Backlog &amp; Sprints)</option>
            </select>
          </div>
          <div>
            <label className="erp-label">Description</label>
            <textarea rows={2} className="erp-input" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={!name.trim() || !projectId || createMutation.isPending} className="erp-btn-primary">
              Create Board
            </button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
};
