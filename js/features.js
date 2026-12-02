// ─────────────────────────────────────────────────────────────
// 기능 · 요금제 (v1.19.0~, 요금제별 v1.35.0~)
//   기능마다 필요한 요금제(FEATURE_PLAN)를 정해 두고, 클럽 요금제(clubs/{id}.plan)로 켜짐/꺼짐을 정함
//   베타 기간(BETA_ALL_FREE = true)에는 모든 클럽이 모든 기능을 씀 → 유료 전환 때 false로만 바꾸면 됨
//   클럽 관리자가 기능을 켜고 끄는 스위치는 없앰 (v1.35.0, 사용자 결정)
//   종목에 없는 기능(랠리 게임 · 영상 분석은 테니스만)은 종목 팩 extras가 켜야 씀
// ─────────────────────────────────────────────────────────────
import { isAdmin, settings } from './store.js';
import { sport } from './sport.js';
import { clubProfile } from './account.js';

// 베타: 요금제와 상관없이 모두 무료
export const BETA_ALL_FREE = true;

const RANK = { free: 0, pro: 1, plus: 1 }; // plus는 없앰 (v1.36.0) — 예전 값은 프로와 같게
// 기능 → 필요한 요금제 (여기 없는 기능은 무료)
export const FEATURE_PLAN = {
  coin: 'pro', // 코인전 · 대출
  avatar: 'pro', // 아바타 · 볼 · 미션
  hall: 'pro', // 명예의 전당
  training: 'pro', // 훈련 커리큘럼
  // 클럽 로고 · 대표색은 무료 (v1.47.0~, 사용자 결정 — 요금제 표에서도 뺌)
  rank: 'pro', // 레이팅 · 시즌 순위 (v1.47.0~ 표만 프로 — 화면 막기는 유료 전환 때 연결)
  fee: 'pro', // 일정 정산 (v1.47.0~)
  bookingAlert: 'pro', // 코트 예약 오픈 알림
  push: 'free', // 푸시 알림 (가입 · 새 일정)
};
// 요금제 안내 표 (관리자 클럽 설정 · 클럽 만들기)
export const PLAN_TABLE = [
  ['free', ['일정 · 참가 신청 · 출석', '대진 짜기 · 점수 기록', '푸시 알림 (새 일정 · 가입)', '랠리 게임', '회원 30명까지']],
  ['pro', ['회원 수 제한 없음', '레이팅 · 시즌 순위 · 단식 순위', '정산 (참가비 나눠 내기)', '코인전 · 코인 대출', '아바타 · 볼 · 주간 미션', '명예의 전당', '연습 훈련 커리큘럼', '코트 예약 오픈 알림']],
];

// 영상 분석은 없앰 (v1.37.0, 사용자 결정 — 기술 수준 부족)
const HIDDEN = { analysis: true };
// 종목 팩이 켜 줘야 쓸 수 있는 기능
const SPORT_ONLY = { rally: 1 };
const sportHas = (key) => !(key in SPORT_ONLY) || !!sport().extras?.[key];

export const clubPlan = () => (clubProfile()?.plan === 'plus' ? 'pro' : clubProfile()?.plan || 'free');
/** 이 클럽 요금제로 쓸 수 있는지 (베타 기간에는 항상) */
export const planAllows = (key) => BETA_ALL_FREE || RANK[clubPlan()] >= RANK[FEATURE_PLAN[key] || 'free'];
export const planNeeded = (key) => FEATURE_PLAN[key] || 'free';

/** 이 클럽에서 켜져 있는지 */
export const featureEnabled = (key) => {
  settings(); // 클럽 종목 팩을 맞춰 둠
  return sportHas(key) && planAllows(key) && !HIDDEN[key];
};

/** 이 사람에게 보여 줄지: 켜져 있으면 모두, 숨김 기능은 관리자만(adminToo = true일 때) */
export const featureOn = (key, adminToo = false) => featureEnabled(key) || (adminToo && isAdmin() && sportHas(key) && planAllows(key));

// 예전 이름 (배포 직후 캐시 섞임 대비)
export const FEATURES = { analysis: false, rally: true, avatar: true, hall: true, training: true };
export const FEATURE_LIST = [];
export const featureList = () => [];
