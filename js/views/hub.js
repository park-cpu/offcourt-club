// ─────────────────────────────────────────────────────────────
// 서비스 화면 '내 클럽' (v1.34.0~ 여러 클럽 서비스 3 · 4단계)
//   #/hub        내 계정 · 내 클럽(바꾸기) · 클럽 찾기 · 만들기 (이번 주 내 일정은 v1.43.0~ 일정 탭 '내 일정 모아보기')
//   #/hub/find   클럽 검색(검색 공개 클럽) · 초대 링크/코드 → 클럽 정보 → 가입 신청
//   #/hub/new    새 클럽 만들기 (만든 사람 = 관리자, 종목은 지금 테니스만)
//   #/hub/ops    서비스 운영자: 모든 클럽 · 요금제
//   지금 클럽(?c=)과 상관없이 서비스 데이터(js/service.js)를 읽음
// ─────────────────────────────────────────────────────────────
import { h, sheet, toast, field, confirmSheet, levelInput, levelLabel } from '../ui.js';
import { itemsAdmin } from './admin-items.js';
import { customItems } from '../store.js';
import { today, weekStart, addDays, fmtDate, session, state, me, clubName, attendanceOf } from '../store.js';
import { authUser, authReady, isDemoAuth, signOutAccount, providerName } from '../auth.js';
import { account, accountFailed, retryAccount, logoutAll } from '../account.js';
import { SERVICE_NAME, SERVICE_NAME_EN, SPORT_NAMES, PLANS, planOf, myClubs, publicClubs, getClub, clubIdFrom, createClub, cancelJoin, serviceConfig, isOperatorOf, claimOperator, allClubs, setClubFields, enterClub, niceError, sget, slist, cachedMyClubs, isTimeout, clubActivity, activityLevel, ACT_LABEL } from '../service.js';
import { CLUB_ID } from '../club.js';
import { sport } from '../sport.js';
import { accountLoginBlock, applySheet } from './join.js';
import { backLink, pageHead, genderPicker } from './common.js';
import { weekTabs } from './schedule.js';

const rerender = () => window.dispatchEvent(new Event('rerender'));

// 화면이 자주 다시 그려져도 서버를 매번 읽지 않게 잠깐 기억
const cache = new Map();
function load(key, fn, maxAge = 30000) {
  const c = cache.get(key);
  if (c && Date.now() - c.at < maxAge) return c;
  const entry = { at: Date.now(), data: undefined, error: null };
  cache.set(key, entry);
  fn()
    .then((d) => (entry.data = d))
    .catch((e) => ((entry.error = e), console.warn(key, e)))
    .finally(rerender);
  return entry;
}
const forget = () => cache.clear();
const loading = () => h('p', { class: 'muted small' }, '불러오는 중…');

// ── 홈 로고 옆 ▾ 클럽 바꾸기 (v1.46.0~) — 계정 로그인한 사람만 ─────────
export function clubSwitcher(mark) {
  if (!authUser()) return mark;
  const caret = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  caret.setAttribute('viewBox', '0 0 24 24');
  caret.setAttribute('class', 'club-caret');
  caret.setAttribute('aria-hidden', 'true');
  caret.innerHTML = '<path d="M6 9l6 6 6-6"/>';
  return h('button', { type: 'button', class: 'club-switch', onclick: switchSheet, 'aria-label': '클럽 바꾸기' }, mark, caret);
}

