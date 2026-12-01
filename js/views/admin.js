import { h, sheet, toast, field, select, go, confirmSheet, empty, ntrpText, levelLabel, levelInput } from '../ui.js';
import { isOpenClub } from '../account.js';
import { state, me, isAdmin, settings, derived, today, fmtShort, careerText, hashPin, session, customItems, seasonList, currentSeason } from '../store.js';
import { ratingToNtrp, RULES } from '../rules.js';
import { put, remove, batch, uid, db, COLLECTIONS } from '../db.js';
import { pageHead, backLink, linkRow, playerForm, genderPicker, GENDER_LABEL } from './common.js';
import { seedDemo } from '../demo.js';
import { itemsAdmin } from './admin-items.js';
import { ballsAdmin } from './admin-balls.js';
import { venuesAdmin } from './admin-venues.js';
import { venueList } from './schedule.js';
import { clubBlock } from './admin-club.js';
import { requestsAdmin, pendingMembers, pendingBlock, linkedBlock } from './join.js';
import { grantSection } from './admin-balls.js';
import { CLUB_ID, isHomeClub } from '../club.js';

const guard = () => {
  if (isAdmin()) return null;
  return h('div', { class: 'page' }, backLink('#/me'), empty('관리자만 볼 수 있는 화면이에요'));
};

export function adminView(sub) {
  const g = guard();
  if (g) return g;
  if (sub === 'players') return playersAdmin();
  if (sub === 'coins') return coinsAdmin();
  if (sub === 'seasons') return seasonsAdmin();
  if (sub === 'settings') return settingsAdmin();
  if (sub === 'data') return dataAdmin();
  // 아바타 아이템은 서비스 운영자 화면으로 옮김 (v1.40.0~)
  if (sub === 'items') return location.replace('#/hub/ops/items'), h('div');
  if (sub === 'balls') return ballsAdmin();
  if (sub === 'venues') return venuesAdmin();
  if (sub === 'requests') return requestsAdmin();
  const checks = ntrpChecks();
  const zero = state.players.filter((p) => p.active !== false && (derived().coins.bal.get(p.id) ?? 0) <= 0).length;
  return h(
    'div',
    { class: 'page' },
    backLink('#/me', '내 정보'),
    pageHead('관리자', 'Admin'),
    checks.length > 0 &&
      h(
        'section',
        { class: 'block stack' },
        h('h2', {}, `${levelLabel()} 확인 필요 ${checks.length}명`),
        h('p', { class: 'muted small' }, `경기 결과로 계산한 추정 NTRP가 등록 NTRP와 ${NTRP_GAP} 이상 달라요. 회원 관리에서 NTRP를 고치면 지난 경기까지 다시 계산돼요.`),
        h(
          'div',
          { class: 'rank-list' },
          checks.map(({ p, est, gap, games }) =>
            h(
              'a',
              { class: 'rank-row', href: '#/admin/players' },
              h('span', { class: 'rank-main' }, h('strong', {}, p.name), h('small', {}, `등록 ${ntrpText(p.ntrp)} → 추정 ${ntrpText(est)} · ${games}경기`)),
              h('span', { class: 'sp' }, `${gap > 0 ? '▲' : '▼'}${Math.abs(gap).toFixed(1)}`)
            )
          )
        )
      ),
    h(
      'nav',
      { class: 'menu' },
      linkRow('회원 관리 · 가입 신청', '#/admin/players', pendingMembers().length ? h('span', { class: 'new-badge' }, `새 신청 ${pendingMembers().length}`) : `${state.players.filter((p) => p.active !== false).length}명 ›`),
      linkRow('코인 · 볼 지급', '#/admin/coins', zero ? `코인 0개 ${zero}명 ›` : '›'),
      linkRow('경기장 관리', '#/admin/venues', `${venueList().length}곳 ›`),
      linkRow('시즌', '#/admin/seasons', `${currentSeason()?.name || ''} ›`),
      linkRow('볼 적립 · 주간 미션', '#/admin/balls'),
      linkRow('클럽 설정', '#/admin/settings'),
      linkRow('백업 · 복원', '#/admin/data')
    )
  );
}

