#!/usr/bin/env python3
"""订阅 Agent SSE 进度流并实时打印（验证 /api/rd/agent/events）。"""
import json
import sys
import threading
import time
import urllib.request

base = 'http://localhost:3005'
sid = sys.argv[1] if len(sys.argv) > 1 else 'sse_e2e_002'

events = []
done = threading.Event()

def listen():
    try:
        r = urllib.request.urlopen(f'{base}/api/rd/agent/events/{sid}', timeout=420)
        for raw in r:
            line = raw.decode('utf-8', 'ignore').strip()
            if line.startswith('data:'):
                try:
                    e = json.loads(line[5:])
                    events.append(e)
                    print(f"[{time.strftime('%H:%M:%S')}] {e.get('type')}: {e.get('message')}")
                    if e.get('type') in ('done', 'error'):
                        done.set()
                except Exception:
                    pass
    except Exception as e:
        print('stream err:', str(e)[:100])

t = threading.Thread(target=listen, daemon=True)
t.start()
time.sleep(1)

# 启动任务
body = json.dumps({
    'sessionId': sid,
    'title': '雪山垭口经幡',
    'category': '概念时尚',
    'directorNote': '高原强紫外，色彩饱和',
}, ensure_ascii=False).encode('utf-8')
req = urllib.request.Request(
    f'{base}/api/rd/agent/run', data=body,
    headers={'Content-Type': 'application/json; charset=utf-8'}, method='POST')
urllib.request.urlopen(req, timeout=30)
print(f'launched {sid} at {time.strftime("%H:%M:%S")}')

done.wait(timeout=420)
print(f'--- 收到 {len(events)} 个业务事件 ---')
