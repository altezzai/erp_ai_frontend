import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Department, PaginatedResponse } from '@/types/erp';
import type { SelectorProps } from './EmployeeSelector';

export const DepartmentSelector: React.FC<SelectorProps> = ({
  value,
  onChange,
  placeholder = 'Select department',
  excludeId,
  disabled,
  className,
}) => {
  const { data } = useQuery({
    queryKey: ['departments-selector'],
    queryFn: async () => unwrap<PaginatedResponse<Department>>(await api.get('/departments?limit=100')),
    staleTime: 30_000,
  });

  const list = (data?.items ?? []).filter((d) => d.id !== excludeId);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={`erp-input ${className ?? ''}`}
    >
      <option value="">{placeholder}</option>
      {list.map((dept) => (
        <option key={dept.id} value={dept.id}>
          {dept.name} ({dept.code})
        </option>
      ))}
    </select>
  );
};
