// ─────────────────────────────────────────────────────────────
// 클럽 색 · 창 제목 (v1.32.0~)
//   settings.clubColor(대표색)가 있으면 --blue · --blue-deep · --blue-soft를 그 색으로 바꿈 → 버튼 · 홈 바탕 · 강조가 모두 따라감
//   없으면 Offcourt 블루 그대로. settings.clubAccent(강조색, v1.45.0~)는 --point
// ─────────────────────────────────────────────────────────────
import { settings, clubName } from './store.js';
import { isHomeClub } from './club.js';
import { featureOn } from './features.js';

export const BRAND_COLORS = [
  ['#1d5294', '블루'],
  ['#1f7a4d', '그린'],
  ['#b8462e', '레드'],
  ['#6a3fa0', '퍼플'],
  ['#c27c1e', '오렌지'],
  ['#2b2b2b', '블랙'],
];
// 강조색 (v1.45.0~, settings.clubAccent → --point): 인원 수 · 대기 번호 · 1등 같은 눈에 띄는 곳
export const ACCENT_COLORS = [
  ['#e94c2b', '레드'],
  ['#ee7b2c', '오렌지'],
  ['#d99a00', '머스터드'],
  ['#2e9d5b', '그린'],
  ['#1f8fd6', '스카이'],
  ['#c2367a', '핑크'],
];
// 대표색 팔레트 (v1.35.0~): 흰 글자가 잘 보이는 진한 색 위주 24가지
export const BRAND_PALETTE = [
  '#0f3b73', '#1d5294', '#2563eb', '#0e7490', '#0f766e', '#15803d',
  '#1f7a4d', '#4d7c0f', '#3f6212', '#a16207', '#c27c1e', '#c2410c',
  '#b8462e', '#b91c1c', '#9f1239', '#be185d', '#a21caf', '#6a3fa0',
  '#4338ca', '#334155', '#57534e', '#78350f', '#2b2b2b', '#111827',
];

const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : null);
const mix = (c, to, t) => {
  const a = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(to.slice(i, i + 2), 16));
  return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * t).toString(16).padStart(2, '0')).join('');
};

let last = '';
export function applyBrand() {
  const c = featureOn('brand') ? hex(settings().clubColor) : null; // 대표색은 프로 기능 (베타엔 모두)
  const a = featureOn('brand') ? hex(settings().clubAccent) : null;
  const title = isHomeClub ? 'Offcourt Club' : clubName();
  const key = c + '|' + a + '|' + title;
  if (key === last) return;
  last = key;
  document.title = title;
  const root = document.documentElement.style;
  if (c) {
    root.setProperty('--blue', c);
    root.setProperty('--win', c);
    root.setProperty('--blue-deep', mix(c, '#000000', 0.3));
    root.setProperty('--blue-soft', mix(c, '#ffffff', 0.88));
  } else ['--blue', '--win', '--blue-deep', '--blue-soft'].forEach((k) => root.removeProperty(k));
  if (a) root.setProperty('--point', a);
  else root.removeProperty('--point');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c || '#1d5294');
}
