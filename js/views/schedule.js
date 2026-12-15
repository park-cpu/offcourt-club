import { h, sheet, toast, field, go, confirmSheet, empty, ntrpText, select, levelLabel, levelInput } from '../ui.js';
import { sport } from '../sport.js';
import {
  state, me, isAdmin, today, weekStart, addDays, parseYmd, DOW, fmtDate, attendanceOf, scheduleById, courtsOf, person, matchesOf, rosterOf, capacityOf, countText, kindOf, SESSION_KINDS,
} from '../store.js';
import { put, remove, batch, uid } from '../db.js';
import { settings, scheduleEnded, ratingOf } from '../store.js';
import { weatherChip } from '../weather.js';
import { bookingCard } from './booking.js';
import { shareButton, scheduleText } from '../share.js';
import { trainingBlock } from './training.js';
import { featureOn } from '../features.js';
import { feeBlock, feeFields, feeOpen, feeOpenAt, hasFee } from './fee.js';
import { chatBlock, lateButton, lateText } from './chat.js';
import { tierBadge } from '../tier.js';

// 네이버 지도: 지도 링크가 있으면 그것, 없으면 주소(없으면 경기장명)로 검색
export const mapUrlOf = (s) => (s.mapUrl && /^https?:\/\//.test(s.mapUrl) ? s.mapUrl : `https://map.naver.com/p/search/${encodeURIComponent(s.address || s.venue || '')}`);
// 경기장 목록: settings.venues = [{id, name, address, mapUrl}]. 아직 없으면 지난 일정의 경기장명으로 임시 목록
export const venueList = () => {
  const saved = settings().venues;
  if (Array.isArray(saved)) return saved;
  const seen = new Map();
  [...state.schedules].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).forEach((x) => {
    if (x.venue && !seen.has(x.venue)) seen.set(x.venue, { id: 'v_' + (seen.size + 1), name: x.venue, address: x.address || '', mapUrl: x.mapUrl || '' });
  });
  return [...seen.values()];
};
export const mapLink = (s, cls = '') => s.venue && h('a', { class: 'map-link ' + cls, href: mapUrlOf(s), target: '_blank', rel: 'noopener' }, '지도 ›');
// 일정 수정 · 삭제: 등록한 사람 (+ 관리자)
// 일정 종류 표시 (v1.29.0~)
export const kindBadge = (s, cls = '') => h('span', { class: `kind kind-${kindOf(s)} ${cls}` }, SESSION_KINDS[kindOf(s)]);

export const canEditSchedule = (s) => { const u = me(); return !!u && (s.createdBy === u.id || isAdmin()); };

import { requireLogin, pageHead, backLink, nameTag, genderPicker, GENDER_LABEL } from './common.js';

// 일정 탭 위 '주간 일정 | 내 일정 모아보기' (v1.43.0~)
export const weekTabs = (cur) =>
  h('div', { class: 'seg small' }, h('a', { href: '#/week', class: cur === 'week' ? 'on' : '' }, '주간 일정'), h('a', { href: '#/week/mine', class: cur === 'mine' ? 'on' : '' }, '내 일정 모아보기'));

