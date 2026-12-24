import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRightLeft, UserMinus, UserPlus } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { TeamSelector } from '@/components/common/TeamSelector';
import { FormDialog } from '@/components/common/FormDialog';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { getApiErrorMessage } from '@/lib/utils';
import type { ActivityLogItem, PaginatedResponse, Team } from '@/types/erp';

export const TeamDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const canAssign = hasPermission('teams:assign');

  const [addEmployeeId, setAddEmployeeId] = useState('');
  const [transferEmpId, setTransferEmpId] = useState<string | null>(null);
  const [targetTeamId, setTargetTeamId] = useState('');

  const { data: team, isLoading } = useQuery({
    queryKey: ['teams', id],
    queryFn: async () => unwrap<Team>(await api.get(`/teams/${id}`)),
  });

  const activityQuery = useQuery({
    queryKey: ['teams', id, 'activity'],
    queryFn: async () => unwrap<PaginatedResponse<ActivityLogItem>>(await api.get(`/teams/${id}/activity`)),
  });

  const addMutation = useMutation({
    mutationFn: () => api.post(`/teams/${id}/members`, { employeeId: addEmployeeId }),
    onSuccess: () => {
      setAddEmployeeId('');
      void queryClient.invalidateQueries({ queryKey: ['teams', id] });
      toast({ title: 'Member added to team', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Could not add member', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const removeMutation = useMutation({
    mutationFn: (empId: string) => api.delete(`/teams/${id}/members/${empId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teams', id] });
      toast({ title: 'Member removed from team', variant: 'success' });
    },
  });

  const transferMutation = useMutation({
    mutationFn: () =>
      api.post(`/teams/${id}/transfer`, {
        employeeId: transferEmpId,
        targetTeamId,
      }),
    onSuccess: () => {
      setTransferEmpId(null);
      setTargetTeamId('');
      void queryClient.invalidateQueries({ queryKey: ['teams', id] });
      toast({ title: 'Member transferred', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Transfer failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  if (isLoading || !team) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      <Link to="/teams" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#788096] hover:text-[#635BDB]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Teams
      </Link>

      <PageHeader
        title={`${team.name} (${team.code})`}
        description={team.description || 'Team profile and member directory'}
        actions={<StatusBadge status={team.status} />}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="erp-card p-6 lg:col-span-2 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#20243A]">
              Team Members ({team.members?.length ?? 0})
            </h2>
            {canAssign && (
              <div className="flex items-center gap-2">
                <EmployeeSelector value={addEmployeeId} onChange={setAddEmployeeId} placeholder="Add member..." className="w-56" />
                <button
                  type="button"
                  disabled={!addEmployeeId || addMutation.isPending}
                  onClick={() => addMutation.mutate()}
                  className="erp-btn-primary px-3 py-2"
                >
                  <UserPlus className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {(team.members ?? []).map((emp) => (
              <div key={emp.id} className="flex items-center justify-between py-3 gap-3">
                <Link to={`/employees/${emp.id}`} className="flex items-center gap-3 min-w-0">
                  <UserAvatar firstName={emp.firstName} lastName={emp.lastName} src={emp.profilePhotoUrl} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#20243A] hover:text-[#635BDB]">
                      {emp.firstName} {emp.lastName}
                      {team.leaderEmployeeId === emp.id && (
                        <span className="ml-2 rounded-md bg-[#F1F0FE] px-2 py-0.5 text-[11px] font-semibold text-[#635BDB]">
                          Leader
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-[#788096]">{emp.designation?.name || emp.email}</p>
                  </div>
                </Link>
                {canAssign && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setTransferEmpId(emp.id)}
                      className="rounded-lg p-1.5 text-[#788096] hover:bg-slate-100 hover:text-[#3985E8]"
                      title="Transfer to another team"
                    >
                      <ArrowRightLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeMutation.mutate(emp.id)}
                      className="rounded-lg p-1.5 text-[#788096] hover:bg-red-50 hover:text-[#EF4444]"
                      title="Remove from team"
                    >
                      <UserMinus className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
            {(team.members ?? []).length === 0 && (
              <p className="py-6 text-center text-sm text-[#788096]">No team members assigned yet.</p>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="erp-card p-6 space-y-3">
            <h3 className="text-sm font-semibold text-[#20243A]">Team Overview</h3>
            <div className="text-sm">
              <p className="text-xs text-[#788096]">Department</p>
              <p className="font-medium text-[#20243A]">{team.department?.name || 'Cross-functional'}</p>
            </div>
            <div className="text-sm">
              <p className="text-xs text-[#788096]">Team Leader</p>
              <p className="font-medium text-[#20243A]">
                {team.leader ? `${team.leader.firstName} ${team.leader.lastName}` : 'Unassigned'}
              </p>
            </div>
          </div>

          <div className="erp-card p-6">
            <h3 className="text-sm font-semibold text-[#20243A] mb-4">Activity History</h3>
            <ActivityTimeline items={activityQuery.data?.items ?? []} />
          </div>
        </div>
      </div>

      <FormDialog
        open={Boolean(transferEmpId)}
        onClose={() => setTransferEmpId(null)}
        title="Transfer Team Member"
        description="Move this member to another team."
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="erp-label">Target Team</label>
            <TeamSelector value={targetTeamId} onChange={setTargetTeamId} excludeId={team.id} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTransferEmpId(null)} className="erp-btn-secondary">Cancel</button>
            <button
              type="button"
              disabled={!targetTeamId || transferMutation.isPending}
              onClick={() => transferMutation.mutate()}
              className="erp-btn-primary"
            >
              Transfer
            </button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
};
