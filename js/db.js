// ─────────────────────────────────────────────────────────────
// 데이터 저장소 어댑터
//   - Firebase Firestore (운영)  : clubs/{CLUB_ID}/{collection}/{id}
//   - localStorage (체험 모드)  : 이 브라우저에만 저장
// 두 어댑터 모두 같은 인터페이스: start(onChange) / put / remove / batch
// ─────────────────────────────────────────────────────────────
import { FIREBASE_CONFIG } from './config.js';
import { CLUB_ID, clubKey } from './club.js'; // 지금 클럽 (v1.32.0~ 주소 ?c=)

// members = 서비스 계정(구글 등) ↔ 이 클럽 회원 연결 · 가입 신청 (v1.34.0~, 문서 id = 계정 uid)
export const COLLECTIONS = ['players', 'guests', 'schedules', 'attendance', 'matches', 'coinLogs', 'settings', 'items', 'purchases', 'avatars', 'ballLogs', 'rallyScores', 'members', 'bets', 'honors'];

export const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';

// Firebase 앱 · Firestore를 한 번만 만들어 같이 씀 (클럽 데이터 · 로그인 · 서비스 데이터) (v1.34.0~)
// 아이폰에서 Firestore 기기 저장소가 멈추면(다른 창 · 예전 앱이 잡고 있음 등) 첫 화면이 영영 안 뜸 → 3일 동안 메모리 저장소로
const MEM_KEY = 'oc-fs-mem'; // app.js에도 같은 키
const MEM_DAYS = 3;
function memMode() {
  try {
    const t = Number(localStorage.getItem(MEM_KEY));
    return t > 0 && Date.now() - t < MEM_DAYS * 864e5;
  } catch {
    return false;
  }
}
let fbPromise = null;
export function firebase() {
  fbPromise ||= (async () => {
    const [{ initializeApp }, fs] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-firestore.js')]);
    const app = initializeApp(FIREBASE_CONFIG);
    let store;
    try {
      // 이 기기의 저장소(IndexedDB)가 멈춰 앱이 안 뜬 적이 있으면 며칠은 저장소 없이 (v1.48.0~, app.js boot 참고)
      if (memMode()) throw new Error('memory mode');
      store = fs.initializeFirestore(app, {
        localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
      });
    } catch (e) {
      // 사파리 개인정보 보호 모드 등 오프라인 저장소를 못 쓰는 환경
      console.warn('persistent cache unavailable', e);
      store = fs.getFirestore(app);
    }
    return { app, fs, db: store };
  })();
  return fbPromise;
}

class LocalDB {
  constructor() {
    this.mode = 'local';
    this.key = clubKey('offcourt-db-v1');
    this.chan = 'BroadcastChannel' in window ? new BroadcastChannel(this.key) : null;
    this.watchers = new Set(); // 화면에서만 보는 컬렉션 (채팅 등, v1.51.0~)
  }
  read() {
    try {
      return JSON.parse(localStorage.getItem(this.key)) || {};
    } catch {
      return {};
    }
  }
  write(data) {
    localStorage.setItem(this.key, JSON.stringify(data));
    this.chan?.postMessage('changed');
  }
  async start(onChange) {
    this.onChange = onChange;
    const emit = () => {
      const d = this.read();
      for (const c of COLLECTIONS) onChange(c, Object.values(d[c] || {}));
      this.watchers.forEach((w) => w(d));
    };
    if (this.chan) this.chan.onmessage = emit;
    window.addEventListener('storage', (e) => e.key === this.key && emit());
    emit();
  }
  async batch(ops) {
    const d = this.read();
    const touched = new Set();
    for (const op of ops) {
      d[op.col] ||= {};
      if (op.type === 'put') d[op.col][op.doc.id] = op.doc;
      else delete d[op.col][op.id];
      touched.add(op.col);
    }
    this.write(d);
    for (const c of touched) if (COLLECTIONS.includes(c)) this.onChange(c, Object.values(d[c] || {}));
    this.watchers.forEach((w) => w(d));
  }
  // 한 컬렉션에서 field == value 문서만 지켜봄 → 그만 보기 함수 (v1.51.0~ 일정 채팅)
  watch(col, field, value, cb) {
    const w = (d) => cb(Object.values(d[col] || {}).filter((x) => x[field] === value));
    this.watchers.add(w);
    w(this.read());
    return () => this.watchers.delete(w);
  }
  // 최신 문서를 보고 바꿀지 정함 (v1.27.9~). fn(old) → 새 문서 | null(안 바꿈). 바꿨으면 true
  async claim(col, id, fn) {
    const doc = fn(this.read()[col]?.[id]);
    if (!doc) return false;
    await this.batch([{ type: 'put', col, doc }]);
    return true;
  }
  async replaceAll(snapshot) {
    const d = { members: this.read().members || {} };
    for (const c of DATA_COLS) d[c] = Object.fromEntries((snapshot[c] || []).map((x) => [x.id, x]));
    this.write(d);
    for (const c of DATA_COLS) this.onChange(c, snapshot[c] || []);
  }
}

