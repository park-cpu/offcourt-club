// ─────────────────────────────────────────────────────────────
// 클럽 안의 계정 화면 (v1.34.0~ 여러 클럽 서비스 2 · 3단계)
//   - 계정 로그인 칸(로그인 창 위쪽) · 로그인 뒤 '이 클럽 회원이에요(명단 + PIN)' / '가입 신청'
//   - 홈 · 회원 전용 화면의 가입 상태 안내 (승인 대기 · 거절)
//   - 관리자 '가입 신청' 화면: 승인(새 회원 / 명단의 회원과 연결) · 거절 · 연결 해제
//   - 관리자 '클럽 설정'의 서비스 공개 정보(지역 · 소개 · 공개 방식 · 초대 링크 · 요금제)
// ─────────────────────────────────────────────────────────────
import { h, sheet, toast, field, select, confirmSheet, levelInput, levelLabel, ntrpText } from '../ui.js';
import { state, me, session, settings, hashPin, clubName, activePlayers } from '../store.js';
import { batch, put } from '../db.js';
import { authUser, isDemoAuth, signInGoogle, signInDemo, signInKakao, kakaoReady, onAuth, signOutAccount, providerName } from '../auth.js';
import { account, myMember, isOpenClub, clubProfile, setClubProfile, isLiveMember, landingWanted } from '../account.js';
import { applyJoin, cancelJoin, rememberClub, niceError, sbatch, putOp, SERVICE_NAME, planOf, PLANS, LEGACY_CLUBS } from '../service.js';
import { CLUB_ID } from '../club.js';
import { sport } from '../sport.js';
import { genderPicker, GENDER_LABEL, backLink, pageHead } from './common.js';
import { shareText } from '../share.js';

const rerender = () => window.dispatchEvent(new Event('rerender'));

// ── 계정으로 로그인 (구글 · 체험 계정) ─────────────────────
/** 로그인 창 위쪽 칸. onIn = 로그인 끝난 뒤 */
// 계정 로그인 뒤: 이 클럽 가입 상태 확인
//   이미 이름 + PIN으로 로그인한 회원이면 그 회원과 바로 연결 (PIN 확인을 이미 한 셈)
function afterAccountLogin(wait = 300) {
  setTimeout(() => {
    const m = myMember();
    if (!authUser() || m?.status === 'approved') return;
    if (me()) linkMe(me());
    else if (!m) joinSheet();
    else if (m.status === 'replaced') linkSheet(); // 다른 계정으로 바뀐 회원 → 이름 + PIN으로 이 계정으로 되돌리기
  }, wait);
}
// 카카오처럼 다른 사이트에 다녀오는 로그인은 돌아온 뒤에 이어서 (v1.39.0~)
onAuth((u) => {
  if (!u || sessionStorage.getItem('oc-after-login') !== '1') return;
  sessionStorage.removeItem('oc-after-login');
  // 첫 화면에서 로그인했으면 클럽 연결 창 없이 — 첫 화면이 '내 클럽'으로 바뀜 (app.js route)
  if (landingWanted()) return void rerender();
  afterAccountLogin(1500);
});

export function accountLoginBlock(onIn, { club = true } = {}) {
  const after = () => {
    onIn?.();
    if (club) afterAccountLogin(); // 첫 화면(코트메이트)에서는 클럽 연결 창 없이 onIn만
  };
  if (isDemoAuth) {
    const name = h('input', { class: 'input', placeholder: '체험 계정 이름 (예: 김테니스)', maxLength: 12 });
    return h(
      'div',
      { class: 'stack' },
      h('p', { class: 'muted small' }, '체험 모드라 구글 대신 이름만으로 계정을 만들어요. 같은 이름 = 같은 계정.'),
      name,
      h('button', { class: 'btn primary block', onclick: () => { try { signInDemo(name.value); after(); } catch (e) { toast(e.message); } } }, '체험 계정으로 시작')
    );
  }
  return h(
    'div',
    { class: 'stack' },
    h('button', { class: 'btn block google-btn', onclick: async () => { try { await signInGoogle(); if (authUser()) after(); } catch (e) { toast(niceError(e)); } } }, googleMark(), h('span', {}, '구글로 계속하기')),
    kakaoReady
      ? h('button', { class: 'btn block kakao-btn', onclick: () => { try { signInKakao(); } catch (e) { toast(e.message); } } }, kakaoMark(), h('span', {}, '카카오로 계속하기'))
      : h('button', { class: 'btn block ghost', disabled: true }, '카카오로 계속하기 (준비 중)')
  );
}

