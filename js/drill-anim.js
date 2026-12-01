// ─────────────────────────────────────────────────────────────
// 드릴 도식 애니메이션 (v1.31.3~)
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

const B = 11.6; // 베이스라인에 선 자리
const S = 6.4; // 서비스 라인
const N = 2.6; // 네트 앞 발리 자리
const SV = 12.2; // 서브 자리

const mirror = (spec) => ({
  ...spec,
  p: Object.fromEntries(Object.entries(spec.p).map(([k, [x, y, r]]) => [k, [-x, y, r]])),
  s: spec.s.map(([a, b, x, y, o]) => [a, b, -x, y, o && o.m ? { ...o, m: Object.fromEntries(Object.entries(o.m).map(([k, [mx, my]]) => [k, [-mx, my]])) } : o]),
});

const feedFh = {
  p: { A: [0, B, 'me'], F: [1, -3, 'fd'] },
  s: [
    ['F', 'A', 1.8, 11.2], ['A', null, -3, -10, { m: { A: [0, B] } }],
    ['F', 'A', 2.2, 11.2], ['A', null, -3.2, -9.5, { m: { A: [0, B] } }],
    ['F', 'A', 1.8, 11.2], ['A', null, 3, -10, { m: { A: [0, B] } }],
  ],
};
const crossFh = {
  p: { A: [2.5, B, 'me'], B: [-2.5, -B, 'op'] },
  s: [['A', 'B', -3, -11.2], ['B', 'A', 3, 11.4], ['A', 'B', -2.2, -B], ['B', 'A', 2.4, B]],
};

