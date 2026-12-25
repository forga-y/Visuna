#!/usr/bin/env python3
"""启动一次 OpenCode 自主探索任务。

用法：
    python scripts/agent_run.py --session-id rd_demo_001 --title "雨夜霓虹街拍" \
        [--category 概念时尚] [--director-note "冷暖双色倒影"] \
        [--reference-image /assets/images/xxx.jpg] [--max-themes 3] \
        [--base-url http://localhost:3005]

依赖：Visuna 服务端已启动（npm run dev，默认 3005）。
对应端点：POST /api/rd/agent/run
"""
import argparse
import json
import sys
import urllib.request
import urllib.error

DEFAULT_BASE_URL = 'http://localhost:3005'


def main() -> int:
    parser = argparse.ArgumentParser(description='启动 Visuna Agent 自主探索')
    parser.add_argument('--session-id', required=True, help='会话 ID（^[a-zA-Z0-9_-]{3,64}$）')
    parser.add_argument('--title', required=True, help='预研课题名称')
    parser.add_argument('--category', default='概念时尚')
    parser.add_argument('--director-note', default=None)
    parser.add_argument('--reference-image', default=None, help='站内参考图路径')
    parser.add_argument('--max-themes', type=int, default=3)
    parser.add_argument('--base-url', default=DEFAULT_BASE_URL)
    args = parser.parse_args()

    payload = {
        'sessionId': args.session_id,
        'title': args.title,
        'category': args.category,
        'maxThemes': args.max_themes,
    }
    if args.director_note:
        payload['directorNote'] = args.director_note
    if args.reference_image:
        payload['referenceImageUrl'] = args.reference_image

    req = urllib.request.Request(
        f"{args.base_url}/api/rd/agent/run",
        data=json.dumps(payload, ensure_ascii=False).encode('utf-8'),
        headers={'Content-Type': 'application/json; charset=utf-8'},
        method='POST',
    )
    try:
        resp = urllib.request.urlopen(req, timeout=30)
        data = json.load(resp)
    except urllib.error.HTTPError as e:
        print(f'启动失败 HTTP {e.code}: {e.read().decode("utf-8", "ignore")}', file=sys.stderr)
        return 1
    except urllib.error.URLError as e:
        print(f'服务不可达（{args.base_url}）：{e.reason}', file=sys.stderr)
        return 1

    run = data.get('agentRun', {})
    print(f"已启动：status={run.get('status')} model={run.get('model')}")
    print(f"轮询进度：python scripts/agent_poll.py --session-id {args.session_id}")
    return 0


if __name__ == '__main__':
    sys.exit(main())