// 추정 NTRP가 등록 NTRP와 0.5 이상 차이 나는 회원 (적응 기간이 끝난 회원만)
export const NTRP_GAP = 0.5;
export function ntrpChecks() {
  const { ratings, allStats } = derived();
  return state.players
    .filter((p) => p.active !== false && (allStats.get(p.id)?.games || 0) >= RULES.provisionalGames)
    .map((p) => ({ p, est: ratingToNtrp(ratings.get(p.id)), games: allStats.get(p.id).games }))
    .map((x) => ({ ...x, gap: x.est - (Number(x.p.ntrp) || 3) }))
    .filter((x) => Math.abs(x.gap) >= NTRP_GAP - 1e-9)
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
}

// ── 회원 ──────────────────────────────────────────────
function playersAdmin() {
  const { coins } = derived();
  const flag = new Map(ntrpChecks().map((x) => [x.p.id, x.est]));
  // 삭제한 회원(deleted)은 목록에서 숨김 — 지난 경기 이름 · 상대 레이팅을 지키려고 문서는 남김 (v1.27.8~)
  const list = state.players.filter((p) => !p.deleted).sort((a, b) => (a.active === false) - (b.active === false) || a.name.localeCompare(b.name, 'ko'));
  const open = (p) =>
    sheet(p ? `${p.name} 수정` : '회원 추가', (close) =>
      h(
        'div',
        { class: 'stack' },
        playerForm(p, {
          admin: true,
          onSaved: () => {
            close();
            toast('저장했어요');
          },
        }).node,
        p && p.id !== settings().adminId && h('button', { class: 'btn ghost danger block', onclick: () => deletePlayer(p, close) }, '회원 삭제')
      )
    );
  return h(
    'div',
    { class: 'page' },
    backLink('#/admin', '관리자'),
    pageHead('회원 관리', 'Members', h('button', { class: 'btn primary small', onclick: () => open(null) }, '+ 추가')),
    pendingBlock(),
    isOpenClub() && h('p', { class: 'muted small' }, 'PIN을 잊은 회원은 수정 → PIN 변경에 새 PIN을 입력해 알려주세요.'),
    h(
      'div',
      { class: 'rank-list' },
      list.map((p) =>
        h(
          'button',
          { class: 'rank-row' + (p.active === false ? ' dim' : ''), onclick: () => open(p) },
          h('span', { class: 'rank-main' }, h('strong', {}, p.name, p.id === settings().adminId ? ' · 관리자' : ''), h('small', {}, `${GENDER_LABEL[p.gender] || '성별 미입력'} · ${levelLabel()} ${ntrpText(p.ntrp)} · 구력 ${careerText(p.since)}${p.active === false ? ' · 비활성' : ''}${flag.has(p.id) ? ` · ⚠ 추정 ${flag.get(p.id).toFixed(1)}` : ''}`)),
          h('span', { class: 'sp' }, coins.bal.get(p.id) ?? 0, h('small', {}, '코인'))
        )
      )
    ),
    linkedBlock(),
    guestMoveBlock()
  );
}

