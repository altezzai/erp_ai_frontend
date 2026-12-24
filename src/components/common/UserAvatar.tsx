import React from 'react';
import { cn, getInitials } from '@/lib/utils';

export interface UserAvatarProps {
  firstName?: string | null;
  lastName?: string | null;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZES = {
  sm: 'h-7 w-7 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  firstName,
  lastName,
  src,
  size = 'md',
  className,
}) => {
  if (src) {
    return (
      <img
        src={src}
        alt={`${firstName ?? ''} ${lastName ?? ''}`.trim() || 'Avatar'}
        className={cn('rounded-full object-cover border border-slate-200 shrink-0', SIZES[size], className)}
      />
    );
  }

  return (
    <div
      className={cn(
        'rounded-full bg-gradient-to-br from-[#635BDB] to-[#3985E8] text-white font-semibold flex items-center justify-center shrink-0 select-none',
        SIZES[size],
        className,
      )}
    >
      {getInitials(firstName, lastName)}
    </div>
  );
};
