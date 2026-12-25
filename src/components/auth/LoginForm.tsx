import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { IdentityCard } from './IdentityCard';
import { Button, Input } from '../ui';
import {
  Shield,
  KeyRound,
  Mail,
  ArrowRight,
  Camera,
  Eye,
  EyeOff,
  UserCheck,
} from 'lucide-react';

export const LoginForm: React.FC = () => {
  const { availableUsers, login, currentUser } = useApp();

  // Default to current user or first admin
  const [selectedUserId, setSelectedUserId] = useState<string>(
    currentUser?.id || availableUsers[0]?.id || ''
  );
  const [password, setPassword] = useState('••••••••••••');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const selectedUser =
    availableUsers.find((u) => u.id === selectedUserId) || availableUsers[0];
  const isAdmin = selectedUser?.role === 'admin';

  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId);
    const u = availableUsers.find((user) => user.id === userId);
    if (u) {
      setPassword(u.role === 'admin' ? 'visuna@master#2026' : 'client@vip#2026');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    setIsLoading(true);
    setTimeout(() => {
      login(selectedUser.id);
      setIsLoading(false);
    }, 300);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          Workspace Access Control
        </div>
        <h2 className="font-display text-[2.05rem] leading-[1.1] text-foreground sm:text-[2.35rem] xl:text-[2.6rem]">
          选择工作身份进入工坊
        </h2>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          VISUNA 管理端与客户端为独立空间，请选择对应身份登入：
        </p>
      </div>

      {/* Identity Selection Grid */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
            选择身份角色 / Select Persona
          </span>
          <span>双端严格架构分离</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          {availableUsers.map((user) => (
            <IdentityCard
              key={user.id}
              user={user}
              isSelected={user.id === selectedUserId}
              onSelect={() => handleSelectUser(user.id)}
            />
          ))}
        </div>
      </div>

      {/* Selected Persona Scope Notice */}
      {selectedUser && (
        <div className="border border-border bg-secondary/45 px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
              {isAdmin ? (
                <Shield className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
              ) : (
                <Camera className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
              )}
              即将登入：{isAdmin ? '工坊总控管理后台' : '客户写真定制空间'}
            </span>
            <span className="border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {isAdmin ? '管理端 · 独立光线' : '客户端 · 画廊光线'}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {isAdmin
              ? '拥有工单中心审查调度、消除生活原图杂物定妆、摄影概念预研室反推与样册全生命周期运维权限。'
              : '拥有专属骨相角色档案管理、官方摄影样册挑选预约、生活原图上传与三机位高清成片查收权限。'}
          </p>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4 border-t border-border pt-6">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-xs font-medium text-foreground">
            工作空间账号 (Email)
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="login-email"
              type="email"
              readOnly
              value={selectedUser?.email || ''}
              className="cursor-default border-border bg-secondary/60 pl-10 pr-3.5 font-mono text-xs text-muted-foreground focus:border-border focus:ring-0"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="login-password" className="text-xs font-medium text-foreground">
              授权密钥 (Access Key)
            </label>
            <span className="font-mono text-[11px] text-muted-foreground">演示环境自动填充</span>
          </div>
          <div className="relative">
            <KeyRound
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 pr-12 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              aria-label={showPassword ? '隐藏密码' : '显示密码'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={isLoading}
          className="group h-auto min-h-12 w-full justify-between whitespace-normal px-5! py-3 text-left text-sm font-semibold"
        >
          <span className="inline-flex items-center gap-2.5">
            {isLoading ? (
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                aria-hidden="true"
              />
            ) : (
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isLoading
                ? '正在验证身份空间权限...'
                : `以「${selectedUser?.name || ''}」身份登入${isAdmin ? '工坊管理端' : '客户空间'}`}
            </span>
          </span>
          <ArrowRight
            className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Button>
        <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
          演示环境：选择身份后自动填充密钥，点击即可登入。
        </p>
      </form>
    </div>
  );
};
