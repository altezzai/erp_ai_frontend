import React from 'react';
import { UserAvatar } from './UserAvatar';
import { StatusBadge } from './StatusBadge';

export interface ProfileCardProps {
  firstName: string;
  lastName: string;
  subtitle?: string;
  email?: string;
  avatarUrl?: string | null;
  status?: string;
  badges?: string[];
  actions?: React.ReactNode;
}

export const ProfileCard: React.FC<ProfileCardProps> = ({
  firstName,
  lastName,
  subtitle,
  email,
  avatarUrl,
  status,
  badges = [],
  actions,
}) => (
  <div className="erp-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="flex items-center gap-4">
      <UserAvatar firstName={firstName} lastName={lastName} src={avatarUrl} size="xl" />
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold text-[#20243A]">
            {firstName} {lastName}
          </h2>
          {status && <StatusBadge status={status} />}
        </div>
        {subtitle && <p className="mt-0.5 text-sm text-[#788096]">{subtitle}</p>}
        {email && <p className="text-xs text-[#788096] mt-0.5">{email}</p>}
        {badges.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <span
                key={b}
                className="rounded-md bg-[#F1F0FE] px-2 py-0.5 text-xs font-medium text-[#635BDB]"
              >
                {b}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
