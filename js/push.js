// ─────────────────────────────────────────────────────────────
// 푸시 알림 (v1.36.0~)
//   이 기기 · 이 클럽 알림 설정을 pushTokens/{id}에 저장 → 서버 기능(functions/index.js)이 보냄
//     { id, token, clubId, playerId, uid?, admin, prefs: { schedule, join, booking:[사이트] }, updatedAt }
//   토큰은 Firebase Cloud Messaging(FCM). 알림 표시는 sw.js의 push 이벤트가 함 (데이터만 보내는 메시지)
//   아이폰은 홈 화면에 추가한 앱(iOS 16.4+)에서만 됨
//   체험 모드는 서버가 없어 설정만 저장 (실제 알림 없음)
// ─────────────────────────────────────────────────────────────
import { FIREBASE_CONFIG, VAPID_KEY } from './config.js';
import { firebase, FB } from './db.js';
import { CLUB_ID, clubKey } from './club.js';
import { sbatch, putOp } from './service.js';
import { isStandalone } from './install.js';

const KEY = clubKey('oc-push');
export const pushState = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
};
const saveState = (v) => (v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY));

const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** 이 기기에서 알림을 받을 수 있는지 → null(가능) | 안 되는 이유 */
export function pushBlocker() {
  if (!FIREBASE_CONFIG) return null; // 체험 모드: 설정 저장만 해 봄
  if (ios() && !isStandalone()) return '아이폰은 Safari 공유 버튼 → "홈 화면에 추가"로 설치한 앱에서 알림을 켤 수 있어요 (iOS 16.4 이상)';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return '이 브라우저는 알림을 지원하지 않아요';
  if (Notification.permission === 'denied') return '알림이 차단돼 있어요. 휴대폰 설정 → 알림에서 이 앱을 허용해 주세요';
  if (FIREBASE_CONFIG && !VAPID_KEY) return '알림 서버 준비 중이에요';
  return null;
}

async function hash(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

async function getFcmToken() {
  if (!FIREBASE_CONFIG) return 'demo-token-' + Math.random().toString(36).slice(2);
  const { app } = await firebase();
  const m = await import(FB + 'firebase-messaging.js');
  const messaging = m.getMessaging(app);
  const reg = await navigator.serviceWorker.ready;
  const token = await m.getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
  if (!token) throw new Error('알림 토큰을 받지 못했어요');
  return token;
}

/**
 * 알림 켜기 · 설정 바꾸기
 *   who = { playerId, uid, admin }, prefs = { schedule, join, booking: ['goyang'] }
 */
export async function enablePush(who, prefs) {
  const block = pushBlocker();
  if (block) throw new Error(block);
  if (FIREBASE_CONFIG && Notification.permission !== 'granted') {
    const p = await Notification.requestPermission();
    if (p !== 'granted') throw new Error('알림을 허용해야 받을 수 있어요');
  }
  const token = await getFcmToken();
  const id = await hash(token + '|' + CLUB_ID);
  const doc = { id, token, clubId: CLUB_ID, playerId: who.playerId || '', admin: !!who.admin, prefs, updatedAt: Date.now(), ua: navigator.userAgent.slice(0, 120) };
  if (who.uid) doc.uid = who.uid;
  await sbatch([putOp(`pushTokens/${id}`, doc)]);
  saveState({ id, prefs, at: Date.now() });
  return doc;
}

export async function disablePush() {
  const st = pushState();
  if (st?.id) await sbatch([{ type: 'del', path: `pushTokens/${st.id}` }]).catch(() => {});
  saveState(null);
}

/** 앱이 열려 있을 때 온 알림도 휴대폰 알림으로 띄움 */
export async function listenForeground() {
  if (!FIREBASE_CONFIG || !VAPID_KEY || !pushState() || Notification?.permission !== 'granted') return;
  try {
    const { app } = await firebase();
    const m = await import(FB + 'firebase-messaging.js');
    m.onMessage(m.getMessaging(app), async (msg) => {
      const d = msg.data || {};
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification(d.title || '코트메이트', { body: d.body || '', icon: 'assets/icon-192.png', data: { link: d.link || './' }, tag: d.tag });
    });
  } catch (e) {
    console.warn('push foreground', e);
  }
}