// ── 주간 일정 ─────────────────────────────────────────
export function weekView(param) {
  const t = today();
  const start = weekStart(param || t);
  const end = addDays(start, 6);
  const s0 = parseYmd(start);
  const s1 = parseYmd(end);
  const label = `${s0.getMonth() + 1}.${s0.getDate()} – ${s1.getMonth() + 1}.${s1.getDate()}`;

  const nav = h(
    'div',
    { class: 'week-nav' },
    h('a', { class: 'icon-btn', href: `#/week/${addDays(start, -7)}`, 'aria-label': '이전 주' }, '‹'),
    h('button', { class: 'week-label', onclick: () => go('#/week') }, label, start <= t && t <= end ? '' : h('small', {}, ' · 이번 주로')),
    h('a', { class: 'icon-btn', href: `#/week/${addDays(start, 7)}`, 'aria-label': '다음 주' }, '›')
  );

  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    const d = parseYmd(date);
    const list = state.schedules.filter((s) => s.date === date).sort((a, b) => a.start.localeCompare(b.start));
    days.push(
      h(
        'div',
        { class: 'day' + (date === t ? ' is-today' : '') + (date < t ? ' is-past' : '') + (d.getDay() === 0 ? ' sun' : d.getDay() === 6 ? ' sat' : '') },
        h('div', { class: 'day-date' }, h('span', { class: 'dow' }, DOW[d.getDay()]), h('span', { class: 'num' }, d.getDate())),
        h(
          'div',
          { class: 'day-items' },
          list.length
            ? list.map((s) => {
                const mine = me() && attendanceOf(s.id).some((a) => a.playerId === me().id);
                return h(
                  'a',
                  { class: 'sch' + (mine ? ' mine' : ''), href: `#/s/${s.id}` },
                  h('div', {}, h('strong', {}, `${s.start}–${s.end}`, kindBadge(s)), h('span', {}, `${s.venue} · 코트 ${courtsOf(s).join(',') || '-'}`), weatherChip(s)),
                  h('span', { class: 'cnt' + (capacityOf(s) && attendanceOf(s.id).length >= capacityOf(s) ? ' full' : '') }, countText(s), h('small', {}, '명'))
                );
              })
            : h('button', { class: 'day-empty', onclick: () => editSchedule(null, date) }, date < t ? '—' : '+ 일정 추가')
        )
      )
    );
  }

  return h(
    'div',
    { class: 'page' },
    pageHead('일정', 'Weekly', h('button', { class: 'btn primary small', onclick: () => editSchedule(null, t > start && t <= end ? t : start < t ? t : start) }, '+ 등록')),
    h('div', { class: 'sticky-bar stack' }, weekTabs('week'), nav),
    h('div', { class: 'week' }, days),
    h('p', { class: 'muted small center' }, '굵은 테두리 = 내가 참가한 일정'),
    bookingCard() // 코트 예약 오픈 (v1.35.0~)
  );
}

// ── 일정 상세 ─────────────────────────────────────────
// 정산이 열리는 시각에 화면을 다시 그림 (보고 있는 일정 하나만)
let feeTimer = null;
const fmtClock = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function watchFeeOpen(s) {
  clearTimeout(feeTimer);
  const wait = feeOpenAt(s) - Date.now();
  if (hasFee(s) && wait > 0 && wait < 12 * 3600000) feeTimer = setTimeout(() => window.dispatchEvent(new Event('rerender')), wait + 500);
}

