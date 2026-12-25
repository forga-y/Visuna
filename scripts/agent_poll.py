#!/usr/bin/env python3
"""轮询 Agent 探索任务直到完成，输出最终推荐 JSON。

用法：
    python scripts/agent_poll.py --session-id rd_demo_001 \
        [--base-url http://localhost:3005] [--timeout-sec 480] [--interval-sec 10]

依赖：Visuna 服务端已启动。
对应端点：GET /api/rd/agent/status/:sessionId
"""
import argparse
import json
import sys
import time
import urllib.request
import urllib.error

DEFAULT_BASE_URL = 'http://localhost:3005'


def main() -> int:
    parser = argparse.ArgumentParser(description='轮询 Visuna Agent 探索进度')
    parser.add_argument('--session-id', required=True)
    parser.add_argument('--base-url', default=DEFAULT_BASE_URL)
    parser.add_argument('--timeout-sec', type=int, default=480)
    parser.add_argument('--interval-sec', type=int, default=10)
    args = parser.parse_args()

    url = f"{args.base_url}/api/rd/agent/status/{args.session_id}"
    deadline = time.time() + args.timeout_sec
    last = {}
    while time.time() < deadline:
        try:
            resp = urllib.request.urlopen(url, timeout=10)
            last = json.load(resp).get('agentRun', {})
        except (urllib.error.URLError, urllib.error.HTTPError) as e:
            print(f'[{time.strftime("%H:%M:%S")}] 轮询失败：{str(e)[:80]}', file=sys.stderr)
            time.sleep(args.interval_sec)
            continue

        status = last.get('status')
        oc = last.get('opencodeSessionId') or '-'
        print(f"[{time.strftime('%H:%M:%S')}] status={status} opencode_session={oc}")
        if status != 'running':
            break
        time.sleep(args.interval_sec)

    if last.get('status') == 'running':
        print('超时仍未完成', file=sys.stderr)
        return 2

    if last.get('status') == 'error':
        print(f"任务失败：{last.get('error')}", file=sys.stderr)
        return 1

    final_json = last.get('finalJson')
    if final_json:
        print('--- 最终推荐 JSON ---')
        print(json.dumps(final_json, ensure_ascii=False, indent=2))
    elif last.get('finalText'):
        print('--- 最终文本（未含结构化 JSON）---')
        print(last['finalText'])
    return 0


if __name__ == '__main__':
    sys.exit(main())