// ── 로그인 뒤: 이 클럽과 연결하기 ───────────────────────────
export function joinSheet() {
  const u = authUser();
  if (!u) return;
  sheet(`${clubName()} 들어가기`, (close) =>
    h(
      'div',
      { class: 'stack' },
      h('p', { class: 'muted small' }, `${u.name || '계정'}으로 로그인했어요. 이 클럽과 처음 연결해요.`),
      h('button', { class: 'btn primary block', onclick: () => { close(); linkSheet(); } }, '이미 이 클럽 회원이에요'),
      h('p', { class: 'muted small center' }, '명단에서 내 이름을 고르고 쓰던 PIN을 한 번 넣으면 기록 그대로 연결돼요'),
      h('button', { class: 'btn ghost block', onclick: () => { close(); applySheet(); } }, '처음이에요 · 가입 신청'),
      h('p', { class: 'muted small center' }, '관리자가 승인하면 회원이 돼요')
    )
  );
}

/** 이 기기에 이름 + PIN으로 로그인된 회원을 지금 계정과 연결 */
export async function linkMe(p) {
  const u = authUser();
  if (!u || !p) return;
  if (p.uid && p.uid !== u.uid && state.members.some((x) => x.uid === p.uid && isLiveMember(x)) && !(await confirmSheet('계정 바꾸기', `${p.name}님은 이미 다른 계정으로 연결돼 있어요. 지금 계정으로 바꿀까요? 예전 계정으로는 더 이상 들어올 수 없어요.`, '이 계정으로 바꾸기'))) return;
  try {
    if (isOpenClub() && p.pinHash) {
      await batch([
        { type: 'put', col: 'members', doc: { id: u.uid, uid: u.uid, name: p.name, photo: u.photo || '', status: 'approved', playerId: p.id, at: Date.now(), by: 'session' } },
        { type: 'put', col: 'players', doc: { ...p, uid: u.uid } },
      ]);
      await retireOthers(p.id, u.uid); // 회원 한 명 = 계정 하나
      await rememberClub(account(), CLUB_ID).catch(() => {});
      toast(`${p.name}님 계정을 연결했어요. 다음부터 계정으로 바로 들어와요`);
    } else {
      await applyJoin(u, account(), CLUB_ID, { name: p.name, gender: p.gender, ntrp: p.ntrp, since: p.since, linkTo: p.id, msg: '로그인된 기기에서 연결 요청' });
      toast('관리자에게 계정 연결 요청을 보냈어요');
    }
    rerender();
  } catch (e) {
    toast(niceError(e));
  }
}

/** 계정 연결 창 (내 정보) — 이미 계정으로 로그인돼 있으면 그 계정으로 바로 연결 (v1.41.1~) */
export function accountSheet() {
  sheet('계정 연결', (close) => {
    const u = authUser();
    const intro = h('p', { class: 'muted small' }, `${SERVICE_NAME} 계정을 연결하면 PIN 없이 들어오고, 다른 클럽 일정도 한 번에 볼 수 있어요. 기록은 그대로예요.`);
    if (!u) return h('div', { class: 'stack' }, intro, accountLoginBlock(close));
    return h(
      'div',
      { class: 'stack' },
      intro,
      h('p', {}, `지금 ${providerName(u)} 계정(${u.name || '이름 없음'})으로 로그인돼 있어요.`),
      h('button', { class: 'btn primary block', onclick: () => { close(); me() ? linkMe(me()) : linkSheet(); } }, `이 ${providerName(u)} 계정으로 연결`),
      h('button', { class: 'btn ghost block', onclick: async () => { await signOutAccount().catch(() => {}); close(); accountSheet(); } }, '다른 계정으로 로그인')
    );
  });
}

