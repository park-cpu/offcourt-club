import { h, sheet, toast, confirmSheet, ntrpText, levelLabel } from '../ui.js';
import { me, isAdmin, session, derived, careerText, itemsMap, lookOf, clubName } from '../store.js';
import { isHomeClub } from '../club.js';
import { stageCanvas } from '../pixel.js';
import { db } from '../db.js';
import { pageHead, loginSheet, linkRow, playerForm, faceImg } from './common.js';
import { APP_VERSION } from '../version.js';
import { installRow } from '../install.js';
import { featureOn } from '../features.js';
import { authUser, signOutAccount, providerName } from '../auth.js';
import { myMember, isOpenClub } from '../account.js';
import { accountSheet, joinBanner } from './join.js';
import { SERVICE_NAME } from '../service.js';
import { pushRow } from './push.js';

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
            h('button', { class: 'btn small ghost', onclick: async () => { await signOutAccount().catch(() => {}); window.dispatchEvent(new Event('rerender')); } }, '로그아웃')
          )
        : h(
            'section',
            { class: 'block center' },
            h('img', { src: 'assets/badge.png', alt: '', class: 'badge-img' }),
            h('p', {}, '로그인하면 참가 신청, 출석, 점수 기록을 할 수 있어요.'),
            h('button', { class: 'btn primary block', onclick: () => loginSheet() }, '로그인'),
            h('p', { class: 'muted small' }, '회원 등록은 관리자가 해요. PIN을 모르면 관리자에게 물어보세요.')
          ),
      joinBanner(),
      h('nav', { class: 'menu' }, linkRow(`내 클럽 · 클럽 찾기`, '#/hub', authUser() ? `${authUser().name || '계정'} ›` : '›')),
      linkRow('점수 · 코인 규칙', '#/rules'),
      h('nav', { class: 'menu' }, installRow()),
      foot
    );

  const { coins } = derived();
  return h(
    'div',
    { class: 'page' },
    pageHead('내 정보', isAdmin() ? 'Admin · Member' : 'Member'),
    // 첫 화면에 아바타 + 이름 · NTRP · 구력 · 코인 (v1.29.5~)
    h(
      'section',
      { class: 'block me-card' + (featureOn('avatar') ? '' : ' no-avatar') },
      featureOn('avatar') && h('a', { class: 'me-avatar', href: '#/avatar', 'aria-label': '내 아바타 꾸미기' }, stageCanvas(lookOf(u.id), itemsMap())),
      h(
        'div',
        { class: 'me-info' },
        h('button', { class: 'me-name-row', onclick: () => editMe(u), 'aria-label': '프로필 사진 바꾸기' }, faceImg(u, 44), h('strong', { class: 'me-name' }, u.name)),
        h('dl', { class: 'kv' }, h('dt', {}, levelLabel()), h('dd', {}, ntrpText(u.ntrp)), h('dt', {}, '구력'), h('dd', {}, careerText(u.since)), h('dt', {}, '코인'), h('dd', {}, coins.bal.get(u.id) ?? 0))
      )
    ),
    h(
      'nav',
      { class: 'menu' },
      featureOn('avatar') && linkRow('내 아바타 꾸미기', '#/avatar', `🎾 ${derived().balls.bal.get(u.id) ?? 0} ›`),
      featureOn('avatar') && linkRow('회원 아바타 구경', '#/avatars'),
      // 계정 · 여러 클럽 (v1.34.0~)
      authUser() && myMember()?.status === 'approved'
        ? linkRow('내 클럽 · 클럽 바꾸기', '#/hub', `${authUser().name || '계정'} ›`)
        : h('button', { class: 'link-row', onclick: accountSheet }, h('span', {}, `${SERVICE_NAME} 계정 연결`), h('span', { class: 'muted' }, myMember()?.status === 'pending' ? '승인 대기 ›' : 'PIN 없이 로그인 ›')),
      linkRow('내 전적 · 코인 내역', `#/p/${u.id}`),
      h('button', { class: 'link-row', onclick: () => editMe(u) }, h('span', {}, isOpenClub() ? '내 정보 · PIN 변경' : '내 정보 수정'), h('span', { class: 'muted' }, '›')),
      linkRow('점수 · 코인 규칙', '#/rules'),
      pushRow(),
      installRow(),
      isAdmin() && linkRow('관리자 메뉴', '#/admin'),
      h(
        'button',
        {
          class: 'link-row',
          onclick: async () => {
            if (await confirmSheet('로그아웃', '이 기기에서 로그아웃할까요?', '로그아웃')) {
              // 계정 먼저 로그아웃 → 그다음 클럽 로그인 해제 (반대로 하면 그 사이 화면이 다시 그려질 때
              //   계정 연결로 클럽 로그인이 되살아남, v1.40.0 고침)
              await signOutAccount().catch(() => {});
              session.clear();
              window.dispatchEvent(new Event('rerender'));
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

function editMe(u) {
  sheet('내 정보 수정', (close) =>
    playerForm(u, {
      onSaved: () => {
        close();
        toast('저장했어요');
      },
    }).node
  );
}
