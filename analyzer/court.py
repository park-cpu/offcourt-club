"""코트 맞추기: 영상 속 흰 선에 코트 도면을 겹쳐 화면 좌표 ↔ 코트 좌표(미터) 변환(호모그래피)을 구함.

대략적인 네 점(사람이 한 번 찍어 줌)에서 시작해, 도면 선이 흰 선 위에 정확히 오도록 네 점을 조금씩 옮겨 맞춤.
코트 좌표: 원점 = 네트 중앙, x 오른쪽 +, y 카메라에서 먼 쪽 + (analyzer/FORMAT.md)
"""
import json
import cv2
import numpy as np

HW, SW, HL, SV = 5.485, 4.115, 11.885, 6.40

# 도면의 선 (양 끝점, 미터)
LINES = [
    ((-HW, -HL), (HW, -HL)), ((-HW, HL), (HW, HL)),  # 베이스라인
    ((-HW, -HL), (-HW, HL)), ((HW, -HL), (HW, HL)),  # 복식 사이드라인
    ((-SW, -HL), (-SW, HL)), ((SW, -HL), (SW, HL)),  # 단식 사이드라인
    ((-SW, -SV), (SW, -SV)), ((-SW, SV), (SW, SV)),  # 서비스 라인
    ((0, -SV), (0, SV)),  # 센터 서비스 라인
]

# 처음 네 점에 쓰는 코트 위치
ANCHORS = {
    'near_service_left': (-SW, -SV),
    'near_service_right': (SW, -SV),
    'far_base_left': (-HW, HL),
    'far_base_right': (HW, HL),
}


def white_mask(frame):
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    m = cv2.inRange(hsv, (0, 0, 175), (180, 60, 255))
    # 선은 가늘다: 큰 흰 덩어리(벽 · 옷)는 탑햇으로 줄임
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    top = cv2.morphologyEx(gray, cv2.MORPH_TOPHAT, cv2.getStructuringElement(cv2.MORPH_RECT, (15, 15)))
    return cv2.bitwise_and(m, cv2.inRange(top, 25, 255))


def samples(n=60):
    pts = []
    for (a, b) in LINES:
        for t in np.linspace(0, 1, n):
            pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return np.array(pts, np.float32)


# ── 렌즈 휨 (0.3~) ─────────────────────────────────────
# 넓은 각도 카메라(액션캠 · 휴대폰 0.5배)는 가장자리 직선이 휨 → 반지름 방향 한 값(k)으로 보정
#   휜 점 = 가운데 + (곧은 점 − 가운데) × (1 + k·r²),  r = 가운데에서 거리 ÷ 화면 폭
#   k < 0 이면 가장자리가 안쪽으로 굽음(술통 모양, 흔함). k = 0 이면 보정 없음 (예전 결과와 같음)
def distort(pts, k, w, h):
    if not k:
        return pts
    c = np.array([w / 2, h / 2])
    d = (np.asarray(pts, np.float64) - c) / w
    r2 = (d ** 2).sum(-1, keepdims=True)
    return c + d * (1 + k * r2) * w


def undistort(pts, k, w, h):
    if not k:
        return pts
    c = np.array([w / 2, h / 2])
    dd = (np.asarray(pts, np.float64) - c) / w
    u = dd.copy()
    for _ in range(8):  # 곧은 점을 되풀이로 찾음
        u = dd / (1 + k * (u ** 2).sum(-1, keepdims=True))
    return c + u * w


def homography(img_pts):
    src = np.array([ANCHORS[k] for k in ANCHORS], np.float32)
    dst = np.array([img_pts[k] for k in ANCHORS], np.float32)
    return cv2.getPerspectiveTransform(src, dst)  # 코트 → 화면


def fit(frame, rough, iters=6, lens=0.0):
    """rough: {anchor: [x, y]} 대략 위치 → (정밀 위치, 코트→화면 H, 맞춤 점수)
    k ≠ 0 이면 rough · 결과 위치 · H는 '곧게 편' 화면 좌표 (distort로 실제 화면에 옮김)"""
    h, w = frame.shape[:2]
    mask = white_mask(frame)
    dist = cv2.distanceTransform(255 - mask, cv2.DIST_L2, 3)
    dist = np.minimum(dist, 25)
    S = samples()

    def cost(p):
        H = homography(p)
        q = distort(cv2.perspectiveTransform(S[None], H)[0], lens, w, h)
        ok = (q[:, 0] >= 0) & (q[:, 0] < w - 1) & (q[:, 1] >= 0) & (q[:, 1] < h - 1)
        if ok.sum() < len(S) * 0.3:
            return 1e9
        qi = q[ok].astype(int)
        return float(dist[qi[:, 1], qi[:, 0]].mean())

    p = {k: np.array(v, np.float32) for k, v in rough.items()}
    best = cost(p)
    for step in [16, 8, 4, 2, 1, 0.5]:
        for _ in range(iters):
            improved = False
            for k in p:
                for d in [(step, 0), (-step, 0), (0, step), (0, -step)]:
                    q = dict(p)
                    q[k] = p[k] + np.array(d, np.float32)
                    c = cost(q)
                    if c < best:
                        best, p, improved = c, q, True
            if not improved:
                break
    return {k: v.tolist() for k, v in p.items()}, homography(p), best