export const ANIM = {
  w_dyn: {
    p: { A: [-3, B, 'me'], B: [0, B, 'me'], C: [3, B, 'me'] },
    s: [[null, null, 0, 0, { m: { A: [-3, 1.5], B: [0, 1.5], C: [3, 1.5] }, t: 2 }], [null, null, 0, 0, { m: { A: [-3, B], B: [0, B], C: [3, B] }, t: 2 }]],
  },
  w_mini: {
    p: { A: [0, 5.5, 'me'], B: [0, -5.5, 'op'] },
    s: [['A', 'B', 1, -5.2, { t: 0.8 }], ['B', 'A', -1, 5.4, { t: 0.8 }], ['A', 'B', -1, -5.6, { t: 0.8 }], ['B', 'A', 1, 5.5, { t: 0.8 }]],
    z: [[-4.1, -S, 4.1, 0], [-4.1, 0, 4.1, S]],
  },
  f_split: {
    p: { A: [0, B, 'me'], F: [0, -5, 'fd'] },
    s: [[null, null, 0, 0, { m: { A: [-3, B] }, t: 0.7 }], [null, null, 0, 0, { m: { A: [0, B] }, t: 0.7 }], [null, null, 0, 0, { m: { A: [3, B] }, t: 0.7 }], [null, null, 0, 0, { m: { A: [0, B] }, t: 0.7 }]],
  },
  f_recover: {
    p: { A: [0, B, 'me'], F: [0, -3, 'fd'] },
    s: [['F', 'A', -3.6, 11.2], ['A', null, -2, -10, { m: { A: [0, B] } }], ['F', 'A', 3.6, 11.2], ['A', null, 2, -10, { m: { A: [0, B] } }]],
  },
  f_spider: {
    p: { A: [0, 11.9, 'me'] },
    s: [[-4, 11.9], [0, 11.9], [-4, S], [0, 11.9], [0, 1.5], [0, 11.9], [4, S], [0, 11.9], [4, 11.9], [0, 11.9]].map(([x, y]) => [null, null, 0, 0, { m: { A: [x, y] }, t: 0.6 }]),
  },
  g_feed_fh: feedFh,
  g_feed_bh: mirror(feedFh),
  g_cross_fh: crossFh,
  g_cross_bh: mirror(crossFh),
  g_slice: mirror(crossFh),
  g_depth: {
    p: { A: [0, B, 'me'], B: [0, -B, 'op'] },
    s: [['A', 'B', 2, -10.8], ['B', 'A', -2, 10.6], ['A', 'B', -1.5, -11], ['B', 'A', 1.5, 11]],
    z: [[-4.1, -11.9, 4.1, -S], [-4.1, S, 4.1, 11.9]],
  },
  g_fig8: {
    p: { A: [2, B, 'me'], B: [2, -B, 'op'] },
    s: [['A', 'B', -2.5, -B], ['B', 'A', -2.5, B], ['A', 'B', 2.5, -B], ['B', 'A', 2.5, B]],
  },
  g_dtl: {
    p: { A: [2.5, B, 'me'], B: [-2.5, -B, 'op'] },
    s: [['A', 'B', -2.8, -B], ['B', 'A', 2.8, B], ['A', 'B', 2.8, -B, { t: 1.1 }], ['B', 'A', -2.5, B, { t: 1.1 }]],
  },
  g_inside: {
    p: { A: [0, B, 'me'], F: [0, -3, 'fd'] },
    s: [['F', 'A', -2, 11.3], ['A', null, 3.2, -10, { m: { A: [0.5, B] } }], ['F', 'A', -2, 11.3], ['A', null, -3.2, -10, { m: { A: [0.5, B] } }]],
  },
  g_2on1: {
    p: { A: [0, B, 'me'], B: [-2.5, -B, 'op'], C: [2.5, -B, 'op'] },
    s: [['B', 'A', -3.6, 11.3], ['A', 'C', 2.5, -B, { m: { A: [0, B] } }], ['C', 'A', 3.6, 11.3], ['A', 'B', -2.5, -B, { m: { A: [0, B] } }]],
  },
  t_approach: {
    p: { A: [0, B, 'me'], F: [0, -4, 'fd'] },
    s: [['F', 'A', 1, 8], ['A', null, 3.4, -10, { m: { A: [1, 5] } }], ['F', 'A', -1.5, 3.2, { b: 0 }], ['A', null, -3.2, -7, { b: 0, m: { A: [0, 2.2] } }], ['F', 'A', 1.5, 2.2, { b: 0 }], ['A', null, 3.6, -5, { b: 0 }]],
  },
  n_feed: {
    p: { A: [0, N, 'me'], F: [0, -6, 'fd'] },
    s: [['F', 'A', 1.3, N, { b: 0 }], ['A', null, -3, -8, { b: 0 }], ['F', 'A', -1.3, N, { b: 0 }], ['A', null, 3, -8, { b: 0 }]],
  },
  n_vs: {
    p: { A: [0, N, 'me'], B: [0, -B, 'op'] },
    s: [['B', 'A', 1, N, { b: 0 }], ['A', 'B', -1.5, -11], ['B', 'A', -1, N, { b: 0 }], ['A', 'B', 1.5, -B]],
  },
  n_vv: {
    p: { A: [0, 3.2, 'me'], B: [0, -3.2, 'op'] },
    s: [['A', 'B', 0.8, -3.2, { b: 0, t: 0.6 }], ['B', 'A', -0.8, 3.2, { b: 0, t: 0.6 }], ['A', 'B', -0.8, -3.2, { b: 0, t: 0.6 }], ['B', 'A', 0.8, 3.2, { b: 0, t: 0.6 }]],
  },
  n_low: {
    p: { A: [0, S, 'me'], F: [0, -4, 'fd'] },
    s: [['F', 'A', 0.5, S], ['A', null, 2, -9, { m: { A: [0, 4] } }], ['F', 'A', -1, 4, { b: 0 }], ['A', null, -3, -6, { b: 0, m: { A: [0, N] } }], ['F', 'A', 1, N, { b: 0 }], ['A', null, 3, -5, { b: 0 }]],
  },
  n_smash: {
    p: { A: [0, N, 'me'], F: [0, -8, 'fd'] },
    s: [['F', 'A', 0.5, 7.5, { lob: 1, b: 0 }], ['A', null, -3, -8, { t: 0.5 }], [null, null, 0, 0, { m: { A: [0, N] } }]],
  },
  n_reflex: {
    p: { A: [0, N, 'me'], B: [-2, -S, 'op'], C: [2, -S, 'op'] },
    s: [['B', 'A', 0.4, N, { b: 0, t: 0.6 }], ['A', 'C', 2, -S, { b: 0, t: 0.6 }], ['C', 'A', -0.4, N, { b: 0, t: 0.6 }], ['A', 'B', -2, -S, { b: 0, t: 0.6 }]],
  },
  s_toss: {
    p: { A: [1, SV, 'me'] },
    s: [['A', null, -2.5, -5.5, { sv: 1 }], ['A', null, -2.2, -5.8, { sv: 1 }], [null, null, 0, 0, { m: { A: [-1, SV] } }], ['A', null, 2.5, -5.5, { sv: 1 }]],
    z: [[-4.1, -S, 0, 0]],
  },
  s_target: {
    p: { A: [1, SV, 'me'] },
    s: [['A', null, -3.7, -5.8, { sv: 1 }], ['A', null, -2, -6, { sv: 1 }], ['A', null, -0.4, -6, { sv: 1 }]],
    z: [[-4.1, -S, -3.1, -5], [-2.5, -S, -1.5, -5], [-0.9, -S, 0, -5]],
  },
  s_second: {
    p: { A: [1, SV, 'me'] },
    s: [['A', null, -2.5, -5.8, { sv: 1, lob: 0.5 }], ['A', null, -2.2, -6, { sv: 1, lob: 0.5 }]],
    z: [[-4.1, -S, 0, -4.4]],
  },
  r_return: {
    p: { A: [3, B, 'me'], B: [-1, -SV, 'op'] },
    s: [['B', 'A', 3.4, 11.2, { sv: 1 }], ['A', 'B', -2.5, -11.5], [null, null, 0, 0, { m: { A: [3, B], B: [-1, -SV] } }]],
  },
  r_chip: {
    p: { A: [3, B, 'me'], B: [-1, -SV, 'op'] },
    s: [['B', 'A', 3.4, 11.2, { sv: 1, m: { B: [-1.2, -7] } }], ['A', 'B', -1.2, -6.2], ['B', null, 2.5, 8, { b: 0 }]],
  },
  s_plus1: {
    p: { A: [1, SV, 'me'], B: [-3, -B, 'op'] },
    s: [['A', 'B', -4.3, -11, { sv: 1, m: { A: [0, B] } }], ['B', 'A', 0.5, 11.2], ['A', null, 3.6, -10]],
  },
  d_cross: {
    p: { A: [2.5, B, 'me'], C: [-2.5, N, 'me'], B: [-2.5, -B, 'op'], D: [2.5, -N, 'op'] },
    s: [['A', 'B', -3, -11.2], ['B', 'A', 3, 11.4], ['A', 'D', 0.6, -2.4, { b: 0 }], ['D', null, 0.5, 9, { b: 0 }]],
  },
  d_poach: {
    p: { A: [1, SV, 'me'], C: [-2.2, N, 'me'], B: [-3.3, -B, 'op'], D: [2.2, -N, 'op'] },
    s: [['A', 'B', -3.6, -11, { sv: 1, m: { A: [1.5, B] } }], ['B', 'C', 0.6, 3, { b: 0 }], ['C', null, 0, -7.5, { b: 0 }]],
  },
  d_upback: {
    p: { A: [-2, N, 'me'], C: [2, N, 'me'], B: [-2.2, -B, 'op'], D: [2.2, -B, 'op'] },
    s: [['B', 'A', -1.8, N, { b: 0 }], ['A', 'D', 2.5, -11], ['D', 'C', 1.5, N, { b: 0 }], ['C', 'B', -2.6, -11.5], ['B', 'C', 1.5, 8.5, { lob: 1 }]],
  },
  d_ifo: {
    p: { A: [0.3, SV, 'me'], C: [0, N, 'me'], B: [-3.3, -B, 'op'], D: [2.2, -N, 'op'] },
    s: [['A', 'B', -3.5, -11, { sv: 1, m: { C: [-2.4, N], A: [2, B] } }], ['B', 'A', 2.4, 11.2], ['A', null, -1, -9.5]],
  },
  l_feed: {
    p: { A: [0, B, 'me'], B: [0, -B, 'op'] },
    s: [['B', 'A', 1.5, 11, { t: 1.1 }], ['A', 'B', -2, -11], ['B', 'A', -1.5, 11.3], ['A', null, 3.8, -10]],
  },
  l_cross: {
    p: { A: [2.5, B, 'me'], B: [-2.5, -B, 'op'] },
    s: [['A', 'B', -3, -11.2], ['B', 'A', 3, 11.4], ['A', 'B', -2, -8], ['B', null, 2.2, 8]],
  },
  l_king: {
    p: { A: [2.5, B, 'me'], C: [-2.2, N, 'me'], B: [-2.5, -B, 'op'], D: [2.2, -N, 'op'], E: [-6.4, -11, 'wt'], F: [-6.4, -9, 'wt'] },
    s: [['A', 'B', -3, -11.2], ['B', 'A', 3, 11.4], ['A', null, 0.2, -6]],
  },
  l_serve: {
    p: { A: [1, SV, 'me'], C: [-2.2, N, 'me'], B: [-3.3, -B, 'op'], D: [2.2, -N, 'op'] },
    s: [['A', 'B', -3.6, -11, { sv: 1, m: { A: [1.5, B] } }], ['B', 'A', 2.6, 11.2], ['A', 'B', -3, -11], ['B', 'C', -1.5, N, { b: 0 }], ['C', null, 0.3, -5, { b: 0 }]],
  },
  l_tb: {
    p: { A: [1, SV, 'me'], B: [-3, -B, 'op'] },
    s: [['A', 'B', -3.6, -11, { sv: 1, m: { A: [0, B] } }], ['B', 'A', 2, 11.2], ['A', 'B', 2.5, -11], ['B', null, -3, 10]],
  },
};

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

