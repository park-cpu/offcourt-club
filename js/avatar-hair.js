// ─────────────────────────────────────────────────────────────
// 헤어스타일 (기본 템플릿 js/avatar-tpl.js 위에 덮어씀). 글자 역할은 avatar-tpl.js와 같음
//   top: 템플릿 맨 위부터 이 줄들로 바꿈 / back: 몸 뒤에 먼저 그림 (긴 머리 · 포니테일 꼬리)
// ─────────────────────────────────────────────────────────────
export const HAIR_TPL = {
  M: {
    buzz: {
      top: [
        '...............................',
        '...............................',
        '...............................',
        '.........HHHHHHHHHHHHHH........',
        '......HddhdHdHHdHHHdHHHHHH.....',
        '....HdhhdddHdHHdHHHdHHHdHHHH...',
        '...HdhdhdddHddHHdHHHdHHHdHHHH..',
        '..HddhddddHdddHHdHHHdHHHHdHHHH.',
        '..HdddddHdddHHHdHHHHdHHHHHdHHH.',
        '..HddHdHHHssssssssssssHHHdHHHH.',
        '..HdHdHHsSSSSSSSSSSSssssHHdHHH.',
        '..HdHHHsSSSSSSSSSSSSsssssHHHHH.',
        '..HdHHsSSSSSSSSSSSSSsssssHHHHH.',
        '..HHHHssddddssSSSSSddddssHHHHH.',
        '..HHHHsSSSSSSSSSSSSSsssssHHHHH.',
      ],
    },
    spiky: {
      top: [
        '.........H.....H.....H.........',
        '........HlH...HlH...HhH........',
        '....H..HllhH.HlhhH.HhhdH..H....',
        '...HlHHlhhhhHlhhhhHhhhddHHdH...',
        '..HllhhlhhhhhlhhhhhhhhhdddhdH..',
        '.HlhhhhhhhhhhhhhhhhhhhhhdddddH.',
        '.HhhhhdhhhhhdhhhhhdhhhhhdddddH.',
        '.HhhhdhhhhdhhhhhdhhhhhdhhhddddH',
        '.HdhhhhhhhhhhhhhhhhhhhhhhdddddH',
        '.HddhhhhhhhhhhhhhhhhhhhhddddddH',
        '.HdddhhhdhhhdhhhdhhhdhhhddddddH',
        '.HdddHhhHsHhHsHhHsHhHsHdHdddddH',
        '.HddddhHsSsHsSsHsSsHsssHdHHHHHH',
        '.HHHHHHsddddssSSSSSddddsHHHHHHH',
        '.HHHHHdssssssSSSSSSsssssHHHHHHH',
      ],
    },
    // 5:5 가르마 — 사용자 레퍼런스(v1.7.11)를 그대로 옮김 (32칸 폭)
    part55: {
      top: [
        '.......HHHHHHHHHHHHHHHHHH.......',
        '.....HHddddddddddddddddddH......',
        '...HHdddddddddddddddddddddHHH...',
        '..HhhddddddddddddddddddddddhhH..',
        '..HhhhdddddddddddddddddddddhhH..',
        '.HllhhhdddddddHHddddddddhhhhllH.',
        '.HllllhhHhdddHssHdddddhhhlllllH.',
        'HllllllHhhhhhHSSHhhhhhhhlllllllH',
        'HllllllHllhhhHSSHhhhlllllllllllH',
        'HhhllllHlllllHSSHlllllllHlllhhhH',
        'HhhllllHlllllHSSHlllllllHllhhhhH',
        'HhhhhhHllllllHSSHllllllhhHhhhddH',
        'HddhhhHhhhhhhHSSHhhhhhhhhHhddddH',
        'HdddddHdKKKKHSSSSHKKKKKdddHddddH',
        '.HdddHSsssssSSSSSSSsssssHdddddH.',
      ],
    },
  },
  F: {
    long: {
      top: [
        '.........HHHHHHHHHHHHH.........',
        '.......HHhhhhhhhhhhhhhHH.......',
        '.....HHhhhhhhhhhhhhhhhhdHH.....',
        '....HhhhhhhhhhhhhhhhhhhhddH....',
        '...HhhlxxllllxxllllxxllllhdH...',
        '..HhhllxlllllxllllllxllllhddH..',
        '..HhhhhhhhhhhhhhhhhhhhhhhdddH..',
        '.HhhhdhhhhhdhhhhhhdhhhhhhddddH.',
        '.HhhhdhhhhhdhhhhhhdhhhhhhhdddH.',
        'HhhhdhhhhhdhhhhhhdhhhhhhhhddddH',
        'HhlhdHhhhdhhhhdhhhhdhhhddHdhlhH',
        'HhlhdHhhhdhhhhdhhhhdhhhddHdhlhH',
        'HhlhdHhhhdhhhhdhhhhdhhhddHdhlhH',
        'HhlhdHddhdhhhhdhhhhdhhdddHdhlhH',
        'HhlhdHHHHHHHHHHHHHHHHHHHHHdhlhH',
        'HhlhddHssssSSSSSSSSSSsssHddhlhH',
        'HhlhdHsssssSSSSSSSSSSssssHdhlhH',
        'HhlhdHsssKKKSSSSSSSSKKKssHdhlhH',
        'HhlhdHsssKKKSSSSSSSSKKKssHdhlhH',
        'HhlhdLsKKWKKSSSSSSSSWKKKKLdhlhH',
        'HhlhdLssKKKKSSSssSSSKKKKsLdhlhH',
        'HhlhdLsopKKKSSSSSSSSKKKpoLdhlhH',
        'HhlhdLspWpppSSSSSSSSpWpppLdhlhH',
        'HhlhdLspppppSSSSSSSSpppppLdhlhH',
        'HhlhdHLopppoSrSSSSrSopppLHdhlhH',
        'HhlhddLsSSSSSSrrrrSSSSssLddhlhH',
        'HhlhdHdLssSSSSSSSSSSSssLdHdhlhH',
        'HhlhddddLLssSSSSSSSSsLLddddhlhH',
        'HhlhddddddLLsssssssLLddddddhlhH',
      ],
      back: [
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        'Hhlhddd.................dddhlhH',
        'Hhlhdd...................ddhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        'Hhlhd.....................dhlhH',
        '.HHHH.....................HHHH.',
      ],
    },
    wave: {
      top: [
        '........HHHHHHHHHHHHHH.........',
        '.......HhhhhhhhhhhhhhhHH.......',
        '......HhhhhhhhhhhhhhhhhhHH.....',
        '....HHhhhhhhllhhhhlhhhhhhhH....',
        '...HllllhhhhhhldhhhhhhhhlllH...',
        '..HlxxllllhhhhhhhhhhhhlllxxlH..',
        '..HlxxlHlllllhhhhhhllllxxxllH..',
        '..HhllxxHxxxllllllHlxxxxxxllH..',
        '.HhhhlllHlxxxxxxxxHxxxxHlllhhH.',
        '.HhhxHllllxxxxHxxxxHlllHllhhhH.',
        'HhhdHhhhHhllllHllllHlllhHhhhhhH',
        'HhhdHhhhHhhlhhdHhhhdHhhhdHhhhhH',
        'HhdHhhhHsHhhlhhHhhhhhhdhhhhdhhH',
        'HhhhhlHsssHhhhhhHhhhHhhlHhhlhhH',
        'HhhdhlHshhhhHHHHSHHHSHHHhhhdhhH',
        'HlhhddHssssSSSSSSSSSSsssHddhhlH',
        'HhlhdHsssssSSSSSSSSSSssssHdhlhH',
        'HhhldHsssKKKSSSSSSSSKKKssHdlhhH',
        'HhhldHsssKKKSSSSSSSSKKKssHdlhhH',
        '.HhldLsKKWKKSSSSSSSSWKKKKLdlhH.',
        '.HlhdLssKKKKSSSssSSSKKKKsLdhlH.',
        '.HlhdLsopKKKSSSSSSSSKKKpoLdhlH.',
        'HlhhdLspWpppSSSSSSSSpWpppLdhhlH',
        'HlhhdLspppppSSSSSSSSpppppLdhhlH',
        'HhlhdHLopppoSrSSSSrSopppLHdhlhH',
        'HhhlddLsSSSSSSrrrrSSSSssLddlhhH',
        'HhhldHdLssSSSSSSSSSSSssLdHdlhhH',
        '.HhlddddLLssSSSSSSSSsLLddddlhH.',
        '.HlhddddddLLsssssssLLddddddhlH.',
      ],
      back: [
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '...............................',
        '.Hlhddd.................dddhlH.',
        'Hlhhdd...................ddhhlH',
        'Hlhhd.....................dhhlH',
        'Hhlhd.....................dhlhH',
        'Hhhld.....................dlhhH',
        'Hhhld.....................dlhhH',
        '.Hhld.....................dlhH.',
        '.Hlhd.....................dhlH.',
        '.Hlhd.....................dhlH.',
        'Hlhhd.....................dhhlH',
        'Hlhhd.....................dhhlH',
        'Hhlhd.....................dhlhH',
        'Hhhld.....................dlhhH',
        'Hhhld.....................dlhhH',
        '.Hhld.....................dlhH.',
        '.Hlhd.....................dhlH.',
        'H.HH.......................HH.H',
      ],
    },
    // 포니테일 — 사용자 레퍼런스(v1.7.11): 옆으로 넘긴 앞머리 + 얇은 옆머리 + 왼쪽으로 내려오는 꼬리
    pony: {
      top: [
        '........HHHHHHHHHHHH............',
        '......HHhhhhhhhhhhhH............',
        '....HHhhhhhHHHHHHHHHHH..........',
        '...HdhhhhHHhhhhhhhhhhhHH........',
        '...HdhhhHhhhhhhhhhhhhhhhH.......',
        '...HdddHhhhhhhhhhhhhhhhhhH......',
        '...dddHlhhhhhhhhhhhhhhhhhlH.....',
        '...ddHlllllllHHHHHHHlllllllH....',
        '...ddHlllllHHssssdssHHlllllH....',
        '....HxxxxHHssssssdssssHHxxxxH...',
        '....HxxxHSSSSSSSSSHSSSSsHxxxH...',
        '....HllHSSSSSSSSSSSSSSSssHllH...',
        '....HllHSSSSSSSSSSSSSSSssHllH...',
        '....HhlHSSSSSSSSSSSSSSSssHlhH...',
        '....HhHsdddddSSSSSSSdddddsHhH...',
        '.....HhssssSSSSSSSSSSssshH.....',
        '....HhsssssSSSSSSSSSSsssshH....',
        '....HhsssKKKSSSSSSSSKKKsshH....',
        '..HhLssssKKKSSSSSSSSKKKsssLhH..',
        '.HhLSLsKKWKKSSSSSSSSWKKKKLsLhH.',
        '.HhLsLssKKKKSSSssSSSKKKKsLsLhH.',
        '..HhSLsopKKKSSSSSSSSKKKpoLshH..',
        '..HhSLspWpppSSSSSSSSpWpppLshH..',
        '..HhLLspppppSSSSSSSSpppppLLhH..',
        '....HhLopppoSrSSSSrSopppLhH....',
        '.....HLsSSSSSSrrrrSSSSssLH.....',
        '......HLssSSSSSSSSSSSssLH......',
        '........LLssSSSSSSSSsLL........',
        '..........LLsssssssLL..........',
      ],
      back: [
        '.',
        '.',
        '.',
        '.',
        '.',
        '.',
        '..H',
        '..H',
        '..H',
        '.HddH',
        '.HddH',
        '.HddH',
        '.HddH',
        '.HddH',
        '.HddH',
        '.HddH',
        '.HddH',
        '.HddH',
        '..HhH',
        '..HhH',
        '..HhH',
        '..HhH',
        '..HhH',
        '.HhhH',
        '.HhhhH',
        '.HhhhhhH',
        '.HhhhhhH',
        '..HhhhhhH',
        '..HhhhhhH',
        '...HhhhhH',
        '...HhhhhH',
        '..HhhhhH',
        '..HhHH',
        '..HhH',
        '...H',
      ],
    },
  },
};

