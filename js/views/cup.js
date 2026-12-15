// ─────────────────────────────────────────────────────────────
// 월 대회 화면 (v1.52.0~): 경기 화면(#/play/일정/cup)의 '대회' 탭
//   준비(방식 · 팀 · 경기 길이 · 3·4위전 · 볼 상금) → 시작(조별 경기 or 본선 1라운드를 '다음 경기'로)
//   → 조 순위 → 본선 대진 만들기 → 본선(다음 라운드는 결과가 나오면 자동) → 대회 마치기(결과 · 볼 상금)
//   코트 배정은 기존 대진 흐름 그대로: queued 경기 → 빈 코트에 startNext
// ─────────────────────────────────────────────────────────────
import { h, toast, confirmSheet, empty, onMount } from '../ui.js';
import { me, isAdmin, today, matchesOf, person, ratingOf, rosterOf, courtsOf, isGuestId, state } from '../store.js';
import { put, batch } from '../db.js';
import { nameTag } from './common.js';
import { canEditSchedule } from './schedule.js';
import { scoreSheet, startNext } from './play.js';
import {
  FORMAT_TEXT, autoPairs, makeGroups, roundRobin, standings, seedsFromGroups, bracketSize, bracketSlots, bracketOf, ROUND_NAME, cupWinner, cupLoser, cupMatchId, teamRating,
} from '../cup.js';

const DEFAULT = { format: 'group', unit: 'd', pairing: 'auto', target: 6, start: 0, third: false, prize: { win: 0, second: 0 }, teams: [], status: 'setup' };
const drafts = new Map(); // 일정 id → 준비 중인 설정 (시작 전엔 이 기기에만)

export const cupOf = (s) => (s.cup ? { ...DEFAULT, ...s.cup } : null);
export const cupRule = (c) => `${c.start ? `${c.start}:${c.start}에서 시작, ` : ''}${c.target}게임 먼저 이기면 승`;
const teamsMap = (c) => new Map((c.teams || []).map((t) => [t.id, t]));
const teamLabel = (t) => (t ? t.p.map((id) => person(id).name).join(' · ') : '부전승');
const teamTag = (c, id) => {
  const t = teamsMap(c).get(id);
  return h('span', { class: 'cup-team' }, t ? t.p.map((p, i) => [i > 0 && ' · ', nameTag(p)]) : h('span', { class: 'muted' }, '미정'));
};
const cupMatches = (s) => matchesOf(s.id).filter((m) => m.cup);
const rerender = () => window.dispatchEvent(new Event('rerender'));

// ── 탭 ─────────────────────────────────────────────────
export function cupTab(s) {
  const c = cupOf(s);
  const canEdit = canEditSchedule(s);
  if (!c || c.status === 'setup') return canEdit ? setupView(s) : empty('등록한 사람이 대회를 준비하고 있어요. 참가 신청 후 기다려 주세요');
  onMount(() => advance(s));
  const ms = cupMatches(s);
  return h(
    'div',
    { class: 'stack' },
    h('section', { class: 'block cup-head' }, h('div', { class: 'row between' }, h('h2', {}, `🏆 ${FORMAT_TEXT[c.format]}`), h('span', { class: 'muted small' }, `${c.teams.length}팀 · ${c.unit === 's' ? '단식' : '복식'}`)), h('p', { class: 'muted small' }, cupRule(c) + (c.third ? ' · 3·4위전 있음' : ''))),
    c.status === 'done' && resultBlock(c),
    boardBlock(s, c, ms),
    c.format === 'group' && groupBlock(s, c, ms, canEdit),
    (c.status === 'ko' || c.status === 'done') && bracketBlock(s, c, ms),
    canEdit && c.status === 'ko' && finishButton(s, c, ms),
    canEdit && c.status !== 'done' && h('button', { class: 'btn ghost danger block', onclick: () => resetCup(s, c, ms) }, '대회 처음부터 다시 준비')
  );
}

