// 대회 입상 부상 (v1.55.0~, 사용자 지정): 아바타 발 옆 트로피(가장 좋은 성적) + 머리 위 별(입상 횟수, 최대 5)
import { state } from './store.js';
import { cupHonors } from './views/cup.js';

export function honorOf(id) {
  if (!id) return null;
  // 앱 대회 + 관리자가 준 외부 대회 입상 (honors, v1.56.0~)
  const places = [...cupHonors(state.schedules || [], id).map((x) => x.place), ...(state.honors || []).filter((x) => x.playerId === id).map((x) => x.place)];
  if (!places.length) return null;
  return { best: Math.min(...places), count: places.length };
}
