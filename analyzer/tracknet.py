"""공 찾기 — 테니스 공 전용 모델 (0.3~, 시험용)

TrackNet(논문 arXiv 1907.03698) 구조. 학습값은 공개 저장소 yastrebksv/TrackNet가 안내하는 파일
(models/tracknet/tracknet.pt, 라이선스 표시 없음 → Mac 시험용으로만. 서비스에 넣으려면 허락 또는 직접 학습).
학습값은 숫자만 불러옴(weights_only) — 파일 안 프로그램은 실행하지 않음.

연속 3장면(지금 · 앞 · 그 앞)을 640×360으로 줄여 넣으면 공 자리에 열 지도가 나옴 → 가장 진한 덩어리 가운데 = 공.
30fps 기준으로 학습돼 있어 60fps 영상은 짝수 장면만 씀 (half.py와 같은 번호: 프레임 ÷ 2).

  .venv/bin/python tracknet.py match3.mp4 --name match3h [--step 2] [--start 초 --end 초]
  → out/match3h.tn.jsonl  {"f": 번호, "b": [[x, y, 점수]]}   (events.py가 있으면 YOLO 공 대신 씀)
"""
import argparse
import json
import time

import cv2
import numpy as np
import torch
import torch.nn as nn

W, H = 640, 360


class Block(nn.Module):
    def __init__(self, i, o):
        super().__init__()
        self.block = nn.Sequential(nn.Conv2d(i, o, 3, padding=1), nn.ReLU(), nn.BatchNorm2d(o))

    def forward(self, x):
        return self.block(x)


class TrackNet(nn.Module):
    # 이름(conv1 … conv18)은 학습값 파일과 맞춰야 함
    PLAN = [(9, 64), (64, 64), 'p', (64, 128), (128, 128), 'p', (128, 256), (256, 256), (256, 256), 'p',
            (256, 512), (512, 512), (512, 512), 'u', (512, 256), (256, 256), (256, 256), 'u', (256, 128), (128, 128), 'u',
            (128, 64), (64, 64), (64, 256)]

    def __init__(self):
        super().__init__()
        self.ops = []
        n = 0
        for p in self.PLAN:
            if p == 'p':
                self.ops.append(nn.MaxPool2d(2, 2))
            elif p == 'u':
                self.ops.append(nn.Upsample(scale_factor=2))
            else:
                n += 1
                setattr(self, f'conv{n}', Block(*p))
                self.ops.append(f'conv{n}')

    def forward(self, x):
        for op in self.ops:
            x = getattr(self, op)(x) if isinstance(op, str) else op(x)
        return x  # (배치, 256, 360, 640) — 픽셀마다 0~255 중 어느 값인지


def load_model(path='models/tracknet/tracknet.pt', device='mps'):
    m = TrackNet()
    sd = torch.load(path, map_location='cpu', weights_only=True)
    m.load_state_dict(sd)
    return m.to(device).eval()


def peaks(heat, sx, sy, thr=128, top=3):
    """열 지도(0~255) → 공 후보 [[x, y, 점수]] (원래 화면 좌표, 진한 순)"""
    m = (heat >= thr).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(m)
    out = []
    for k in range(1, n):
        if st[k, 4] < 2 or st[k, 4] > 400:
            continue
        ys, xs = np.nonzero(lab == k)
        w = heat[ys, xs].astype(np.float64)
        x, y = (xs * w).sum() / w.sum(), (ys * w).sum() / w.sum()
        out.append([round(float(x * sx), 1), round(float(y * sy), 1), round(float(w.max() / 255), 2)])
    return sorted(out, key=lambda b: -b[2])[:top]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('video')
    ap.add_argument('--name', required=True)
    ap.add_argument('--step', type=int, default=None, help='몇 장면마다 (60fps면 2, 기본: 30fps가 되게)')
    ap.add_argument('--start', type=float, default=0)
    ap.add_argument('--end', type=float, default=None)
    ap.add_argument('--batch', type=int, default=8)
    a = ap.parse_args()
    dev = 'mps' if torch.backends.mps.is_available() else 'cpu'
    model = load_model(device=dev)
    cap = cv2.VideoCapture(a.video)
    fps = cap.get(cv2.CAP_PROP_FPS)
    step = a.step or max(1, round(fps / 30))
    vw, vh = cap.get(cv2.CAP_PROP_FRAME_WIDTH), cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
    sx, sy = vw / W, vh / H
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    f0 = int(a.start * fps) // step * step
    f1 = min(total, int(a.end * fps)) if a.end else total
    cap.set(cv2.CAP_PROP_POS_FRAMES, f0)
    out = open(f'out/{a.name}.tn.jsonl', 'w')
    hist, batch, idx = [], [], []
    t0 = time.time()

    def flush():
        if not batch:
            return
        x = torch.from_numpy(np.stack(batch)).to(dev)
        with torch.no_grad():
            heat = model(x).argmax(1).to(torch.uint8).cpu().numpy()
        for f, hm in zip(idx, heat):
            out.write(json.dumps({'f': f // step, 'b': peaks(hm, sx, sy)}) + '\n')
        batch.clear()
        idx.clear()

    f = f0
    while f < f1:
        ok, fr = cap.read()
        if not ok:
            break
        if (f - f0) % step == 0:
            small = cv2.resize(fr, (W, H)).astype(np.float32) / 255.0
            hist.append(small)
            hist = hist[-3:]
            if len(hist) == 3:
                img = np.concatenate([hist[2], hist[1], hist[0]], axis=2)  # 지금 · 앞 · 그 앞 (학습 때 순서)
                batch.append(np.ascontiguousarray(np.rollaxis(img, 2, 0)))
                idx.append(f)
            else:
                out.write(json.dumps({'f': f // step, 'b': []}) + '\n')
            if len(batch) >= a.batch:
                flush()
            done = (f - f0) // step
            if done % 3000 == 0 and done:
                el = time.time() - t0
                print(f'{done} 장면 · {done / el:.1f}장/초 · 남은 시간 약 {(f1 - f) / step / (done / el) / 60:.1f}분', flush=True)
        f += 1
    flush()
    print('끝', round((time.time() - t0) / 60, 1), '분')


if __name__ == '__main__':
    main()