// ── 준비 ───────────────────────────────────────────────
function setupView(s) {
  const roster = rosterOf(s).filter((a) => !a.waiting).map((a) => a.playerId);
  const d = drafts.get(s.id) || { ...DEFAULT, ...(s.cup || {}), teams: [...(s.cup?.teams || [])] };
  drafts.set(s.id, d);
  // 명단에서 빠진 사람이 있는 팀은 정리
  d.teams = d.teams.filter((t) => t.p.every((id) => roster.includes(id)));
  const used = new Set(d.teams.flatMap((t) => t.p));
  const free = roster.filter((id) => !used.has(id));
  const set = (k, v) => { d[k] = v; if (k === 'unit' || k === 'pairing') { d.teams = []; d.pick = null; } rerender(); };
  const seg = (k, opts) => h('div', { class: 'seg small' }, opts.map(([v, l]) => h('button', { class: d[k] === v ? 'on' : '', onclick: () => set(k, v) }, l)));
  const per = d.unit === 's' ? 1 : 2;
  const pickPlayer = (id) => {
    if (per === 1) return;
    if (!d.pick) d.pick = id;
    else if (d.pick === id) d.pick = null;
    else { d.teams.push({ id: '', p: [d.pick, id] }); d.pick = null; }
    rerender();
  };
  const autoFill = () => {
    const { pairs, left } = autoPairs(free, ratingOf);
    d.teams.push(...pairs.map((p) => ({ id: '', p })));
    d.pick = null;
    if (left.length) toast(`${person(left[0]).name}님은 짝이 없어 빠져요`);
    rerender();
  };
  const teams = per === 1 ? roster.map((id) => ({ id: '', p: [id] })) : d.teams;
  const minTeams = d.format === 'group' ? 3 : 2;
  const num = (k, list, fmt) => h('div', { class: 'seg small' }, list.map((v) => h('button', { class: d[k] === v ? 'on' : '', onclick: () => set(k, v) }, fmt(v))));
  const prizeIn = (k, label) => h('label', { class: 'cup-prize' }, label, h('input', { type: 'number', min: 0, step: 10, value: d.prize[k] || '', placeholder: '0', oninput: (e) => (d.prize = { ...d.prize, [k]: Math.max(0, Number(e.target.value) || 0) }) }), '볼');

  return h(
    'div',
    { class: 'stack' },
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '🏆 대회 준비'),
      h('p', { class: 'muted small' }, `참가 확정 ${roster.length}명으로 팀을 만들어요. 대회 경기는 공식전으로 레이팅 · 시즌 순위에 반영돼요.`),
      h('div', { class: 'field' }, h('span', {}, '방식'), seg('format', [['group', '조별 리그 → 본선'], ['ko', '토너먼트만']])),
      h('div', { class: 'field' }, h('span', {}, '종목'), seg('unit', [['d', '복식'], ['s', '단식']])),
      h('div', { class: 'field' }, h('span', {}, '선취 게임'), num('target', [4, 5, 6, 7], (v) => `${v}게임`)),
      h('div', { class: 'field' }, h('span', {}, '시작 점수'), num('start', [0, 1, 2], (v) => `${v}:${v}`)),
      h('p', { class: 'muted small' }, cupRule(d)),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: d.third, onchange: (e) => (d.third = e.target.checked) }), ' 3·4위전 하기'),
      h('div', { class: 'field' }, h('span', {}, '볼 상금 (선수마다)'), h('div', { class: 'row gap' }, prizeIn('win', '우승 '), prizeIn('second', '준우승 ')))
    ),
    per === 2 &&
      h(
        'section',
        { class: 'block stack' },
        h('div', { class: 'row between' }, h('h2', {}, `팀 ${d.teams.length}개`), d.teams.length > 0 && h('button', { class: 'link small', onclick: () => { d.teams = []; d.pick = null; rerender(); } }, '팀 모두 풀기')),
        seg('pairing', [['auto', '레이팅으로 자동 짝'], ['manual', '직접 짝 정하기']]),
        d.pairing === 'auto'
          ? free.length >= 2 && h('button', { class: 'btn primary block', onclick: autoFill }, `남은 ${free.length}명 자동으로 짝 짓기 (강 + 약)`)
          : free.length > 0 && h('p', { class: 'muted small' }, '두 사람을 차례로 누르면 한 팀이 돼요'),
        free.length > 0 && h('div', { class: 'cup-free' }, free.map((id) => h('button', { class: 'chip' + (d.pick === id ? ' on' : ''), onclick: () => pickPlayer(id) }, person(id).name, h('small', {}, ` ${Math.round(ratingOf(id))}`)))),
        d.teams.length > 0 &&
          h(
            'ol',
            { class: 'cup-teams' },
            d.teams.map((t, i) =>
              h('li', {}, h('span', { class: 'grow' }, teamLabel(t)), h('small', { class: 'muted' }, `평균 ${Math.round(teamRating(t, ratingOf))}`), h('button', { class: 'chat-del', 'aria-label': '팀 풀기', onclick: () => { d.teams.splice(i, 1); rerender(); } }, '×'))
            )
          )
      ),
    h('button', { class: 'btn primary block', disabled: teams.length < minTeams, onclick: () => startCup(s, { ...d, teams }) }, teams.length < minTeams ? `${minTeams}팀 이상 필요해요` : `${teams.length}팀으로 대회 시작`)
  );
}

