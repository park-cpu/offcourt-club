// ─────────────────────────────────────────────────────────────
// 코트메이트 첫 화면 기능 미리보기 애니메이션 (v1.47.2~)
//   기능마다 작은 화면(예시 데이터)이 실제로 쓰는 것처럼 움직임 — 화면에 보일 때만 돌고, 안 보이면 멈춤
//   startAnims(root): 화면을 그린 뒤 한 번 부름 (landing.js onMount)
//   움직임 줄이기 설정(prefers-reduced-motion)이면 마지막 모습만 보여 줌
// ─────────────────────────────────────────────────────────────
import { h } from '../ui.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const won = (n) => `${n.toLocaleString()}원`;

const frame = (cls, ...kids) => h('div', { class: 'lp-mock ' + cls }, h('div', { class: 'lp-mock-bar' }, h('i'), h('i'), h('i')), ...kids);
const ball = () => h('span', { class: 'lp-ball' });

// 각 미리보기 = { node, play(alive) } — play는 alive()가 false가 되면 멈춤
const BUILD = {
  // 1) 일정: 참가자가 한 명씩 들어오고 정원이 차면 '대기 신청'으로
  sched() {
    const names = ['민준', '서연', '지후', '하은', '도윤', '수아', '예준', '지아'];
    const chips = h('div', { class: 'lp-m-chips' });
    const btn = h('div', { class: 'lp-m-btn' }, '참가하기 · 0/8명');
    const node = frame('anim-sched', h('div', { class: 'lp-m-sched' }, h('b', { class: 'lp-m-date' }, '12.6'), h('span', {}, '토 07:00–09:00 · 2코트')), chips, btn);
    const end = () => {
      chips.replaceChildren(...names.map((n) => h('span', { class: 'on' }, n)));
      btn.textContent = '정원 마감 · 대기 신청';
      btn.classList.add('full');
    };
    async function play(alive) {
      if (reduce()) return end();
      while (alive()) {
        chips.replaceChildren();
        btn.classList.remove('full');
        btn.textContent = '참가하기 · 0/8명';
        await sleep(500);
        for (let i = 0; i < names.length && alive(); i++) {
          const c = h('span', {}, names[i]);
          chips.append(c);
          requestAnimationFrame(() => c.classList.add('on'));
          btn.textContent = `참가하기 · ${i + 1}/8명`;
          btn.classList.remove('tap');
          void btn.offsetWidth;
          btn.classList.add('tap');
          await sleep(420);
        }
        btn.textContent = '정원 마감 · 대기 신청';
        btn.classList.add('full');
        await sleep(2400);
      }
    }
    return { node, play };
  },

  // 2) 대진: 버튼을 누르면 코트별 대진이 들어오고 점수가 올라감
  draw() {
    const trigger = h('div', { class: 'lp-m-trigger' }, '⚡ 대진 자동 짜기');
    const rows = [
      ['1코트', '민준 · 서연', '지후 · 하은'],
      ['2코트', '도윤 · 수아', '예준 · 지아'],
    ].map(([c, a, b]) => {
      const sc = h('b', {}, '');
      const el = h('div', { class: 'lp-m-match' }, h('small', {}, c), h('span', {}, a), h('em', {}, 'vs'), h('span', {}, b), sc);
      return { el, sc };
    });
    const node = frame('anim-draw', trigger, ...rows.map((r) => r.el));
    const end = () => {
      rows.forEach((r) => r.el.classList.add('on'));
      rows[0].sc.textContent = '6 : 4';
      rows[1].sc.replaceChildren(h('i', { class: 'live' }), '진행 중');
    };
    async function play(alive) {
      if (reduce()) return end();
      while (alive()) {
        rows.forEach((r) => (r.el.classList.remove('on'), (r.sc.textContent = '')));
        trigger.classList.remove('press');
        await sleep(700);
        trigger.classList.add('press');
        await sleep(350);
        for (const r of rows) {
          if (!alive()) return;
          r.el.classList.add('on');
          await sleep(260);
        }
        rows[1].sc.replaceChildren(h('i', { class: 'live' }), '진행 중');
        const seq = [[1, 0], [1, 1], [2, 1], [3, 1], [3, 2], [4, 2], [5, 2], [5, 3], [5, 4], [6, 4]];
        for (const [a, b] of seq) {
          if (!alive()) return;
          rows[0].sc.textContent = `${a} : ${b}`;
          rows[0].sc.classList.remove('bump');
          void rows[0].sc.offsetWidth;
          rows[0].sc.classList.add('bump');
          await sleep(260);
        }
        await sleep(2200);
      }
    }
    return { node, play };
  },

  // 3) 순위: 경기 결과가 들어오면 점수가 오르고 순위가 바뀜
  rank() {
    const H = 40;
    const people = [
      { name: '민준', from: 1184, to: 1184, d: '' },
      { name: '서연', from: 1152, to: 1144, d: '▼8' },
      { name: '지후', from: 1138, to: 1150, d: '▲12' },
    ];
    const list = h('div', { class: 'lp-m-ranks', style: { height: `${H * 3}px` } });
    const els = people.map((p) => {
      const num = h('b', {}, '');
      const r = h('strong', {}, String(p.from));
      const dd = h('small', {}, '');
      const bar = h('i', { class: 'lp-m-bar' });
      const el = h('div', { class: 'lp-m-rank' }, num, h('span', {}, p.name, bar), r, dd);
      list.append(el);
      return { p, el, num, r, dd, bar };
    });
    const toast = h('div', { class: 'lp-m-toast' }, ball(), '경기 결과 반영 · 지후 6 : 4 승');
    const node = frame('anim-rank', list, toast);
    const place = (order) =>
      order.forEach((x, i) => {
        x.el.style.transform = `translateY(${i * H}px)`;
        x.num.textContent = i + 1;
      });
    const bars = (key) => els.forEach((x) => (x.bar.style.width = `${Math.round(((x.p[key] - 1000) / 200) * 100)}%`));
    const end = () => {
      els.forEach((x) => ((x.r.textContent = x.p.to.toLocaleString()), (x.dd.textContent = x.p.d), (x.dd.className = x.p.d.startsWith('▲') ? 'up' : 'down')));
      bars('to');
      place([els[0], els[2], els[1]]);
    };
    async function play(alive) {
      if (reduce()) return end();
      while (alive()) {
        els.forEach((x) => ((x.r.textContent = x.p.from.toLocaleString()), (x.dd.textContent = '')));
        toast.classList.remove('on');
        bars('from');
        place(els);
        await sleep(1200);
        toast.classList.add('on');
        await sleep(700);
        // 점수 세기
        for (let k = 1; k <= 12 && alive(); k++) {
          els.forEach((x) => (x.r.textContent = Math.round(x.p.from + ((x.p.to - x.p.from) * k) / 12).toLocaleString()));
          await sleep(55);
        }
        els.forEach((x) => ((x.dd.textContent = x.p.d), (x.dd.className = x.p.d.startsWith('▲') ? 'up' : 'down')));
        bars('to');
        await sleep(450);
        place([els[0], els[2], els[1]]);
        await sleep(600);
        toast.classList.remove('on');
        await sleep(2400);
      }
    }
    return { node, play };
  },

  // 4) 정산: 1인 금액 계산 → 송금 알림 → 입금 확인이 차례로 채워짐
  fee() {
    const amt = h('b', {}, '');
    const sub = h('small', {}, '');
    const head = h('span', { class: 'lp-m-feecount' }, '');
    const rows = ['민준', '서연', '지후'].map((n) => {
      const tag = h('i', { class: 'lp-m-flag' }, '확인해주세요');
      const st = h('em', {}, '입금 확인');
      const el = h('div', { class: 'lp-m-row' }, h('span', {}, n, tag), st);
      return { el, tag, st };
    });
    const node = frame('anim-fee', h('div', { class: 'lp-m-fee' }, amt, sub, head), ...rows.map((r) => r.el));
    const setRow = (r, s) => {
      r.tag.classList.toggle('on', s === 'sent');
      r.st.classList.toggle('ok', s === 'ok');
      r.st.textContent = s === 'ok' ? '입금확인 완료' : '입금 확인';
    };
    const count = (n) => (head.textContent = `입금 확인 ${n}/3`, head.classList.toggle('done', n === 3));
    const end = () => {
      amt.textContent = won(10000);
      sub.textContent = '총 40,000원 ÷ 4명';
      rows.forEach((r) => setRow(r, 'ok'));
      count(3);
    };
    async function play(alive) {
      if (reduce()) return end();
      while (alive()) {
        rows.forEach((r) => setRow(r, ''));
        count(0);
        sub.textContent = '총 40,000원 ÷ 4명';
        for (let k = 0; k <= 10 && alive(); k++) {
          amt.textContent = won(k * 1000);
          await sleep(60);
        }
        await sleep(700);
        const steps = [[1, 'sent'], [0, 'ok'], [1, 'ok'], [2, 'sent'], [2, 'ok']];
        for (const [i, s] of steps) {
          if (!alive()) return;
          setRow(rows[i], s);
          count(rows.filter((r) => r.st.classList.contains('ok')).length);
          await sleep(750);
        }
        await sleep(2200);
      }
    }
    return { node, play };
  },

  // 5) 알림: 잠금 화면에 알림이 하나씩 내려옴
  push() {
    const clock = h('div', { class: 'lp-m-clock' }, h('b', {}, '21:50'), h('small', {}, '12월 25일 목요일'));
    const stack = h('div', { class: 'lp-m-stack' });
    const items = [
      ['코트메이트', '고양 코트 1월 예약 10분 전', '22:00에 다음 달 예약이 열려요'],
      ['코트메이트', 'Offcourt 새 매치 일정', '12/27(토) 07:00~09:00 · 성사체육공원'],
      ['코트메이트', '가입 신청', '김테니스님이 가입을 신청했어요'],
    ];
    const node = frame('anim-push lp-phone', clock, stack);
    const card = ([app, t, b]) => h('div', { class: 'lp-m-push' }, h('span', { class: 'lp-m-pic' }), h('div', {}, h('small', { class: 'app' }, app + ' · 지금'), h('b', {}, t), h('small', {}, b)));
    // 세 칸을 처음부터 다 깔아 두고(안 보이게) 하나씩 나타나게 — 칸 높이가 변하지 않음 (v1.47.8~)
    //   최신 알림이 맨 위: 아래 칸(첫 알림)부터 차례로 켜짐
    const cards = items.map(card);
    stack.replaceChildren(...cards.slice().reverse());
    const end = () => cards.forEach((c) => c.classList.add('on'));
    async function play(alive) {
      if (reduce()) return end();
      while (alive()) {
        cards.forEach((c) => c.classList.remove('on'));
        await sleep(600);
        for (const c of cards) {
          if (!alive()) return;
          c.classList.add('on');
          await sleep(1300);
        }
        await sleep(2200);
      }
    }
    return { node, play };
  },
};

/** 미리보기 하나 만들기: 노드에 시작 함수를 붙여 둠 */
export function animMock(kind) {
  const m = BUILD[kind]();
  m.node._play = m.play;
  m.node.dataset.anim = kind;
  return m.node;
}

/** 화면에 보이는 미리보기만 움직이게 (+ 글 · 카드가 아래에서 올라오며 나타남) */
export function startAnims(root) {
  if (!('IntersectionObserver' in window)) {
    root.querySelectorAll('[data-anim]').forEach((el) => el._play?.(() => el.isConnected));
    root.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const el = e.target;
        if (!el.isConnected) {
          io.unobserve(el);
          continue;
        }
        if (el.classList.contains('reveal') && e.isIntersecting) el.classList.add('in');
        if (!el._play) continue;
        el._visible = e.isIntersecting;
        if (e.isIntersecting && !el._running) {
          el._running = true;
          Promise.resolve(el._play(() => el.isConnected && el._visible)).finally(() => (el._running = false));
        }
      }
    },
    { threshold: 0.35 }
  );
  root.querySelectorAll('[data-anim], .reveal').forEach((el) => io.observe(el));
}
