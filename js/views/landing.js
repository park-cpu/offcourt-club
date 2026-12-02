// ─────────────────────────────────────────────────────────────
// 코트메이트 첫 화면 (v1.41.0~, v1.47.0 새로 꾸밈) — 클럽 주소(?c=) · 초대 링크 없이 그냥 사이트로 온 사람
//   (어떤 클럽도 고른 적 없고, 회원 로그인도 없을 때 — account.js landingWanted · 로그아웃 뒤)
//   서비스 소개 페이지 흐름을 참고(사용자 지정): 위 고정 줄(이름 · 무료로 시작하기 · 메뉴 ☰)
//   → 큰 제목 + 시작 버튼 → 기능마다 설명 + 화면 미리보기(HTML로 그린 예시) → 장점 4가지 → 요금제 → 마지막 시작 칸(로그인)
//   그림 · 글은 모두 자체 제작 (다른 서비스 로고 · 이미지 안 씀)
// ─────────────────────────────────────────────────────────────
import { h } from '../ui.js';
import { authUser } from '../auth.js';
import { accountLoginBlock } from './join.js';
import { SERVICE_NAME, SERVICE_NAME_EN, PLANS } from '../service.js';
import { PLAN_TABLE, BETA_ALL_FREE } from '../features.js';
import { HOME_CLUB_ID } from '../club.js';

const svg = (paths, cls = '') => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  if (cls) s.setAttribute('class', cls);
  s.innerHTML = paths;
  return s;
};
const ICON = {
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
};

const toStart = () => document.getElementById('lp-start')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
const toId = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

// ── 화면 미리보기 (예시 데이터로 그린 작은 카드) ──
const mock = (...kids) => h('div', { class: 'lp-mock' }, h('div', { class: 'lp-mock-bar' }, h('i'), h('i'), h('i')), ...kids);
const MOCKS = {
  sched: () =>
    mock(
      h('div', { class: 'lp-m-sched' }, h('b', { class: 'lp-m-date' }, '12.6'), h('span', {}, '토 07:00–09:00 · 2코트')),
      h('div', { class: 'lp-m-chips' }, ['민준', '서연', '지후', '하은', '도윤', '수아', '+2'].map((n) => h('span', {}, n))),
      h('div', { class: 'lp-m-btn' }, '참가하기 · 6/8명')
    ),
  draw: () =>
    mock(
      ...[
        ['1코트', '민준 · 서연', '지후 · 하은', '6 : 4'],
        ['2코트', '도윤 · 수아', '예준 · 지아', '진행 중'],
      ].map(([c, a, b, sc]) => h('div', { class: 'lp-m-match' }, h('small', {}, c), h('span', {}, a), h('em', {}, 'vs'), h('span', {}, b), h('b', {}, sc)))
    ),
  rank: () =>
    mock(
      ...[
        [1, '민준', '1,184', '▲12'],
        [2, '서연', '1,152', '▲8'],
        [3, '지후', '1,120', '▼3'],
      ].map(([n, name, r, d]) => h('div', { class: 'lp-m-rank' }, h('b', {}, n), h('span', {}, name), h('strong', {}, r), h('small', { class: d.startsWith('▲') ? 'up' : 'down' }, d)))
    ),
  fee: () =>
    mock(
      h('div', { class: 'lp-m-fee' }, h('b', {}, '10,000원'), h('small', {}, '총 40,000원 ÷ 4명')),
      ...[
        ['민준', 'ok', '입금확인 완료'],
        ['서연', 'sent', '확인해주세요'],
        ['지후', '', '입금 확인'],
      ].map(([n, k, t]) => h('div', { class: 'lp-m-row' }, h('span', {}, n), h('em', { class: k }, t)))
    ),
  push: () =>
    mock(
      ...[
        ['새 매치 일정', '12/6(토) 07:00~09:00 · 성사체육공원'],
        ['코트 예약 10분 전', '22:00에 다음 달 예약이 열려요'],
      ].map(([t, b]) => h('div', { class: 'lp-m-push' }, svg(ICON.bell, 'lp-m-pic'), h('div', {}, h('b', {}, t), h('small', {}, b))))
    ),
};

