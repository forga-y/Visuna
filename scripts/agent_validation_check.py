#!/usr/bin/env python3
"""回归验证：/api/rd/agent/run 入参校验与工具层畸形响应防护。

用法：
    python scripts/agent_validation_check.py [--base-url http://localhost:3005]

前置：Visuna 服务端已启动（HTTP 校验部分）；工具层部分直接调用 TS 函数（需 npx tsx）。
覆盖：sessionId 正则/长度、title 空值、畸形 LLM 响应降级（缺失 visual_dna /
derived_shots 键时 fallback-after-error 而非返回 undefined）。
"""
import argparse
import json
import subprocess
import sys
import urllib.request
import urllib.error

DEFAULT_BASE_URL = 'http://localhost:3005'

# HTTP 层：非法入参应 400
HTTP_CASES = [
    ('sessionId 过短', '{"sessionId":"x","title":"t"}'),
    ('sessionId 含空格', '{"sessionId":"bad id","title":"t"}'),
    ('sessionId 路径注入', '{"sessionId":"../../etc","title":"t"}'),
    ('title 为空', '{"sessionId":"ok_id_123","title":""}'),
]

# 工具层：畸形 LLM 响应应降级而非返回 undefined（由内嵌 TS 脚本执行）
TOOL_CHECK_TS = r"""
import { toolDeriveShots } from '../server/tools/derive-shots';
import { toolExtractDna } from '../server/tools/extract-dna';

const deps = {
  hasValidApiKey: true,
  appendLlmLog: (r: any) => ({ ...r, created_at: 'test' }),
  generateContent: async () => ({
    text: JSON.stringify({ unexpected_key: 'nope' }),
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20 },
  }),
};

const d = await toolDeriveShots({ visualDna: { t: 1 } } as any, deps as any);
console.log(JSON.stringify({ tool: 'derive', ok: d.source === 'fallback-after-error' && Array.isArray(d.data) }));

const e = await toolExtractDna({ title: 'x' } as any, deps as any);
console.log(JSON.stringify({ tool: 'extract', ok: e.source === 'fallback-after-error' && Boolean(e.data?.visual_dna) }));
"""


def check_http(base_url: str) -> bool:
    all_ok = True
    for name, body in HTTP_CASES:
        req = urllib.request.Request(
            f'{base_url}/api/rd/agent/run',
            data=body.encode('utf-8'),
            headers={'Content-Type': 'application/json'},
            method='POST',
        )
        try:
            urllib.request.urlopen(req, timeout=10)
            print(f'[FAIL] HTTP {name}：被接受（应 400）')
            all_ok = False
        except urllib.error.HTTPError as e:
            ok = e.code == 400
            print(f'[{"OK" if ok else "FAIL"}] HTTP {name}：{e.code}')
            all_ok = all_ok and ok
    return all_ok


def check_tools() -> bool:
    result = subprocess.run(
        ['npx', 'tsx', '-e', TOOL_CHECK_TS],
        capture_output=True, text=True, shell=(sys.platform == 'win32'),
    )
    lines = [line for line in result.stdout.splitlines() if line.strip().startswith('{')]
    all_ok = True
    for line in lines:
        r = json.loads(line)
        print(f'[{"OK" if r["ok"] else "FAIL"}] 工具层 {r["tool"]} 畸形响应降级')
        all_ok = all_ok and r['ok']
    if result.returncode != 0:
        print(f'[FAIL] 工具层脚本执行失败：{result.stderr[-200:]}', file=sys.stderr)
        all_ok = False
    return all_ok


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('--base-url', default=DEFAULT_BASE_URL)
    parser.add_argument('--skip-http', action='store_true', help='服务未启动时跳过 HTTP 部分')
    args = parser.parse_args()

    ok = True
    if not args.skip_http:
        ok = check_http(args.base_url) and ok
    ok = check_tools() and ok
    print('通过' if ok else '存在失败项')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
