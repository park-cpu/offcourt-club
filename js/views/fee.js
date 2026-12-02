// ─────────────────────────────────────────────────────────────
// 일정 정산 (v1.46.0~) — 코트비 등을 참가자끼리 나눠 내기
//   일정 문서 fee = { total(총액), per(1인 금액, 0이면 총액 ÷ 참가 확정 인원 → 100원 단위 올림),
//                    bank, account, holder, kakao(카카오페이 송금 링크) }
//   참가자별 입금 상태 = 출석 문서 paid: 'sent'(본인이 '보냈어요') | 'ok'(등록자 · 관리자가 확인)
//     → 출석 문서는 사람마다 따로라 여러 명이 동시에 눌러도 서로 덮어쓰지 않음
//   실제 돈은 앱을 거치지 않음 (계좌 복사 · 카카오페이 링크로 각자 보냄)
// ─────────────────────────────────────────────────────────────
import { h, toast, field } from '../ui.js';
import { me, rosterOf, person, state } from '../store.js';
import { put } from '../db.js';

const won = (n) => `${Math.round(n).toLocaleString()}원`;
const PAID_LABEL = { sent: '보냈어요', ok: '입금 확인' };

/** 1인 금액: 직접 정한 값 → 없으면 총액 ÷ 참가 확정 인원 (100원 단위 올림) */
export function perOf(s, count) {
  const f = s.fee;
  if (!f) return 0;
  if (f.per > 0) return f.per;
  if (!(f.total > 0) || !count) return 0;
  return Math.ceil(f.total / count / 100) * 100;
}

