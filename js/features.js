// ─────────────────────────────────────────────────────────────
// 기능 켜기 · 끄기 (v1.19.0~, 클럽별 v1.32.0~)
//   false = 회원에게 메뉴 · 버튼 · 화면을 숨김 (코드 · 저장된 데이터는 그대로)
//   클럽 관리자가 '클럽 설정'에서 바꾸면 settings.features[키]에 저장 → 없으면 아래 기본값
// ─────────────────────────────────────────────────────────────
import { isAdmin, settings } from './store.js';
import { sport } from './sport.js';

// 기본값
export const FEATURES = {
  // 영상 분석: 정확도가 아직 부족해 숨김 (2026-11-25). 관리자는 '내 정보 → 영상 분석 (숨김 중)'으로 계속 볼 수 있음
  analysis: false,
  rally: true, // 랠리 게임
  avatar: true, // 아바타 · 볼 · 상점 · 미션
  hall: true, // 홈 명예의 전당
  training: true, // 연습 일정 훈련 커리큘럼
};

// 관리자 '클럽 설정'에 보이는 목록 (순서 · 이름 · 설명)
export const FEATURE_LIST = [
  ['avatar', '아바타 · 볼', '경기 · 출석으로 볼을 모아 아바타 꾸미기, 주간 미션'],
  ['hall', '명예의 전당', '홈에 주간 · 월간 연승왕 · 다승왕 …'],
  ['training', '훈련 커리큘럼', '연습 일정에 레벨별 훈련 순서'],
  ['rally', '랠리 게임', '혼자 하는 타이밍 랠리 게임 · 클럽 랭킹'],
  ['analysis', '영상 분석 (시험 중)', '꺼져 있으면 관리자만 볼 수 있어요'],
];

// 종목 팩이 켜 줘야 쓸 수 있는 기능
const SPORT_ONLY = { rally: 1, analysis: 1 };
/** 이 종목에 있는 기능만 (관리자 '클럽 설정' 목록) */
export const featureList = () => (settings(), FEATURE_LIST.filter(([k]) => sportHas(k)));

/** 이 클럽에서 켜져 있는지 */
export const featureEnabled = (key) => {
  const v = settings().features?.[key]; // settings()가 클럽 종목 팩도 맞춰 둠
  if (!sportHas(key)) return false; // 종목에 없는 기능(랠리 게임 · 영상 분석은 테니스만)은 항상 꺼짐 (v1.33.0~)
  return typeof v === 'boolean' ? v : FEATURES[key] !== false;
};
const sportHas = (key) => !(key in SPORT_ONLY) || !!sport().extras?.[key];

/** 이 사람에게 보여 줄지: 켜져 있으면 모두, 꺼져 있으면 관리자만(adminToo = true일 때) */
export const featureOn = (key, adminToo = false) => featureEnabled(key) || (adminToo && isAdmin() && sportHas(key));