function switchSheet() {
  const u = authUser();
  const acc = account();
  sheet('클럽 바꾸기', (close) => {
    const box = h('div', { class: 'rank-list' }, loading());
    myClubs(u, acc)
      .then((list) => {
        const rows = list.filter((c) => c.member?.status === 'approved' || c.id === CLUB_ID);
        box.replaceChildren(
          ...(rows.length
            ? rows.map((c) =>
                h(
                  'button',
                  { class: 'rank-row' + (c.id === CLUB_ID ? ' on' : ''), onclick: () => (c.id === CLUB_ID ? close() : enterClub(c.id)) },
                  h('span', { class: 'rank-main' }, h('strong', {}, c.name), h('small', {}, [SPORT_NAMES[c.club?.sport || 'tennis'], c.club?.region].filter(Boolean).join(' · '))),
                  h('span', { class: c.id === CLUB_ID ? 'chip-status approved' : 'muted' }, c.id === CLUB_ID ? '지금 클럽' : '›')
                )
              )
            : [h('p', { class: 'muted small' }, '가입한 클럽이 없어요.')])
        );
      })
      .catch((e) => box.replaceChildren(h('p', { class: 'muted small' }, niceError(e))));
    return h('div', { class: 'stack' }, box, h('div', { class: 'row gap' }, h('a', { class: 'btn ghost grow', href: '#/hub/find', onclick: close }, '클럽 찾기'), h('a', { class: 'btn ghost grow', href: '#/hub', onclick: close }, '내 클럽 관리')));
  });
}

const STATUS = { pending: '승인 대기', approved: '회원', rejected: '거절됨', replaced: '다른 계정 사용 중' };

export function hubView(sub, sub2, { main = false } = {}) {
  if (sub === 'find') return findView();
  if (sub === 'new') return newView();
  if (sub === 'ops') return opsView(sub2);
  return homeHub(main);
}

