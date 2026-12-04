// ─────────────────────────────────────────────────────────────
// 기본 아이템 (아바타 템플릿 34×66 · 배경 80×80 기준)
//   - 상의 · 하의 · 신발: 레퍼런스 몸 모양 그대로 색만 바꿈 (color)
//   - 모자 · 얼굴 · 손: 몸 위에 얹는 그림 (paint(g, A) — A = 성별별 머리·눈·손 위치)
// 관리자가 올린 아이템(state.items)과 합쳐서 상점에 보여줍니다.
// id는 'b_' 로 시작 — 한 번 정하면 바꾸지 마세요 (구매 기록이 id로 연결됨)
// ─────────────────────────────────────────────────────────────
import { Grid, shade, STAGE_W, STAGE_H } from './pixel.js';
import { TENNIS_ITEMS } from './avatar-tennis.js';
import { RACKETS } from './avatar-rackets.js';
import { PROS } from './avatar-pros.js';

const paintItem = (id, name, slot, price, paint) => ({ id, name, cat: 'wear', slot, price, builtin: true, paint });
// 예전 단색 옷: 이미 산 사람은 계속 입을 수 있고, 상점에서는 판매 중지 (관리자가 다시 켤 수 있음)
const colorItem = (id, name, slot, price, color, pattern) => ({ id, name, cat: 'wear', slot, price, builtin: true, color, pattern, active: false });
const bg = (id, name, slot, price, gen, x = 0, y = 0) => ({ id, name, cat: 'bg', slot, price, builtin: true, gen, x, y });
const WHITE = '#f4f2ea';

// ── 모자 (A.head = 머리 맨 위 줄) ──
const cap = (c) => (g, A) => {
  const y = A.head;
  g.round(2, y, 28, y + 8, 9, 0, c);
  g.rect(20, y + 1, 28, y + 8, shade(c, -0.2), (x, yy) => g.get(x, yy) === c);
  g.rect(8, y + 1, 12, y + 1, shade(c, 0.3));
  g.rect(12, y + 3, 18, y + 6, WHITE).rect(13, y + 4, 17, y + 5, c);
  g.rect(0, y + 9, 30, y + 10, shade(c, -0.3));
};
const headband = (c) => (g, A) => {
  g.rect(1, A.head + 8, 29, A.head + 9, c);
  g.rect(13, A.head + 8, 17, A.head + 9, '#e94c2b');
};
const visor = (c) => (g, A) => {
  g.rect(1, A.head + 6, 29, A.head + 7, c);
  g.rect(13, A.head + 6, 17, A.head + 7, WHITE);
  g.rect(-1, A.head + 8, 31, A.head + 10, shade(c, -0.25));
};
const beanie = (c) => (g, A) => {
  const y = A.head;
  g.round(1, y - 1, 29, y + 11, 10, 0, c);
  g.rect(1, y + 7, 29, y + 11, shade(c, -0.15));
  for (let x = 2; x <= 28; x += 2) g.rect(x, y + 7, x, y + 11, shade(c, -0.3));
  g.ellipse(15, y - 2, 2.5, 1.8, WHITE);
};
// ── 얼굴 (A.eye = 눈 맨 위 줄) ──
const sunglasses = (c) => (g, A) => {
  const y = A.eye;
  g.round(7, y - 1, 13, y + 4, 1, 2, c).round(18, y - 1, 24, y + 4, 1, 2, c);
  g.rect(13, y, 18, y, c);
  g.set(8, y, '#8fa2b8').set(19, y, '#8fa2b8');
};
const roundGlasses = (c) => (g, A) => {
  const y = A.eye;
  for (const x0 of [7, 18]) {
    const inner = new Grid(g.w, g.h).round(x0 + 1, y, x0 + 5, y + 4, 2, 2, '#000');
    g.round(x0, y - 1, x0 + 6, y + 5, 3, 3, c, (x, yy) => !inner.get(x, yy));
  }
  g.rect(13, y + 1, 18, y + 1, c);
};
// ── 손 (A.hand = 손 맨 위 줄, 오른손은 23~27칸) ──
const racket = (frame, grip) => (g, A) => {
  const y = A.hand;
  g.rect(28, y - 3, 29, y + 5, grip);
  g.ellipse(29.5, y - 10, 3.6, 6, frame);
  g.ellipse(29.5, y - 10, 2.4, 4.6, '#ece6d2');
  for (let yy = y - 14; yy <= y - 6; yy += 2) for (let x = 27; x <= 32; x++) if (g.get(x, yy) === '#ece6d2') g.set(x, yy, '#cbc2a8');
  g.rect(29, y - 4, 29, y - 4, frame);
};
const ballInHand = (g, A) => {
  g.ellipse(25.5, A.hand + 6, 2.4, 2.4, '#d8e23a');
  g.set(24, A.hand + 5, WHITE).set(25, A.hand + 6, WHITE);
};
// ── 상의 무늬 (역할 격자에 칠함: 't' 기본색 칸 → 'c' 밝은 색) ──
const stripes = (g, A) => {
  for (let y = A.dy + 30; y <= A.dy + 44; y += 3) for (let x = 0; x < g.w; x++) if (g.get(x, y) === 't') g.set(x, y, 'c');
};
const number10 = (g, A) => {
  const F = ['010111', '110101', '010101', '010101', '111111'];
  F.forEach((row, dy) => row.split('').forEach((b, dx) => b === '1' && g.get(11 + dx + (dx > 2 ? 1 : 0), A.dy + 32 + dy) === 't' && g.set(11 + dx + (dx > 2 ? 1 : 0), A.dy + 32 + dy, 'c')));
};

