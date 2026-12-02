// ─────────────────────────────────────────────────────────────
// 코트메이트 요금제 화면 #/pricing (v1.47.6~) — 첫 화면 햄버거 메뉴 '요금제'에서 들어옴
//   레이아웃은 노션 요금제 화면 흐름(사용자 지정): 큰 제목 → 요금제 카드(이름 · 가격 · 설명 · 버튼 · 포함 기능)
//   → 요금제 비교 표(분류별 ✓) → 자주 묻는 질문 → 시작하기
//   가격 · 이름은 service.js PLANS, 무엇이 프로인지는 features.js FEATURE_PLAN과 같게 맞출 것
// ─────────────────────────────────────────────────────────────
import { h } from '../ui.js';
import { authUser } from '../auth.js';
import { SERVICE_NAME, PLANS } from '../service.js';
import { BETA_ALL_FREE } from '../features.js';
import { svg, ICON, lpNav, startSheet } from './lp-shell.js';

const won = (n) => (n ? `${n.toLocaleString()}원` : '0원');

const CARDS = [
  {
    k: 'free',
    desc: '처음 시작하는 작은 클럽',
    cta: '무료로 시작하기',
    head: '포함 기능:',
    items: ['회원 30명까지', '일정 · 참가 신청 · 출석', '대진 자동 짜기 · 점수 기록', '푸시 알림', '클럽 로고 · 대표색', '랠리 게임'],
  },
  {
    k: 'pro',
    desc: '기록 · 순위 · 정산까지 제대로 운영하는 클럽',
    cta: '프로 시작하기',
    head: '무료 기능 전체, 그리고:',
    items: ['회원 수 제한 없음', '레이팅 · 시즌 순위 · 단식 순위', '정산 (코트비 나눠 내기)', '코인전 · 코인 대출', '아바타 · 볼 · 주간 미션', '명예의 전당', '연습 훈련 커리큘럼', '코트 예약 오픈 알림'],
    best: true,
  },
];

// 비교 표: [분류, [[항목, 무료, 프로], …]] — true = ✓, false = —, 글자 = 그대로
const COMPARE = [
  ['클럽', [['회원 수', '30명', '제한 없음'], ['클럽 로고 · 대표색', true, true], ['여러 클럽 가입 · 클럽 바꾸기', true, true]]],
  ['일정 · 대진', [['일정 · 참가 신청 · 대기', true, true], ['도착 체크 · 출석', true, true], ['대진 자동 짜기 · 대진표', true, true], ['점수 기록', true, true], ['연습 훈련 커리큘럼', false, true]]],
  ['기록 · 순위', [['레이팅', false, true], ['시즌 순위 · 단식 순위', false, true], ['명예의 전당', false, true]]],
  ['운영', [['정산 (계좌 · 카카오페이 · 입금 확인)', false, true], ['코인전 · 코인 대출', false, true], ['푸시 알림 (새 일정 · 가입)', true, true], ['코트 예약 오픈 알림', false, true]]],
  ['재미', [['아바타 · 볼 · 주간 미션', false, true], ['랠리 게임', true, true]]],
];

const FAQ = [
  ['베타 기간에는 정말 무료인가요?', '네. 베타 기간에는 프로 기능까지 모든 기능을 무료로 쓸 수 있어요. 유료 전환 시기와 금액은 베타 뒤 정해져요.'],
  ['요금은 누가 내나요?', '요금제는 클럽 단위예요. 회원 한 명 한 명이 아니라 클럽 하나에 한 번만 내요.'],
  ['무료로 바꾸면 기록이 지워지나요?', '아니요. 경기 기록은 그대로 남아 있어요. 프로 기능 화면만 잠기고, 다시 프로로 바꾸면 그대로 보여요.'],
  ['금액은 확정인가요?', '아직이에요. 베타 동안 클럽 운영진 의견을 들어 보고 정해요.'],
];

const mark = (v) => (v === true ? svg(ICON.check, 'pr-yes') : v === false ? h('span', { class: 'pr-no' }, '—') : h('span', { class: 'pr-txt' }, v));

export function pricingView() {
  const u = authUser();
  const go = () => (u ? (location.hash = '#/hub/new') : startSheet());
  return h(
    'div',
    { class: 'page landing-page lp pricing-page' },
    lpNav(),
    h(
      'section',
      { class: 'pr-hero' },
      h('h1', {}, '클럽 규모에 맞는 요금제'),
      h('p', {}, '작은 클럽은 무료로. 기록 · 순위 · 정산이 필요해지면 프로로.'),
      BETA_ALL_FREE && h('span', { class: 'lp-pill' }, '베타 기간 · 모든 기능 무료')
    ),
    // 요금제 카드
    h(
      'div',
      { class: 'pr-cards' },
      CARDS.map((c) =>
        h(
          'article',
          { class: 'pr-card' + (c.best ? ' best' : '') },
          h('div', { class: 'pr-card-top' }, h('h2', {}, PLANS[c.k].label), c.best && h('span', { class: 'pr-badge' }, '추천')),
          h('div', { class: 'pr-price' }, h('b', {}, won(PLANS[c.k].price)), h('small', {}, '클럽당 · 월')),
          h('p', { class: 'pr-desc' }, c.desc),
          h('button', { class: 'btn block ' + (c.best ? 'primary' : 'pr-ghost'), onclick: go }, c.cta),
          h('p', { class: 'pr-head' }, c.head),
          h('ul', { class: 'pr-list' }, c.items.map((x) => h('li', {}, svg(ICON.check), h('span', {}, x))))
        )
      )
    ),
    h('p', { class: 'pr-note' }, '금액은 베타 뒤 확정돼요'),
    // 비교 표
    h(
      'section',
      { class: 'pr-compare' },
      h('h2', { class: 'pr-h2' }, '요금제 비교'),
      h(
        'div',
        { class: 'pr-table' },
        h('div', { class: 'pr-row pr-thead' }, h('span', {}), h('b', {}, PLANS.free.label), h('b', {}, PLANS.pro.label)),
        COMPARE.map(([group, rows]) => [
          h('div', { class: 'pr-group' }, group),
          rows.map(([t, a, b]) => h('div', { class: 'pr-row' }, h('span', { class: 'pr-label' }, t), h('span', { class: 'pr-cell' }, mark(a)), h('span', { class: 'pr-cell' }, mark(b)))),
        ])
      )
    ),
    // 자주 묻는 질문
    h(
      'section',
      { class: 'pr-faq' },
      h('h2', { class: 'pr-h2' }, '자주 묻는 질문'),
      FAQ.map(([q, a]) => h('details', {}, h('summary', {}, q), h('p', {}, a)))
    ),
    h(
      'section',
      { class: 'lp-start' },
      h('h2', {}, '지금 무료로 시작하세요'),
      h('p', {}, '베타 기간에는 모든 기능이 무료예요.'),
      u ? h('a', { class: 'btn primary block', href: '#/hub' }, '내 클럽으로') : h('button', { class: 'btn primary block', onclick: startSheet }, '시작하기')
    ),
    h('footer', { class: 'lp-foot' }, h('a', { href: '#/' }, `‹ ${SERVICE_NAME} 첫 화면`))
  );
}