// ── 내 클럽 ─────────────────────────────────────────────
function homeHub(main = false) {
  const u = authUser();
  // main = 그냥 사이트로 온 로그인한 사람의 첫 화면 (v1.41.1~) — 클럽 화면으로 돌아갈 '내 정보' 링크 없음
  // 제목은 '내 클럽' (v1.44.0~), 로그인 전 소개만 서비스 이름
  const head = [!main && backLink('#/me', '내 정보'), pageHead(u ? '내 클럽' : SERVICE_NAME, SERVICE_NAME_EN)].filter(Boolean);
  if (!authReady()) return h('div', { class: 'page' }, ...head, loading());
  if (!u)
    return h(
      'div',
      { class: 'page' },
      ...head,
      h(
        'section',
        { class: 'block stack' },
        h('h2', {}, '테니스 클럽 운영, 계정 하나로'),
        h('ul', { class: 'hub-points' }, h('li', {}, '가입한 모든 클럽의 이번 주 일정을 한 번에'), h('li', {}, '클럽을 찾아 가입 신청 · 관리자 승인'), h('li', {}, '코트 예약 오픈 알림 (고양 · 파주)'), h('li', {}, '우리 클럽 만들기 (베타 기간 모든 기능 무료)')),
        accountLoginBlock(() => (forget(), rerender()))
      )
    );

  const acc = account();
  const clubs = acc ? load('clubs:' + u.uid + ':' + (acc.clubs || []).join(','), () => myClubs(u, acc)) : { data: undefined, error: accountFailed() };
  // v1.47.10~ 서버를 기다리는 동안 · 못 읽었을 때는 이 기기에 기억한 목록을 먼저 보여 줌 (끝없는 '불러오는 중…' 없게)
  const saved = clubs.data === undefined ? cachedMyClubs(u.uid) : null;
  const list = clubs.data ?? (saved?.length ? saved : clubs.error ? [] : undefined);
  const failed = clubs.data === undefined && !!clubs.error;
  const retry = () => {
    forget();
    if (!acc) retryAccount();
    rerender();
  };
  const joined = (list || []).filter((c) => c.member?.status === 'approved');
  const cfg = load('cfg', serviceConfig, 300000);

  const page = h(
    'div',
    { class: 'page' },
    ...head,
    h(
      'section',
      { class: 'block hub-me' },
      u.photo ? h('img', { src: u.photo, alt: '', class: 'hub-photo', referrerPolicy: 'no-referrer' }) : h('span', { class: 'hub-photo blank' }, (u.name || '?').slice(0, 1)),
      h('span', { class: 'grow' }, h('strong', {}, u.name || '내 계정'), h('small', { class: 'muted' }, `${providerName(u)} 계정`)),
      h('button', { class: 'btn small ghost', onclick: async () => { if (await confirmSheet('로그아웃', '이 기기에서 로그아웃할까요? 클럽 로그인도 같이 풀려요.', '로그아웃')) logoutAll(); } }, '로그아웃')
    ),
    // 내 클럽
    h(
      'section',
      { class: 'block stack hub-clubs' },
      h('h2', {}, main && joined.length >= 2 ? '어느 클럽으로 들어갈까요?' : '내 클럽'),
      failed && h('div', { class: 'row gap hub-retry' }, h('p', { class: 'muted small grow' }, isTimeout(clubs.error) || !acc ? '서버 응답이 늦어요. ' + (saved?.length ? '지난번 목록을 보여 드려요.' : '') : niceError(clubs.error)), h('button', { class: 'btn small ghost', onclick: retry }, '다시 시도')),
      list === undefined
        ? loading()
        : failed && !list.length
        ? null
        : !list.length
        ? h('p', { class: 'muted small' }, '아직 가입한 클럽이 없어요. 클럽을 찾거나 새로 만들어 보세요.')
        : h(
            'div',
            { class: 'rank-list' },
            list.map((c) =>
              h(
                'div',
                { class: 'rank-row hub-club' + (!main && c.id === CLUB_ID ? ' on' : '') },
                h('button', { class: 'rank-main', onclick: () => enterClub(c.id) }, h('strong', {}, c.name), h('small', {}, [SPORT_NAMES[c.club?.sport || 'tennis'], c.club?.region, !main && c.id === CLUB_ID && '지금 보는 클럽'].filter(Boolean).join(' · '))),
                // 승인된 클럽은 줄을 누르면 들어감 (v1.46.0~ '들어가기' 버튼 없앰)
                c.member?.status === 'approved'
                  ? !main && c.id === CLUB_ID ? null : h('span', { class: 'muted' }, '›')
                  : h('span', { class: 'chip-status ' + (c.member?.status || 'none') }, STATUS[c.member?.status] || '연결 필요'),
                c.member?.status === 'pending' && h('button', { class: 'btn small ghost danger', onclick: async () => { if (!(await confirmSheet('신청 취소', `${c.name} 가입 신청을 취소할까요?`, '취소하기', true))) return; try { await cancelJoin(u, acc, c.id); forget(); rerender(); } catch (e) { toast(niceError(e)); } } }, '취소')
              )
            )
          ),
      h('div', { class: 'row gap' }, h('a', { class: 'btn ghost grow', href: '#/hub/find' }, '클럽 찾기'), h('a', { class: 'btn primary grow', href: '#/hub/new' }, '클럽 만들기'))
    ),
    cfg.data !== undefined && (isOperatorOf(cfg.data, u) || !cfg.data?.operators?.length) && h('nav', { class: 'menu' }, h('a', { class: 'link-row', href: '#/hub/ops' }, h('span', {}, '서비스 운영자 화면'), h('span', { class: 'muted' }, '›')))
  );
  return page;
}

