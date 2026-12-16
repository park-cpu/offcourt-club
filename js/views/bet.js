// 응원 베팅 (v1.55.0~, 사용자 결정: 응원 베팅 · 판돈 나누기)
//   그 경기에 안 뛰는 회원이 시작 전(queued)에 한 팀에 1~BET_MAX코인. 정산은 rules.js computeCoins
//   bets/{bt_경기_회원} { matchId, scheduleId, date, playerId, side 'A'|'B', amount, key(betKey), at }
import { h, sheet, toast } from '../ui.js';
import { state, me, derived, isGuestId } from '../store.js';
import { put, remove } from '../db.js';
import { betKey } from '../rules.js';
import { teamNames } from './common.js';

export const BET_MAX = 3;
// v1.57.3~ 사용자 지정: 응원 베팅은 잠시 닫음 (다시 열 때 true + store.js의 computeCoins에 state.bets 다시 넘기기)
export const BET_ON = false;
const betsOf = (m) => (state.bets || []).filter((b) => b.matchId === m.id && b.key === betKey(m) && !plays(m, b.playerId));
const myBetOf = (m, id) => (state.bets || []).find((b) => b.matchId === m.id && b.playerId === id);
const plays = (m, id) => [...m.teamA, ...m.teamB].includes(id);
const hasGuest = (m) => [...m.teamA, ...m.teamB].some(isGuestId);

// 아직 결과가 안 난 경기에 걸어 둔 코인
function lockedOf(id) {
  const live = new Map((state.matches || []).filter((m) => m.status !== 'done').map((m) => [m.id, m]));
  return (state.bets || []).filter((b) => b.playerId === id && live.has(b.matchId)).reduce((a, b) => a + b.amount, 0);
}

const poolOf = (list) => ({ A: list.filter((b) => b.side === 'A').reduce((a, b) => a + b.amount, 0), B: list.filter((b) => b.side === 'B').reduce((a, b) => a + b.amount, 0) });
// 맞히면 받는 코인 (건 코인 빼고 순수익)
const gainOf = (pool, side, amount) => {
  const win = pool[side] + amount;
  const lose = pool[side === 'A' ? 'B' : 'A'];
  return lose ? Math.round((amount * lose) / win) : 0;
};

const canBet = (m, u) => u && !isGuestId(u.id) && m.status === 'queued' && m.type !== 'friendly' && !plays(m, u.id);

// 다음 경기 줄 아래: 응원 현황 + 버튼
export function betStrip(m) {
  if (!BET_ON) return '';
  if (m.type === 'friendly') return '';
  const u = me();
  const list = betsOf(m);
  const pool = poolOf(list);
  const mine = u && myBetOf(m, u.id);
  const open = canBet(m, u);
  if (!list.length && !open) return '';
  return h(
    'div',
    { class: 'bet-strip' },
    list.length
      ? h('span', { class: 'bet-pool' }, h('b', {}, `🪙 ${pool.A}`), h('span', { class: 'bet-bar' }, h('i', { style: `width:${(pool.A / (pool.A + pool.B || 1)) * 100}%` })), h('b', {}, `${pool.B} 🪙`))
      : h('span', { class: 'muted small grow' }, '아직 응원이 없어요'),
    open && h('button', { class: 'btn small ' + (mine ? 'ghost' : 'primary'), onclick: () => betSheet(m) }, mine ? `내 응원 ${mine.amount}` : '응원하기')
  );
}

export function betSheet(m) {
  if (!BET_ON) return;
  const u = me();
  if (!canBet(m, u)) return;
  const mine = myBetOf(m, u.id);
  const st = { side: mine?.side || null, amount: mine?.amount || 1 };
  const others = betsOf(m).filter((b) => b.playerId !== u.id);
  const pool = poolOf(others);
  const bal = (derived().coins.bal.get(u.id) ?? 0) - lockedOf(u.id) + (mine?.amount || 0);
  const body = h('div', { class: 'stack' });
  let close = () => {};
  const draw = () => {
    const team = (side, ids) =>
      h(
        'button',
        { class: 'bet-team' + (st.side === side ? ' on' : ''), onclick: () => { st.side = side; draw(); } },
        h('div', {}, teamNames(ids)),
        h('small', { class: 'muted' }, `지금 ${pool[side]}코인`)
      );
    body.replaceChildren(
      h('div', { class: 'bet-teams' }, team('A', m.teamA), h('span', { class: 'vs' }, 'vs'), team('B', m.teamB)),
      h(
        'div',
        { class: 'seg' },
        Array.from({ length: BET_MAX }, (_, i) => i + 1).map((n) => h('button', { class: st.amount === n ? 'on' : '', disabled: n > bal, onclick: () => { st.amount = n; draw(); } }, `${n}코인`))
      ),
      h(
        'p',
        { class: 'muted small' },
        st.side
          ? pool[st.side === 'A' ? 'B' : 'A']
            ? `맞히면 +${gainOf(pool, st.side, st.amount)}코인 (지금 기준, 응원이 더 들어오면 바뀌어요) · 틀리면 −${st.amount}코인`
            : '아직 상대 팀에 건 사람이 없어요. 끝까지 한쪽에만 걸리면 무효(돌려받음)예요.'
          : '이길 것 같은 팀을 골라 주세요'
      ),
      h('p', { class: 'muted small' }, `쓸 수 있는 코인 ${Math.max(0, bal)}개 · 경기 시작 전까지 바꾸거나 취소할 수 있어요`),
      h(
        'div',
        { class: 'row gap' },
        mine && h('button', { class: 'btn ghost', onclick: async () => { await remove('bets', mine.id); close(); toast('응원을 취소했어요'); } }, '취소'),
        h(
          'button',
          {
            class: 'btn primary grow',
            disabled: !st.side || st.amount > bal,
            onclick: async () => {
              if (m.status !== 'queued') return toast('이미 시작한 경기예요');
              await put('bets', { id: `bt_${m.id}_${u.id}`, matchId: m.id, scheduleId: m.scheduleId, date: m.date, playerId: u.id, side: st.side, amount: st.amount, key: betKey(m), at: Date.now() });
              close();
              toast('응원을 걸었어요');
            },
          },
          mine ? '바꾸기' : `${st.amount}코인 걸기`
        )
      )
    );
  };
  sheet('🪙 응원 베팅', (c) => {
    close = c;
    draw();
    return body;
  });
}

// 결과 카드 아래: 이 경기 응원 결과 (한 줄)
export function betResult(m) {
  if (!BET_ON) return '';
  if (m.status !== 'done') return '';
  const list = betsOf(m);
  if (!list.length) return '';
  const pool = poolOf(list);
  const u = me();
  const mine = u && list.find((b) => b.playerId === u.id);
  const w = m.scoreA > m.scoreB ? 'A' : m.scoreB > m.scoreA ? 'B' : null;
  const void_ = !w || !pool.A || !pool.B;
  let txt = `🪙 응원 ${pool.A} : ${pool.B}`;
  if (void_) txt += ' · 한쪽만 걸려 무효';
  else if (mine) txt += mine.side === w ? ` · 내 응원 적중 +${Math.round((mine.amount * pool[w === 'A' ? 'B' : 'A']) / pool[w])}` : ` · 내 응원 실패 −${mine.amount}`;
  return h('p', { class: 'bet-result muted small' }, txt);
}
