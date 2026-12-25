# scripts/

运维与回归脚本。服务端默认端口 3005（`npm run dev`）。

## Agent 探索三件套

| 脚本 | 作用 | 依赖 |
|---|---|---|
| `agent_run.py` | 启动一次 OpenCode 自主探索 | 服务端已启动 |
| `agent_poll.py` | 轮询直到完成，输出最终推荐 JSON | 服务端已启动 |
| `agent_status.py` | 列出内存中的任务状态 | 服务端已启动 |

典型流程：

```bash
npm run dev                                    # 终端 1
python scripts/agent_run.py --session-id rd_demo_001 --title "雨夜霓虹街拍" --director-note "冷暖双色倒影"
python scripts/agent_poll.py --session-id rd_demo_001
python scripts/agent_status.py                 # 查看全部任务
```

注意：任务状态存服务内存，服务重启即清空；OpenCode 会话与 `.runtime` 审计不受影响。
OpenCode 密码从 `~/.config/opencode/service.json` 自动读取（可用 `OPENCODE_SERVER_PASSWORD` 覆盖）。

## 回归校验

```bash
python scripts/agent_validation_check.py       # 服务已启动：HTTP 入参校验 + 工具层畸形响应降级
python scripts/agent_validation_check.py --skip-http   # 服务未启动时只跑工具层部分
```

覆盖点：sessionId 正则/长度、title 空值、路径注入样本；LLM 畸形响应（缺失
`visual_dna` / `derived_shots` 键）应降级 `fallback-after-error` 而非返回 undefined。

## 浏览器端到端手测（Playwright）

```bash
npx tsx scripts/agent-modal-e2e.mts            # AI 探索完整动线 8 项断言
```

前置：Visuna 服务已启动（3005）、OpenCode 后台服务已启动。自动以管理员身份
进入 → 主题预研 → 「AI 探索」→ 启动 → SSE 进度 → 终态 → 产物载入（步骤条
进入第 2 步）。截图证据落在 `scripts/e2e-evidence/`。无头模式约 2-5 分钟
（取决于 Agent 探索时长）。

## 约定

- 一次性调试脚本不入库；入此目录的脚本必须带 docstring、参数化、可重复执行。
- 新增 Agent 相关端点时，在 `agent_validation_check.py` 补对应校验用例。
