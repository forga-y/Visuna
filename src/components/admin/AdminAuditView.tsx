import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Activity, Clock, Terminal, ClipboardCheck } from 'lucide-react';
import { AdminPageHeader } from './AdminPageHeader';
import { SegmentedControl } from '../ui';
import { LlmInvocationLogTable } from './rd-lab/LlmInvocationLogTable';
import { AgentTracePanel } from './observability/AgentTracePanel';

const FOCUS_TRACE_STORAGE_KEY = 'visuna_focus_trace_id';

export const AdminAuditView: React.FC = () => {
  const { auditLogs, llmInvocationLogs } = useApp();
  const [auditTab, setAuditTab] = useState<'operations' | 'llm_calls' | 'agent_traces'>('operations');
  const [focusedTraceId, setFocusedTraceId] = useState<string | null>(null);

  // 支持从「AI 探索」弹层一键跳转并预选中对应 Trace
  useEffect(() => {
    try {
      const pendingTraceId = sessionStorage.getItem(FOCUS_TRACE_STORAGE_KEY);
      if (pendingTraceId) {
        setFocusedTraceId(pendingTraceId);
        setAuditTab('agent_traces');
        sessionStorage.removeItem(FOCUS_TRACE_STORAGE_KEY);
      }
    } catch {
      // 忽略受限存储环境
    }
  }, []);

  const handleConsumedInitialTrace = useCallback(() => {
    setFocusedTraceId(null);
  }, []);

  const totalTokens = useMemo(
    () => llmInvocationLogs.reduce((acc, item) => acc + (item.token_usage?.total_tokens || 0), 0),
    [llmInvocationLogs]
  );

  const avgLatencyMs = useMemo(() => {
    if (llmInvocationLogs.length === 0) return 0;
    const sum = llmInvocationLogs.reduce((acc, item) => acc + (item.latency_ms || 0), 0);
    return Math.round(sum / llmInvocationLogs.length);
  }, [llmInvocationLogs]);

  return (
    <div className="space-y-5 anim-console-enter">
      <AdminPageHeader
        kicker="08 · 审计流水"
        title="审计流水"
        description="留存工单定妆、样册上下架轨迹、大模型调用明细与 Agent 全链路 Trace 瀑布流。"
        helpSpec={{
          title: '审计流水 · 作业规范',
          boundary:
            '只读记录全工坊业务变更、大模型 API 调用明细及 Agent 运行时追踪树，所有入参出参自动脱敏归档。',
          workflows: [
            {
              label: '业务工序留痕',
              detail:
                '记录客户工单提交、灰底定妆、成片签发、主题预研沉淀与样册上下架时间戳。',
            },
            {
              label: '大模型调用审计',
              detail:
                '完整记录每次视觉解构、三机位推演、试拍审校及提示词模板 / 试验场调用的请求载荷、响应报文、Token 与延迟。',
            },
            {
              label: 'Agent 追踪瀑布流',
              detail:
                '按 Trace → Span 树检视 skill_load、context_build、tool_call、llm_call、artifact_emit 与 approval_gate 各环节耗时、Token 与脱敏入出参。',
            },
          ],
          flowChain: '全模块关键操作 / 大模型推理 / Agent 运行时 → 自动脱敏持久化 → 三维度审计检视',
        }}
        actions={
          <SegmentedControl
            ariaLabel="审计日志维度切换"
            value={auditTab}
            onChange={setAuditTab}
            options={[
              {
                id: 'operations',
                icon: ClipboardCheck,
                label: `工序流水 (${auditLogs.length})`,
              },
              {
                id: 'llm_calls',
                icon: Terminal,
                label: `大模型调用 (${llmInvocationLogs.length})`,
              },
              {
                id: 'agent_traces',
                icon: Activity,
                label: 'Agent 追踪',
              },
            ]}
          />
        }
      />

      {auditTab !== 'agent_traces' && (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[2px] border border-border bg-border md:grid-cols-4">
          {[
            {
              label: '业务工序流水',
              value: auditLogs.length.toLocaleString(),
              note: '工单、样册与资产变更',
              accent: auditTab === 'operations',
            },
            {
              label: '大模型调用',
              value: llmInvocationLogs.length.toLocaleString(),
              note: '含视觉解构与试拍审校',
              accent: auditTab === 'llm_calls',
            },
            {
              label: '累计 Token 消耗',
              value: totalTokens.toLocaleString(),
              note: '全部历史调用合计',
              accent: false,
            },
            {
              label: '平均推理耗时',
              value: llmInvocationLogs.length > 0 ? `${avgLatencyMs} ms` : '—',
              note: '按已归档调用均值计算',
              accent: false,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`min-w-0 space-y-1.5 bg-card p-4 ${
                stat.accent ? 'border-t-2 border-t-brand' : ''
              }`}
            >
              <span className="block truncate font-mono text-[11px] tracking-[0.04em] text-muted-foreground">
                {stat.label}
              </span>
              <span className="block font-mono text-2xl font-semibold leading-none tabular-nums text-foreground">
                {stat.value}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {stat.note}
              </span>
            </div>
          ))}
        </div>
      )}

      {auditTab === 'operations' ? (
        <div className="overflow-hidden rounded-[2px] border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/45 px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-brand-strong" aria-hidden="true" />
              <span>工坊业务操作流水日志</span>
            </span>
            <span className="tabular-nums">共 {auditLogs.length} 条记录</span>
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-secondary/30 font-mono text-[11px] text-muted-foreground">
                <tr>
                  <th className="whitespace-nowrap px-4 py-2.5">记录时间</th>
                  <th className="whitespace-nowrap px-4 py-2.5">执行操作者</th>
                  <th className="whitespace-nowrap px-4 py-2.5">工序动作</th>
                  <th className="whitespace-nowrap px-4 py-2.5">资产领域</th>
                  <th className="whitespace-nowrap px-4 py-2.5">目标对象</th>
                  <th className="px-4 py-2.5">工序制作审计明细</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-sans-ui text-foreground">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="transition-colors hover:bg-secondary/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums text-muted-foreground">
                      {log.created_at}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-foreground">
                      {log.admin_name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-brand-strong">
                      {log.action}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-muted-foreground">
                      {log.target_type}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-foreground">
                      {log.target_name}
                    </td>
                    <td className="px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked List */}
          <div className="divide-y divide-border md:hidden">
            {auditLogs.map((log) => (
              <div key={log.id} className="space-y-2 p-4 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-mono font-semibold text-brand-strong">{log.action}</span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {log.created_at}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted-foreground">
                  <span>{log.admin_name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{log.target_type}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-foreground">{log.target_name}</span>
                </div>
                <p className="leading-relaxed text-muted-foreground">{log.details}</p>
              </div>
            ))}
          </div>
        </div>
      ) : auditTab === 'llm_calls' ? (
        <LlmInvocationLogTable logs={llmInvocationLogs} />
      ) : (
        <AgentTracePanel
          initialTraceId={focusedTraceId}
          onConsumedInitialTrace={handleConsumedInitialTrace}
        />
      )}
    </div>
  );
};