// ─────────────────────────────────────────────────────────────
// 상점 헤어 (v1.49.0~): 모양(마스크)으로 그리고 기존 헤어와 같은 역할 글자로 명암을 넣음
//   H 테두리 · h 기본 · l 밝음(왼쪽 위) · x 반짝임 · d 그림자(오른쪽 · 아래 · 결)
//   id(키)는 한 번 정하면 바꾸지 말 것 — 아바타 문서에 hair 키로 저장됨
// ─────────────────────────────────────────────────────────────
import { TPL_M, TPL_F } from './avatar-tpl.js';

const W31 = 31;
const HAIR_CH = 'Hhdlx';
const blank = (n) => Array.from({ length: n }, () => Array(W31).fill('.'));
const toRows = (g) => g.map((r) => r.join(''));
const inE = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;

// 남: 짧은 머리(반삭) 얼굴 줄을 바탕으로 머리카락만 지운 맨머리
const BASE_M = HAIR_TPL.M.buzz.top.map((r, y) => (y >= 13 ? r : r.replace(/[Hhdlx]/g, '.')).padEnd(W31, '.').slice(0, W31).split(''));
// 여: 기본 템플릿 얼굴 줄(15~28)에서 머리카락을 지우고, 이마는 피부로 채움
function baseF(rows) {
  const g = TPL_F.slice(0, rows).map((r, y) => (y < 15 ? '.'.repeat(W31) : r.replace(/[Hhdlx]/g, '.')).split(''));
  for (let y = 9; y < 15; y++) for (let x = 0; x < W31; x++) if (inE(x, y, 15.5, 19, 10.2, 10.5)) g[y][x] = x >= 21 ? 's' : 'S';
  return g;
}