async function startCup(s, d) {
  const teams = d.teams.map((t, i) => ({ id: `t${i + 1}`, p: t.p }));
  const c = { format: d.format, unit: d.unit, pairing: d.pairing, target: d.target, start: d.start, third: !!d.third, prize: { win: d.prize?.win || 0, second: d.prize?.second || 0 }, teams, startedAt: Date.now(), by: me().id };
  const tm = new Map(teams.map((t) => [t.id, t]));
  const ops = [];
  let seq = 1;
  if (c.format === 'group') {
    c.groups = makeGroups(teams, ratingOf);
    c.status = 'group';
    // 조마다 리그 순서 → 조를 번갈아 섞어 코트가 고르게 돌게
    const lists = c.groups.map((g) => roundRobin(g));
    const longest = Math.max(...lists.map((l) => l.length));
    for (let k = 0; k < longest; k++)
      lists.forEach((l, gi) => {
        if (!l[k]) return;
        const cup = { stage: 'g', group: gi, n: k, a: l[k][0], b: l[k][1] };
        ops.push(matchOp(s, c, cup, tm, seq++));
      });
  } else {
    c.seeds = [...teams].sort((x, y) => teamRating(y, ratingOf) - teamRating(x, ratingOf)).map((t) => t.id);
    c.status = 'ko';
    for (const sl of bracketSlots(c.seeds, [])[0]) if (sl.a && sl.b) ops.push(matchOp(s, c, { stage: 'k', round: 1, slot: sl.slot, a: sl.a, b: sl.b }, tm, seq++));
  }
  if (!(await confirmSheet('대회 시작', `${teams.length}팀 · ${FORMAT_TEXT[c.format]}\n${cupRule(c)}\n경기 ${ops.length}개를 '다음 경기'로 만들어요. 도착 체크된 선수부터 빈 코트에 들어가요.`, '시작'))) return;
  await batch([{ type: 'put', col: 'schedules', doc: { ...s, cup: c } }, ...ops]);
  drafts.delete(s.id);
  await startNext({ ...s, cup: c }, courtsOf(s)[0] || '1');
  toast('대회를 시작했어요');
}

function matchOp(s, c, cup, tm, seq) {
  const A = tm.get(cup.a);
  const B = tm.get(cup.b);
  return {
    type: 'put',
    col: 'matches',
    doc: { id: cupMatchId(s.id, cup), scheduleId: s.id, date: s.date, court: null, format: c.unit === 's' ? 'singles' : 'doubles', type: 'official', teamA: A.p, teamB: B.p, scoreA: null, scoreB: null, status: 'queued', seq, cup, createdAt: Date.now() + seq, createdBy: me()?.id || '', history: [] },
  };
}

// 본선 다음 라운드 · 3·4위전을 결과에 맞춰 만들어 둠 (id가 정해져 있어 여러 기기가 해도 하나)
async function advance(s) {
  const c = cupOf(s);
  if (!me() || !c || c.status !== 'ko') return;
  const ms = cupMatches(s);
  const ko = ms.filter((m) => m.cup.stage !== 'g');
  const have = new Set(ko.map((m) => m.id));
  const tm = teamsMap(c);
  const ops = [];
  let seq = Math.max(0, ...ms.map((m) => m.seq || 0)) + 1;
  const rows = bracketSlots(c.seeds, ko);
  for (const row of rows)
    for (const sl of row) {
      if (!sl.a || !sl.b || sl.bye) continue;
      const cup = { stage: 'k', round: sl.round, slot: sl.slot, a: sl.a, b: sl.b };
      if (!have.has(cupMatchId(s.id, cup))) ops.push(matchOp(s, c, cup, tm, seq++));
    }
  const semis = rows.length >= 2 ? rows[rows.length - 2] : null;
  if (c.third && semis && semis.every((x) => x.loser)) {
    const cup = { stage: 't', a: semis[0].loser, b: semis[1].loser };
    if (!have.has(cupMatchId(s.id, cup))) ops.push(matchOp(s, c, cup, tm, seq++));
  }
  if (!ops.length) return;
  await batch(ops);
  await startNext(s, courtsOf(s)[0] || '1');
}

