import React from 'react';
import { cn } from '@/lib/utils';

export const LoadingSkeleton: React.FC<{ rows?: number; className?: string }> = ({
  rows = 5,
  className,
}) => (
  <div className={cn('space-y-3 p-5', className)}>
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
    ))}
  </div>
);

export const StatCardSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="erp-card p-5 space-y-3">
        <div className="h-3 w-24 animate-pulse rounded bg-slate-100" />
        <div className="h-8 w-16 animate-pulse rounded bg-slate-200" />
      </div>
    ))}
  </div>
);
