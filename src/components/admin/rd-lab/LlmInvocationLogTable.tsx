import React, { useState, useMemo, useEffect } from 'react';
import { LlmInvocationRecord, LlmTaskType } from '../../../types';
import { Button } from '../../ui';
import { HelpTooltip } from '../../common/HelpTooltip';
import {
  Terminal,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  RotateCcw,
} from 'lucide-react';

interface LlmInvocationLogTableProps {
  logs: LlmInvocationRecord[];
  activeSessionId?: string | null;
  /** Agent 产物等以外部 session_id 落库的日志，通过会话上的 call id 关联进来。 */
  linkedLogIds?: string[];
  defaultScopeToSession?: boolean;
}

const TASK_TYPE_LABELS: Record<LlmTaskType | 'all', string> = {
  all: '全部调用',
  visual_dna_extract: '视觉DNA解构',
  multi_shot_derive: '三机位推演',
  trial_shot_verify: '试拍光学审校',
  template_execution: '提示词模板',
  skill_execution: '提示词模板',
};

export const LlmInvocationLogTable: React.FC<LlmInvocationLogTableProps> = ({
  logs,
  activeSessionId,
  linkedLogIds,
  defaultScopeToSession = false,
}) => {
  const [selectedTaskType, setSelectedTaskType] = useState<LlmTaskType | 'all'>('all');
  const [onlyCurrentSession, setOnlyCurrentSession] = useState<boolean>(
    Boolean(defaultScopeToSession && activeSessionId)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const linkedLogIdSet = useMemo(
    () => new Set(linkedLogIds || []),
    [linkedLogIds]
  );

  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (
        onlyCurrentSession &&
        activeSessionId &&
        item.session_id !== activeSessionId &&
        !linkedLogIdSet.has(item.id)
      ) {
        return false;
      }
      if (selectedTaskType !== 'all') {
        if (selectedTaskType === 'template_execution') {
          if (item.task_type !== 'template_execution' && item.task_type !== 'skill_execution') {
            return false;
          }
        } else if (item.task_type !== selectedTaskType) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${item.trace_code} ${item.task_label} ${item.model_name} ${item.operator_name} ${item.request_payload.user_prompt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    logs,
    onlyCurrentSession,
    activeSessionId,
    linkedLogIdSet,
    selectedTaskType,
    searchQuery,
  ]);

  // Reset pagination and clear stale expanded row when filters narrow the list
  useEffect(() => {
    setPage(1);
  }, [selectedTaskType, onlyCurrentSession, searchQuery, logs]);

  useEffect(() => {
    if (expandedId && !filteredLogs.some((item) => item.id === expandedId)) {
      setExpandedId(null);
    }
  }, [filteredLogs, expandedId]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedLogs = filteredLogs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const totalTokensSum = useMemo(
    () => filteredLogs.reduce((acc, item) => acc + (item.token_usage?.total_tokens || 0), 0),
    [filteredLogs]
  );

  const avgLatencyMs = useMemo(() => {
    if (filteredLogs.length === 0) return 0;
    const sum = filteredLogs.reduce((acc, item) => acc + (item.latency_ms || 0), 0);
    return Math.round(sum / filteredLogs.length);
  }, [filteredLogs]);

  const hasActiveFilters =
    selectedTaskType !== 'all' || onlyCurrentSession || Boolean(searchQuery.trim());

  const handleResetFilters = () => {
    setSelectedTaskType('all');
    setOnlyCurrentSession(false);
    setSearchQuery('');
  };

  const handleCopyJson = (id: string, payload: unknown) => {
    navigator.clipboard?.writeText(
      typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2)
    );
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Top Metrics & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-card border border-border rounded-[2px] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'visual_dna_extract', 'multi_shot_derive', 'trial_shot_verify', 'template_execution'] as const).map(
            (typeKey) => {
              const isActive = selectedTaskType === typeKey;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => setSelectedTaskType(typeKey)}
                  className={`px-2.5 py-1.5 rounded-[2px] text-xs font-medium anim-press transition-colors whitespace-nowrap ${ isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-secondary' }`}
                >
                  {TASK_TYPE_LABELS[typeKey]}
                </button>
              );
            }
          )}

          {activeSessionId && (
            <button
              type="button"
              onClick={() => setOnlyCurrentSession((v) => !v)}
              className={`ml-1 px-2.5 py-1.5 rounded-[2px] text-xs border anim-press transition-colors flex items-center gap-1.5 whitespace-nowrap ${ onlyCurrentSession ? 'border-foreground/35 bg-secondary text-foreground font-medium' : 'border-border bg-secondary text-muted-foreground hover:text-foreground' }`}
            >
              <Filter className="w-3 h-3" />
              <span>仅当前课题</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs font-mono text-muted-foreground tabular-nums">
            调用数 <strong className="text-foreground">{filteredLogs.length}</strong> · 累计{' '}
            <strong className="text-foreground">{totalTokensSum.toLocaleString()}</strong> tokens · 平均耗时{' '}
            <strong className="text-foreground">{avgLatencyMs}ms</strong>
          </div>

          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="检索追踪号、任务或提示词..."
              aria-label="检索大模型调用日志"
              className="w-full h-9 bg-background border border-border rounded-[2px] pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground transition-colors focus:border-foreground focus:outline-none focus:ring-2 focus:ring-foreground/10"
            />
          </div>
        </div>
      </div>

      {/* Main High-Density Invocation Table */}
      <div className="bg-card border border-border rounded-[2px] overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-3">
            <Terminal className="w-7 h-7 text-muted-foreground mx-auto" />
            <div className="text-sm font-medium text-foreground">暂无匹配的大模型调用记录</div>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              在「主题预研」执行参考图视觉 DNA 解构、三机位推演或试拍审校后，每一次请求载荷与模型结构化响应都将在此完整归档。
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] border border-border bg-secondary hover:bg-secondary text-xs font-medium text-foreground transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重置筛选条件</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop High-Density Ledger */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[980px] text-left text-xs">
                <thead className="bg-secondary/45 border-b border-border text-muted-foreground font-mono text-xs">
                  <tr>
                    <th className="py-2.5 px-3 w-8"></th>
                    <th className="py-2.5 px-3 whitespace-nowrap">追踪编号 / 时间</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">调用工序与接口</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">模型与引擎模式</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">延迟</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Token (入/出/总)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">
                      <HelpTooltip
                        glossaryKey="four_slot_compiler"
                        preferredPlacement="bottom"
                      >
                        废词净化
                      </HelpTooltip>
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">状态</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-sans-ui">
                  {pagedLogs.map((log) => {
                    const isExpanded = expandedId === log.id;
                    const purgedCount = log.response_payload.purged_buzzwords?.length || 0;

                    return (
                      <React.Fragment key={log.id}>
                        <tr
                          onClick={() => setExpandedId(isExpanded ? null : log.id)}
                          className={`cursor-pointer transition-colors ${ isExpanded ? 'bg-secondary' : 'hover:bg-secondary/50' }`}
                        >
                          <td className="py-3 px-3 text-muted-foreground">
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-brand-strong" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-mono font-semibold text-foreground tabular-nums">
                              {log.trace_code}
                            </div>
                            <div className="text-xs font-mono text-muted-foreground tabular-nums">
                              {log.created_at}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-medium text-foreground flex items-center gap-1.5">
                              <span>{log.task_label}</span>
                              {log.request_payload.has_reference_image && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-xs font-mono text-brand-strong whitespace-nowrap"
                                  title="包含多模态图像输入"
                                >
                                  · <ImageIcon className="w-3 h-3 inline" /> 多模态原图
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-mono text-muted-foreground">
                              {log.request_payload.endpoint} · {log.operator_name}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-mono">
                            <div className="text-foreground">{log.model_name}</div>
                            <div className="text-xs text-muted-foreground">
                              {log.execution_mode === 'live_api' ? 'Gemini 实时推理' : '结构化引擎保底'} · temp{' '}
                              {log.request_payload.temperature}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap text-foreground">
                            {log.latency_ms} ms
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap text-muted-foreground">
                            {log.token_usage.prompt_tokens} / {log.token_usage.completion_tokens} /{' '}
                            <span className="text-foreground font-semibold">
                              {log.token_usage.total_tokens}
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums">
                            {purgedCount > 0 ? (
                              <span className="text-warning">
                                拦截 {purgedCount} 词
                              </span>
                            ) : (
                              <span className="text-muted-foreground">0 污染</span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {log.status === 'success' ? (
                              <span className="inline-flex items-center gap-1 text-success font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                成功
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-warning font-medium">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                降级返回
                              </span>
                            )}
                          </td>
                        </tr>

                        {/* Expanded Flat Split Request & Response Payload Inspector */}
                        {isExpanded && (
                          <tr className="bg-secondary/30">
                            <td colSpan={8} className="p-0 border-t border-border">
                              <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border">
                                {/* Left: Request Payload */}
                                <div className="p-4 space-y-2.5 min-w-0">
                                  <div className="flex items-center justify-between border-b border-border pb-2">
                                    <div className="text-xs font-semibold text-foreground font-mono">
                                      请求入参快照
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyJson(`${log.id}_req`, log.request_payload)}
                                      className="text-xs font-mono text-muted-foreground hover:text-foreground flex items-center gap-1"
                                    >
                                      {copiedId === `${log.id}_req` ? (
                                        <Check className="w-3 h-3 text-success" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                      <span>复制请求</span>
                                    </button>
                                  </div>

                                  {log.request_payload.reference_meta && (
                                    <div className="text-xs font-mono text-muted-foreground bg-card px-2.5 py-1.5 rounded-[2px] border border-border">
                                      图像载荷：{log.request_payload.reference_meta.platform_tag || '外部参考'} ·{' '}
                                      {log.request_payload.reference_meta.mime_type || 'image/jpeg'}
                                      {log.request_payload.reference_meta.byte_size
                                        ? ` · ${(log.request_payload.reference_meta.byte_size / 1024).toFixed(1)} KB`
                                        : ''}
                                    </div>
                                  )}

                                  <div className="space-y-1">
                                    <div className="text-xs font-mono text-muted-foreground">
                                      系统指令 (System Instruction)
                                    </div>
                                    <pre className="text-xs font-mono text-foreground bg-card p-2.5 rounded-[2px] overflow-x-auto whitespace-pre-wrap max-h-36 leading-relaxed">
                                      {log.request_payload.system_instruction}
                                    </pre>
                                  </div>

                                  <div className="space-y-1">
                                    <div className="text-xs font-mono text-muted-foreground">
                                      采编输入 (User Prompt)
                                    </div>
                                    <pre className="text-xs font-mono text-foreground bg-card p-2.5 rounded-[2px] overflow-x-auto whitespace-pre-wrap max-h-40 leading-relaxed">
                                      {log.request_payload.user_prompt}
                                    </pre>
                                  </div>
                                </div>

                                {/* Right: Response Payload */}
                                <div className="p-4 space-y-2.5 min-w-0">
                                  <div className="flex items-center justify-between border-b border-border pb-2">
                                    <div className="text-xs font-semibold text-foreground font-mono">
                                      模型结构化返回
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleCopyJson(
                                          `${log.id}_res`,
                                          log.response_payload.parsed_json || log.response_payload.raw_text
                                        )
                                      }
                                      className="text-xs font-mono text-muted-foreground hover:text-foreground flex items-center gap-1"
                                    >
                                      {copiedId === `${log.id}_res` ? (
                                        <Check className="w-3 h-3 text-success" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                      <span>复制响应 JSON</span>
                                    </button>
                                  </div>

                                  {log.response_payload.purged_buzzwords &&
                                    log.response_payload.purged_buzzwords.length > 0 && (
                                      <div className="text-xs font-mono text-warning bg-warning/10 border border-warning/25 px-2.5 py-1.5 rounded-[2px]">
                                        反废词护栏已自动剥离：
                                        {log.response_payload.purged_buzzwords.join(' · ')}
                                      </div>
                                    )}

                                  {log.response_payload.error_message && (
                                    <div className="text-xs font-mono text-destructive bg-destructive/10 border border-destructive/25 px-2.5 py-1.5 rounded-[2px]">
                                      异常信息：{log.response_payload.error_message}
                                    </div>
                                  )}

                                  <pre className="text-xs font-mono text-foreground bg-card p-2.5 rounded-[2px] overflow-x-auto whitespace-pre-wrap max-h-80 leading-relaxed">
                                    {log.response_payload.parsed_json
                                      ? JSON.stringify(log.response_payload.parsed_json, null, 2)
                                      : log.response_payload.raw_text}
                                  </pre>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Stacked Ledger (Zero horizontal scroll) */}
            <div className="divide-y divide-border lg:hidden">
              {pagedLogs.map((log) => {
                const isExpanded = expandedId === log.id;
                const purgedCount = log.response_payload.purged_buzzwords?.length || 0;

                return (
                  <div key={log.id} className="text-xs">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : log.id)}
                      aria-expanded={isExpanded}
                      className={`w-full text-left p-4 space-y-2 transition-colors ${
                        isExpanded ? 'bg-secondary/60' : 'hover:bg-secondary/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-medium text-foreground truncate flex items-center gap-1.5">
                            <span>{log.task_label}</span>
                            {log.request_payload.has_reference_image && (
                              <ImageIcon className="w-3 h-3 text-brand-strong shrink-0" aria-hidden="true" />
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {log.trace_code} · {log.created_at}
                          </div>
                        </div>

                        {log.status === 'success' ? (
                          <span className="inline-flex items-center gap-1 text-success font-medium shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            成功
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-warning font-medium shrink-0">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            降级返回
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                        <span className="text-foreground">{log.model_name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{log.latency_ms} ms</span>
                        <span aria-hidden="true">·</span>
                        <span>{log.token_usage.total_tokens} tokens</span>
                        {purgedCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-warning">拦截 {purgedCount} 词</span>
                          </>
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-border bg-secondary/30 p-4 space-y-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-semibold text-foreground">请求入参快照</span>
                            <button
                              type="button"
                              onClick={() => handleCopyJson(`${log.id}_req`, log.request_payload)}
                              className="text-xs font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" />
                              <span>复制请求</span>
                            </button>
                          </div>
                          <pre className="text-xs font-mono text-foreground bg-card p-2.5 rounded-[2px] overflow-x-auto whitespace-pre-wrap max-h-40 leading-relaxed">
                            {log.request_payload.user_prompt}
                          </pre>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-semibold text-foreground">模型结构化返回</span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyJson(
                                  `${log.id}_res`,
                                  log.response_payload.parsed_json || log.response_payload.raw_text
                                )
                              }
                              className="text-xs font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" />
                              <span>复制响应</span>
                            </button>
                          </div>
                          <pre className="text-xs font-mono text-foreground bg-card p-2.5 rounded-[2px] overflow-x-auto whitespace-pre-wrap max-h-56 leading-relaxed">
                            {log.response_payload.parsed_json
                              ? JSON.stringify(log.response_payload.parsed_json, null, 2)
                              : log.response_payload.raw_text}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {filteredLogs.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs">
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              第 {safePage} / {totalPages} 页 · 每页 {PAGE_SIZE} 条 · 共 {filteredLogs.length} 条
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                上一页
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              >
                下一页
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