// ── 회원 삭제 (v1.27.8~) ─────────────────────────────
//   경기 기록이 없으면 회원과 출석 · 코인 · 볼 · 아바타 · 랠리 기록까지 완전히 지움
//   경기 기록이 있으면 문서를 지우면 같이 뛴 회원의 경기가 '게스트 경기'로 바뀌어 레이팅이 달라지므로
//   deleted 표시만 하고 모든 목록에서 숨김 (지난 경기에는 이름이 그대로 남음)
async function deletePlayer(p, closeSheet) {
  const played = state.matches.some((m) => [...m.teamA, ...m.teamB].includes(p.id));
  const msg = played
    ? `${p.name}님을 삭제할까요?\n\n모든 목록 · 순위 · 대진에서 사라지고 로그인할 수 없어요.\n같이 뛴 회원의 레이팅이 바뀌지 않도록 지난 경기 기록에는 이름이 남아요.\n되돌릴 수 없어요.`
    : `${p.name}님을 삭제할까요?\n\n경기 기록이 없어 출석 · 코인 · 볼 · 아바타 기록까지 모두 지워요.\n되돌릴 수 없어요.`;
  const ok = await confirmSheet('회원 삭제', msg, '삭제', true);
  if (!ok) return;
  if (played) {
    // 앞으로 있을 일정의 참가 신청(도착 전)은 지움
    const t = today();
    await batch([
      { type: 'put', col: 'players', doc: { ...p, active: false, deleted: true, deletedAt: Date.now() } },
      ...state.attendance.filter((a) => a.playerId === p.id && !a.arrived && (a.date || '') >= t).map((a) => ({ type: 'del', col: 'attendance', id: a.id })),
    ]);
  } else {
    const mine = (col) => (state[col] || []).filter((x) => x.playerId === p.id).map((x) => ({ type: 'del', col, id: x.id }));
    await batch([
      ...['attendance', 'coinLogs', 'purchases', 'ballLogs', 'rallyScores'].flatMap(mine),
      ...(state.avatars.some((a) => a.id === p.id) ? [{ type: 'del', col: 'avatars', id: p.id }] : []),
      { type: 'del', col: 'players', id: p.id },
    ]);
  }
  closeSheet();
  toast(`${p.name}님을 삭제했어요`);
}

// ── 게스트 기록 → 회원 (v1.27.7~) ───────────────────────
// 게스트로 경기한 뒤 회원이 된 사람: 그 게스트의 경기 · 출석을 회원 것으로 바꿈
//   경기의 teamA · teamB 안 게스트 id → 회원 id, 출석 문서도 회원 id로 다시 만들고 게스트 문서는 지움
//   레이팅 · 순위 · 코인은 경기 기록에서 다시 계산되므로 따로 고칠 것 없음
function guestMoveBlock() {
  const used = (gid) => state.matches.filter((m) => [...m.teamA, ...m.teamB].includes(gid));
  const guests = state.guests
    .map((g) => ({ g, ms: used(g.id) }))
    .filter((x) => x.ms.length)
    .sort((a, b) => (b.g.createdAt || 0) - (a.g.createdAt || 0));
  if (!guests.length) return null;
  const members = state.players.filter((p) => p.active !== false).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const open = ({ g, ms }) =>
    sheet(`게스트 ${g.name} 기록 옮기기`, (close) => {
      const same = members.find((p) => p.name.trim() === g.name.trim());
      const to = select({ class: 'input' }, [['', '회원 선택'], ...members.map((p) => [p.id, p.name])], same?.id || '');
      const friendly = ms.filter((m) => m.type === 'friendly').length;
      const ok = async () => {
        const pid = to.value;
        if (!pid) return toast('회원을 선택해 주세요');
        const p = members.find((x) => x.id === pid);
        const clash = ms.find((m) => [...m.teamA, ...m.teamB].includes(pid));
        if (clash) return toast(`${p.name}님이 이미 같은 경기에 있어요`);
        const yes = await confirmSheet('기록 옮기기', `게스트 ${g.name}의 경기 ${ms.length}개를 ${p.name}님 기록으로 옮길까요?\n옮긴 뒤엔 레이팅 · 순위에 반영돼요.`, '옮기기');
        if (!yes) return;
        const sw = (ids) => ids.map((id) => (id === g.id ? pid : id));
        const ops = ms.map((m) => ({ type: 'put', col: 'matches', doc: { ...m, teamA: sw(m.teamA), teamB: sw(m.teamB), history: [...(m.history || []), { by: me().id, at: Date.now(), guestTo: pid, from: g.id }] } }));
        for (const a of state.attendance.filter((x) => x.playerId === g.id)) {
          const nid = `${a.scheduleId}_${pid}`;
          const mine = state.attendance.find((x) => x.id === nid);
          if (!mine) ops.push({ type: 'put', col: 'attendance', doc: { ...a, id: nid, playerId: pid, isGuest: false } });
          else if (a.arrived && !mine.arrived) ops.push({ type: 'put', col: 'attendance', doc: { ...mine, arrived: true } });
          ops.push({ type: 'del', col: 'attendance', id: a.id });
        }
        ops.push({ type: 'del', col: 'guests', id: g.id });
        await batch(ops);
        close();
        toast(`${p.name}님 기록으로 옮겼어요`);
      };
      return h(
        'div',
        { class: 'stack' },
        h('p', { class: 'muted small' }, `게스트로 한 경기 ${ms.length}개 (${[...new Set(ms.map((m) => m.date))].map(fmtShort).join(', ')})`),
        friendly > 0 && h('p', { class: 'muted small' }, `그중 친선전 ${friendly}개는 원래 레이팅에 안 들어가요.`),
        field('옮길 회원', to),
        h('button', { class: 'btn primary block', onclick: ok }, '옮기기')
      );
    });
  return h(
    'section',
    { class: 'block stack' },
    h('h2', {}, '게스트 기록 → 회원'),
    h('p', { class: 'muted small' }, '게스트로 경기한 뒤 회원이 된 사람은 여기서 그날 경기를 회원 기록으로 옮기면 레이팅 · 순위에 들어가요.'),
    h(
      'div',
      { class: 'rank-list' },
      guests.map((x) =>
        h('button', { class: 'rank-row', onclick: () => open(x) }, h('span', { class: 'rank-main' }, h('strong', {}, x.g.name, ' · 게스트'), h('small', {}, `경기 ${x.ms.length}개 · ${fmtShort(x.ms[0].date)}`)), h('span', { class: 'muted' }, '›'))
      )
    )
  );
}

