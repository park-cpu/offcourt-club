// ─────────────────────────────────────────────────────────────
// 관리자 '클럽 설정' 위쪽: 클럽 이름 · 대표 색 · 로고 · 기능 켜기/끄기 (v1.32.0~ 여러 클럽 서비스 1단계)
//   모두 settings.main에 저장 (clubName · clubColor · clubLogo · features)
// ─────────────────────────────────────────────────────────────
import { h, toast, field } from '../ui.js';
import { settings } from '../store.js';
import { put } from '../db.js';
import { fileToImage } from '../pixelate.js';
import { BRAND_COLORS, BRAND_PALETTE, ACCENT_COLORS } from '../brand.js';
import { featureOn, PLAN_TABLE, BETA_ALL_FREE, clubPlan } from '../features.js';
import { PLANS } from '../service.js';
import { CLUB_ID, isHomeClub } from '../club.js';
import { publicBlock } from './join.js';

// 로고: 세로 120px 이하 PNG로 줄여 저장 (문서 1MB 제한 · 200KB 안쪽)
async function logoData(file) {
  const img = await fileToImage(file);
  const scale = Math.min(1, 120 / img.height, 480 / img.width);
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(img.width * scale));
  cv.height = Math.max(1, Math.round(img.height * scale));
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  const url = cv.toDataURL('image/png');
  if (url.length > 200000) throw new Error('로고 파일이 너무 커요. 더 단순한 이미지로 올려 주세요');
  return url;
}

// 색 고르기 상자: 기본 6가지 + 다른 색 24가지 + 직접 고르기. 기본색(def)을 고르면 ''로 저장(= 기본값)
function colorPicker(v, key, def, base) {
  const box = h('div');
  const cur = () => v[key] || def;
  const pick = (c) => { v[key] = c === def ? '' : c; draw(); };
  const isCustom = () => v[key] && !base.some(([c]) => c === v[key]) && !BRAND_PALETTE.includes(v[key]);
  const custom = h('input', { type: 'color', class: 'color-pick', value: cur(), 'aria-label': '직접 고르기', oninput: (e) => { v[key] = e.target.value; draw(); } });
  const draw = () =>
    box.replaceChildren(
      h(
        'div',
        { class: 'swatches' },
        base.map(([c, label]) => h('button', { type: 'button', class: 'swatch' + (cur() === c ? ' on' : ''), style: { background: c }, 'aria-label': label, onclick: () => pick(c) })),
        h('label', { class: 'swatch custom' + (isCustom() ? ' on' : ''), style: { background: isCustom() ? v[key] : '' }, 'aria-label': '직접 고르기' }, '+', custom)
      ),
      h(
        'details',
        { class: 'palette', open: !!v[key] && !base.some(([c]) => c === v[key]) },
        h('summary', {}, '다른 색 더 보기'),
        h('div', { class: 'palette-grid' }, BRAND_PALETTE.map((c) => h('button', { type: 'button', class: 'swatch sm' + (cur() === c ? ' on' : ''), style: { background: c }, 'aria-label': c, onclick: () => pick(c) }))),
        h('p', { class: 'muted small' }, '+ 를 누르면 원하는 색을 직접 고를 수 있어요')
      )
    );
  draw();
  return box;
}

export function clubBlock() {
  const st = settings();
  const v = { name: st.clubName || '', color: st.clubColor || '', accent: st.clubAccent || '', logo: st.clubLogo || '', features: { ...(st.features || {}) } };
  const name = h('input', { class: 'input', value: v.name, maxLength: 20, placeholder: '예) Offcourt' });

  // 대표색 · 강조색 (강조색 v1.45.0~) — 같은 고르기 상자
  const colorBox = colorPicker(v, 'color', '#1d5294', BRAND_COLORS);
  const accentBox = colorPicker(v, 'accent', '#e94c2b', ACCENT_COLORS);

  const logoBox = h('div');
  const drawLogo = () =>
    logoBox.replaceChildren(
      h(
        'div',
        { class: 'logo-preview', style: { background: v.color || '#1d5294' } },
        v.logo ? h('img', { src: v.logo, alt: '로고' }) : isHomeClub ? h('img', { src: 'assets/wordmark.png', alt: 'Offcourt' }) : h('span', { class: 'wordmark-text' }, name.value.trim() || '클럽 이름')
      ),
      h(
        'div',
        { class: 'row gap' },
        h('label', { class: 'btn small ghost' }, '로고 올리기', h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { v.logo = await logoData(f); drawLogo(); } catch (err) { toast(err.message); } } })),
        v.logo && h('button', { type: 'button', class: 'btn small ghost danger', onclick: () => { v.logo = ''; drawLogo(); } }, '로고 빼기')
      ),
      h('p', { class: 'muted small' }, '홈 맨 위에 보여요. 배경이 투명한 가로형 PNG가 가장 잘 어울려요. 없으면 클럽 이름 글자로 보여요.')
    );
  drawLogo();
  name.addEventListener('input', () => !v.logo && drawLogo());

  const save = async () => {
    const n = name.value.trim();
    if (!n) return toast('클럽 이름을 입력해 주세요');
    await put('settings', { ...settings(), clubName: n, clubColor: v.color, clubAccent: v.accent, clubLogo: v.logo });
    toast('저장했어요');
  };

  return [
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '클럽 정보'),
      field('클럽 이름', name, '공유 글 · 창 제목에 쓰여요'),
      // 로고 · 대표색은 프로 기능 (베타 기간엔 모두)
      featureOn('brand') ? field('대표 색', colorBox, '버튼 · 홈 바탕 · 탭 색이 이 색으로 바뀌어요') : h('p', { class: 'muted small' }, '대표색 · 로고는 프로 요금제 기능이에요'),
      featureOn('brand') && field('강조 색', accentBox, '인원 수 · 대기 번호 · 1등 · 게스트 표시처럼 눈에 띄어야 하는 곳에 쓰여요'),
      featureOn('brand') && field('로고', logoBox),
      !isHomeClub && h('p', { class: 'muted small' }, `클럽 주소: ${location.origin + location.pathname}?c=${CLUB_ID}`),
      h('button', { class: 'btn primary block', onclick: save }, '클럽 정보 저장')
    ),
    // 서비스 공개 정보 · 초대 링크 · 요금제 (v1.34.0~)
    ...publicBlock(),
    planBlock(),
  ];
}


// 요금제별 기능 안내 (v1.35.0~)
export function planBlock() {
  const cur = clubPlan();
  return h(
    'section',
    { class: 'block stack' },
    h('h2', {}, '요금제와 기능'),
    h('p', { class: 'muted small' }, BETA_ALL_FREE ? `지금은 베타 기간이라 모든 기능을 무료로 써요. 지금 요금제: ${PLANS[cur].label}` : `지금 요금제: ${PLANS[cur].label}`),
    h(
      'div',
      { class: 'plan-grid' },
      PLAN_TABLE.map(([k, items]) =>
        h('div', { class: 'plan-col' + (k === cur ? ' on' : '') }, h('strong', {}, PLANS[k].label), h('span', { class: 'plan-price' }, PLANS[k].price ? `월 ${PLANS[k].price.toLocaleString()}원` : '0원'), h('ul', {}, items.map((x) => h('li', {}, x))))
      )
    ),
    h('p', { class: 'muted small' }, '금액은 베타 뒤 확정돼요.')
  );
}
