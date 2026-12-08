"""정답(truth/<이름>.json)과 분석 결과(out/<이름>.result.json) 비교 → 가까운 쪽 타구 재현율 · 정밀도, 포인트 수

  .venv/bin/python evaltruth.py match3h      (허용 오차 0.35초)
"""
import json
import sys

name = sys.argv[1]
tol = float(sys.argv[2]) if len(sys.argv) > 2 else 0.35
T = json.load(open(f'truth/{name}.json'))
R = json.load(open(f'out/{name}.result.json'))
a, b = T['window']
det = [s for s in R['shots'] if a <= s['t'] <= b and s['p'] in ('P1', 'P2')]
truth = [h['t'] for h in T['near_hits']]
used = set()
hit = 0
for t in truth:
    m = [i for i, s in enumerate(det) if abs(s['t'] - t) <= tol and i not in used]
    if m:
        used.add(min(m, key=lambda i: abs(det[i]['t'] - t)))
        hit += 1
rallies = {s['r'] for s in R['shots'] if a <= s['t'] <= b}
print(f'가까운 쪽 타구: 정답 {len(truth)} · 찾음 {len(det)} · 맞음 {hit} → 재현율 {hit / len(truth):.0%} · 정밀도 {hit / max(1, len(det)):.0%}')
print(f"포인트: 정답 {len(T['points'])} · 분석 랠리 {len(rallies)}")