function court(svg) {
  svg.append(el('rect', { x: -135, y: -72, width: 270, height: 144, fill: '#143d70' }));
  svg.append(el('rect', { x: -119, y: -55, width: 238, height: 110, fill: '#2a64a8' }));
  const line = (x1, y1, x2, y2, w = 1) => svg.append(el('line', { x1, y1, x2, y2, stroke: '#fff', 'stroke-width': w, 'stroke-opacity': 0.9 }));
  line(-119, -55, 119, -55); line(-119, 55, 119, 55); // 복식 사이드
  line(-119, -41, 119, -41); line(-119, 41, 119, 41); // 단식 사이드
  line(-119, -55, -119, 55, 1.4); line(119, -55, 119, 55, 1.4); // 베이스라인
  line(-64, -41, -64, 41); line(64, -41, 64, 41); // 서비스 라인
  line(-64, 0, 64, 0); // 센터 서비스 라인
  svg.append(el('line', { x1: 0, y1: -62, x2: 0, y2: 62, stroke: '#F7F1D6', 'stroke-width': 1.8 })); // 네트
}

/** 드릴 id → 반복 재생되는 SVG (없으면 null). 화면에서 빠지면 저절로 멈춤 */
export function drillAnim(id) {
  const spec = ANIM[id];
  if (!spec) return null;
  const svg = el('svg', { viewBox: '-135 -72 270 144', class: 'drill-anim', role: 'img', 'aria-label': '드릴 움직임 그림' });
  court(svg);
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
