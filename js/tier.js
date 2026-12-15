// 레이팅 티어 (v1.55.0~, 사용자 지정: 점수로 고정 구간)
//   처음 RULES.provisionalGames경기는 '배치 중'. 게스트는 티어 없음
import { h } from './ui.js';
import { derived, isGuestId } from './store.js';
import { RULES } from './rules.js';

// min = 이 점수부터 (NTRP 3.0 시작 = 1000 → 실버)
export const TIERS = [
  { id: 'iron', name: '아이언', min: -Infinity, color: '#6f747a', light: '#c9cdd2' },
  { id: 'bronze', name: '브론즈', min: 850, color: '#a8683a', light: '#e2b48c' },
  { id: 'silver', name: '실버', min: 950, color: '#8995a3', light: '#e3e8ee' },
  { id: 'gold', name: '골드', min: 1050, color: '#d19a12', light: '#ffe08a' },
  { id: 'platinum', name: '플래티넘', min: 1150, color: '#1fa39a', light: '#9ff0e4' },
  { id: 'diamond', name: '다이아', min: 1250, color: '#3b7dea', light: '#b9d4ff' },
  { id: 'master', name: '마스터', min: 1350, color: '#8a3ff0', light: '#dcc2ff' },
];
const PLACING = { id: 'placing', name: '배치 중', color: '#9aa0a6', light: '#eceef0' };

export const tierFor = (rating) => [...TIERS].reverse().find((t) => rating >= t.min) || TIERS[0];

// 회원 티어: null = 게스트 · 기록 없음
export function tierOf(id) {
  if (!id || isGuestId(id)) return null;
  const { ratings, allStats } = derived();
  const games = allStats.get(id)?.games || 0;
  if (games < RULES.provisionalGames) return { ...PLACING, left: RULES.provisionalGames - games };
  const r = ratings.get(id);
  return r == null ? null : tierFor(r);
}

// 다음 티어까지 남은 점수 (마스터 · 배치 중이면 null)
export function nextTier(id) {
  const t = tierOf(id);
  if (!t || t.id === 'placing') return null;
  const i = TIERS.findIndex((x) => x.id === t.id);
  const nx = TIERS[i + 1];
  if (!nx) return null;
  return { tier: nx, left: Math.ceil(nx.min - derived().ratings.get(id)) };
}

// 보석 모양 아이콘
export function tierIcon(t, size = 14) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('class', 'tier-ic');
  const crown = t.id === 'master' ? '<path d="M5 4.2 7.4 6 10 2.6 12.6 6 15 4.2 14.2 7.6H5.8Z" fill="#ffcf3f" stroke="#b8860b" stroke-width=".6"/>' : '';
  svg.innerHTML =
    `<path d="M10 3.5 16.5 8 14 17H6L3.5 8Z" fill="${t.color}"/>` +
    `<path d="M10 3.5 13 8.6 10 17 7 8.6Z" fill="${t.light}" opacity=".75"/>` +
    `<path d="M3.5 8H16.5" stroke="#fff" stroke-opacity=".5" stroke-width=".8"/>` +
    crown;
  return svg;
}

// 작은 뱃지: 아이콘 + 이름. opts.short = 아이콘만
export function tierBadge(id, opts = {}) {
  const t = tierOf(id);
  if (!t) return '';
  return h(
    'span',
    { class: `tier-badge tier-${t.id}` + (opts.big ? ' big' : ''), style: `--tier:${t.color};--tier-l:${t.light}`, title: t.name },
    tierIcon(t, opts.big ? 20 : 13),
    !opts.short && h('span', {}, t.name)
  );
}