export function scheduleView(id) {
  const s = scheduleById(id);
  if (!s) return h('div', { class: 'page' }, backLink('#/week'), empty('삭제되었거나 없는 일정이에요'));
  watchFeeOpen(s);
  const u = me();
  const att = rosterOf(s);
  const cap = capacityOf(s);
  const confirmed = att.filter((a) => !a.waiting);
  const waiting = att.filter((a) => a.waiting);
  const myRow = u && att.find((a) => a.playerId === u.id);
  const mine = !!myRow;
  const full = cap > 0 && att.length >= cap;
  const canEdit = canEditSchedule(s);
  const d = parseYmd(s.date);
  const t = today();

  return h(
    'div',
    { class: 'page' },
    backLink(`#/week/${s.date}`, '주간 일정'),
    h(
      'section',
      { class: 'hero hero-sch' },
      h('div', { class: 'hero-top' }, h('span', {}, `${d.getFullYear()}`), h('span', {}, s.date === t ? 'TODAY' : DOW[d.getDay()] + '요일')),
      h('div', { class: 'sch-big' }, h('span', { class: 'num' }, `${d.getMonth() + 1}.${d.getDate()}`), h('span', { class: 'time' }, `${s.start}–${s.end}`)),
      h(
        'dl',
        { class: 'sch-dl' },
        h('dt', {}, '종류'), h('dd', {}, SESSION_KINDS[kindOf(s)]),
        h('dt', {}, '경기장'), h('dd', {}, s.venue, ' ', mapLink(s, 'on-blue'), s.address && h('small', { class: 'venue-addr' }, s.address)),
        h('dt', {}, '코트'), h('dd', {}, courtsOf(s).join(', ') || '-'),
        h('dt', {}, '예약자'), h('dd', {}, s.booker || '-'),
        cap > 0 && [h('dt', {}, '정원'), h('dd', {}, `${cap}명`)],
        weatherChip(s) && [h('dt', {}, '날씨'), h('dd', {}, weatherChip(s, 'on-blue'))],
        // 코트 예약 줄은 v1.47.13에 뺌 (사용자 지정 — 예약 안내는 일정 탭 카드 bookingCard만)
        s.note && [h('dt', {}, '메모'), h('dd', {}, s.note)]
      )
    ),
    h(
      'div',
      { class: 'row gap' },
      s.date >= t && !scheduleEnded(s) && h('button', { class: 'btn grow ' + (mine ? 'ghost' : 'primary'), onclick: () => toggleRsvp(s) }, rsvpLabel(mine, myRow, full)),
      // 늦참 (v1.51.0~)
      s.date >= t && lateButton(s, myRow),
      // 경기 시간이 끝나면 결과 보기 (v1.13.3~)
      u && scheduleEnded(s) && (kindOf(s) === 'practice' ? h('a', { class: 'btn primary grow', href: `#/play/${s.id}/att` }, '출석 보기 ›') : h('a', { class: 'btn primary grow', href: `#/play/${s.id}/${kindOf(s) === 'cup' ? 'cup' : 'done'}` }, kindOf(s) === 'cup' ? '대회 결과 ›' : '결과 보기 ›')),
      // 예상 대진 (v1.53.0~): 미래 매치 일정도 대진 화면에서 미리 짜 볼 수 있음
      u && s.date > t && kindOf(s) === 'match' && h('a', { class: 'btn ghost grow', href: `#/play/${s.id}/draw` }, '예상 대진 ›'),
      u && s.date <= t && !scheduleEnded(s) && h('a', { class: 'btn primary grow', href: `#/play/${s.id}` }, kindOf(s) === 'practice' ? '출석 · 커리큘럼 ›' : kindOf(s) === 'cup' ? '대회 진행 ›' : '출석 · 대진 ›')
    ),
    // 연습 일정은 훈련 커리큘럼 (v1.31.0~)
    kindOf(s) === 'practice' && featureOn('training') && trainingBlock(s, canEdit),
    // 정산 (v1.46.0~): 경기 끝나기 5분 전부터 참가 명단 대신 정산 칸 (v1.46.9~)
    feeOpen(s) && feeBlock(s, canEdit),
    !feeOpen(s) && h(
      'section',
      { class: 'block' },
      h(
        'div',
        { class: 'row between' },
        h('h2', {}, cap ? `참가 ${confirmed.length}/${cap}명` : `참가 ${att.length}명`),
        h('div', { class: 'row gap' }, shareButton('카톡 공유', () => scheduleText(s)), h('button', { class: 'btn small ghost', onclick: () => addGuest(s) }, '+ 게스트'))
      ),
      att.length ? h('ul', { class: 'people' }, confirmed.map((a) => personRow(a, u, s))) : h('p', { class: 'muted' }, '아직 참가자가 없어요'),
      waiting.length > 0 && [h('h2', { class: 'sub' }, `대기 ${waiting.length}명`), h('ul', { class: 'people waiting' }, waiting.map((a) => personRow(a, u, s)))],
      cap > 0 && h('p', { class: 'muted small' }, '정원이 차면 대기로 신청돼요. 누가 취소하면 먼저 신청한 대기자부터 자동으로 확정돼요.'),
      featureOn('fee') && hasFee(s) && h('p', { class: 'muted small fee-soon' }, `💰 정산은 경기 끝나기 5분 전(${fmtClock(feeOpenAt(s))})에 열려요`)
    ),
    // 일정 채팅 (v1.51.0~, 회원만)
    chatBlock(s),
    !canEdit && u && s.createdBy && h('p', { class: 'muted small center' }, `일정 수정은 등록한 ${person(s.createdBy).name}님만 할 수 있어요`),
    canEdit &&
      h(
        'div',
        { class: 'row gap' },
        h('button', { class: 'btn ghost grow', onclick: () => editSchedule(s) }, '일정 수정'),
        h('button', { class: 'btn ghost danger grow', onclick: () => deleteSchedule(s) }, '삭제')
      )
  );
}

