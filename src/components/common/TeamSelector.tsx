import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { PaginatedResponse, Team } from '@/types/erp';
import type { SelectorProps } from './EmployeeSelector';

export const TeamSelector: React.FC<SelectorProps> = ({
  value,
  onChange,
  placeholder = 'Select team',
  excludeId,
  disabled,
  className,
}) => {
  const { data } = useQuery({
    queryKey: ['teams-selector'],
    queryFn: async () => unwrap<PaginatedResponse<Team>>(await api.get('/teams?limit=100')),
    staleTime: 30_000,
  });

  const list = (data?.items ?? []).filter((t) => t.id !== excludeId);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={`erp-input ${className ?? ''}`}
    >
      <option value="">{placeholder}</option>
      {list.map((team) => (
        <option key={team.id} value={team.id}>
          {team.name} ({team.code})
        </option>
      ))}
    </select>
  );
};
