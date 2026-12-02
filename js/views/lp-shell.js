// ─────────────────────────────────────────────────────────────
// 코트메이트 소개 화면 공통 (v1.47.6~) — 첫 화면(landing.js) · 요금제(pricing.js)가 같이 씀
//   글자 로고 = assets/courtmate-wordmark(-white).png (v1.47.7~, 사용자 디자인 'cour+mate' — 파란 위 줄엔 흰색)
//   cmLogo(): 코트메이트 로고 (사용자 디자인 — 색 공 5개 C + 검은 m, index.html 로딩 화면과 같은 그림). v1.47.12~ 위 줄은 글자 로고 'cour+mate' 이미지
//   lpNav(): 위 고정 줄 + 햄버거 메뉴 (노션처럼: 할 수 있는 것 요약 → 요금제 · 클럽 찾기 …)
//   startSheet(): '시작하기' = 계정 로그인 창
// ─────────────────────────────────────────────────────────────
import { h, sheet } from '../ui.js';
import { authUser } from '../auth.js';
import { accountLoginBlock } from './join.js';
import { SERVICE_NAME } from '../service.js';
import { HOME_CLUB_ID } from '../club.js';

const NS = 'http://www.w3.org/2000/svg';
export const svg = (paths, cls = '', box = '0 0 24 24') => {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', box);
  s.setAttribute('aria-hidden', 'true');
  if (cls) s.setAttribute('class', cls);
  s.innerHTML = paths;
  return s;
};

export const CM_LOGO =
  '<circle cx="228" cy="689" r="118" fill="#36ed85"/><circle cx="118" cy="440" r="118" fill="#8750ff"/><circle cx="228" cy="190" r="118" fill="#00b6ff"/><circle cx="490" cy="118" r="118" fill="#ff3737"/><circle cx="738" cy="204" r="118" fill="#ff7237"/>' +
  '<path fill="#000" d="M372 360H1000V807H827V534H773V807H600V534H546V807H372Z"/>';
export const cmLogo = (cls = 'cm-logo') => svg(CM_LOGO, cls, '0 0 1000 807');

export const ICON = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  court: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M4 12h16M8 3v18M16 3v18M8 7.5h8M8 16.5h8"/>',
  chart: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
  won: '<circle cx="12" cy="12" r="8.5"/><path d="M8 9l1.6 6L12 10l2.4 5L16 9M7.5 12h9"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  time: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  scale: '<path d="M12 4v16M6 20h12M5 8h14M5 8l-2.5 6a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z"/>',
  spark: '<path d="M12 3l2 6.5L20.5 12 14 14l-2 6.5L10 14 3.5 12 10 9.5z"/>',
  users: '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 6.5a3 3 0 0 1 0 5.8M17.5 19a5 5 0 0 0-2.4-4.3"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  arrow: '<path d="M9 6l6 6-6 6"/>',
};

// 메뉴의 '할 수 있는 것' 요약 (노션 메뉴의 기록 · 찾기 · 자동화처럼 한 단어 + 한 줄) — 첫 화면 기능 칸으로 이동
export const MENU_FEATS = [
  ['cal', '모집', '참가 신청 · 정원 · 대기 순서', 'sched'],
  ['court', '대진', '버튼 한 번에 코트별 대진표', 'draw'],
  ['chart', '기록', '점수 · 레이팅 · 시즌 순위', 'rank'],
  ['won', '정산', '코트비 나누기 · 입금 확인', 'fee'],
  ['bell', '알림', '새 일정 · 코트 예약 오픈', 'push'],
];

// 요금제 화면에서 기능을 누르면 첫 화면으로 가서 그 칸으로 내려감
let pendingScroll = null;
export const takePendingScroll = () => {
  const id = pendingScroll;
  pendingScroll = null;
  return id;
};
const goFeature = (m) => {
  const el = document.getElementById('lp-f-' + m);
  if (el) return el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  pendingScroll = 'lp-f-' + m;
  location.hash = '#/';
};

/** 시작하기 = 계정 로그인 창 (로그인하면 '내 클럽'으로) */
export function startSheet() {
  if (authUser()) return void (location.hash = '#/hub');
  sheet(`${SERVICE_NAME} 시작하기`, (close) =>
    h(
      'div',
      { class: 'stack' },
      h('p', { class: 'muted small' }, '계정 하나로 우리 클럽을 찾거나 새 클럽을 만들 수 있어요.'),
      accountLoginBlock(() => {
        close();
        location.hash = '#/hub';
        window.dispatchEvent(new Event('rerender'));
      }, { club: false })
    )
  );
}

let menuOpen = false;

/** 위 고정 줄 (로고 · 시작하기 · 메뉴) */
export function lpNav() {
  const u = authUser();
  const close = () => menuOpen && toggle();
  const feat = ([ic, t, d, m]) =>
    h('button', { type: 'button', class: 'lp-mi', onclick: () => (close(), goFeature(m)) }, h('span', { class: 'lp-mi-ic' }, svg(ICON[ic])), h('span', { class: 'lp-mi-t' }, h('b', {}, t), h('small', {}, d)));
  const row = (t, href, extra) => h('a', { class: 'lp-mrow', href, onclick: close }, h('span', {}, t), extra || svg(ICON.arrow, 'lp-mrow-ic'));
  const panel = h(
    'div',
    { class: 'lp-menu' + (menuOpen ? ' open' : '') },
    h('p', { class: 'lp-menu-label' }, `${SERVICE_NAME}로 할 수 있는 것`),
    h('div', { class: 'lp-mi-list' }, MENU_FEATS.map(feat)),
    h(
      'nav',
      { class: 'lp-mrows' },
      row('요금제', '#/pricing'),
      row('클럽 찾기', '#/hub/find'),
      row('새 클럽 만들기', '#/hub/new'),
      row('Offcourt 회원', `?c=${HOME_CLUB_ID}#/`)
    ),
    h('div', { class: 'lp-menu-cta' }, u ? h('a', { class: 'btn primary block', href: '#/hub', onclick: close }, '내 클럽으로') : h('button', { class: 'btn primary block', onclick: () => (close(), startSheet()) }, '무료로 시작하기'))
  );
  const burger = h('button', { type: 'button', class: 'lp-burger', 'aria-label': '메뉴', 'aria-expanded': String(menuOpen), onclick: () => toggle() }, svg(menuOpen ? ICON.close : ICON.menu));
  function toggle() {
    menuOpen = !menuOpen;
    panel.classList.toggle('open', menuOpen);
    burger.replaceChildren(svg(menuOpen ? ICON.close : ICON.menu));
    burger.setAttribute('aria-expanded', String(menuOpen));
  }
  return h(
    'header',
    { class: 'lp-nav' },
    h('a', { class: 'lp-brand', href: '#/', onclick: close, 'aria-label': SERVICE_NAME }, h('img', { class: 'lp-wordmark', src: 'assets/courtmate-wordmark.png', alt: 'courtmate' })), // v1.47.12~ 글자 로고만 (사용자 지정)
    h('div', { class: 'lp-nav-right' }, u ? h('a', { class: 'btn primary small', href: '#/hub' }, '내 클럽') : h('button', { class: 'btn primary small', onclick: startSheet }, '무료로 시작하기'), burger),
    panel
  );
}
