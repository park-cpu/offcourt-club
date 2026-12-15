import { h, reportError, flushMount } from './ui.js';
import { startStore, subscribe, settings, state, me } from './store.js';
import { homeView } from './views/home.js';
import { weekView, scheduleView } from './views/schedule.js';
import { playView } from './views/play.js';
import { rankView, profileView, rulesView } from './views/rank.js';
import { meView, meEditView } from './views/me.js';
import { avatarView, galleryView } from './views/avatar.js';
import { adminView, setupView } from './views/admin.js';
import { loadWeather } from './weather.js';
import { setupApp } from './install.js';
import { membersOnly } from './views/common.js';
import { rallyView } from './views/rally.js';
import { featureOn } from './features.js';
import { applyBrand } from './brand.js';
import { hubView, mySchedPage } from './views/hub.js';
import { landingView } from './views/landing.js';
import { pricingView } from './views/pricing.js';
import { authUser } from './auth.js';
import { startAccount, syncSession, landingWanted, pickWanted } from './account.js';
import { db } from './db.js';
import { maybeNotice } from './views/notice.js';
import { trophiesView } from './views/trophies.js';

const TABS = [
  ['#/', '홈', 'home', ['', 'home', 'rally']],
  ['#/week', '일정', 'cal', ['week', 's']],
  ['#/play', '경기', 'ball', ['play']],
  ['#/rank', '순위', 'rank', ['rank', 'p', 'rules']],
  ['#/me', '내 정보', 'user', ['me', 'admin', 'avatar', 'avatars', 'hub', 'trophies']],
];

const ICONS = {
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  ball: '<circle cx="12" cy="12" r="8"/><path d="M5.5 7.5c3 1.5 3 7.5 0 9M18.5 7.5c-3 1.5-3 7.5 0 9"/>',
  rank: '<path d="M5 20v-6h4v6M10 20V9h4v11M15 20v-8h4v8M3 20h18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-6.5 8-6.5s7 2 8 6.5"/>',
};

const icon = (name) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONS[name];
  return s;
};

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const [head, a, b] = parts;
  // 서비스 화면 '내 클럽'은 어느 클럽에서든 (v1.34.0~)
  if (head === 'hub') return ['hub', hubView(a, b)];
  // 코트메이트 요금제 (v1.47.6~, 첫 화면 메뉴에서) — 첫 화면처럼 아래 탭 없음
  if (head === 'pricing') return ['landing', pricingView()];
  // 그냥 사이트로 온 사람(클럽 고른 적 없음 · 로그인 없음)은 코트메이트 첫 화면 (v1.41.0~)
  //   로그인한 사람은 소개 대신 '내 클럽'(클럽 고르기)이 첫 화면 (v1.41.1~)
  if ((head === '' || head === 'home') && landingWanted()) return authUser() ? ['landing', hubView(null, null, { main: true })] : ['landing', landingView()];
  //   클럽이 2개 이상인 계정은 앱을 열면 클럽 고르기부터 (v1.42.0~)
  if ((head === '' || head === 'home') && pickWanted()) return ['landing', hubView(null, null, { main: true })];
  if (!settings().adminId && !state.players.length) return ['', setupView()];
  // 로그인하지 않은 방문자는 일정(홈 · 주간 · 일정 상세)만 볼 수 있음
  const PUBLIC = ['', 'home', 'week', 's', 'me', 'rally'];
  if (!me() && !PUBLIC.includes(head)) {
    const tab = TABS.find(([, , , keys]) => keys.includes(head));
    return [head, membersOnly(tab ? tab[1] : '')];
  }
  switch (head) {
    case 'week': return ['week', a === 'mine' ? mySchedPage() : weekView(a)];
    case 's': return ['s', scheduleView(a)];
    case 'play': return ['play', playView(a, b)];
    case 'rank': return ['rank', rankView(a, b)];
    case 'p': return ['p', profileView(a)];
    case 'rules': return ['rules', rulesView()];
    case 'trophies': return ['trophies', trophiesView(a)];
    case 'me': return ['me', a === 'edit' ? meEditView() : meView()];
    // 클럽이 끈 기능은 관리자만 (v1.32.0~)
    case 'avatar': return featureOn('avatar', true) ? ['avatar', avatarView(a)] : ['', homeView()];
    case 'avatars': return featureOn('avatar', true) ? ['avatars', galleryView()] : ['', homeView()];
    case 'admin': return ['admin', adminView(a)];
    case 'rally': return featureOn('rally', true) ? ['rally', rallyView()] : ['', homeView()];
    // 영상 분석은 숨김 중이면 관리자만 (v1.19.0~, js/features.js)
    default: return ['', homeView()];
  }
}