// ── 클럽 찾기 ─────────────────────────────────────────────
let query = '';
const FIND_MAX = 20;
function findView() {
  const u = authUser();
  const res = load('public', publicClubs, 60000);
  const listBox = h('section', { class: 'block stack' });
  const draw = () => {
    // v1.58.1~ 사용자 지정: 처음엔 목록을 보여 주지 않고, 검색한 클럽만 (클럽이 많아져도 맞게). 결과는 최대 FIND_MAX개
    const q = query.trim().toLowerCase().replace(/\s+/g, ' ');
    const words = q.split(' ').filter(Boolean);
    const all = (res.data || []).filter((c) => words.length && words.every((w) => `${c.name} ${c.region || ''} ${c.intro || ''}`.toLowerCase().includes(w)));
    // 이름이 검색어로 시작하는 클럽 → 이름에 들어간 클럽 → 지역 · 소개에만 들어간 클럽, 같으면 회원 많은 순
    const score = (c) => { const n = (c.name || '').toLowerCase(); return n.startsWith(q) ? 0 : n.includes(q) ? 1 : 2; };
    const rows = all.sort((a, b) => score(a) - score(b) || (b.memberCount || 0) - (a.memberCount || 0)).slice(0, FIND_MAX);
    listBox.hidden = !words.length;
    if (!words.length) return listBox.replaceChildren();
    listBox.replaceChildren(
      res.data === undefined
        ? loading()
        : res.error
        ? h('p', { class: 'muted small' }, niceError(res.error))
        : !rows.length
        ? h('p', { class: 'muted small' }, '찾는 클럽이 없어요. 이름을 다시 확인하거나, 초대 전용 클럽은 초대 링크로 들어가요.')
        : h('div', { class: 'rank-list' }, all.length > FIND_MAX && h('p', { class: 'muted small' }, `${all.length}개 중 ${FIND_MAX}개만 보여요. 이름을 더 적어 보세요.`), rows.map((c) => h('button', { class: 'rank-row', onclick: () => clubSheet(c) }, h('span', { class: 'rank-main' }, h('strong', {}, c.name), h('small', {}, [SPORT_NAMES[c.sport || 'tennis'], c.region, `${c.memberCount || 0}명`].filter(Boolean).join(' · '))), h('span', { class: 'sp' }, '›'))))
    );
  };
  draw();
  const input = h('input', { class: 'input', type: 'search', value: query, placeholder: '클럽 이름이나 지역으로 검색', enterkeyhint: 'search', oninput: (e) => { query = e.target.value; draw(); } });
  const code = h('input', { class: 'input', placeholder: '초대 링크나 클럽 코드 붙여 넣기' });
  return h(
    'div',
    { class: 'page' },
    backLink('#/hub', '내 클럽'),
    pageHead('클럽 찾기', 'Find'),
    h('div', { class: 'sticky-bar' }, input),
    h('p', { class: 'muted small find-hint' }, '들어갈 클럽 이름을 검색하세요. 공개된 클럽만 나와요.'),
    !u && h('p', { class: 'warn' }, '가입 신청은 계정으로 로그인한 뒤에 할 수 있어요.'),
    listBox,
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '초대받았어요'),
      code,
      h('button', { class: 'btn ghost block', onclick: async () => { const id = clubIdFrom(code.value); if (!id) return toast('링크나 코드를 확인해 주세요'); const c = await getClub(id).catch(() => null); if (!c) return toast('그런 클럽을 찾지 못했어요'); clubSheet(c); } }, '찾기')
    )
  );
}

async function clubSheet(c) {
  const u = authUser();
  const m = u ? await sget(`clubs/${c.id}/members/${u.uid}`).catch(() => null) : null;
  sheet(c.name, (close) =>
    h(
      'div',
      { class: 'stack' },
      h('dl', { class: 'kv' }, h('dt', {}, '종목'), h('dd', {}, SPORT_NAMES[c.sport || 'tennis']), h('dt', {}, '지역'), h('dd', {}, c.region || '-'), h('dt', {}, '회원'), h('dd', {}, `${c.memberCount || 0}명`)),
      c.intro && h('p', { class: 'pre' }, c.intro),
      h('button', { class: 'btn ghost block', onclick: () => enterClub(c.id) }, '클럽 둘러보기 (일정 공개)'),
      !u
        ? h('p', { class: 'muted small center' }, '가입 신청은 계정 로그인 뒤에 할 수 있어요')
        : m?.status === 'approved'
        ? h('button', { class: 'btn primary block', onclick: () => enterClub(c.id) }, '들어가기 (이미 회원)')
        : m?.status === 'pending'
        ? h('p', { class: 'muted small center' }, '가입 신청을 보냈어요 · 승인 대기 중')
        : h('button', { class: 'btn primary block', onclick: () => { close(); applySheet({ id: c.id, name: c.name, onDone: forget }); } }, m?.status === 'rejected' ? '다시 가입 신청' : '가입 신청')
    )
  );
}

