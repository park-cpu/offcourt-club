"""0.3~: 60fps 결과를 30fps로 줄임 (짝수 프레임만, 프레임 번호 ÷ 2)

events.py의 규칙(프레임당 움직임 · 3프레임 방향 등)은 30fps 기준이라, 60fps 영상은 이걸로 바꾼 뒤 돌림.
  .venv/bin/python half.py match3   → out/match3h.* 를 만듦 → events.py --name match3h
"""
import json
import shutil
import sys

name = sys.argv[1]
src, dst = f'out/{name}', f'out/{name}h'


def lines(kind):
    try:
        with open(f'{src}.{kind}.jsonl') as fi, open(f'{dst}.{kind}.jsonl', 'w') as fo:
            for l in fi:
                d = json.loads(l)
                if d['f'] % 2 == 0:
                    d['f'] //= 2
                    fo.write(json.dumps(d) + '\n')
    except FileNotFoundError:
        pass


for k in ('dets', 'motion', 'pose', 'posefar'):
    lines(k)
meta = json.load(open(f'{src}.court.json'))
meta['fps'] = meta['fps'] / 2
meta['f0'] //= 2
meta['f1'] //= 2
for c in meta['courts']:
    c['f'] //= 2
json.dump(meta, open(f'{dst}.court.json', 'w'))
shutil.copy(f'{src}.audio.json', f'{dst}.audio.json')
print('30fps로 줄임 →', dst)
