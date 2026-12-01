import { h, sheet, toast, confirmSheet, ntrpText, levelLabel } from '../ui.js';
import { me, isAdmin, session, derived, careerText, itemsMap, lookOf, clubName, state } from '../store.js';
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
import { pushRow } from './push.js';

// 테니스 시작 연월 → '2016년 4월' (v1.44.0~ 구력 대신)
const sinceText = (ym) => {
  const [y, m] = String(ym || '').split('-').map(Number);
  return y && m ? `${y}년 ${m}월` : '-';
};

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

  const { coins } = derived();
  return h(
    'div',
    { class: 'page' },
    pageHead('내 정보', isAdmin() ? 'Admin · Member' : 'Member'),
    // 아바타(+ 꾸미기 버튼) · 내 클럽 · 이름 · NTRP · 시작일 · 코인 · 볼 (v1.44.0~ 사용자 지정 — 이름 강조 · 프로필 사진 없음)
    h(
      'section',
      { class: 'block me-card' + (featureOn('avatar') ? '' : ' no-avatar') },
      featureOn('avatar') &&
        h('div', { class: 'me-avatar-col' }, h('a', { class: 'me-avatar', href: '#/avatar', 'aria-label': '아바타 꾸미기' }, stageCanvas(lookOf(u.id), itemsMap())), h('div', { class: 'me-avatar-btns' }, h('a', { class: 'btn small ghost', href: '#/avatar' }, '꾸미기'), h('a', { class: 'btn small ghost', href: '#/avatar/gallery' }, '구경하기'))),
      h(
        'dl',
        { class: 'kv me-kv' },
        ...[
          ['내 클럽', clubName()],
          ['이름', u.name],
          [levelLabel(), ntrpText(u.ntrp)],
          ['시작일', sinceText(u.since)],
          ['코인', coins.bal.get(u.id) ?? 0],
          featureOn('avatar') && ['볼', `🎾 ${derived().balls.bal.get(u.id) ?? 0}`],
        ]
          .filter(Boolean)
          .flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])
      )
    ),
    h(
      'nav',
      { class: 'menu' },
      linkRow('나의 경기정보', `#/p/${u.id}`), // v1.43.0~ 맨 위 (예전 '내 전적 · 코인 내역')
      // 계정 · 여러 클럽 (v1.34.0~)
      authUser() && myMember()?.status === 'approved'
        ? linkRow('내 클럽', '#/hub', `${clubName()} ›`)
        : h('button', { class: 'link-row', onclick: accountSheet }, h('span', {}, `${SERVICE_NAME} 계정 연결`), h('span', { class: 'muted' }, myMember()?.status === 'pending' ? '승인 대기 ›' : 'PIN 없이 로그인 ›')),
      linkRow(isOpenClub() ? '내 정보 · PIN 변경' : '내 정보 수정', '#/me/edit'),
      pushRow(),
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
    pageHead(isOpenClub() ? '내 정보 · PIN 변경' : '내 정보 수정', 'Profile'),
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
