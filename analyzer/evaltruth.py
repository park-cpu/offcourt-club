"""정답(truth/<이름>.json)과 분석 결과(out/<이름>.result.json) 비교

정답은 label.html(사람이 영상 보며 키로 표시)로 만듦. 있는 항목만 비교:
  · 가까운 쪽 타구(near_hits) · 먼 쪽 타구(far_hits): 재현율(정답 중 찾은 비율) · 정밀도(찾은 것 중 진짜 비율)
  · 바운드(bounces): 분석의 바운드 시각(bt)과 비교
  · 포인트(points): 정답 포인트마다 겹치는 분석 랠리가 몇 개인지 (0 = 놓침), 정답 포인트 두 개 이상에 걸친 분석 랠리(= 합침)

  .venv/bin/python evaltruth.py match3h [허용 오차 초, 기본 0.35]
"""
import json
import sys

name = sys.argv[1]
tol = float(sys.argv[2]) if len(sys.argv) > 2 else 0.35
T = json.load(open(f'truth/{name}.json'))
R = json.load(open(f'out/{name}.result.json'))
a, b = T['window']
inwin = lambda t: a <= t <= b


def match(truth, det, tol):
    """시각끼리 가장 가까운 것부터 1:1로 짝짓기 → 맞은 개수"""
    pairs = sorted((abs(d - t), i, j) for i, t in enumerate(truth) for j, d in enumerate(det) if abs(d - t) <= tol)
    ui, uj, hit = set(), set(), 0
    for _, i, j in pairs:
        if i not in ui and j not in uj:
            ui.add(i)
            uj.add(j)
            hit += 1
    return hit


def line(label, truth, det, tol):
    hit = match(truth, det, tol)
    rc = f'{hit / len(truth):.0%}' if truth else '-'
    pr = f'{hit / len(det):.0%}' if det else '-'
    print(f'{label}: 정답 {len(truth)} · 찾음 {len(det)} · 맞음 {hit} → 재현율 {rc} · 정밀도 {pr}')


shots = [s for s in R['shots'] if inwin(s['t'])]
if 'near_hits' in T:
    line('가까운 쪽 타구', [h['t'] for h in T['near_hits']], [s['t'] for s in shots if s['p'] in ('P1', 'P2')], tol)
if T.get('far_hits'):
    line('먼 쪽 타구   ', [h['t'] for h in T['far_hits']], [s['t'] for s in shots if s['p'] in ('P3', 'P4')], tol)
if T.get('bounces'):
    line('바운드      ', [x['t'] for x in T['bounces']], [s['bt'] for s in shots if 'bt' in s and inwin(s['bt'])], min(tol, 0.25))

rl = [r for r in R['rallies'] if r['t1'] >= a and r['t0'] <= b]
pts = T.get('points') or []
if pts:
    # 겹침 0.5초 넘게: 랠리 앞뒤 여유(1~2초) 때문에 옆 포인트와 살짝 겹치는 건 안 셈
    ov = lambda p, r: min(p[1], r['t1']) - max(p[0], r['t0']) > 0.5
    over = [sum(ov(p, r) for r in rl) for p in pts]
    merged = sum(1 for r in rl if sum(ov(p, r) for p in pts) > 1)
    print(f"포인트: 정답 {len(pts)} · 분석 랠리 {len(rl)} · 놓친 포인트 {over.count(0)} · 두 포인트를 하나로 합친 랠리 {merged}")
