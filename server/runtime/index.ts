/**
 * 业务无关的 Agent 运行时内核公共出口（server/runtime）。
 *
 * 严禁引入任何特定业务域模块，可直接抽离为独立 npm 包供多个 Agent 产品复用。
 */

export * from './contracts/events';
export * from './contracts/artifact';
export * from './contracts/tool';
export * from './contracts/skill';
export * from './contracts/llm';
export * from './contracts/runtime';
export * from './contracts/trace';
export * from './contracts/hooks';

export { createToolRegistry } from './tools/registry';
export { createSkillRegistry } from './skills/loader';
export { buildLayeredContext } from './context/builder';
export type { ContextBuildInput, BuiltContext } from './context/builder';
export { runDeterministicWorkflow } from './workflow/engine';
export type { WorkflowStep, WorkflowStepContext, WorkflowResult } from './workflow/engine';
export { RunStore, isTerminalStatus, TERMINAL_RUN_STATUSES } from './store/run-store';
export {
  TraceStore,
  sanitizeTracePayload,
  computeTraceMetrics,
  toOtelGenAiAttributes,
} from './store/trace-store';
export type { TraceStoreOptions } from './store/trace-store';

export { createGeminiLlmAdapter } from './adapters/llm/gemini-adapter';
export type { GeminiLlmAdapterOptions } from './adapters/llm/gemini-adapter';
export { createMockRuntime } from './adapters/mock/mock-runtime';
export type {
  MockPlannedToolStep,
  MockRuntimeLabels,
  MockRuntimeOptions,
} from './adapters/mock/mock-runtime';
export {
  createOpencodeRuntime,
  extractBalancedJsonObject,
  splitModelIdentifier,
} from './adapters/opencode/opencode-runtime';
export type { OpencodeAdapterOptions } from './adapters/opencode/opencode-runtime';
export { createPiRuntime } from './adapters/pi/pi-runtime';
export type { PiAdapterOptions } from './adapters/pi/pi-runtime';

export { registerToolsOnMcpServer } from './mcp/bridge';
export type { McpBridgeResult } from './mcp/bridge';
export { createRuntimeManager } from './factory';
export type { RuntimeManager } from './factory';
