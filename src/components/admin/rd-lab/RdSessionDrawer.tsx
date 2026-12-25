import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ThemeRdSession } from '../../../types';
import { getRdAnalysisVersion } from '../../../data';
import { SafeImage } from '../../common/SafeImage';
import { HelpTooltip } from '../../common/HelpTooltip';
import { Plus, Trash2, X, Search, Check } from 'lucide-react';

interface RdSessionDrawerProps {
  isOpen: boolean;
  sessions: ThemeRdSession[];
  activeSessionId: string;
  onClose: () => void;
  onSelectSession: (session: ThemeRdSession) => void;
  onCreateNewSession: () => void;
  onDeleteSession: (sessionId: string) => void;
}

const STATUS_META: Record<
  ThemeRdSession['status'],
  { label: string; textClass: string }
> = {
  extracting: { label: '待解析', textClass: 'text-warning' },
  exploring: { label: '方案校准中', textClass: 'text-foreground' },
  verified: { label: '试拍已验证', textClass: 'text-success' },
  archived_asset: { label: '已入资产库', textClass: 'text-brand-strong' },
};

export const RdSessionDrawer: React.FC<RdSessionDrawerProps> = ({
  isOpen,
  sessions,
  activeSessionId,
  onClose,
  onSelectSession,
  onCreateNewSession,
  onDeleteSession,
}) => {
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setConfirmDeleteId(null);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.session_code.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [sessions, query]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="预研课题档案"
      className="fixed inset-0 glass-backdrop anim-backdrop-in z-[80] flex justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-background border-l border-border h-full flex flex-col shadow-[var(--shadow-modal)] anim-modal-in"
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-editorial text-[22px] leading-tight text-foreground inline-flex items-center gap-1.5">
              <span>预研课题档案</span>
              <HelpTooltip
                glossaryKey="rd_session_concept"
                preferredPlacement="bottom"
              />
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              切换历史主题课题，或开启新的参考图预研
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-[2px] hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors shrink-0"
            title="关闭 (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-border space-y-3">
          <button
            type="button"
            onClick={() => {
              onCreateNewSession();
              onClose();
            }}
            className="w-full h-9 px-4 rounded-[2px] bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-medium anim-press flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>新建预研课题</span>
          </button>

          {sessions.length > 1 && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索课题名称、分类或编号..."
                aria-label="搜索预研课题"
                className="h-9 w-full bg-input border border-border rounded-[2px] pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
              />
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-border">
          {filtered.length === 0 ? (
            <div className="p-8 text-center space-y-2.5">
              <div className="text-xs font-medium text-foreground">
                未找到匹配的预研课题
              </div>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="px-3 py-1.5 rounded-[2px] border border-border bg-secondary hover:bg-secondary text-xs text-foreground"
              >
                清空搜索条件
              </button>
            </div>
          ) : (
            filtered.map((sess) => {
              const isCurrent = sess.id === activeSessionId;
              const meta = STATUS_META[sess.status] || STATUS_META.exploring;
              const isConfirmingDelete = confirmDeleteId === sess.id;
              const analysisVersion = getRdAnalysisVersion(sess);
              const isReferenceDirty =
                sess.status !== 'extracting' &&
                Boolean(sess.reference_source.analyzed_image_url) &&
                sess.reference_source.image_url !==
                  sess.reference_source.analyzed_image_url;

              return (
                <div
                  key={sess.id}
                  onClick={() => {
                    if (isConfirmingDelete) return;
                    onSelectSession(sess);
                    onClose();
                  }}
                  className={`relative p-4 flex items-center gap-3.5 cursor-pointer transition-colors ${ isCurrent ? 'bg-secondary' : 'hover:bg-secondary/60' }`}
                >
                  {isCurrent && (
                    <span
                      className="absolute inset-y-2.5 left-0 w-0.5 bg-brand"
                      aria-hidden="true"
                    />
                  )}
                  <div className="w-12 h-14 rounded-[2px] overflow-hidden bg-muted shrink-0 border border-border fx-optical-frame">
                    <SafeImage
                      src={sess.reference_source.image_url}
                      alt={sess.title}
                      fallbackTitle={sess.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {sess.title}
                      </span>
                      {isCurrent && (
                        <Check className="w-3.5 h-3.5 text-brand-strong shrink-0" />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className={`font-medium ${meta.textClass}`}>
                        {meta.label}
                      </span>
                      <span>·</span>
                      <span>{sess.category}</span>
                      {analysisVersion > 0 && (
                        <>
                          <span>·</span>
                          <span>方案 v{analysisVersion}</span>
                        </>
                      )}
                      {isReferenceDirty && (
                        <span className="text-warning">· 待重新解析</span>
                      )}
                      {sess.published_series_id && (
                        <span className="text-brand-strong">· 已关联样册</span>
                      )}
                    </div>

                    <div className="text-xs font-mono text-muted-foreground tabular-nums">
                      {sess.session_code} · 更新于 {sess.updated_at.slice(5, 16)}
                    </div>
                  </div>

                  {sessions.length > 1 && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="shrink-0 flex items-center gap-1"
                    >
                      {isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              onDeleteSession(sess.id);
                            }}
                            className="px-2 py-1 rounded-[2px] bg-destructive text-destructive-foreground text-xs font-medium whitespace-nowrap"
                          >
                            确认删除
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-[2px] border border-border bg-card text-muted-foreground hover:text-foreground text-xs whitespace-nowrap"
                          >
                            取消
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(sess.id)}
                          title="删除课题档案"
                          className="p-2 rounded-[2px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
