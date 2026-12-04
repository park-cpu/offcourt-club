// ─────────────────────────────────────────────────────────────
// 일정 정산 (v1.46.0~) — 코트비 등을 참가자끼리 나눠 내기
//   일정 문서 fee = { total(총액 — 1인 금액은 총액 ÷ 정산 인원, 100원 단위 올림),
//                    bank, account, holder, kakao(카카오페이 송금 링크) }
//   정산 제외 = 출석 문서 feeExempt: true (등록자 · 관리자가 일정 화면에서, v1.46.3~)
//   참가자별 입금 상태 = 출석 문서 paid: 'sent'(본인이 '보냈어요') | 'ok'(등록자 · 관리자가 확인)
//     → 출석 문서는 사람마다 따로라 여러 명이 동시에 눌러도 서로 덮어쓰지 않음
//   실제 돈은 앱을 거치지 않음 (계좌 복사 · 카카오페이 링크로 각자 보냄)
// ─────────────────────────────────────────────────────────────
import { h, toast, field } from '../ui.js';
import { me, rosterOf, person, state, scheduleTime } from '../store.js';
import { put } from '../db.js';
import { featureOn } from '../features.js';

const won = (n) => `${Math.round(n).toLocaleString()}원`;
const PAID_LABEL = { sent: '확인해주세요', ok: '입금 확인' };

/** 1인 금액 = 총액 ÷ 정산 인원(참가 확정 − 정산 제외), 100원 단위 올림 (v1.46.3~ 직접 정하기 없앰) */
export function perOf(s, count) {
  const f = s.fee;
  if (!f || !(f.total > 0) || !count) return 0;
  return Math.ceil(f.total / count / 100) * 100;
}

export const hasFee = (s) => !!(s.fee && s.fee.total > 0);

// 정산 칸은 경기 끝나기 5분 전부터 (v1.46.9~) — 그 전엔 참가 명단, 그 뒤엔 참가 명단 대신 정산 명단
export const FEE_OPEN_MIN = 5;
export const feeOpenAt = (s) => scheduleTime(s, 'end') - FEE_OPEN_MIN * 60000;
export const feeOpen = (s, now = Date.now()) => featureOn('fee') && hasFee(s) && now >= feeOpenAt(s);

async function copy(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
  } catch {
    // 복사가 막힌 기기: 직접 고를 수 있게 보여 줌
    window.prompt('길게 눌러 복사하세요', text);
  }
}

// 카카오페이 송금 링크만 받음 (다른 주소로 보내는 실수 방지)
export const kakaoOk = (url) => /^https:\/\/qr\.kakaopay\.com\/\S+$/.test(url || '');

