// ─────────────────────────────────────────────────────────────
// 코트메이트 서버 기능 (v1.36.0~) — 푸시 알림 보내기
//   배포: 이 폴더 위(프로젝트 폴더)에서  npx firebase-tools deploy --only functions
//   알림 받을 기기 = pushTokens/{id} { token, clubId, playerId, uid?, admin, prefs{schedule, join, booking[]} }
//   1) 새 일정        clubs/{c}/schedules 생성 → 그 클럽에서 '새 일정' 켠 기기 (등록한 사람 빼고)
//   2) 가입 신청      clubs/{c}/members  pending → 그 클럽 관리자 기기
//      가입 승인      pending → approved   → 신청한 계정(uid)의 기기
//   2-1) 정산 송금   clubs/{c}/attendance  paid → 'sent'(회원이 '송금했어요') → 그 일정 등록자(받는 사람) 기기 (v1.48.1~, prefs.fee)
//   2-2) 일정 채팅  clubs/{c}/chat 생성 → 그 일정 참가자(보낸 사람 빼고) 기기 (v1.51.0~, prefs.chat — 없으면 켜짐). 늦어요도 채팅 한 줄
//   3) 코트 예약 오픈  고양 매월 25일 21:50 · 22:00 (매월 오픈 사이트만, 파주처럼 매일 열리는 곳은 알림 없음)
//   4) 카카오 로그인  kakaoAuth: GET = 카카오 로그인 화면으로 보냄, POST {code, redirect} = 카카오 확인 → Firebase 로그인 표(커스텀 토큰)
//   ⚠️ 예약 사이트 규칙은 앱의 js/booking.js와 같게 (여기는 복사본)
// ─────────────────────────────────────────────────────────────
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { getAuth } from 'firebase-admin/auth';

initializeApp();
setGlobalOptions({ region: 'asia-northeast3', maxInstances: 5 });
const db = getFirestore();
const SITE = 'https://park-cpu.github.io/offcourt-club/';
const LEGACY = ['offcourt'];
const TZ = 'Asia/Seoul';

const link = (club, hash) => `${SITE}${LEGACY.includes(club) ? '' : `?c=${encodeURIComponent(club)}`}${hash}`;

// 예약 사이트 (js/booking.js 복사본, 매월 오픈만)
const BOOKING = {
  goyang: { short: '고양', url: 'https://www.gytennis.or.kr/daily', open: { type: 'monthly', day: 25, time: '22:00' } },
};