const personRow = (a, u, s) => {
  const p = person(a.playerId);
  const info = a.isGuest
    ? `게스트 · ${GENDER_LABEL[p.gender] || ''} · ${levelLabel()} ${ntrpText(p.ntrp)} · 초대 ${person(p.invitedBy).name}`
    : `${GENDER_LABEL[p.gender] || ''} · 레이팅 ${Math.round(ratingOf(p.id))}`;
  return h(
    'li',
    {},
    a.waiting && h('span', { class: 'wait-no' }, `대기 ${a.waitNo}`),
    nameTag(a.playerId),
    !a.isGuest && tierBadge(a.playerId, { short: true }),
    h('span', { class: 'muted small' }, info),
    lateText(a, s) && h('span', { class: 'late-tag' }, lateText(a, s)),
    a.isGuest && u && h('button', { class: 'link danger small', onclick: () => removeAttendance(a) }, '삭제')
  );
};

const rsvpLabel = (mine, myRow, full) => (mine ? (myRow.waiting ? '대기 취소' : '참가 취소') : full ? '대기 신청' : '참가하기');

export async function toggleRsvp(s) {
  if (!requireLogin(() => toggleRsvp(s))) return;
  const u = me();
  const id = `${s.id}_${u.id}`;
  const existing = state.attendance.find((a) => a.id === id);
  if (existing) {
    if (matchesOf(s.id).some((m) => m.status !== 'queued' && [...m.teamA, ...m.teamB].includes(u.id)))
      return toast('이미 경기 기록이 있어 취소할 수 없어요');
    const planned = matchesOf(s.id).some((m) => m.status === 'queued' && [...m.teamA, ...m.teamB].includes(u.id));
    await remove('attendance', id);
    toast(planned ? "취소했어요. 예상 대진에 들어 있어 등록한 사람이 '다시 짜기'를 하면 빠져요" : '취소했어요');
  } else {
    const cap = capacityOf(s);
    const n = attendanceOf(s.id).length;
    if (cap && n >= cap && !(await confirmSheet('정원 마감', `정원 ${cap}명이 다 찼어요.\n대기 ${n - cap + 1}번으로 신청할까요?\n누가 취소하면 순서대로 자동 확정돼요.`, '대기 신청'))) return;
    await put('attendance', { id, scheduleId: s.id, date: s.date, playerId: u.id, isGuest: false, arrived: false, createdAt: Date.now(), by: u.id });
    toast(cap && n >= cap ? `대기 ${n - cap + 1}번으로 신청했어요` : '참가 완료');
  }
}

async function removeAttendance(a) {
  if (matchesOf(a.scheduleId).some((m) => [...m.teamA, ...m.teamB].includes(a.playerId))) return toast('경기 기록이 있어 삭제할 수 없어요');
  await remove('attendance', a.id);
}

export function addGuest(s, { arrived = false } = {}) {
  if (!requireLogin(() => addGuest(s, { arrived }))) return;
  sheet('게스트 추가', (close) => {
    const name = h('input', { class: 'input', placeholder: '게스트 이름', maxLength: 12 });
    const ntrp = levelInput(sport().level.newbie);
    const gender = genderPicker('');
    const save = async () => {
      if (!name.value.trim()) return toast('이름을 입력해 주세요');
      if (!gender.value()) return toast('성별을 선택해 주세요');
      const gid = uid('g_');
      const u = me();
      await batch([
        { type: 'put', col: 'guests', doc: { id: gid, name: name.value.trim(), ntrp: Number(ntrp.value) || 2.5, gender: gender.value(), invitedBy: u.id, scheduleId: s.id, createdAt: Date.now() } },
        { type: 'put', col: 'attendance', doc: { id: `${s.id}_${gid}`, scheduleId: s.id, date: s.date, playerId: gid, isGuest: true, arrived, createdAt: Date.now(), by: u.id } },
      ]);
      close();
      toast('게스트를 추가했어요');
    };
    return h(
      'div',
      { class: 'stack' },
      field('이름', name),
      field('성별', gender.node),
      field(`${levelLabel()} (대진 · 레이팅 계산용)`, ntrp),
      h('p', { class: 'muted small' }, `게스트가 낀 경기는 코인전이 불가해요. 공식전은 게스트를 입력한 ${levelLabel()} 실력으로 보고 같이 뛴 회원의 승패 · 레이팅 · 순위에 반영돼요.`),
      h('button', { class: 'btn primary block', onclick: save }, '추가')
    );
  });
}