/** 예전 회원: 명단 고르기 + PIN 확인 → 연결 */
function linkSheet() {
  const u = authUser();
  // 회원 한 명 = 계정 하나 (v1.40.0~). 이미 다른 계정과 연결된 이름도 보여 주고, 연결하면 그 계정으로 바뀜
  const linked = new Set(state.members.filter(isLiveMember).map((m) => m.playerId));
  const players = activePlayers().filter((p) => !p.deleted);
  const taken = (p) => linked.has(p.id) && p.uid !== u.uid;
  sheet('내 이름 찾기', (close) => {
    const sel = select({ class: 'input' }, [['', '이름 선택'], ...players.map((p) => [p.id, taken(p) ? `${p.name} (다른 계정 연결됨)` : p.name])], '');
    const pin = h('input', { class: 'input', type: 'password', inputMode: 'numeric', maxLength: 4, placeholder: '숫자 4자리', autocomplete: 'off' });
    const ok = async () => {
      const p = players.find((x) => x.id === sel.value);
      if (!p) return toast('이름을 선택해 주세요');
      // PIN이 없는 회원(관리자가 등록만 한 회원)은 관리자 확인으로
      const pinOk = p.pinHash && (await hashPin(pin.value, p.id)) === p.pinHash;
      if (p.pinHash && !pinOk) return toast('PIN이 맞지 않아요');
      if (taken(p) && !(await confirmSheet('계정 바꾸기', `${p.name}님은 이미 다른 계정으로 연결돼 있어요. 이 계정으로 바꾸면 예전 계정으로는 더 이상 들어올 수 없어요.`, '이 계정으로 바꾸기'))) return;
      try {
        if (pinOk && isOpenClub()) {
          // 옮기는 중인 예전 클럽: PIN 확인만으로 바로 연결
          await batch([
            { type: 'put', col: 'members', doc: { id: u.uid, uid: u.uid, name: p.name, photo: u.photo || '', status: 'approved', playerId: p.id, at: Date.now(), by: 'pin' } },
            { type: 'put', col: 'players', doc: { ...p, uid: u.uid } },
          ]);
          await retireOthers(p.id, u.uid);
          await rememberClub(account(), CLUB_ID).catch(() => {});
          session.set(p.id);
          toast(`${p.name}님, 연결됐어요. 이제 ${isDemoAuth ? '체험 계정으로' : u.provider === 'kakao' ? '카카오로' : '구글로'} 바로 들어와요`);
        } else {
          await applyJoin(u, account(), CLUB_ID, { name: p.name, gender: p.gender, ntrp: p.ntrp, since: p.since, linkTo: p.id, msg: pinOk ? 'PIN 확인됨' : '' });
          toast('관리자에게 연결 요청을 보냈어요');
        }
        close();
        rerender();
      } catch (e) {
        toast(niceError(e));
      }
    };
    return h(
      'div',
      { class: 'stack' },
      field('이름', sel, players.length ? '' : '연결할 수 있는 이름이 없어요. 가입 신청으로 해 주세요'),
      field('PIN', pin, '예전에 이름 + PIN으로 로그인하던 그 PIN'),
      h('button', { class: 'btn primary block', onclick: ok }, '연결하기'),
      h('button', { class: 'btn ghost block', onclick: () => { close(); applySheet(); } }, '명단에 없어요 · 가입 신청')
    );
  });
}

/** 같은 회원에 붙어 있던 다른 계정 연결을 'replaced'로 (권한이 없으면 그냥 둠 — isLiveMember가 걸러 냄) */
async function retireOthers(playerId, uid) {
  const olds = state.members.filter((x) => x.playerId === playerId && x.uid !== uid && x.status === 'approved');
  if (!olds.length) return;
  await batch(olds.map((x) => ({ type: 'put', col: 'members', doc: { ...x, id: x.uid, status: 'replaced', decidedAt: Date.now() } }))).catch(() => {});
}

