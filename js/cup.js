// ─────────────────────────────────────────────────────────────
// 월 대회 계산 (v1.52.0~) — 화면 없이 계산만
//   일정 kind 'cup' + 일정 문서 cup {
//     format 'group'(조별 리그 → 본선 토너먼트) | 'ko'(토너먼트만), unit 'd'|'s', pairing 'auto'|'manual',
//     target(선취 게임 수), start(시작 점수, 예 1 = 1:1), third(3·4위전), prize {win, second}(볼),
//     teams [{id, p:[선수…]}], status 'setup'|'group'|'ko'|'done', groups [[팀 id…]…], seeds [팀 id…](본선 시드 순서),
//     result {champion, runnerUp, third:[팀 id…]}, doneAt }
//   경기 = matches 문서(type 'official' → 레이팅 · 시즌 순위에 반영), id가 정해져 있어 여러 번 만들어도 하나
//     m.cup = { stage 'g', group, a, b } | { stage 'k', round(1부터), slot, a, b } | { stage 't'(3·4위전), a, b }
// ─────────────────────────────────────────────────────────────
import { winnerSide } from './rules.js';

export const FORMAT_TEXT = { group: '조별 리그 → 본선', ko: '토너먼트' };

// 레이팅으로 자동 짝: 강한 사람 + 약한 사람 (1등+꼴등, 2등+꼴등 앞 …)
export function autoPairs(ids, rating) {
  const sorted = [...ids].sort((x, y) => rating(y) - rating(x));
  const out = [];
  while (sorted.length >= 2) out.push([sorted.shift(), sorted.pop()]);
  return { pairs: out, left: sorted };
}

export const teamRating = (t, rating) => t.p.reduce((a, id) => a + rating(id), 0) / (t.p.length || 1);

// 조 나누기: 조마다 3~4팀, 강한 팀부터 뱀 모양(1조→N조→N조→1조…)으로 섞음
export function makeGroups(teams, rating) {
  const n = teams.length;
  const g = n <= 5 ? 1 : Math.ceil(n / 4);
  const sorted = [...teams].sort((x, y) => teamRating(y, rating) - teamRating(x, rating));
  const groups = Array.from({ length: g }, () => []);
  sorted.forEach((t, i) => {
    const r = Math.floor(i / g);
    const k = i % g;
    groups[r % 2 ? g - 1 - k : k].push(t.id);
  });
  return groups;
}

// 리그 경기 순서 (원 돌리기) → 같은 팀이 연달아 뛰지 않게
export function roundRobin(ids) {
  const list = ids.length % 2 ? [...ids, null] : [...ids];
  const n = list.length;
  const out = [];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a && b) out.push([a, b]);
    }
    list.splice(1, 0, list.pop());
  }
  return out;
}

// 본선 크기 (팀 수에 맞춰 자동): 4팀 이하 결승, 8팀 이하 4강, 그 위 8강
export const bracketSize = (n) => (n <= 4 ? 2 : n <= 8 ? 4 : 8);

const teamOfMatch = (m, side) => (side === 'A' ? m.cup.a : m.cup.b);
export const cupWinner = (m) => {
  const w = m.status === 'done' && winnerSide(m);
  return w ? teamOfMatch(m, w) : null;
};
export const cupLoser = (m) => {
  const w = m.status === 'done' && winnerSide(m);
  return w ? teamOfMatch(m, w === 'A' ? 'B' : 'A') : null;
};