/** 일정 상세의 정산 칸 */
export function feeBlock(s, canEdit) {
  if (!hasFee(s)) return null;
  const f = s.fee;
  const u = me();
  const confirmed = rosterOf(s).filter((a) => !a.waiting);
  // 정산 제외(출석 문서 feeExempt, 등록자 · 관리자가 정함)는 나누는 인원에서 빠짐
  const sharing = confirmed.filter((a) => !a.feeExempt);
  const per = perOf(s, sharing.length);
  const myRow = u && confirmed.find((a) => a.playerId === u.id);
  const isPayee = u && s.createdBy === u.id;
  const payers = sharing.filter((a) => a.playerId !== s.createdBy); // 등록자(받는 사람)는 확인 대상 아님
  const exemptN = confirmed.length - sharing.length;
  const okN = payers.filter((a) => a.paid === 'ok').length;
  const acct = [f.bank, f.account].filter(Boolean).join(' ');
  // v1.49.2~ 낼 사람 모두 입금 확인 = 정산 완료 → 계좌 · 송금 버튼 대신 완료 카드, 명단은 접어 둠 (사용자 지정)
  const done = payers.length > 0 && okN === payers.length;

  const cur = (a) => state.attendance.find((x) => x.id === a.id) || a;
  const setPaid = async (a, v) => {
    const { paid, paidAt, ...rest } = cur(a);
    await put('attendance', v ? { ...rest, paid: v, paidAt: Date.now() } : rest);
  };
  const setExempt = async (a, on) => {
    const { feeExempt, paid, paidAt, ...rest } = cur(a);
    await put('attendance', on ? { ...rest, feeExempt: true } : { ...rest, ...(paid ? { paid, paidAt } : {}) });
  };

  const list = () =>
    // 등록자 · 관리자: 사람별 입금 확인
    // 정산 명단 (v1.46.9~ 모두에게 보임 — 버튼은 등록자 · 관리자만, 회원은 상태 표시만)
    confirmed.length > 0 && [
      !done && h('h3', { class: 'fee-title' }, `정산 인원 ${sharing.length}명`),
      h(
        'ul',
        { class: 'fee-list' },
        confirmed.map((a) => {
          const p = person(a.playerId);
          const self = a.playerId === s.createdBy;
          const ex = !!a.feeExempt;
          return h(
            'li',
            { class: ex ? 'dim' : '' },
            h('span', { class: 'grow' }, p.name, a.isGuest && h('small', { class: 'muted' }, ` 게스트 · ${person(p.invitedBy).name}`), self && !ex && h('span', { class: 'fee-chip payee' }, '받는 사람'), !ex && !self && a.paid === 'sent' && h('span', { class: 'fee-chip payee sent' }, PAID_LABEL.sent)),
            !canEdit
              ? ex
                ? h('span', { class: 'fee-chip' }, '정산 제외')
                : !self && a.paid === 'ok' && h('span', { class: 'fee-chip ok' }, '입금확인 완료')
              : null,
            !canEdit || ex || self ? null : h(
              'button',
              { class: 'fee-check' + (a.paid === 'ok' ? ' on' : ''), onclick: () => setPaid(a, a.paid === 'ok' ? null : 'ok') },
              a.paid === 'ok' ? '입금확인 완료' : '입금 확인'
            ),
            // 정산 제외는 맨 오른쪽 (v1.46.6~)
            canEdit && h('button', { class: 'fee-ex' + (ex ? ' on' : ''), onclick: () => setExempt(a, !ex) }, ex ? '정산 제외 취소' : '정산 제외')
          );
        })
      )
    ];

  if (done)
    return h(
      'section',
      { class: 'block stack fee-block fee-done' },
      h('div', { class: 'row between' }, h('h2', {}, '💰 정산'), h('span', { class: 'fee-chip ok' }, '정산 완료')),
      h(
        'div',
        { class: 'fee-done-card' },
        h('span', { class: 'fee-done-ic', 'aria-hidden': 'true' }, '✓'),
        h('strong', {}, '정산이 모두 끝났어요'),
        h('small', {}, `${payers.length}명 입금 확인 · 1인 ${won(per)} · 총 ${won(f.total)}`),
        isPayee && h('small', {}, '모두 보내 줬어요. 수고 많으셨어요!')
      ),
      h('details', { class: 'fee-more' }, h('summary', {}, `정산 명단 보기 (${sharing.length}명)`), list(), canEdit && h('p', { class: 'muted small' }, '잘못 확인했으면 \'입금확인 완료\'를 다시 눌러 취소할 수 있어요.'))
    );

  return h(
    'section',
    { class: 'block stack fee-block' },
    h('div', { class: 'row between' }, h('h2', {}, '💰 정산'), payers.length > 0 && h('span', { class: 'muted small' }, `입금 확인 ${okN}/${payers.length}명`)),
    // 진행 막대 (v1.49.2~ 모두에게)
    payers.length > 0 && h('div', { class: 'fee-bar', 'aria-hidden': 'true' }, h('i', { style: { width: `${Math.round((okN / payers.length) * 100)}%` } })),
    h(
      'div',
      { class: 'fee-amount' },
      h('span', { class: 'num' }, per ? won(per) : '-'),
      h('small', { class: 'muted' }, `총 ${won(f.total)} ÷ ${sharing.length}명${exemptN ? ` (제외 ${exemptN}명)` : ''}`)
    ),
    h('p', { class: 'muted small' }, '참가 인원이 바뀌면 1인 금액도 바뀌어요. 마감 뒤 금액으로 보내 주세요.'),
    acct &&
      h(
        'div',
        { class: 'fee-acct' },
        h('span', { class: 'grow' }, h('strong', {}, acct), f.holder && h('small', { class: 'muted fee-holder' }, `예금주 ${f.holder}`)),
        // 숫자만 복사 (은행 이름 · 하이픈 빼고, v1.46.6~)
        h('button', { class: 'btn small ghost', onclick: () => copy(f.account.replace(/[^0-9]/g, '') || f.account, '계좌번호를 복사했어요') }, '복사')
      ),
    kakaoOk(f.kakao) && h('a', { class: 'btn kakao-pay block', href: f.kakao, target: '_blank', rel: 'noopener' }, '카카오페이 송금'),
    // 내 상태
    myRow &&
      !isPayee &&
      (myRow.feeExempt
        ? h('p', { class: 'fee-mine' }, '정산 제외예요 · 안 보내도 돼요')
        : myRow.paid === 'ok'
        ? h('p', { class: 'fee-mine ok' }, '✓ 입금 확인됐어요')
        : myRow.paid === 'sent'
        ? h('div', { class: 'row between fee-mine' }, h('span', {}, '보냈어요 · 확인 기다리는 중'), h('button', { class: 'link small', onclick: () => setPaid(myRow, null) }, '취소'))
        : h('button', { class: 'btn primary block', onclick: () => setPaid(myRow, 'sent').then(() => toast('보냈다고 알렸어요')) }, '송금했어요')),
    list(),
    canEdit && h('p', { class: 'muted small' }, '입금을 확인하면 \'입금 확인\'을 눌러 주세요. 회원이 \'송금했어요\'를 누르면 이름 옆에 \'확인해주세요\'가 표시돼요. 돈을 안 내는 사람(코치 · 초대 손님 등)은 \'정산 제외\'를 누르면 나누는 인원에서 빠져요.')
  );
}