// ── 코인 ──────────────────────────────────────────────
// 코인 · 볼 지급 (v1.45.0~ 한 화면, 위 탭으로 바꿈)
let grantTab = 'coin';
function coinsAdmin() {
  const box = h('div');
  const tabs = h('div', { class: 'seg sub-seg' });
  const draw = () => {
    tabs.replaceChildren(...[['coin', '코인'], ['ball', '볼']].map(([k, l]) => h('button', { type: 'button', class: grantTab === k ? 'on' : '', onclick: () => { grantTab = k; draw(); } }, l)));
    box.replaceChildren(...(grantTab === 'ball' ? [grantSection()] : coinGrant()));
  };
  draw();
  return h('div', { class: 'page' }, backLink('#/admin', '관리자'), pageHead('코인 · 볼 지급', 'Coins · Balls'), h('div', { class: 'sticky-bar' }, tabs), box);
}

function coinGrant() {
  const { coins } = derived();
  const list = state.players.filter((p) => p.active !== false).sort((a, b) => (coins.bal.get(a.id) ?? 0) - (coins.bal.get(b.id) ?? 0));
  const picked = new Set();
  const amount = h('input', { class: 'input', type: 'number', value: 3, step: 1 });
  const reason = h('input', { class: 'input', value: '관리자 지급', maxLength: 30 });
  const submit = async () => {
    const n = Math.trunc(Number(amount.value));
    if (!picked.size) return toast('회원을 선택해 주세요');
    if (!n) return toast('수량을 입력해 주세요');
    const ok = await confirmSheet('코인 조정', `${picked.size}명에게 ${n > 0 ? '+' : ''}${n}개씩 ${n > 0 ? '지급' : '회수'}할까요?`, '확인');
    if (!ok) return;
    await batch([...picked].map((pid) => ({ type: 'put', col: 'coinLogs', doc: { id: uid('c_'), playerId: pid, amount: n, reason: reason.value.trim() || '관리자 조정', date: today(), by: me().id, at: Date.now() } })));
    toast('반영했어요');
  };
  const logs = [...state.coinLogs].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 20);
  return [
    h(
      'section',
      { class: 'block' },
      h('p', { class: 'muted small' }, '코인전 코인이에요. 숫자 = 지금 가진 코인 (적은 순)'),
      h('h2', {}, '1. 회원 선택'),
      h(
        'div',
        { class: 'pick-grid' },
        list.map((p) =>
          h(
            'button',
            { class: 'chip big' + ((coins.bal.get(p.id) ?? 0) <= 0 ? ' alert' : ''), onclick: (e) => { picked.has(p.id) ? picked.delete(p.id) : picked.add(p.id); e.currentTarget.classList.toggle('on'); } },
            p.name,
            h('small', {}, ` ${coins.bal.get(p.id) ?? 0}`)
          )
        )
      ),
      h('h2', {}, '2. 수량 · 사유'),
      h('div', { class: 'grid2' }, field('수량 (회수는 음수)', amount), field('사유', reason)),
      h('button', { class: 'btn primary block', onclick: submit }, '반영')
    ),
    logs.length > 0 &&
      h(
        'section',
        { class: 'block' },
        h('h2', {}, '최근 조정 내역'),
        h('ul', { class: 'ledger' }, logs.map((l) => h('li', {}, h('span', { class: 'muted small' }, fmtShort(l.date)), h('span', { class: 'grow' }, `${state.players.find((p) => p.id === l.playerId)?.name || '?'} · ${l.reason}`), h('strong', {}, (l.amount > 0 ? '+' : '') + l.amount), h('button', { class: 'link danger small', onclick: async () => (await confirmSheet('내역 삭제', '이 조정 내역을 삭제할까요?', '삭제', true)) && remove('coinLogs', l.id) }, '삭제'))))
      ),
  ];
}

