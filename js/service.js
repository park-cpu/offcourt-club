// ─────────────────────────────────────────────────────────────
// 여러 클럽 서비스 데이터 (v1.34.0~)
//   clubs/{클럽}            클럽 공개 정보 { id, name, sport, region, intro, visibility 'public'|'invite',
//                            admins:[uid], plan 'free'|'pro'|'plus', memberCount, open?, createdAt }
//   clubs/{클럽}/members/{uid}  가입 신청 · 연결 { uid, name, photo, status 'pending'|'approved'|'rejected', playerId?, linkTo?, … }
//   accounts/{uid}          내 계정 { uid, name, photo, clubs:[클럽 id], createdAt }
//   service/config          { operators:[uid] } 서비스 운영자
//   지금 클럽(CLUB_ID) 밖의 데이터도 읽고 써야 해서 db.js(지금 클럽 전용)와 따로 둠
//   체험 모드: 서비스 문서는 localStorage 'oc-svc-v1', 다른 클럽 데이터는 그 클럽의 체험 저장소에
// ─────────────────────────────────────────────────────────────
import { FIREBASE_CONFIG } from './config.js';
import { db as clubDb, firebase, uid as newId } from './db.js';
import { CLUB_ID, HOME_CLUB_ID } from './club.js';

// 서비스 이름 (2026-12-01 사용자 결정 — 바꿀 땐 여기만)
export const SERVICE_NAME = '코트메이트';
export const SERVICE_NAME_EN = 'Courtmate';
// 종목: 지금은 테니스만 출시, 피클볼은 나중에 (배드민턴은 안 함)
export const SPORT_NAMES = { tennis: '테니스', pickleball: '피클볼' };
// 요금제 (베타 — 금액은 운영진 인터뷰 뒤 확정). limit = 회원 수 (null = 제한 없음)
export const PLANS = {
  free: { label: '무료', price: 0, limit: 30 },
  pro: { label: '프로', price: 19900, limit: null },
  // 프로 플러스는 없앰 (v1.36.0, 사용자 결정) — 예전 값 'plus'는 프로로 봄
};
export const planOf = (club) => PLANS[club?.plan === 'plus' ? 'pro' : club?.plan] || PLANS.free;
// 예전부터 쓰던 클럽: 서비스 등록 전에도 이름 + PIN으로 쓰던 곳 (옮기는 기간엔 누구나 쓰기 — firestore.rules와 같게)
export const LEGACY_CLUBS = ['offcourt'];

// ── 문서 읽기 · 쓰기 (경로 'a/b' 또는 'clubs/c/col/id') ──────────
const SVC_KEY = 'oc-svc-v1';
const clubDbKey = (c) => (c === HOME_CLUB_ID ? 'offcourt-db-v1' : `offcourt-db-v1@${c}`);
const readJSON = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k)) || {};
  } catch {
    return {};
  }
};
const split = (path) => path.split('/');

const local = {
  async get(path) {
    const p = split(path);
    if (p.length === 2) return readJSON(SVC_KEY)[p[0]]?.[p[1]] || null;
    return readJSON(clubDbKey(p[1]))[p[2]]?.[p[3]] || null;
  },
  async list(path, where = []) {
    const p = split(path);
    const all = Object.values(p.length === 1 ? readJSON(SVC_KEY)[p[0]] || {} : readJSON(clubDbKey(p[1]))[p[2]] || {});
    return all.filter((d) => where.every(([k, op, v]) => (op === '==' ? d[k] === v : op === '>=' ? d[k] >= v : op === '<=' ? d[k] <= v : true)));
  },
  async count(path, where = []) {
    return (await local.list(path, where)).length;
  },
  async batch(ops) {
    const svc = readJSON(SVC_KEY);
    const clubs = {};
    const mine = []; // 지금 클럽 데이터는 앱 저장소로 (화면이 바로 바뀌게)
    for (const op of ops) {
      const p = split(op.path);
      if (p.length === 4 && p[1] === CLUB_ID) {
        mine.push(op.type === 'del' ? { type: 'del', col: p[2], id: p[3] } : { type: 'put', col: p[2], doc: op.merge ? { ...((await local.get(op.path)) || {}), ...op.data } : op.data });
        continue;
      }
      let bucket;
      if (p.length === 2) bucket = svc[p[0]] ||= {};
      else bucket = ((clubs[p[1]] ||= readJSON(clubDbKey(p[1])))[p[2]] ||= {});
      const key = p[p.length - 1];
      if (op.type === 'del') delete bucket[key];
      else bucket[key] = op.merge ? { ...(bucket[key] || {}), ...op.data } : op.data;
    }
    localStorage.setItem(SVC_KEY, JSON.stringify(svc));
    for (const [c, d] of Object.entries(clubs)) localStorage.setItem(clubDbKey(c), JSON.stringify(d));
    if (mine.length) await clubDb.batch(mine);
  },
};

