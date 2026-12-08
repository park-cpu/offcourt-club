"""0.4: 공 궤적만으로 타구 · 랠리 · 바운드 (테니스 공 전용 모델 tracknet.py 결과가 있을 때)

Watcher처럼 샷 종류(포 · 백 · 발리)는 나누지 않음. 할 일:
  · 타구: 공이 선수 근처에서 화면 위 ↔ 아래 방향을 바꾼 곳
      가까운 선수: 다가오던 공(화면 아래로) → 멀어짐(화면 위로)
      먼 선수:     멀어지던 공(화면 위로) → 다가옴(화면 아래로)
  · 랠리: 양쪽이 번갈아 친 타구 묶음. 4초 넘게 아무도 안 치면 끝
  · 바운드: 타구와 다음 타구 사이, 받는 쪽 코트에서 공이 꺾인 곳 (events.py classify · gap_bounce)

  .venv/bin/python rally3.py --name match3h [--players 2]  → out/<이름>.result.json  (그다음 stats.py)
"""
import argparse
import json
import math
from collections import Counter

import events as E

HW, SW, HL, SV = E.HW, E.SW, E.HL, E.SV


def vel(pos, i, fps, back):
    """i번 장면 앞(back=True) 또는 뒤 0.2초 동안 보인 공의 평균 화면 속도 (px/장면). 못 구하면 None"""
    n = max(3, int(fps * 0.2))
    rng = range(i - 1, max(-1, i - 1 - int(fps * 0.5)), -1) if back else range(i + 1, min(len(pos), i + 1 + int(fps * 0.5)))
    pts = [(k, pos[k]) for k in rng if pos[k] is not None][:n]
    if len(pts) < 2:
        return None
    (k0, p0), (k1, p1) = (pts[-1], pts[0]) if back else (pts[0], pts[-1])
    if back:
        k0, p0, k1, p1 = pts[-1][0], pts[-1][1], i, pos[i]
    else:
        k0, p0, k1, p1 = i, pos[i], pts[-1][0], pts[-1][1]
    dk = k1 - k0
    return ((p1[0] - p0[0]) / dk, (p1[1] - p0[1]) / dk) if dk else None


def near_box(p, x, y, far):
    """공이 선수 몸 근처인가 (먼 선수는 작게 보여 넓게)"""
    x1, y1, x2, y2 = p['box']
    w, h = x2 - x1, y2 - y1
    if far:
        return x1 - w * 1.6 <= x <= x2 + w * 1.6 and y1 - h * 1.2 <= y <= y2 + h * 0.3
    return x1 - w * 0.8 <= x <= x2 + w * 0.8 and y1 - h * 0.5 <= y <= y2 + h * 0.1


def crosses(pos, C, f0, i, far, fps):
    """i번 타구 뒤 2.5초 안에 공이 네트를 넘어 반대쪽 화면으로 갔는가 (네트 = 코트 가운데 땅 선의 화면 높이)"""
    ny = C.to_img(f0 + i, 0, 0)[1]
    sc = E.PX['s']
    for k in range(i + 1, min(len(pos), i + int(fps * 2.5))):
        if pos[k] is None:
            continue
        y = pos[k][1]
        if (far and y > ny + 30 * sc) or (not far and y < ny - 10 * sc):
            return True
    return False


def find_hits(pos, players, fps, C=None, f0=0):
    sc = E.PX['s']
    cands = []
    for i, p in enumerate(pos):
        if p is None:
            continue
        x, y = p
        for pl in players[i]:
            far = pl['court'][1] > 0
            if not near_box(pl, x, y, far):
                continue
            vb, va = vel(pos, i, fps, True), vel(pos, i, fps, False)
            if vb is None or va is None:
                continue
            if far:
                ok = vb[1] < 0.5 * sc and va[1] > 1.0 * sc  # 위로 가던(또는 멈칫) 공이 아래로
                score = va[1] - vb[1]
            else:
                ok = vb[1] > -1.0 * sc and va[1] < -2.5 * sc  # 아래로 오던 공이 위로
                score = vb[1] - va[1]
            if ok and (C is None or crosses(pos, C, f0, i, far, fps)):
                cands.append({'i': i, 'far': far, 'pl': pl, 'score': score})
    # 0.4초 안 같은 쪽 후보는 가장 크게 꺾인 하나
    hits = []
    for c in cands:
        if hits and c['far'] == hits[-1]['far'] and c['i'] - hits[-1]['i'] < fps * 0.4:
            if c['score'] > hits[-1]['score']:
                hits[-1] = c
            continue
        hits.append(c)
    return hits


