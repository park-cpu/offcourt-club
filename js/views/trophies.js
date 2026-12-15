// 트로피 보관함 (v1.57.0~, 사용자 지정): #/trophies/회원 — 앱 대회 + 외부 대회 입상을 선반에 진열
//   캐릭터에는 가장 최근 트로피만 (honors.js honorOf)
import { h, empty } from '../ui.js';
import { state, me, fmtShort } from '../store.js';
import { honorItems } from '../honors.js';
import { pageHead, backLink, faceImg } from './common.js';

const PLACE_LABEL = { 1: '우승', 2: '준우승', 3: '3위' };

// 캐릭터 발 옆 트로피와 같은 그림 (pixel.js TROPHY · MEDAL 복사본 — 배포 직후 파일 섞임 대비로 export 안 씀)
const TROPHY = [
  '.ooooooooo.',
  'ohllggggdho',
  'h.lgggggd.h',
  'h.lgggggd.h',
  '.hlgggggdh.',
  '..ogggggo..',
  '...oggdo...',
  '....ogo....',
  '....ogo....',
  '...ogggo...',
  '..bbbbbbb..',
  '..bBBBBBb..',
  '..bbbbbbb..',
];
const MEDAL = {
  1: { o: '#a36d00', g: '#ffc928', l: '#fff1a8', d: '#e09b00', h: '#d99a00' },
  2: { o: '#6f7882', g: '#c9d1da', l: '#ffffff', d: '#9aa5b1', h: '#8d98a4' },
  3: { o: '#7a4418', g: '#d08a4c', l: '#f6c79a', d: '#a9632b', h: '#a35f2a' },
};
function trophyCanvas(place, scale = 5) {
  const cv = document.createElement('canvas');
  cv.width = TROPHY[0].length;
  cv.height = TROPHY.length;
  cv.className = 'pixel trophy-pic';
  cv.style.width = cv.width * scale + 'px';
  cv.style.height = cv.height * scale + 'px';
  const ctx = cv.getContext('2d');
  const pal = { ...MEDAL[place], b: '#6b4423', B: '#8a5a32' };
  TROPHY.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (!pal[c]) return;
      ctx.fillStyle = pal[c];
      ctx.fillRect(x, y, 1, 1);
    })
  );
  return cv;
}

export const trophyCount = (id) => honorItems(id).length;

// 회원 페이지 · 내 정보에서 들어가는 한 줄
export function trophyLink(id) {
  const list = honorItems(id);
  if (!list.length) return null;
  const n = (p) => list.filter((x) => x.place === p).length;
  return h(
    'a',
    { class: 'trophy-link', href: `#/trophies/${id}` },
    trophyCanvas(list[0].place, 3),
    h('span', { class: 'grow' }, h('strong', {}, `트로피 ${list.length}개`), h('small', {}, [[1, '우승'], [2, '준우승'], [3, '3위']].filter(([p]) => n(p)).map(([p, l]) => `${l} ${n(p)}`).join(' · '))),
    h('span', { class: 'muted' }, '보관함 ›')
  );
}

export function trophiesView(id) {
  const p = state.players.find((x) => x.id === (id || me()?.id));
  if (!p) return h('div', { class: 'page' }, backLink('#/me', '내 정보'), empty('회원을 찾을 수 없어요'));
  const list = honorItems(p.id);
  const n = (place) => list.filter((x) => x.place === place).length;
  const shelves = [];
  for (let i = 0; i < Math.max(list.length, 1); i += 3) shelves.push(list.slice(i, i + 3));
  const slot = (x) =>
    h(
      x.href ? 'a' : 'div',
      { class: 'trophy-slot' + (x === list[0] ? ' latest' : ''), href: x.href },
      x === list[0] && h('span', { class: 'trophy-new' }, '최근'),
      trophyCanvas(x.place),
      h('strong', {}, PLACE_LABEL[x.place]),
      h('small', {}, x.title),
      h('small', { class: 'muted' }, fmtShort(x.date))
    );
  return h(
    'div',
    { class: 'page' },
    backLink(p.id === me()?.id ? '#/me' : `#/p/${p.id}`, p.id === me()?.id ? '내 정보' : p.name),
    pageHead(p.id === me()?.id ? '내 트로피 보관함' : `${p.name}님의 트로피`, 'Trophies'),
    h(
      'section',
      { class: 'block trophy-sum' },
      faceImg(p, 40),
      ...[[1, '🏆', '우승'], [2, '🥈', '준우승'], [3, '🥉', '3위']].map(([pl, ic, l]) => h('div', {}, h('b', {}, `${ic} ${n(pl)}`), h('small', {}, l)))
    ),
    h(
      'section',
      { class: 'trophy-case' },
      list.length
        ? shelves.map((row) => h('div', { class: 'trophy-shelf' }, row.map(slot)))
        : h('div', { class: 'trophy-shelf empty' }, h('p', {}, '첫 트로피를 기다리고 있어요'))
    ),
    h('p', { class: 'muted small center' }, '캐릭터에는 가장 최근 트로피가, 머리 위에는 입상 횟수만큼 별(최대 5개)이 보여요.')
  );
}