/**
 * mask(x, y) → true면 머리카락. over(x, y) → true면 피부 위에도 덮음(앞머리)
 * shadeOf(x, y, info) → 'h' | 'l' | 'd' | 'x' (안쪽 칸 명암, 테두리는 자동 H)
 */
function paintHair(base, { mask, over = () => false, shadeOf }) {
  const H = base.length;
  const g = base.map((r) => r.slice());
  const isHair = (x, y) => x >= 0 && y >= 0 && x < W31 && y < H && mask(x, y) && (base[y][x] === '.' || over(x, y));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W31; x++) {
      if (!isHair(x, y)) continue;
      const edge = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => !isHair(x + a, y + b) && !(y + b >= H));
      g[y][x] = edge ? 'H' : shadeOf(x, y);
    }
  return g;
}
// 기본 명암: 위쪽 왼편 밝게, 오른쪽 그림자, 반짝임 점
const shade0 = (top) => (x, y) => {
  const t = y - top(x);
  if (x >= 23) return t > 1 ? 'd' : 'h';
  if (t <= 2 && x <= 16) return (x + 2 * y) % 6 === 0 && t >= 1 ? 'x' : 'l';
  return 'h';
};
// 뒤쪽 머리(몸 뒤에 그림): 양옆 기둥 모양
function backRows(from, to, cols, tipRound = true) {
  const rows = [];
  for (let y = 0; y <= to; y++) {
    const r = Array(W31).fill('.');
    if (y >= from)
      for (const [a, b] of cols) {
        for (let x = a; x <= b; x++) {
          const end = y === to && tipRound && (x === a || x === b);
          if (end) continue;
          r[x] = x === a || x === b || y === to || (y === to - 1 && tipRound && (x === a + 1 || x === b - 1)) ? 'H' : x - a < (b - a) / 2 ? 'h' : 'd';
        }
      }
    rows.push(r.join(''));
  }
  return rows;
}