const FEATS = [
  ['cal', '일정 · 출석', '참가 신청부터 도착 체크까지 한 화면에서', '정원이 차면 대기 순서대로 자동 확정. 날씨 · 지도 · 코트 예약 링크까지 일정 하나에 다 들어 있어요.', 'sched'],
  ['court', '대진 자동 짜기', '버튼 한 번이면 코트마다 공평하게', '실력 · 성별 · 쉬는 순서를 맞춰 대진표를 만들어요. 점수만 넣으면 다음 경기가 빈 코트에 자동으로 들어가요.', 'draw'],
  ['chart', '레이팅 · 시즌 순위', '경기 결과가 곧 실력 점수', '복식 · 단식, 공식전 · 코인전을 따로 계산해요. 상반기 · 하반기 시즌 순위가 저절로 쌓여요.', 'rank'],
  ['won', '정산', '코트비 나누기, 이제 계좌 하나로', '총액만 넣으면 1인 금액이 자동으로. 계좌 복사 · 카카오페이 송금 · 입금 확인까지 앱에서 끝나요.', 'fee'],
  ['bell', '알림', '놓치지 않게 휴대폰으로', '새 일정 · 가입 신청 · 코트 예약 오픈 10분 전을 푸시로 알려 줘요.', 'push'],
];

const PERKS = [
  ['time', '운영진 시간 절약', '단톡방 공지 · 엑셀 대진표 · 정산 계산을 앱 하나로 줄여요.'],
  ['scale', '공정한 경기', '레이팅으로 실력을 맞춰 누구나 비슷한 경기를 즐겨요.'],
  ['spark', '오래 가는 클럽', '아바타 · 명예의 전당 · 주간 미션으로 회원이 계속 찾아와요.'],
  ['users', '계정 하나로 여러 클럽', '카카오 · 구글 계정 하나로 가입한 클럽을 오가며 써요.'],
];

let menuOpen = false;

