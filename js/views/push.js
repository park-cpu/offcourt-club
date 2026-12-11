// ─────────────────────────────────────────────────────────────
// 알림 설정 창 (v1.36.0~) — 계산 · 저장은 js/push.js
//   새 일정 · 가입 신청(관리자) · 코트 예약 오픈(클럽 경기장이 쓰는 사이트, 프로 기능)
// ─────────────────────────────────────────────────────────────
import { h, sheet, toast } from '../ui.js';
import { me, isAdmin } from '../store.js';
import { authUser } from '../auth.js';
import { featureOn } from '../features.js';
import { BOOKING_SITES } from '../booking.js';
import { venueList } from './schedule.js';
import { pushState, pushBlocker, enablePush, disablePush } from '../push.js';
import { niceError } from '../service.js';

// 알림은 매월 오픈 사이트만 (파주 같은 매일 오픈은 없음, v1.37.0)
const usedSites = () => [...new Set(venueList().map((v) => v.booking?.site).filter((x) => BOOKING_SITES[x]?.open.type === 'monthly'))];

export function pushRow() {
  if (!featureOn('push')) return null;
  const on = !!pushState();
  return h('button', { class: 'link-row', onclick: pushSheet }, h('span', {}, '🔔 알림 설정'), h('span', { class: 'muted' }, on ? '켜짐 ›' : '꺼짐 ›'));
}

// 내 정보 오른쪽 위 종 버튼 (v1.46.0~ 메뉴 줄 대신)
export function pushButton() {
  if (!featureOn('push')) return null;
  const on = !!pushState();
  // 이모지 대신 선 그림 종 (v1.47.0~) — 꺼져 있으면 사선
  const ic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ic.setAttribute('viewBox', '0 0 24 24');
  ic.setAttribute('class', 'bell-ic');
  ic.setAttribute('aria-hidden', 'true');
  ic.innerHTML = '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>' + (on ? '' : '<path d="M4 4l16 16"/>');
  return h('button', { type: 'button', class: 'bell-btn' + (on ? ' on' : ''), onclick: pushSheet, 'aria-label': on ? '알림 설정 (켜짐)' : '알림 설정 (꺼짐)' }, ic, h('small', {}, on ? '알림 켜짐' : '알림'));
}

export function pushSheet() {
  sheet('알림 설정', (close) => {
    const st = pushState();
    const prefs = st?.prefs || { schedule: true, join: true, booking: usedSites() };
    const box = (checked) => h('input', { type: 'checkbox', checked });
    const sched = box(prefs.schedule !== false);
    const join = isAdmin() ? box(prefs.join !== false) : null;
    // 정산 송금 알림 (v1.48.1~): 내가 등록한 일정에서 누가 '송금했어요'를 누르면 (예전에 켠 기기도 기본 켜짐)
    const fee = featureOn('fee') ? box(prefs.fee !== false) : null;
    // 일정 채팅 · 늦참 (v1.51.0~, 예전에 켠 기기도 기본 켜짐)
    const chat = box(prefs.chat !== false);
    const sites = featureOn('bookingAlert') ? usedSites().map((id) => [id, box((prefs.booking || []).includes(id))]) : [];
    const block = pushBlocker();
    const save = async (btn) => {
      btn.disabled = true;
      try {
        await enablePush(
          { playerId: me()?.id, uid: authUser()?.uid, admin: isAdmin() },
          { schedule: sched.checked, join: !!join?.checked, fee: fee ? fee.checked : prefs.fee !== false, chat: chat.checked, booking: sites.filter(([, c]) => c.checked).map(([id]) => id) }
        );
        toast(st ? '알림 설정을 바꿨어요' : '알림을 켰어요');
        close();
        window.dispatchEvent(new Event('rerender'));
      } catch (e) {
        toast(niceError(e));
        btn.disabled = false;
      }
    };
    return h(
      'div',
      { class: 'stack' },
      h('p', { class: 'muted small' }, '이 휴대폰으로 이 클럽 소식을 알려 드려요. 휴대폰마다 따로 켜요.'),
      h('label', { class: 'check' }, sched, ' 새 일정이 올라오면'),
      h('label', { class: 'check' }, chat, ' 참가한 일정에 채팅 · 늦참 소식이 오면'),
      join && h('label', { class: 'check' }, join, ' 가입 신청이 들어오면 (관리자)'),
      fee && h('label', { class: 'check' }, fee, " 내 일정 정산에 '송금했어요'가 오면 (받는 사람)"),
      ...sites.map(([id, c]) => {
        const s = BOOKING_SITES[id];
        return h('label', { class: 'check' }, c, ` ${s.short} 코트 예약 오픈 10분 전 · 정각 (매월 ${s.open.day}일 ${s.open.time})`);
      }),
      h('p', { class: 'muted small' }, '가입이 승인되면 신청한 사람에게도 알림이 가요.'),
      block
        ? h('p', { class: 'warn' }, block)
        : h('button', { class: 'btn primary block', onclick: (e) => save(e.currentTarget) }, st ? '저장' : '알림 켜기'),
      st &&
        h(
          'button',
          {
            class: 'btn ghost block',
            onclick: async () => {
              await disablePush();
              toast('알림을 껐어요');
              close();
              window.dispatchEvent(new Event('rerender'));
            },
          },
          '알림 끄기'
        )
    );
  });
}
