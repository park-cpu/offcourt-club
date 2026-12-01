// ─────────────────────────────────────────────────────────────
// 종목 팩 고르기 (v1.33.0~)
//   클럽 하나 = 종목 하나. settings.main.sport (없으면 'tennis')
//   store가 설정을 읽을 때 setSport를 부름 → 화면 · 계산은 sport()로 지금 종목 내용을 씀
// ─────────────────────────────────────────────────────────────
import { TENNIS } from './sports/tennis.js';

export const SPORTS = { tennis: TENNIS };
let current = TENNIS;
export const sport = () => current;
export function setSport(id) {
  current = SPORTS[id] || TENNIS;
  return current;
}