// ── 새 클럽 만들기 ─────────────────────────────────────────
function newView() {
  const u = authUser();
  const head = [backLink('#/hub', '내 클럽'), pageHead('클럽 만들기', 'New Club')];
  if (!u) return h('div', { class: 'page' }, ...head, h('section', { class: 'block stack' }, h('p', {}, '클럽을 만들려면 먼저 계정으로 로그인해 주세요.'), accountLoginBlock(rerender)));
  const name = h('input', { class: 'input', maxLength: 20, placeholder: '예) 일산 선데이 테니스' });
  const region = h('input', { class: 'input', maxLength: 20, placeholder: '예) 고양시 일산' });
  const intro = h('textarea', { class: 'input', rows: 3, maxLength: 200, placeholder: '모임 요일 · 시간 · 코트 · 분위기' });
  let vis = 'public';
  const visBox = h('div');
  const drawVis = () => visBox.replaceChildren(h('div', { class: 'seg small' }, [['public', '검색 공개'], ['invite', '초대 전용']].map(([k, l]) => h('button', { type: 'button', class: vis === k ? 'on' : '', onclick: () => { vis = k; drawVis(); } }, l))));
  drawVis();
  const myName = h('input', { class: 'input', maxLength: 12, value: u.name || '', placeholder: '클럽에서 쓸 이름' });
  const gender = genderPicker('');
  const level = levelInput();
  const since = h('input', { class: 'input', type: 'month' });
  let busy = false;
  const ok = async () => {
    if (busy) return;
    if (!name.value.trim()) return toast('클럽 이름을 입력해 주세요');
    if (!myName.value.trim()) return toast('내 이름을 입력해 주세요');
    if (!gender.value()) return toast('성별을 선택해 주세요');
    busy = true;
    try {
      const id = await createClub(u, account(), { name: name.value.trim(), region: region.value.trim(), intro: intro.value.trim(), visibility: vis, me: { name: myName.value.trim(), gender: gender.value(), ntrp: Number(level.value) || sport().level.start, since: since.value } });
      toast('클럽을 만들었어요!');
      enterClub(id, '#/admin/settings');
    } catch (e) {
      busy = false;
      toast(niceError(e));
    }
  };
  return h(
    'div',
    { class: 'page' },
    ...head,
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '클럽 정보'),
      field('클럽 이름', name),
      field('지역', region),
      field('소개', intro),
      field('공개 방식', visBox, '검색 공개 = 누구나 찾아서 신청, 초대 전용 = 링크 받은 사람만')
    ),
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '나 (관리자)'),
      h('p', { class: 'muted small' }, '만든 사람이 관리자가 돼요. 베타 기간에는 모든 기능이 무료예요.'),
      field('이름', myName),
      field('성별', gender.node),
      h('div', { class: 'grid2' }, field(levelLabel(), level), field('구력 (시작 연월)', since))
    ),
    h('button', { class: 'btn primary block', onclick: ok }, '클럽 만들기')
  );
}

