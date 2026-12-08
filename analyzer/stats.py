"""3단계 (0.3~): 결과 JSON → 경기 통계 + 낙하 지점 지도(PNG)

Watcher 같은 '보기 쉬운 숫자'만: 인 · 아웃, 깊이(짧게 · 깊게), 서브 · 랠리 공 속도(추정), 서브 방향, 랠리 길이.
샷 종류 · 먼 쪽 선수 분석은 일부러 안 씀 (정확도가 낮아서).

  .venv/bin/python stats.py --name match2          → out/match2.result.json 에 stats 추가 + out/match2.map.png
"""
import argparse
import json
import math

import cv2
import numpy as np

HW, SW, HL, SV = 5.485, 4.115, 11.885, 6.40
LINE = 0.15  # 선 위에 떨어진 공(선 폭 5cm + 판정 여유)은 인


def speed_kmh(s):
    """친 곳 → 바운드까지 평균 속도 (거리 ÷ 시간). 공중 높이는 서브 2.6m · 그 외 1m로 가정.
    실제 라켓에서 떠난 순간 속도보다 낮게 나옴 (공기 저항 · 바운드 전 감속) → '추정' 표시"""
    if 'bt' not in s or 'bx' not in s:
        return None
    dt = s['bt'] - s['t']
    if dt < 0.25 or dt > 2.5:
        return None
    hz = 2.6 if s['k'] == 'serve' else 1.0
    d = math.sqrt((s['bx'] - s['hx']) ** 2 + (s['by'] - s['hy']) ** 2 + hz ** 2)
    v = d / dt * 3.6
    return round(v) if 20 <= v <= 230 else None


def zone(s):
    """바운드 위치 → in_short(서비스 박스 안) · in_deep(서비스 라인 뒤) · out"""
    bx, by = abs(s['bx']), abs(s['by'])
    if s['k'] == 'serve':
        return 'in_short' if bx <= SW + LINE and by <= SV + LINE else 'out'
    if bx > HW + LINE or by > HL + LINE:
        return 'out'
    return 'in_short' if by <= SV else 'in_deep'


def serve_dir(s):
    """서브 방향: 서비스 박스를 세로로 3등분 — 가운데 선 쪽 T · 가운데 몸 · 바깥 와이드"""
    a = abs(s['bx'])
    return 'T' if a < SW / 3 else 'body' if a < SW * 2 / 3 else 'wide'


def avg(xs):
    return round(sum(xs) / len(xs)) if xs else None


def compute(res):
    shots, rallies = res['shots'], res['rallies']
    lands = [s for s in shots if 'bx' in s]
    zones = {'in_short': 0, 'in_deep': 0, 'out': 0}
    for s in lands:
        zones[zone(s)] += 1
    srv = [s for s in shots if s['k'] == 'serve']
    rally_sh = [s for s in shots if s['k'] != 'serve']
    sv_sp = [v for v in (speed_kmh(s) for s in srv) if v]
    ra_sp = [v for v in (speed_kmh(s) for s in rally_sh) if v]
    dirs = {'T': 0, 'body': 0, 'wide': 0}
    for s in srv:
        if 'bx' in s and zone(s) != 'out':
            dirs[serve_dir(s)] += 1
    per = {}
    for s in shots:
        per[s['r']] = per.get(s['r'], 0) + 1
    lens = [per.get(i, 0) for i in range(len(rallies))]
    durs = [r['t1'] - r['t0'] for r in rallies]
    first = [s for s in srv if not s.get('fault')]
    return {
        'v': 1,
        'bounces': len(lands),
        'zones': zones,
        'inPct': round(100 * (zones['in_short'] + zones['in_deep']) / len(lands)) if lands else None,
        'serveSpeed': {'avg': avg(sv_sp), 'max': max(sv_sp) if sv_sp else None, 'n': len(sv_sp)},
        'rallySpeed': {'avg': avg(ra_sp), 'max': max(ra_sp) if ra_sp else None, 'n': len(ra_sp)},
        'serveDir': dirs,
        'serves': len(srv),
        'firstIn': round(100 * len(first) / len(srv)) if srv else None,
        'rallies': len(rallies),
        'avgShots': round(sum(lens) / len(lens), 1) if lens else None,
        'maxShots': max(lens) if lens else None,
        'avgRallySec': round(sum(durs) / len(durs), 1) if durs else None,
        'shotsWithSpeed': len(sv_sp) + len(ra_sp),
    }


def draw_map(res, path, scale=28):
    """위에서 본 코트 + 바운드 점 (초록 = 인, 빨강 X = 아웃, 테두리 연한 점 = 꺾임으로 찾은 덜 확실한 바운드)"""
    pad = 3.0
    W = int((2 * HW + 2 * pad) * scale)
    H = int((2 * HL + 2 * pad) * scale)
    img = np.full((H, W, 3), (82, 130, 63), np.uint8)  # 코트 밖(초록)
    P = lambda x, y: (int((x + HW + pad) * scale), int((HL + pad - y) * scale))
    cv2.rectangle(img, P(-HW, HL), P(HW, -HL), (153, 102, 46), -1)  # 코트(파랑, BGR)
    wcol, t = (255, 255, 255), 2
    for x in (-HW, HW, -SW, SW):
        cv2.line(img, P(x, -HL), P(x, HL), wcol, t)
    for y in (-HL, HL):
        cv2.line(img, P(-HW, y), P(HW, y), wcol, t)
    for y in (-SV, SV):
        cv2.line(img, P(-SW, y), P(SW, y), wcol, t)
    cv2.line(img, P(0, -SV), P(0, SV), wcol, t)
    cv2.line(img, P(-HW - 0.9, 0), P(HW + 0.9, 0), (40, 40, 40), 3)  # 네트
    for s in res['shots']:
        if 'bx' not in s:
            continue
        p = P(s['bx'], s['by'])
        if zone(s) == 'out':
            cv2.drawMarker(img, p, (60, 60, 235), cv2.MARKER_TILTED_CROSS, 14, 2)
        else:
            col = (90, 255, 230) if s['k'] == 'serve' else (110, 235, 120)
            cv2.circle(img, p, 6, col, -1 if not s.get('bg') else 2)
    cv2.imwrite(path, img)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--name', default='match')
    a = ap.parse_args()
    f = f'out/{a.name}.result.json'
    res = json.load(open(f))
    res['stats'] = compute(res)
    json.dump(res, open(f, 'w'), ensure_ascii=False)
    draw_map(res, f'out/{a.name}.map.png')
    print(json.dumps(res['stats'], ensure_ascii=False, indent=1))
