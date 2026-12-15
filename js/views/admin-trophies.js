// 외부 대회 입상 직접 주기 (v1.56.0~, 사용자 지정): 관리자가 회원 · 대회 이름 · 날짜 · 성적을 적어 줌
//   honors/{hn_…} { playerId, place 1|2|3, title, date, by, at } → 앱 대회(cupHonors)와 똑같이 트로피 · 별
import { h, toast, field, confirmSheet } from '../ui.js';
import { state, me, today, fmtShort } from '../store.js';
import { put, remove, uid } from '../db.js';
import { pageHead, backLink } from './common.js';

const PLACES = [[1, '🏆 우승'], [2, '🥈 준우승'], [3, '🥉 3위']];
export const PLACE_LABEL = { 1: '우승', 2: '준우승', 3: '3위' };

export function trophiesAdmin() {
  const list = state.players.filter((p) => p.active !== false && !p.deleted).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const picked = new Set();
  let place = 1;
  const title = h('input', { class: 'input', placeholder: '예: 고양시장배 오픈 대회', maxLength: 30 });
  const date = h('input', { class: 'input', type: 'date', value: today() });
  const chips = list.map((p) =>
    h('button', { class: 'chip big', onclick: (e) => { picked.has(p.id) ? picked.delete(p.id) : picked.add(p.id); e.currentTarget.classList.toggle('on', picked.has(p.id)); } }, p.name)
  );
  const placeSeg = h('div', { class: 'seg' });
  const drawPlace = () => placeSeg.replaceChildren(...PLACES.map(([n, l]) => h('button', { type: 'button', class: place === n ? 'on' : '', onclick: () => { place = n; drawPlace(); } }, l)));
  drawPlace();

  const submit = async () => {
    const t = title.value.trim();
    if (!picked.size) return toast('입상한 회원을 골라 주세요');
    if (!t) return toast('대회 이름을 적어 주세요');
    if (!date.value) return toast('날짜를 골라 주세요');
    const names = [...picked].map((id) => state.players.find((p) => p.id === id)?.name).join(', ');
    if (!(await confirmSheet('입상 기록 주기', `${names}님에게 '${t} ${PLACE_LABEL[place]}' 트로피를 줄까요?`, '주기'))) return;
    for (const pid of picked) await put('honors', { id: uid('hn_'), playerId: pid, place, title: t, date: date.value, by: me().id, at: Date.now() });
    toast('트로피를 줬어요');
  };

  const nameOf = (id) => state.players.find((p) => p.id === id)?.name || '?';
  const logs = [...(state.honors || [])].sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0));
  return h(
    'div',
    { class: 'page' },
    backLink('#/admin', '관리자'),
    pageHead('대회 입상', 'Trophies'),
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '외부 대회 입상 기록 주기'),
      h('p', { class: 'muted small' }, '클럽 밖 대회에서 입상한 회원에게 줘요. 캐릭터 발 옆 트로피(가장 좋은 성적) · 머리 위 별(입상 횟수)과 회원 페이지 트로피에 앱 대회와 똑같이 들어가요. 앱에서 연 월 대회는 \'대회 마치기\'를 누르면 자동으로 생겨요.'),
      h('strong', { class: 'small' }, '입상한 회원 (복식이면 두 명 모두)'),
      h('div', { class: 'pick-grid' }, chips),
      field('대회 이름', title),
      field('날짜', date),
      field('성적', placeSeg),
      h('button', { class: 'btn primary block', onclick: submit }, '트로피 주기')
    ),
    h(
      'section',
      { class: 'block' },
      h('h2', {}, `준 기록 ${logs.length}`),
      logs.length
        ? h(
            'ul',
            { class: 'ledger' },
            logs.map((l) =>
              h(
                'li',
                {},
                h('span', { class: 'muted small' }, fmtShort(l.date)),
                h('span', { class: 'grow' }, `${nameOf(l.playerId)} · ${l.title} ${PLACE_LABEL[l.place]}`),
                h('button', { class: 'link danger small', onclick: async () => (await confirmSheet('기록 지우기', `${nameOf(l.playerId)}님의 '${l.title} ${PLACE_LABEL[l.place]}' 기록을 지울까요? 트로피 · 별도 같이 빠져요.`, '지우기', true)) && remove('honors', l.id) }, '지우기')
              )
            )
          )
        : h('p', { class: 'muted small' }, '아직 준 기록이 없어요')
    )
  );
}
