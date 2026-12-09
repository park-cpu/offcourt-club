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


def turn_score(pos, i, n=4):
    """공의 화면 속 진행 방향이 얼마나 꺾였나 (도). 다가오는 쪽(화면 아래)으로 바뀌면 더 큼"""
    def v(back):
        ks = range(i - 1, i - 1 - n * 2, -1) if back else range(i + 1, i + 1 + n * 2)
        pts = [k for k in ks if 0 <= k < len(pos) and pos[k] is not None][:n]
        if len(pts) < max(2, n - 2):
            return None
        k = pts[-1]
        d = abs(i - k)
        return ((pos[i][0] - pos[k][0]) / d, (pos[i][1] - pos[k][1]) / d) if back else ((pos[k][0] - pos[i][0]) / d, (pos[k][1] - pos[i][1]) / d)
    if pos[i] is None:
        return 0
    vb, va = v(True), v(False)
    if not vb or not va:
        return 0
    nb, na = math.hypot(*vb), math.hypot(*va)
    if nb < 0.5 or na < 0.5:
        return 0
    c = (vb[0] * va[0] + vb[1] * va[1]) / nb / na
    return math.degrees(math.acos(max(-1.0, min(1.0, c)))) * (1 + max(0.0, va[1] - vb[1]) / 3)


def far_cands(pos, players, fps, C, f0, thr=25):
    """먼 쪽 타구 후보 (0.4.2~): 먼 선수 근처에서 방향이 꺾이고, 뒤에 공이 네트를 넘어옴.
    먼 쪽은 친 뒤 공이 떠오르며 화면 위로 계속 가서 '위아래 방향 바뀜'이 안 보임 → 2D 꺾임으로"""
    out = []
    for i, p in enumerate(pos):
        if p is None:
            continue
        pl = next((q for q in players[i] if q['court'][1] > 0 and near_box(q, p[0], p[1], True)), None)
        if pl is None:
            continue
        s = turn_score(pos, i)
        if s >= thr:
            out.append({'i': i, 'far': True, 'pl': pl, 'score': s})
    return [c for c in out if crosses(pos, C, f0, c['i'], True, fps)]


def high_ball(pos, players, i, far):
    """친 순간(±5장면) 공이 그 선수 몸 위쪽 어디쯤인가: 박스 위 끝 = 0, 아래 끝 = 1, 머리 위면 음수.
    서브는 공을 머리 위에서 침 → 가까운 쪽 −0.5 · 먼 쪽 −0.3보다 작음 (정답 141개로 확인, 0.4.2)"""
    best = None
    for k in range(max(0, i - 5), min(len(pos), i + 6)):
        if pos[k] is None:
            continue
        for pl in players[k]:
            if (pl['court'][1] > 0) != far:
                continue
            x1, y1, x2, y2 = pl['box']
            h = max(1, y2 - y1)
            if abs(pos[k][0] - (x1 + x2) / 2) > h * 1.5:
                continue
            rel = (pos[k][1] - y1) / h
            if best is None or rel < best:
                best = rel
    return best


def serve_like(pos, players, h, fps=30):
    """서브: 머리 위에서 치고 · 베이스라인 근처 (정답 141개 기준 가까운 쪽 서브 15/18 · 스트로크 오인 5/43).
    토스로 거르기는 시험했으나 공 오검출이 섞여 더 나빠짐 → 안 씀"""
    r = high_ball(pos, players, h['i'], h['far'])
    return r is not None and r < (-0.3 if h['far'] else -0.5) and abs(h['pl']['court'][1]) > HL - 1.5




MID, MID_SD, MID_W = 0.48, 0.12, 1.0


def pick_far(cs, lo=None, hi=None):
    """먼 쪽 후보 중 하나. 정답 44개: 먼 쪽 타구는 가까운 쪽 두 타구 사이 평균 48% 지점(±12%)
    → 꺾임 크기(로그) + 그 자리에 가까운 정도로 고름. 앞뒤 가까운 타구를 모르면 꺾임만"""
    def val(c):
        v = math.log(1 + c['score'])
        if lo is not None and hi is not None and hi > lo and MID_W:
            r = (c['i'] - lo) / (hi - lo)
            v -= MID_W * ((r - MID) / MID_SD) ** 2 / 2
        return v
    return max(cs, key=val)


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
    if C is None:
        return hits
    # 먼 쪽: 가까운 쪽 타구 두 개 사이에 하나 (가장 크게 꺾인 것). 마지막 가까운 타구 뒤(포인트 끝)도 하나까지
    near = [h for h in hits if not h['far']]
    fc = far_cands(pos, players, fps, C, f0)
    far = []
    bounds = [(near[k]['i'], near[k + 1]['i']) for k in range(len(near) - 1)] + [(near[-1]['i'], near[-1]['i'] + int(fps * 4))] if near else []
    if near:
        bounds.insert(0, (near[0]['i'] - int(fps * 4), near[0]['i']))
    for lo, hi in bounds:
        if (hi - lo) / fps > 4.5:  # 다른 포인트 — 양 끝 4초씩만 봄
            for lo2, hi2 in ((lo, lo + int(fps * 4)), (hi - int(fps * 4), hi)):
                cs = [c for c in fc if lo2 + fps * 0.5 < c['i'] < hi2 - fps * 0.3]
                if cs:
                    far.append(pick_far(cs))
            continue
        cs = [c for c in fc if lo + fps * 0.5 < c['i'] < hi - fps * 0.3]
        if cs:
            best = pick_far(cs, lo, hi)
            far.append(best)
            # 포인트가 바뀌는 곳(앞 포인트 마지막 타구 + 먼 쪽 서브)은 둘 다
            sv = [c for c in cs if abs(c['i'] - best['i']) > fps * 1.2 and serve_like(pos, players, c)]
            if sv:
                far.append(max(sv, key=lambda c: c['score']))
    seen = set()
    far = [c for c in far if not (c['i'] in seen or seen.add(c['i']))]
    return sorted(near + far, key=lambda h: h['i'])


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
    for h in hits:
        h['srv'] = serve_like(pos, players, h)
    rallies, cur = [], []
    for h in hits:
        if cur:
            gap = (h['i'] - cur[-1]['i']) / fps
            # 서브처럼 친 공(머리 위 · 베이스라인)이 1초 넘게 뒤에 오면 새 포인트 (편집 영상은 포인트 사이가 1~2초뿐)
            if h['srv'] and h['far'] == cur[-1]['far'] and len(cur) == 1 and gap < 3:
                cur[-1] = h  # 서브 전 공 튀기기 · 토스를 먼저 잡은 것 → 진짜 서브로 바꿈
                continue
            if gap > 4 or (h['far'] == cur[-1]['far'] and gap > 1.5) or (h['srv'] and gap > 1.0):
                rallies.append(cur)
                cur = []
            elif h['far'] == cur[-1]['far']:
                # 같은 쪽 1.5초 안: 앞의 것은 서브 토스 · 공 튀기기, 뒤의 것이 진짜 타구 (토스는 위로 올라가 '멀어지는 공'처럼 보임)
                cur[-1] = h
                continue
        cur.append(h)
    if cur:
        rallies.append(cur)
    is_srv = lambda h: h['srv']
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
        'duration': round(len(frames) / fps), 'status': 'done', 'engine': 'oc-analyzer 0.4.3 (공 궤적)',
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
