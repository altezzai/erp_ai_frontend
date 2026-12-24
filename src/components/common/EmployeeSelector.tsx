import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { Employee, PaginatedResponse } from '@/types/erp';

export interface SelectorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  excludeId?: string;
  disabled?: boolean;
  className?: string;
}

export const EmployeeSelector: React.FC<SelectorProps> = ({
  value,
  onChange,
  placeholder = 'Select employee',
  excludeId,
  disabled,
  className,
}) => {
  const { data } = useQuery({
    queryKey: ['employees-selector'],
    queryFn: async () => unwrap<PaginatedResponse<Employee>>(await api.get('/employees?limit=100')),
    staleTime: 30_000,
  });

  const list = (data?.items ?? []).filter((e) => e.id !== excludeId);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={`erp-input ${className ?? ''}`}
    >
      <option value="">{placeholder}</option>
      {list.map((emp) => (
        <option key={emp.id} value={emp.id}>
          {emp.firstName} {emp.lastName} ({emp.employeeCode})
        </option>
      ))}
    </select>
  );
};
