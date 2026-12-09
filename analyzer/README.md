# Offcourt 영상 분석기 (Mac 시험판 0.1)

경기 영상 → 공 궤적 · 타구 · 바운드 → 앱에 넣는 결과 JSON (`FORMAT.md`).
지금은 Mac에서 직접 돌리고, 결과 파일을 앱의 **영상 분석 → 결과 파일 넣기**로 올립니다. 나중에 같은 코드를 서버로 옮길 예정.

## 처음 한 번 (설치)

```bash
cd analyzer
python3 -m venv .venv
.venv/bin/pip install opencv-python-headless numpy ultralytics
```
YOLO 모델(`models/yolo11s.pt`)은 처음 실행할 때 Ultralytics 공식 저장소에서 자동으로 받습니다.

## 분석 순서

1. **영상 받기** (유튜브면): `yt-dlp -f 137 -o match.mp4 <링크>` (1080p, 소리 없음)
2. **코트 맞추기**: 영상 한 장면에서 네 점의 대략 위치(픽셀)를 넣으면 흰 선에 맞춰 자동 보정
   ```bash
   .venv/bin/python court.py match.mp4 60 out/calib.json '{"near_service_left":[455,720],"near_service_right":[1478,706],"far_base_left":[725,495],"far_base_right":[1270,481]}'
   ```
   → `out/calib.jpg`에서 빨간 선이 코트 선과 겹치는지 확인
3. **사람 · 공 찾기** (가장 오래 걸림, 1080p 기준 영상 길이의 약 2/3):
   ```bash
   .venv/bin/python detect.py match.mp4 --name match --rough '<2번에서 나온 네 점>'
   .venv/bin/python motion.py match.mp4 --name match
   .venv/bin/python pose.py match.mp4 --name match        # 관절(자세), 약 10분
   .venv/bin/python pose.py match.mp4 --name match --far  # (720p 등 먼 쪽 선수가 작을 때) 먼 쪽만 3배 확대해서 관절, 약 4분
   ```
   소리(타구음): 유튜브면 `yt-dlp -f 140 -o audio.m4a <링크>` → `ffmpeg -i audio.m4a -ac 1 -ar 22050 audio.wav` →
   ```bash
   .venv/bin/python audio.py audio.wav --name match           # 1초
   ```
   pose · audio 결과가 있으면 4번이 자동으로 0.2 방식(소리 + 스윙 + 공)을 씀
4. **타구 · 바운드 · 샷 만들기** (몇 초):
   ```bash
   .venv/bin/python events.py --name match --youtube <유튜브 영상 id> --video match.mp4   # --video: 선수별 옷 색
   #   단식(2명)이면 --players 2 추가 → 가까운 쪽 P1, 먼 쪽 P3
   ```
   → `out/match.result.json`을 앱에 넣기
5. **그래픽 영상 만들기**(선택): `render.py match.mp4 --name match --t0 670 --t1 696 --out out/overlay.mp4` → 선수 상자 · 관절 · 공 꼬리 · 샷 이름 · 바운드 · 미니 코트를 그린 새 영상
6. 점검: `debug.py --name match --t0 30 --t1 60` (시간축 그림), `--frames 40.5,41.0 --video match.mp4` (장면에 표시)

## 지금 수준 (0.2) — 자세한 숫자는 ACCURACY.md

- 0.2: 공만 보던 방식 → 타구음 + 손목 스윙 + 공을 함께 봄. 서브 전 공 튀기기 · 공 주고받기를 덜 세고, 먼 쪽 타구를 더 잡음
- 타점 높이 · 공과의 거리 · 이동 속도 → 앱이 실수 원인 · 피드백 문장을 만듦

## 0.1 때 기록

- 코트 선 맞추기: 정확 (평균 1px). 15초마다 다시 맞춰 카메라가 밀려도 따라감
- 선수 찾기: 잘 됨. 옷 색으로 4명 구분
- 공: 가까운 쪽은 잘 보이지만 **먼 쪽 공은 4px 정도라 자주 놓침** → 먼 쪽 타구 · 바운드가 많이 빠짐
- 샷 종류(포 · 백 · 발리 · 서브)는 오른손잡이 가정의 단순 규칙

## 정확도를 올리려면

1. **촬영**: 더 높은 곳(2.5m 이상) · 코트 가운데 뒤 · 60fps → 먼 쪽 공이 커지고 덜 흐려짐 (가장 효과 큼)
2. **공 전용 모델**: 우리 영상으로 공 위치를 표시한 학습 데이터(수백~천 장면)를 만들어 YOLO를 다시 학습
3. 테니스 공 추적 전용 공개 모델(TrackNet 등) 사용 검토

## 통계 · 낙하 지점 지도 (0.3~)

```bash
.venv/bin/python stats.py --name match
```
→ `out/match.result.json`에 `stats`(인 · 아웃, 깊이, 서브 · 랠리 속도 추정, 서브 방향, 랠리 길이)를 넣고 `out/match.map.png`(위에서 본 코트 + 바운드 점: 초록 인 · 노랑 서브 · 빨강 X 아웃 · 속 빈 점 = 덜 확실)을 만듭니다.

**촬영 규칙** (바운드 · 인아웃이 맞으려면 꼭): 베이스라인 뒤 가운데, 2.5m 이상 높이에 고정(손으로 들면 안 됨), 코트 네 모서리와 네트가 다 보이게, 1080p · 가능하면 60fps.

## 0.3 추가 도구

- **렌즈 휨 보정**: 넓은 각도 카메라면 `court.py lens 영상 초 out/calib.json '<네 점>'`으로 확인(빨간 선이 휜 선을 따라가면 OK) → detect.py 뒤에 `court.py refit 영상 이름 '<네 점>'`으로 15초마다 다시 맞춤(보정값 k 포함)
- **60fps 영상**: 규칙이 30fps 기준이라 `half.py 이름` → `events.py --name 이름h`
- **테니스 공 전용 모델(시험용)**: `models/tracknet/tracknet.pt`(공개 저장소 yastrebksv/TrackNet가 안내하는 학습값, 라이선스 표시 없음 — Mac 시험용만) → `tracknet.py 영상 --name 이름` (30fps 기준, 1분 영상에 약 1분) → `out/이름.tn.jsonl`이 있으면 events.py가 공 후보로 이것만 씀
- **0.4 공 궤적만으로 랠리**: 공 전용 모델 결과가 있으면 `rally3.py --name 이름 [--players 2]` → `stats.py --name 이름` (소리 · 자세 단계 없이도 됨 — 샷 종류는 안 나눔)

## 정답 만들기 · 비교 (0.4.1~)
분석이 맞는지 숫자로 재려면 사람이 표시한 정답이 필요함.
1. `python3 serve.py` (이 폴더에서) → 브라우저로 http://localhost:8767/label.html?v=match3.mp4&name=match3h
   (영상 파일은 화면 위 '영상'에서 직접 골라도 됨)
2. 영상을 보며 키로 표시: J 가까운 쪽 타구(Shift+J 서브) · K 먼 쪽 타구(Shift+K 서브) · B 바운드 · P 포인트 시작/끝 · Z 취소 · Space 재생/멈춤 · 1~4 속도 · `,` `.` 한 장면
   멈춘 화면에서 공을 누르면 바운드 + 자리. 표시는 이 브라우저에 자동 저장
3. '정답 파일 받기' → `truth/<이름>.json`에 두기
4. `.venv/bin/python evaltruth.py <이름>` → 타구(가까운 쪽 · 먼 쪽) · 바운드 재현율 · 정밀도, 포인트 놓침 · 합침