// ── 서비스 운영자 ─────────────────────────────────────────
function opsView(sub) {
  const u = authUser();
  const head = [backLink('#/hub', '내 클럽'), pageHead('서비스 운영', 'Operator')];
  if (!u) return h('div', { class: 'page' }, ...head, h('p', { class: 'muted' }, '계정으로 로그인해 주세요.'));
  const cfg = load('cfg', serviceConfig, 300000);
  if (cfg.data === undefined) return h('div', { class: 'page' }, ...head, loading());
  if (!cfg.data?.operators?.length)
    return h(
      'div',
      { class: 'page' },
      ...head,
      h(
        'section',
        { class: 'block stack' },
        h('p', {}, '아직 서비스 운영자가 없어요. 지금 계정을 운영자로 등록할까요?'),
        h('p', { class: 'muted small' }, '처음 한 번만 가능해요. 운영자는 모든 클럽 목록 · 요금제를 관리해요.'),
        h('button', { class: 'btn primary block', onclick: async () => { try { await claimOperator(u); forget(); toast('운영자로 등록했어요'); rerender(); } catch (e) { toast(niceError(e)); } } }, '내 계정을 운영자로')
      )
    );
  if (!isOperatorOf(cfg.data, u)) return h('div', { class: 'page' }, ...head, h('p', { class: 'muted' }, '운영자만 볼 수 있어요.'));
  // 서비스 전체 메뉴 (v1.40.0~): 클럽마다가 아니라 서비스 하나에 하나인 것들
  if (sub === 'items') return itemsAdmin();
  const opsMenu = h(
    'nav',
    { class: 'menu' },
    h('a', { class: 'link-row', href: '#/hub/ops/items' }, h('span', {}, '아바타 아이템 (모든 클럽 상점)'), h('span', { class: 'muted' }, `${customItems().length}개 ›`))
  );
  const res = load('all', allClubs, 30000);
  const clubs = res.data || [];
  // 클럽별 활동 (개수 세기, 5분 기억)
  const acts = new Map(clubs.map((c) => [c.id, load(`act-${c.id}`, () => clubActivity(c.id), 300000).data]));
  const lv = (c) => activityLevel(acts.get(c.id), c);
  const sum4 = (c) => (acts.get(c.id)?.matches || []).slice(-4).reduce((x, y) => x + (y || 0), 0);
  const rows = clubs.slice().sort(opsSort === 'act' ? (a, b) => sum4(b) - sum4(a) || (b.createdAt || 0) - (a.createdAt || 0) : (a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const members = clubs.reduce((s, c) => s + (acts.get(c.id)?.members ?? c.memberCount ?? 0), 0);
  const paid = clubs.filter((c) => c.plan && c.plan !== 'free');
  const active = clubs.filter((c) => ['hot', 'ok'].includes(lv(c)));
  const quiet = clubs.filter((c) => lv(c) === 'quiet');
  const weekly = Array.from({ length: 8 }, (_, i) => clubs.reduce((s, c) => s + (acts.get(c.id)?.matches?.[i] || 0), 0));
  const allLoaded = clubs.every((c) => acts.get(c.id));
  return h(
    'div',
    { class: 'page' },
    ...head,
    opsMenu,
    h('section', { class: 'block stats3' }, h('div', {}, h('b', {}, clubs.length), h('small', {}, '클럽')), h('div', {}, h('b', {}, allLoaded ? active.length : '…'), h('small', {}, '활동 중 (4주)')), h('div', {}, h('b', {}, paid.length), h('small', {}, '유료'))),
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '전체 경기 수 (주별)'),
      allLoaded ? sparkBars(weekly, 'big') : loading(),
      h('p', { class: 'muted small' }, `등록 회원 ${members}명${quiet.length ? ` · 4주 동안 활동 없는 클럽 ${quiet.length}곳` : ''}`)
    ),
    h(
      'section',
      { class: 'block stack' },
      h('div', { class: 'row between' }, h('h2', {}, '모든 클럽'), h('div', { class: 'seg small' }, [['new', '최근 가입'], ['act', '활동 많은']].map(([k, t]) => h('button', { type: 'button', class: opsSort === k ? 'on' : '', onclick: () => ((opsSort = k), rerender()) }, t)))),
      res.data === undefined
        ? loading()
        : h(
            'div',
            { class: 'rank-list' },
            rows.map((c) => {
              const act = acts.get(c.id);
              const over = planOf(c).limit && (act?.members ?? c.memberCount ?? 0) > planOf(c).limit;
              const l = lv(c);
              return h(
                'button',
                { class: 'rank-row ops-row', onclick: () => opsSheet(c, act) },
                h(
                  'span',
                  { class: 'rank-main' },
                  h('strong', {}, c.name, l && h('span', { class: `act-chip act-${l}` }, ACT_LABEL[l])),
                  h('small', {}, [c.region, `${act?.members ?? c.memberCount ?? 0}명`, act && `경기 4주 ${sum4(c)}`, act?.last && `마지막 일정 ${act.last.slice(5).replace('-', '/')}`].filter(Boolean).join(' · '))
                ),
                act ? sparkBars(act.matches) : h('span', { class: 'muted small' }, '…'),
                h('span', { class: 'sp' + (over ? ' warn-inline' : '') }, planOf(c).label)
              );
            })
          )
    ),
    h('p', { class: 'muted small' }, '활발 = 최근 2주 경기 있음 · 보통 = 4주 안 일정 있음 · 멈춤 = 4주 동안 일정 없음. 숫자는 5분마다 새로 셈.'),
    h('p', { class: 'muted small' }, `내 계정 ID: ${u.uid}`)
  );
}

