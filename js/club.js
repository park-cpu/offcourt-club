// ─────────────────────────────────────────────────────────────
// 지금 보는 클럽 (v1.32.0~ 여러 클럽 서비스 1단계)
//   주소 ?c=클럽코드 → 이 기기에 기억 → 없으면 기본 클럽(config.js CLUB_ID = 'offcourt')
//   데이터 경로 clubs/{CLUB_ID}/… · 로그인 · 체험 데이터도 클럽마다 따로
// ─────────────────────────────────────────────────────────────
import { CLUB_ID as HOME_CLUB } from './config.js';

const OK = /^[a-z0-9][a-z0-9-]{1,29}$/;
const KEY = 'oc-club';

function pick() {
  try {
    const q = new URLSearchParams(location.search).get('c');
    if (q && OK.test(q)) {
      localStorage.setItem(KEY, q);
      return q;
    }
    const saved = localStorage.getItem(KEY);
    if (saved && OK.test(saved)) return saved;
  } catch {}
  return HOME_CLUB;
}

export const CLUB_ID = pick();
/** 주소(?c=)나 이 기기 기억으로 클럽을 고른 적이 있는지 — 없으면 그냥 사이트로 온 사람 (v1.41.0~ 첫 화면) */
export const clubChosen = (() => {
  try {
    return !!(new URLSearchParams(location.search).get('c') || localStorage.getItem(KEY));
  } catch {
    return false;
  }
})();
export const HOME_CLUB_ID = HOME_CLUB;
export const isHomeClub = CLUB_ID === HOME_CLUB;
/** 이 기기에 저장하는 값의 이름 — 기본 클럽은 예전 이름 그대로 (기존 로그인 · 체험 데이터 유지) */
export const clubKey = (base) => (isHomeClub ? base : `${base}@${CLUB_ID}`);
