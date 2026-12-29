import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Clock, LogIn, LogOut } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useToast } from '@/components/common/ToastNotification';
import { formatDateTime, getApiErrorMessage } from '@/lib/utils';

type WorkMode = 'office' | 'wfh' | 'remote';

export const AttendanceQuickCard: React.FC = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [workMode, setWorkMode] = useState<WorkMode>('office');

  const myAttQuery = useQuery({
    queryKey: ['attendance', 'my'],
    queryFn: async () =>
      unwrap<{
        today: {
          id: string;
          checkInAt: string | null;
          checkOutAt: string | null;
          workedMinutes: number;
          status: string;
        } | null;
      }>(await api.get('/attendance/my-records')),
    retry: false,
  });

  const checkInMutation = useMutation({
    mutationFn: () => api.post('/attendance/check-in', { workMode }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      toast({ title: 'Checked in!', description: 'Your attendance has been marked for today.', variant: 'success' });
    },
    onError: (err) =>
      toast({
        title: 'Check-in failed',
        description: getApiErrorMessage(err),
        variant: 'error',
      }),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => api.post('/attendance/check-out', {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      toast({ title: 'Checked out!', description: 'Have a great rest of your day.', variant: 'success' });
    },
    onError: (err) =>
      toast({
        title: 'Check-out failed',
        description: getApiErrorMessage(err),
        variant: 'error',
      }),
  });

  if (myAttQuery.isError) return null;

  const todayRec = myAttQuery.data?.today;
  const isCheckedIn = Boolean(todayRec?.checkInAt);
  const isCheckedOut = Boolean(todayRec?.checkOutAt);
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="erp-card mb-6 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#F1F0FE]/70 via-white to-[#EEF6FE]/50">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#635BDB]/10 text-[#635BDB]">
          {isCheckedOut ? <CheckCircle2 className="h-5 w-5 text-[#16A34A]" /> : <Clock className="h-5 w-5" />}
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-[#20243A]">Today&rsquo;s Attendance</p>
            <span className="text-xs text-[#788096]">• {todayLabel}</span>
            {isCheckedIn && !isCheckedOut && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#16A34A]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A] animate-pulse" /> Working
              </span>
            )}
            {isCheckedOut && (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#20243A]">
                Completed ({((todayRec?.workedMinutes ?? 0) / 60).toFixed(1)}h)
              </span>
            )}
          </div>
          <p className="text-xs text-[#788096]">
            {myAttQuery.isLoading
              ? 'Loading your attendance status...'
              : isCheckedIn
                ? `Checked in at ${formatDateTime(todayRec!.checkInAt!)}${isCheckedOut ? ` • Checked out at ${formatDateTime(todayRec!.checkOutAt!)}` : ''}`
                : 'You have not checked in yet today. Mark your attendance to start your day.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {!myAttQuery.isLoading && !isCheckedIn && (
          <>
            <select
              aria-label="Work mode"
              className="erp-input w-40 py-2 text-xs"
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value as WorkMode)}
            >
              <option value="office">Office</option>
              <option value="wfh">Work From Home</option>
              <option value="remote">Remote</option>
            </select>
            <button
              type="button"
              onClick={() => checkInMutation.mutate()}
              disabled={checkInMutation.isPending}
              className="erp-btn-primary"
            >
              <LogIn className="h-4 w-4" />
              {checkInMutation.isPending ? 'Checking in...' : 'Check In'}
            </button>
          </>
        )}

        {!myAttQuery.isLoading && isCheckedIn && !isCheckedOut && (
          <button
            type="button"
            onClick={() => checkOutMutation.mutate()}
            disabled={checkOutMutation.isPending}
            className="erp-btn-danger"
          >
            <LogOut className="h-4 w-4" />
            {checkOutMutation.isPending ? 'Checking out...' : 'Check Out'}
          </button>
        )}

        <Link
          to="/attendance"
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-[#635BDB] hover:bg-[#F1F0FE] transition"
        >
          History &amp; Leave <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
};