// ── 진행 현황 ───────────────────────────────────────────
const stageName = (c, m) => (m.cup.stage === 'g' ? `${String.fromCharCode(65 + m.cup.group)}조` : m.cup.stage === 't' ? '3·4위전' : ROUND_NAME(m.cup.round, bracketOf(c.seeds).rounds));

function matchLine(s, c, m) {
  const done = m.status === 'done';
  const w = cupWinner(m);
  return h(
    'li',
    { class: 'cup-match' + (done ? ' done' : '') + (m.status === 'playing' ? ' live' : '') },
    h('small', { class: 'cup-stage' }, stageName(c, m), m.status === 'playing' && ` · 코트 ${m.court}`),
    h('div', { class: 'cup-vs' }, h('span', { class: w === m.cup.a ? 'win' : '' }, teamTag(c, m.cup.a)), h('strong', { class: 'cup-score' }, done ? `${m.scoreA} : ${m.scoreB}` : 'vs'), h('span', { class: w === m.cup.b ? 'win' : '' }, teamTag(c, m.cup.b))),
    m.status !== 'queued' && h('button', { class: 'btn small ' + (done ? 'ghost' : 'primary'), onclick: () => scoreSheet(m) }, done ? '수정' : '점수')
  );
}

function boardBlock(s, c, ms) {
  const playing = ms.filter((m) => m.status === 'playing').sort((a, b) => String(a.court).localeCompare(String(b.court)));
  const queued = ms.filter((m) => m.status === 'queued').sort((a, b) => (a.seq || 0) - (b.seq || 0));
  if (!playing.length && !queued.length) return null;
  return h(
    'section',
    { class: 'block' },
    h('div', { class: 'row between' }, h('h2', {}, '진행 중'), h('span', { class: 'muted small' }, `남은 경기 ${playing.length + queued.length}`)),
    playing.length ? h('ul', { class: 'cup-list' }, playing.map((m) => matchLine(s, c, m))) : h('p', { class: 'muted small' }, '선수들이 도착 체크를 하면 빈 코트에 다음 경기가 들어가요'),
    queued.length > 0 && [h('h2', { class: 'sub' }, '다음 경기'), h('ul', { class: 'cup-list next' }, queued.slice(0, 4).map((m) => matchLine(s, c, m))), queued.length > 4 && h('p', { class: 'muted small' }, `그 뒤로 ${queued.length - 4}경기`)],
    queued.length > 0 && h('button', { class: 'btn ghost block', onclick: () => startNext(s, courtsOf(s)[0] || '1') }, '빈 코트에 다음 경기 넣기')
  );
}

// ── 조별 리그 ──────────────────────────────────────────
function groupBlock(s, c, ms, canEdit) {
  const tm = teamsMap(c);
  const gms = ms.filter((m) => m.cup.stage === 'g');
  const tables = c.groups.map((g, gi) => standings(g, gms.filter((m) => m.cup.group === gi), tm, ratingOf));
  const allDone = gms.length > 0 && gms.every((m) => m.status === 'done');
  const size = bracketSize(c.teams.length);
  const per = Math.max(1, Math.floor(size / c.groups.length));
  return h(
    'section',
    { class: 'block' },
    h('h2', {}, '조별 리그'),
    c.status === 'group' && h('p', { class: 'muted small' }, `조 ${per}위까지${size > per * c.groups.length ? ' + 다음 순위 중 성적 좋은 팀' : ''} ${size}팀이 본선(${size === 2 ? '결승' : size + '강'})에 올라가요. 순위: 승수 → 게임 득실 → 승자승`),
    tables.map((t, gi) =>
      h(
        'div',
        { class: 'cup-group' },
        h('h3', {}, `${String.fromCharCode(65 + gi)}조`),
        h(
          'table',
          { class: 'cup-table' },
          h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', { class: 'l' }, '팀'), h('th', {}, '승'), h('th', {}, '패'), h('th', {}, '득실'))),
          h('tbody', {}, t.map((r) => h('tr', { class: r.place <= per ? 'up' : '' }, h('td', {}, r.place), h('td', { class: 'l' }, teamTag(c, r.id)), h('td', {}, r.wins), h('td', {}, r.losses), h('td', {}, (r.diff > 0 ? '+' : '') + r.diff))))
        ),
        h('details', {}, h('summary', { class: 'muted small' }, `경기 ${gms.filter((m) => m.cup.group === gi && m.status === 'done').length}/${gms.filter((m) => m.cup.group === gi).length}`), h('ul', { class: 'cup-list' }, gms.filter((m) => m.cup.group === gi).sort((a, b) => a.cup.n - b.cup.n).map((m) => matchLine(s, c, m))))
      )
    ),
    c.status === 'group' && canEdit && h('button', { class: 'btn primary block', disabled: !allDone, onclick: () => makeBracket(s, c, tables, size) }, allDone ? '본선 대진 만들기' : '조별 경기가 다 끝나면 본선 대진을 만들어요')
  );
}