export function landingView() {
  const u = authUser();
  const panel = h(
    'div',
    { class: 'lp-menu' + (menuOpen ? ' open' : '') },
    h(
      'nav',
      { class: 'lp-menu-links' },
      [
        ['기능', () => toId('lp-feats')],
        ['장점', () => toId('lp-perks')],
        ['요금제', () => toId('lp-plans')],
      ].map(([t, fn]) => h('button', { type: 'button', onclick: () => (closeMenu(), fn()) }, t)),
      h('a', { href: '#/hub/find', onclick: () => closeMenu() }, '클럽 찾기'),
      h('a', { href: '#/hub/new', onclick: () => closeMenu() }, '새 클럽 만들기'),
      h('a', { href: `?c=${HOME_CLUB_ID}#/` }, 'Offcourt 회원')
    ),
    h('div', { class: 'lp-menu-cta' }, u ? h('a', { class: 'btn primary block', href: '#/hub' }, '내 클럽으로') : h('button', { class: 'btn primary block', onclick: () => (closeMenu(), toStart()) }, '무료로 시작하기 · 로그인'))
  );
  const burger = h('button', { type: 'button', class: 'lp-burger', 'aria-label': '메뉴', 'aria-expanded': String(menuOpen), onclick: () => toggleMenu() }, svg(menuOpen ? ICON.close : ICON.menu));
  function toggleMenu() {
    menuOpen = !menuOpen;
    panel.classList.toggle('open', menuOpen);
    burger.replaceChildren(svg(menuOpen ? ICON.close : ICON.menu));
    burger.setAttribute('aria-expanded', String(menuOpen));
  }
  function closeMenu() {
    if (menuOpen) toggleMenu();
  }

  return h(
    'div',
    { class: 'page landing-page lp' },
    // 위 고정 줄
    h(
      'header',
      { class: 'lp-nav' },
      h('span', { class: 'lp-brand' }, SERVICE_NAME),
      h('div', { class: 'lp-nav-right' }, u ? h('a', { class: 'btn primary small', href: '#/hub' }, '내 클럽') : h('button', { class: 'btn primary small', onclick: toStart }, '무료로 시작하기'), burger),
      panel
    ),
    // 큰 제목
    h(
      'section',
      { class: 'lp-hero' },
      BETA_ALL_FREE && h('span', { class: 'lp-pill' }, '베타 · 모든 기능 무료'),
      h('h1', {}, '테니스 클럽 운영,', h('br'), h('span', {}, '이제 앱 하나로.')),
      h('p', { class: 'lp-sub' }, '일정 · 출석 · 대진 · 점수 · 순위 · 정산까지. 운영진도 회원도 휴대폰 하나로 끝나요.'),
      h('div', { class: 'lp-cta' }, u ? h('a', { class: 'btn primary', href: '#/hub' }, '내 클럽으로') : h('button', { class: 'btn primary', onclick: toStart }, '무료로 시작하기'), h('a', { class: 'btn ghost', href: '#/hub/find' }, '우리 클럽 찾기')),
      h('div', { class: 'lp-hero-shot' }, MOCKS.draw()),
      h('p', { class: 'lp-en' }, SERVICE_NAME_EN)
    ),
    // 기능
    h(
      'section',
      { class: 'lp-feats', id: 'lp-feats' },
      h('p', { class: 'lp-eyebrow' }, '기능'),
      h('h2', { class: 'lp-h2' }, '클럽에 필요한 건 다 있어요'),
      FEATS.map(([ic, tag, title, text, m], i) =>
        h(
          'article',
          { class: 'lp-feat' + (i % 2 ? ' alt' : '') },
          h('div', { class: 'lp-feat-text' }, h('span', { class: 'lp-tag' }, svg(ICON[ic]), tag), h('h3', {}, title), h('p', {}, text)),
          MOCKS[m]()
        )
      )
    ),
    // 장점
    h(
      'section',
      { class: 'lp-perks', id: 'lp-perks' },
      h('p', { class: 'lp-eyebrow' }, '왜 코트메이트일까요'),
      h('h2', { class: 'lp-h2' }, '운영은 가볍게, 경기는 즐겁게'),
      h('div', { class: 'lp-perk-grid' }, PERKS.map(([ic, t, d]) => h('div', { class: 'lp-perk' }, svg(ICON[ic], 'lp-perk-ic'), h('strong', {}, t), h('p', {}, d))))
    ),
    // 요금제
    h(
      'section',
      { class: 'lp-plans', id: 'lp-plans' },
      h('p', { class: 'lp-eyebrow' }, '요금제'),
      h('h2', { class: 'lp-h2' }, '작은 클럽은 무료로'),
      BETA_ALL_FREE && h('p', { class: 'landing-beta' }, '지금은 베타 기간이라 모든 기능이 무료예요'),
      h(
        'div',
        { class: 'plan-grid' },
        PLAN_TABLE.map(([k, items]) =>
          h('div', { class: 'plan-col' + (k === 'pro' ? ' on' : '') }, h('strong', {}, PLANS[k].label), h('span', { class: 'plan-price' }, PLANS[k].price ? `월 ${PLANS[k].price.toLocaleString()}원` : '0원'), h('ul', {}, items.map((x) => h('li', {}, x))))
        )
      ),
      h('p', { class: 'muted small' }, '금액은 베타 뒤 확정돼요.')
    ),
    // 마지막 시작 칸
    h(
      'section',
      { class: 'lp-start', id: 'lp-start' },
      h('h2', {}, '지금 무료로 시작하세요'),
      h('p', {}, '계정 하나로 클럽을 찾거나 새로 만들 수 있어요.'),
      u
        ? h('a', { class: 'btn primary block', href: '#/hub' }, '내 클럽으로')
        : h('div', { class: 'lp-login' }, accountLoginBlock(() => window.dispatchEvent(new Event('rerender')), { club: false })),
      h('div', { class: 'lp-start-links' }, h('a', { href: '#/hub/find' }, '클럽 찾기 ›'), h('a', { href: '#/hub/new' }, '새 클럽 만들기 ›'))
    ),
    h('footer', { class: 'lp-foot' }, h('span', {}, `© ${SERVICE_NAME}`), h('a', { href: `?c=${HOME_CLUB_ID}#/` }, 'Offcourt 회원이세요? Offcourt 홈 ›'))
  );
}
