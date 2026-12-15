import { h, sheet, toast, confirmSheet } from '../ui.js';
import { me, isAdmin, session, derived, ratingOf, careerText, itemsMap, lookOf, clubName, state, currentSeason, addDays, playersMap } from '../store.js';
import { isRated } from '../rules.js';
import { rankList } from './rank.js';
import { isHomeClub } from '../club.js';
import { stageCanvas } from '../pixel.js';
import { db } from '../db.js';
import { pageHead, loginSheet, linkRow, playerForm, faceImg, clubMark, backLink } from './common.js';
import { APP_VERSION } from '../version.js';
import { installRow } from '../install.js';
import { featureOn } from '../features.js';
import { authUser, providerName } from '../auth.js';
import { myMember, isOpenClub, logoutAll } from '../account.js';
import { accountSheet, joinBanner } from './join.js';
import { SERVICE_NAME } from '../service.js';
import { pushRow, pushButton } from './push.js';
import { tierBadge, nextTier } from '../tier.js';
import { honorOf } from '../honors.js';
import { trophyCount } from './trophies.js';

// 테니스 시작 연월 → '2016년 4월' (v1.44.0~ 구력 대신)
const sinceText = (ym) => {
  const [y, m] = String(ym || '').split('-').map(Number);
  return y && m ? `${y}년 ${m}월` : '-';
};

// ── 주식처럼 ▲▼ (v1.47.11~, 사용자 지정) ─────────────────────
//   기준 = 내가 마지막으로 활동한 날 하루 동안의 변동 (주식의 '전일 대비'). 변동이 없으면 표시 없음
//   상승 초록 ▲ · 하락 빨강 ▼, 순위는 숫자가 작아지면 상승
function trend(diff, digits = 0) {
  const v = Number((diff || 0).toFixed(digits));
  if (!v) return null;
  return h('span', { class: 'trend ' + (v > 0 ? 'up' : 'down'), 'aria-label': (v > 0 ? '상승 ' : '하락 ') + Math.abs(v).toFixed(digits) }, v > 0 ? '▲' : '▼', Math.abs(v).toFixed(digits));
}
// 코인: 코인전 승패로 오간 코인만 (v1.47.15~ 사용자 지정 — 출석 · 가입 · 관리자 지급 · 대출처럼 자동으로 받은 건 빼고), 마지막 코인전 날의 합
function coinTrend(coins, id) {
  const log = (coins.ledger.get(id) || []).filter((e) => e.date && String(e.reason).startsWith('코인전'));
  if (!log.length) return 0;
  const last = log.reduce((d, e) => (e.date > d ? e.date : d), '');
  return log.filter((e) => e.date === last).reduce((s, e) => s + (e.amount || 0), 0);
}
// 레이팅: 마지막 경기한 날의 레이팅 변동 합 (v1.50.0~ 화면에 NTRP 대신 레이팅)
function ratingTrend(deltas, id) {
  const players = playersMap();
  const mine = state.matches.filter((m) => isRated(m, players) && deltas.get(m.id)?.has(id));
  if (!mine.length) return 0;
  const last = mine.reduce((d, m) => (m.date > d ? m.date : d), '');
  const sum = mine.filter((m) => m.date === last).reduce((s, m) => s + (deltas.get(m.id).get(id) || 0), 0);
  return Math.round(sum);
}
// 순위: 이번 시즌 공식전 복식(홈 · 순위 탭과 같은 기준). 다른 회원 경기로도 바뀌므로 클럽의 마지막 공식전 복식 날 전과 비교
function rankInfo(id) {
  const season = currentSeason();
  if (!season) return null;
  const now = rankList(season).ranked.find((r) => r.id === id);
  const players = playersMap();
  const days = state.matches.filter((m) => m.type === 'official' && m.teamA.length === 2 && m.date >= season.start && m.date <= season.end && isRated(m, players)).map((m) => m.date);
  let diff = 0;
  if (now && days.length) {
    const last = days.reduce((d, x) => (x > d ? x : d), '');
    const before = rankList({ ...season, end: addDays(last, -1) }).ranked.find((r) => r.id === id);
    if (before) diff = before.place - now.place;
  }
  return { text: now ? `${now.place}위` : '순위 대기', diff };
}
const withTrend = (v, t) => (t ? [v, t] : v);