// ── 배경 바탕 (80×80 전체) ──
function court(sky, fence, ground, line) {
  return () => {
    const g = new Grid(STAGE_W, STAGE_H);
    g.rect(0, 0, 79, 27, sky);
    for (let y = 0; y < 28; y += 7) g.rect(0, y, 79, y, shade(sky, 0.15));
    g.round(9, 7, 22, 10, 2, 2, '#ffffff').round(13, 5, 19, 7, 2, 0, '#ffffff').round(52, 13, 66, 15, 2, 1, '#ffffff');
    g.rect(0, 28, 79, 50, fence);
    for (let y = 28; y <= 50; y++) for (let x = (y % 4) * 1; x < 80; x += 4) g.set(x, y, shade(fence, 0.18));
    g.rect(0, 28, 79, 28, shade(fence, -0.3));
    for (let x = 0; x < 80; x += 20) g.rect(x, 28, x, 50, shade(fence, -0.3));
    g.rect(0, 51, 79, 79, ground);
    g.rect(0, 51, 79, 51, shade(ground, -0.2));
    g.rect(6, 74, 73, 74, line).rect(6, 58, 6, 74, line).rect(73, 58, 73, 74, line).rect(39, 58, 40, 74, line);
    g.rect(0, 58, 79, 58, line);
    return g;
  };
}
function brand() {
  const g = new Grid(STAGE_W, STAGE_H);
  g.rect(0, 0, 79, 59, '#1d5294');
  for (let y = 3; y < 58; y += 5) for (let x = (y % 10 === 3 ? 0 : 2); x < 80; x += 5) g.set(x, y, '#255da3');
  g.rect(0, 60, 79, 79, '#f7f1d6');
  g.rect(0, 59, 79, 59, '#b8835a');
  return g;
}
function night() {
  const g = new Grid(STAGE_W, STAGE_H);
  g.rect(0, 0, 79, 59, '#1c2140');
  [[7, 6], [20, 14], [33, 4], [51, 10], [66, 5], [73, 18], [12, 25], [58, 24], [42, 19]].forEach(([x, y]) => g.set(x, y, '#f7f1d6'));
  g.ellipse(64, 12, 5, 5, '#f4e7a8');
  g.ellipse(66, 11, 4, 4, '#1c2140');
  g.rect(4, 20, 4, 59, '#4b5270').round(1, 16, 8, 19, 1, 0, '#e9e3c4');
  g.rect(75, 20, 75, 59, '#4b5270').round(72, 16, 79, 19, 1, 0, '#e9e3c4');
  g.rect(0, 60, 79, 79, '#2f5e46');
  g.rect(0, 59, 79, 59, WHITE);
  g.rect(0, 69, 79, 69, '#e8e6dc');
  return g;
}
function lounge() {
  const g = new Grid(STAGE_W, STAGE_H);
  g.rect(0, 0, 79, 59, '#f3ead2');
  for (let x = 0; x < 80; x += 8) g.rect(x, 0, x + 3, 59, '#efe3c4');
  g.rect(0, 57, 79, 59, '#ffffff').rect(0, 59, 79, 59, '#d6ccb2');
  g.rect(0, 60, 79, 79, '#b8835a');
  for (let y = 60; y < 80; y += 5) g.rect(0, y, 79, y, '#a8754d');
  return g;
}

