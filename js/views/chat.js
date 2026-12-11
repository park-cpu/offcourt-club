// ─────────────────────────────────────────────────────────────
// 일정 채팅 · 늦참 (v1.51.0~)
//   채팅 = clubs/{c}/chat/{id} { id, scheduleId, date, playerId, text, kind:'text'|'late', at }
//     → 앱 시작 때 다 받지 않고(COLLECTIONS에 없음) 일정 화면을 볼 때만 그 일정 것만 지켜봄 (db.watch)
//   늦참 = 출석 문서 late(분) · lateAt. 늦어요를 누르면 채팅에도 한 줄 남김 → 서버가 참가자에게 알림(functions onChatMsg)
//   화면이 다시 그려져도 입력 중인 글이 안 지워지게 일정마다 같은 요소를 다시 씀
// ─────────────────────────────────────────────────────────────
import { h, sheet, toast, onMount } from '../ui.js';
import { me, isAdmin, person, scheduleTime, scheduleEnded } from '../store.js';
import { db, put, remove, uid } from '../db.js';
import { faceImg } from './common.js';

const MAX_LEN = 300;
const LATE_OPTIONS = [10, 20, 30, 60];

const two = (n) => String(n).padStart(2, '0');
const clock = (t) => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}`; };

// 늦참 표시 글: '⏰ 20분 늦어요 · 07:20쯤'
export function lateText(a, s) {
  if (!a?.late || (a.arrived && !a.auto)) return ''; // 기본 출석 일정은 arrived가 늘 켜져 있음
  const eta = s ? clock(scheduleTime(s, 'start') + a.late * 60000) : '';
  return `⏰ ${a.late >= 60 ? '1시간 넘게' : a.late + '분'} 늦어요${eta ? ` · ${eta}쯤` : ''}`;
}

// 늦어요 버튼 (내 참가 줄이 있고 도착 전, 일정이 안 끝났을 때)
export function lateButton(s, myRow) {
  if (!myRow || (myRow.arrived && !myRow.auto) || myRow.absent || myRow.waiting || scheduleEnded(s)) return null;
  return h('button', { class: 'btn ghost late-btn' + (myRow.late ? ' on' : ''), onclick: () => lateSheet(s, myRow) }, myRow.late ? `⏰ ${myRow.late >= 60 ? '1시간+' : myRow.late + '분'}` : '⏰ 늦어요');
}

function lateSheet(s, a) {
  sheet('늦어요', (close) => {
    const pick = async (min) => {
      close();
      try {
        await put('attendance', { ...a, late: min || null, lateAt: min ? Date.now() : null });
        if (min) await sendMsg(s, `${min >= 60 ? '1시간 넘게' : min + '분'} 늦어요 · ${clock(scheduleTime(s, 'start') + min * 60000)}쯤 도착`, 'late');
        else if (a.late) await sendMsg(s, '제시간에 갈 수 있어요', 'late');
        toast(min ? '참가자들에게 알렸어요' : '늦참을 취소했어요');
      } catch (e) {
        toast('저장하지 못했어요');
      }
    };
    return h(
      'div',
      { class: 'stack' },
      h('p', { class: 'muted small' }, `시작 ${s.start} 기준이에요. 채팅방에도 남기고 참가자들에게 알려요.`),
      h('div', { class: 'late-grid' }, LATE_OPTIONS.map((m) => h('button', { class: 'btn' + (a.late === m ? ' primary' : ' ghost'), onclick: () => pick(m) }, m >= 60 ? '1시간+' : `${m}분`))),
      a.late && h('button', { class: 'btn ghost block', onclick: () => pick(0) }, '제시간에 가요 (취소)')
    );
  });
}

async function sendMsg(s, text, kind = 'text') {
  const u = me();
  if (!u) return;
  await put('chat', { id: uid('c_'), scheduleId: s.id, date: s.date, playerId: u.id, text: text.slice(0, MAX_LEN), kind, at: Date.now() });
}

// ── 채팅 칸 ─────────────────────────────────────────────
const boxes = new Map(); // 일정 id → { el, list, input, msgs, stop, failed }
let watching = null;

function stopOthers(sid) {
  for (const [id, b] of boxes) if (id !== sid) { b.stop?.(); boxes.delete(id); }
}
// 다른 화면으로 가면 그만 지켜봄
window.addEventListener('hashchange', () => {
  if (watching && !location.hash.includes(watching)) { stopOthers(null); watching = null; }
});

function msgRow(m, myId) {
  const p = person(m.playerId);
  const mine = m.playerId === myId;
  const del = (mine || isAdmin()) && h('button', { class: 'chat-del', 'aria-label': '지우기', onclick: () => remove('chat', m.id).catch(() => toast('지우지 못했어요')) }, '×');
  if (m.kind === 'late') return h('li', { class: 'chat-sys' }, h('span', {}, `⏰ ${p.name} · ${m.text}`), h('small', {}, clock(m.at)), del);
  return h(
    'li',
    { class: 'chat-msg' + (mine ? ' mine' : '') },
    !mine && faceImg(p, 28),
    h('div', { class: 'chat-body' }, !mine && h('small', { class: 'chat-name' }, p.name), h('div', { class: 'chat-bubble' }, m.text)),
    h('small', { class: 'chat-time' }, clock(m.at)),
    del
  );
}

function paint(b) {
  const myId = me()?.id;
  const msgs = [...b.msgs].sort((x, y) => (x.at || 0) - (y.at || 0));
  const nearBottom = b.list.scrollHeight - b.list.scrollTop - b.list.clientHeight < 60;
  b.list.replaceChildren(
    ...(msgs.length ? msgs.map((m) => msgRow(m, myId)) : [h('li', { class: 'chat-empty muted small' }, b.failed ? '채팅을 불러오지 못했어요' : '아직 메시지가 없어요. 늦거나 공 · 물 챙길 때 남겨 주세요')])
  );
  b.count.textContent = msgs.length ? String(msgs.length) : '';
  if (nearBottom || b.first) { b.list.scrollTop = b.list.scrollHeight; b.first = false; }
}

export function chatBlock(s) {
  const u = me();
  if (!u || typeof db.watch !== 'function') return null; // 회원만 · 예전 파일이 섞였으면 숨김
  stopOthers(s.id);
  watching = s.id;
  let b = boxes.get(s.id);
  if (!b) {
    const input = h('input', { class: 'chat-input', type: 'text', maxlength: MAX_LEN, placeholder: '메시지 보내기', enterkeyhint: 'send' });
    const send = async () => {
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      try {
        await sendMsg(s, text);
      } catch (e) {
        input.value = text;
        toast('보내지 못했어요');
      }
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });
    const list = h('ul', { class: 'chat-list' });
    const count = h('span', { class: 'chat-count' });
    const quick = ['곧 도착해요', '공 가져갈게요', '물 챙겨갈게요'].map((t) => h('button', { class: 'chip', onclick: () => sendMsg(s, t).catch(() => toast('보내지 못했어요')) }, t));
    const el = h(
      'section',
      { class: 'block chat-block' },
      h('div', { class: 'row between' }, h('h2', {}, '💬 채팅 ', count), h('span', { class: 'muted small' }, '참가자끼리')),
      list,
      h('div', { class: 'chat-quick' }, quick),
      h('div', { class: 'chat-send' }, input, h('button', { class: 'btn primary small', onclick: send }, '보내기'))
    );
    b = { el, list, input, count, msgs: [], first: true };
    boxes.set(s.id, b);
    paint(b);
    b.stop = db.watch('chat', 'scheduleId', s.id, (docs) => { b.msgs = docs; b.failed = false; paint(b); }, () => { b.failed = true; paint(b); });
  }
  // 화면이 다시 그려지면 입력 칸 포커스가 빠지므로 되돌림
  if (document.activeElement === b.input) onMount(() => b.input.focus({ preventScroll: true }));
  return b.el;
}