/** 토큰들에 보내고, 없어진 토큰 문서는 지움 */
async function send(docs, msg) {
  const list = docs.filter((d) => d.data().token);
  if (!list.length) return 0;
  let sent = 0;
  for (let i = 0; i < list.length; i += 500) {
    const part = list.slice(i, i + 500);
    const res = await getMessaging().sendEachForMulticast({
      tokens: part.map((d) => d.data().token),
      data: { title: msg.title, body: msg.body, link: msg.link || SITE, tag: msg.tag || '' },
      webpush: { headers: { Urgency: 'high', TTL: String(msg.ttl || 3600) } },
    });
    sent += res.successCount;
    const dead = [];
    res.responses.forEach((r, k) => {
      const code = r.error?.code || '';
      if (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token') || code.includes('invalid-argument')) dead.push(part[k].ref);
    });
    await Promise.all(dead.map((ref) => ref.delete().catch(() => {})));
  }
  return sent;
}

const clubTokens = (club) => db.collection('pushTokens').where('clubId', '==', club).get();
const clubName = async (club) => {
  const [p, s] = await Promise.all([db.doc(`clubs/${club}`).get(), db.doc(`clubs/${club}/settings/main`).get()]);
  return s.data()?.clubName || p.data()?.name || (club === 'offcourt' ? 'Offcourt' : club);
};
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const dayText = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${m}/${d}(${DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
};

// ── 1) 새 일정 ───────────────────────────────────────────
export const onNewSchedule = onDocumentCreated('clubs/{club}/schedules/{id}', async (e) => {
  const s = e.data?.data();
  if (!s?.date) return;
  const { club, id } = e.params;
  const snap = await clubTokens(club);
  const docs = snap.docs.filter((d) => d.data().prefs?.schedule !== false && d.data().playerId !== s.createdBy);
  const name = await clubName(club);
  const kind = s.kind === 'practice' ? '연습' : '매치';
  await send(docs, {
    title: `${name} 새 ${kind} 일정`,
    body: `${dayText(s.date)} ${s.start || ''}${s.end ? `~${s.end}` : ''} · ${s.venue || ''}`.trim(),
    link: link(club, `#/s/${id}`),
    tag: `sched-${id}`,
  });
});

// ── 2) 가입 신청 · 승인 ─────────────────────────────────────
export const onMemberChange = onDocumentWritten('clubs/{club}/members/{uid}', async (e) => {
  const before = e.data?.before?.data();
  const after = e.data?.after?.data();
  if (!after) return;
  const { club, uid } = e.params;
  const name = await clubName(club);
  // 새 신청 → 관리자에게
  if (after.status === 'pending' && before?.status !== 'pending') {
    const [prof, set] = await Promise.all([db.doc(`clubs/${club}`).get(), db.doc(`clubs/${club}/settings/main`).get()]);
    const admins = prof.data()?.admins || [];
    const adminId = set.data()?.adminId;
    const snap = await clubTokens(club);
    // 관리자 확인은 서버에서: 계정이 클럽 관리자 목록에 있거나, (예전 PIN 클럽) 회원 id가 관리자 id
    const docs = snap.docs.filter((d) => {
      const t = d.data();
      if (t.prefs?.join === false) return false;
      return (t.uid && admins.includes(t.uid)) || (adminId && t.playerId === adminId);
    });
    await send(docs, { title: `${name} 가입 신청`, body: `${after.name || '새 회원'}님이 가입을 신청했어요`, link: link(club, '#/admin/requests'), tag: `join-${uid}` });
  }
  // 승인 → 신청한 사람에게
  if (after.status === 'approved' && before?.status === 'pending') {
    const snap = await db.collection('pushTokens').where('uid', '==', uid).get();
    await send(snap.docs, { title: `${name} 가입 승인`, body: '가입이 승인됐어요. 이제 일정에 참가할 수 있어요', link: link(club, '#/'), tag: `ok-${club}` });
  }
});

// ── 2-1) 정산 송금 → 받는 사람(일정 등록자) ──────────────────────
export const onFeeSent = onDocumentWritten('clubs/{club}/attendance/{id}', async (e) => {
  const before = e.data?.before?.data();
  const after = e.data?.after?.data();
  if (after?.paid !== 'sent' || before?.paid === 'sent' || !after.scheduleId) return;
  const { club } = e.params;
  const s = (await db.doc(`clubs/${club}/schedules/${after.scheduleId}`).get()).data();
  const payee = s?.createdBy;
  if (!payee || payee === after.playerId) return;
  const snap = await db.collection('pushTokens').where('clubId', '==', club).where('playerId', '==', payee).get();
  const docs = snap.docs.filter((d) => d.data().prefs?.fee !== false);
  if (!docs.length) return;
  // 보낸 사람 이름 (게스트면 게스트 문서)
  const who = (await db.doc(`clubs/${club}/${after.isGuest ? 'guests' : 'players'}/${after.playerId}`).get()).data();
  const name = await clubName(club);
  await send(docs, {
    title: `${name} 정산 · 확인해주세요`,
    body: `${who?.name || '회원'}님이 ${s.date ? dayText(s.date) + ' ' : ''}${s.venue || '일정'} 정산을 송금했어요. 입금을 확인해 주세요`,
    link: link(club, `#/s/${after.scheduleId}`),
    tag: `fee-${e.params.id}`,
  });
});

// ── 2-2) 일정 채팅 · 늦참 → 그 일정 참가자 ─────────────────────
export const onChatMsg = onDocumentCreated('clubs/{club}/chat/{id}', async (e) => {
  const m = e.data?.data();
  if (!m?.scheduleId || !m.text) return;
  const { club } = e.params;
  const [sSnap, attSnap, tokSnap] = await Promise.all([
    db.doc(`clubs/${club}/schedules/${m.scheduleId}`).get(),
    db.collection(`clubs/${club}/attendance`).where('scheduleId', '==', m.scheduleId).get(),
    clubTokens(club),
  ]);
  const s = sSnap.data();
  if (!s) return;
  const people = new Set(attSnap.docs.map((d) => d.data()).filter((a) => !a.isGuest).map((a) => a.playerId));
  if (s.createdBy) people.add(s.createdBy);
  people.delete(m.playerId);
  const docs = tokSnap.docs.filter((d) => people.has(d.data().playerId) && d.data().prefs?.chat !== false);
  if (!docs.length) return;
  const who = (await db.doc(`clubs/${club}/players/${m.playerId}`).get()).data();
  const name = who?.name || '회원';
  await send(docs, {
    title: `${s.date ? dayText(s.date) + ' ' : ''}${s.venue || '일정'}${m.kind === 'late' ? ' · 늦참' : ' · 채팅'}`,
    body: m.kind === 'late' ? `⏰ ${name}님: ${m.text}` : `${name}: ${String(m.text).slice(0, 120)}`,
    link: link(club, `#/s/${m.scheduleId}`),
    tag: `chat-${m.scheduleId}`,
  });
});

// ── 3) 코트 예약 오픈 ─────────────────────────────────────
const seoulNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day };
};

