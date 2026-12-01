// ─────────────────────────────────────────────────────────────
// 연습 일정 훈련 커리큘럼 (v1.31.0~)
//   커리큘럼 만들기 buildPlan(레벨 · 집중 · 시간 · 인원) — 종목과 상관없는 틀
//   드릴 · 집중 종류 · 레벨 설명은 종목 팩(sport().training, 테니스는 js/sports/tennis-training.js) (v1.33.0~)
//   일정 문서에는 { level, focus, minutes, items: [{ id, min }] }만 저장 → 드릴 설명은 팩에서 가져옴
//   흐름은 선수 훈련 순서를 따름: 워밍업 → 풋워크 → 스트로크 → 네트 → 서브 · 리턴 → 실전 포인트 → 정리
// ─────────────────────────────────────────────────────────────

import { sport } from './sport.js';
// 예전 화면 파일(배포 직후 캐시)이 이름으로 가져가도 되게 테니스 내용도 그대로 내보냄
export { LEVEL_HINT, FOCUS, DRILLS } from './sports/tennis-training.js';

export const LEVELS = { 1: '초급', 2: '중급', 3: '고급' };
// 지금 종목의 훈련 내용
const T = () => sport().training;
export const focusList = () => T().FOCUS;
export const levelHint = (lv) => T().LEVEL_HINT[lv];

// 단계 이름 (화면 표시 순서)
export const PHASES = { warm: '워밍업', main: '기술 훈련', live: '실전 게임', cool: '정리' };


export const drillById = (id) => T().DRILLS.find((d) => d.id === id);
const PHASE_OF = (d) => (d.tags.includes('warm') ? 'warm' : d.tags.includes('cool') ? 'cool' : d.tags.includes('live') ? 'live' : 'main');
export const phaseOf = (id) => PHASE_OF(drillById(id) || { tags: [] });

// 본 훈련 안 순서는 팩의 ORDER (테니스: 풋워크 → 스트로크 → 전환 → 네트 → 복식 → 서브 · 리턴)
const orderOf = (d) => { const O = T().ORDER; return Math.min(...d.tags.map((t) => (O.includes(t) ? O.indexOf(t) : 99))); };
const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const r5 = (n) => Math.max(5, Math.round(n / 5) * 5);

/** 이 레벨 · 집중으로 본 훈련에 쓸 수 있는 드릴 */
// 코트당 인원(per)이 모자라 못 하는 드릴은 뺌 (v1.31.4~, per 없으면 인원 제한 없음)
const fits = (d, per) => !per || (d.need || 1) <= per;
export function mainCandidates(level, focus, per) {
  const tags = (T().FOCUS[focus] || T().FOCUS.mix).tags;
  const ok = T().DRILLS.filter((d) => PHASE_OF(d) === 'main' && d.lv.includes(level) && fits(d, per));
  const fit = ok.filter((d) => d.tags.some((t) => tags.includes(t)));
  // 인원이 적어 이 집중 드릴이 하나도 없으면 할 수 있는 드릴 아무거나
  return fit.length ? fit : ok;
}
const liveCandidates = (level, focus, per) => {
  const all = T().DRILLS.filter((d) => PHASE_OF(d) === 'live' && d.lv.includes(level) && fits(d, per));
  const tags = (T().FOCUS[focus] || T().FOCUS.mix).tags;
  const fit = all.filter((d) => d.tags.some((t) => tags.includes(t)));
  return fit.length ? fit : all;
};

/**
 * 커리큘럼 만들기 → [{ id, min }] (시간 합 = minutes)
 *   워밍업(5 + 미니 테니스) → 본 훈련(집중 드릴 여러 개) → 실전 게임(약 25%) → 정리 5분
 */
export function buildPlan({ level = 2, focus = 'mix', minutes = 120, per = 0 }) {
  minutes = Math.max(30, Math.min(240, r5(minutes)));
  // 혼자면 미니 테니스 없이 다이내믹 워밍업만 길게
  const { WARM, COOL } = T();
  const items = per === 1 ? [{ id: WARM.body, min: minutes <= 45 ? 5 : 10 }] : [{ id: WARM.body, min: 5 }, { id: WARM.partner, min: minutes <= 45 ? 5 : 10 }];
  const cool = { id: COOL, min: 5 };
  const live = pick(liveCandidates(level, focus, per)); // 혼자면 실전 게임 없음
  const liveMin = !live ? 0 : minutes <= 45 ? 10 : r5(Math.min(30, minutes * 0.25));
  let left = minutes - items.reduce((s, x) => s + x.min, 0) - cool.min - liveMin;

  // 본 훈련: 집중 태그를 돌아가며 하나씩 골라 고르게 섞음 (종합은 포 · 백 · 발리 · 서브가 골고루)
  const pool = shuffle(mainCandidates(level, focus, per).filter((d) => !items.some((x) => x.id === d.id)));
  // 집중 태그 중 지금 고를 수 있는 것만 돌아가며
  const tags = (T().FOCUS[focus] || T().FOCUS.mix).tags.filter((t) => pool.some((d) => d.tags.includes(t)));
  if (!tags.length) tags.push(...new Set(pool.flatMap((d) => d.tags)));
  const main = [];
  let ti = Math.floor(Math.random() * tags.length);
  let guard = 0;
  while (left >= 8 && pool.length && guard++ < 50) {
    const tag = tags[ti++ % tags.length];
    const i = pool.findIndex((d) => d.tags.includes(tag));
    if (i < 0) continue;
    const d = pool.splice(i, 1)[0];
    // 남는 시간이 애매하면(8분 미만) 이 드릴에 다 붙임
    const min = left - d.min < 8 ? left : d.min;
    main.push({ id: d.id, min });
    left -= min;
  }
  // 남은 시간은 본 훈련에 나눠 붙이고, 그래도 남으면 실전 게임에
  for (let i = 0; left >= 5 && main.length && i < main.length * 2; i++) {
    main[i % main.length].min += 5;
    left -= 5;
  }
  main.sort((a, b) => orderOf(drillById(a.id)) - orderOf(drillById(b.id)));
  if (!live) {
    if (main.length) main[main.length - 1].min += left;
    else items[items.length - 1].min += left;
    return [...items, ...main, cool];
  }
  return [...items, ...main, { id: live.id, min: liveMin + left }, cool];
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** 한 드릴만 같은 단계의 다른 드릴로 바꾸기 (이미 있는 건 빼고) */
export function swapDrill(items, index, level, focus, per) {
  const cur = items[index];
  const phase = phaseOf(cur.id);
  const used = new Set(items.map((x) => x.id));
  const pool = phase === 'live' ? liveCandidates(level, focus, per) : phase === 'main' ? mainCandidates(level, focus, per) : [];
  const opts = pool.filter((d) => !used.has(d.id));
  if (!opts.length) return null;
  const next = items.slice();
  next[index] = { id: pick(opts).id, min: cur.min };
  return next;
}

/** 인원 · 코트 수 → 쓰는 코트 수와 코트당 인원 (가장 적은 코트 기준) */
export function groupsOf(people, courts) {
  if (!people) return null;
  const used = Math.max(1, Math.min(courts || 1, Math.floor(people / 2)));
  return { people, courts: used, per: Math.floor(people / used), extra: people % used };
}

/** 참가자 평균 등급(테니스는 NTRP)으로 레벨 추천 */
export const levelFromNtrp = (avg) => T().levelOf(avg);