let opsSort = 'new';
/** 주별 막대 (오래된 주 → 이번 주) */
function sparkBars(vals, size = '') {
  const max = Math.max(1, ...vals.map((v) => v || 0));
  return h(
    'span',
    { class: 'spark ' + size, title: vals.join(' · ') },
    vals.map((v, i) => h('i', { class: i === vals.length - 1 ? 'now' : '', style: `height:${Math.max(6, Math.round(((v || 0) / max) * 100))}%`, 'data-v': size ? v || 0 : null }))
  );
}

function opsSheet(c, act) {
  const fmt = (d) => d.slice(5).replace('-', '/');
  sheet(c.name, (close) =>
    h(
      'div',
      { class: 'stack' },
      h('p', { class: 'muted small' }, `클럽 코드 ${c.id} · 관리자 계정 ${(c.admins || []).length}개${c.createdAt ? ` · ${new Date(c.createdAt).toLocaleDateString('ko-KR')} 가입` : ''}`),
      act &&
        h(
          'div',
          { class: 'stack' },
          h('div', { class: 'stats3 block' }, h('div', {}, h('b', {}, act.members ?? '-'), h('small', {}, '회원')), h('div', {}, h('b', {}, act.sched4 ?? '-'), h('small', {}, '일정 (4주)')), h('div', {}, h('b', {}, act.att4 ?? '-'), h('small', {}, '참가 신청 (4주)'))),
          h('p', { class: 'eyebrow' }, '주별 경기 수'),
          sparkBars(act.matches, 'big'),
          h('div', { class: 'spark-axis' }, h('span', {}, fmt(act.weeks[0].from)), h('span', {}, '이번 주')),
          h('p', { class: 'muted small' }, act.last ? `마지막 일정 ${fmt(act.last)}` : '아직 지난 일정이 없어요')
        ),
      field('요금제', h('div', { class: 'seg small' }, Object.entries(PLANS).map(([k, p]) => h('button', { type: 'button', class: (c.plan || 'free') === k ? 'on' : '', onclick: async () => { try { await setClubFields(c.id, { plan: k }); c.plan = k; forget(); close(); toast(`${p.label}로 바꿨어요`); } catch (e) { toast(niceError(e)); } } }, p.label)))),
      h('button', { class: 'btn ghost block', onclick: () => enterClub(c.id) }, '클럽 열어 보기')
    )
  );
}