/** 매월 오픈: 이 사이트를 켠 기기 모두 */
async function monthlyAlert(siteId, soon) {
  const site = BOOKING[siteId];
  const snap = await db.collection('pushTokens').where('prefs.booking', 'array-contains', siteId).get();
  const { m } = seoulNow();
  const next = (m % 12) + 1;
  await send(snap.docs, {
    title: soon ? `${site.short} 코트 ${next}월 예약 10분 전` : `${site.short} 코트 ${next}월 예약 오픈!`,
    body: soon ? `${site.open.time}에 다음 달 예약이 열려요. 미리 로그인해 두세요` : '지금 예약 사이트에서 예약할 수 있어요',
    link: site.url,
    tag: `book-${siteId}`,
    ttl: 600,
  });
}

const cron = (schedule, fn) => onSchedule({ schedule, timeZone: TZ, retryCount: 0 }, fn);
export const goyangSoon = cron('50 21 25 * *', () => monthlyAlert('goyang', true));
export const goyangOpen = cron('0 22 25 * *', () => monthlyAlert('goyang', false));

// ── 4) 카카오 로그인 (v1.39.0~) ─────────────────────────────
//   비밀값(사용자가 터미널로 넣음): KAKAO_REST_KEY · KAKAO_CLIENT_SECRET
//   흐름: 앱 → GET kakaoAuth?redirect=&state= → 카카오 로그인 → 앱 주소?code=&state= 로 돌아옴
//        → 앱이 POST kakaoAuth {code, redirect} → 카카오에 토큰 · 사용자 확인 → 계정 'kakao:번호' 만들고 로그인 표 돌려줌
const KAKAO_REST_KEY = defineSecret('KAKAO_REST_KEY');
const KAKAO_CLIENT_SECRET = defineSecret('KAKAO_CLIENT_SECRET');
// 카카오 개발자 사이트 Redirect URI에도 똑같이 등록해야 함
const REDIRECTS = [SITE, 'http://localhost:8766/'];

export const kakaoAuth = onRequest({ secrets: [KAKAO_REST_KEY, KAKAO_CLIENT_SECRET], cors: ['https://park-cpu.github.io', 'http://localhost:8766'], maxInstances: 5 }, async (req, res) => {
  try {
    if (req.method === 'GET') {
      const redirect = String(req.query.redirect || '');
      if (!REDIRECTS.includes(redirect)) return res.status(400).send('bad redirect');
      const q = new URLSearchParams({ client_id: KAKAO_REST_KEY.value(), redirect_uri: redirect, response_type: 'code', state: String(req.query.state || '').slice(0, 200) });
      return res.redirect(302, 'https://kauth.kakao.com/oauth/authorize?' + q);
    }
    if (req.method !== 'POST') return res.status(405).send('');
    const { code, redirect } = req.body || {};
    if (!code || !REDIRECTS.includes(redirect)) return res.status(400).json({ error: 'bad request' });
    // 1) 인가 코드 → 카카오 토큰
    const t = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
      body: new URLSearchParams({ grant_type: 'authorization_code', client_id: KAKAO_REST_KEY.value(), client_secret: KAKAO_CLIENT_SECRET.value(), redirect_uri: redirect, code: String(code) }),
    }).then((r) => r.json());
    if (!t.access_token) return res.status(401).json({ error: 'kakao token', detail: t.error_code || t.error || '' });
    // 2) 카카오 사용자 정보
    const me = await fetch('https://kapi.kakao.com/v2/user/me', { headers: { Authorization: `Bearer ${t.access_token}` } }).then((r) => r.json());
    if (!me.id) return res.status(401).json({ error: 'kakao user' });
    const prof = me.kakao_account?.profile || me.properties || {};
    const uid = `kakao:${me.id}`;
    const info = { displayName: prof.nickname || '카카오 회원', ...(prof.profile_image_url || prof.profile_image ? { photoURL: prof.profile_image_url || prof.profile_image } : {}) };
    // 3) Firebase 계정 만들기 · 이름 사진 맞추기 → 로그인 표
    const auth = getAuth();
    await auth.updateUser(uid, info).catch(async (e) => {
      if (e.code === 'auth/user-not-found') await auth.createUser({ uid, ...info });
      else throw e;
    });
    const token = await auth.createCustomToken(uid, { provider: 'kakao' });
    return res.json({ token });
  } catch (e) {
    console.error('kakaoAuth', e);
    return res.status(500).json({ error: 'server' });
  }
});
