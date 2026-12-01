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

const usedSites = () => [...new Set(venueList().map((v) => v.booking?.site).filter((x) => BOOKING_SITES[x]))];

export function pushRow() {
  if (!featureOn('push')) return null;
  const on = !!pushState();
  return h('button', { class: 'link-row', onclick: pushSheet }, h('span', {}, '🔔 알림 설정'), h('span', { class: 'muted' }, on ? '켜짐 ›' : '꺼짐 ›'));
}

export function pushSheet() {
  sheet('알림 설정', (close) => {
    const st = pushState();
    const prefs = st?.prefs || { schedule: true, join: true, booking: usedSites() };
    const box = (checked) => h('input', { type: 'checkbox', checked });
    const sched = box(prefs.schedule !== false);
    const join = isAdmin() ? box(prefs.join !== false) : null;
    const sites = featureOn('bookingAlert') ? usedSites().map((id) => [id, box((prefs.booking || []).includes(id))]) : [];
    const block = pushBlocker();
    const save = async (btn) => {
      btn.disabled = true;
      try {
        await enablePush(
          { playerId: me()?.id, uid: authUser()?.uid, admin: isAdmin() },
          { schedule: sched.checked, join: !!join?.checked, booking: sites.filter(([, c]) => c.checked).map(([id]) => id) }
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
      join && h('label', { class: 'check' }, join, ' 가입 신청이 들어오면 (관리자)'),
      ...sites.map(([id, c]) => {
        const s = BOOKING_SITES[id];
        return h('label', { class: 'check' }, c, s.open.type === 'monthly' ? ` ${s.short} 코트 예약 오픈 10분 전 · 정각 (매월 ${s.open.day}일 ${s.open.time})` : ` ${s.short} 코트 — 우리 일정 날짜 예약이 열리는 날 ${s.open.time} 10분 전`);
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
