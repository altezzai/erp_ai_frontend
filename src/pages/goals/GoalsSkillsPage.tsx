import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Plus, Target } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/FormDialog';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { ProjectProgress } from '@/components/projects/ProjectBadges';
import { formatDate, getApiErrorMessage } from '@/lib/utils';

export const GoalsSkillsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'goals' | 'skills'>('goals');
  const [goalOpen, setGoalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [targetValue, setTargetValue] = useState('100');
  const [dueDate, setDueDate] = useState('');

  // Assign skill state
  const [skillEmpId, setSkillEmpId] = useState('');
  const [skillId, setSkillId] = useState('');
  const [skillLevel, setSkillLevel] = useState<'beginner' | 'intermediate' | 'advanced' | 'expert'>('intermediate');

  const goalsQuery = useQuery({
    queryKey: ['employee-goals'],
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          title: string;
          goalType: string;
          targetValue: number;
          currentValue: number;
          progressPercent: number;
          dueDate?: string | null;
          status: string;
          employee?: { firstName: string; lastName: string } | null;
        }>
      >(await api.get('/employee-goals')),
  });

  const skillsCatalogQuery = useQuery({
    queryKey: ['skills', 'catalog'],
    enabled: tab === 'skills',
    queryFn: async () => unwrap<Array<{ id: string; name: string; category: string }>>(await api.get('/skills')),
  });

  const skillMatrixQuery = useQuery({
    queryKey: ['skills', 'matrix'],
    enabled: tab === 'skills',
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          level: string;
          isVerified: boolean;
          skill: { name: string; category: string };
          employee: { firstName: string; lastName: string };
        }>
      >(await api.get('/skills/matrix')),
  });

  const createGoalMutation = useMutation({
    mutationFn: () =>
      api.post('/employee-goals', {
        title,
        employeeId: employeeId || null,
        targetValue: Number(targetValue) || 100,
        dueDate: dueDate || undefined,
      }),
    onSuccess: () => {
      setGoalOpen(false);
      setTitle('');
      void queryClient.invalidateQueries({ queryKey: ['employee-goals'] });
      toast({ title: 'Goal created', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const updateProgressMutation = useMutation({
    mutationFn: ({ id, currentValue }: { id: string; currentValue: number }) =>
      api.post(`/employee-goals/${id}/progress`, { currentValue }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employee-goals'] });
      toast({ title: 'Goal progress updated', variant: 'success' });
    },
  });

  const assignSkillMutation = useMutation({
    mutationFn: () => api.post('/skills/assign', { employeeId: skillEmpId, skillId, level: skillLevel }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['skills', 'matrix'] });
      toast({ title: 'Skill assessment saved', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const verifySkillMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/skills/assessments/${id}/verify`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['skills', 'matrix'] });
      toast({ title: 'Skill verified', variant: 'success' });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Goals, KPIs & Skills Matrix"
        description="Track measurable individual and team goals alongside verified employee competencies."
        actions={
          hasPermission('goals.manage') && (
            <button type="button" onClick={() => setGoalOpen(true)} className="erp-btn-primary">
              <Plus className="h-4 w-4" /> New Goal
            </button>
          )
        }
      />

      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('goals')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium ${tab === 'goals' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}
        >
          <Target className="h-4 w-4" /> Goals &amp; KPIs
        </button>
        <button
          type="button"
          onClick={() => setTab('skills')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium ${tab === 'skills' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}
        >
          <Award className="h-4 w-4" /> Skills &amp; Growth
        </button>
      </div>

      {tab === 'goals' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(goalsQuery.data ?? []).map((g) => (
            <div key={g.id} className="erp-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#20243A]">{g.title}</h3>
                  <p className="text-xs text-[#788096]">
                    {g.employee ? `${g.employee.firstName} ${g.employee.lastName}` : 'Organization Goal'} • Due {formatDate(g.dueDate)}
                  </p>
                </div>
                <StatusBadge status={g.status} />
              </div>
              <ProjectProgress value={g.progressPercent} />
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-[#788096]">
                  Progress: <strong className="text-[#20243A]">{g.currentValue} / {g.targetValue}</strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateProgressMutation.mutate({
                      id: g.id,
                      currentValue: Math.min(g.targetValue, g.currentValue + Math.max(1, Math.round(g.targetValue * 0.1))),
                    })
                  }
                  className="text-[#635BDB] font-semibold hover:underline"
                >
                  +10% Check-in
                </button>
              </div>
            </div>
          ))}
          {(goalsQuery.data ?? []).length === 0 && (
            <p className="text-sm text-[#788096] col-span-2 text-center py-10">No goals defined yet.</p>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="erp-card p-5 flex flex-wrap items-end gap-3">
            <div className="w-52">
              <label className="erp-label">Employee</label>
              <EmployeeSelector value={skillEmpId} onChange={setSkillEmpId} />
            </div>
            <div className="w-52">
              <label className="erp-label">Skill</label>
              <select className="erp-input" value={skillId} onChange={(e) => setSkillId(e.target.value)}>
                <option value="">Select skill...</option>
                {(skillsCatalogQuery.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.category})</option>
                ))}
              </select>
            </div>
            <div className="w-40">
              <label className="erp-label">Level</label>
              <select className="erp-input" value={skillLevel} onChange={(e) => setSkillLevel(e.target.value as typeof skillLevel)}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
            </div>
            <button
              type="button"
              disabled={!skillEmpId || !skillId || assignSkillMutation.isPending}
              onClick={() => assignSkillMutation.mutate()}
              className="erp-btn-primary"
            >
              Save Skill
            </button>
          </div>

          <div className="erp-card divide-y divide-slate-100">
            {(skillMatrixQuery.data ?? []).map((row) => (
              <div key={row.id} className="flex items-center justify-between px-5 py-3.5 text-sm">
                <div>
                  <p className="font-semibold text-[#20243A]">
                    {row.employee?.firstName} {row.employee?.lastName} — {row.skill?.name}
                  </p>
                  <p className="text-xs text-[#788096] capitalize">{row.skill?.category} • Level: {row.level}</p>
                </div>
                <div className="flex items-center gap-2">
                  {row.isVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-[#16A34A]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                    </span>
                  ) : (
                    hasPermission('skills.manage') && (
                      <button type="button" onClick={() => verifySkillMutation.mutate(row.id)} className="erp-btn-secondary py-1 text-xs">
                        Verify
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
            {(skillMatrixQuery.data ?? []).length === 0 && (
              <p className="p-8 text-center text-sm text-[#788096]">No skill assessments recorded yet.</p>
            )}
          </div>
        </div>
      )}

      <FormDialog open={goalOpen} onClose={() => setGoalOpen(false)} title="Create Goal / KPI" maxWidth="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createGoalMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="erp-label">Goal Title *</label>
            <input required className="erp-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Deliver 95% on-time sprint tasks" />
          </div>
          <div>
            <label className="erp-label">Assignee (optional)</label>
            <EmployeeSelector value={employeeId} onChange={setEmployeeId} placeholder="Team / Org Goal" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="erp-label">Target Value</label>
              <input type="number" min={1} className="erp-input" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Due Date</label>
              <input type="date" className="erp-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setGoalOpen(false)} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={createGoalMutation.isPending} className="erp-btn-primary">Create Goal</button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
};