async function makeBracket(s, c, tables, size) {
  const seeds = seedsFromGroups(tables, size);
  const tm = teamsMap(c);
  const ms = cupMatches(s);
  let seq = Math.max(0, ...ms.map((m) => m.seq || 0)) + 1;
  const ops = [];
  for (const sl of bracketSlots(seeds, [])[0]) if (sl.a && sl.b) ops.push(matchOp(s, c, { stage: 'k', round: 1, slot: sl.slot, a: sl.a, b: sl.b }, tm, seq++));
  if (!(await confirmSheet('본선 대진', `본선 ${seeds.length}팀\n${seeds.map((id, i) => `${i + 1}. ${teamLabel(tm.get(id))}`).join('\n')}`, '만들기'))) return;
  await batch([{ type: 'put', col: 'schedules', doc: { ...s, cup: { ...s.cup, status: 'ko', seeds } } }, ...ops]);
  await startNext(s, courtsOf(s)[0] || '1');
}

// ── 본선 ───────────────────────────────────────────────
function bracketBlock(s, c, ms) {
  const ko = ms.filter((m) => m.cup.stage !== 'g');
  const rows = bracketSlots(c.seeds, ko);
  const third = ko.find((m) => m.cup.stage === 't');
  const cell = (sl) =>
    h(
      'div',
      { class: 'cup-cell' + (sl.match?.status === 'playing' ? ' live' : '') },
      [['a', sl.a], ['b', sl.b]].map(([k, id], i) =>
        h(
          'div',
          { class: 'cup-slot' + (sl.winner && sl.winner === id ? ' win' : '') + (sl.winner && id && sl.winner !== id ? ' lose' : '') },
          id ? teamTag(c, id) : h('span', { class: 'muted' }, sl.bye && sl.round === 1 ? '부전승' : '미정'),
          sl.match?.status === 'done' && h('strong', {}, i === 0 ? sl.match.scoreA : sl.match.scoreB)
        )
      ),
      sl.match && sl.match.status !== 'queued' && h('button', { class: 'link small', onclick: () => scoreSheet(sl.match) }, sl.match.status === 'done' ? '수정' : '점수 입력')
    );
  return h(
    'section',
    { class: 'block' },
    h('h2', {}, '본선'),
    h('div', { class: 'cup-bracket' }, rows.map((row, r) => h('div', { class: 'cup-round' }, h('small', { class: 'cup-stage' }, ROUND_NAME(r + 1, rows.length)), row.map(cell)))),
    third && h('ul', { class: 'cup-list cup-third' }, matchLine(s, c, third))
  );
}

// 결승(과 3·4위전)이 끝나면 대회 마치기 → 결과 · 볼 상금
function finishButton(s, c, ms) {
  const ko = ms.filter((m) => m.cup.stage !== 'g');
  const rows = bracketSlots(c.seeds, ko);
  const final = rows[rows.length - 1][0];
  const third = ko.find((m) => m.cup.stage === 't');
  const ready = !!final.winner && (!c.third || rows.length < 2 || (third && third.status === 'done'));
  return h('button', { class: 'btn primary block', disabled: !ready, onclick: () => finishCup(s, c, rows, third) }, ready ? '🏆 대회 마치기 (결과 · 상금)' : '결승이 끝나면 대회를 마칠 수 있어요');
}

