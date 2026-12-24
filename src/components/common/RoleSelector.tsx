import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { RoleSummary } from '@/types/erp';
import type { SelectorProps } from './EmployeeSelector';

export const RoleSelector: React.FC<SelectorProps> = ({
  value,
  onChange,
  placeholder = 'Select role',
  disabled,
  className,
}) => {
  const { data } = useQuery({
    queryKey: ['roles-selector'],
    queryFn: async () => unwrap<RoleSummary[]>(await api.get('/roles')),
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
      {(data ?? []).map((role) => (
        <option key={role.id} value={role.id}>
          {role.name}
        </option>
      ))}
    </select>
  );
};
