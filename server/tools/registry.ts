import { toolExtractDna } from './extract-dna';
import { toolDeriveShots } from './derive-shots';
import { toolTrialShoot } from './trial-shoot';
import type { ExtractDnaInput, DeriveShotsInput, TrialShootInput, RdToolDeps, ToolResult } from './types';

export * from './types';

export interface RdToolRegistry {
  extractDna: (input: ExtractDnaInput) => Promise<ToolResult<any>>;
  deriveShots: (input: DeriveShotsInput) => Promise<ToolResult<any>>;
  trialShoot: (input: TrialShootInput) => Promise<ToolResult<any>>;
}

/**
 * RD-Lab 领域工具注册表。
 * 内部标识用 camelCase（TS 惯例）；MCP 对外协议的 snake_case 工具名
 * 由 server/mcp/server.ts 的映射层单独维护，不倒灌进内部代码。
 */
export function createRdToolRegistry(deps: RdToolDeps): RdToolRegistry {
  return {
    extractDna: (input) => toolExtractDna(input, deps),
    deriveShots: (input) => toolDeriveShots(input, deps),
    trialShoot: (input) => toolTrialShoot(input, deps),
  };
}
