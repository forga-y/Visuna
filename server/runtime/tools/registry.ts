/**
 * ToolRegistry — 零业务依赖的原子工具注册表（宿主级安全与可靠性执行边界）。
 *
 * 保障机制：
 * 1. 权限顺序严格固定：PreToolUse Hook → PermissionPolicy（deny > ask > allow）→ 白名单（fail-closed）。
 * 2. 扩展 JSON Schema 校验：支持 object / required / string(minLength,maxLength) / number,integer(minimum,maximum) / boolean / array(items) / enum / 嵌套 object。
 * 3. 单工具硬超时（默认 30s，支持 AbortSignal 联动取消）与仅面向 idempotent: true 工具的瞬态指数退避重试。
 * 4. 统一抛出 ToolInvocationError，带标准错误码（policy_denied / approval_required / validation / timeout / cancelled / quota_exhausted / transient / internal）。
 * 5. computeCatalogHash() 计算工具定义 SHA-256 指纹，供 MCP / 运行时防工具描述篡改（Rug Pull Pinning）。
 */

import crypto from 'crypto';
import type {
  ToolDefinition,
  ToolDescriptor,
  ToolExecutionContext,
  ToolExecutionResult,
  ToolRegistry,
} from '../contracts/tool';
import {
  ToolInvocationError,
  classifyToolError,
  evaluatePermissionPolicy,
} from '../contracts/hooks';

const DEFAULT_TOOL_TIMEOUT_MS = 30_000;
const BASE_RETRY_DELAY_MS = 120;