/** 새로 가입 신청. target = 다른 클럽에 신청할 때 { id, name, onDone } (클럽 찾기) */
export function applySheet(target) {
  const u = authUser();
  if (!u) return;
  const clubId = target?.id || CLUB_ID;
  const old = clubId === CLUB_ID ? myMember() : null;
  sheet(target?.name ? `${target.name} 가입 신청` : '가입 신청', (close) => {
    const name = h('input', { class: 'input', value: old?.name || u.name || '', maxLength: 12, placeholder: '클럽에서 쓸 이름' });
    const gender = genderPicker(old?.gender || '');
    const level = levelInput(old?.ntrp ?? sport().level.newbie);
    const since = h('input', { class: 'input', type: 'month', value: old?.since || '' });
    const msg = h('textarea', { class: 'input', rows: 2, maxLength: 100, placeholder: '예) 지인 소개로 왔어요' });
    const ok = async () => {
      if (!name.value.trim()) return toast('이름을 입력해 주세요');
      if (!gender.value()) return toast('성별을 선택해 주세요');
      try {
        await applyJoin(u, account(), clubId, { name: name.value.trim(), gender: gender.value(), ntrp: Number(level.value) || sport().level.start, since: since.value, msg: msg.value.trim() });
        close();
        toast('가입 신청을 보냈어요. 관리자가 승인하면 회원 화면이 열려요');
        target?.onDone?.();
        rerender();
      } catch (e) {
        toast(niceError(e));
      }
    };
    return h(
      'div',
      { class: 'stack' },
      field('이름', name),
      field('성별', gender.node, '대진(혼복 · 복식) 짤 때 써요'),
      h('div', { class: 'grid2' }, field(levelLabel(), level, sport().level.hint), field('구력 (시작 연월)', since)),
      field('한마디 (선택)', msg),
      h('button', { class: 'btn primary block', onclick: ok }, '신청하기')
    );
  });
}

/** 홈 · 회원 전용 화면 위 가입 상태 안내 (회원으로 로그인 안 됐을 때만) */
export function joinBanner() {
  const u = authUser();
  if (!u || me()) return null;
  const m = myMember();
  if (m?.status === 'pending')
    return h(
      'section',
      { class: 'block join-banner' },
      h('strong', {}, '가입 승인 대기 중'),
      h('p', { class: 'muted small' }, `${m.name}님의 신청을 관리자가 확인하고 있어요. 승인되면 바로 회원 화면이 열려요.`),
      h('button', { class: 'btn small ghost', onclick: async () => { if (!(await confirmSheet('신청 취소', '가입 신청을 취소할까요?', '취소하기', true))) return; try { await cancelJoin(u, account(), CLUB_ID); rerender(); } catch (e) { toast(niceError(e)); } } }, '신청 취소')
    );
  if (m?.status === 'replaced') {
    const now = state.players.find((p) => p.id === m.playerId)?.uid || '';
    const other = now.startsWith('kakao:') ? '카카오' : now.startsWith('demo_') ? '다른 체험' : '구글';
    return h(
      'section',
      { class: 'block join-banner stack' },
      h('strong', {}, `${m.name}님은 ${other} 계정으로 연결돼 있어요`),
      h('p', { class: 'muted small' }, `한 회원에는 계정 하나만 연결돼요. 지금 ${providerName(u)} 계정으로 바꾸거나, 원래 ${other} 계정으로 다시 로그인하세요.`),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn small primary', onclick: linkSheet }, `${providerName(u)} 계정으로 바꾸기`),
        h('button', { class: 'btn small ghost', onclick: async () => { await signOutAccount().catch(() => {}); rerender(); } }, `${providerName(u)} 로그아웃`))
    );
  }
  if (m?.status === 'rejected')
    return h('section', { class: 'block join-banner' }, h('strong', {}, '가입이 승인되지 않았어요'), h('p', { class: 'muted small' }, '궁금한 점은 클럽 관리자에게 물어봐 주세요.'), h('button', { class: 'btn small ghost', onclick: () => applySheet() }, '다시 신청'));
  return h('section', { class: 'block join-banner' }, h('strong', {}, `${clubName()} 회원이 아니에요`), h('p', { class: 'muted small' }, '예전 회원이면 명단에서 연결하고, 처음이면 가입 신청해 주세요.'), h('button', { class: 'btn small primary', onclick: joinSheet }, '연결 · 가입 신청'));
}