def build3(name, video_id=None, n_players=2):
    frames, meta = E.load(name)
    fps = meta['fps']
    f0 = frames[0]['f']
    C = E.Court(meta['courts'])
    players = E.players_on_court(frames, C)
    pos = E.ball_track(frames, fps, C)
    events = E.find_events(pos, players, C, fps, f0)
    _, bounces = E.classify(events, pos, players, C, fps)
    hits = find_hits(pos, players, fps, C, f0)

    # 랠리: 번갈아 친 타구. 같은 쪽이 또 치면(1.5초 넘게 뒤) 새 포인트(서브 다시 등), 4초 넘게 비면 끝
    rallies, cur = [], []
    for h in hits:
        if cur:
            gap = (h['i'] - cur[-1]['i']) / fps
            if gap > 4 or (h['far'] == cur[-1]['far'] and gap > 1.5):
                rallies.append(cur)
                cur = []
            elif h['far'] == cur[-1]['far']:
                # 같은 쪽 1.5초 안: 앞의 것은 서브 토스 · 공 튀기기, 뒤의 것이 진짜 타구 (토스는 위로 올라가 '멀어지는 공'처럼 보임)
                cur[-1] = h
                continue
        cur.append(h)
    if cur:
        rallies.append(cur)
    is_srv = lambda h: abs(h['pl']['court'][1]) > HL - 1.8
    # 포인트: 2번 이상 주고받았거나, 서브 자리에서 친 한 번(에이스 · 폴트)
    rallies = [r for r in rallies if len(r) >= 2 or is_srv(r[0])]

    slot = lambda h: ('P3' if h['far'] else 'P1') if n_players == 2 else ('P3' if h['far'] else 'P1')
    out_r, out_s = [], []
    for r_i, r in enumerate(rallies):
        for s_i, h in enumerate(r):
            nxt = r[s_i + 1]['i'] if s_i + 1 < len(r) else min(len(pos), h['i'] + int(fps * 2.5))
            near = not h['far']
            bs = [b for b in bounces if h['i'] + fps * 0.15 < b['i'] < nxt and (b['by'] > 0) == near]
            b = bs[0] if bs else E.gap_bounce(pos, C, f0, h['i'], nxt, near, fps, players)
            kind = 'serve' if s_i == 0 and is_srv(h) else 'shot'
            res = 'unknown'
            if s_i + 1 < len(r):
                res = 'in'  # 상대가 받아쳤으면 들어간 공
            elif b is not None:
                if kind == 'serve':
                    inside = abs(b['bx']) <= SW + 0.15 and abs(b['by']) <= SV + 0.15
                else:
                    inside = abs(b['bx']) <= HW + 0.15 and abs(b['by']) <= HL + 0.15
                res = 'in' if inside else 'out'
            hx, hy = h['pl']['court']
            s = {'t': round((f0 + h['i']) / fps, 2), 'r': r_i, 'p': slot(h), 'k': kind, 'hx': round(hx, 2), 'hy': round(hy, 2), 'res': res}
            if b is not None:
                s['bx'], s['by'] = round(b['bx'], 2), round(b['by'], 2)
                s['bt'] = round(b['f'] / fps, 2)
                if b.get('gap'):
                    s['bg'] = 1
            out_s.append(s)
        rs = [s for s in out_s if s['r'] == r_i]
        last = rs[-1]
        last_near = last['hy'] < 0
        win = ('near' if last_near else 'far') if last['res'] == 'in' else ('far' if last_near else 'near') if last['res'] == 'out' else None
        ro = {'t0': round(max(0, rs[0]['t'] - 1), 2), 't1': round(rs[-1]['t'] + 2, 2), 'win': win, 'end': 'winner' if last['res'] == 'in' else 'error' if last['res'] == 'out' else 'unknown'}
        if rs[0]['k'] == 'serve':
            ro['srv'] = rs[0]['p']
        out_r.append(ro)
    seen = sum(p is not None for p in pos) / max(1, len(pos))
    result = {
        'v': 1, 'title': name, 'video': {'kind': 'youtube', 'id': video_id} if video_id else None,
        'duration': round(len(frames) / fps), 'status': 'done', 'engine': 'oc-analyzer 0.4 (공 궤적)',
        'players': {'P1': None, 'P2': None, 'P3': None, 'P4': None}, 'rallies': out_r, 'shots': out_s,
    }
    return result, {'hits': hits, 'bounces': bounces, 'ball_seen': seen, 'pos': pos}


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--name', required=True)
    ap.add_argument('--youtube', default=None)
    ap.add_argument('--players', type=int, default=2)
    a = ap.parse_args()
    res, dbg = build3(a.name, a.youtube, a.players)
    json.dump(res, open(f'out/{a.name}.result.json', 'w'), ensure_ascii=False)
    n = [sum(1 for s in res['shots'] if s['r'] == i) for i in range(len(res['rallies']))]
    print(f"공 보인 장면 {dbg['ball_seen']:.0%} · 타구 후보 {len(dbg['hits'])} · 랠리 {len(res['rallies'])} · 샷 {len(res['shots'])} · 랠리당 {sum(n) / max(1, len(n)):.1f} (최장 {max(n, default=0)})")
    print('먼 쪽 비율', f"{sum(1 for s in res['shots'] if s['p'] == 'P3') / max(1, len(res['shots'])):.0%}", '결과', dict(Counter(s['res'] for s in res['shots'])))
