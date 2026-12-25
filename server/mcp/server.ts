// ============================================================================
// Visuna MCP Server（stdio）
// 改为从 createVisunaToolRegistry() 自动派生 MCP 工具（单一事实源），
// 不再在 server/mcp/server.ts 手工重复维护第二份工具 Schema。
// ============================================================================
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import dotenv from 'dotenv';
import { loadStore, saveStore, PersistedRdStore } from '../persistence/store';
import { createLlmLogAppender } from '../llm/record';
import { initGeminiRuntime } from '../llm/gemini';
import { createRdToolRegistry } from '../tools/registry';
import { createVisunaToolRegistry } from '../domains/visuna/runtime-wiring';
import { registerToolsOnMcpServer } from '../runtime';

dotenv.config({ quiet: true });

const { ai, hasValidApiKey } = initGeminiRuntime('visuna-mcp');

// MCP 进程持有独立的持久化实例（底层已改为 UUID 临时文件 + 原子 rename）
const rdStore: PersistedRdStore = loadStore();

const appendLlmLog = createLlmLogAppender({
  readLogs: () => rdStore.llmLogs,
  writeLogs: (logs) => {
    rdStore.llmLogs = logs;
    saveStore(rdStore);
  },
});

const rdTools = createRdToolRegistry({
  hasValidApiKey,
  appendLlmLog,
  generateContent: async (args) => {
    if (!ai) throw new Error('Gemini client not initialized');
    return await ai.models.generateContent(args as any);
  },
});

const toolRegistry = createVisunaToolRegistry(rdTools);
const server = new McpServer({ name: 'visuna-rd-lab', version: '0.2.0' });

const { registered, catalogHash } = registerToolsOnMcpServer({
  server,
  tools: toolRegistry,
  operatorName: 'mcp-agent',
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(
    `[visuna-mcp] Ready with ${registered.length} tools (${registered.join(', ')}) [catalogHash=${catalogHash}, api_key=${
      hasValidApiKey ? 'live' : 'fallback'
    }]`
  );
}

main().catch((err) => {
  console.error('[visuna-mcp] fatal:', err);
  process.exit(1);
});
