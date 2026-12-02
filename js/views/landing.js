// ─────────────────────────────────────────────────────────────
// 코트메이트 첫 화면 (v1.41.0~, v1.47.0 새로 꾸밈) — 클럽 주소(?c=) · 초대 링크 없이 그냥 사이트로 온 사람
//   (어떤 클럽도 고른 적 없고, 회원 로그인도 없을 때 — account.js landingWanted · 로그아웃 뒤)
//   서비스 소개 페이지 흐름을 참고(사용자 지정): 위 고정 줄(이름 · 무료로 시작하기 · 메뉴 ☰)
//   → 큰 제목 + 시작 버튼 → 기능마다 설명 + 화면 미리보기(HTML로 그린 예시) → 장점 4가지 → 마지막 시작하기 버튼 (v1.47.6~ 요금제는 따로 #/pricing, 로그인은 시작하기 창)
//   그림 · 글은 모두 자체 제작 (다른 서비스 로고 · 이미지 안 씀)
// ─────────────────────────────────────────────────────────────
import { h, onMount } from '../ui.js';
import { animMock, startAnims } from './landing-anim.js';
import { authUser } from '../auth.js';
import { SERVICE_NAME, SERVICE_NAME_EN } from '../service.js';
import { BETA_ALL_FREE } from '../features.js';
import { HOME_CLUB_ID } from '../club.js';
import { svg, ICON, lpNav, startSheet, takePendingScroll } from './lp-shell.js';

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

export function landingView() {
  const u = authUser();
  const page = h(
    'div',
    { class: 'page landing-page lp' },
    // 위 고정 줄 (로고 · 시작하기 · 메뉴 — lp-shell.js)
    lpNav(),
    // 큰 제목
    h(
      'section',
      { class: 'lp-hero' },
      BETA_ALL_FREE && h('span', { class: 'lp-pill' }, '베타 · 모든 기능 무료'),
      h('h1', {}, '테니스 클럽 운영,', h('br'), h('span', {}, '이제 앱 하나로.')),
      h('p', { class: 'lp-sub' }, '일정 · 출석 · 대진 · 점수 · 순위 · 정산까지. 운영진도 회원도 휴대폰 하나로 끝나요.'),
      h('div', { class: 'lp-cta' }, u ? h('a', { class: 'btn primary', href: '#/hub' }, '내 클럽으로') : h('button', { class: 'btn primary', onclick: startSheet }, '무료로 시작하기'), h('a', { class: 'btn ghost', href: '#/hub/find' }, '우리 클럽 찾기')),
      h('div', { class: 'lp-hero-shot reveal' }, animMock('draw')),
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
          { class: 'lp-feat' + (i % 2 ? ' alt' : ''), id: 'lp-f-' + m },
          h('div', { class: 'lp-feat-text reveal' }, h('span', { class: 'lp-tag' }, svg(ICON[ic]), tag), h('h3', {}, title), h('p', {}, text)),
          h('div', { class: 'lp-feat-stage reveal' }, animMock(m))
        )
      )
    ),
    // 장점
    h(
      'section',
      { class: 'lp-perks', id: 'lp-perks' },
      h('p', { class: 'lp-eyebrow' }, '왜 코트메이트일까요'),
      h('h2', { class: 'lp-h2' }, '운영은 가볍게, 경기는 즐겁게'),
      h('div', { class: 'lp-perk-grid' }, PERKS.map(([ic, t, d]) => h('div', { class: 'lp-perk reveal' }, svg(ICON[ic], 'lp-perk-ic'), h('strong', {}, t), h('p', {}, d))))
    ),
    // 마지막 시작 칸
    h(
      'section',
      { class: 'lp-start', id: 'lp-start' },
      h('h2', {}, '지금 무료로 시작하세요'),
      h('p', {}, '계정 하나로 클럽을 찾거나 새로 만들 수 있어요.'),
      // v1.47.6~ 로그인 칸 대신 시작하기 버튼만 (누르면 로그인 창)
      u ? h('a', { class: 'btn primary block', href: '#/hub' }, '내 클럽으로') : h('button', { class: 'btn primary block', onclick: startSheet }, '시작하기')
    ),
    h('footer', { class: 'lp-foot' }, h('span', {}, `© ${SERVICE_NAME}`), h('a', { href: `?c=${HOME_CLUB_ID}#/` }, 'Offcourt 회원이세요? Offcourt 홈 ›'))
  );
  // 기능 미리보기는 화면에 보일 때 움직임 (v1.47.2~)
  onMount(() => {
    startAnims(page);
    // 요금제 화면 메뉴에서 기능을 눌러 왔으면 그 칸으로
    const id = takePendingScroll();
    // (render가 화면 이동 때 맨 위로 올린 다음에 내려가야 해서 한 박자 뒤)
    if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 0);
  });
  return page;
}
