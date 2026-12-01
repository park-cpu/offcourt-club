// ─────────────────────────────────────────────────────────────
// 관리자 '클럽 설정' 위쪽: 클럽 이름 · 대표 색 · 로고 · 기능 켜기/끄기 (v1.32.0~ 여러 클럽 서비스 1단계)
//   모두 settings.main에 저장 (clubName · clubColor · clubLogo · features)
// ─────────────────────────────────────────────────────────────
import { h, toast, field } from '../ui.js';
import { settings } from '../store.js';
import { put } from '../db.js';
import { fileToImage } from '../pixelate.js';
import { BRAND_COLORS } from '../brand.js';
import { featureList, featureEnabled } from '../features.js';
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

export function clubBlock() {
  const st = settings();
  const v = { name: st.clubName || '', color: st.clubColor || '', logo: st.clubLogo || '', features: { ...(st.features || {}) } };
  const name = h('input', { class: 'input', value: v.name, maxLength: 20, placeholder: '예) Offcourt' });

  const colorBox = h('div');
  const custom = h('input', { type: 'color', class: 'color-pick', value: v.color || '#1d5294', 'aria-label': '직접 고르기', oninput: (e) => { v.color = e.target.value; drawColors(); } });
  const drawColors = () =>
    colorBox.replaceChildren(
      h(
        'div',
        { class: 'swatches' },
        BRAND_COLORS.map(([c, label]) => h('button', { type: 'button', class: 'swatch' + ((v.color || '#1d5294') === c ? ' on' : ''), style: { background: c }, 'aria-label': label, onclick: () => { v.color = c === '#1d5294' ? '' : c; drawColors(); } })),
        h('label', { class: 'swatch custom' + (v.color && !BRAND_COLORS.some(([c]) => c === v.color) ? ' on' : ''), style: { background: v.color && !BRAND_COLORS.some(([c]) => c === v.color) ? v.color : '' } }, '+', custom)
      )
    );
  drawColors();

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

  const featBox = h(
    'div',
    { class: 'stack' },
    featureList().map(([k, label, desc]) => {
      const box = h('input', { type: 'checkbox', checked: featureEnabled(k), onchange: (e) => (v.features[k] = e.target.checked) });
      return h('label', { class: 'check feat' }, box, h('span', {}, h('strong', {}, label), h('small', { class: 'muted' }, desc)));
    })
  );

  const save = async () => {
    const n = name.value.trim();
    if (!n) return toast('클럽 이름을 입력해 주세요');
    await put('settings', { ...settings(), clubName: n, clubColor: v.color, clubLogo: v.logo, features: v.features });
    toast('저장했어요');
  };

  return [
    h(
      'section',
      { class: 'block stack' },
      h('h2', {}, '클럽 정보'),
      field('클럽 이름', name, '공유 글 · 창 제목에 쓰여요'),
      field('대표 색', colorBox, '버튼 · 홈 바탕 · 강조 색이 모두 이 색으로 바뀌어요'),
      field('로고', logoBox),
      !isHomeClub && h('p', { class: 'muted small' }, `클럽 주소: ${location.origin + location.pathname}?c=${CLUB_ID}`),
      h('h2', { class: 'sub' }, '기능 켜기 · 끄기'),
      h('p', { class: 'muted small' }, '끈 기능은 회원에게 메뉴 · 화면이 숨겨져요. 기록은 지워지지 않아서 다시 켜면 그대로 보여요.'),
      featBox,
      h('button', { class: 'btn primary block', onclick: save }, '클럽 정보 저장')
    ),
    // 서비스 공개 정보 · 초대 링크 · 요금제 (v1.34.0~)
    ...publicBlock(),
  ];
}

