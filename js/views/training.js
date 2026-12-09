// ─────────────────────────────────────────────────────────────
// 연습 일정 상세의 '훈련 커리큘럼' 칸 (v1.31.0~)
//   일정 등록자 · 관리자가 레벨 · 집중 · 시간을 골라 만들면 일정 문서 training에 저장 → 참가자 모두 같은 순서를 봄
//   드릴을 누르면 하는 방법 · 포인트가 펼쳐짐, 드릴마다 '↻'로 다른 드릴로 바꿀 수 있음
// ─────────────────────────────────────────────────────────────
import { h, sheet, toast, confirmSheet } from '../ui.js';
import { me, person, rosterOf, scheduleTime, courtsOf, levelOf, ratingOf } from '../store.js';
import { put } from '../db.js';
import { drillAnim, hasAnim } from '../drill-anim.js';
import { LEVELS, levelHint, focusList, PHASES, drillById, phaseOf, buildPlan, swapDrill, levelFromNtrp, groupsOf } from '../training.js';

const durationOf = (s) => Math.round((scheduleTime(s, 'end') - scheduleTime(s, 'start')) / 60000) || 120;
const hm = (base, add) => {
  const [hh, mm] = base.split(':').map(Number);
  const t = hh * 60 + mm + add;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

// 인원 기준 (v1.31.4~): 참가 확정 인원(대기 제외, 게스트 포함) · 일정 코트 수 → 코트당 인원
const groupOf = (s) => groupsOf(rosterOf(s).filter((a) => !a.waiting).length, courtsOf(s).length);
const groupText = (g) => (g ? `${g.people}명 · 코트 ${g.courts}면 → 코트당 ${g.per}명${g.extra ? `(${g.extra}코트는 ${g.per + 1}명)` : ''}` : '');

async function save(s, training) {
  await put('schedules', { ...s, training: training && { ...training, by: me().id, at: Date.now() } });
}

export function trainingBlock(s, canEdit) {
  const t = s.training;
  if (!t || !t.items?.length) {
    return h(
      'section',
      { class: 'block train' },
      h('h2', {}, '훈련 커리큘럼'),
      h('p', { class: 'muted small' }, canEdit ? '레벨과 집중할 기술을 고르면 선수 훈련 순서(워밍업 → 기술 → 실전 → 정리)로 커리큘럼을 짜 드려요.' : '아직 커리큘럼이 없어요. 일정을 등록한 사람이 만들 수 있어요.'),
      canEdit && h('button', { class: 'btn primary block', onclick: () => planSheet(s) }, '커리큘럼 만들기')
    );
  }

  let at = 0;
  let lastPhase = '';
  const rows = [];
  t.items.forEach((it, i) => {
    const d = drillById(it.id);
    if (!d) return;
    const phase = phaseOf(it.id);
    if (phase !== lastPhase) rows.push(h('li', { class: 'train-phase' }, PHASES[phase]));
    lastPhase = phase;
    const from = hm(s.start, at);
    at += it.min;
    const goal = d.goal?.[t.level];
    rows.push(
      h(
        'li',
        { class: 'train-item ph-' + phase },
        h(
          'details',
          // 펼칠 때만 그림을 넣고, 접으면 빼서 애니메이션을 멈춤 (v1.31.3~)
          { ontoggle: (e) => animToggle(e.currentTarget, d.id) },
          h(
            'summary',
            {},
            h('span', { class: 'train-time' }, h('b', {}, from), h('small', {}, `${it.min}분`)),
            h('span', { class: 'train-main' }, h('strong', {}, d.name), h('small', {}, d.who, goal ? ` · 목표: ${goal}` : '')),
            canEdit && (phase === 'main' || phase === 'live') && h('button', { class: 'train-swap', 'aria-label': '다른 드릴로', onclick: (e) => { e.preventDefault(); swap(s, i); } }, '↻')
          ),
          h('div', { class: 'train-detail' }, hasAnim(d.id) && h('div', { class: 'anim-box' }), h('p', { class: 'eyebrow' }, '하는 방법'), h('ol', {}, d.how.map((x) => h('li', {}, x))), h('p', { class: 'eyebrow' }, '포인트'), h('ul', {}, d.tip.map((x) => h('li', {}, x))))
        )
      )
    );
  });

  return h(
    'section',
    { class: 'block train' },
    h('h2', {}, '훈련 커리큘럼'),
    // 레벨 · 집중은 버튼처럼 안 보이게 글자로 (v1.31.3~)
    h('p', { class: 'train-meta' }, h('b', {}, LEVELS[t.level]), ' · ', h('b', {}, focusList()[t.focus]?.label || '종합'), ' 집중 · ', `총 ${at}분`, t.per ? ` · 코트당 ${t.per}명 기준` : ''),
    // 만든 뒤 인원이 바뀌어 지금 인원으로 못 하는 드릴이 있으면 안내
    canEdit && (() => {
      const g = groupOf(s);
      const short = g && t.items.some((it) => (drillById(it.id)?.need || 1) > g.per);
      return short && h('p', { class: 'train-warn' }, `인원이 바뀌어 코트당 ${g.per}명으로는 못 하는 드릴이 있어요. '다시 짜기'를 눌러 주세요.`);
    })(),
    h('ul', { class: 'train-list' }, rows),
    h('p', { class: 'muted small' }, '드릴을 누르면 하는 방법과 포인트가 보여요. 인원이 많으면 코트마다 같은 드릴을 나눠서 해요.'),
    canEdit &&
      h(
        'div',
        { class: 'row gap' },
        h('button', { class: 'btn ghost grow', onclick: () => reroll(s) }, '다시 짜기'),
        h('button', { class: 'btn ghost grow', onclick: () => planSheet(s) }, '설정 바꾸기'),
        h('button', { class: 'btn ghost danger', onclick: () => clear(s) }, '지우기')
      )
  );
}

function animToggle(det, id) {
  const box = det.querySelector('.anim-box');
  if (!box) return;
  if (!det.open) return box.replaceChildren();
  const svg = drillAnim(id);
  if (svg) box.replaceChildren(svg, h('p', { class: 'anim-legend' }, h('i', { class: 'lg me' }), '우리 ', h('i', { class: 'lg op' }), '상대 ', h('i', { class: 'lg fd' }), 'F 공 주는 사람 ', h('i', { class: 'lg ball' }), '공'));
}

async function reroll(s) {
  const t = s.training;
  const per = groupOf(s)?.per || 0;
  await save(s, { ...t, per, items: buildPlan({ ...t, per }) });
  toast('새로 짰어요');
}

async function swap(s, i) {
  const t = s.training;
  const items = swapDrill(t.items, i, t.level, t.focus, groupOf(s)?.per || 0);
  if (!items) return toast('바꿀 수 있는 다른 드릴이 없어요');
  await save(s, { ...t, items });
}

async function clear(s) {
  if (!(await confirmSheet('커리큘럼 지우기', '이 일정의 훈련 커리큘럼을 지울까요?', '지우기', true))) return;
  const { training, ...rest } = s;
  await put('schedules', rest);
}

function planSheet(s) {
  const t = s.training;
  // 처음엔 참가자 평균 등급(테니스 NTRP)으로 레벨 추천
  // v1.47.14~ 회원은 경기 결과로 자동 계산한 지금 NTRP(levelOf)
  const people = rosterOf(s).map((a) => Number(levelOf(a.playerId))).filter((n) => n > 0);
  const avg = people.length ? people.reduce((x, n) => x + n, 0) / people.length : 0;
  // 화면엔 레이팅으로 (v1.50.0~ NTRP는 시작값에만)
  const rs = rosterOf(s).map((a) => ratingOf(a.playerId)).filter((n) => n > 0);
  const avgR = rs.length ? Math.round(rs.reduce((x, n) => x + n, 0) / rs.length) : 0;
  const v = { level: t?.level || levelFromNtrp(avg), focus: t?.focus || 'mix', minutes: t?.minutes || durationOf(s) };

  sheet('훈련 커리큘럼', (close) => {
    const levelBox = h('div');
    const focusBox = h('div');
    const minBox = h('div');
    const draw = () => {
      levelBox.replaceChildren(
        h('div', { class: 'seg small' }, Object.entries(LEVELS).map(([k, l]) => h('button', { type: 'button', class: v.level === +k ? 'on' : '', onclick: () => { v.level = +k; draw(); } }, l))),
        h('p', { class: 'muted small' }, levelHint(v.level) + (avgR ? ` (참가자 평균 레이팅 ${avgR})` : ''))
      );
      focusBox.replaceChildren(
        h('div', { class: 'chips-wrap' }, Object.entries(focusList()).map(([k, f]) => h('button', { type: 'button', class: 'chip' + (v.focus === k ? ' on' : ''), onclick: () => { v.focus = k; draw(); } }, f.label))),
        h('p', { class: 'muted small' }, focusList()[v.focus].desc)
      );
      minBox.replaceChildren(
        h('div', { class: 'chips-wrap' }, [...new Set([60, 90, 120, 150, 180, durationOf(s)])].filter((m) => m >= 30 && m <= 240).sort((a, b) => a - b).map((m) => h('button', { type: 'button', class: 'chip' + (v.minutes === m ? ' on' : ''), onclick: () => { v.minutes = m; draw(); } }, `${m}분`))),
        h('p', { class: 'muted small' }, `일정 시간은 ${durationOf(s)}분이에요`)
      );
    };
    draw();
    const g = groupOf(s);
    const ok = async () => {
      const per = g?.per || 0;
      await save(s, { ...v, per, items: buildPlan({ ...v, per }) });
      close();
      toast('커리큘럼을 만들었어요');
    };
    return h(
      'div',
      { class: 'stack' },
      h('div', {}, h('p', { class: 'eyebrow' }, '레벨'), levelBox),
      h('div', {}, h('p', { class: 'eyebrow' }, '집중할 기술'), focusBox),
      h('div', {}, h('p', { class: 'eyebrow' }, '훈련 시간'), minBox),
      h('p', { class: 'muted small' }, g ? `참가 ${groupText(g)} 기준으로, 이 인원이 할 수 있는 드릴만 골라요.` : '아직 참가자가 없어 인원과 상관없이 짜요. 참가자가 생기면 다시 짜기를 눌러 주세요.'),
      h('button', { class: 'btn primary block', onclick: ok }, t ? '이 설정으로 다시 짜기' : '만들기')
    );
  });
}