const remote = {
  async get(path) {
    const { fs, db } = await firebase();
    const snap = await fs.getDoc(fs.doc(db, path));
    return snap.exists() ? snap.data() : null;
  },
  async list(path, where = []) {
    const { fs, db } = await firebase();
    const q = fs.query(fs.collection(db, path), ...where.map(([k, op, v]) => fs.where(k, op, v)));
    return (await fs.getDocs(q)).docs.map((d) => d.data());
  },
  // 개수만 세기 (문서를 내려받지 않음 — 1,000개당 읽기 1회 비용)
  async count(path, where = []) {
    const { fs, db } = await firebase();
    const q = fs.query(fs.collection(db, path), ...where.map(([k, op, v]) => fs.where(k, op, v)));
    return (await fs.getCountFromServer(q)).data().count;
  },
  async batch(ops) {
    const { fs, db } = await firebase();
    const b = fs.writeBatch(db);
    for (const op of ops) {
      const ref = fs.doc(db, op.path);
      if (op.type === 'del') b.delete(ref);
      else b.set(ref, JSON.parse(JSON.stringify(op.data)), op.merge ? { merge: true } : undefined);
    }
    await b.commit();
  },
};

const S = FIREBASE_CONFIG ? remote : local;
export const sget = (path) => S.get(path);
export const slist = (path, where) => S.list(path, where);
export const sbatch = (ops) => S.batch(ops);
export const scount = (path, where) => S.count(path, where);
const put = (path, data, merge = false) => ({ type: 'put', path, data, merge });

// 권한 오류를 쉬운 말로
export const niceError = (e) =>
  /permission|insufficient/i.test(String(e?.code || e?.message || e)) ? '권한이 없어요. 서버 보안 규칙이 아직 바뀌지 않았거나 이 클럽 관리자가 아니에요' : String(e?.message || e);

// ── 내 계정 ─────────────────────────────────────────────
// 서버 응답이 오래 걸리면(휴대폰 · 약한 신호) 끝없이 기다리지 않고 멈춤 (v1.47.10~)
//   → 화면은 '불러오는 중…' 대신 이 기기에 기억한 목록 · 다시 시도 버튼을 보여 줌
const SLOW_MS = 8000;
const timeoutError = () => Object.assign(new Error('서버 응답이 늦어요. 잠시 뒤 다시 시도해 주세요'), { code: 'timeout' });
export const isTimeout = (e) => e?.code === 'timeout';
const withTimeout = (p, ms = SLOW_MS) => {
  let t;
  return Promise.race([p, new Promise((_, no) => (t = setTimeout(() => no(timeoutError()), ms)))]).finally(() => clearTimeout(t));
};
// 읽기: 권한 없음 등은 null, 늦으면 timeout 오류 (늦은 걸 '없음'으로 잘못 보지 않게)
const tget = (path) => withTimeout(sget(path)).catch((e) => (isTimeout(e) ? Promise.reject(e) : null));

export async function loadAccount(user) {
  if (!user) return null;
  // v1.47.10~ 읽기에 실패하면 새 계정 문서로 덮어쓰지 않음 (예전엔 내 클럽 목록이 비워질 수 있었음)
  const acc = await withTimeout(sget(`accounts/${user.uid}`));
  if (acc) return acc;
  const fresh = { uid: user.uid, name: user.name, photo: user.photo || '', clubs: [], createdAt: Date.now() };
  await sbatch([put(`accounts/${user.uid}`, fresh)]).catch((e) => console.warn('account', e));
  return fresh;
}
const addClub = (acc, clubId) => put(`accounts/${acc.uid}`, { ...acc, clubs: [...new Set([...(acc.clubs || []), clubId])] });
const dropClub = (acc, clubId) => put(`accounts/${acc.uid}`, { ...acc, clubs: (acc.clubs || []).filter((c) => c !== clubId) });
// 저장한 뒤 화면이 쓰는 계정 객체도 같이 바꿈
const noteClub = (acc, clubId, on) => acc && (acc.clubs = on ? [...new Set([...(acc.clubs || []), clubId])] : (acc.clubs || []).filter((c) => c !== clubId));

