// ─────────────────────────────────────────────────────────────
// 계정 ↔ 지금 클럽 회원 연결 (v1.34.0~)
//   구글(체험 모드는 체험 계정)로 로그인 + 이 클럽 members/{uid}가 승인(approved) + playerId
//   → 이 기기 로그인(session)을 그 회원으로 자동으로 맞춤. 이름 + PIN 로그인은 옮기는 기간 동안 그대로
// ─────────────────────────────────────────────────────────────
import { authUser, onAuth, startAuth, signOutAccount } from './auth.js';
import { state, session } from './store.js';
import { loadAccount, rememberClub, getClub, LEGACY_CLUBS, PICKED_KEY } from './service.js';
import { CLUB_ID, clubChosen } from './club.js';

let acc = null;
let accFailed = false; // v1.47.10~ 계정 정보를 못 읽음(늦음 · 오류) → 내 클럽 화면이 다시 시도 버튼
let profile; // undefined = 읽는 중, null = 서비스 등록 전
export const account = () => acc;
export const accountFailed = () => accFailed;
let loadSeq = 0;
async function fetchAccount(u, rerender) {
  const seq = ++loadSeq;
  accFailed = false;
  let a = null;
  try {
    a = u ? await loadAccount(u) : null;
  } catch (e) {
    console.warn('account', e);
    if (seq === loadSeq) accFailed = true;
  }
  if (seq !== loadSeq) return; // 그 사이 로그인이 바뀜
  acc = a;
  rerender();
}
let rerenderFn = () => {};
/** 내 클럽 화면 '다시 시도' */
export const retryAccount = () => fetchAccount(authUser(), rerenderFn);
export const clubProfile = () => profile;
export const setClubProfile = (p) => (profile = p);
/**
 * 회원 한 명 = 계정 하나 (v1.40.0~): 회원 문서(players)에 uid가 있으면 그 계정 연결만 살아 있음
 *   다른 계정(구글 → 카카오 등)으로 PIN 확인 · 관리자 승인 연결을 하면 그 계정으로 바뀜 → 예전 연결은 'replaced'
 */
export const isLiveMember = (m) => {
  if (m?.status !== 'approved') return false;
  const p = state.players.find((x) => x.id === m.playerId);
  return !p?.uid || p.uid === m.uid;
};
/** 지금 계정의 이 클럽 가입 상태 */
export const myMember = () => {
  const u = authUser();
  const m = u ? state.members.find((x) => x.uid === u.uid) || null : null;
  return m && m.status === 'approved' && !isLiveMember(m) ? { ...m, status: 'replaced' } : m;
};
/**
 * 코트메이트 첫 화면을 보여 줄지 (v1.41.0~): 클럽을 고른 적 없고(?c= · 기억 없음),
 *   이 기기에 회원 로그인도 없고, 계정이 이 클럽 회원도 아닐 때 → 그냥 사이트로 온 사람
 */
export const landingWanted = () => !clubChosen && !session.get() && myMember()?.status !== 'approved';
/**
 * 클럽 고르기를 첫 화면으로 (v1.42.0~): 계정에 클럽이 2개 이상이고, 클럽 주소(?c=)로 바로 온 게 아니고,
 *   이 앱 창에서 아직 클럽을 안 골랐을 때. 1개면 지금처럼 바로 그 클럽
 */
/** 클럽 고르기 첫 화면: 클럽 2개 이상 + 이번에 고른 적 없음 + 지난번 클럽 기억 없음 */
export const pickWanted = () => {
  if (!authUser() || (acc?.clubs?.length || 0) < 2) return false;
  try {
    if (new URLSearchParams(location.search).get('c') || sessionStorage.getItem(PICKED_KEY) === '1') return false;
    // 지난번에 들어간 클럽(이 기기 기억)이 내 클럽이면 그 클럽으로 바로 (v1.46.0~, 바꾸기는 홈 로고 옆 ▾)
    const saved = localStorage.getItem('oc-club');
    return !(saved && acc.clubs.includes(saved));
  } catch {
    return false;
  }
};
/**
 * 로그아웃 (v1.42.1~): 계정 · 모든 클럽의 이 기기 로그인 · 기억한 클럽을 지우고 코트메이트 첫 화면으로
 *   (계정 먼저 — 반대로 하면 그 사이 syncSession이 클럽 로그인을 되살림)
 */
export async function logoutAll() {
  await signOutAccount().catch(() => {});
  try {
    Object.keys(localStorage)
      .filter((k) => k === 'offcourt-session' || k.startsWith('offcourt-session@') || k === 'oc-club' || k.startsWith('oc-myclubs:'))
      .forEach((k) => localStorage.removeItem(k));
    ['oc-club-picked', 'oc-back', 'oc-back-play'].forEach((k) => sessionStorage.removeItem(k));
  } catch {}
  // 주소의 ?c= 를 빼고 새로 불러옴 (지금 클럽 · 첫 화면 판단은 불러올 때 정해지므로)
  history.replaceState(null, '', location.pathname + '#/');
  location.reload();
}
/** 이름 + PIN만으로 쓰던 클럽이고 아직 열어 두는 중 (본인 확인 PIN으로 바로 연결 가능) */
export const isOpenClub = () => LEGACY_CLUBS.includes(CLUB_ID) && (!profile || profile.open !== false);

export async function startAccount(rerender) {
  let first;
  const firstAcc = new Promise((r) => (first = r));
  rerenderFn = rerender;
  onAuth(async (u) => {
    await fetchAccount(u, rerender);
    first();
  });
  getClub(CLUB_ID)
    .then((p) => (profile = p))
    .catch(() => (profile = null))
    .finally(rerender);
  // 첫 화면 전에 로그인 상태를 잠깐 기다림 (오래 걸리면 그냥 진행)
  //   계정 정보(내 클럽 목록)까지 — 클럽 고르기 첫 화면이 클럽 홈 뒤에 깜빡 바뀌지 않게
  await Promise.race([startAuth().catch((e) => console.warn('auth', e)).then(() => firstAcc), new Promise((r) => setTimeout(r, 3000))]);
}

let remembered = false;
/** 화면 그릴 때마다: 승인된 계정이면 이 기기 로그인을 그 회원으로 */
export function syncSession() {
  const m = myMember();
  if (m?.status !== 'approved' || !m.playerId) return;
  if (!state.players.some((p) => p.id === m.playerId && p.active !== false)) return;
  if (session.get()?.playerId !== m.playerId) session.set(m.playerId);
  if (!remembered && acc && !(acc.clubs || []).includes(CLUB_ID)) {
    remembered = true;
    rememberClub(acc, CLUB_ID).catch(() => {});
  }
}
