// ─────────────────────────────────────────────────────────────
// 서비스 계정 로그인 (v1.34.0~ 여러 클럽 서비스 2단계)
//   운영: Firebase Authentication 구글 로그인 + 카카오(v1.39.0~, 서버 기능 kakaoAuth가 만든 로그인 표로 signInWithCustomToken)
//   체험 모드: 이름만 넣는 '체험 계정' (이 브라우저에만 저장) → 여러 사람 흐름을 한 기기에서 시험
//   계정(user) = { uid, name, photo, provider }. 클럽 회원 연결은 js/account.js
// ─────────────────────────────────────────────────────────────
import { FIREBASE_CONFIG, KAKAO_AUTH_URL } from './config.js';
import { firebase, FB } from './db.js';

const DEMO_KEY = 'oc-auth-demo';
let user = null;
let ready = false;
let mod = null;
let auth = null;
const subs = new Set();

export const authUser = () => user;
export const authReady = () => ready;
export const isDemoAuth = !FIREBASE_CONFIG;
/** 로그인 상태가 바뀔 때마다 (처음 확인 포함) */
export const onAuth = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
const emit = () => {
  ready = true;
  subs.forEach((fn) => fn(user));
};

export async function startAuth() {
  if (!FIREBASE_CONFIG) {
    try {
      user = JSON.parse(localStorage.getItem(DEMO_KEY));
    } catch {}
    emit();
    return;
  }
  const { app } = await firebase();
  mod = await import(FB + 'firebase-auth.js');
  auth = mod.getAuth(app);
  auth.languageCode = 'ko';
  // 새 창이 막혀 페이지 이동으로 로그인한 경우 결과 받기
  mod.getRedirectResult(auth).catch((e) => console.warn('redirect', e));
  kakaoReturn(); // 카카오 로그인에서 돌아온 경우
  await new Promise((resolve) => {
    mod.onAuthStateChanged(auth, (u) => {
      user = toUser(u);
      emit();
      resolve();
    });
  });
}

const toUser = (u) => (u ? { uid: u.uid, name: u.displayName || '', photo: u.photoURL || '', provider: u.uid.startsWith('kakao:') ? 'kakao' : 'google' } : null);
export const providerName = (u) => (u?.provider === 'kakao' ? '카카오' : u?.provider === 'demo' ? '체험' : '구글');

export async function signInGoogle() {
  if (!mod) throw new Error('로그인 준비 중이에요. 잠시 뒤 다시 눌러 주세요');
  const p = new mod.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try {
    await mod.signInWithPopup(auth, p);
  } catch (e) {
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
    // 홈 화면 앱 · 일부 브라우저는 새 창이 안 됨 → 페이지 이동 방식
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return mod.signInWithRedirect(auth, p);
    throw e;
  }
}

// 체험 계정: 같은 이름이면 같은 계정
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
export function signInDemo(name) {
  const n = String(name || '').trim();
  if (!n) throw new Error('이름을 입력해 주세요');
  user = { uid: 'demo_' + hash(n), name: n, photo: '', provider: 'demo' };
  localStorage.setItem(DEMO_KEY, JSON.stringify(user));
  emit();
}

export async function signOutAccount() {
  if (!FIREBASE_CONFIG) {
    localStorage.removeItem(DEMO_KEY);
    user = null;
    emit();
    return;
  }
  await mod?.signOut(auth);
  user = null; // 바로 비움 (onAuthStateChanged를 기다리는 사이 예전 계정이 쓰이지 않게)
  emit();
}

// ── 카카오 로그인 (v1.39.0~) ─────────────────────────────
//   카카오가 돌려보낼 주소 = 사이트 맨 앞 주소 (클럽 ?c= · 화면 #은 state에 담아 돌아와서 되살림)
export const kakaoReady = !!(FIREBASE_CONFIG && KAKAO_AUTH_URL);
const KAKAO_STATE = 'oc-kakao-state';
const siteRoot = () => location.origin + location.pathname;
export function signInKakao() {
  if (!kakaoReady) throw new Error('카카오 로그인은 준비 중이에요');
  const nonce = Math.random().toString(36).slice(2, 12);
  const back = { n: nonce, q: location.search, h: location.hash };
  sessionStorage.setItem(KAKAO_STATE, JSON.stringify(back));
  location.href = `${KAKAO_AUTH_URL}?${new URLSearchParams({ redirect: siteRoot(), state: nonce })}`;
}
let kakaoBusy = null;
export const kakaoPending = () => kakaoBusy;
function kakaoReturn() {
  const q = new URLSearchParams(location.search);
  const code = q.get('code');
  const st = q.get('state');
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(KAKAO_STATE));
  } catch {}
  if (!st || !saved || saved.n !== st) return;
  sessionStorage.removeItem(KAKAO_STATE);
  // 주소창을 원래 클럽 · 화면으로 되돌림 (code는 지움)
  history.replaceState(null, '', siteRoot() + (saved.q || '') + (saved.h || ''));
  if (!code) return; // 카카오에서 취소
  kakaoBusy = fetch(KAKAO_AUTH_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, redirect: siteRoot() }) })
    .then((r) => r.json())
    .then((d) => {
      if (!d.token) throw new Error('카카오 로그인에 실패했어요');
      sessionStorage.setItem('oc-after-login', '1');
      return mod.signInWithCustomToken(auth, d.token);
    })
    .then((cred) => {
      // 이미 같은 카카오 계정으로 로그인돼 있으면 onAuthStateChanged가 다시 안 불림 → 직접 알림 (v1.41.1)
      user = toUser(cred.user);
      emit();
    })
    .catch((e) => {
      console.warn('kakao', e);
      import('./ui.js').then((m) => m.toast('카카오 로그인에 실패했어요. 다시 해 주세요'));
    })
    .finally(() => (kakaoBusy = null));
}