/** 일정 등록 · 수정 폼의 정산 칸. read() → fee 객체 또는 null */
export function feeFields(base) {
  // 계좌는 내가 지난번에 쓴 걸로 미리 채움
  const u = me();
  const prev = !base?.fee && [...state.schedules].filter((x) => x.createdBy === u?.id && x.fee?.account).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0]?.fee;
  const f = base?.fee || {};
  const src = { bank: f.bank || prev?.bank || '', account: f.account || prev?.account || '', holder: f.holder || prev?.holder || '', kakao: f.kakao || prev?.kakao || '' };
  const num = (v, ph) => h('input', { class: 'input', type: 'number', min: 0, step: 100, inputMode: 'numeric', value: v || '', placeholder: ph });
  const i = {
    total: num(f.total, '예) 40000'),
    bank: h('input', { class: 'input', value: src.bank, placeholder: '예) 카카오뱅크', maxLength: 20 }),
    account: h('input', { class: 'input', value: src.account, placeholder: '예) 3333-01-1234567', inputMode: 'numeric', maxLength: 30 }),
    holder: h('input', { class: 'input', value: src.holder, placeholder: '예) 홍길동', maxLength: 20 }),
    kakao: h('input', { class: 'input', type: 'url', value: src.kakao, placeholder: 'https://qr.kakaopay.com/…' }),
  };
  const body = h(
    'div',
    { class: 'stack fee-fields' },
    field('총 금액', i.total, '코트비 등 · 1인 금액은 참가 인원으로 자동 계산 (정산 제외할 사람은 일정 화면에서 고름)'),
    h('div', { class: 'row gap' }, field('은행', i.bank), field('예금주', i.holder)),
    field('계좌번호', i.account, '참가자가 눌러서 복사할 수 있어요'),
    field('카카오페이 송금 링크 (선택)', i.kakao, '카카오페이 앱 → 송금 → 송금코드(QR) → 링크 복사. 금액은 넣지 말고 링크만 복사해 주세요 (보내는 사람이 금액을 넣어요)')
  );
  return {
    // v1.46.1~ 체크 없이 항상 펼침 — 금액을 넣으면 정산, 비우면 정산 없음
    node: h('div', { class: 'stack' }, h('h3', { class: 'fee-title' }, '💰 정산 ', h('small', { class: 'muted' }, '선택 · 금액을 넣으면 참가자에게 보여요')), body),
    read() {
      const total = Math.max(0, Math.round(Number(i.total.value) || 0));
      if (!total) return { fee: null };
      const kakao = i.kakao.value.trim();
      if (kakao && !kakaoOk(kakao)) return { error: '카카오페이 송금 링크는 https://qr.kakaopay.com/ 으로 시작해야 해요' };
      if (!i.account.value.trim() && !kakao) return { error: '계좌번호나 카카오페이 링크를 넣어 주세요' };
      return { fee: { total, bank: i.bank.value.trim(), account: i.account.value.trim(), holder: i.holder.value.trim(), kakao } };
    },
  };
}

