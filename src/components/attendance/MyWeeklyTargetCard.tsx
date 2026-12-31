import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, ChevronLeft, ChevronRight, Clock, Target } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { getElapsedMs, useLiveClock } from '@/hooks/useLiveClock';
import { formatDate } from '@/lib/utils';

export function getMondayIso(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftWeekIso(weekStartIso: string, deltaWeeks: number): string {
  const [y, m, day] = weekStartIso.split('-').map(Number);
  const d = new Date(y, m - 1, day);
  d.setDate(d.getDate() + deltaWeeks * 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface MyWeeklyTargetResponse {
  weekStart: string;
  weekEnd: string;
  targetHours: number;
  workedHours: number;
  remainingHours: number;
  extraHours: number;
  progressPercent: number;
  status: 'achieved' | 'pending';
  targetSource: 'employee_override' | 'week_override' | 'default';
  overrideReason?: string | null;
}

export const MyWeeklyTargetCard: React.FC = () => {
  const { user, hasRole } = useAuth();
  const currentWeekMonday = getMondayIso();
  const [weekStart, setWeekStart] = useState(currentWeekMonday);

  const isAdmin = Boolean(user?.isSuperAdmin || hasRole('org_admin'));
  const showPersonal = !isAdmin && Boolean(user?.employee?.id);

  const targetQuery = useQuery({
    queryKey: ['attendance', 'weekly-targets', 'my', weekStart],
    enabled: showPersonal,
    queryFn: async () =>
      unwrap<MyWeeklyTargetResponse>(
        await api.get('/attendance/weekly-targets/my', { params: { weekStart } }),
      ),
    retry: false,
  });

  const myAttQuery = useQuery({
    queryKey: ['attendance', 'my'],
    enabled: showPersonal && weekStart === currentWeekMonday,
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

  const activeCheckInAt =
    weekStart === currentWeekMonday &&
    myAttQuery.data?.today?.checkInAt &&
    !myAttQuery.data?.today?.checkOutAt
      ? myAttQuery.data.today.checkInAt
      : null;

  const now = useLiveClock(Boolean(activeCheckInAt), 15_000);

  if (!showPersonal || targetQuery.isError) return null;

  const data = targetQuery.data;
  const liveSessionHours = activeCheckInAt ? getElapsedMs(activeCheckInAt, now) / 3_600_000 : 0;
  const liveWorkedHours = data ? Number((data.workedHours + liveSessionHours).toFixed(2)) : 0;
  const liveRemainingHours = data ? Math.max(0, Number((data.targetHours - liveWorkedHours).toFixed(2))) : 0;
  const liveExtraHours = data ? Math.max(0, Number((liveWorkedHours - data.targetHours).toFixed(2))) : 0;
  const isAchieved = data ? liveWorkedHours >= data.targetHours : false;
  const pct =
    data && data.targetHours > 0
      ? Math.min(100, Math.max(0, Math.round((liveWorkedHours / data.targetHours) * 100)))
      : 0;

  return (
    <div className="erp-card mb-6 p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              isAchieved ? 'bg-emerald-50 text-[#16A34A]' : 'bg-[#F1F0FE] text-[#635BDB]'
            }`}
          >
            {isAchieved ? <CheckCircle2 className="h-5 w-5" /> : <Target className="h-5 w-5" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[#20243A]">My Weekly Target Hours</p>
              {data && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isAchieved
                      ? 'bg-emerald-50 text-[#16A34A]'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {isAchieved ? 'Achieved' : 'Pending'}
                </span>
              )}
              {data && data.targetSource !== 'default' && (
                <span className="rounded-full bg-[#F1F0FE] px-2 py-0.5 text-[10px] font-semibold text-[#635BDB]">
                  {data.targetSource === 'employee_override' ? 'Custom Target' : 'Adjusted Week'}
                </span>
              )}
            </div>
            <p className="text-xs text-[#788096]">
              {data
                ? `${formatDate(data.weekStart)} – ${formatDate(data.weekEnd)}`
                : 'Loading weekly target...'}
              {data?.overrideReason ? ` • ${data.overrideReason}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftWeekIso(w, -1))}
            className="erp-btn-secondary p-1.5"
            title="Previous week"
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {weekStart !== currentWeekMonday && (
            <button
              type="button"
              onClick={() => setWeekStart(currentWeekMonday)}
              className="erp-btn-secondary py-1.5 px-2.5 text-xs"
            >
              This Week
            </button>
          )}
          <button
            type="button"
            onClick={() => setWeekStart((w) => shiftWeekIso(w, 1))}
            className="erp-btn-secondary p-1.5"
            title="Next week"
            aria-label="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {data && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#20243A] inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#788096]" />
              {liveWorkedHours}h <span className="font-normal text-[#788096]">/ {data.targetHours}h target</span>
              {activeCheckInAt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#16A34A]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A] animate-pulse" /> live
                </span>
              )}
            </span>
            <span className={isAchieved ? 'font-semibold text-[#16A34A]' : 'font-medium text-amber-700'}>
              {isAchieved
                ? liveExtraHours > 0
                  ? `Target achieved (+${liveExtraHours}h extra)`
                  : 'Target achieved'
                : `${liveRemainingHours}h remaining`}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isAchieved
                  ? 'bg-gradient-to-r from-[#16A34A] to-[#14B8A6]'
                  : 'bg-gradient-to-r from-[#635BDB] to-[#3985E8]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