/** 내 클럽들: [{ id, club(공개 정보 | null), member(가입 상태 | null) }] */
export async function myClubs(user, acc) {
  const ids = acc?.clubs || [];
  const list = await Promise.all(
    ids.map(async (id) => {
      const [club, member] = await Promise.all([tget(`clubs/${id}`), tget(`clubs/${id}/members/${user.uid}`)]);
      // 공개 정보가 아직 없는 예전 클럽은 클럽 설정에서 이름만
      const name = club?.name || (await tget(`clubs/${id}/settings/main`))?.clubName || id;
      return { id, club, member, name };
    })
  );
  saveMyClubs(user.uid, list);
  return list;
}
// 내 클럽 목록을 이 기기에 기억 (v1.47.10~) — 다음에 열 때 바로 보여 주고 뒤에서 새로 읽음
const myClubsKey = (uid) => 'oc-myclubs:' + uid;
function saveMyClubs(uid, list) {
  try {
    const slim = list.map((c) => ({ id: c.id, name: c.name, club: c.club && { sport: c.club.sport, region: c.club.region }, member: c.member && { status: c.member.status } }));
    localStorage.setItem(myClubsKey(uid), JSON.stringify(slim));
  } catch {}
}
export function cachedMyClubs(uid) {
  try {
    return JSON.parse(localStorage.getItem(myClubsKey(uid))) || null;
  } catch {
    return null;
  }
}

// ── 클럽 찾기 ─────────────────────────────────────────────
export const publicClubs = () => slist('clubs', [['visibility', '==', 'public']]);
export const getClub = (id) => sget(`clubs/${id}`);

/** 클럽 코드 · 초대 링크에서 클럽 id 꺼내기 */
export function clubIdFrom(text) {
  const t = String(text || '').trim();
  const m = t.match(/[?&]c=([a-z0-9-]+)/i);
  const id = (m ? m[1] : t).toLowerCase();
  return /^[a-z0-9][a-z0-9-]{1,29}$/.test(id) ? id : null;
}

// ── 가입 신청 ─────────────────────────────────────────────
export async function applyJoin(user, acc, clubId, info) {
  const doc = { id: user.uid, uid: user.uid, name: info.name, photo: user.photo || '', gender: info.gender, ntrp: info.ntrp, since: info.since || '', msg: info.msg || '', status: 'pending', at: Date.now() };
  if (info.linkTo) doc.linkTo = info.linkTo;
  await sbatch([put(`clubs/${clubId}/members/${user.uid}`, doc), addClub(acc, clubId)]);
  noteClub(acc, clubId, true);
}
export async function cancelJoin(user, acc, clubId) {
  await sbatch([{ type: 'del', path: `clubs/${clubId}/members/${user.uid}` }, dropClub(acc, clubId)]);
  noteClub(acc, clubId, false);
}
/** 이미 연결된 클럽을 내 목록에 넣기 (예전 회원이 PIN으로 연결했을 때) */
export const rememberClub = async (acc, clubId) => {
  if (!acc || (acc.clubs || []).includes(clubId)) return;
  await sbatch([addClub(acc, clubId)]);
  noteClub(acc, clubId, true);
};

// ── 새 클럽 만들기 ─────────────────────────────────────────
const newClubId = () => 'c' + Math.random().toString(36).slice(2, 8);
export async function createClub(user, acc, f) {
  let id = newClubId();
  for (let i = 0; i < 3 && (await sget(`clubs/${id}`).catch(() => null)); i++) id = newClubId();
  const pid = newId('p_');
  const now = Date.now();
  const y = new Date().getFullYear();
  const half = new Date().getMonth() < 6;
  await sbatch([
    put(`clubs/${id}`, { id, name: f.name, sport: 'tennis', region: f.region || '', intro: f.intro || '', visibility: f.visibility || 'public', admins: [user.uid], plan: 'free', memberCount: 1, createdAt: now, by: user.uid }),
    put(`clubs/${id}/settings/main`, { id: 'main', clubName: f.name, sport: 'tennis', adminId: pid, seasons: [{ id: newId('season_'), name: `${y} S${half ? 1 : 2}`, start: half ? `${y}-01-01` : `${y}-07-01`, end: half ? `${y}-06-30` : `${y}-12-31` }] }),
    put(`clubs/${id}/players/${pid}`, { id: pid, name: f.me.name, gender: f.me.gender, ntrp: f.me.ntrp, since: f.me.since || '', active: true, createdAt: now, uid: user.uid }),
    put(`clubs/${id}/members/${user.uid}`, { id: user.uid, uid: user.uid, name: f.me.name, photo: user.photo || '', status: 'approved', role: 'admin', playerId: pid, at: now }),
    addClub(acc, id),
  ]);
  noteClub(acc, id, true);
  return id;
}