// ── 관리자: 가입 신청 ─────────────────────────────────────
export const pendingMembers = () => state.members.filter((m) => m.status === 'pending').sort((a, b) => a.at - b.at);

async function bumpCount() {
  const p = clubProfile();
  if (!p) return;
  const n = state.players.filter((x) => x.active !== false && !x.deleted).length;
  await sbatch([putOp(`clubs/${CLUB_ID}`, { memberCount: n }, true)]).catch(() => {});
  setClubProfile({ ...p, memberCount: n });
}

async function approve(m, linkId) {
  const now = Date.now();
  let pid = linkId;
  const ops = [];
  if (pid) {
    const p = state.players.find((x) => x.id === pid);
    ops.push({ type: 'put', col: 'players', doc: { ...p, uid: m.uid, active: true } });
    // 같은 회원의 예전 계정 연결은 끝냄 (회원 한 명 = 계정 하나)
    state.members.filter((x) => x.playerId === pid && x.uid !== m.uid && x.status === 'approved').forEach((x) => ops.push({ type: 'put', col: 'members', doc: { ...x, id: x.uid, status: 'replaced', decidedAt: now } }));
  } else {
    pid = 'p_' + now.toString(36) + Math.random().toString(36).slice(2, 7);
    ops.push({ type: 'put', col: 'players', doc: { id: pid, name: m.name, gender: m.gender || '', ntrp: Number(m.ntrp) || sport().level.start, since: m.since || '', active: true, createdAt: now, uid: m.uid } });
  }
  ops.push({ type: 'put', col: 'members', doc: { ...m, id: m.uid, status: 'approved', playerId: pid, by: me()?.id || '', decidedAt: now } });
  await batch(ops);
  await bumpCount();
}

function approveSheet(m) {
  sheet(`${m.name} 승인`, (close) => {
    const linked = new Set(state.members.filter(isLiveMember).map((x) => x.playerId));
    const free = activePlayers().filter((p) => !p.deleted);
    const guess = m.linkTo || free.find((p) => p.name === m.name)?.id || '';
    const sel = select({ class: 'input' }, [['', '새 회원으로 등록'], ...free.map((p) => [p.id, `명단의 ${p.name}와 연결 (기록 이어짐)${linked.has(p.id) ? ' · 예전 계정 대신' : ''}`])], guess);
    const ok = async () => {
      try {
        await approve(m, sel.value);
        close();
        toast(`${m.name}님을 승인했어요`);
      } catch (e) {
        toast(niceError(e));
      }
    };
    return h(
      'div',
      { class: 'stack' },
      h('dl', { class: 'kv' }, h('dt', {}, '성별'), h('dd', {}, GENDER_LABEL[m.gender] || '-'), h('dt', {}, levelLabel()), h('dd', {}, m.ntrp ? ntrpText(m.ntrp) : '-'), h('dt', {}, '한마디'), h('dd', {}, m.msg || '-')),
      field('회원 명단', sel, m.linkTo ? '본인이 명단의 이름을 골라 연결을 요청했어요' : '예전부터 명단에 있던 사람이면 그 이름과 연결해 주세요'),
      h('button', { class: 'btn primary block', onclick: ok }, '승인'),
      h('button', { class: 'btn ghost danger block', onclick: async () => { try { await put('members', { ...m, id: m.uid, status: 'rejected', decidedAt: Date.now() }); close(); toast('거절했어요'); } catch (e) { toast(niceError(e)); } } }, '거절')
    );
  });
}