// ── 시즌 ──────────────────────────────────────────────
// 반기 고정 (v1.27.8~): 날짜를 넣지 않고 자동으로 생기고 넘어감. 이름만 바꿀 수 있음
function seasonsAdmin() {
  const st = settings();
  const t = today();
  const list = seasonList();
  const rename = (s) =>
    sheet(`${s.name} 이름 바꾸기`, (close) => {
      const name = h('input', { class: 'input', value: s.name, maxLength: 20 });
      const ok = async () => {
        if (!name.value.trim()) return toast('이름을 입력해 주세요');
        const doc = { id: s.id, name: name.value.trim(), start: s.start, end: s.end };
        await put('settings', { ...st, seasons: [...(st.seasons || []).filter((x) => !(x.start === s.start && x.end === s.end)), doc] });
        close();
      };
      return h('div', { class: 'stack' }, field('이름', name), h('button', { class: 'btn primary block', onclick: ok }, '저장'));
    });
  const left = (s) => Math.ceil((new Date(s.end + 'T23:59:59') - new Date(t + 'T00:00:00')) / 864e5);
  return h(
    'div',
    { class: 'page' },
    backLink('#/admin', '관리자'),
    pageHead('시즌', 'Seasons'),
    h('p', { class: 'muted small' }, '시즌은 반기로 고정돼요. 1~6월은 상반기, 7~12월은 하반기 시즌이에요. 날짜가 되면 새 시즌이 자동으로 시작되고, 지난 시즌 순위는 순위 화면에서 계속 볼 수 있어요. 레이팅과 코인은 시즌과 상관없이 쌓여요.'),
    h(
      'nav',
      { class: 'menu' },
      list.map((s) =>
        h(
          'div',
          { class: 'link-row' },
          h('span', {}, h('strong', {}, s.name, t >= s.start && t <= s.end ? ` · 진행 중 (${left(s)}일 남음)` : ''), h('br'), h('small', { class: 'muted' }, `${s.start} ~ ${s.end}`)),
          h('span', { class: 'row gap' }, h('a', { class: 'btn small ghost', href: `#/rank/official/${s.id}` }, '순위'), h('button', { class: 'btn small ghost', onclick: () => rename(s) }, '이름'))
        )
      )
    )
  );
}

