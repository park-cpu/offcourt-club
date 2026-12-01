// ─────────────────────────────────────────────────────────────
// 서비스 계정 로그인 (v1.34.0~ 여러 클럽 서비스 2단계)
//   운영: Firebase Authentication 구글 로그인 (카카오 · 애플은 나중에 같은 모양으로)
//   체험 모드: 이름만 넣는 '체험 계정' (이 브라우저에만 저장) → 여러 사람 흐름을 한 기기에서 시험
//   계정(user) = { uid, name, photo, provider }. 클럽 회원 연결은 js/account.js
// ─────────────────────────────────────────────────────────────
import { FIREBASE_CONFIG } from './config.js';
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
  await new Promise((resolve) => {
    mod.onAuthStateChanged(auth, (u) => {
      user = u ? { uid: u.uid, name: u.displayName || '', photo: u.photoURL || '', provider: 'google' } : null;
      emit();
      resolve();
    });
  });
}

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
}