export function requestsAdmin() {
  const pend = pendingMembers();
  const linked = state.members.filter(isLiveMember).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const plan = planOf(clubProfile());
  const n = state.players.filter((p) => p.active !== false && !p.deleted).length;
  const row = (m, right, onclick) => h('button', { class: 'rank-row', onclick }, h('span', { class: 'rank-main' }, h('strong', {}, m.name), h('small', {}, [GENDER_LABEL[m.gender], m.ntrp && `${levelLabel()} ${ntrpText(m.ntrp)}`, m.linkTo && '명단 연결 요청', m.msg].filter(Boolean).join(' · '))), h('span', { class: 'sp' }, right));
  return h(
    'div',
    { class: 'page' },
    backLink('#/admin', '관리자'),
    pageHead('가입 신청', 'Members'),
    plan.limit && n >= plan.limit && h('p', { class: 'warn' }, `${plan.label} 요금제는 회원 ${plan.limit}명까지예요 (지금 ${n}명). 베타 기간에는 그대로 승인돼요.`),
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, `승인 대기 ${pend.length}명`),
      pend.length ? h('div', { class: 'rank-list' }, pend.map((m) => row(m, '확인 ›', () => approveSheet(m)))) : h('p', { class: 'muted small' }, '새 신청이 없어요. 초대 링크는 클럽 설정에서 복사할 수 있어요.')
    ),
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, `계정 연결된 회원 ${linked.length}명`),
      h('p', { class: 'muted small' }, `${SERVICE_NAME} 계정으로 들어오는 회원이에요. 연결을 풀면 그 계정은 다시 신청해야 해요 (기록은 그대로).`),
      h(
        'div',
        { class: 'rank-list' },
        linked.map((m) =>
          m.playerId === settings().adminId ? row(m, '관리자', () => {}) : row(m, '연결 해제', async () => {
            if (!(await confirmSheet('연결 해제', `${m.name}님의 계정 연결을 풀까요? 경기 기록은 그대로예요.`, '해제', true))) return;
            const p = state.players.find((x) => x.id === m.playerId);
            try {
              const { uid, ...rest } = p || {};
              await batch([{ type: 'put', col: 'members', doc: { ...m, id: m.uid, status: 'rejected', decidedAt: Date.now() } }, ...(p && uid === m.uid ? [{ type: 'put', col: 'players', doc: rest }] : [])]);
            } catch (e) {
              toast(niceError(e));
            }
          })
        )
      )
    )
  );
}