// ── 설정 ──────────────────────────────────────────────
function settingsAdmin() {
  const st = settings();
  const f = {
    initialCoins: h('input', { class: 'input', type: 'number', min: 0, value: st.initialCoins }),
    attendCoin: h('input', { class: 'input', type: 'number', min: 0, value: st.attendCoin }),
    minGames: h('input', { class: 'input', type: 'number', min: 0, value: st.minGames }),
    loanAmount: h('input', { class: 'input', type: 'number', min: 1, value: st.loanAmount }),
    admin: select({ class: 'input' }, state.players.filter((p) => p.active !== false).map((p) => [p.id, p.name]), st.adminId),
  };
  const save = async () => {
    const next = {
      ...st,
      initialCoins: Number(f.initialCoins.value) || 0,
      attendCoin: Number(f.attendCoin.value) || 0,
      minGames: Number(f.minGames.value) || 0,
      loanAmount: Math.max(1, Number(f.loanAmount.value) || 3),
    };
    if (f.admin.value !== st.adminId) {
      const ok = await confirmSheet('관리자 변경', `관리자를 ${state.players.find((p) => p.id === f.admin.value)?.name}님으로 넘길까요?\n저장 후 내 관리자 권한은 사라져요.`, '넘기기', true);
      if (!ok) return;
      next.adminId = f.admin.value;
    }
    await put('settings', next);
    toast('저장했어요');
    if (next.adminId !== st.adminId) go('#/me');
  };
  return h(
    'div',
    { class: 'page' },
    backLink('#/admin', '관리자'),
    pageHead('클럽 설정', 'Settings'),
    ...clubBlock(),
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '코인 · 순위 · 관리자'),
      h('div', { class: 'grid2' }, field('가입 지급 코인', f.initialCoins), field('출석 코인', f.attendCoin)),
      field('순위 최소 경기 수', f.minGames),
      field('대출 1회 지급 코인', f.loanAmount, '잔액 0 이하 · 남은 대출 없을 때 신청 가능'),
      field('관리자', f.admin, '관리자는 1명입니다'),
      h('p', { class: 'muted small' }, '가입·출석 코인 값을 바꾸면 과거 내역도 새 값으로 다시 계산돼요.'),
      h('button', { class: 'btn primary block', onclick: save }, '저장')
    )
  );
}

