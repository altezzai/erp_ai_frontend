import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, FileText, MessageSquareHeart, Plus, Sparkles, Users } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { formatDate, formatDateTime, getApiErrorMessage } from '@/lib/utils';

export const ReportsFeedbackPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'reports' | 'meetings' | 'feedback'>('reports');

  // Report form
  const [reportType, setReportType] = useState<'daily' | 'weekly'>('daily');
  const [completedSummary, setCompletedSummary] = useState('');
  const [inProgressSummary, setInProgressSummary] = useState('');
  const [blockersSummary, setBlockersSummary] = useState('');
  const [nextPlanSummary, setNextPlanSummary] = useState('');

  // Meeting form
  const [meetingEmpId, setMeetingEmpId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [agenda, setAgenda] = useState('');

  // Feedback form
  const [fbEmpId, setFbEmpId] = useState('');
  const [fbCategory, setFbCategory] = useState('Work Quality');
  const [fbContent, setFbContent] = useState('');
  const [fbPrivate, setFbPrivate] = useState(false);

  const reportsQuery = useQuery({
    queryKey: ['employee-reports'],
    enabled: tab === 'reports',
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          reportType: string;
          reportDate: string;
          completedSummary?: string | null;
          blockersSummary?: string | null;
          status: string;
          employee?: { firstName: string; lastName: string };
        }>
      >(await api.get('/employee-reports')),
  });

  const meetingsQuery = useQuery({
    queryKey: ['meetings'],
    enabled: tab === 'meetings',
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          scheduledAt: string;
          agenda?: string | null;
          status: string;
          employee?: { firstName: string; lastName: string };
          manager?: { firstName: string; lastName: string };
        }>
      >(await api.get('/meetings')),
  });

  const feedbackQuery = useQuery({
    queryKey: ['feedback'],
    enabled: tab === 'feedback',
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          category: string;
          content: string;
          isPrivate: boolean;
          createdAt: string;
          employee?: { firstName: string; lastName: string };
          author?: { firstName: string; lastName: string };
        }>
      >(await api.get('/feedback')),
  });

  const loadWeeklyDraft = async () => {
    try {
      const draft = unwrap<{ completedSummary: string; inProgressSummary: string; blockersSummary: string }>(
        await api.get('/employee-reports/weekly-draft'),
      );
      setReportType('weekly');
      setCompletedSummary(draft.completedSummary);
      setInProgressSummary(draft.inProgressSummary);
      setBlockersSummary(draft.blockersSummary);
      toast({ title: 'Weekly draft prepared from your real tasks & worklogs', variant: 'info' });
    } catch (err) {
      toast({ title: 'Could not generate draft', description: getApiErrorMessage(err), variant: 'error' });
    }
  };

  const submitReportMutation = useMutation({
    mutationFn: () =>
      api.post(`/employee-reports/${reportType}`, {
        completedSummary,
        inProgressSummary,
        blockersSummary,
        nextPlanSummary,
      }),
    onSuccess: () => {
      setCompletedSummary('');
      setInProgressSummary('');
      setBlockersSummary('');
      setNextPlanSummary('');
      void queryClient.invalidateQueries({ queryKey: ['employee-reports'] });
      toast({ title: 'Work report submitted', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Submit failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const reviewReportMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/employee-reports/${id}/review`, { status: 'reviewed' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employee-reports'] });
      toast({ title: 'Report marked reviewed', variant: 'success' });
    },
  });

  const scheduleMeetingMutation = useMutation({
    mutationFn: () => api.post('/meetings', { employeeId: meetingEmpId, scheduledAt, agenda }),
    onSuccess: () => {
      setAgenda('');
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      toast({ title: '1:1 meeting scheduled', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const addFeedbackMutation = useMutation({
    mutationFn: () =>
      api.post('/feedback', {
        employeeId: fbEmpId,
        category: fbCategory,
        content: fbContent,
        isPrivate: fbPrivate,
      }),
    onSuccess: () => {
      setFbContent('');
      void queryClient.invalidateQueries({ queryKey: ['feedback'] });
      toast({ title: 'Feedback recorded', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Work Reports, 1:1 Meetings & Feedback"
        description="Submit daily/weekly progress updates, schedule 1:1s, and share structured feedback."
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button type="button" onClick={() => setTab('reports')} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium ${tab === 'reports' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}>
          <FileText className="h-4 w-4" /> Daily &amp; Weekly Reports
        </button>
        <button type="button" onClick={() => setTab('meetings')} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium ${tab === 'meetings' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}>
          <Users className="h-4 w-4" /> 1:1 Meetings
        </button>
        <button type="button" onClick={() => setTab('feedback')} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium ${tab === 'feedback' ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200'}`}>
          <MessageSquareHeart className="h-4 w-4" /> Feedback
        </button>
      </div>

      {tab === 'reports' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitReportMutation.mutate();
            }}
            className="erp-card p-6 lg:col-span-5 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#20243A]">Submit Work Report</h2>
              <button type="button" onClick={loadWeeklyDraft} className="inline-flex items-center gap-1 text-xs font-semibold text-[#635BDB] hover:underline">
                <Sparkles className="h-3.5 w-3.5" /> Auto-Draft Weekly
              </button>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setReportType('daily')} className={`flex-1 rounded-lg py-1.5 text-xs font-semibold border ${reportType === 'daily' ? 'bg-[#F1F0FE] border-[#635BDB] text-[#635BDB]' : 'border-slate-200 text-[#788096]'}`}>
                Daily Report
              </button>
              <button type="button" onClick={() => setReportType('weekly')} className={`flex-1 rounded-lg py-1.5 text-xs font-semibold border ${reportType === 'weekly' ? 'bg-[#F1F0FE] border-[#635BDB] text-[#635BDB]' : 'border-slate-200 text-[#788096]'}`}>
                Weekly Report
              </button>
            </div>
            <div>
              <label className="erp-label">Completed</label>
              <textarea rows={3} className="erp-input" value={completedSummary} onChange={(e) => setCompletedSummary(e.target.value)} placeholder="What did you complete?" />
            </div>
            <div>
              <label className="erp-label">In Progress</label>
              <textarea rows={2} className="erp-input" value={inProgressSummary} onChange={(e) => setInProgressSummary(e.target.value)} placeholder="Currently working on..." />
            </div>
            <div>
              <label className="erp-label">Challenges / Blockers</label>
              <textarea rows={2} className="erp-input" value={blockersSummary} onChange={(e) => setBlockersSummary(e.target.value)} placeholder="Any blockers needing help?" />
            </div>
            <div>
              <label className="erp-label">Next Plan</label>
              <input className="erp-input" value={nextPlanSummary} onChange={(e) => setNextPlanSummary(e.target.value)} placeholder="Focus for tomorrow / next week" />
            </div>
            <button type="submit" disabled={submitReportMutation.isPending} className="erp-btn-primary w-full">
              Submit {reportType === 'daily' ? 'Daily' : 'Weekly'} Report
            </button>
          </form>

          <div className="erp-card lg:col-span-7 divide-y divide-slate-100">
            {(reportsQuery.data ?? []).map((r) => (
              <div key={r.id} className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#20243A]">
                      {r.employee?.firstName} {r.employee?.lastName} • <span className="capitalize">{r.reportType}</span> ({formatDate(r.reportDate)})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.status} />
                    {r.status === 'submitted' && hasPermission('reports.review') && (
                      <button type="button" onClick={() => reviewReportMutation.mutate(r.id)} className="erp-btn-secondary py-1 text-xs text-[#16A34A]">
                        <Check className="h-3.5 w-3.5" /> Mark Reviewed
                      </button>
                    )}
                  </div>
                </div>
                {r.completedSummary && <p className="text-xs text-[#20243A] whitespace-pre-wrap">{r.completedSummary}</p>}
                {r.blockersSummary && <p className="text-xs text-[#EF4444]">Blockers: {r.blockersSummary}</p>}
              </div>
            ))}
            {(reportsQuery.data ?? []).length === 0 && (
              <p className="p-10 text-center text-sm text-[#788096]">No reports submitted yet.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'meetings' && (
        <div className="space-y-5">
          {hasPermission('feedback.manage') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                scheduleMeetingMutation.mutate();
              }}
              className="erp-card p-5 flex flex-wrap items-end gap-3"
            >
              <div className="w-52">
                <label className="erp-label">Employee</label>
                <EmployeeSelector value={meetingEmpId} onChange={setMeetingEmpId} />
              </div>
              <div className="w-52">
                <label className="erp-label">Date &amp; Time</label>
                <input required type="datetime-local" className="erp-input" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="erp-label">Agenda</label>
                <input className="erp-input" value={agenda} onChange={(e) => setAgenda(e.target.value)} placeholder="Career growth, sprint blockers..." />
              </div>
              <button type="submit" disabled={!meetingEmpId || !scheduledAt} className="erp-btn-primary">
                <Plus className="h-4 w-4" /> Schedule 1:1
              </button>
            </form>
          )}
          <div className="erp-card divide-y divide-slate-100">
            {(meetingsQuery.data ?? []).map((m) => (
              <div key={m.id} className="flex items-center justify-between px-5 py-4 text-sm">
                <div>
                  <p className="font-semibold text-[#20243A]">
                    1:1 — {m.employee?.firstName} {m.employee?.lastName} &amp; {m.manager?.firstName} {m.manager?.lastName}
                  </p>
                  <p className="text-xs text-[#788096]">{formatDateTime(m.scheduledAt)} {m.agenda ? `• ${m.agenda}` : ''}</p>
                </div>
                <StatusBadge status={m.status} />
              </div>
            ))}
            {(meetingsQuery.data ?? []).length === 0 && (
              <p className="p-8 text-center text-sm text-[#788096]">No 1:1 meetings scheduled.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'feedback' && (
        <div className="space-y-5">
          {hasPermission('feedback.manage') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addFeedbackMutation.mutate();
              }}
              className="erp-card p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <EmployeeSelector value={fbEmpId} onChange={setFbEmpId} placeholder="Select employee..." />
                <select className="erp-input" value={fbCategory} onChange={(e) => setFbCategory(e.target.value)}>
                  <option>Work Quality</option>
                  <option>Communication</option>
                  <option>Collaboration</option>
                  <option>Technical Skills</option>
                  <option>Leadership</option>
                  <option>Professional Growth</option>
                </select>
              </div>
              <textarea required rows={2} className="erp-input" value={fbContent} onChange={(e) => setFbContent(e.target.value)} placeholder="Write constructive feedback..." />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-[#788096] cursor-pointer">
                  <input type="checkbox" checked={fbPrivate} onChange={(e) => setFbPrivate(e.target.checked)} className="rounded border-slate-300 text-[#635BDB]" />
                  Confidential HR / Manager note (hidden from employee)
                </label>
                <button type="submit" disabled={!fbEmpId || !fbContent.trim()} className="erp-btn-primary text-xs">
                  Save Feedback
                </button>
              </div>
            </form>
          )}
          <div className="erp-card divide-y divide-slate-100">
            {(feedbackQuery.data ?? []).map((f) => (
              <div key={f.id} className="p-5 space-y-1 text-sm">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-[#20243A]">
                    {f.employee?.firstName} {f.employee?.lastName} • <span className="text-[#635BDB]">{f.category}</span>
                  </p>
                  <span className="text-xs text-[#788096]">{formatDateTime(f.createdAt)}</span>
                </div>
                <p className="text-xs text-[#20243A]">{f.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