// ── 배경 소품 ──
function ball() {
  const g = new Grid(9, 9);
  g.ellipse(4, 4, 4, 4, '#d8e23a');
  g.ellipse(4, 4, 4, 4, '#bcc52a', (x, y) => x + y >= 10);
  [[1, 2], [2, 3], [3, 4], [5, 4], [6, 5], [7, 6]].forEach(([x, y]) => g.set(x, y, WHITE));
  return g.outline();
}
function trophy() {
  const g = new Grid(16, 20);
  g.rect(3, 1, 12, 7, '#e0b43c').ellipse(7.5, 7, 4.5, 4, '#e0b43c');
  g.rect(0, 2, 2, 5, '#e0b43c').rect(13, 2, 15, 5, '#e0b43c');
  g.rect(1, 3, 1, 4, null).rect(14, 3, 14, 4, null);
  g.rect(10, 2, 12, 9, '#c79b2c', (x, y) => g.get(x, y) === '#e0b43c');
  g.rect(7, 11, 8, 14, '#c79b2c');
  g.rect(4, 15, 11, 17, '#7a4b2a').rect(4, 15, 11, 15, '#94603a');
  g.rect(5, 2, 6, 6, '#f5dc84');
  return g.outline();
}
function plant() {
  const g = new Grid(14, 22);
  g.ellipse(6.5, 6, 6, 6, '#3f8a4f');
  g.ellipse(4, 5, 3, 3, '#56a865');
  g.ellipse(6.5, 9, 5, 2, '#2e6b3c', (x, y) => y >= 10);
  g.rect(3, 13, 10, 20, '#c98a5a').rect(2, 13, 11, 14, '#a06f49').rect(9, 15, 10, 20, '#b5774b');
  return g.outline();
}
function basket() {
  const g = new Grid(20, 14);
  for (let i = 0; i < 5; i++) g.ellipse(3 + i * 3.4, 4, 2.4, 2.4, '#d8e23a');
  g.rect(1, 6, 18, 13, '#6e7681');
  for (let x = 2; x < 18; x += 3) g.rect(x, 7, x, 12, '#4f5660');
  g.rect(1, 6, 18, 6, '#8b939d');
  return g.outline();
}
function pennant() {
  const g = new Grid(24, 14);
  for (let x = 0; x < 22; x++) {
    const hh = Math.round(6 - x * 0.27);
    g.rect(x + 1, 7 - hh, x + 1, 6 + hh, x < 6 ? '#e94c2b' : '#1d5294');
  }
  g.rect(0, 0, 0, 13, '#7a4b2a');
  return g.outline();
}