export function editSchedule(s, date) {
  if (!requireLogin(() => editSchedule(s, date))) return;
  if (s && !canEditSchedule(s)) return toast('일정을 등록한 사람만 수정할 수 있어요');
  const last = [...state.schedules].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
  const base = s || { date: date || today(), start: last?.start || '07:00', end: last?.end || '09:00', venue: last?.venue || '', address: last?.address || '', mapUrl: last?.mapUrl || '', courts: last?.courts || '', capacity: last?.capacity || '', booker: me().name, kind: last ? kindOf(last) : 'match' };
  sheet(s ? '일정 수정' : '일정 등록', (close) => {
    const list = venueList();
    const NEW = '__new__';
    const cur = list.find((v) => v.name === base.venue);
    const f = {
      kind: kindPicker(kindOf(base)),
      date: datePicker(base.date),
      start: h('input', { class: 'input', type: 'time', value: base.start, step: 1800 }),
      end: h('input', { class: 'input', type: 'time', value: base.end, step: 1800 }),
      pick: select({ class: 'input' }, [...list.map((v) => [v.id, v.name]), [NEW, '＋ 새 경기장 직접 입력']], cur ? cur.id : base.venue || !list.length ? NEW : list[0].id),
      venue: h('input', { class: 'input', value: cur ? '' : base.venue, placeholder: '예) 법원읍 테니스장' }),
      address: h('input', { class: 'input', value: cur ? '' : base.address || '', placeholder: '예) 경기 파주시 법원읍 …' }),
      mapUrl: h('input', { class: 'input', type: 'url', value: cur ? '' : base.mapUrl || '', placeholder: '선택 · 비우면 주소로 지도 검색' }),
      keep: h('input', { type: 'checkbox', checked: true }),
      courts: h('input', { class: 'input', value: base.courts, placeholder: '예) 3, 4' }),
      capacity: h('input', { class: 'input', type: 'number', min: 0, inputMode: 'numeric', value: base.capacity || '', placeholder: '비우면 제한 없음' }),
      repeat: select({ class: 'input' }, [[1, '반복 안 함'], [2, '매주 · 2주'], [4, '매주 · 4주'], [8, '매주 · 8주'], [12, '매주 · 12주']], 1),
      booker: h('input', { class: 'input', value: base.booker || '' }),
      note: h('input', { class: 'input', value: base.note || '', placeholder: '선택 사항' }),
      fee: feeFields(s),
    };
    // 시작 시간을 고르면 종료는 2시간 뒤로 자동 (v1.31.1~, 종료는 다시 바꿀 수 있음)
    const autoEnd = () => {
      if (!f.start.value) return;
      const [hh, mm] = f.start.value.split(':').map(Number);
      const t = Math.min(hh * 60 + mm + 120, 23 * 60 + 59);
      f.end.value = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    };
    f.start.addEventListener('input', autoEnd);
    f.start.addEventListener('change', autoEnd);
    // 저장된 경기장 → 주소 · 지도 미리보기, 새 경기장 → 입력칸
    const venueBox = h('div', { class: 'stack' });
    const renderVenue = () => {
      const v = list.find((x) => x.id === f.pick.value);
      venueBox.replaceChildren(
        ...(v
          ? [h('div', { class: 'venue-info' }, h('span', {}, v.address || '주소 미등록 · 경기장명으로 지도 검색'), mapLink({ venue: v.name, address: v.address, mapUrl: v.mapUrl }))]
          : [
              field('새 경기장 이름', f.venue),
              field('주소', f.address, '주소를 넣으면 지도가 자동으로 연결돼요'),
              field('네이버 지도 링크', f.mapUrl, '선택 사항 · 네이버 지도 앱 → 공유 → 링크 복사'),
              h('label', { class: 'check' }, f.keep, h('span', {}, '경기장 목록에 저장 (다음에도 고르기)')),
            ])
      );
    };
    f.pick.addEventListener('change', renderVenue);
    renderVenue();
    const pickVenue = () => {
      const v = list.find((x) => x.id === f.pick.value);
      if (v) return { venue: v.name, address: v.address || '', mapUrl: v.mapUrl || '' };
      return { venue: f.venue.value.trim(), address: f.address.value.trim(), mapUrl: f.mapUrl.value.trim(), isNew: true };
    };
    const save = async () => {
      const pv = pickVenue();
      if (!pv.venue) return toast('경기장 이름을 입력해 주세요');
      if (!f.date.value) return toast('날짜를 선택해 주세요');
      if (f.end.value <= f.start.value) return toast('종료 시간이 시작보다 늦어야 해요');
      const fee = featureOn('fee') ? f.fee.read() : { fee: s?.fee || null };
      if (fee.error) return toast(fee.error);
      const doc = {
        ...(s || {}),
        id: s?.id || uid('s_'),
        kind: f.kind.value(),
        date: f.date.value,
        start: f.start.value,
        end: f.end.value,
        venue: pv.venue,
        address: pv.address,
        courts: f.courts.value.trim(),
        capacity: Math.max(0, parseInt(f.capacity.value, 10) || 0),
        booker: f.booker.value.trim(),
        note: f.note.value.trim(),
        mapUrl: pv.mapUrl,
        createdBy: s?.createdBy || me().id,
        createdAt: s?.createdAt || Date.now(),
      };
      if (fee.fee) doc.fee = fee.fee;
      else delete doc.fee;
      const ops = [{ type: 'put', col: 'schedules', doc }];
      // 새 경기장을 목록에 저장 (같은 이름이 있으면 그대로)
      if (pv.isNew && f.keep.checked && !list.some((v) => v.name === pv.venue)) {
        ops.push({ type: 'put', col: 'settings', doc: { ...settings(), id: 'main', venues: [...list, { id: uid('v_'), name: pv.venue, address: pv.address, mapUrl: pv.mapUrl }] } });
      }
      // 날짜가 바뀌면 출석/경기 날짜도 맞춰줌
      if (s && s.date !== doc.date) {
        attendanceOf(s.id).forEach((a) => ops.push({ type: 'put', col: 'attendance', doc: { ...a, date: doc.date } }));
        matchesOf(s.id).forEach((m) => ops.push({ type: 'put', col: 'matches', doc: { ...m, date: doc.date } }));
      }
      // 반복 등록: 같은 요일·시간으로 매주 생성
      const times = s ? 1 : Number(f.repeat.value) || 1;
      for (let k = 1; k < times; k++) {
        ops.push({ type: 'put', col: 'schedules', doc: { ...doc, id: uid('s_'), date: addDays(doc.date, 7 * k), createdAt: doc.createdAt + k } });
      }
      await batch(ops);
      close();
      toast(s ? '수정했어요' : times > 1 ? `매주 ${times}개 일정을 등록했어요` : '일정을 등록했어요. 참가하려면 참가하기를 눌러 주세요');
      go(`#/s/${doc.id}`);
    };
    return h(
      'div',
      { class: 'stack' },
      field('종류', f.kind.node, '매치 = 경기 위주 모임 · 연습 = 레슨 · 랠리 · 기술 연습 모임'),
      field('날짜', f.date.node),
      h('div', { class: 'row gap' }, field('시작', f.start), field('종료', f.end)),
      field('경기장', f.pick),
      venueBox,
      field('코트 번호', f.courts, '여러 면이면 쉼표로 구분 → 자동 대진 코트 수'),
      field('정원', f.capacity, '코트 수 × 4명 추천 (예: 2면 → 8명). 넘으면 대기로 받아요'),
      !s && field('반복', f.repeat, '같은 요일·시간으로 매주 등록'),
      field('예약자', f.booker),
      field('메모', f.note),
      featureOn('fee') && f.fee.node,
      h('button', { class: 'btn primary block', onclick: save }, s ? '저장' : '등록')
    );
  });
}