// ── 내 일정 모아보기 ───────────────────────────────────────
/** 여러 클럽의 [from, to] 일정 → [{ clubId, clubName, s }] 날짜 · 시간순 */
export async function schedulesOf(clubs, from, to) {
  const lists = await Promise.all(
    clubs.map(async (c) => {
      const rows = await slist(`clubs/${c.id}/schedules`, [['date', '>=', from], ['date', '<=', to]]).catch(() => []);
      return rows.map((s) => ({ clubId: c.id, clubName: c.name, s }));
    })
  );
  return lists.flat().sort((a, b) => (a.s.date + a.s.start).localeCompare(b.s.date + b.s.start));
}

// ── 서비스 운영자 ─────────────────────────────────────────
export const serviceConfig = () => sget('service/config').catch(() => null);
export const isOperatorOf = (cfg, user) => !!user && (cfg?.operators || []).includes(user.uid);
/** 운영자가 아직 없을 때 처음 한 번: 나를 운영자로 (규칙이 처음 한 번만 허용) */
export const claimOperator = (user) => sbatch([put('service/config', { operators: [user.uid], at: Date.now() })]);
export const allClubs = () => slist('clubs');
export const setClubFields = (id, fields) => sbatch([put(`clubs/${id}`, fields, true)]);

/** 지금 클럽으로 들어가기 (클럽은 주소 ?c= 로 정해져서 다시 불러옴) */
/** 이 앱 창에서 클럽을 골랐는지 (v1.42.0~ 클럽 2개 이상인 계정은 앱을 열 때마다 클럽 고르기부터) */
export const PICKED_KEY = 'oc-club-picked';
export function enterClub(id, hash = '#/') {
  try {
    sessionStorage.setItem(PICKED_KEY, '1');
  } catch {}
  location.href = `${location.pathname}?c=${encodeURIComponent(id)}${hash}`;
}
export const putOp = put;

// ── 운영자: 클럽별 활동 (v1.38.0~) ────────────────────────
//   개수 세기만 써서 싸게: 클럽당 읽기 약 12회 (회원 · 4주 일정 · 4주 참가 신청 · 주별 경기 8주 · 마지막 일정)
//   경기 수는 날짜로만 셈 (대기 중 대진표 포함될 수 있음 — 끝난 일정은 cleanQueue가 지움)
const ymdOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const ACT_WEEKS = 8;
/** 이번 주 월요일부터 거꾸로 n주: [{from, to}] (오래된 주 → 이번 주) */
export function weekRanges(n = ACT_WEEKS, now = new Date()) {
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: n }, (_, i) => {
    const a = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() - 7 * (n - 1 - i));
    const b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6);
    return { from: ymdOf(a), to: ymdOf(b) };
  });
}
export async function clubActivity(clubId) {
  const base = `clubs/${clubId}`;
  const weeks = weekRanges();
  const today = ymdOf(new Date());
  const from4 = weeks[ACT_WEEKS - 4].from;
  const c = (col, where) => scount(`${base}/${col}`, where).catch(() => null);
  const [members, sched4, att4, matches, lastRows] = await Promise.all([
    c('players', [['active', '==', true]]),
    c('schedules', [['date', '>=', from4], ['date', '<=', weeks[ACT_WEEKS - 1].to]]),
    c('attendance', [['date', '>=', from4], ['date', '<=', today]]),
    Promise.all(weeks.map((w) => c('matches', [['date', '>=', w.from], ['date', '<=', w.to]]))),
    lastSchedule(clubId, today),
  ]);
  return { members, sched4, att4, matches, weeks, last: lastRows };
}
/** 오늘까지 가장 최근 일정 날짜 */
async function lastSchedule(clubId, today) {
  const path = `clubs/${clubId}/schedules`;
  if (!FIREBASE_CONFIG) {
    const rows = await local.list(path, [['date', '<=', today]]);
    return rows.map((r) => r.date).sort().pop() || null;
  }
  const { fs, db } = await firebase();
  const snap = await fs.getDocs(fs.query(fs.collection(db, path), fs.where('date', '<=', today), fs.orderBy('date', 'desc'), fs.limit(1))).catch(() => null);
  return snap?.docs[0]?.data().date || null;
}
/** 활동 상태: 'hot' 최근 2주 경기 있음 · 'ok' 4주 안 일정 있음 · 'quiet' 4주 동안 없음 · 'new' 만든 지 2주 안 */
export function activityLevel(act, club) {
  if (!act) return null;
  const m = act.matches || [];
  if ((m[m.length - 1] || 0) + (m[m.length - 2] || 0) > 0) return 'hot';
  if (act.sched4 > 0) return 'ok';
  if (club?.createdAt && Date.now() - club.createdAt < 14 * 86400000) return 'new';
  return 'quiet';
}
export const ACT_LABEL = { hot: '활발', ok: '보통', quiet: '멈춤', new: '새 클럽' };