export const hasFee = (s) => !!(s.fee && (s.fee.total > 0 || s.fee.per > 0));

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
  const per = perOf(s, confirmed.length);
  const myRow = u && confirmed.find((a) => a.playerId === u.id);
  const isPayee = u && s.createdBy === u.id;
  const payers = confirmed.filter((a) => a.playerId !== s.createdBy); // 등록자(받는 사람)는 확인 대상 아님
  const okN = payers.filter((a) => a.paid === 'ok').length;
  const acct = [f.bank, f.account].filter(Boolean).join(' ');

  const setPaid = async (a, v) => {
    const { paid, paidAt, ...rest } = state.attendance.find((x) => x.id === a.id) || a;
    await put('attendance', v ? { ...rest, paid: v, paidAt: Date.now() } : rest);
  };

  return h(
    'section',
    { class: 'block stack fee-block' },
    h('div', { class: 'row between' }, h('h2', {}, '💰 정산'), canEdit && h('span', { class: 'muted small' }, `입금 확인 ${okN}/${payers.length}명`)),
    h(
      'div',
      { class: 'fee-amount' },
      h('span', { class: 'num' }, per ? won(per) : '-'),
      h('small', { class: 'muted' }, f.per > 0 ? '1인 금액' : f.total > 0 ? `총 ${won(f.total)} ÷ ${confirmed.length || 0}명` : '')
    ),
    !(f.per > 0) && h('p', { class: 'muted small' }, '참가 인원이 바뀌면 1인 금액도 바뀌어요. 마감 뒤 금액으로 보내 주세요.'),
    acct &&
      h(
        'div',
        { class: 'fee-acct' },
        h('span', { class: 'grow' }, h('strong', {}, acct), f.holder && h('small', { class: 'muted' }, ` 예금주 ${f.holder}`)),
        h('button', { class: 'btn small ghost', onclick: () => copy(acct, '계좌번호를 복사했어요') }, '복사')
      ),
    h(
      'div',
      { class: 'row gap' },
      kakaoOk(f.kakao) && h('a', { class: 'btn kakao-pay grow', href: f.kakao, target: '_blank', rel: 'noopener' }, '카카오페이 송금'),
      per > 0 && h('button', { class: 'btn ghost grow', onclick: () => copy(String(per), `${won(per)}을 복사했어요`) }, '금액 복사')
    ),
    // 내 상태
    myRow &&
      !isPayee &&
      (myRow.paid === 'ok'
        ? h('p', { class: 'fee-mine ok' }, '✓ 입금 확인됐어요')
        : myRow.paid === 'sent'
        ? h('div', { class: 'row between fee-mine' }, h('span', {}, '보냈어요 · 확인 기다리는 중'), h('button', { class: 'link small', onclick: () => setPaid(myRow, null) }, '취소'))
        : h('button', { class: 'btn primary block', onclick: () => setPaid(myRow, 'sent').then(() => toast('보냈다고 알렸어요')) }, '송금했어요')),
    // 등록자 · 관리자: 사람별 입금 확인
    canEdit &&
      confirmed.length > 0 &&
      h(
        'ul',
        { class: 'fee-list' },
        confirmed.map((a) => {
          const p = person(a.playerId);
          const self = a.playerId === s.createdBy;
          return h(
            'li',
            {},
            h('span', { class: 'grow' }, p.name, a.isGuest && h('small', { class: 'muted' }, ` 게스트 · ${person(p.invitedBy).name}`)),
            !self && a.paid && h('span', { class: 'fee-chip ' + a.paid }, PAID_LABEL[a.paid]),
            self ? h('span', { class: 'fee-chip' }, '받는 사람') : h(
              'button',
              { class: 'fee-check' + (a.paid === 'ok' ? ' on' : ''), 'aria-label': `${p.name} 입금 확인`, onclick: () => setPaid(a, a.paid === 'ok' ? null : 'ok') },
              '✓'
            )
          );
        })
      ),
    canEdit && h('p', { class: 'muted small' }, '입금을 확인하면 ✓를 눌러 주세요. 회원이 \'송금했어요\'를 누르면 표시돼요.')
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
    on: h('input', { type: 'checkbox', checked: hasFee(base || {}) }),
    total: num(f.total, '예) 40000'),
    per: num(f.per, '비우면 자동'),
    bank: h('input', { class: 'input', value: src.bank, placeholder: '예) 카카오뱅크', maxLength: 20 }),
    account: h('input', { class: 'input', value: src.account, placeholder: '예) 3333-01-1234567', inputMode: 'numeric', maxLength: 30 }),
    holder: h('input', { class: 'input', value: src.holder, placeholder: '예) 홍길동', maxLength: 20 }),
    kakao: h('input', { class: 'input', type: 'url', value: src.kakao, placeholder: 'https://qr.kakaopay.com/…' }),
  };
  const body = h(
    'div',
    { class: 'stack fee-fields' },
    h('div', { class: 'row gap' }, field('총 금액', i.total, '코트비 등'), field('1인 금액', i.per, '비우면 총액 ÷ 참가 인원')),
    h('div', { class: 'row gap' }, field('은행', i.bank), field('예금주', i.holder)),
    field('계좌번호', i.account, '참가자가 눌러서 복사할 수 있어요'),
    field('카카오페이 송금 링크 (선택)', i.kakao, '카카오페이 앱 → 송금 → 송금코드(QR) → 링크 복사')
  );
  const sync = () => (body.hidden = !i.on.checked);
  i.on.addEventListener('change', sync);
  sync();
  return {
    node: h('div', { class: 'stack' }, h('label', { class: 'check' }, i.on, h('span', {}, '💰 정산하기 (참가비 나눠 내기)')), body),
    read() {
      if (!i.on.checked) return { fee: null };
      const total = Math.max(0, Math.round(Number(i.total.value) || 0));
      const per = Math.max(0, Math.round(Number(i.per.value) || 0));
      if (!total && !per) return { error: '총 금액이나 1인 금액을 넣어 주세요' };
      const kakao = i.kakao.value.trim();
      if (kakao && !kakaoOk(kakao)) return { error: '카카오페이 송금 링크는 https://qr.kakaopay.com/ 으로 시작해야 해요' };
      if (!i.account.value.trim() && !kakao) return { error: '계좌번호나 카카오페이 링크를 넣어 주세요' };
      return { fee: { total, per, bank: i.bank.value.trim(), account: i.account.value.trim(), holder: i.holder.value.trim(), kakao } };
    },
  };
}