// 날짜 고르기 (v1.31.1~): 기기 달력(재설정 · 완료 버튼) 대신 앱 달력 — 날짜를 누르면 바로 선택되고 닫힘
function datePicker(initial) {
  let v = initial || today();
  let month = v.slice(0, 7);
  let open = false;
  const node = h('div', { class: 'datepick' });
  const label = (d) => { const x = parseYmd(d); return `${x.getFullYear()}년 ${x.getMonth() + 1}월 ${x.getDate()}일 (${DOW[x.getDay()]})`; };
  const draw = () => {
    const head = h('button', { type: 'button', class: 'input datepick-btn' + (open ? ' open' : ''), onclick: () => { open = !open; month = v.slice(0, 7); draw(); } }, label(v));
    if (!open) return node.replaceChildren(head);
    const [y, m] = month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const days = new Date(y, m, 0).getDate();
    const t = today();
    const cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push(h('span'));
    for (let d = 1; d <= days; d++) {
      const id = `${month}-${String(d).padStart(2, '0')}`;
      const dow = (first.getDay() + d - 1) % 7;
      cells.push(h('button', { type: 'button', class: 'cal-day' + (id === v ? ' on' : '') + (id === t ? ' today' : '') + (id < t ? ' past' : '') + (dow === 0 ? ' sun' : dow === 6 ? ' sat' : ''), onclick: () => { v = id; open = false; draw(); } }, d));
    }
    const shift = (n) => { const x = new Date(y, m - 1 + n, 1); month = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; draw(); };
    node.replaceChildren(
      head,
      h(
        'div',
        { class: 'cal' },
        h('div', { class: 'cal-nav' }, h('button', { type: 'button', class: 'icon-btn', onclick: () => shift(-1), 'aria-label': '이전 달' }, '‹'), h('strong', {}, `${y}년 ${m}월`), h('button', { type: 'button', class: 'icon-btn', onclick: () => shift(1), 'aria-label': '다음 달' }, '›')),
        h('div', { class: 'cal-grid' }, DOW.map((d, i) => h('span', { class: 'cal-dow' + (i === 0 ? ' sun' : i === 6 ? ' sat' : '') }, d)), cells)
      )
    );
  };
  draw();
  return { node, get value() { return v; } };
}

function kindPicker(initial) {
  let v = initial;
  const node = h('div', { class: 'seg small' });
  const draw = () =>
    node.replaceChildren(...Object.entries(SESSION_KINDS).map(([k, l]) => h('button', { type: 'button', class: v === k ? `on kind-on-${k}` : '', onclick: () => { v = k; draw(); } }, l)));
  draw();
  return { node, value: () => v };
}

async function deleteSchedule(s) {
  if (!canEditSchedule(s)) return toast('일정을 등록한 사람만 삭제할 수 있어요');
  const ms = matchesOf(s.id);
  if (ms.some((m) => m.status === 'done' && m.type !== 'friendly'))
    return toast('기록된 경기가 있는 일정은 삭제할 수 없어요');
  const ok = await confirmSheet('일정 삭제', `${fmtDate(s.date)} ${s.venue} 일정과 참가 명단을 삭제할까요?`, '삭제', true);
  if (!ok) return;
  await batch([
    { type: 'del', col: 'schedules', id: s.id },
    ...attendanceOf(s.id).map((a) => ({ type: 'del', col: 'attendance', id: a.id })),
    ...ms.map((m) => ({ type: 'del', col: 'matches', id: m.id })),
  ]);
  go(`#/week/${s.date}`);
}