// ── 관리자 '클럽 설정': 서비스 공개 정보 ─────────────────────
export function publicBlock() {
  const p = clubProfile();
  const u = authUser();
  const link = `${location.origin}${location.pathname}?c=${CLUB_ID}`;
  const box = h('section', { class: 'block stack' }, h('h2', {}, `${SERVICE_NAME}에 클럽 공개`));
  if (p === undefined) return box.append(h('p', { class: 'muted small' }, '불러오는 중…')), [box];
  if (!u) {
    box.append(h('p', { class: 'muted small' }, `클럽 찾기 · 가입 신청 · 승인을 쓰려면 관리자도 ${isDemoAuth ? '체험' : '구글'} 계정으로 로그인해야 해요. '내 정보 → 계정 연결'에서 연결해 주세요.`));
    return [box];
  }
  const region = h('input', { class: 'input', value: p?.region || '', maxLength: 20, placeholder: '예) 고양시 일산' });
  const intro = h('textarea', { class: 'input', rows: 3, maxLength: 200, placeholder: '모임 요일 · 시간 · 코트 · 분위기' });
  intro.value = p?.intro || '';
  let vis = p?.visibility || 'public';
  let open = p ? p.open !== false : true;
  const visBox = h('div');
  const drawVis = () =>
    visBox.replaceChildren(
      h('div', { class: 'seg small' }, [['public', '검색 공개'], ['invite', '초대 전용']].map(([k, l]) => h('button', { type: 'button', class: vis === k ? 'on' : '', onclick: () => { vis = k; drawVis(); } }, l))),
      h('p', { class: 'muted small' }, vis === 'public' ? '누구나 클럽 찾기에서 보고 가입 신청할 수 있어요' : '초대 링크를 받은 사람만 가입 신청할 수 있어요')
    );
  drawVis();
  const openBox = LEGACY_CLUBS.includes(CLUB_ID) && h('label', { class: 'check feat' }, h('input', { type: 'checkbox', checked: open, onchange: (e) => (open = e.target.checked) }), h('span', {}, h('strong', {}, '이름 + PIN 로그인도 계속 허용'), h('small', { class: 'muted' }, '모든 회원이 계정을 연결하면 끄세요. 끄면 계정 연결된 회원만 기록을 바꿀 수 있어요')));

  const save = async () => {
    const st = settings();
    const fields = { name: clubName(), sport: st.sport || 'tennis', region: region.value.trim(), intro: intro.value.trim(), visibility: vis, memberCount: state.players.filter((x) => x.active !== false && !x.deleted).length };
    if (LEGACY_CLUBS.includes(CLUB_ID)) fields.open = open;
    // 관리자(설정의 관리자 회원)에 연결된 계정이 클럽 관리자
    const adminUid = state.players.find((x) => x.id === st.adminId)?.uid;
    if (adminUid) fields.admins = [adminUid];
    try {
      if (!p) {
        const doc = { id: CLUB_ID, ...fields, admins: [u.uid], plan: 'free', createdAt: Date.now() };
        await sbatch([putOp(`clubs/${CLUB_ID}`, doc)]);
        setClubProfile(doc);
      } else {
        await sbatch([putOp(`clubs/${CLUB_ID}`, fields, true)]);
        setClubProfile({ ...p, ...fields });
      }
      toast('저장했어요');
      rerender();
    } catch (e) {
      toast(niceError(e));
    }
  };
  box.append(
    ...[
    !p && h('p', { class: 'muted small' }, '아직 서비스에 등록 전이에요. 저장하면 클럽 찾기 · 가입 신청을 쓸 수 있어요.'),
    !p && LEGACY_CLUBS.includes(CLUB_ID) && h('p', { class: 'muted small' }, "예전부터 쓰던 클럽이라 서비스 운영자만 등록할 수 있어요. '내 정보 → 내 클럽 → 서비스 운영자 화면'에서 먼저 운영자로 등록해 주세요."),
    field('지역', region),
    field('소개', intro),
    field('공개 방식', visBox),
    openBox,
    p && h('p', { class: 'muted small' }, `요금제: ${planOf(p).label}${planOf(p).limit ? ` (회원 ${planOf(p).limit}명까지)` : ''} · 베타 기간 무료. 요금제: ${Object.values(PLANS).map((x) => `${x.label} ${x.price ? x.price.toLocaleString() + '원' : '0원'}`).join(' / ')}`),
    h('div', { class: 'row gap' }, h('button', { class: 'btn ghost grow', onclick: () => shareText(`[${clubName()}] 가입 신청 링크\n${link}`, link) }, '초대 링크 보내기'), h('button', { class: 'btn primary grow', onclick: save }, p ? '공개 정보 저장' : '서비스에 등록')),
    ].filter(Boolean)
  );
  return [box];
}

// 구글 로고 (공식 4색 G)
function googleMark() {
  const span = h('span', { class: 'g-mark', 'aria-hidden': 'true' });
  span.innerHTML =
    '<svg viewBox="0 0 48 48" width="20" height="20"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  return span;
}

// 카카오 말풍선 로고
function kakaoMark() {
  const span = h('span', { class: 'g-mark', 'aria-hidden': 'true' });
  span.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="#191919" d="M12 3C6.48 3 2 6.48 2 10.78c0 2.77 1.86 5.2 4.66 6.58-.15.53-.98 3.4-1.01 3.62 0 0-.02.17.09.23.11.06.24.01.24.01.31-.04 3.62-2.37 4.19-2.77.6.08 1.21.13 1.83.13 5.52 0 10-3.48 10-7.8S17.52 3 12 3z"/></svg>';
  return span;
}