// ── 일정 탭 '내 일정 모아보기' (v1.43.0~) ─────────────────────
//   내가 참가 신청한 일정만: 이번 주 월요일 ~ 5주 뒤. 지금 클럽은 이미 불러온 데이터,
//   계정에 다른 클럽이 있으면 그 클럽 일정 · 참가 신청(날짜 조건 하나만 — 색인 필요 없음)을 읽어 내 회원 id로 거름
const MINE_DAYS = 35;
async function otherClubsMine(u, acc, from, to) {
  const clubs = (await myClubs(u, acc)).filter((c) => c.id !== CLUB_ID && c.member?.status === 'approved' && c.member.playerId);
  const lists = await Promise.all(
    clubs.map(async (c) => {
      const [scheds, att] = await Promise.all([
        slist(`clubs/${c.id}/schedules`, [['date', '>=', from], ['date', '<=', to]]).catch(() => []),
        slist(`clubs/${c.id}/attendance`, [['date', '>=', from]]).catch(() => []),
      ]);
      const mine = new Set(att.filter((a) => a.playerId === c.member.playerId).map((a) => a.scheduleId));
      return scheds.filter((s) => mine.has(s.id)).map((s) => ({ clubId: c.id, clubName: c.name, s }));
    })
  );
  return lists.flat();
}

export const mySchedPage = () => h('div', { class: 'page' }, pageHead('일정', 'My schedule'), h('div', { class: 'sticky-bar' }, weekTabs('mine')), mySchedView());

function mySchedView() {
  const t = today();
  const from = weekStart(t);
  const to = addDays(t, MINE_DAYS);
  const u = authUser();
  const acc = account();
  const here = me()
    ? state.schedules.filter((s) => s.date >= from && s.date <= to && attendanceOf(s.id).some((a) => a.playerId === me().id)).map((s) => ({ clubId: CLUB_ID, clubName: clubName(), s, here: true }))
    : [];
  const multi = !!(u && acc && (acc.clubs || []).some((id) => id !== CLUB_ID));
  const others = multi ? load('mine:' + from + ':' + (acc.clubs || []).join(','), () => otherClubsMine(u, acc, from, to), 60000) : { data: [] };
  const rows = [...here, ...(others.data || [])].sort((a, b) => (a.s.date + a.s.start).localeCompare(b.s.date + b.s.start));
  const showClub = multi;
  const open = (r) => (r.here ? (location.hash = `#/s/${r.s.id}`) : enterClub(r.clubId, `#/s/${r.s.id}`));
  let body;
  if (!me() && !u) body = h('p', { class: 'muted small' }, '로그인하면 내가 참가한 일정을 모아 볼 수 있어요.');
  else if (!rows.length && others.data === undefined) body = loading();
  else if (!rows.length) body = h('p', { class: 'muted small' }, `${MINE_DAYS}일 안에 참가 신청한 일정이 없어요.`);
  else
    body = h(
      'div',
      { class: 'rank-list' },
      rows.map((r) =>
        h(
          'button',
          { class: 'rank-row' + (r.s.date < t ? ' past' : ''), onclick: () => open(r) },
          h('span', { class: 'rank-main' }, h('strong', {}, `${fmtDate(r.s.date)} ${r.s.start}${r.s.end ? '–' + r.s.end : ''}`), h('small', {}, [showClub && r.clubName, r.s.venue, r.s.kind === 'practice' && '연습'].filter(Boolean).join(' · '))),
          h('span', { class: 'sp' }, '›')
        )
      )
    );
  return h('section', { class: 'block stack' }, body, others.data === undefined && rows.length > 0 && h('p', { class: 'muted small' }, others.error ? '다른 클럽 일정을 못 불러왔어요. 잠시 뒤 다시 열어 주세요.' : '다른 클럽 일정 불러오는 중…'), multi && h('p', { class: 'muted small' }, '가입한 모든 클럽에서 내가 참가 신청한 일정이에요. 다른 클럽 일정을 누르면 그 클럽으로 들어가요.'));
}