// ── 뒤로 가기 · 아래 탭 (v1.23.0~) ─────────────────────
// 여러 곳에서 들어오는 화면(FLOAT)은 '‹ 뒤로'가 들어온 곳으로 가고, 아래 탭도 들어온 쪽 탭에 불이 들어옴
//   예) 내 정보 → 회원 아바타 구경: '‹ 내 정보' + 내 정보 탭 / 홈 카드 → 일정 상세: '‹ 홈' + 홈 탭
// 바로 열었을 때(새로고침 · 공유 링크)는 각 화면의 기본값 그대로
const FLOAT = ['s', 'p', 'rules', 'avatars', 'avatar', 'trophies'];
const PLACE = { hub: '내 클럽', '': '홈', home: '홈', week: '주간 일정', s: '일정', play: '경기', rank: '순위', p: '회원', me: '내 정보', avatar: '아바타', avatars: '아바타 구경', admin: '관리자', rules: '점수 규칙', rally: '랠리 게임', trophies: '트로피 보관함' };
const headOf = (hs) => (hs || '').replace(/^#\/?/, '').split('/')[0];
// 회원 페이지로 돌아갈 땐 그 회원 이름 ('‹ 한도윤')
const backLabel = (hs) => (headOf(hs) === 'p' ? state.players.find((x) => x.id === hs.split('/')[2])?.name : null) || PLACE[headOf(hs)] || '뒤로';
let trail = []; // 지나온 화면 (탭 화면에서 다시 시작)
// 같은 화면 구분: 일정별 경기 화면은 일정마다 다른 화면 (출석 · 대진 · 결과 탭은 같은 화면)
const keyOf = (hs) => {
  const hd = headOf(hs);
  const sid = hd === 'play' ? hs.split('/')[2] : '';
  return sid ? 'play/' + sid : hd;
};
function track() {
  const H = location.hash || '#/';
  if (trail[trail.length - 1] === H) return;
  const head = headOf(H);
  // 일정별 경기 화면(#/play/일정)도 지나온 길에 넣음 (v1.31.5~): 예전엔 따로 기억해서
  //   일정 ↔ 경기 '‹ 뒤로'가 서로를 가리키며 끝없이 반복됐음
  const sid = head === 'play' ? H.split('/')[2] : null;
  const n = trail.length;
  if (!FLOAT.includes(head) && !sid) trail = [H];
  else if (n >= 2 && (trail[n - 2] === H || (sid && keyOf(trail[n - 2]) === keyOf(H)))) {
    trail.pop(); // 뒤로 감
    trail[trail.length - 1] = H;
  } else if (n && keyOf(trail[n - 1]) === keyOf(H) && head !== 'p') trail[n - 1] = H; // 같은 화면 안 탭 이동
  else trail.push(H);
  const prev = trail.length >= 2 ? trail[trail.length - 2] : null;
  try {
    if (prev) sessionStorage.setItem('oc-back', JSON.stringify({ for: H, hash: prev, label: backLabel(prev) }));
    else sessionStorage.removeItem('oc-back');
    // play.js가 '‹ 뒤로'로 씀 (탭을 바꿔도 그대로)
    if (sid) {
      if (prev) sessionStorage.setItem('oc-back-play', JSON.stringify({ sid, hash: prev, label: backLabel(prev) }));
      else sessionStorage.removeItem('oc-back-play');
    }
  } catch {}
}

let lastHash = null;
function render() {
  const main = document.getElementById('main');
  applyBrand(); // 클럽 색 · 제목 (v1.32.0~)
  syncSession(); // 계정 연결된 회원이면 이 기기 로그인을 그 회원으로 (v1.34.0~)
  track();
  const [key, view] = route();
  const y = window.scrollY;
  main.replaceChildren(view);
  flushMount();
  maybeNotice(key); // 업데이트 공지 한 번만 (v1.54.0~)
  // 같은 화면 갱신이면 스크롤 유지, 화면 이동이면 맨 위로
  window.scrollTo(0, location.hash === lastHash ? y : 0);
  lastHash = location.hash;
  const tabKey = FLOAT.includes(key) && trail.length >= 2 ? headOf(trail[0]) : key;
  const nav = document.getElementById('tabbar');
  nav.hidden = key === 'landing'; // 첫 화면엔 클럽 아래 탭 없음
  nav.replaceChildren(
    ...TABS.map(([href, label, ic, keys]) => {
      const on = keys.includes(tabKey);
      // 관리자: 새 가입 신청이 있으면 '내 정보' 탭에 빨간 점 (v1.45.0~)
      const dot = href === '#/me' && newRequests();
      return h('a', { href, class: (on ? 'on' : '') + (dot ? ' has-dot' : ''), 'aria-current': on ? 'page' : null }, icon(ic), h('span', {}, label));
    })
  );
}

const newRequests = () => {
  const m = me();
  return !!m && m.id === settings().adminId && (state.members || []).some((x) => x.status === 'pending');
};

// 기기 저장소 멈춤 대비 (v1.48.0~): db.js memMode와 같은 키 — 배포 직후 파일 섞임 대비로 새 export를 쓰지 않고 여기 따로 둠
const MEM_KEY = 'oc-fs-mem';
const memMode = () => {
  try {
    return Date.now() - Number(localStorage.getItem(MEM_KEY) || 0) < 3 * 864e5;
  } catch {
    return true;
  }
};
const setMemMode = () => {
  try {
    localStorage.setItem(MEM_KEY, String(Date.now()));
  } catch {}
};

// 로딩 화면 최소 시간 (v1.47.5~ 공 애니메이션 1.4초 → v1.47.13~ 글자 로고라 기다리지 않음)
const BOOT_MIN_MS = 0;

async function boot() {
  const minShow = new Promise((r) => setTimeout(r, Math.max(0, BOOT_MIN_MS - performance.now())));
  // 7초 안에 첫 데이터가 안 오면: 기기 저장소가 멈췄을 수 있음 → 저장소 없이 한 번 다시 불러옴 (v1.48.0~)
  //   (예전엔 8초 뒤 '새 버전을 불러오는 중' → 새로고침해도 또 멈춰 계속 반복)
  const stuck = db.mode !== 'local' && !memMode() && setTimeout(() => {
    setMemMode();
    location.reload();
  }, 7000);
  try {
    await startStore();
    clearTimeout(stuck);
    await minShow;
  } catch (e) {
    document.getElementById('main').replaceChildren(
      h('div', { class: 'page' }, h('div', { class: 'empty' }, h('p', {}, '서버에 연결하지 못했어요.'), h('p', { class: 'muted small' }, String(e.message || e)), h('button', { class: 'btn primary', onclick: () => location.reload() }, '다시 시도')))
    );
    return;
  }
  // 계정 로그인 상태 (구글 · 체험 계정). 첫 화면 전에 잠깐 기다림 (v1.34.0~)
  await startAccount(() => state.ready && render());
  subscribe(render);
  window.addEventListener('hashchange', render);
  window.addEventListener('rerender', render);
  render();
  loadWeather();
  import('./push.js').then((m) => m.listenForeground()).catch(() => {});
  import('./catalog.js').then((m) => m.loadCatalog()).catch(() => {}); // 서비스 전체 아바타 아이템 (v1.40.0~) // 앱이 열려 있을 때 온 알림 (v1.36.0~)
  // 앱을 오래 켜두면 1시간마다 예보 갱신
  setInterval(loadWeather, 30 * 60 * 1000);
}

// 앱 전체: 확대(두 손가락 · 두 번 탭) 막기, 오래 눌러도 글자 선택 안 됨 (입력칸 제외)
(() => {
  const opt = { passive: false };
  const stop = (e) => e.preventDefault();
  const isInput = (t) => !!t?.closest?.('input, textarea, [contenteditable]');
  document.addEventListener('gesturestart', stop, opt);
  document.addEventListener('gesturechange', stop, opt);
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, opt);
  // 두 번 탭 확대는 CSS touch-action으로 막음 (빠른 연타 버튼이 씹히지 않게)
  document.addEventListener('selectstart', (e) => { if (!isInput(e.target)) e.preventDefault(); }, opt);
  // 오래 누르기 메뉴(링크 미리보기 · 복사 등) 막기 (v1.29.4~)
  document.addEventListener('contextmenu', (e) => { if (!isInput(e.target)) e.preventDefault(); });
})();