def fit_lens(frame, rough):
    """렌즈 휨 k까지 같이 찾음: k 후보마다 맞춰 보고 점수가 가장 좋은 것 → (위치, H, 점수, k)"""
    h, w = frame.shape[:2]
    best = None
    for k in [0.0, -0.05, -0.1, -0.15, -0.2, -0.25, -0.3, -0.35, -0.4, -0.45, -0.5, -0.55, -0.6]:
        ru = {n: undistort(np.array([v], np.float64), k, w, h)[0].tolist() for n, v in rough.items()}
        pts, H, sc = fit(frame, ru, lens=k)
        if best is None or sc < best[2]:
            best = (pts, H, sc, k)
    return best


def draw(frame, H, color=(0, 0, 255), k=0.0):
    out = frame.copy()
    h, w = frame.shape[:2]
    for (a, b) in LINES:
        seg = np.array([[(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in np.linspace(0, 1, 30)]], np.float32)
        q = distort(cv2.perspectiveTransform(seg, H)[0], k, w, h).astype(np.int32)
        cv2.polylines(out, [q], False, color, 2)
    return out


def save(path, pts, H, score):
    json.dump({'anchors': pts, 'court_to_img': np.asarray(H).tolist(), 'score': score}, open(path, 'w'), indent=1)


def load(path):
    d = json.load(open(path))
    H = np.array(d['court_to_img'], np.float64)
    return H, np.linalg.inv(H)


def refit(video, name, rough, every=15):
    """0.3~: detect.py가 만든 out/<이름>.court.json을 렌즈 보정까지 넣어 다시 맞춤 (15초마다)
    k는 첫 장면에서 한 번 정하고(카메라 고정) 그 뒤엔 위치만 맞춤"""
    meta = json.load(open(f'out/{name}.court.json'))
    cap = cv2.VideoCapture(video)
    fps, w, h = meta['fps'], meta['width'], meta['height']
    # k: 앞쪽 몇 구간 중 가장 잘 맞는 장면에서 정함 (영상 처음은 제목 화면 등일 수 있음)
    best = None
    for c in meta['courts'][:6]:
        cap.set(cv2.CAP_PROP_POS_FRAMES, c['f'])
        ok, frame = cap.read()
        if ok:
            r = fit_lens(frame, rough)
            if best is None or r[2] < best[0][2]:
                best = (r, frame)
    (_, H0, sc0, k), fr0 = best
    print('렌즈 k', k, '점수', round(sc0, 2))
    cv2.imwrite(f'out/{name}.lens.jpg', draw(fr0, H0, k=k))
    courts = []
    for c in meta['courts']:
        cap.set(cv2.CAP_PROP_POS_FRAMES, c['f'])
        ok, frame = cap.read()
        if not ok:
            break
        ru = {n: undistort(np.array([v], np.float64), k, w, h)[0].tolist() for n, v in rough.items()}
        pts, H, sc = fit(frame, ru, lens=k)
        if sc < 3:
            rough = {n: distort(np.array([v], np.float64), k, w, h)[0].tolist() for n, v in pts.items()}
        courts.append({'f': c['f'], 'H': np.asarray(H).tolist(), 'score': round(sc, 2), 'k': k, 'w': w, 'h': h})
    # 잘 안 맞은 구간(점수 3 이상)은 가장 가까운 잘 맞은 구간 값을 씀
    good = [c for c in courts if c['score'] < 3]
    for c in courts:
        if c['score'] >= 3 and good:
            g = min(good, key=lambda x: abs(x['f'] - c['f']))
            c['H'], c['borrowed'] = g['H'], g['f']
    meta['courts'] = courts
    meta['lens'] = k
    json.dump(meta, open(f'out/{name}.court.json', 'w'))
    print('다시 맞춤', len(courts), '구간 · 평균 점수', round(sum(c['score'] for c in courts) / len(courts), 2))


if __name__ == '__main__':
    import sys

    if sys.argv[1] == 'refit':  # court.py refit 영상 이름 '<네 점>'
        refit(sys.argv[2], sys.argv[3], json.loads(sys.argv[4]))
        sys.exit()
    if sys.argv[1] == 'lens':  # court.py lens 영상 초 출력.json '<네 점>' → 렌즈 보정까지 맞춰 보기
        video, t, out = sys.argv[2], float(sys.argv[3]), sys.argv[4]
        cap = cv2.VideoCapture(video)
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, frame = cap.read()
        pts, H, score, k = fit_lens(frame, json.loads(sys.argv[5]))
        print('score(px)', round(score, 2), 'k', k)
        cv2.imwrite(out.replace('.json', '.jpg'), draw(frame, H, k=k))
        sys.exit()
    video, t, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
    rough = json.loads(sys.argv[4])
    cap = cv2.VideoCapture(video)
    cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
    ok, frame = cap.read()
    pts, H, score = fit(frame, rough)
    print('score(px)', round(score, 2), pts)
    save(out, pts, H, score)
    cv2.imwrite(out.replace('.json', '.jpg'), draw(frame, H))