// 조 순위: 승수 → 게임 득실 → 두 팀만 같으면 승자승 → 레이팅
export function standings(teamIds, matches, teamsById, rating) {
  const rows = new Map(teamIds.map((id) => [id, { id, played: 0, wins: 0, losses: 0, gf: 0, ga: 0 }]));
  for (const m of matches) {
    if (m.status !== 'done' || !rows.has(m.cup.a) || !rows.has(m.cup.b)) continue;
    const A = rows.get(m.cup.a);
    const B = rows.get(m.cup.b);
    A.played++; B.played++;
    A.gf += m.scoreA; A.ga += m.scoreB; B.gf += m.scoreB; B.ga += m.scoreA;
    if (m.scoreA > m.scoreB) { A.wins++; B.losses++; } else if (m.scoreB > m.scoreA) { B.wins++; A.losses++; }
  }
  const list = [...rows.values()].map((r) => ({ ...r, diff: r.gf - r.ga, rating: teamRating(teamsById.get(r.id) || { p: [] }, rating) }));
  const h2h = (x, y) => {
    const m = matches.find((m) => m.status === 'done' && ((m.cup.a === x.id && m.cup.b === y.id) || (m.cup.a === y.id && m.cup.b === x.id)));
    const w = m && cupWinner(m);
    return w === x.id ? -1 : w === y.id ? 1 : 0;
  };
  list.sort((x, y) => y.wins - x.wins || y.diff - x.diff || y.rating - x.rating);
  // 승수 · 득실이 같은 두 팀만 승자승으로 다시
  for (let i = 0; i + 1 < list.length; i++) {
    const x = list[i];
    const y = list[i + 1];
    const tied = x.wins === y.wins && x.diff === y.diff;
    const three = (list[i + 2] && list[i + 2].wins === x.wins && list[i + 2].diff === x.diff) || (list[i - 1] && list[i - 1].wins === x.wins && list[i - 1].diff === x.diff);
    if (tied && !three && h2h(x, y) > 0) [list[i], list[i + 1]] = [y, x];
  }
  return list.map((r, i) => ({ ...r, place: i + 1 }));
}

// 조별 결과 → 본선 시드 순서: 각 조 1위(조 순서) → 각 조 2위 … 모자라면 다음 순위 중 좋은 팀
export function seedsFromGroups(groupTables, size) {
  const per = Math.max(1, Math.floor(size / groupTables.length));
  const seeds = [];
  for (let p = 0; p < per; p++) {
    const tier = groupTables.map((t) => t[p]).filter(Boolean);
    tier.sort((x, y) => y.wins - x.wins || y.diff - x.diff || y.rating - x.rating);
    seeds.push(...tier.map((r) => r.id));
  }
  const rest = groupTables.map((t) => t[per]).filter(Boolean).sort((x, y) => y.wins - x.wins || y.diff - x.diff || y.rating - x.rating);
  while (seeds.length < size && rest.length) seeds.push(rest.shift().id);
  return seeds.slice(0, size);
}

// 시드 자리 (1번 · 2번 시드가 결승에서 만나게): size 8 → [1,8,4,5,2,7,3,6]
export function seedOrder(size) {
  let o = [1];
  while (o.length < size) {
    const n = o.length * 2 + 1;
    o = o.flatMap((s) => [s, n - s]);
  }
  return o;
}

// 본선 대진: 시드 수를 2의 거듭제곱으로 올리고 빈 자리는 부전승
export function bracketOf(seeds) {
  let size = 2;
  while (size < seeds.length) size *= 2;
  const order = seedOrder(size).map((s) => seeds[s - 1] || null);
  return { size, rounds: Math.log2(size), first: order };
}

export const ROUND_NAME = (round, rounds) => {
  const left = 2 ** (rounds - round + 1);
  return left === 2 ? '결승' : left === 4 ? '4강' : `${left}강`;
};

// 본선 경기 자리마다 두 팀 (앞 라운드 승자 · 부전승으로 정해짐). koMatches = 이 대회 본선 경기들
export function bracketSlots(seeds, koMatches) {
  const { size, rounds, first } = bracketOf(seeds);
  const byKey = new Map(koMatches.filter((m) => m.cup.stage === 'k').map((m) => [`${m.cup.round}_${m.cup.slot}`, m]));
  const out = [];
  let prev = [];
  for (let r = 1; r <= rounds; r++) {
    const n = size / 2 ** r;
    const row = [];
    for (let k = 0; k < n; k++) {
      let a;
      let b;
      if (r === 1) {
        a = first[k * 2];
        b = first[k * 2 + 1];
      } else {
        a = prev[k * 2].winner;
        b = prev[k * 2 + 1].winner;
      }
      const m = byKey.get(`${r}_${k}`) || null;
      // 부전승: 한쪽이 없으면 (첫 라운드) 남은 팀이 바로 올라감
      const bye = r === 1 && (!a || !b);
      const winner = bye ? a || b : m ? cupWinner(m) : null;
      row.push({ round: r, slot: k, a, b, match: m, bye, winner, loser: m ? cupLoser(m) : null });
    }
    out.push(row);
    prev = row;
  }
  return out;
}

export const cupMatchId = (sid, c) => (c.stage === 'g' ? `m_${sid}_g${c.group}_${c.n}` : c.stage === 'k' ? `m_${sid}_k${c.round}_${c.slot}` : `m_${sid}_k3`);
