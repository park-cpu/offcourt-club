// ─────────────────────────────────────────────────────────────
// 코트 예약 연결 · 오픈 알림 (v1.35.0~)
//   경기장(settings.venues[].booking = { site, court?, url? })마다 예약 사이트를 연결
//   예약은 각 협회 사이트에서 직접 (로그인 · 결제가 거기 있음). 이 앱은 바로가기 + 예약이 열리는 시각 안내 + 캘린더 알림
//   사이트마다 여는 방식이 다름
//     monthly: 매월 day일 time에 다음 달 전체 오픈 (고양: 25일 22:00, 타지역 27일 07:00)
//     rolling: 매일 time에 days일 뒤 날짜가 열림 (파주: 오늘부터 7일까지, 07:00~21:00 예약)
//   ⚠️ 협회가 규칙을 바꾸면 여기만 고치면 됨 (2026-12 사이트 예약안내 기준)
// ─────────────────────────────────────────────────────────────
import { h } from './ui.js';

export const BOOKING_SITES = {
  goyang: {
    name: '고양시테니스협회',
    short: '고양',
    url: 'https://www.gytennis.or.kr/daily',
    guide: 'https://www.gytennis.or.kr/guide',
    courtUrl: (n) => `https://www.gytennis.or.kr/daily/${n}`,
    courts: [[1, '대화코트'], [2, '삼송유수지코트'], [3, '성라코트'], [5, '성사실외코트'], [4, '성사전천후코트'], [6, '중산코트'], [7, '충장코트'], [8, '킨텍스유수지코트'], [9, '토당코트'], [10, '화정코트']],
    open: { type: 'monthly', day: 25, time: '22:00', who: '고양시민' },
    also: [{ day: 27, time: '07:00', who: '타지역' }],
    hours: '05:00~22:00',
  },
  paju: {
    name: '파주시테니스협회',
    short: '파주',
    url: 'https://www.pjtennis.or.kr/daily',
    guide: 'https://www.pjtennis.or.kr/guide',
    courtUrl: (n) => `https://www.pjtennis.or.kr/daily/${n}`,
    courts: [[12, '공설코트'], [1, '광탄코트'], [3, '금촌코트'], [4, '법원코트'], [8, '상지석코트'], [5, '연풍리코트'], [6, '운정1(가온A)코트'], [7, '운정2(가온B)코트'], [9, '월롱코트'], [10, '적성코트'], [11, '통일로코트'], [2, '하지석코트']],
    open: { type: 'rolling', days: 7, time: '07:00', who: '파주시민 인증 회원' },
    hours: '07:00~21:00',
  },
};

const pad = (n) => String(n).padStart(2, '0');
const at = (y, m, d, time) => {
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m, d, hh, mm);
};
const ymdOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** 경기장 → 예약 연결 { site, siteId, url, courtName } | null */
export function bookingOfVenue(v) {
  const b = v?.booking;
  if (!b) return null;
  if (b.site === 'link') return b.url ? { siteId: 'link', site: null, url: b.url, label: '예약 사이트' } : null;
  const site = BOOKING_SITES[b.site];
  if (!site) return null;
  const court = site.courts.find(([n]) => n === Number(b.court));
  return { siteId: b.site, site, url: court ? site.courtUrl(court[0]) : site.url, label: court ? court[1] : site.name };
}

/** 이 날짜 경기의 예약이 열리는 시각 (Date) — 사이트 기준 */
export function openTimeFor(site, date) {
  const d = parse(date);
  if (site.open.type === 'monthly') return at(d.getFullYear(), d.getMonth() - 1, site.open.day, site.open.time);
  return at(d.getFullYear(), d.getMonth(), d.getDate() - site.open.days, site.open.time);
}

