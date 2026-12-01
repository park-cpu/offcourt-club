// ─────────────────────────────────────────────────────────────
// 드릴 도식 애니메이션 (v1.31.3~) — 그리는 틀. 코트 그림 · 드릴 spec은 종목 팩 (v1.33.0~, 테니스 js/sports/tennis-court.js)
//   코트를 위에서 본 그림 + 선수 동그라미 + 공이 날아가는 모습을 SVG로 반복 재생
//   좌표(m): x = 좌우(가까운 선수 기준 오른쪽 +), y = 길이(네트 0, 가까운 쪽 +, 베이스라인 ±11.9)
//   화면에서는 가로로 눕혀 그림: 가까운 쪽(훈련하는 사람)이 왼쪽
//
// 드릴 spec = { p: { 이름: [x, y, 역할] }, s: [단계…], z?: [[x1,y1,x2,y2] 목표 구역] }
//   역할: 'me' 우리 · 훈련하는 쪽(크림) / 'op' 상대(레드) / 'fd' 공 주는 사람(회색)
//   단계: [치는 사람 | null, 받는 사람 | null, x, y, opts]
//     받는 사람이 있으면 그 사람이 (x, y)로 뛰어가 받고, 없으면 공이 (x, y)에 떨어짐
//     치는 사람이 null이면 공 없이 opts.m 이동만
//   'wt' 기다리는 사람(진회색)
//     opts: b 0 = 노바운드(발리), lob 로브, sv 서브, t 시간 배수, m { 이름: [x, y] } 같이 움직일 사람
// ─────────────────────────────────────────────────────────────


import { sport } from './sport.js';
// 예전 화면 파일(배포 직후 캐시)이 ANIM을 가져가도 되게 그대로 내보냄
export { ANIM } from './sports/tennis-court.js';
export const hasAnim = (id) => !!sport().anim[id];

// ── 그리기 ──
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const K = 10; // 1m = 10
const sx = (x, y) => -y * K; // 가까운 쪽이 왼쪽
const sy = (x) => x * K;
const COLORS = { me: ['#F7F1D6', '#1D5294'], op: ['#E94C2B', '#fff'], fd: ['#bbbbb6', '#111'], wt: ['#7b7a76', '#fff'] };


