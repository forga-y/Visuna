#!/usr/bin/env python3
"""列出当前 Visuna 服务内存中的全部 Agent 探索任务状态。

用法：
    python scripts/agent_status.py [--base-url http://localhost:3005] [--session-id <id>]

对应端点：GET /api/rd/agent/status（列表）或 GET /api/rd/agent/status/:sessionId（单个）
注意：任务状态存于服务内存，服务重启即清空；OpenCode 会话与
.runtime 审计日志不受影响。
"""
import argparse
import json
import sys
import urllib.request

DEFAULT_BASE_URL = 'http://localhost:3005'


def main() -> int:
    parser = argparse.ArgumentParser(description='查看 Agent 探索任务状态')
    parser.add_argument('--session-id', default=None, help='不传则列出全部')
    parser.add_argument('--base-url', default=DEFAULT_BASE_URL)
    args = parser.parse_args()

    path = f"/api/rd/agent/status/{args.session_id}" if args.session_id else "/api/rd/agent/status"
    try:
        resp = urllib.request.urlopen(f"{args.base_url}{path}", timeout=10)
        data = json.load(resp)
    except urllib.error.HTTPError as e:
        print(f'HTTP {e.code}: {e.read().decode("utf-8", "ignore")}', file=sys.stderr)
        return 1

    if args.session_id:
        runs = [data.get('agentRun', {})]
    else:
        runs = data.get('runs', [])

    if not runs:
        print('（无任务记录）')
        return 0

    for run in runs:
        print(f"{run.get('sessionId')}  status={run.get('status')}  model={run.get('model')}  "
              f"oc={run.get('opencodeSessionId') or '-'}  started={run.get('startedAt')}")
    return 0


if __name__ == '__main__':
    sys.exit(main())