/** 递归稳定序列化对象键顺序，确保 catalogHash 跨进程/重启完全一致。 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

/** 轻量递归 JSON Schema 校验（覆盖基础类型、整数、边界约束、枚举、嵌套对象与数组元素）。 */
function validateValue(toolName: string, fieldPath: string, val: unknown, schema: Record<string, unknown>): void {
  if (!schema || typeof schema !== 'object') return;
  const expectedType = schema.type;

  if (expectedType === 'string') {
    if (typeof val !== 'string') {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 类型错误：期望 string`,
      });
    }
    if (typeof schema.minLength === 'number' && val.length < schema.minLength) {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 长度不足（最小 ${schema.minLength}）`,
      });
    }
    if (typeof schema.maxLength === 'number' && val.length > schema.maxLength) {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 超出最大长度（最大 ${schema.maxLength}）`,
      });
    }
  } else if (expectedType === 'number' || expectedType === 'integer') {
    if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val)) {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 类型错误：期望 ${expectedType}`,
      });
    }
    if (expectedType === 'integer' && !Number.isInteger(val)) {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 类型错误：期望 integer`,
      });
    }
    if (typeof schema.minimum === 'number' && val < schema.minimum) {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 小于最小值 ${schema.minimum}`,
      });
    }
    if (typeof schema.maximum === 'number' && val > schema.maximum) {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 大于最大值 ${schema.maximum}`,
      });
    }
  } else if (expectedType === 'boolean') {
    if (typeof val !== 'boolean') {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 类型错误：期望 boolean`,
      });
    }
  } else if (expectedType === 'array') {
    if (!Array.isArray(val)) {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 类型错误：期望 array`,
      });
    }
    if (schema.items && typeof schema.items === 'object') {
      val.forEach((item, idx) =>
        validateValue(toolName, `${fieldPath}[${idx}]`, item, schema.items as Record<string, unknown>)
      );
    }
  } else if (expectedType === 'object') {
    if (val === null || typeof val !== 'object' || Array.isArray(val)) {
      throw new ToolInvocationError({
        code: 'validation',
        toolName,
        message: `工具 "${toolName}" 字段 "${fieldPath}" 类型错误：期望 object 对象`,
      });
    }
    const obj = val as Record<string, unknown>;
    const required = Array.isArray(schema.required) ? schema.required : [];
    for (const key of required) {
      if (typeof key === 'string' && (obj[key] === undefined || obj[key] === null)) {
        const keyPath = fieldPath === '$' ? key : `${fieldPath}.${key}`;
        throw new ToolInvocationError({
          code: 'validation',
          toolName,
          message: `工具 "${toolName}" 入参校验失败：缺少必填字段 "${keyPath}"`,
        });
      }
    }
    const properties =
      schema.properties && typeof schema.properties === 'object'
        ? (schema.properties as Record<string, Record<string, unknown>>)
        : null;
    if (properties) {
      for (const [propKey, propSchema] of Object.entries(properties)) {
        const propVal = obj[propKey];
        if (propVal === undefined || propVal === null || !propSchema) continue;
        const nextPath = fieldPath === '$' ? propKey : `${fieldPath}.${propKey}`;
        validateValue(toolName, nextPath, propVal, propSchema);
      }
    }
  }

  if (Array.isArray(schema.enum) && !schema.enum.includes(val)) {
    throw new ToolInvocationError({
      code: 'validation',
      toolName,
      message: `工具 "${toolName}" 字段 "${fieldPath}" 取值非法`,
    });
  }
}

function toDescriptor(tool: ToolDefinition<any, any>): ToolDescriptor {
  return {
    name: tool.name,
    title: tool.title,
    description: tool.description,
    permissions: [...tool.permissions],
    idempotent: tool.idempotent,
    annotations: tool.annotations
      ? { ...tool.annotations }
      : {
          readOnlyHint: !tool.permissions.includes('write'),
          destructiveHint: false,
          idempotentHint: tool.idempotent,
          openWorldHint: tool.permissions.includes('network'),
        },
    timeoutMs: tool.timeoutMs,
    maxRetries: tool.maxRetries,
    inputSchema: tool.inputSchema,
  };
}

/** 将外部取消信号与单工具超时组合为独立 AbortSignal。 */
async function executeWithTimeout<T>(
  toolName: string,
  timeoutMs: number,
  externalSignal: AbortSignal | undefined,
  fn: (signal: AbortSignal) => Promise<T>
): Promise<T> {
  const localController = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => localController.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new ToolInvocationError({
        code: 'cancelled',
        toolName,
        message: `工具 "${toolName}" 在执行前已被取消`,
      });
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    localController.abort(new Error(`tool timeout after ${timeoutMs}ms`));
  }, timeoutMs);

  let timeoutRejectTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutRejectTimer = setTimeout(() => {
        reject(
          new ToolInvocationError({
            code: 'timeout',
            toolName,
            retryable: true,
            message: `工具 "${toolName}" 执行超时（>${timeoutMs}ms）`,
          })
        );
      }, timeoutMs);
    });
    return await Promise.race([fn(localController.signal), timeoutPromise]);
  } catch (err) {
    if (timedOut) {
      throw new ToolInvocationError({
        code: 'timeout',
        toolName,
        retryable: true,
        message: `工具 "${toolName}" 执行超时（>${timeoutMs}ms）`,
        cause: err,
      });
    }
    if (externalSignal?.aborted) {
      throw new ToolInvocationError({
        code: 'cancelled',
        toolName,
        message: `工具 "${toolName}" 执行过程中被取消`,
        cause: err,
      });
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (timeoutRejectTimer) clearTimeout(timeoutRejectTimer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('cancelled'));
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('cancelled'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function createToolRegistry(): ToolRegistry {
  const tools = new Map<string, ToolDefinition<any, any>>();

  return {
    register(tool) {
      if (!tool.name || !/^[a-zA-Z0-9._-]{2,80}$/.test(tool.name)) {
        throw new Error(`非法工具名称: "${tool.name}"`);
      }
      tools.set(tool.name, tool);
    },

    get(name) {
      return tools.get(name);
    },

    has(name) {
      return tools.has(name);
    },

    list(allowlist) {
      // 显式传入空数组 [] 时返回空列表（严格 fail-closed）
      const allowed = allowlist !== undefined ? new Set(allowlist) : null;
      const result: ToolDescriptor[] = [];
      for (const tool of tools.values()) {
        if (allowed && !allowed.has(tool.name)) continue;
        result.push(toDescriptor(tool));
      }
      return result;
    },

    computeCatalogHash(allowlist) {
      const descriptors = this.list(allowlist).sort((a, b) => a.name.localeCompare(b.name));
      return crypto
        .createHash('sha256')
        .update(stableStringify(descriptors))
        .digest('hex')
        .slice(0, 16);
    },

    async invoke<TOutput = unknown>(
      name: string,
      input: unknown,
      ctx: ToolExecutionContext,
      allowlist?: string[]
    ): Promise<ToolExecutionResult<TOutput>> {
      const startTime = Date.now();
      const tool = tools.get(name);
      if (!tool) {
        throw new ToolInvocationError({
          code: 'validation',
          toolName: name,
          message: `工具 "${name}" 未注册`,
        });
      }

      const descriptor = toDescriptor(tool);
      let effectiveInput = input;

      // 1. 确定性 PreToolUse Hook（优先级最高：可阻断、要求审批或重写入参）
      if (ctx.hooks?.preToolUse) {
        const hookRes = await ctx.hooks.preToolUse({
          runId: ctx.runId,
          threadId: ctx.threadId,
          runtimeId: ctx.runtimeId,
          toolName: name,
          descriptor,
          input: effectiveInput,
          operatorName: ctx.operatorName,
          stepIndex: ctx.stepIndex,
          signal: ctx.signal,
        });
        if (hookRes?.decision === 'deny') {
          throw new ToolInvocationError({
            code: 'policy_denied',
            toolName: name,
            message: hookRes.reason || `PreToolUse Hook 已拒绝调用工具 "${name}"`,
          });
        }
        if (hookRes?.decision === 'ask') {
          throw new ToolInvocationError({
            code: 'approval_required',
            toolName: name,
            message: hookRes.reason || `PreToolUse Hook 要求人工审批工具 "${name}"`,
          });
        }
        if (hookRes?.modifiedInput !== undefined) {
          effectiveInput = hookRes.modifiedInput;
        }
      }

      // 2. 分级权限策略与白名单求值（严格 Deny → Allowlist → Ask → Allow）
      const perm = evaluatePermissionPolicy(name, ctx.policy, allowlist);
      if (perm.decision === 'deny') {
        throw new ToolInvocationError({
          code: 'policy_denied',
          toolName: name,
          message: perm.reason || `工具 "${name}" 被权限策略拒绝`,
        });
      }
      if (perm.decision === 'ask') {
        throw new ToolInvocationError({
          code: 'approval_required',
          toolName: name,
          message: perm.reason || `工具 "${name}" 需要人工审批`,
        });
      }

      // 3. 提前拦截已取消信号与 Schema 校验
      if (ctx.signal?.aborted) {
        throw new ToolInvocationError({
          code: 'cancelled',
          toolName: name,
          message: `工具 "${name}" 在执行前已被取消`,
        });
      }
      validateValue(name, '$', effectiveInput, tool.inputSchema);

      // 4. 带单工具超时与幂等瞬态退避重试的执行层
      const timeoutMs = ctx.timeoutMs ?? tool.timeoutMs ?? DEFAULT_TOOL_TIMEOUT_MS;
      const isIdempotent = tool.annotations?.idempotentHint ?? tool.idempotent;
      const maxRetries = isIdempotent ? Math.max(0, Math.min(tool.maxRetries ?? 1, 3)) : 0;

      let lastErr: unknown;
      let rawResult: ToolExecutionResult<TOutput> | null = null;

      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        try {
          rawResult = (await executeWithTimeout(name, timeoutMs, ctx.signal, (scopedSignal) =>
            tool.execute(effectiveInput, { ...ctx, signal: scopedSignal })
          )) as ToolExecutionResult<TOutput>;
          break;
        } catch (err) {
          lastErr = err;
          const classified = classifyToolError(err);
          const canRetry = attempt < maxRetries && classified.retryable && !ctx.signal?.aborted;
          if (!canRetry) {
            throw new ToolInvocationError({
              code: classified.code,
              toolName: name,
              retryable: classified.retryable,
              durationMs: Date.now() - startTime,
              message: classified.message,
              cause: err,
            });
          }
          const delayMs = BASE_RETRY_DELAY_MS * Math.pow(2, attempt);
          await sleep(delayMs, ctx.signal);
        }
      }

      if (!rawResult) {
        throw new ToolInvocationError({
          code: 'internal',
          toolName: name,
          durationMs: Date.now() - startTime,
          message: lastErr instanceof Error ? lastErr.message : `工具 "${name}" 未返回有效结果`,
          cause: lastErr,
        });
      }

      // 5. PostToolUse Hook（输出验真、空泛词清洗或结果阻断）
      if (ctx.hooks?.postToolUse) {
        const postRes = await ctx.hooks.postToolUse({
          runId: ctx.runId,
          threadId: ctx.threadId,
          runtimeId: ctx.runtimeId,
          toolName: name,
          descriptor,
          input: effectiveInput,
          operatorName: ctx.operatorName,
          stepIndex: ctx.stepIndex,
          signal: ctx.signal,
          result: rawResult,
        });
        if (postRes?.block) {
          throw new ToolInvocationError({
            code: 'policy_denied',
            toolName: name,
            durationMs: Date.now() - startTime,
            message: postRes.reason || `PostToolUse Hook 已阻断工具 "${name}" 的输出`,
          });
        }
        if (postRes?.output !== undefined || postRes?.warnings) {
          rawResult = {
            ...rawResult,
            ...(postRes.output !== undefined ? { output: postRes.output as TOutput } : {}),
            ...(postRes.warnings
              ? { warnings: [...(rawResult.warnings || []), ...postRes.warnings] }
              : {}),
          };
        }
      }

      return rawResult;
    },
  };
}
