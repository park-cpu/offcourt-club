// 업데이트 공지 팝업 (v1.54.0~, 사용자 지정)
//   기능 업데이트 때만 NOTICES 맨 앞에 한 줄 추가 (디자인 · 글자만 바뀐 건 넣지 않음)
//   로그인한 회원이 앱을 열면 아직 안 본 공지를 한 번만 보여 줌 (기기에 본 id 기억)
import { h, sheet } from '../ui.js';
import { me } from '../store.js';

// 새것이 맨 앞. id는 바꾸지 말 것 (본 기록이 id로 저장됨)
export const NOTICES = [
  {
    id: '1.58.0',
    date: '2026-12-16',
    title: '새 기능이 생겼어요',
    items: [
      ['👑', '루비 왕별', '대회 입상 5번마다 캐릭터 머리 위 작은 별 5개가 왕관 쓴 루비 왕별 1개로 바뀌어요.'],
    ],
  },
  {
    id: '1.57.0',
    date: '2026-12-15',
    title: '새 기능이 생겼어요',
    items: [['🏆', '트로피 보관함', '지금까지 받은 트로피를 진열장에 모아 볼 수 있어요. 내 정보 → 트로피 보관함']],
  },
  {
    id: '1.56.0',
    date: '2026-12-15',
    title: '새 기능이 생겼어요',
    items: [['🏅', '외부 대회 입상도 트로피로', '클럽 밖 대회에서 입상하면 관리자가 기록해 줘요. 트로피 보관함에 들어가고 캐릭터 머리 위에 별이 생겨요.']],
  },
  {
    id: '1.55.0',
    date: '2026-12-15',
    title: '새 기능이 생겼어요',
    items: [
      ['💎', '레이팅 티어', '레이팅에 따라 아이언부터 마스터까지 뱃지가 붙어요. 내 정보에서 다음 티어까지 남은 점수를 볼 수 있어요.'],
      ['🏆', '대회 입상 트로피 · 별', '대회에서 입상하면 내 캐릭터 머리 위에 별이 생기고, 트로피는 보관함에 모여요.'],
    ],
  },
  {
    id: '1.54.0',
    date: '2026-12-11',
    title: '새 기능이 생겼어요',
    items: [
      ['📋', '예상 대진', '일정 날 전에 모두 온다고 보고 대진표를 미리 짜 볼 수 있어요. 일정 화면의 \'예상 대진 ›\''],
      ['✅', '출석은 자동', '참가 신청하면 모두 출석이에요. 안 온 사람만 출석 탭에서 눌러 빼 주세요'],
      ['⚖️', '대진 방식 \'자동\'', '여자가 짝수면 남 2:2 · 여 2:2 · 혼복, 홀수면 성별 상관없이 복식으로 레이팅 맞춰 짜요'],
      ['💬', '일정 채팅 · 늦참', '일정마다 채팅방이 있어요. 늦으면 \'⏰ 늦어요\'를 눌러 알려 주세요'],
      ['🏆', '월 대회', '일정 종류 \'대회\'로 조별 리그 → 토너먼트를 진행하고 우승 기록을 남겨요'],
    ],
  },
];

const KEY = 'oc-notice-seen';
const seen = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
};
let shown = false;

// render마다 불러도 됨: 이 기기에서 한 번만
export function maybeNotice(key) {
  if (shown || !me() || ['landing', 'rally'].includes(key)) return;
  const done = new Set(seen());
  const todo = NOTICES.filter((n) => !done.has(n.id));
  if (!todo.length || document.querySelector('#sheets .sheet-wrap')) return;
  shown = true;
  const n = todo[0];
  try {
    localStorage.setItem(KEY, JSON.stringify(NOTICES.map((x) => x.id))); // 열면 본 것으로 (지난 공지도 같이)
  } catch {}
  setTimeout(() =>
    sheet(n.title, (close) =>
      h(
        'div',
        { class: 'stack notice' },
        h('ul', { class: 'notice-list' }, n.items.map(([ic, t, d]) => h('li', {}, h('span', { class: 'notice-ic' }, ic), h('div', {}, h('strong', {}, t), h('p', { class: 'muted small' }, d))))),
        h('button', { class: 'btn primary block', onclick: close }, '확인')
      )
    ), 400);
}
