import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Calendar, Clock, Crosshair, ExternalLink, MapPin, Plus, Save, Trash2 } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { getCurrentPosition } from '@/lib/geolocation';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FileUploader } from '@/components/common/FileUploader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { getApiErrorMessage } from '@/lib/utils';
import type { Organization } from '@/types/erp';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const OrganizationPage: React.FC = () => {
  const { hasPermission, refreshProfile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const canEdit = hasPermission('organization:edit');

  const { data: org, isLoading } = useQuery({
    queryKey: ['organization', 'current'],
    queryFn: async () => unwrap<Organization>(await api.get('/organizations/current')),
  });

  const [form, setForm] = useState<Partial<Organization>>({});
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayName, setNewHolidayName] = useState('');
  const [locatingOffice, setLocatingOffice] = useState(false);

  useEffect(() => {
    if (org) {
      setForm(org);
    }
  }, [org]);

  const updateMutation = useMutation({
    mutationFn: (payload: Partial<Organization>) => api.patch('/organizations/current', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['organization', 'current'] });
      await refreshProfile();
      toast({ title: 'Organization updated', description: 'Changes saved successfully.', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const logoMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.post('/organizations/current/logo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['organization', 'current'] });
      await refreshProfile();
      toast({ title: 'Logo updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Upload failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const toggleDay = (day: string) => {
    const current = form.workingDays ?? [];
    const next = current.includes(day) ? current.filter((d) => d !== day) : [...current, day];
    setForm({ ...form, workingDays: next });
  };

  const addHoliday = () => {
    if (!newHolidayDate || !newHolidayName.trim()) return;
    const next = [...(form.holidayCalendar ?? []), { date: newHolidayDate, name: newHolidayName.trim() }];
    setForm({ ...form, holidayCalendar: next });
    setNewHolidayDate('');
    setNewHolidayName('');
  };

  const removeHoliday = (index: number) => {
    const next = (form.holidayCalendar ?? []).filter((_, i) => i !== index);
    setForm({ ...form, holidayCalendar: next });
  };

  const handleUseCurrentLocation = async () => {
    setLocatingOffice(true);
    try {
      const coords = await getCurrentPosition();
      setForm((prev) => ({
        ...prev,
        officeLatitude: coords.latitude,
        officeLongitude: coords.longitude,
      }));
      toast({
        title: 'Office coordinates captured',
        description: `${coords.latitude}, ${coords.longitude} (±${coords.accuracyMeters}m accuracy)`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Could not get location',
        description: err instanceof Error ? err.message : 'Location unavailable',
        variant: 'error',
      });
    } finally {
      setLocatingOffice(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = form.officeLatitude !== undefined && form.officeLatitude !== null && String(form.officeLatitude) !== ''
      ? Number(form.officeLatitude)
      : null;
    const lng = form.officeLongitude !== undefined && form.officeLongitude !== null && String(form.officeLongitude) !== ''
      ? Number(form.officeLongitude)
      : null;
    const radius = Number(form.officeRadiusMeters ?? 200);

    updateMutation.mutate({
      name: form.name,
      email: form.email ?? undefined,
      phone: form.phone ?? undefined,
      website: form.website ?? undefined,
      address: form.address ?? undefined,
      city: form.city ?? undefined,
      state: form.state ?? undefined,
      country: form.country ?? undefined,
      postalCode: form.postalCode ?? undefined,
      timezone: form.timezone,
      currency: form.currency,
      financialYearLabel: form.financialYearLabel,
      workingDays: form.workingDays,
      workingHours: form.workingHours,
      holidayCalendar: form.holidayCalendar,
      officeGeofenceEnabled: Boolean(form.officeGeofenceEnabled),
      officeLatitude: lat,
      officeLongitude: lng,
      officeRadiusMeters: Number.isFinite(radius) ? Math.min(5000, Math.max(50, radius)) : 200,
      officeLocationLabel: form.officeLocationLabel?.trim() || null,
      status: form.status,
    });
  };

  if (isLoading) return <LoadingSkeleton rows={8} />;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <PageHeader
        title="Organization Profile"
        description="Manage company identity, regional preferences, office schedule, and holidays."
        actions={
          canEdit && (
            <button type="submit" disabled={updateMutation.isPending} className="erp-btn-primary">
              <Save className="h-4 w-4" />
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Identity & Logo */}
        <div className="erp-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#20243A] flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#635BDB]" /> Brand &amp; Identity
            </h2>
            {form.status && <StatusBadge status={form.status} />}
          </div>

          <div className="flex items-center gap-4">
            {org?.logoUrl ? (
              <img
                src={org.logoUrl}
                alt={org.name}
                className="h-16 w-16 shrink-0 rounded-2xl bg-white p-1.5 object-contain border border-slate-200"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F1F0FE] text-xl font-bold text-[#635BDB]">
                {org?.code?.slice(0, 2) || 'OR'}
              </div>
            )}
            <div>
              <p className="text-base font-bold text-[#20243A]">{org?.name}</p>
              <p className="text-xs text-[#788096]">Code: {org?.code}</p>
            </div>
          </div>

          {canEdit && (
            <FileUploader
              accept="image/*"
              label="Upload organization logo"
              helperText="PNG, JPG, or SVG (max 5MB)"
              isLoading={logoMutation.isPending}
              onFileSelect={(file) => logoMutation.mutate(file)}
            />
          )}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="erp-label">Timezone</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.timezone ?? ''}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              />
            </div>
            <div>
              <label className="erp-label">Currency</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.currency ?? ''}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="erp-label">Financial Year</label>
            <input
              className="erp-input"
              disabled={!canEdit}
              value={form.financialYearLabel ?? ''}
              onChange={(e) => setForm({ ...form, financialYearLabel: e.target.value })}
            />
          </div>
        </div>

        {/* Contact & Address */}
        <div className="erp-card p-6 lg:col-span-2 space-y-4">
          <h2 className="text-sm font-semibold text-[#20243A]">Company Details &amp; Address</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">Organization Name</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.name ?? ''}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="erp-label">Official Email</label>
              <input
                type="email"
                className="erp-input"
                disabled={!canEdit}
                value={form.email ?? ''}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="erp-label">Phone</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.phone ?? ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="erp-label">Website</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.website ?? ''}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="erp-label">Street Address</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.address ?? ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div>
              <label className="erp-label">City</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.city ?? ''}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div>
              <label className="erp-label">State / Province</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.state ?? ''}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
              />
            </div>
            <div>
              <label className="erp-label">Country</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.country ?? ''}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
              />
            </div>
            <div>
              <label className="erp-label">Postal Code</label>
              <input
                className="erp-input"
                disabled={!canEdit}
                value={form.postalCode ?? ''}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Working Days & Holiday Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="erp-card p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#20243A] flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#3985E8]" /> Working Days &amp; Office Hours
          </h2>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const selected = (form.workingDays ?? []).includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => toggleDay(day)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                    selected
                      ? 'bg-[#635BDB] text-white border-[#635BDB]'
                      : 'bg-white text-[#788096] border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {day.slice(0, 3)}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <label className="erp-label">Start Time</label>
              <input
                type="time"
                disabled={!canEdit}
                className="erp-input"
                value={form.workingHours?.start ?? '09:00'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    workingHours: { start: e.target.value, end: form.workingHours?.end ?? '18:00' },
                  })
                }
              />
            </div>
            <div>
              <label className="erp-label">End Time</label>
              <input
                type="time"
                disabled={!canEdit}
                className="erp-input"
                value={form.workingHours?.end ?? '18:00'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    workingHours: { start: form.workingHours?.start ?? '09:00', end: e.target.value },
                  })
                }
              />
            </div>
          </div>
        </div>

        <div className="erp-card p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#20243A] flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#14B8A6]" /> Holiday Calendar
          </h2>
          {canEdit && (
            <div className="flex gap-2">
              <input
                type="date"
                className="erp-input w-40"
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
              />
              <input
                type="text"
                className="erp-input flex-1"
                placeholder="Holiday name"
                value={newHolidayName}
                onChange={(e) => setNewHolidayName(e.target.value)}
              />
              <button type="button" onClick={addHoliday} className="erp-btn-secondary px-3">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {(form.holidayCalendar ?? []).map((h, i) => (
              <div
                key={`${h.date}-${i}`}
                className="flex items-center justify-between rounded-lg border border-slate-100 px-3.5 py-2.5 text-sm"
              >
                <div>
                  <span className="font-medium text-[#20243A]">{h.name}</span>
                  <span className="ml-2 text-xs text-[#788096]">{h.date}</span>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => removeHoliday(i)}
                    className="text-slate-400 hover:text-[#EF4444]"
                    aria-label="Remove holiday"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            {(form.holidayCalendar ?? []).length === 0 && (
              <p className="text-xs text-[#788096]">No holidays configured yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Office Geofencing (Work From Office) */}
      <div className="erp-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#20243A] flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#635BDB]" /> Office Geofencing (Work From Office)
            </h2>
            <p className="text-xs text-[#788096]">
              When enabled, employees selecting <strong>Office</strong> check-in must be within the allowed radius of your office location. WFH and Remote check-ins are never restricted.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#20243A]">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={Boolean(form.officeGeofenceEnabled)}
              onChange={(e) => setForm({ ...form, officeGeofenceEnabled: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-[#635BDB]"
            />
            {form.officeGeofenceEnabled ? 'Geofence Enabled' : 'Geofence Disabled'}
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="erp-label">Office Location Label</label>
            <input
              type="text"
              disabled={!canEdit}
              className="erp-input"
              placeholder="e.g. Altezzai HQ, Kochi"
              value={form.officeLocationLabel ?? ''}
              onChange={(e) => setForm({ ...form, officeLocationLabel: e.target.value })}
            />
          </div>
          <div>
            <label className="erp-label">Latitude (-90 to 90)</label>
            <input
              type="number"
              step="any"
              min={-90}
              max={90}
              disabled={!canEdit}
              className="erp-input font-mono text-xs"
              placeholder="e.g. 9.931233"
              value={form.officeLatitude ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  officeLatitude: e.target.value === '' ? null : Number(e.target.value),
                })
              }
            />
          </div>
          <div>
            <label className="erp-label">Longitude (-180 to 180)</label>
            <input
              type="number"
              step="any"
              min={-180}
              max={180}
              disabled={!canEdit}
              className="erp-input font-mono text-xs"
              placeholder="e.g. 76.267304"
              value={form.officeLongitude ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  officeLongitude: e.target.value === '' ? null : Number(e.target.value),
                })
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="erp-label">Allowed Radius (meters)</label>
              <input
                type="number"
                min={50}
                max={5000}
                step={10}
                disabled={!canEdit}
                className="erp-input w-36"
                value={form.officeRadiusMeters ?? 200}
                onChange={(e) => setForm({ ...form, officeRadiusMeters: Number(e.target.value) })}
              />
            </div>
            {canEdit && (
              <div className="flex items-center gap-1.5 pb-0.5">
                {[100, 200, 300, 500].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setForm({ ...form, officeRadiusMeters: r })}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border transition ${
                      (form.officeRadiusMeters ?? 200) === r
                        ? 'bg-[#F1F0FE] border-[#635BDB] text-[#635BDB]'
                        : 'bg-white border-slate-200 text-[#788096] hover:text-[#20243A]'
                    }`}
                  >
                    {r}m
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {form.officeLatitude != null && form.officeLongitude != null && (
              <a
                href={`https://www.google.com/maps?q=${form.officeLatitude},${form.officeLongitude}`}
                target="_blank"
                rel="noreferrer"
                className="erp-btn-secondary text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" /> View Pin on Map
              </a>
            )}
            {canEdit && (
              <button
                type="button"
                disabled={locatingOffice}
                onClick={handleUseCurrentLocation}
                className="erp-btn-secondary text-xs"
              >
                <Crosshair className="h-3.5 w-3.5 text-[#635BDB]" />
                {locatingOffice ? 'Getting location...' : 'Use Current Location'}
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
};