async function finishCup(s, c, rows, third) {
  const final = rows[rows.length - 1][0];
  const champion = final.winner;
  const runnerUp = final.winner === final.a ? final.b : final.a;
  const thirds = third?.status === 'done' ? [cupWinner(third)] : rows.length >= 2 ? rows[rows.length - 2].map((x) => x.loser).filter(Boolean) : [];
  const tm = teamsMap(c);
  const ok = await confirmSheet('대회 마치기', `🥇 ${teamLabel(tm.get(champion))}\n🥈 ${teamLabel(tm.get(runnerUp))}${thirds.length ? `\n🥉 ${thirds.map((id) => teamLabel(tm.get(id))).join(', ')}` : ''}${c.prize.win || c.prize.second ? `\n\n볼 상금: 우승 ${c.prize.win} · 준우승 ${c.prize.second} (선수마다)` : ''}`, '마치기');
  if (!ok) return;
  const label = `${Number(s.date.slice(5, 7))}월 대회`;
  const prize = (tid, amount, place) =>
    amount > 0 ? tm.get(tid).p.filter((id) => !isGuestId(id)).map((pid) => ({ type: 'put', col: 'ballLogs', doc: { id: `bl_cup_${s.id}_${pid}`, playerId: pid, amount, reason: `${label} ${place}`, date: today(), by: me().id, at: Date.now() } })) : [];
  await batch([
    { type: 'put', col: 'schedules', doc: { ...s, cup: { ...s.cup, status: 'done', result: { champion, runnerUp, third: thirds }, doneAt: Date.now() } } },
    ...prize(champion, c.prize.win, '우승'),
    ...prize(runnerUp, c.prize.second, '준우승'),
  ]);
  toast('🏆 대회를 마쳤어요');
}

function resultBlock(c) {
  const tm = teamsMap(c);
  const r = c.result || {};
  const line = (medal, id) => id && h('li', {}, h('span', { class: 'cup-medal' }, medal), teamTag(c, id));
  return h('section', { class: 'block cup-result' }, h('h2', {}, '대회 결과'), h('ul', {}, line('🥇', r.champion), line('🥈', r.runnerUp), (r.third || []).map((id) => line('🥉', id))), (c.prize.win || c.prize.second) && h('p', { class: 'muted small' }, `볼 상금 지급: 우승 ${c.prize.win} · 준우승 ${c.prize.second}`), tm.size === 0 && null);
}

async function resetCup(s, c, ms) {
  const played = ms.filter((m) => m.status === 'done').length;
  const ok = await confirmSheet('대회 다시 준비', `${played ? `끝난 경기 ${played}개는 기록(레이팅)에 남고, ` : ''}아직 안 한 경기는 지워요. 팀 · 방식을 다시 정할 수 있어요.`, '다시 준비', true);
  if (!ok) return;
  await batch([{ type: 'put', col: 'schedules', doc: { ...s, cup: { ...s.cup, status: 'setup', groups: null, seeds: null } } }, ...ms.filter((m) => m.status !== 'done').map((m) => ({ type: 'del', col: 'matches', id: m.id }))]);
}

// ── 트로피 · 명예의 전당 ───────────────────────────────
// 회원의 대회 입상 기록 [{s, place 1|2|3}] (최근 순)
export function cupHonors(schedules, playerId) {
  const out = [];
  for (const s of schedules) {
    const r = s.kind === 'cup' && s.cup?.status === 'done' && s.cup.result;
    if (!r) continue;
    const has = (tid) => (s.cup.teams || []).find((t) => t.id === tid)?.p.includes(playerId);
    const place = has(r.champion) ? 1 : has(r.runnerUp) ? 2 : (r.third || []).some(has) ? 3 : 0;
    if (place) out.push({ s, place });
  }
  return out.sort((a, b) => b.s.date.localeCompare(a.s.date));
}

export function trophyRow(schedules, playerId) {
  // 앱 대회 + 관리자가 준 외부 대회 입상(honors, v1.56.0~)
  const pl = (n) => (n === 1 ? '우승' : n === 2 ? '준우승' : '3위');
  const list = [
    ...cupHonors(schedules, playerId).map(({ s, place }) => ({ date: s.date, place, href: `#/play/${s.id}/cup`, label: `${Number(s.date.slice(5, 7))}월 ${pl(place)}` })),
    ...(state.honors || []).filter((x) => x.playerId === playerId).map((x) => ({ date: x.date, place: x.place, label: `${x.title} ${pl(x.place)}` })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) return null;
  const medal = ['', '🏆', '🥈', '🥉'];
  return h('div', { class: 'cup-trophies' }, list.slice(0, 8).map((x) => h(x.href ? 'a' : 'div', { class: 'cup-trophy', href: x.href }, medal[x.place], h('small', {}, x.label))));
}

// 명예의 전당: 가장 최근 대회 우승
export function lastChampion(schedules) {
  const s = schedules.filter((x) => x.kind === 'cup' && x.cup?.status === 'done' && x.cup.result?.champion).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!s) return null;
  const t = s.cup.teams.find((x) => x.id === s.cup.result.champion);
  return t && { s, players: t.p };
}
