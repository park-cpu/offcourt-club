// ─────────────────────────────────────────────────────────────
// 코트메이트 첫 화면 (v1.41.0~) — 클럽 주소(?c=) · 초대 링크 없이 그냥 사이트로 온 사람
//   (어떤 클럽도 고른 적 없고, 회원 로그인도 없을 때 — account.js landingWanted)
//   1) 소개 + 카카오 · 구글로 시작  2) 할 수 있는 것 3가지  3) 클럽 찾기 · 새 클럽 만들기  4) 요금제 (베타 무료)
//   초대 링크 · 클럽 주소로 온 사람은 지금처럼 그 클럽 홈
// ─────────────────────────────────────────────────────────────
import { h } from '../ui.js';
import { authUser } from '../auth.js';
import { accountLoginBlock } from './join.js';
import { SERVICE_NAME, SERVICE_NAME_EN, PLANS } from '../service.js';
import { PLAN_TABLE, BETA_ALL_FREE } from '../features.js';
import { HOME_CLUB_ID } from '../club.js';

const FEATURES = [
  ['🎾', '대진 자동 짜기', '도착한 사람으로 코트마다 실력 · 성별 맞춰 한 번에. 점수만 넣으면 끝'],
  ['📈', '레이팅 · 시즌 순위', '경기 결과로 실력 점수가 자동으로. 공식전 · 코인전, 복식 · 단식 순위'],
  ['🔔', '코트 예약 오픈 알림', '협회 코트 예약이 열리기 10분 전 · 정각에 휴대폰으로 알려 줘요'],
];

export function landingView() {
  const u = authUser();
  return h(
    'div',
    { class: 'page landing-page' },
    h(
      'section',
      { class: 'landing-hero' },
      h('p', { class: 'landing-en' }, SERVICE_NAME_EN),
      h('h1', {}, SERVICE_NAME),
      h('p', { class: 'landing-tag' }, '테니스 클럽 운영, 계정 하나로'),
      h('p', { class: 'landing-sub' }, '일정 · 출석 · 대진 · 점수 · 순위까지. 클럽 운영진도 회원도 휴대폰 하나로 끝나요.'),
      u
        ? h('div', { class: 'stack' }, h('p', { class: 'landing-hi' }, `${u.name || '회원'}님, 반가워요`), h('a', { class: 'btn primary block', href: '#/hub' }, '내 클럽으로'))
        : h('div', { class: 'landing-login' }, accountLoginBlock(() => window.dispatchEvent(new Event('rerender')), { club: false }))
    ),
    h(
      'section',
      { class: 'landing-feats' },
      FEATURES.map(([ic, t, d]) => h('div', { class: 'block landing-feat' }, h('span', { class: 'landing-ic' }, ic), h('div', {}, h('strong', {}, t), h('p', { class: 'muted small' }, d))))
    ),
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '클럽 시작하기'),
      h('a', { class: 'btn ghost block', href: '#/hub/find' }, '🔍 우리 클럽 찾기 · 가입 신청'),
      h('a', { class: 'btn ghost block', href: '#/hub/new' }, '＋ 새 클럽 만들기'),
      h('p', { class: 'muted small' }, '클럽에서 받은 초대 링크가 있으면 그 링크로 들어오면 바로 그 클럽이 열려요.')
    ),
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '요금제'),
      BETA_ALL_FREE && h('p', { class: 'landing-beta' }, '지금은 베타 기간이라 모든 기능이 무료예요'),
      h(
        'div',
        { class: 'plan-grid' },
        PLAN_TABLE.map(([k, items]) =>
          h('div', { class: 'plan-col' }, h('strong', {}, PLANS[k].label), h('span', { class: 'plan-price' }, PLANS[k].price ? `월 ${PLANS[k].price.toLocaleString()}원` : '0원'), h('ul', {}, items.map((x) => h('li', {}, x))))
        )
      ),
      h('p', { class: 'muted small' }, '금액은 베타 뒤 확정돼요.')
    ),
    h('p', { class: 'muted small center' }, h('a', { href: `?c=${HOME_CLUB_ID}#/` }, 'Offcourt 회원이세요? Offcourt 홈 ›'))
  );
}
