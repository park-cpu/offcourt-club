// 대회 입상 부상 (v1.55.0~, 사용자 지정): 아바타 발 옆 트로피 + 머리 위 별(입상 횟수 — v1.58.0~ 5회마다 루비 왕별 1개 + 나머지 작은 별)
//   v1.57.0~ 트로피 = 가장 최근 입상 (예전엔 가장 좋은 성적). 지난 트로피는 보관함(views/trophies.js)
import { state } from './store.js';
import { cupHonors } from './views/cup.js';

// 앱 대회 + 관리자가 준 외부 대회 입상(honors, v1.56.0~) — 최근 것부터
export function honorItems(id) {
  if (!id) return [];
  return [
    ...cupHonors(state.schedules || [], id).map(({ s, place }) => ({ date: s.date, at: s.cup?.doneAt || 0, place, title: s.title || `${Number(s.date.slice(5, 7))}월 클럽 대회`, href: `#/play/${s.id}/cup` })),
    ...(state.honors || []).filter((x) => x.playerId === id).map((x) => ({ date: x.date, at: x.at || 0, place: x.place, title: x.title })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
}

// best = 캐릭터에 그릴 트로피(가장 최근 입상의 성적) — 이름은 예전 그대로 (pixel.js drawHonors)
export function honorOf(id) {
  const list = honorItems(id);
  if (!list.length) return null;
  return { best: list[0].place, count: list.length };
}
