// ─────────────────────────────────────────────────────────────
// 코트메이트 서버 기능 (v1.36.0~) — 푸시 알림 보내기
//   배포: 이 폴더 위(프로젝트 폴더)에서  npx firebase-tools deploy --only functions
//   알림 받을 기기 = pushTokens/{id} { token, clubId, playerId, uid?, admin, prefs{schedule, join, booking[]} }
//   1) 새 일정        clubs/{c}/schedules 생성 → 그 클럽에서 '새 일정' 켠 기기 (등록한 사람 빼고)
//   2) 가입 신청      clubs/{c}/members  pending → 그 클럽 관리자 기기
//      가입 승인      pending → approved   → 신청한 계정(uid)의 기기
//   3) 코트 예약 오픈  고양 매월 25일 21:50 · 22:00, 파주 매일 06:50 (우리 일정 날짜가 열리는 날만)
//   ⚠️ 예약 사이트 규칙은 앱의 js/booking.js와 같게 (여기는 복사본)
// ─────────────────────────────────────────────────────────────
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';

initializeApp();
setGlobalOptions({ region: 'asia-northeast3', maxInstances: 5 });
const db = getFirestore();
const SITE = 'https://park-cpu.github.io/offcourt-club/';
const LEGACY = ['offcourt'];
const TZ = 'Asia/Seoul';

const link = (club, hash) => `${SITE}${LEGACY.includes(club) ? '' : `?c=${encodeURIComponent(club)}`}${hash}`;

// 예약 사이트 (js/booking.js 복사본)
const BOOKING = {
  goyang: { short: '고양', url: 'https://www.gytennis.or.kr/daily', open: { type: 'monthly', day: 25, time: '22:00' } },
  paju: { short: '파주', url: 'https://www.pjtennis.or.kr/daily', open: { type: 'rolling', days: 7, time: '07:00' } },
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

// ── 3) 코트 예약 오픈 ─────────────────────────────────────
const seoulNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day };
};
const ymd = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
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

/** 매일 오픈: 오늘 열리는 날짜에 우리 클럽 일정이 있고, 그 경기장이 이 사이트일 때만 */
async function rollingAlert(siteId) {
  const site = BOOKING[siteId];
  const { y, m, d } = seoulNow();
  const target = ymd(y, m, d + site.open.days);
  const snap = await db.collection('pushTokens').where('prefs.booking', 'array-contains', siteId).get();
  const byClub = new Map();
  snap.docs.forEach((doc) => {
    const c = doc.data().clubId;
    if (!byClub.has(c)) byClub.set(c, []);
    byClub.get(c).push(doc);
  });
  for (const [club, docs] of byClub) {
    const [sch, set] = await Promise.all([db.collection(`clubs/${club}/schedules`).where('date', '==', target).get(), db.doc(`clubs/${club}/settings/main`).get()]);
    const venues = set.data()?.venues || [];
    const hit = sch.docs.map((x) => x.data()).find((s) => venues.find((v) => v.name === s.venue)?.booking?.site === siteId);
    if (!hit) continue;
    await send(docs, {
      title: `${site.short} 코트 예약 ${site.open.time} 오픈`,
      body: `${dayText(target)} ${hit.start || ''} ${hit.venue} 일정 날짜 예약이 곧 열려요`,
      link: site.url,
      tag: `book-${siteId}-${target}`,
      ttl: 600,
    });
  }
}

const cron = (schedule, fn) => onSchedule({ schedule, timeZone: TZ, retryCount: 0 }, fn);
export const goyangSoon = cron('50 21 25 * *', () => monthlyAlert('goyang', true));
export const goyangOpen = cron('0 22 25 * *', () => monthlyAlert('goyang', false));
export const pajuSoon = cron('50 6 * * *', () => rollingAlert('paju'));