// 당겨서 새로고침 (v1.13.0~): 맨 위에서 아래로 끌어당기면 앱 전체를 다시 불러옴
// 랠리 게임 · 그림(캔버스) · 열린 창(시트) 위에서는 동작하지 않음
(() => {
  const READY = 64;
  // 최신 파일로 다시 불러오기 (install.js의 hardReload와 같은 내용 — 일부러 import 안 함)
  const hardReload = async () => {
    const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => null);
    const urls = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((u) => u.startsWith(location.origin) && /\/(js|css)\//.test(u));
    urls.push(new URL('js/version.js', location.href).href);
    await Promise.race([
      Promise.all([...urls.map((u) => fetch(u, { cache: 'reload' }).catch(() => {})), reg?.update().catch(() => {})]),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
    location.reload();
  };
  // 화살표 대신 테니스공 (v1.25.2~): 당기면 공이 굴러 내려오고, 새로고침 중엔 그 자리에서 띵띵 튐
  const ind = h('div', { class: 'ptr', 'aria-hidden': 'true' });
  ind.innerHTML =
    '<i class="ptr-shadow"></i><span class="ptr-ball"><svg viewBox="-16 -16 32 32" width="30" height="30">' +
    '<circle r="14"/><path d="M-9 -10.5Q0 0 -9 10.5M9 -10.5Q0 0 9 10.5"/></svg></span>';
  document.body.append(ind);
  const ballEl = ind.querySelector('.ptr-ball svg');
  let y0 = null;
  let pull = 0;
  const skip = (t) => location.hash.startsWith('#/rally') || document.querySelector('.sheet-wrap') || t?.closest?.('canvas, input, textarea, select, .stage-wrap');
  const show = (v) => {
    pull = v;
    ind.style.transform = `translate(-50%, ${Math.round(v - 56)}px)`;
    ind.style.opacity = v > 4 ? Math.min(1, v / READY) : 0;
    ballEl.style.transform = `rotate(${Math.round(v * 6)}deg)`;
    ind.classList.toggle('ready', v >= READY);
  };
  const reset = () => {
    y0 = null;
    ind.classList.add('back');
    show(0);
    setTimeout(() => ind.classList.remove('back'), 200);
  };
  // 손을 떼는 신호(touchend)는 처음 누른 요소로만 감 → 그 요소가 다시 그려져 문서에서 빠지면
  // document까지 안 올라와 공이 남았음 (v1.25.3 수정): 누른 요소에 직접 달고, 잠깐 멈춰 있으면 자동 정리
  let held = null;
  let idle = 0;
  const watch = () => {
    clearTimeout(idle);
    idle = setTimeout(() => y0 != null && !ind.classList.contains('spin') && reset(), 4000);
  };
  const detach = () => {
    clearTimeout(idle);
    if (!held) return;
    held.removeEventListener('touchmove', onMove);
    held.removeEventListener('touchend', onEnd);
    held.removeEventListener('touchcancel', onCancel);
    held = null;
  };
  function onMove(e) {
    if (y0 == null) return;
    if (e.touches.length > 1 || window.scrollY > 0) return reset();
    const dy = e.touches[0].clientY - y0;
    show(dy > 0 ? Math.min(dy * 0.5, 100) : 0);
    watch();
  }
  function onEnd() {
    detach();
    if (y0 == null) return;
    if (pull >= READY) {
      y0 = null;
      ballEl.style.transform = '';
      ind.classList.add('spin');
      hardReload();
    } else reset();
  }
  function onCancel() {
    detach();
    if (y0 != null) reset();
  }
  document.addEventListener('touchstart', (e) => {
    detach();
    if (pull > 0 && !ind.classList.contains('spin')) reset();
    y0 = e.touches.length === 1 && window.scrollY <= 0 && !skip(e.target) ? e.touches[0].clientY : null;
    pull = 0;
    if (y0 == null) return;
    held = e.target;
    held.addEventListener('touchmove', onMove, { passive: true });
    held.addEventListener('touchend', onEnd);
    held.addEventListener('touchcancel', onCancel);
  }, { passive: true });
  // 다른 화면으로 가거나 앱을 내렸다 오면 정리
  const tidy = () => !ind.classList.contains('spin') && (detach(), reset());
  window.addEventListener('hashchange', tidy);
  document.addEventListener('visibilitychange', tidy);
})();

// 놓친 저장 오류도 화면에 알림
window.addEventListener('unhandledrejection', (e) => reportError(e.reason));

setupApp();
boot();