// ── v1.49.0 추가: 얼굴 · 손 · 모자 · 헤어 · 배경 ─────────────────
// 얼굴 (A.eye = 눈 맨 위 줄)
const sportGoggle = (g, A) => {
  const y = A.eye;
  g.round(5, y - 2, 26, y + 3, 2, 3, '#1c1f26');
  g.round(6, y - 1, 25, y + 3, 1, 3, '#3a6fd8');
  g.rect(7, y - 1, 24, y - 1, '#8fc0f2').rect(15, y + 2, 16, y + 3, null);
  g.rect(14, y + 2, 17, y + 2, '#1c1f26');
};
const heartGlasses = (g, A) => {
  const y = A.eye;
  for (const x0 of [6, 18]) {
    g.round(x0, y - 2, x0 + 7, y + 3, 0, 2, '#6b3f22');
    g.rect(x0 + 1, y - 1, x0 + 6, y + 2, '#2a2e2a').set(x0 + 1, y - 1, '#5a6658');
    g.set(x0 + 3, y - 2, '#a8703c').set(x0 + 6, y - 2, '#a8703c');
  }
  g.rect(13, y - 1, 18, y - 1, '#6b3f22');
};
const bandage = (g, A) => {
  const y = A.eye + 5;
  g.rect(20, y, 25, y + 1, '#f0c9a0').rect(22, y, 23, y + 1, '#e3b183');
};
const eyeBlack = (g, A) => {
  const y = A.eye + 5;
  g.rect(7, y, 11, y, '#1a1a1f').rect(19, y, 23, y, '#1a1a1f');
};
// 손 (A.hand = 손 맨 위 줄 · 왼손 3~6칸 · 오른손 24~27칸)
const bottle = (g, A) => {
  const y = A.hand;
  g.round(2, y - 3, 6, y + 8, 1, 1, '#8fb8e8').rect(2, y - 3, 6, y - 3, '#d8e6f7');
  g.rect(2, y - 6, 6, y - 4, '#1b1b1f').rect(3, y - 7, 5, y - 7, '#1b1b1f');
  [[3, y + 3], [4, y + 4], [5, y + 3], [6, y + 2]].forEach(([x, yy]) => g.set(x, yy, '#f4f2ea'));
  g.rect(3, y - 2, 3, y + 6, '#c4dcf5');
};
const wristbands = (c, logo) => (g, A) => {
  const y = A.hand - 1;
  g.rect(3, y, 6, y + 1, c).rect(24, y, 27, y + 1, c);
  g.set(5, y, logo).set(26, y, logo);
};
const towel = (g, A) => {
  const y = A.hand;
  g.rect(1, y + 1, 6, y + 13, '#f4f2ea').rect(1, y + 10, 6, y + 10, '#5b2a86').rect(1, y + 11, 6, y + 11, '#2f7a3a').rect(1, y + 12, 6, y + 12, '#5b2a86');
  g.rect(5, y + 2, 6, y + 12, '#dcd8cc');
};
const holdTrophy = (g, A) => {
  const y = A.hand - 12;
  g.rect(1, y, 8, y + 6, '#e0b43c').ellipse(4.5, y + 6, 4, 3.5, '#e0b43c');
  g.rect(-1, y + 1, 0, y + 4, '#e0b43c').rect(9, y + 1, 10, y + 4, '#e0b43c');
  g.rect(6, y + 1, 8, y + 8, '#c79b2c', (x, yy) => g.get(x, yy) === '#e0b43c');
  g.rect(4, y + 9, 5, y + 11, '#c79b2c').rect(2, y + 12, 7, y + 13, '#7a4b2a');
  g.rect(2, y + 1, 3, y + 5, '#f5dc84');
};
// 모자 (A.head = 머리 맨 위 줄)
const crown = (g, A) => {
  const y = A.head - 3;
  g.rect(6, y + 4, 24, y + 8, '#e0b43c');
  for (const x of [6, 11, 15, 19, 24]) g.rect(x - 1, y + 1, x + 1, y + 4, '#e0b43c').set(x, y, '#f5dc84');
  g.rect(6, y + 7, 24, y + 8, '#c79b2c');
  [[9, '#e2324a'], [15, '#3f7fd8'], [21, '#2f9a5a']].forEach(([x, c]) => g.rect(x, y + 5, x + 1, y + 6, c));
};
const catEars = (c) => (g, A) => {
  const y = A.head;
  g.rect(3, y + 3, 27, y + 4, c);
  // 귀 = 위가 뾰족한 삼각형 (머리띠 위로 6줄), 안쪽은 분홍
  for (const cx of [7, 23]) for (let k = 0; k < 6; k++) {
    g.rect(cx - k, y - 3 + k, cx + k, y - 3 + k, c);
    if (k >= 2 && k <= 4) g.rect(cx - k + 2, y - 3 + k, cx + k - 2, y - 3 + k, '#f2a0b4');
  }
};
// 배경 바탕 (80×80)
function indoor() {
  const g = new Grid(STAGE_W, STAGE_H);
  g.rect(0, 0, 79, 55, '#1a1d26');
  for (let x = 0; x < 80; x += 10) g.rect(x, 0, x, 55, '#22262f');
  for (const x of [10, 38, 66]) g.rect(x, 2, x + 6, 3, '#fff8d8').rect(x + 1, 4, x + 5, 4, '#e8e0b8');
  g.rect(0, 40, 79, 55, '#2a2f3d').rect(0, 40, 79, 40, '#3b4256');
  g.rect(8, 46, 30, 48, '#3a64b8').rect(49, 46, 71, 48, '#3a64b8');
  g.rect(0, 56, 79, 79, '#1c2b4f').rect(0, 56, 79, 56, '#15203c').rect(7, 63, 72, 79, '#24386a');
  g.rect(0, 62, 79, 62, WHITE).rect(39, 62, 40, 79, WHITE).rect(6, 62, 6, 79, WHITE).rect(73, 62, 73, 79, WHITE);
  return g;
}
function sunset() {
  const g = new Grid(STAGE_W, STAGE_H);
  const sky = ['#f7c28a', '#f4a77e', '#ef8f80', '#d97a8e', '#b56d97'];
  for (let y = 0; y < 50; y++) g.rect(0, y, 79, y, sky[Math.min(4, Math.floor((49 - y) / 10))]);
  g.ellipse(58, 44, 9, 9, '#ffe2a0', (x, y) => y < 50);
  g.rect(0, 46, 79, 50, '#3d3552');
  for (let x = 2; x < 80; x += 7) g.rect(x, 38 + (x % 3), x + 3, 46, '#4a3f62');
  g.rect(0, 51, 79, 79, '#4f8a55').rect(0, 51, 79, 51, '#3e7044').rect(6, 58, 73, 79, '#3a68b0');
  g.rect(6, 58, 73, 58, WHITE).rect(6, 58, 6, 79, WHITE).rect(73, 58, 73, 79, WHITE).rect(39, 58, 40, 79, WHITE);
  return g;
}
function cherry() {
  const g = new Grid(STAGE_W, STAGE_H);
  g.rect(0, 0, 79, 50, '#dff0fb');
  for (const [cx, cy] of [[8, 14], [30, 8], [55, 12], [74, 18]]) {
    g.ellipse(cx, cy, 11, 7, '#3f8a4a').ellipse(cx - 3, cy - 2, 6, 4, '#5aa65e');
    g.rect(cx, cy + 5, cx + 1, 50, '#7a4b3a');
  }
  g.rect(0, 40, 79, 50, '#2f6b3f').rect(0, 40, 79, 40, '#24552f');
  for (let x = 4; x < 80; x += 12) g.rect(x, 44, x + 6, 46, '#f4f2ea');
  g.rect(0, 51, 79, 79, '#c8794a').rect(0, 51, 79, 51, '#a8613a');
  g.rect(0, 58, 79, 58, WHITE).rect(6, 58, 6, 79, WHITE).rect(73, 58, 73, 79, WHITE).rect(39, 58, 40, 79, WHITE);
  return g;
}
function stadium() {
  const g = new Grid(STAGE_W, STAGE_H);
  g.rect(0, 0, 79, 9, '#1c2a44');
  for (let row = 0; row < 5; row++) {
    const y = 10 + row * 8;
    g.rect(0, y, 79, y + 7, row % 2 ? '#2b5f46' : '#25543e');
    for (let x = (row % 2) * 2; x < 80; x += 4) {
      const c = ['#f4d9b8', '#e8a07a', '#f7f1d6', '#e94c2b', '#1d5294'][(x * 7 + row * 3) % 5];
      g.rect(x, y + 2, x + 1, y + 3, c).rect(x, y + 4, x + 1, y + 6, ['#1d5294', '#f4f2ea', '#2f7a55', '#e0b43c'][(x + row) % 4]);
    }
  }
  g.rect(0, 50, 79, 50, '#f4f2ea').rect(30, 46, 49, 49, '#2f5a3a').rect(33, 47, 46, 48, '#e0b43c');
  g.rect(0, 51, 79, 79, '#4f9a4a');
  for (let y = 51; y < 80; y += 6) g.rect(0, y, 79, y + 2, '#57a652');
  g.rect(0, 58, 79, 58, WHITE).rect(6, 58, 6, 79, WHITE).rect(73, 58, 73, 79, WHITE).rect(39, 58, 40, 79, WHITE);
  return g;
}
// 배경 소품
function bench() {
  const g = new Grid(28, 14);
  g.rect(0, 2, 27, 4, '#2f7a55').rect(0, 7, 27, 8, '#2f7a55').rect(0, 2, 27, 2, '#3f9a6a');
  g.rect(2, 5, 3, 13, '#4b5270').rect(24, 5, 25, 13, '#4b5270').rect(2, 9, 3, 13, '#3b4058').rect(24, 9, 25, 13, '#3b4058');
  return g.outline();
}
function net() {
  const g = new Grid(36, 14);
  g.rect(0, 0, 1, 13, '#4b5270').rect(34, 0, 35, 13, '#4b5270');
  for (let y = 2; y <= 12; y += 2) g.rect(2, y, 33, y, '#3a3f4c');
  for (let x = 3; x <= 33; x += 3) g.rect(x, 2, x, 12, '#3a3f4c');
  g.rect(2, 0, 33, 1, WHITE);
  return g.outline();
}
function bottleDeco() {
  const g = new Grid(6, 13);
  g.round(0, 2, 5, 12, 1, 1, '#3fae4a').rect(2, 0, 3, 1, '#f08a24').rect(0, 6, 5, 8, '#1b1b1f').set(2, 7, '#f08a24').set(3, 7, '#f08a24').rect(1, 3, 1, 11, '#7fd08a');
  return g.outline();
}
function bag() {
  const g = new Grid(24, 10);
  g.round(0, 1, 23, 9, 3, 3, '#c8292f').rect(0, 6, 23, 9, '#1b1b1f', (x, y) => g.get(x, y) === '#c8292f').rect(4, 0, 19, 0, '#1b1b1f');
  [[9, 3], [10, 4], [11, 3], [12, 4], [13, 3]].forEach(([x, y]) => g.set(x, y, '#f4f2ea'));
  return g.outline();
}
function scoreboard() {
  const g = new Grid(24, 16);
  g.rect(0, 0, 23, 11, '#1c2140').rect(1, 1, 22, 10, '#26305a');
  const D = { 6: ['111', '100', '111', '101', '111'], 4: ['101', '101', '111', '001', '001'] };
  const dig = (n, x, c) => D[n].forEach((r, y) => [...r].forEach((b, i) => b === '1' && g.set(x + i, 3 + y, c)));
  dig(6, 4, '#f4e7a8');
  dig(4, 16, '#f4e7a8');
  g.rect(11, 5, 12, 5, '#8fa2b8');
  g.rect(10, 12, 13, 15, '#4b5270');
  return g.outline();
}
function bigCup() {
  const g = new Grid(20, 26);
  const S = '#c9ced6', S2 = '#a2a9b3', S3 = '#eef1f4';
  g.ellipse(9.5, 6, 9, 5.5, S, (x, y) => y >= 3).rect(1, 2, 18, 3, S2);
  g.rect(12, 4, 18, 11, S2, (x, y) => g.get(x, y) === S);
  g.rect(3, 4, 5, 8, S3);
  g.rect(8, 12, 11, 15, S2).rect(5, 16, 14, 18, S).rect(3, 19, 16, 24, '#1f2a55').rect(3, 19, 16, 19, '#2c3b70').rect(6, 21, 13, 22, S);
  return g.outline();
}
const lookItem = (id, name, slot, price, extra) => ({ id, name, cat: 'look', slot, price, builtin: true, ...extra });
const NEW_ITEMS = [
  // 헤어스타일 (성별마다, 옷장 '기본 모습'에서 고름) — hair 키는 avatar-hair.js · pixel.js HAIRS_BY_SEX
  lookItem('b_hair_twoblock', '투블럭', 'hair', 120, { sex: 'M', hair: 'twoblock' }),
  lookItem('b_hair_curly', '곱슬 펌', 'hair', 150, { sex: 'M', hair: 'curly' }),
  lookItem('b_hair_bangs', '덮은 머리', 'hair', 120, { sex: 'M', hair: 'bangs' }),
  lookItem('b_hair_mlong', '장발', 'hair', 150, { sex: 'M', hair: 'mlong' }),
  lookItem('b_hair_bob', '일자 단발', 'hair', 120, { sex: 'F', hair: 'bob' }),
  lookItem('b_hair_bun', '똥머리', 'hair', 130, { sex: 'F', hair: 'bun' }),
  lookItem('b_hair_twin', '양갈래', 'hair', 140, { sex: 'F', hair: 'twin' }),
  lookItem('b_hair_perm', '뽀글 펌', 'hair', 150, { sex: 'F', hair: 'perm' }),
  // 머리색 (번호 = pixel.js HAIR_COLORS 순서)
  lookItem('b_hc_platinum', '플래티넘 블론드', 'hairColor', 100, { hairColor: 6 }),
  lookItem('b_hc_pink', '핑크 염색', 'hairColor', 120, { hairColor: 7 }),
  lookItem('b_hc_blue', '스카이 블루 염색', 'hairColor', 120, { hairColor: 8 }),
  lookItem('b_hc_mint', '민트 염색', 'hairColor', 120, { hairColor: 9 }),
  lookItem('b_hc_lavender', '라벤더 염색', 'hairColor', 120, { hairColor: 10 }),
  lookItem('b_hc_orange', '오렌지 염색', 'hairColor', 100, { hairColor: 11 }),
  // 얼굴 · 손
  paintItem('b_face_goggle', '오클리 레이더 EV 패스', 'face', 120, sportGoggle),
  paintItem('b_face_heart', '레이밴 웨이페어러', 'face', 110, heartGlasses),
  paintItem('b_face_bandage', '3M 넥스케어 밴드', 'face', 30, bandage),
  paintItem('b_face_eyeblack', '언더아머 아이블랙 스틱', 'face', 40, eyeBlack),
  paintItem('b_hand_bottle', '나이키 빅마우스 보틀 2.0', 'hand', 50, bottle),
  paintItem('b_hand_wrist_white', '나이키 스우시 손목밴드', 'hand', 40, wristbands('#f4f2ea', '#1a1a1f')),
  paintItem('b_hand_wrist_red', '윌슨 손목밴드 (레드)', 'hand', 40, wristbands('#c8292f', '#f4f2ea')),
  paintItem('b_hand_towel', '윔블던 챔피언십 타월', 'hand', 70, towel),
  { ...paintItem('b_hand_trophy', '★ 윔블던 트로피 레플리카', 'hand', 300, holdTrophy), limited: true },
  // 모자
  { ...paintItem('b_hat_beanie_navy', '네이비 비니', 'hat', 80, beanie('#1f2a55')), active: false },
  { ...paintItem('b_hat_beanie_red', '레드 비니', 'hat', 80, beanie('#c8292f')), active: false },
  { ...paintItem('b_hat_catears', '고양이 귀 머리띠', 'hat', 120, catEars('#2a2a30')), active: false },
  { ...paintItem('b_hat_crown', '★ 골드 왕관', 'hat', 400, crown), limited: true, active: false },
  // 배경
  bg('b_bg_indoor', 'ATP 파이널스 실내 코트', 'base', 160, indoor),
  bg('b_bg_sunset', 'US오픈 야간 코트', 'base', 180, sunset),
  bg('b_bg_cherry', '롤랑가로스 클레이 코트', 'base', 200, cherry),
  { ...bg('b_bg_stadium', '★ 윔블던 센터 코트', 'base', 350, stadium), limited: true },
  bg('b_deco_bench', '벤치', 'deco', 60, bench, 4, 64),
  bg('b_deco_net', '네트', 'deco', 80, net, 44, 62),
  bg('b_deco_bottle', '게토레이 스퀴즈 보틀', 'deco', 30, bottleDeco, 66, 64),
  bg('b_deco_bag', '윌슨 슈퍼 투어 라켓백', 'deco', 80, bag, 52, 68),
  bg('b_deco_score', '스코어보드', 'deco', 90, scoreboard, 56, 10),
  { ...bg('b_deco_cup', '★ 데이비스컵 트로피', 'deco', 280, bigCup, 58, 44), limited: true },
];