// ── 남자 ──
// 투블럭: 윗머리 볼륨 + 왼쪽으로 넘긴 앞머리, 옆은 짧게(어둡게)
const twoblock = paintHair(BASE_M.map((r) => r.slice()), {
  mask: (x, y) => (y <= 9 && inE(x, y, 15.5, 9.5, 14, 9.5)) || (y >= 9 && y <= 12 && x >= 3 && x <= 22 - (y - 9) * 4) || ((x <= 5 || x >= 25) && y >= 6 && inE(x, y, 15.5, 11, 15, 12)),
  over: (x, y) => y <= 12 && x <= 22 - (y - 9) * 4,
  shadeOf: (x, y) => ((x <= 5 || x >= 25) && y >= 9 ? ((x + y) % 2 ? 'd' : 'H') : y >= 8 && (x + y) % 4 === 0 ? 'd' : shade0(() => 1)(x, y)),
});
// 곱슬 펌: 동글동글한 볼륨 (가장자리 울퉁불퉁), 컬 무늬
const bumpy = (cx, cy, rx, ry, n, amp) => (x, y) => {
  const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
  const a = Math.atan2(dy, dx);
  return Math.hypot(dx, dy) <= 1 + amp * Math.cos(a * n);
};
const curlShade = (lightRows) => (x, y) => {
  const o = (y % 2) * 2;
  if (y % 2 === 1 && (x + o) % 4 === 0) return 'd';
  if (y <= lightRows && x <= 17) return (x + o) % 4 === 2 ? 'x' : 'l';
  if (x >= 23) return (x + o) % 4 === 2 ? 'h' : 'd';
  return y % 2 === 0 && (x + o) % 4 === 2 ? 'l' : 'h';
};
const curly = paintHair(BASE_M.map((r) => r.slice()), {
  mask: (x, y) => (y <= 12 && bumpy(15.5, 11, 15.3, 10.6, 9, 0.07)(x, y)) || ((x <= 5 || x >= 25) && y <= 14 && bumpy(15.5, 10.5, 15.6, 12, 9, 0.07)(x, y)),
  over: (x, y) => y <= 10 || (y <= 11 && x % 3 !== 1),
  shadeOf: curlShade(4),
});
// 덮은 머리: 앞머리가 눈썹 위까지 고르게, 버섯 모양
const bangs = paintHair(BASE_M.map((r) => r.slice()), {
  mask: (x, y) => (y <= 12 && inE(x, y, 15.5, 10, 14.8, 10) && (y <= 11 || x <= 4 || x >= 26 || x % 4 !== 2)) || ((x <= 5 || x >= 25) && y <= 14 && inE(x, y, 15.5, 10.5, 15.4, 11.5)),
  over: (x, y) => y <= 12,
  shadeOf: (x, y) => (y >= 8 && x % 3 === 0 ? 'd' : shade0(() => 1)(x, y)),
});
// 장발: 가운데 가르마, 어깨까지 (뒤쪽 머리)
const mlongTop = (x, y) => y <= 9 + Math.abs(x + 0.5 - 15.5) * 0.55;
const mlong = paintHair(BASE_M.map((r) => r.slice()), {
  mask: (x, y) => (y <= 14 && inE(x, y, 15.5, 10.5, 15.2, 10.5) && (mlongTop(x, y) || x <= 6 || x >= 24)) || ((x <= 5 || x >= 25) && y >= 6 && y <= 14),
  over: (x, y) => y <= 12 && mlongTop(x, y),
  shadeOf: (x, y) => (Math.abs(x + 0.5 - 15.5) < 1 ? 'd' : (x <= 5 || x >= 25) && y >= 9 ? (x % 2 ? 'd' : 'h') : (x <= 15 && y <= 4) ? ((x + 2 * y) % 6 === 0 ? 'x' : 'l') : x >= 20 ? 'd' : 'h'),
});