class FirestoreDB {
  constructor() {
    this.mode = 'firebase';
  }
  async start(onChange) {
    const { fs, db: store } = await firebase();
    this.fs = fs;
    this.db = store;
    const first = COLLECTIONS.map(
      (c) =>
        new Promise((resolve, reject) => {
          fs.onSnapshot(
            fs.collection(this.db, 'clubs', CLUB_ID, c),
            (snap) => {
              onChange(c, snap.docs.map((d) => d.data()));
              resolve();
            },
            (err) => {
              console.error(err);
              reject(err);
            }
          );
        })
    );
    await Promise.all(first);
  }
  // 한 컬렉션에서 field == value 문서만 지켜봄 → 그만 보기 함수 (v1.51.0~ 일정 채팅 — 처음에 다 받지 않는 컬렉션)
  watch(col, field, value, cb, onError) {
    const q = this.fs.query(this.fs.collection(this.db, 'clubs', CLUB_ID, col), this.fs.where(field, '==', value));
    return this.fs.onSnapshot(q, (snap) => cb(snap.docs.map((d) => d.data())), (e) => (console.warn('watch', e), onError?.(e)));
  }
  ref(col, id) {
    return this.fs.doc(this.db, 'clubs', CLUB_ID, col, id);
  }
  async batch(ops) {
    const b = this.fs.writeBatch(this.db);
    for (const op of ops) {
      if (op.type === 'put') b.set(this.ref(op.col, op.doc.id), clean(op.doc));
      else b.delete(this.ref(op.col, op.id));
    }
    await b.commit();
  }
  // 여러 기기가 동시에 같은 경기를 시작하지 않게 트랜잭션으로 (v1.27.9~). 오프라인이면 그냥 저장
  //   offline = 트랜잭션이 안 될 때(오프라인 등) 대신 저장할 문서
  async claim(col, id, fn, offline) {
    const ref = this.ref(col, id);
    try {
      return await this.fs.runTransaction(this.db, async (tx) => {
        const snap = await tx.get(ref);
        const doc = fn(snap.exists() ? snap.data() : undefined);
        if (!doc) return false;
        tx.set(ref, clean(doc));
        return true;
      });
    } catch (e) {
      console.warn('claim', e);
      if (!offline) return false;
      await this.batch([{ type: 'put', col, doc: offline }]);
      return true;
    }
  }
  async replaceAll(snapshot) {
    // 기존 문서 삭제 후 백업 내용으로 교체 (500개 단위)
    const ops = [];
    for (const c of DATA_COLS) {
      const snap = await this.fs.getDocs(this.fs.collection(this.db, 'clubs', CLUB_ID, c));
      snap.docs.forEach((d) => ops.push({ type: 'del', col: c, id: d.id }));
      (snapshot[c] || []).forEach((doc) => ops.push({ type: 'put', col: c, doc }));
    }
    for (let i = 0; i < ops.length; i += 450) await this.batch(ops.slice(i, i + 450));
  }
}

// Firestore는 undefined 값을 거부하므로 제거
// 백업 · 복원은 계정 연결(members) 빼고 (복원해도 로그인 연결은 그대로)
const DATA_COLS = COLLECTIONS.filter((c) => c !== 'members');

const clean = (o) => JSON.parse(JSON.stringify(o));

export const db = FIREBASE_CONFIG ? new FirestoreDB() : new LocalDB();

export const put = (col, doc) => db.batch([{ type: 'put', col, doc }]);
export const remove = (col, id) => db.batch([{ type: 'del', col, id }]);
export const batch = (ops) => db.batch(ops);

export const uid = (p = '') =>
  p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