/** 드릴 id → 반복 재생되는 SVG (없으면 null). 화면에서 빠지면 저절로 멈춤 */
export function drillAnim(id) {
  const spec = sport().anim[id];
  if (!spec) return null;
  const svg = el('svg', { viewBox: sport().court.viewBox, class: 'drill-anim', role: 'img', 'aria-label': '드릴 움직임 그림' });
  sport().court.draw(svg, el);
  for (const [x1, y1, x2, y2] of spec.z || []) {
    const xs = [sx(x1, y1), sx(x2, y2)], ys = [sy(x1), sy(x2)];
    svg.append(el('rect', { x: Math.min(...xs), y: Math.min(...ys), width: Math.abs(xs[0] - xs[1]), height: Math.abs(ys[0] - ys[1]), fill: '#F7F1D6', 'fill-opacity': 0.28 }));
  }
  const trail = el('path', { fill: 'none', stroke: '#e8f24a', 'stroke-width': 1, 'stroke-dasharray': '2 3', 'stroke-opacity': 0.7 });
  const mark = el('circle', { r: 3.5, fill: 'none', stroke: '#e8f24a', 'stroke-width': 1.2, opacity: 0 });
  svg.append(trail, mark);
  const people = {};
  for (const [k, [x, y, role]] of Object.entries(spec.p)) {
    const g = el('g');
    const [bg, fg] = COLORS[role] || COLORS.fd;
    g.append(el('circle', { r: 8, fill: bg, stroke: '#0b2547', 'stroke-width': 1 }));
    const t = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 9.5, 'font-weight': 800, fill: fg, 'font-family': 'sans-serif' });
    t.textContent = role === 'fd' ? 'F' : k;
    g.append(t);
    people[k] = { g, home: [x, y], at: [x, y] };
    svg.append(g);
  }
  const shadow = el('ellipse', { rx: 2.4, ry: 1.4, fill: '#000', 'fill-opacity': 0.3, opacity: 0 });
  const ball = el('circle', { r: 3.2, fill: '#e8f24a', stroke: '#9aa31a', 'stroke-width': 0.6, opacity: 0 });
  svg.append(shadow, ball);

  // 단계 → 시간표 (ms)
  const steps = spec.s.map(([hit, rec, x, y, o = {}]) => ({ hit, rec, to: [x, y], o, dur: 1000 * (o.t || (o.sv ? 0.8 : o.lob ? 1.4 : 1)) }));
  const total = steps.reduce((s, x) => s + x.dur, 0) + 900;
  const place = (k, [x, y]) => people[k].g.setAttribute('transform', `translate(${sx(x, y)},${sy(x)})`);
  const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const ease = (u) => u * u * (3 - 2 * u);

  let loopStart = null;
  let snap = null; // 단계 시작 때 위치
  let cur = -1;
  const reset = () => {
    for (const p of Object.values(people)) p.at = p.home.slice();
    cur = -1;
    trail.setAttribute('d', '');
  };
  const frame = (now) => {
    if (!svg.isConnected) return; // 화면에서 빠지면 멈춤
    if (loopStart == null || now - loopStart > total) {
      loopStart = now;
      reset();
    }
    let t = now - loopStart;
    let i = 0;
    while (i < steps.length && t > steps[i].dur) t -= steps[i++].dur;
    if (i !== cur) {
      // 새 단계: 지난 단계 끝 위치로 확정
      if (cur >= 0 && cur < steps.length) {
        const st = steps[cur];
        if (st.rec) people[st.rec].at = st.to.slice();
        for (const [k, v] of Object.entries(st.o.m || {})) people[k].at = v.slice();
      }
      cur = i;
      snap = Object.fromEntries(Object.entries(people).map(([k, p]) => [k, p.at.slice()]));
      if (i < steps.length && steps[i].hit) {
        const from = snap[steps[i].hit];
        trail.setAttribute('d', `M${sx(...from)},${sy(from[0])} L${sx(...steps[i].to)},${sy(steps[i].to[0])}`);
      } else trail.setAttribute('d', '');
    }
    for (const k of Object.keys(people)) place(k, people[k].at);
    ball.setAttribute('opacity', 0);
    shadow.setAttribute('opacity', 0);
    mark.setAttribute('opacity', 0);
    if (i >= steps.length) return requestAnimationFrame(frame);
    const st = steps[i];
    const u = Math.min(1, t / st.dur);
    // 받는 사람 · 같이 움직이는 사람은 공이 가는 동안 이동
    const moves = { ...(st.o.m || {}) };
    if (st.rec) moves[st.rec] = st.to;
    for (const [k, v] of Object.entries(moves)) place(k, lerp(snap[k], v, ease(Math.min(1, u * 1.15))));
    if (st.hit) {
      const from = snap[st.hit];
      const p = lerp(from, st.to, u);
      // 높이: 바운드 있으면 75% 지점에서 한 번 튐, 받는 사람 없으면 끝에서 떨어짐
      const peak = st.o.lob ? 26 * st.o.lob + 8 : st.o.sv ? 9 : 7;
      const bounceAt = st.o.b === 0 ? null : st.rec ? 0.75 : 1;
      let hgt;
      if (bounceAt == null) hgt = peak * 0.6 * Math.sin(Math.PI * u) + 2;
      else if (u < bounceAt) hgt = peak * Math.sin((Math.PI * u) / bounceAt);
      else hgt = (peak * 0.4) * Math.sin((Math.PI * (u - bounceAt)) / (1 - bounceAt || 1));
      const X = sx(...p), Y = sy(p[0]);
      shadow.setAttribute('cx', X);
      shadow.setAttribute('cy', Y);
      ball.setAttribute('cx', X);
      ball.setAttribute('cy', Y - hgt);
      ball.setAttribute('opacity', 1);
      shadow.setAttribute('opacity', 1);
      if (bounceAt != null && u >= bounceAt) {
        const bp = lerp(from, st.to, bounceAt);
        mark.setAttribute('cx', sx(...bp));
        mark.setAttribute('cy', sy(bp[0]));
        mark.setAttribute('opacity', 1 - (u - bounceAt) / (1 - bounceAt || 1) * 0.7);
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return svg;
}