// ── 백업 ──────────────────────────────────────────────
function dataAdmin() {
  const exportJson = () => {
    const data = Object.fromEntries(COLLECTIONS.map((c) => [c, state[c]]));
    const blob = new Blob([JSON.stringify({ app: 'offcourt', at: new Date().toISOString(), data }, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `offcourt-backup-${today()}.json` });
    a.click();
  };
  const file = h('input', { type: 'file', accept: 'application/json', class: 'input' });
  const importJson = async () => {
    const f = file.files[0];
    if (!f) return toast('파일을 선택해 주세요');
    let parsed;
    try {
      parsed = JSON.parse(await f.text());
    } catch {
      return toast('올바른 백업 파일이 아니에요');
    }
    if (parsed.app !== 'offcourt') return toast('Offcourt 백업 파일이 아니에요');
    const ok = await confirmSheet('복원', '현재 모든 데이터를 지우고 백업 파일 내용으로 바꿀까요?\n되돌릴 수 없어요. 먼저 현재 데이터를 백업해 두세요.', '복원', true);
    if (!ok) return;
    await db.replaceAll(parsed.data);
    toast('복원했어요');
  };
  return h(
    'div',
    { class: 'page' },
    backLink('#/admin', '관리자'),
    pageHead('백업 · 복원', 'Data'),
    h('section', { class: 'block stack' }, h('h2', {}, '백업 내려받기'), h('p', { class: 'muted small' }, '시즌이 끝날 때마다 받아 두는 걸 추천해요.'), h('button', { class: 'btn primary block', onclick: exportJson }, 'JSON 백업 다운로드')),
    h('section', { class: 'block stack' }, h('h2', {}, '백업에서 복원'), file, h('button', { class: 'btn ghost danger block', onclick: importJson }, '복원하기')),
    db.mode === 'local' &&
      h(
        'section',
        { class: 'block stack' },
        h('h2', {}, '체험 모드'),
        h('p', { class: 'muted small' }, '지금은 이 브라우저에만 저장돼요. 회원끼리 공유하려면 README의 Firebase 연결을 진행하세요.'),
        h('button', { class: 'btn ghost danger block', onclick: async () => { if (await confirmSheet('초기화', '이 기기의 모든 데이터를 삭제할까요?', '삭제', true)) { await db.replaceAll({}); session.clear(); go('#/'); } } }, '이 기기 데이터 초기화')
      )
  );
}

// ── 첫 실행 설정 ───────────────────────────────────────
export function setupView() {
  const name = h('input', { class: 'input', placeholder: '관리자 이름' });
  const since = h('input', { class: 'input', type: 'month' });
  const ntrp = levelInput();
  const pin = h('input', { class: 'input', type: 'password', inputMode: 'numeric', maxLength: 4, placeholder: '숫자 4자리' });
  const gender = genderPicker('');
  const seasonName = h('input', { class: 'input', value: `${new Date().getFullYear()} S${new Date().getMonth() < 6 ? 1 : 2}` });
  const club = h('input', { class: 'input', maxLength: 20, value: isHomeClub ? 'Offcourt' : '', placeholder: '예) 일산 테니스 클럽' });
  const go1 = async () => {
    if (!club.value.trim()) return toast('클럽 이름을 입력해 주세요');
    if (!name.value.trim()) return toast('이름을 입력해 주세요');
    if (!gender.value()) return toast('성별을 선택해 주세요');
    if (!/^\d{4}$/.test(pin.value)) return toast('PIN은 숫자 4자리예요');
    const id = uid('p_');
    const y = new Date().getFullYear();
    const half = new Date().getMonth() < 6;
    await batch([
      { type: 'put', col: 'players', doc: { id, name: name.value.trim(), since: since.value, ntrp: Number(ntrp.value) || 3, gender: gender.value(), active: true, createdAt: Date.now(), pinHash: await hashPin(pin.value, id) } },
      { type: 'put', col: 'settings', doc: { ...settings(), id: 'main', clubName: club.value.trim(), adminId: id, seasons: [{ id: uid('season_'), name: seasonName.value.trim() || `${y}`, start: half ? `${y}-01-01` : `${y}-07-01`, end: half ? `${y}-06-30` : `${y}-12-31` }] } },
    ]);
    session.set(id);
    toast('클럽 개설 완료!');
    go('#/');
  };
  return h(
    'div',
    { class: 'page setup' },
    h('section', { class: 'hero' }, h('div', { class: 'hero-top' }, h('span', {}, 'Setup'), h('span', {}, 'Step 1/1')), isHomeClub ? h('div', { class: 'wordmark' }, h('em', {}, 'Off'), 'court') : h('div', { class: 'wordmark' }, '새 클럽'), h('div', { class: 'hero-bottom' }, h('span', {}, '클럽 첫 설정'), h('span', {}, isHomeClub ? '' : `?c=${CLUB_ID}`))),
    h(
      'section',
      { class: 'block stack' },
      field('클럽 이름', club),
      h('h2', {}, '관리자 등록'),
      h('p', { class: 'muted small' }, '처음 등록하는 사람이 관리자가 됩니다. 나중에 다른 회원에게 넘길 수 있어요.'),
      field('이름', name),
      field('성별', gender.node),
      h('div', { class: 'grid2' }, field('구력 (시작 연월)', since), field(levelLabel(), ntrp)),
      field('PIN', pin),
      field('첫 시즌 이름', seasonName),
      h('button', { class: 'btn primary block', onclick: go1 }, '시작하기')
    ),
    db.mode === 'local' &&
      h('section', { class: 'block stack' }, h('h2', {}, '먼저 둘러보기'), h('p', { class: 'muted small' }, '가상의 회원 14명과 경기 기록이 들어간 데모로 시작합니다. 관리자 PIN은 0000.'), h('button', { class: 'btn ghost block', onclick: async () => { await seedDemo(); go('#/'); } }, '데모 데이터로 체험하기'))
  );
}
