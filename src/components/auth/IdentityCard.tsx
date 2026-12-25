import React from 'react';
import { User } from '../../types';
import { Building, Check } from 'lucide-react';

interface IdentityCardProps {
  user: User;
  isSelected: boolean;
  onSelect: () => void;
}

export const IdentityCard: React.FC<IdentityCardProps> = ({
  user,
  isSelected,
  onSelect,
}) => {
  const isAdmin = user.role === 'admin';

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      title={`${user.name} · ${user.title}`}
      className={`group relative flex w-full items-start gap-3 border p-3 text-left transition-colors duration-200 sm:flex-col sm:gap-2.5 sm:p-3.5 lg:flex-row lg:items-center lg:gap-3 xl:flex-col xl:items-start xl:gap-2.5 ${
        isSelected
          ? 'border-foreground bg-card'
          : 'border-border bg-card hover:border-foreground/40'
      }`}
    >
      {/* Avatar + selected indicator */}
      <div className="relative shrink-0">
        <img
          src={user.avatarUrl}
          alt={user.name}
          className="h-10 w-10 rounded-full object-cover"
        />
      </div>

      {/* Identity Info */}
      <div className="min-w-0 flex-1 sm:w-full lg:w-auto lg:flex-1 xl:w-full">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold tracking-tight text-foreground">
            {user.name}
          </span>
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center border transition-colors ${
              isSelected
                ? 'border-foreground bg-foreground text-background'
                : 'border-border text-transparent group-hover:border-foreground/50'
            }`}
            aria-hidden="true"
          >
            <Check className="h-2.5 w-2.5 stroke-[3]" />
          </span>
        </div>

        <div className="mt-1 flex min-w-0 items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
          <span className="shrink-0 font-medium text-foreground">
            {isAdmin ? '管理端' : '客户端'}
          </span>
          <span className="shrink-0 text-border" aria-hidden="true">
            /
          </span>
          <span className="min-w-0 truncate">{user.tier || (isAdmin ? '工坊总控' : '高定客户')}</span>
        </div>

        <p className="mt-1 hidden items-center gap-1 truncate text-xs text-muted-foreground sm:flex">
          {user.organization ? (
            <>
              <Building className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{user.organization}</span>
            </>
          ) : (
            <span className="truncate">{user.title}</span>
          )}
        </p>
      </div>
    </button>
  );
};