/** 지금 뒤로 가장 가까운 오픈 { at: Date, label: '1월 예약' | '12월 9일 예약' } */
export function nextOpen(site, now = new Date()) {
  if (site.open.type === 'monthly') {
    let t = at(now.getFullYear(), now.getMonth(), site.open.day, site.open.time);
    if (t <= now) t = at(now.getFullYear(), now.getMonth() + 1, site.open.day, site.open.time);
    return { at: t, label: `${((t.getMonth() + 1) % 12) + 1}월 예약` };
  }
  let t = at(now.getFullYear(), now.getMonth(), now.getDate(), site.open.time);
  if (t <= now) t = at(now.getFullYear(), now.getMonth(), now.getDate() + 1, site.open.time);
  const target = new Date(t.getFullYear(), t.getMonth(), t.getDate() + site.open.days);
  return { at: t, label: `${target.getMonth() + 1}월 ${target.getDate()}일 예약` };
}

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
/** '12월 25일 (목) 밤 10시' */
export function whenText(d) {
  const hh = d.getHours();
  const part = hh < 6 ? '새벽' : hh < 12 ? '오전' : hh < 18 ? '오후' : '밤';
  const h12 = hh % 12 || 12;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]}) ${part} ${h12}시${d.getMinutes() ? ` ${d.getMinutes()}분` : ''}`;
}
/** 'D-3' · '3시간 뒤' · '25분 뒤' · '열림' */
export function untilText(d, now = new Date()) {
  const ms = d - now;
  if (ms <= 0) return '열림';
  const min = Math.ceil(ms / 60000);
  if (min < 60) return `${min}분 뒤`;
  if (min < 24 * 60) return `${Math.floor(min / 60)}시간 뒤`;
  const days = Math.round((parse(ymdOf(d)) - parse(ymdOf(now))) / 86400000);
  return `D-${days}`;
}

// ── 캘린더 알림 (서버 없이 휴대폰 캘린더가 알려 줌) ──────────────
const icsTime = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const esc = (s) => String(s).replace(/[\\,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
/**
 * .ics 파일 내용. repeat = 'monthly'면 매월 같은 날 반복
 * 알림: 10분 전 + 정각
 */
export function icsText({ title, start, url, note, repeat, uid }) {
  const end = new Date(start.getTime() + 15 * 60000);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Courtmate//Booking//KO',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid || icsTime(start) + '@courtmate'}`,
    `DTSTAMP:${icsTime(new Date())}`,
    `DTSTART;TZID=Asia/Seoul:${icsTime(start)}`,
    `DTEND;TZID=Asia/Seoul:${icsTime(end)}`,
    repeat === 'monthly' && `RRULE:FREQ=MONTHLY;BYMONTHDAY=${start.getDate()}`,
    `SUMMARY:${esc(title)}`,
    url && `URL:${url}`,
    `DESCRIPTION:${esc([note, url].filter(Boolean).join('\n'))}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)} 10분 전`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}

/** 캘린더에 추가: .ics 파일을 열면 아이폰 · 안드로이드 캘린더가 '일정 추가'를 띄움 */
export function addToCalendar(ev) {
  const blob = new Blob([icsText(ev)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'court-booking.ics';
  document.body.append(a);
  a.click();
  setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 1000);
}
/** 구글 캘린더 웹에서 추가 (안드로이드 · PC) */
export function googleCalUrl({ title, start, url, note, repeat }) {
  const end = new Date(start.getTime() + 15 * 60000);
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${icsTime(start)}/${icsTime(end)}`, ctz: 'Asia/Seoul', details: [note, url].filter(Boolean).join('\n') });
  if (repeat === 'monthly') q.set('recur', `RRULE:FREQ=MONTHLY;BYMONTHDAY=${start.getDate()}`);
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}

/** 알림 버튼 두 개 (캘린더 앱 · 구글 캘린더) */
export const alarmButtons = (ev, cls = 'btn small ghost') => [
  h('button', { class: cls, onclick: () => addToCalendar(ev) }, '🔔 캘린더에 알림'),
  h('a', { class: cls, href: googleCalUrl(ev), target: '_blank', rel: 'noopener' }, '구글 캘린더'),
];

/** 사이트의 다음 오픈 알림 이벤트 (월 오픈은 매월 반복) */
export function siteAlarm(siteId) {
  const site = BOOKING_SITES[siteId];
  const nx = nextOpen(site);
  return {
    title: `${site.short} 코트 ${site.open.type === 'monthly' ? '다음 달 ' : ''}예약 오픈`,
    start: nx.at,
    url: site.url,
    note: site.open.type === 'monthly' ? `매월 ${site.open.day}일 ${site.open.time} ${site.open.who} 예약 시작` : `매일 ${site.open.time} · ${site.open.days}일 뒤 날짜 예약 시작`,
    repeat: site.open.type === 'monthly' ? 'monthly' : null,
    uid: `${siteId}-open@courtmate`,
  };
}
