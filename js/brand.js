// ─────────────────────────────────────────────────────────────
// 클럽 색 · 창 제목 (v1.32.0~)
//   settings.clubColor(대표색)가 있으면 --blue · --blue-deep · --blue-soft를 그 색으로 바꿈 → 버튼 · 홈 바탕 · 강조가 모두 따라감
//   없으면 Offcourt 블루 그대로
// ─────────────────────────────────────────────────────────────
import { settings, clubName } from './store.js';
import { isHomeClub } from './club.js';

export const BRAND_COLORS = [
  ['#1d5294', '블루'],
  ['#1f7a4d', '그린'],
  ['#b8462e', '레드'],
  ['#6a3fa0', '퍼플'],
  ['#c27c1e', '오렌지'],
  ['#2b2b2b', '블랙'],
];

const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : null);
const mix = (c, to, t) => {
  const a = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(to.slice(i, i + 2), 16));
  return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * t).toString(16).padStart(2, '0')).join('');
};

let last = '';
export function applyBrand() {
  const c = hex(settings().clubColor);
  const title = isHomeClub ? 'Offcourt Club' : clubName();
  const key = c + '|' + title;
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
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c || '#1d5294');
}