export function meView() {
  const u = me();
  const foot = h(
    'p',
    { class: 'muted small center' },
    isHomeClub ? `Offcourt Club ${APP_VERSION}` : `${clubName()} · 앱 ${APP_VERSION}`,
    db.mode === 'local' && h('span', { class: 'warn-inline' }, ' · 체험 모드 (이 기기에만 저장)')
  );
  const acc = authUser();
  if (!u)
    return h(
      'div',
      { class: 'page' },
      pageHead('내 정보', 'Member'),
      // 계정으로는 로그인했는데 이 클럽 회원과 아직 연결 전 → '로그인' 버튼 대신 지금 계정 + 연결 안내 (v1.41.1~)
      acc
        ? h(
            'section',
            { class: 'block hub-me' },
            acc.photo ? h('img', { src: acc.photo, alt: '', class: 'hub-photo', referrerPolicy: 'no-referrer' }) : h('span', { class: 'hub-photo blank' }, (acc.name || '?').slice(0, 1)),
            h('span', { class: 'grow' }, h('strong', {}, acc.name || '내 계정'), h('small', { class: 'muted' }, `${providerName(acc)} 계정으로 로그인됨`)),
            h('button', { class: 'btn small ghost', onclick: logoutAll }, '로그아웃')
          )
        : h(
            'section',
            { class: 'block center' },
            // 지금 클럽 로고 (예전엔 어느 클럽이든 Offcourt 배지, v1.42.1 고침)
            isHomeClub ? h('img', { src: 'assets/badge.png', alt: '', class: 'badge-img' }) : h('div', { class: 'me-club-mark' }, clubMark()),
            h('p', {}, '로그인하면 참가 신청, 출석, 점수 기록을 할 수 있어요.'),
            h('button', { class: 'btn primary block', onclick: () => loginSheet() }, '로그인'),
            h('p', { class: 'muted small' }, '회원 등록은 관리자가 해요. PIN을 모르면 관리자에게 물어보세요.')
          ),
      joinBanner(),
      h('nav', { class: 'menu' }, linkRow('내 클럽', '#/hub', authUser() ? `${clubName()} ›` : '›')),
      h('nav', { class: 'menu' }, installRow()),
      foot
    );

  const { coins, deltas } = derived();
  const rank = rankInfo(u.id);
  return h(
    'div',
    { class: 'page' },
    pageHead('내 정보', isAdmin() ? 'Admin · Member' : 'Member', pushButton()),
    // 아바타(+ 꾸미기 버튼) · 내 클럽 · 이름 · NTRP · 시작일 · 코인 · 볼 (v1.44.0~ 사용자 지정 — 이름 강조 · 프로필 사진 없음)
    h(
      'section',
      { class: 'block me-card' + (featureOn('avatar') ? '' : ' no-avatar') },
      featureOn('avatar') &&
        h('div', { class: 'me-avatar-col' }, h('a', { class: 'me-avatar', href: '#/avatar/shop', 'aria-label': '아바타 꾸미기' }, stageCanvas(lookOf(u.id), itemsMap(), '', honorOf(u.id))), h('div', { class: 'me-avatar-btns' }, h('a', { class: 'btn small ghost', href: '#/avatar/shop' }, '꾸미기'), h('a', { class: 'btn small ghost', href: '#/avatar/gallery' }, '구경하기'))),
      h(
        'dl',
        { class: 'kv me-kv' },
        ...[
          ['내 클럽', clubName()],
          ['이름', u.name],
          ['레이팅', withTrend(Math.round(ratingOf(u.id)), trend(ratingTrend(deltas, u.id)))],
          tierBadge(u.id) && ['티어', h('span', { class: 'me-tier' }, tierBadge(u.id), nextTier(u.id) && h('small', { class: 'tier-next' }, `${nextTier(u.id).tier.name}까지 ${nextTier(u.id).left}점`))],
          ['시작일', sinceText(u.since)],
          ['코인', withTrend(coins.bal.get(u.id) ?? 0, trend(coinTrend(coins, u.id)))],
          rank && ['순위', h('a', { href: '#/rank', class: 'me-rank' }, rank.text, trend(rank.diff))],
        ]
          .filter(Boolean)
          .flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])
      )
    ),
    h(
      'nav',
      { class: 'menu' },
      linkRow('나의 경기정보', `#/p/${u.id}`),
      linkRow('트로피 보관함', `#/trophies/${u.id}`, trophyCount(u.id) ? `${trophyCount(u.id)}개 ›` : '›'), // v1.43.0~ 맨 위 (예전 '내 전적 · 코인 내역')
      // 계정 · 여러 클럽 (v1.34.0~)
      authUser() && myMember()?.status === 'approved'
        ? linkRow('내 클럽', '#/hub', `${clubName()} ›`)
        : h('button', { class: 'link-row', onclick: accountSheet }, h('span', {}, `${SERVICE_NAME} 계정 연결`), h('span', { class: 'muted' }, myMember()?.status === 'pending' ? '승인 대기 ›' : 'PIN 없이 로그인 ›')),
      linkRow('개인정보 설정', '#/me/edit'),
      installRow(),
      isAdmin() && linkRow('관리자 메뉴', '#/admin', (state.members || []).some((x) => x.status === 'pending') ? h('span', { class: 'new-badge' }, `새 가입 신청 ${(state.members || []).filter((x) => x.status === 'pending').length}`) : '›'),
      h(
        'button',
        {
          class: 'link-row',
          onclick: async () => {
            if (await confirmSheet('로그아웃', '이 기기에서 로그아웃할까요?', '로그아웃')) {
              // 계정 · 클럽 로그인 모두 풀고 코트메이트 첫 화면으로 (v1.42.1~, account.js)
              logoutAll();
            }
          },
        },
        h('span', {}, '로그아웃'),
        h('span', { class: 'muted' }, '›')
      )
    ),
    foot
  );
}

// 내 정보 수정 — 창(시트) 대신 화면 (v1.43.0~, #/me/edit)
export function meEditView() {
  const u = me();
  if (!u) return meView();
  return h(
    'div',
    { class: 'page' },
    backLink('#/me', '내 정보'),
    pageHead('개인정보 설정', 'Profile'),
    h(
      'section',
      { class: 'block' },
      playerForm(u, {
        onSaved: () => {
          toast('저장했어요');
          location.hash = '#/me';
        },
      }).node
    )
  );
}
