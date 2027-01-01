import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, LogIn, LogOut, MapPin } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { getCurrentPosition } from '@/lib/geolocation';
import { formatElapsedHms, getElapsedMs, useLiveClock } from '@/hooks/useLiveClock';
import { formatDateTime, getApiErrorMessage } from '@/lib/utils';

type WorkMode = 'office' | 'wfh' | 'remote';

export const AttendanceQuickCard: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [workMode, setWorkMode] = useState<WorkMode>('office');
  const [checkInNote, setCheckInNote] = useState('');
  const [geofenceError, setGeofenceError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const showPersonalAttendance = Boolean(user?.employee?.id);
  const geofenceActive = Boolean(user?.organization?.officeGeofenceEnabled);
  const workPolicy = user?.employee?.workPolicy ?? 'office_only';

  const wfhTodayQuery = useQuery({
    queryKey: ['wfh-requests', 'today'],
    enabled: showPersonalAttendance && workPolicy === 'office_only',
    queryFn: async () =>
      unwrap<{ hasApprovedWfhToday: boolean; request?: { reason?: string } | null }>(
        await api.get('/wfh-requests/today'),
      ),
    retry: false,
  });

  const hasApprovedWfhToday = Boolean(wfhTodayQuery.data?.hasApprovedWfhToday);

  const allowedModes = useMemo<WorkMode[]>(() => {
    if (workPolicy === 'remote') return ['remote', 'wfh'];
    if (workPolicy === 'hybrid') return ['office', 'wfh'];
    return hasApprovedWfhToday ? ['office', 'wfh'] : ['office'];
  }, [workPolicy, hasApprovedWfhToday]);

  useEffect(() => {
    if (!allowedModes.includes(workMode)) {
      setWorkMode(allowedModes[0]);
    } else if (workPolicy === 'office_only' && hasApprovedWfhToday && workMode === 'office') {
      // Keep user choice, or they can switch freely between Office and approved WFH
    }
  }, [allowedModes, workMode, workPolicy, hasApprovedWfhToday]);

  const needsRemoteNote = workPolicy === 'hybrid' && workMode === 'wfh';

  const myAttQuery = useQuery({
    queryKey: ['attendance', 'my'],
    enabled: showPersonalAttendance,
    queryFn: async () =>
      unwrap<{
        today: {
          id: string;
          checkInAt: string | null;
          checkOutAt: string | null;
          workedMinutes: number;
          status: string;
          workMode?: string;
          checkInDistanceMeters?: number | null;
        } | null;
      }>(await api.get('/attendance/my-records')),
    retry: false,
  });

  const checkInMutation = useMutation({
    mutationFn: async (selectedMode: WorkMode) => {
      setGeofenceError(null);
      const sendWithGps = async () => {
        setLocating(true);
        try {
          const coords = await getCurrentPosition();
          return await api.post('/attendance/check-in', {
            workMode: selectedMode,
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracyMeters: coords.accuracyMeters,
          });
        } finally {
          setLocating(false);
        }
      };

      if (selectedMode === 'office' && geofenceActive) {
        return sendWithGps();
      }

      try {
        return await api.post('/attendance/check-in', {
          workMode: selectedMode,
          notes: checkInNote.trim() || undefined,
        });
      } catch (err) {
        const msg = getApiErrorMessage(err, '').toLowerCase();
        if (selectedMode === 'office' && msg.includes('location')) {
          return sendWithGps();
        }
        throw err;
      }
    },
    onSuccess: () => {
      setGeofenceError(null);
      setCheckInNote('');
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      toast({ title: 'Checked in!', description: 'Your attendance has been marked for today.', variant: 'success' });
    },
    onError: (err) => {
      const msg = err instanceof Error && !('response' in err)
        ? err.message
        : getApiErrorMessage(err, 'Check-in failed');
      if (workMode === 'office' && (geofenceActive || msg.toLowerCase().includes('location') || msg.toLowerCase().includes('away from the office'))) {
        setGeofenceError(msg);
      }
      toast({
        title: 'Check-in failed',
        description: msg,
        variant: 'error',
      });
    },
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

  if (!showPersonalAttendance || myAttQuery.isError) return null;

  const todayRec = myAttQuery.data?.today;
  const isCheckedIn = Boolean(todayRec?.checkInAt);
  const isCheckedOut = Boolean(todayRec?.checkOutAt);
  const isActivelyWorking = isCheckedIn && !isCheckedOut;
  const now = useLiveClock(isActivelyWorking, 1000);
  const liveTimerText = isActivelyWorking ? formatElapsedHms(getElapsedMs(todayRec?.checkInAt, now)) : '';
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="erp-card mb-6 p-5 space-y-3 bg-gradient-to-r from-[#F1F0FE]/70 via-white to-[#EEF6FE]/50">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#635BDB]/10 text-[#635BDB]">
            {isCheckedOut ? <CheckCircle2 className="h-5 w-5 text-[#16A34A]" /> : <Clock className="h-5 w-5" />}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[#20243A]">Today&rsquo;s Attendance</p>
              <span className="text-xs text-[#788096]">• {todayLabel}</span>
              {isActivelyWorking && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#16A34A]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A] animate-pulse" />
                  Working • <span className="font-mono">{liveTimerText}</span>
                </span>
              )}
              {isCheckedOut && (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#20243A]">
                  Completed ({((todayRec?.workedMinutes ?? 0) / 60).toFixed(1)}h)
                </span>
              )}
              {isCheckedIn && todayRec?.checkInDistanceMeters != null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F0FE] px-2 py-0.5 text-[11px] font-medium text-[#635BDB]">
                  <MapPin className="h-3 w-3" /> {Math.round(todayRec.checkInDistanceMeters)}m from office
                </span>
              )}
            </div>
            <p className="text-xs text-[#788096]">
              {myAttQuery.isLoading
                ? 'Loading your attendance status...'
                : isCheckedIn
                  ? `Checked in at ${formatDateTime(todayRec!.checkInAt!)}${isCheckedOut ? ` • Checked out at ${formatDateTime(todayRec!.checkOutAt!)}` : ''}`
                  : workMode === 'office' && geofenceActive
                    ? `Office check-in verifies your location within ${user?.organization?.officeRadiusMeters ?? 200}m of ${user?.organization?.officeLocationLabel || 'the office'}.`
                    : 'You have not checked in yet today. Mark your attendance to start your day.'}
            </p>
            {!isCheckedOut && (
              <p className="text-[11px] text-[#788096]">
                Forgot to check out? Open shifts are automatically checked out at shift end (11:55 PM IST).
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!myAttQuery.isLoading && !isCheckedIn && (
            <>
              <select
                aria-label="Work mode"
                className="erp-input w-40 py-2 text-xs"
                value={workMode}
                disabled={allowedModes.length === 1}
                onChange={(e) => {
                  setWorkMode(e.target.value as WorkMode);
                  setGeofenceError(null);
                }}
              >
                {allowedModes.includes('office') && <option value="office">Office</option>}
                {allowedModes.includes('wfh') && (
                  <option value="wfh">
                    {hasApprovedWfhToday ? 'Work From Home (Approved)' : 'Work From Home'}
                  </option>
                )}
                {allowedModes.includes('remote') && <option value="remote">Remote</option>}
              </select>
              {needsRemoteNote && (
                <input
                  type="text"
                  aria-label="Reason for WFH or Remote"
                  className="erp-input w-52 py-2 text-xs"
                  placeholder={workMode === 'wfh' ? 'WFH reason (required)...' : 'Remote reason (required)...'}
                  value={checkInNote}
                  onChange={(e) => setCheckInNote(e.target.value)}
                />
              )}
              <button
                type="button"
                onClick={() => checkInMutation.mutate(workMode)}
                disabled={checkInMutation.isPending || locating || (needsRemoteNote && !checkInNote.trim())}
                className="erp-btn-primary"
                title={needsRemoteNote && !checkInNote.trim() ? 'Please enter a short reason first' : undefined}
              >
                <LogIn className="h-4 w-4" />
                {locating ? 'Locating...' : checkInMutation.isPending ? 'Checking in...' : 'Check In'}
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

      {geofenceError && !isCheckedIn && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <span>{geofenceError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {allowedModes.includes('wfh') ? (
              <button
                type="button"
                onClick={() => {
                  setWorkMode('wfh');
                  setGeofenceError(null);
                }}
                className="erp-btn-secondary py-1 px-2.5 text-xs bg-white"
              >
                Switch to WFH
              </button>
            ) : (
              <Link to="/attendance?tab=wfh" className="erp-btn-secondary py-1 px-2.5 text-xs bg-white">
                Request WFH
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