export const BUILTIN_ITEMS = [
  { ...paintItem('b_cap_blue', '블루 캡', 'hat', 60, cap('#1d5294')), active: false },
  { ...paintItem('b_cap_red', '레드 캡', 'hat', 60, cap('#e94c2b')), active: false },
  { ...paintItem('b_band_white', '화이트 헤어밴드', 'hat', 40, headband(WHITE)), active: false },
  { ...paintItem('b_visor_green', '그린 썬바이저', 'hat', 70, visor('#2f7a55')), active: false },
  { ...paintItem('b_beanie_cream', '크림 비니', 'hat', 80, beanie('#e8dcb0')), active: false },
  paintItem('b_sun_black', '블랙 선글라스', 'face', 70, sunglasses('#1f1f24')),
  paintItem('b_glasses_round', '동그란 안경', 'face', 50, roundGlasses('#5a3b2c')),
  colorItem('b_tee_blue', '오프코트 블루 상의', 'top', 50, '#1d5294'),
  colorItem('b_tee_red', '포인트 레드 상의', 'top', 50, '#e94c2b'),
  colorItem('b_tee_white', '화이트 상의', 'top', 40, '#ecebe6'),
  colorItem('b_tee_cream', '크림 상의', 'top', 40, '#efe2b8'),
  colorItem('b_tee_stripe', '스트라이프 상의', 'top', 70, '#1d5294', stripes),
  colorItem('b_polo_green', '그린 상의', 'top', 60, '#2f7a55'),
  colorItem('b_jersey_10', '오프코트 저지 10', 'top', 110, '#1d5294', number10),
  colorItem('b_shorts_navy', '네이비 바지', 'bottom', 40, '#22325a'),
  colorItem('b_shorts_white', '화이트 바지', 'bottom', 40, '#e4e2da'),
  colorItem('b_pants_black', '블랙 바지', 'bottom', 50, '#2a2a30'),
  colorItem('b_pants_beige', '베이지 바지', 'bottom', 50, '#d4a388'),
  colorItem('b_shoes_clay', '클레이 슈즈', 'shoes', 60, '#b8835a'),
  colorItem('b_shoes_black', '블랙 슈즈', 'shoes', 60, '#2a2a30'),
  colorItem('b_shoes_white', '화이트 슈즈', 'shoes', 60, '#e8e6e0'),
  colorItem('b_shoes_red', '레드 슈즈', 'shoes', 70, '#d8442a'),
  ...TENNIS_ITEMS,
  // 예전 라켓 (손 칸): 판매 중지, 산 사람은 계속 사용. 새 라켓은 '라켓' 칸 (js/avatar-rackets.js)
  { ...paintItem('b_racket_blue', '블루 라켓', 'hand', 100, racket('#1d5294', '#2a2320')), active: false },
  { ...paintItem('b_racket_red', '레드 라켓', 'hand', 100, racket('#e94c2b', '#2a2320')), active: false },
  ...RACKETS,
  paintItem('b_ball_hand', '테니스공', 'hand', 30, ballInHand),
  // 선수 캐릭터 (v1.26.0~, js/avatar-pros.js)
  ...PROS,
  bg('b_bg_clay', '클레이 코트', 'base', 150, court('#bcd8ee', '#2f5a3a', '#c8794a', WHITE)),
  bg('b_bg_hard', '하드 코트', 'base', 150, court('#bcd8ee', '#2f5a3a', '#1d5294', WHITE)),
  bg('b_bg_grass', '잔디 코트', 'base', 150, court('#cfe6f2', '#2b4a33', '#4f9a4a', WHITE)),
  bg('b_bg_brand', '오프코트 블루', 'base', 120, brand),
  bg('b_bg_night', '야간 코트', 'base', 180, night),
  bg('b_bg_room', '크림 라운지', 'base', 120, lounge),
  bg('b_deco_ball', '테니스공', 'deco', 30, ball, 10, 68),
  bg('b_deco_trophy', '트로피', 'deco', 120, trophy, 60, 46),
  bg('b_deco_plant', '화분', 'deco', 50, plant, 4, 44),
  bg('b_deco_basket', '공 바구니', 'deco', 70, basket, 58, 62),
  bg('b_deco_pennant', '오프코트 깃발', 'deco', 60, pennant, 4, 8),
  ...NEW_ITEMS, // v1.49.0~
];
