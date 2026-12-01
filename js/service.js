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
const put = (path, data, merge = false) => ({ type: 'put', path, data, merge });

// 권한 오류를 쉬운 말로
export const niceError = (e) =>
  /permission|insufficient/i.test(String(e?.code || e?.message || e)) ? '권한이 없어요. 서버 보안 규칙이 아직 바뀌지 않았거나 이 클럽 관리자가 아니에요' : String(e?.message || e);

// ── 내 계정 ─────────────────────────────────────────────
export async function loadAccount(user) {
  if (!user) return null;
  const acc = await sget(`accounts/${user.uid}`).catch(() => null);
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
  return Promise.all(
    ids.map(async (id) => {
      const [club, member] = await Promise.all([sget(`clubs/${id}`).catch(() => null), sget(`clubs/${id}/members/${user.uid}`).catch(() => null)]);
      // 공개 정보가 아직 없는 예전 클럽은 클럽 설정에서 이름만
      const name = club?.name || (await sget(`clubs/${id}/settings/main`).catch(() => null))?.clubName || id;
      return { id, club, member, name };
    })
  );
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
export function enterClub(id, hash = '#/') {
  location.href = `${location.pathname}?c=${encodeURIComponent(id)}${hash}`;
}
export const putOp = put;
