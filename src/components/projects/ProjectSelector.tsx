import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import { UserAvatar } from '@/components/common/UserAvatar';
import type { PaginatedResponse } from '@/types/erp';
import type { ProjectItem } from '@/types/level2';

export const ProjectSelector: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}> = ({ value, onChange, placeholder = 'Select project', className, disabled }) => {
  const { data } = useQuery({
    queryKey: ['projects-selector'],
    queryFn: async () => unwrap<PaginatedResponse<ProjectItem>>(await api.get('/projects?limit=100')),
    staleTime: 30_000,
  });

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={`erp-input ${className ?? ''}`}
    >
      <option value="">{placeholder}</option>
      {(data?.items ?? []).map((p) => (
        <option key={p.id} value={p.id}>
          {p.name} ({p.projectKey})
        </option>
      ))}
    </select>
  );
};

export const AvatarGroup: React.FC<{
  people: Array<{ id: string; firstName?: string | null; lastName?: string | null; profilePhotoUrl?: string | null; avatarUrl?: string | null }>;
  max?: number;
}> = ({ people, max = 4 }) => {
  const visible = people.slice(0, max);
  const extra = people.length - visible.length;

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((p) => (
        <div key={p.id} className="ring-2 ring-white rounded-full" title={`${p.firstName ?? ''} ${p.lastName ?? ''}`}>
          <UserAvatar
            firstName={p.firstName}
            lastName={p.lastName}
            src={p.profilePhotoUrl ?? p.avatarUrl}
            size="sm"
          />
        </div>
      ))}
      {extra > 0 && (
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-[#20243A] ring-2 ring-white">
          +{extra}
        </span>
      )}
    </div>
  );
};
