// ─────────────────────────────────────────────────────────────
// 테니스 팩 (v1.33.0~) — 종목마다 다른 것을 한곳에 모음
//   등급(NTRP) · 점수(게임) · 코트 그림 · 훈련 드릴 · 야외(날씨) · 테니스 전용 기능
//   피클볼 · 배드민턴 팩도 같은 모양으로 만들면 됨 (js/sport.js에 등록)
//   회원 문서의 등급 값은 종목과 상관없이 players.ntrp 칸에 저장 (데이터 이름은 안 바꿈)
// ─────────────────────────────────────────────────────────────
import * as training from './tennis-training.js';
import { ANIM, VIEWBOX, drawCourt } from './tennis-court.js';

const BASE = 1000; // NTRP 3.0 = 1000점 (rules.js RULES.ratingBase와 같음)
const PER = 200; // NTRP 1.0 차이 = 200점 (RULES.ratingPerNtrp)

export const TENNIS = {
  id: 'tennis',
  name: '테니스',
  // 실력 등급
  level: {
    label: 'NTRP',
    start: 3.0,
    newbie: 2.5, // 새 회원 · 게스트 기본값
    step: 0.5,
    min: 1,
    max: 7,
    // 회원 정보 입력칸 설명
    hint: '모르면 2.5 (입문) · 3.0 (랠리 가능) · 3.5 (경기 운영)',
    options: [1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5].map((n) => [n, n.toFixed(1)]),
    text: (n) => (Number(n) || 0).toFixed(1),
    toRating: (n) => BASE + ((Number(n) || 3) - 3) * PER,
    fromRating: (r) => Math.max(1, Math.min(7, Math.round((3 + (r - BASE) / PER) * 10) / 10)),
  },
  // 점수 (한 경기 = 한 세트, 게임 수)
  scoring: {
    unit: '게임',
    max: 9,
    start: [6, 4],
    presets: [[6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [7, 5], [7, 6]],
    // 점수차 가중치: 7:6 / 6:5 → 1.0, 6:4 → 1.1 … 6:0 → 1.5
    margin: (a, b) => 1 + 0.1 * Math.max(0, Math.min(Math.abs((a || 0) - (b || 0)), 6) - 1),
    // 코인전 판돈: 기본 1개, 베이글(6:0 등 패자 0게임)이면 2개
    stake: (a, b) => (Math.min(a, b) === 0 && Math.max(a, b) >= 6 ? 2 : 1),
  },
  outdoor: true, // 날씨 보여 줌
  extras: { rally: true, analysis: true }, // 테니스 전용 기능 (랠리 게임 · 영상 분석)
  training: {
    ...training,
    WARM: { body: 'w_dyn', partner: 'w_mini' }, // 몸 풀기 · 둘이 하는 워밍업(미니 테니스)
    COOL: 'c_cool',
    ORDER: ['foot', 'fh', 'bh', 'trans', 'net', 'dbl', 'serve', 'return'],
  },
  court: { viewBox: VIEWBOX, draw: drawCourt },
  anim: ANIM,
};
