// 대회 입상 부상 (v1.55.0~, 사용자 지정): 아바타 발 옆 트로피(가장 좋은 성적) + 머리 위 별(입상 횟수, 최대 5)
import { state } from './store.js';
import { cupHonors } from './views/cup.js';

export function honorOf(id) {
  if (!id) return null;
  const list = cupHonors(state.schedules || [], id);
  if (!list.length) return null;
  return { best: Math.min(...list.map((x) => x.place)), count: list.length };
}
