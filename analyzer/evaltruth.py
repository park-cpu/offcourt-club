"""정답(truth/<이름>.json)과 분석 결과(out/<이름>.result.json) 비교

정답은 label.html(사람이 영상 보며 키로 표시)로 만듦. 있는 항목만 비교:
  · 가까운 쪽 타구(near_hits) · 먼 쪽 타구(far_hits): 재현율(정답 중 찾은 비율) · 정밀도(찾은 것 중 진짜 비율)
  · 바운드(bounces): 분석의 바운드 시각(bt)과 비교
  · 포인트(points): 딱 맞음(포인트 하나 = 랠리 하나) · 놓침 · 합침(랠리 하나에 포인트 둘 이상) · 쪼갬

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

pts = T.get('points') or []
if pts:
    # 분석 타구를 정답 포인트(시각)로 나눔. 한 랠리에 정답 포인트 둘 이상 = 합침, 한 포인트가 랠리 둘 이상 = 쪼갬
    # (fragments = 화면 전환에 잘린 조각, 셈에서 뺌)
    pid = lambda t: next((k for k, p in enumerate(pts) if p[0] - 0.3 <= t <= p[1] + 0.3), None)
    by_r, by_p = {}, {}
    for s_ in shots:
        k = pid(s_['t'])
        if k is None:
            continue
        by_r.setdefault(s_['r'], set()).add(k)
        by_p.setdefault(k, set()).add(s_['r'])
    merged = sum(1 for v in by_r.values() if len(v) > 1)
    split = sum(1 for v in by_p.values() if len(v) > 1)
    exact = sum(1 for k, v in by_p.items() if len(v) == 1 and by_r[next(iter(v))] == {k})
    print(f"포인트: 정답 {len(pts)} · 딱 맞음 {exact} · 놓침 {len(pts) - len(by_p)} · 합침(랠리) {merged} · 쪼갬(포인트) {split}")
