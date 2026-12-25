/**
 * ToolRegistry -> MCP Server 自动桥接层（单一事实源）。
 *
 * 规范强化：
 * 1. 向 MCP 透传标准 Tool Annotations（readOnlyHint / destructiveHint / idempotentHint / openWorldHint）。
 * 2. 使用严格 Zod schema（不再使用 passthrough() 静默放行拼写错误或未声明参数）。
 * 3. 调用失败时按 MCP 规范返回 `{ isError: true, content: [...] }` 与结构化错误码，不崩溃进程。
 * 4. 返回 `catalogHash` 指纹供 MCP 服务端启动日志校验（防工具目录篡改）。
 */

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ToolRegistry } from '../contracts/tool';
import type { PermissionPolicy, RuntimeHooks } from '../contracts/hooks';
import { classifyToolError } from '../contracts/hooks';

/** 将 JSON Schema 转为严格 Zod 对象校验器（拒绝未声明字段，防止参数注入或拼写错误）。 */
function jsonSchemaToZodObject(schema: Record<string, unknown>) {
  const properties =
    schema?.properties && typeof schema.properties === 'object'
      ? (schema.properties as Record<string, Record<string, unknown>>)
      : {};
  const required = new Set(Array.isArray(schema?.required) ? schema.required : []);
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const [key, prop] of Object.entries(properties)) {
    let field: z.ZodTypeAny;
    if (Array.isArray(prop?.enum) && prop.enum.length > 0 && prop.enum.every((v) => typeof v === 'string')) {
      field = z.enum(prop.enum as [string, ...string[]]);
    } else if (prop?.type === 'string') {
      field = z.string();
    } else if (prop?.type === 'integer') {
      field = z.number().int();
    } else if (prop?.type === 'number') {
      field = z.number();
    } else if (prop?.type === 'boolean') {
      field = z.boolean();
    } else if (prop?.type === 'array') {
      field = z.array(z.any());
    } else if (prop?.type === 'object') {
      field = z.record(z.string(), z.any());
    } else {
      field = z.any();
    }
    if (typeof prop?.description === 'string') {
      field = field.describe(prop.description);
    }
    shape[key] = required.has(key) ? field : field.optional();
  }

  return z.object(shape).strict();
}

export interface McpBridgeResult {
  registered: string[];
  catalogHash: string;
}

export function registerToolsOnMcpServer(params: {
  server: McpServer;
  tools: ToolRegistry;
  allowlist?: string[];
  policy?: PermissionPolicy;
  hooks?: RuntimeHooks;
  operatorName?: string;
  /** 可选工具目录指纹锁定值：若与实际计算值不符则拒绝注册并抛错，防止工具定义漂移或篡改。 */
  expectedCatalogHash?: string;
}): McpBridgeResult {
  const {
    server,
    tools,
    allowlist,
    policy,
    hooks,
    operatorName = 'mcp-agent',
    expectedCatalogHash,
  } = params;
  const descriptors = tools.list(allowlist);
  const registered: string[] = [];
  const catalogHash = tools.computeCatalogHash(allowlist);

  if (expectedCatalogHash && expectedCatalogHash !== catalogHash) {
    throw new Error(
      `MCP tool catalog hash mismatch: expected ${expectedCatalogHash}, got ${catalogHash}`
    );
  }

  for (const desc of descriptors) {
    server.registerTool(
      desc.name,
      {
        title: desc.title,
        description: desc.description,
        inputSchema: jsonSchemaToZodObject(desc.inputSchema),
        annotations: desc.annotations
          ? {
              readOnlyHint: desc.annotations.readOnlyHint,
              destructiveHint: desc.annotations.destructiveHint,
              idempotentHint: desc.annotations.idempotentHint,
              openWorldHint: desc.annotations.openWorldHint,
            }
          : undefined,
      },
      async (args: Record<string, unknown>) => {
        try {
          const result = await tools.invoke(
            desc.name,
            args,
            {
              runId: typeof args.sessionId === 'string' ? args.sessionId : undefined,
              operatorName,
              runtimeId: 'mcp-stdio',
              policy,
              hooks,
            },
            allowlist
          );
          return {
            content: [
              {
                type: 'text' as const,
                text: JSON.stringify(
                  {
                    executionMode: result.executionMode,
                    summary: result.summary,
                    warnings: result.warnings,
                    metadata: result.metadata,
                    data: result.output,
                  },
                  null,
                  2
                ),
              },
            ],
          };
        } catch (err) {
          const classified = classifyToolError(err);
          return {
            isError: true,
            content: [
              {
                type: 'text' as const,
                text: JSON.stringify(
                  {
                    error: {
                      code: classified.code,
                      retryable: classified.retryable,
                      toolName: desc.name,
                      message: classified.message,
                    },
                  },
                  null,
                  2
                ),
              },
            ],
          };
        }
      }
    );
    registered.push(desc.name);
  }

  return { registered, catalogHash };
}
