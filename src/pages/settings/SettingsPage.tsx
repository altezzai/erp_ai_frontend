import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, CheckCircle2, Copy, KeyRound, Laptop, Mail, Plus, Shield, Trash2, User } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/common/ToastNotification';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { RoleSelector } from '@/components/common/RoleSelector';
import { UserAvatar } from '@/components/common/UserAvatar';
import { FileUploader } from '@/components/common/FileUploader';
import { formatDateTime, getApiErrorMessage } from '@/lib/utils';
import type { Designation } from '@/types/erp';

type TabKey = 'profile' | 'security' | 'sessions' | 'invitations' | 'designations';

export const SettingsPage: React.FC = () => {
  const [params] = useSearchParams();
  const { user, refreshProfile, hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const initialTab = (params.get('tab') as TabKey) || 'profile';
  const [tab, setTab] = useState<TabKey>(initialTab);

  // Profile form
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Invite form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [lastInviteResult, setLastInviteResult] = useState<{
    email: string;
    activationUrl: string;
    emailSent: boolean;
    emailError?: string;
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Designation form
  const [desName, setDesName] = useState('');
  const [desCode, setDesCode] = useState('');

  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    enabled: tab === 'sessions',
    queryFn: async () =>
      unwrap<Array<{ id: string; ipAddress: string | null; userAgent: string | null; lastUsedAt: string; createdAt: string }>>(
        await api.get('/auth/sessions'),
      ),
  });

  const historyQuery = useQuery({
    queryKey: ['auth', 'login-history'],
    enabled: tab === 'sessions',
    queryFn: async () =>
      unwrap<Array<{ id: string; status: string; ipAddress: string | null; failureReason: string | null; createdAt: string }>>(
        await api.get('/auth/login-history'),
      ),
  });

  const invitationsQuery = useQuery({
    queryKey: ['auth', 'invitations'],
    enabled: tab === 'invitations' && hasPermission('users:view'),
    queryFn: async () =>
      unwrap<Array<{ id: string; email: string; status: string; expiresAt: string; role?: { name: string } | null }>>(
        await api.get('/auth/invitations'),
      ),
  });

  const designationsQuery = useQuery({
    queryKey: ['designations'],
    enabled: tab === 'designations',
    queryFn: async () => unwrap<Designation[]>(await api.get('/designations')),
  });

  const profileMutation = useMutation({
    mutationFn: () => api.patch('/users/profile', { firstName, lastName, phone }),
    onSuccess: async () => {
      await refreshProfile();
      toast({ title: 'Profile saved', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const avatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.post('/auth/me/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: async () => {
      await refreshProfile();
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: 'Profile photo updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Photo upload failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const passwordMutation = useMutation({
    mutationFn: () => api.post('/auth/change-password', { currentPassword, newPassword }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      toast({ title: 'Password updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Password change failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (sessionId: string) => api.delete(`/auth/sessions/${sessionId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      toast({ title: 'Session revoked', variant: 'success' });
    },
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const targetEmail = inviteEmail;
      const data = unwrap<{
        activationUrl?: string;
        emailSent?: boolean;
        emailError?: string;
        invitation?: {
          activationUrl?: string;
          emailSent?: boolean;
          emailError?: string;
        };
      }>(
        await api.post('/auth/invitations', {
          email: targetEmail,
          roleId: inviteRoleId || undefined,
        }),
      );
      return { targetEmail, data };
    },
    onSuccess: ({ targetEmail, data }) => {
      const activationUrl = data.activationUrl ?? data.invitation?.activationUrl ?? '';
      const emailSent = Boolean(data.emailSent ?? data.invitation?.emailSent);
      const emailError = data.emailError ?? data.invitation?.emailError;

      setInviteEmail('');
      setCopiedInvite(false);
      setLastInviteResult({
        email: targetEmail,
        activationUrl,
        emailSent,
        emailError,
      });
      void queryClient.invalidateQueries({ queryKey: ['auth', 'invitations'] });

      if (emailSent) {
        toast({
          title: 'Invitation email sent',
          description: `Activation email delivered to ${targetEmail}.`,
          variant: 'success',
        });
      } else {
        toast({
          title: 'Invitation created, email not sent',
          description: 'Copy and share the activation link manually.',
          variant: 'warning',
        });
      }
    },
    onError: (err) => toast({ title: 'Invite failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const addDesignationMutation = useMutation({
    mutationFn: () => api.post('/designations', { name: desName, code: desCode }),
    onSuccess: () => {
      setDesName('');
      setDesCode('');
      void queryClient.invalidateQueries({ queryKey: ['designations'] });
      toast({ title: 'Designation added', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: getApiErrorMessage(err), variant: 'error' }),
  });

  const deleteDesignationMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/designations/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['designations'] }),
  });

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode; show?: boolean }> = [
    { key: 'profile', label: 'My Profile', icon: <User className="h-4 w-4" />, show: true },
    { key: 'security', label: 'Password', icon: <KeyRound className="h-4 w-4" />, show: true },
    { key: 'sessions', label: 'Sessions & History', icon: <Laptop className="h-4 w-4" />, show: true },
    { key: 'invitations', label: 'User Invitations', icon: <Mail className="h-4 w-4" />, show: hasPermission('users:view') },
    { key: 'designations', label: 'Designations', icon: <Shield className="h-4 w-4" />, show: hasPermission('designations:view') || hasPermission('employees:view') },
  ];

  return (
    <div>
      <PageHeader title="Settings" description="Manage your personal account, security sessions, invitations, and designations." />

      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                tab === t.key ? 'bg-[#635BDB] text-white' : 'bg-white text-[#788096] border border-slate-200 hover:text-[#20243A]'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
      </div>

      {tab === 'profile' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            profileMutation.mutate();
          }}
          className="erp-card p-6 max-w-xl space-y-5"
        >
          <h2 className="text-base font-semibold text-[#20243A]">Personal Profile</h2>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
            <UserAvatar
              firstName={user?.firstName}
              lastName={user?.lastName}
              src={user?.avatarUrl}
              size="lg"
            />
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <p className="text-sm font-semibold text-[#20243A]">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-xs text-[#788096]">{user?.email}</p>
              </div>
              <FileUploader
                accept="image/jpeg,image/png,image/webp"
                label="Upload profile photo"
                helperText="JPG, PNG, or WebP up to 5MB"
                isLoading={avatarMutation.isPending}
                onFileSelect={(file) => avatarMutation.mutate(file)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">First Name</label>
              <input required className="erp-input" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Last Name</label>
              <input required className="erp-input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="erp-label">Email</label>
            <input disabled className="erp-input" value={user?.email ?? ''} />
          </div>
          <div>
            <label className="erp-label">Phone</label>
            <input className="erp-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <button type="submit" disabled={profileMutation.isPending} className="erp-btn-primary">
            {profileMutation.isPending ? 'Saving...' : 'Update Profile'}
          </button>
        </form>
      )}

      {tab === 'security' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            passwordMutation.mutate();
          }}
          className="erp-card p-6 max-w-xl space-y-4"
        >
          <h2 className="text-base font-semibold text-[#20243A]">Change Password</h2>
          <div>
            <label className="erp-label">Current Password</label>
            <input type="password" required className="erp-input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div>
            <label className="erp-label">New Password</label>
            <input type="password" required className="erp-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Min 8 chars, upper, lower, number, symbol" />
          </div>
          <button type="submit" disabled={passwordMutation.isPending} className="erp-btn-primary">
            {passwordMutation.isPending ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      )}

      {tab === 'sessions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="erp-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#20243A]">Active Sessions</h2>
            <div className="space-y-3">
              {(sessionsQuery.data ?? []).map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#20243A] truncate">{s.userAgent || 'Browser Session'}</p>
                    <p className="text-[#788096] mt-0.5">IP: {s.ipAddress || 'Unknown'} • Last active {formatDateTime(s.lastUsedAt || s.createdAt)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => revokeSessionMutation.mutate(s.id)}
                    className="erp-btn-secondary px-2.5 py-1 text-xs text-[#EF4444]"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="erp-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#20243A]">Login History</h2>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {(historyQuery.data ?? []).map((h) => (
                <div key={h.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-xs">
                  <div>
                    <p className="font-medium text-[#20243A]">{formatDateTime(h.createdAt)}</p>
                    <p className="text-[#788096]">IP: {h.ipAddress || 'Unknown'} {h.failureReason ? `• ${h.failureReason}` : ''}</p>
                  </div>
                  <StatusBadge status={h.status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'invitations' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {hasPermission('users:create') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                inviteMutation.mutate();
              }}
              className="erp-card p-6 space-y-4 h-fit"
            >
              <h2 className="text-base font-semibold text-[#20243A]">Invite User to Workspace</h2>
              <div>
                <label className="erp-label">Email Address</label>
                <input type="email" required className="erp-input" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="colleague@company.com" />
              </div>
              <div>
                <label className="erp-label">Role</label>
                <RoleSelector value={inviteRoleId} onChange={setInviteRoleId} placeholder="Default (Employee)" />
              </div>
              <button type="submit" disabled={inviteMutation.isPending} className="erp-btn-primary">
                <Mail className="h-4 w-4" /> Send Invitation
              </button>
              {lastInviteResult && (
                <div
                  className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                    lastInviteResult.emailSent
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="flex items-start gap-2 font-semibold">
                    {lastInviteResult.emailSent ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0 mt-0.5" />
                        <span>Invitation email sent to {lastInviteResult.email}</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                        <div>
                          <p>Invitation created, but email could not be sent</p>
                          {lastInviteResult.emailError && (
                            <p className="font-normal text-amber-800 mt-0.5">{lastInviteResult.emailError}</p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                  {lastInviteResult.activationUrl && (
                    <div className="space-y-2">
                      <p className="font-mono break-all rounded-lg bg-white/80 border border-slate-200/80 p-2 text-[#20243A]">
                        {lastInviteResult.activationUrl}
                      </p>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(lastInviteResult.activationUrl);
                          setCopiedInvite(true);
                          toast({ title: 'Activation link copied', variant: 'success' });
                        }}
                        className="erp-btn-secondary py-1.5 px-3 text-xs"
                      >
                        {copiedInvite ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedInvite ? 'Copied' : 'Copy Activation Link'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </form>
          )}

          <div className="erp-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#20243A]">Recent Invitations</h2>
            {(invitationsQuery.data ?? []).map((inv) => (
              <div key={inv.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm">
                <div>
                  <p className="font-medium text-[#20243A]">{inv.email}</p>
                  <p className="text-xs text-[#788096]">{inv.role?.name || 'Employee'}</p>
                </div>
                <StatusBadge status={inv.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'designations' && (
        <div className="erp-card p-6 max-w-2xl space-y-5">
          <h2 className="text-base font-semibold text-[#20243A]">Job Designations</h2>
          {hasPermission('designations:create') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addDesignationMutation.mutate();
              }}
              className="flex flex-wrap gap-2"
            >
              <input required className="erp-input flex-1" placeholder="Designation name (e.g. Staff Engineer)" value={desName} onChange={(e) => setDesName(e.target.value)} />
              <input required className="erp-input w-32 uppercase" placeholder="Code" value={desCode} onChange={(e) => setDesCode(e.target.value)} />
              <button type="submit" className="erp-btn-primary"><Plus className="h-4 w-4" /> Add</button>
            </form>
          )}
          <div className="divide-y divide-slate-100">
            {(designationsQuery.data ?? []).map((d) => (
              <div key={d.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <span className="font-medium text-[#20243A]">{d.name}</span>
                  <span className="ml-2 text-xs text-[#788096]">({d.code})</span>
                </div>
                {hasPermission('designations:delete') && (
                  <button type="button" onClick={() => deleteDesignationMutation.mutate(d.id)} className="text-slate-400 hover:text-[#EF4444]">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