// ── 여자 (얼굴 옆까지 29줄) ──
const F_ROWS = 29;
// 단발: 턱선 일자, 앞머리 일자
const bob = paintHair(baseF(F_ROWS), {
  mask: (x, y) => (y <= 14 && inE(x, y, 15.5, 11, 14.6, 11)) || (y >= 8 && y <= 25 && (x <= 6 || x >= 24) && x >= 0 && x <= 30 && !(y >= 24 && (x === 0 || x === 30))),
  over: (x, y) => y <= 14,
  shadeOf: (x, y) => (y >= 15 && (x === 2 || x === 28) ? 'd' : y >= 10 && y <= 14 && x % 3 === 1 ? 'd' : x >= 24 && y > 3 ? 'd' : shade0(() => 1)(x, y)),
});
// 똥머리: 머리 위 동그란 번 + 넘긴 앞머리 + 얇은 옆머리
const bunTop = (x, y) => inE(x, y, 15.5, 2.2, 5, 3.2);
const bun = (() => {
  const base = baseF(F_ROWS);
  return paintHair(base, {
    mask: (x, y) => bunTop(x, y) || (y >= 4 && y <= 13 && inE(x, y, 15.5, 13, 13.2, 9.5) && (y <= 9 || x <= 8 || x >= 22 || y <= 9 + (x - 8) * 0.25)) || ((x === 4 || x === 5 || x === 25 || x === 26) && y >= 12 && y <= 21),
    over: (x, y) => y <= 11 && (y <= 9 || x <= 8 || y <= 9 + (x - 8) * 0.25),
    shadeOf: (x, y) => (bunTop(x, y) ? ((x + y) % 3 === 0 ? 'd' : y <= 1 ? 'l' : 'h') : y >= 12 ? 'd' : shade0((xx) => 4)(x, y)),
  });
})();
// 양갈래: 귀 옆에서 묶고(빨간 끈) 아래로 퍼지는 꼬리
const tie = (x, y) => (y === 17 || y === 18) && (x === 2 || x === 3 || x === 27 || x === 28);
const tail = (x, y) => y >= 19 && y <= 28 && (x <= 4 - (y >= 26 ? 1 : 0) || x >= 26 + (y >= 26 ? 1 : 0));
const twin = (() => {
  const g = paintHair(baseF(F_ROWS), {
    mask: (x, y) => (y <= 14 && inE(x, y, 15.5, 11, 14.6, 11)) || (y >= 8 && y <= 16 && (x <= 6 || x >= 24) && x >= 1 && x <= 29) || tie(x, y) || tail(x, y),
    over: (x, y) => y <= 14 || tie(x, y) || tail(x, y),
    shadeOf: (x, y) => (y >= 10 && y <= 14 && x % 4 === 1 ? 'd' : y >= 19 ? (x === 2 || x === 28 ? 'd' : 'h') : x >= 24 && y > 3 ? 'd' : shade0(() => 1)(x, y)),
  });
  for (let y = 0; y < F_ROWS; y++) for (let x = 0; x < W31; x++) if (tie(x, y)) g[y][x] = 'r';
  return g;
})();
// 뽀글 펌: 어깨 위까지 동글동글
const perm = paintHair(baseF(F_ROWS), {
  mask: (x, y) => (y <= 14 && bumpy(15.5, 12, 15.4, 12.4, 11, 0.06)(x, y)) || (y >= 12 && y <= 25 && (x <= 6 || x >= 24) && bumpy(15.5, 13, 15.6, 13, 11, 0.06)(x, y)),
  over: (x, y) => y <= 13 || (y === 14 && x % 3 !== 1),
  shadeOf: curlShade(5),
});

Object.assign(HAIR_TPL.M, {
  twoblock: { top: toRows(twoblock) },
  curly: { top: toRows(curly) },
  bangs: { top: toRows(bangs) },
  mlong: { top: toRows(mlong), back: backRows(12, 30, [[0, 5], [25, 30]]) },
});
Object.assign(HAIR_TPL.F, {
  bob: { top: toRows(bob) },
  bun: { top: toRows(bun) },
  twin: { top: toRows(twin) },
  perm: { top: toRows(perm) },
});
