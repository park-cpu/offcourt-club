// ─────────────────────────────────────────────────────────────
// 코트 예약 화면 조각 (v1.35.0~) — 계산 · 사이트 목록은 js/booking.js
//   bookingRow(s)     일정 상세 '코트 예약' 줄: 예약 사이트 바로가기 + 이 날짜 예약이 열리는 시각 + 알림
//   bookingCard(mode) 일정 탭 위 '코트 예약 오픈' 카드 (mode 'home'이면 이틀 안에 열릴 때만)
//   venueBookingField(v) 경기장 관리: 예약 사이트 · 코트 고르기
// ─────────────────────────────────────────────────────────────
import { h, select, field } from '../ui.js';
import { BOOKING_SITES, bookingOfVenue, openTimeFor, nextOpen, whenText, untilText, alarmButtons, siteAlarm } from '../booking.js';
import { venueList } from './schedule.js';
import { featureOn } from '../features.js';

const venueOf = (s) => venueList().find((v) => v.name === s.venue);
export const bookingOf = (s) => bookingOfVenue(venueOf(s));

/** 일정 상세 dl 안에 넣는 [dt, dd] | null */
export function bookingRow(s) {
  const b = bookingOf(s);
  if (!b) return null;
  const parts = [h('a', { class: 'map-link on-blue', href: b.url, target: '_blank', rel: 'noopener' }, `${b.site ? b.site.short + ' ' : ''}예약 사이트 ›`)];
  if (b.site) {
    const t = openTimeFor(b.site, s.date);
    const now = new Date();
    if (t > now) {
      parts.push(h('small', { class: 'venue-addr' }, `이 날짜 예약 오픈: ${whenText(t)} · ${untilText(t, now)}`));
      // 알림은 매월 오픈 사이트만 (파주처럼 매일 열리는 곳은 알림 없음, v1.37.0)
      if (featureOn('bookingAlert') && b.site.open.type === 'monthly')
        parts.push(
          h(
            'span',
            { class: 'row gap wrap book-alarm' },
            alarmButtons({ title: `${b.site.short} 코트 예약 오픈 (${s.date.slice(5).replace('-', '/')} ${s.venue})`, start: t, url: b.url, note: `${s.date} ${s.start} ${s.venue} 예약`, uid: `${s.id}-book@courtmate` }, 'btn small on-blue-btn')
          )
        );
    } else parts.push(h('small', { class: 'venue-addr' }, '예약 열려 있음'));
  }
  return [h('dt', {}, '코트 예약'), h('dd', {}, ...parts)];
}

/** 클럽 경기장들이 쓰는 예약 사이트 */
const usedSites = () => [...new Set(venueList().map((v) => v.booking?.site).filter((x) => BOOKING_SITES[x]))];

export function bookingCard(mode = 'week') {
  const sites = usedSites();
  if (!sites.length) return null;
  const now = new Date();
  const rows = sites
    .map((id) => {
      const site = BOOKING_SITES[id];
      const nx = nextOpen(site, now);
      return { id, site, nx, soon: nx.at - now < 2 * 86400000 };
    })
    // 홈에는 매월 오픈 중 이틀 안에 열리는 것만 (매일 열리는 사이트는 일정 탭에서)
    .filter((r) => mode !== 'home' || (r.soon && r.site.open.type === 'monthly'));
  if (!rows.length) return null;
  return h(
    'section',
    { class: 'block book-card' + (mode === 'home' ? ' home' : '') },
    h('p', { class: 'eyebrow' }, '코트 예약 오픈'),
    rows.map(({ id, site, nx, soon }) =>
      h(
        'div',
        { class: 'book-row' },
        h(
          'div',
          { class: 'book-main' },
          h('strong', {}, `${site.short} ${nx.label}`, h('span', { class: 'book-until' + (soon ? ' soon' : '') }, untilText(nx.at, now))),
          h('small', { class: 'muted' }, site.open.type === 'monthly' ? `${whenText(nx.at)} · ${site.open.who}${site.also ? ` (${site.also.map((a) => `${a.who} ${a.day}일 ${a.time}`).join(', ')})` : ''}` : `매일 ${site.open.time}에 ${site.open.days}일 뒤 날짜가 열려요`)
        ),
        h(
          'div',
          { class: 'row gap wrap' },
          h('a', { class: 'btn small primary', href: site.url, target: '_blank', rel: 'noopener' }, '예약하기 ›'),
          site.open.type === 'monthly' && featureOn('bookingAlert') && alarmButtons(siteAlarm(id))
        )
      )
    ),
    mode !== 'home' && h('p', { class: 'muted small' }, '🔔 캘린더 알림은 휴대폰 캘린더에 등록돼서 앱을 꺼 둬도 10분 전 · 정각에 알려요. 매월 오픈은 한 번 등록하면 매달 반복돼요.')
  );
}

/** 경기장 수정 창: 예약 사이트 · 코트 · 직접 링크 → { node, value() } */
export function venueBookingField(v) {
  const cur = v?.booking || {};
  const site = select({ class: 'input' }, [['', '연결 안 함'], ...Object.entries(BOOKING_SITES).map(([k, s]) => [k, s.name]), ['link', '다른 예약 사이트 (링크)']], cur.site || '');
  const box = h('div', { class: 'stack' });
  let court = null;
  let url = null;
  const draw = () => {
    const s = BOOKING_SITES[site.value];
    court = s ? select({ class: 'input' }, [['', '코트 선택 (선택)'], ...s.courts.map(([n, name]) => [String(n), name])], cur.site === site.value ? String(cur.court || '') : '') : null;
    url = site.value === 'link' ? h('input', { class: 'input', type: 'url', value: cur.url || '', placeholder: 'https://…' }) : null;
    box.replaceChildren(
      ...[
        court && field('코트', court, `예약 오픈: ${s.open.type === 'monthly' ? `매월 ${s.open.day}일 ${s.open.time} (${s.open.who})` : `매일 ${s.open.time}, ${s.open.days}일 뒤 날짜`}`),
        url && field('예약 링크', url),
      ].filter(Boolean)
    );
  };
  site.addEventListener('change', draw);
  draw();
  return {
    node: h('div', { class: 'stack' }, field('코트 예약 사이트', site, '일정 상세에 예약 바로가기 · 예약 오픈 시각 · 알림이 보여요'), box),
    value: () => (!site.value ? null : site.value === 'link' ? (url.value.trim() ? { site: 'link', url: url.value.trim() } : null) : { site: site.value, ...(court?.value ? { court: Number(court.value) } : {}) }),
  };
}
