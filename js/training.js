// ─────────────────────────────────────────────────────────────
// 연습 일정 훈련 커리큘럼 (v1.31.0~)
//   드릴 목록 DRILLS + 커리큘럼 만들기 buildPlan(레벨 · 집중 · 시간)
//   일정 문서에는 { level, focus, minutes, items: [{ id, min }] }만 저장 → 드릴 설명은 여기서 가져옴
//   흐름은 선수 훈련 순서를 따름: 워밍업 → 풋워크 → 스트로크 → 네트 → 서브 · 리턴 → 실전 포인트 → 정리
// ─────────────────────────────────────────────────────────────

export const LEVELS = { 1: '초급', 2: '중급', 3: '고급' };
export const LEVEL_HINT = { 1: 'NTRP 2.5 이하 · 랠리가 아직 짧음', 2: 'NTRP 3.0~3.5 · 랠리 · 서브는 되는 편', 3: 'NTRP 4.0 이상 · 방향 · 깊이 조절' };

// 집중 훈련 종류. tags = 본 훈련에 쓰는 드릴 태그
export const FOCUS = {
  mix: { label: '종합', tags: ['foot', 'fh', 'bh', 'net', 'serve', 'return', 'trans'], desc: '포 · 백 · 발리 · 서브를 골고루' },
  stroke: { label: '포 · 백', tags: ['fh', 'bh'], desc: '그라운드 스트로크 집중' },
  fh: { label: '포핸드', tags: ['fh'], desc: '포핸드만 집중' },
  bh: { label: '백핸드', tags: ['bh'], desc: '백핸드만 집중' },
  net: { label: '발리 · 스매시', tags: ['net', 'trans'], desc: '네트 플레이 집중' },
  serve: { label: '서브 · 리턴', tags: ['serve', 'return'], desc: '포인트 시작 샷 집중' },
  doubles: { label: '복식 전술', tags: ['dbl', 'net', 'return'], desc: '포치 · 포메이션 · 2대2 움직임' },
  foot: { label: '풋워크 · 체력', tags: ['foot', 'fh', 'bh'], desc: '스텝 · 복귀 · 지구력' },
};

// 단계 이름 (화면 표시 순서)
export const PHASES = { warm: '워밍업', main: '기술 훈련', live: '실전 게임', cool: '정리' };

// 드릴: lv = 할 수 있는 레벨, need = 코트 하나에 필요한 최소 인원(v1.31.4~, 피더 포함), min = 기본 시간(분), who = 인원, goal = 레벨별 목표
export const DRILLS = [
  // ── 워밍업 ──
  { id: 'w_dyn', need: 1, name: '다이내믹 워밍업', tags: ['warm'], lv: [1, 2, 3], min: 5, who: '전원',
    how: ['베이스라인 ↔ 네트 왕복: 가볍게 뛰기 → 사이드 스텝 → 카리오카(옆으로 꼬아 걷기)', '런지 걷기 · 무릎 들어 올리기 · 엉덩이 차기 각 1왕복', '팔 · 어깨 · 손목 돌리기, 상체 비틀기'],
    tip: ['정지 스트레칭보다 움직이면서 몸을 데우기', '숨이 살짝 찰 정도까지'],
    goal: { 1: '천천히 동작 익히기', 2: '왕복마다 속도 조금씩 올리기', 3: '마지막 1왕복은 스프린트' } },
  { id: 'w_mini', need: 2, name: '미니 테니스', tags: ['warm'], lv: [1, 2, 3], min: 8, who: '2명씩',
    how: ['서비스 라인 근처에서 서비스 박스 안으로만 짧게 랠리', '포핸드 · 백핸드 모두 사용, 힘보다 정확하게', '마지막 2분은 슬라이스 · 발리 섞기'],
    tip: ['무릎을 낮추고 공 뒤로 발을 먼저 옮기기', '라켓 면으로 공을 오래 미는 느낌'],
    goal: { 1: '20번 이어치기', 2: '30번 이어치기 + 탑스핀', 3: '50번 이어치기, 터치 · 각도 섞기' } },

  // ── 풋워크 ──
  { id: 'f_split', need: 1, name: '스플릿 스텝 · 사이드 스텝', tags: ['foot'], lv: [1, 2, 3], min: 10, who: '전원 (줄 서서)',
    how: ['베이스라인 가운데에서 준비 → 피더가 라켓을 드는 순간 스플릿 스텝(가볍게 두 발 착지)', '피더가 가리키는 쪽으로 사이드 스텝 3~4번 → 섀도 스윙 → 가운데로 복귀', '한 사람 6번 하고 교대'],
    tip: ['상대가 칠 때 착지하도록 타이밍 맞추기', '복귀는 크로스 스텝으로 빠르게'],
    goal: { 1: '방향 맞게 반응하기', 2: '6번 연속 리듬 끊기지 않게', 3: '앞 · 뒤 · 대각선까지 8방향' } },
  { id: 'f_recover', need: 2, name: '좌우 피드 + 가운데 복귀', tags: ['foot', 'fh', 'bh'], lv: [1, 2, 3], min: 12, who: '3~4명 (피더 1)',
    how: ['피더가 포 쪽 · 백 쪽으로 번갈아 공을 줌', '치고 나서 매번 가운데 표시(공 · 콘)까지 복귀', '6구 1세트, 3세트씩 돌아가며'],
    tip: ['치고 바로 복귀 첫 발', '먼 공은 오픈 스탠스로 버티고 치기'],
    goal: { 1: '6구 중 4구 넘기기', 2: '6구 모두 서비스 라인 뒤로', 3: '피드 간격 줄이기 + 크로스 깊게' } },
  { id: 'f_spider', need: 1, name: '스파이더 드릴', tags: ['foot'], lv: [2, 3], min: 10, who: '전원',
    how: ['베이스라인 가운데에 공 5개를 두고, 코트 다섯 곳(양쪽 구석 · 서비스 라인 양끝 · 네트 가운데)에 하나씩 갖다 놓기', '다 놓으면 다시 하나씩 가져오기', '한 명씩 시간 재기, 2~3회'],
    tip: ['방향 바꿀 때 무게중심 낮게', '공 놓을 때 무릎을 굽혀서'],
    goal: { 2: '30초 안에 끝내기', 3: '25초 안 · 기록 갱신' } },

  // ── 그라운드 스트로크 ──
  { id: 'g_feed_fh', need: 2, name: '피드 포핸드', tags: ['fh'], lv: [1, 2], min: 12, who: '3~4명 (피더 1)',
    how: ['피더가 네트 앞에서 포핸드 쪽으로 쉬운 공을 바구니로 줌', '5구 치고 다음 사람', '크로스 3구 → 다운 더 라인 2구 순서로'],
    tip: ['유닛 턴(어깨 먼저 돌리기)으로 준비', '공 앞에서 맞히고 반대쪽 어깨 위로 피니시'],
    goal: { 1: '5구 중 3구 이상 넘기기', 2: '서비스 라인 뒤로 깊게 4구' } },
  { id: 'g_feed_bh', need: 2, name: '피드 백핸드', tags: ['bh'], lv: [1, 2], min: 12, who: '3~4명 (피더 1)',
    how: ['피더가 백핸드 쪽으로 쉬운 공', '5구 치고 다음 사람', '양손은 탑스핀, 한 손은 슬라이스 섞어도 좋음'],
    tip: ['어깨가 네트를 등질 만큼 돌리기', '타점은 앞발 옆~앞'],
    goal: { 1: '5구 중 3구 이상 넘기기', 2: '크로스 깊게 4구' } },
  { id: 'g_cross_fh', need: 2, name: '포핸드 크로스 랠리', tags: ['fh'], lv: [1, 2, 3], min: 12, who: '2명씩 (반코트)',
    how: ['듀스 코트 대각선 반코트만 사용해서 포핸드 크로스로만 랠리', '실수하면 처음부터 다시 셈'],
    tip: ['네트 높이 1~1.5m 위로 넘겨 깊이 확보', '치고 나서 한 걸음 복귀'],
    goal: { 1: '10번 이어치기', 2: '서비스 라인 뒤로 20번', 3: '베이스라인 2m 안에 떨어지게 + 템포 올리기' } },
  { id: 'g_cross_bh', need: 2, name: '백핸드 크로스 랠리', tags: ['bh'], lv: [1, 2, 3], min: 12, who: '2명씩 (반코트)',
    how: ['애드 코트 대각선 반코트만 사용해서 백핸드 크로스로만 랠리', '실수하면 처음부터 다시 셈'],
    tip: ['짧은 공이 오면 앞으로 들어가 치기', '두 손이면 왼손(오른손잡이) 힘으로 밀기'],
    goal: { 1: '10번 이어치기', 2: '서비스 라인 뒤로 20번', 3: '깊이 + 슬라이스 · 탑스핀 섞기' } },
  { id: 'g_depth', need: 2, name: '깊이 게임', tags: ['fh', 'bh'], lv: [1, 2, 3], min: 12, who: '2명씩',
    how: ['서비스 라인 뒤에 떨어진 공만 점수 (짧으면 실점)', '풀코트 랠리로 11점 게임', '이긴 사람끼리 · 진 사람끼리 바꿔서 한 번 더'],
    tip: ['짧아지면 스윙을 줄이지 말고 높이를 올리기', '목표는 위닝샷이 아니라 깊이'],
    goal: { 1: '서비스 라인 뒤 = 1점', 2: '서비스 라인 뒤 = 1점, 베이스라인 1m 안 = 2점', 3: '베이스라인 1m 안만 점수' } },
  { id: 'g_fig8', need: 2, name: '8자 드릴 (크로스 vs 스트레이트)', tags: ['fh', 'bh', 'foot'], lv: [2, 3], min: 12, who: '2명씩',
    how: ['A는 크로스로만, B는 스트레이트(다운 더 라인)로만 침 → 둘 다 좌우로 계속 뜀', '3분마다 역할 바꾸기'],
    tip: ['스트레이트는 네트 낮은 가운데 위로, 크로스는 각도 있게', '스플릿 스텝을 매번'],
    goal: { 2: '8번 이어치기', 3: '15번 이어치기 + 깊이 유지' } },
  { id: 'g_dtl', need: 2, name: '크로스 3구 → 다운 더 라인 전환', tags: ['fh', 'bh'], lv: [2, 3], min: 12, who: '2명씩',
    how: ['크로스로 3번 주고받은 뒤 한 사람이 다운 더 라인으로 방향 전환', '방향 전환 뒤부터는 풀코트 포인트'],
    tip: ['방향 전환은 짧거나 편한 공일 때만', '전환 뒤 바로 반대편으로 복귀'],
    goal: { 2: '전환 샷 10개 중 6개 성공', 3: '전환 샷 10개 중 8개 + 전환 뒤 포인트 따기' } },
  { id: 'g_inside', need: 2, name: '돌아서 포핸드 (인사이드 아웃)', tags: ['fh', 'foot'], lv: [2, 3], min: 12, who: '3~4명 (피더 1)',
    how: ['피더가 백 쪽 가운데로 공을 줌 → 돌아 들어가 포핸드로 상대 백 쪽(인사이드 아웃) · 포 쪽(인사이드 인)', '4구 1세트'],
    tip: ['공보다 먼저 크게 돌아 들어가 공간 만들기', '치고 나서 빈 포 쪽으로 빠르게 복귀'],
    goal: { 2: '인사이드 아웃 크로스 깊게 3/4', 3: '인사이드 아웃 · 인사이드 인 번갈아 + 위너 존' } },
  { id: 'g_slice', need: 2, name: '백핸드 슬라이스 랠리', tags: ['bh'], lv: [2, 3], min: 10, who: '2명씩',
    how: ['백핸드 슬라이스로만 크로스 랠리', '마지막 3분은 슬라이스 ↔ 탑스핀 번갈아'],
    tip: ['라켓 면 살짝 열고 위에서 아래로 길게', '공이 낮게 깔리게 (네트 위 30~50cm)'],
    goal: { 2: '10번 이어치기', 3: '서비스 라인 뒤 낮게 15번' } },
  { id: 'g_2on1', need: 3, name: '2대1 스트로크', tags: ['fh', 'bh', 'foot'], lv: [3], min: 12, who: '3명',
    how: ['한쪽 2명(베이스라인)이 혼자인 1명을 좌우로 보냄', '혼자인 쪽은 가운데로만 깊게 돌려주기', '2분씩 돌아가며 1명 자리'],
    tip: ['짧은 스텝으로 리듬 유지', '버티는 공은 높고 깊게'],
    goal: { 3: '2분 동안 실수 3개 이하' } },

  // ── 전환 · 네트 ──
  { id: 't_approach', need: 2, name: '어프로치 → 발리 마무리', tags: ['trans', 'net'], lv: [2, 3], min: 12, who: '3~4명 (피더 1)',
    how: ['피더가 짧은 공 → 어프로치 샷(스트레이트 깊게) → 네트로 들어가며 스플릿 스텝', '이어서 첫 발리 · 두 번째 발리로 마무리', '3구 1세트'],
    tip: ['어프로치는 스트레이트로 치고 공 따라 들어가기', '서비스 라인 근처에서 꼭 스플릿 스텝'],
    goal: { 2: '3구 모두 성공 5세트', 3: '어프로치 슬라이스 · 탑스핀 섞기 + 발리 위너' } },
  { id: 'n_feed', need: 2, name: '피드 발리 (포 · 백 번갈아)', tags: ['net'], lv: [1, 2], min: 10, who: '3~4명 (피더 1)',
    how: ['네트에서 2~3m 떨어져 서고 피더가 포 · 백 번갈아 쉬운 공', '6구 치고 다음 사람'],
    tip: ['스윙하지 말고 짧게 막기 (펀치)', '라켓 헤드는 손목보다 높게, 몸 앞에서'],
    goal: { 1: '6구 중 4구 넘기기', 2: '좌우 코너로 방향 주기' } },
  { id: 'n_vs', need: 2, name: '발리 vs 스트로크', tags: ['net'], lv: [1, 2, 3], min: 12, who: '2명씩',
    how: ['한 명은 네트(발리), 한 명은 베이스라인(스트로크)', '서로 이어치기 → 3분마다 교대'],
    tip: ['발리는 상대 발 앞으로 깊게', '스트로크는 발리하는 사람 가슴 높이로'],
    goal: { 1: '10번 이어치기', 2: '20번 이어치기', 3: '스트로크가 패싱 노리기 (마지막 1분 포인트)' } },
  { id: 'n_vv', need: 2, name: '발리 대 발리', tags: ['net'], lv: [2, 3], min: 8, who: '2명씩',
    how: ['둘 다 서비스 라인과 네트 사이에서 발리만으로 주고받기', '마지막 2분은 점수 내기 (빠른 손 싸움)'],
    tip: ['라켓을 가슴 앞에 두고 준비', '백핸드 발리로 몸 쪽 공 막기'],
    goal: { 2: '20번 이어치기', 3: '30번 이어치기 + 점수 게임' } },
  { id: 'n_low', need: 2, name: '로우 발리 · 하프 발리', tags: ['net', 'trans'], lv: [3], min: 10, who: '3~4명 (피더 1)',
    how: ['서비스 라인에 서고 피더가 발 앞으로 낮은 공', '로우 발리 · 하프 발리로 깊게 넘기고 한 발 전진', '이어 하이 발리로 마무리'],
    tip: ['무릎을 낮춰 눈높이를 공에 가깝게', '라켓 면을 열어 들어 올리기'],
    goal: { 3: '깊게 4/5 + 전진 뒤 마무리' } },
  { id: 'n_smash', need: 2, name: '로브 → 스매시', tags: ['net'], lv: [1, 2, 3], min: 10, who: '3~4명 (피더 1)',
    how: ['네트에서 라켓 터치 → 피더가 로브 → 뒤로 물러나 스매시', '4구 1세트'],
    tip: ['몸을 옆으로 돌리고 크로스 스텝으로 뒤로', '왼손(오른손잡이)으로 공을 가리키기'],
    goal: { 1: '쉬운 로브를 서비스 박스 안으로 (스윙 작게)', 2: '4구 중 3구 성공', 3: '깊은 로브 + 점프 스매시, 코너로' } },
  { id: 'n_reflex', need: 3, name: '2대1 순발력 발리', tags: ['net', 'dbl'], lv: [3], min: 8, who: '3명',
    how: ['한 명이 네트, 두 명이 서비스 라인에서 빠르게 몸 쪽으로 침', '1분씩 돌아가며'],
    tip: ['라켓을 가운데 두고 작게 반응', '몸 쪽 공은 백핸드 발리로'],
    goal: { 3: '1분 동안 실수 5개 이하' } },

  // ── 서브 · 리턴 ──
  { id: 's_toss', need: 1, name: '토스 · 서브 리듬', tags: ['serve'], lv: [1], min: 10, who: '각자',
    how: ['라켓 없이 토스만 10번: 앞발 앞 · 오른쪽 위로 같은 자리에 떨어지게', '라켓 들고 트로피 자세(무릎 굽힘 · 라켓 뒤)에서 멈췄다가 서브', '듀스 · 애드 코트 각 10개'],
    tip: ['토스는 손바닥으로 밀어 올리기 (손목 X)', '위로 쳐 올린다는 느낌'],
    goal: { 1: '20개 중 12개 들어가기' } },
  { id: 's_target', need: 1, name: '타깃 서브 (와이드 · 바디 · T)', tags: ['serve'], lv: [1, 2, 3], min: 12, who: '각자 (코트 양쪽)',
    how: ['서비스 박스 와이드 · 바디 · T 자리에 공통이나 콘 놓기', '자리마다 5개씩, 듀스 · 애드 코트'],
    tip: ['같은 토스로 방향만 바꾸기 (상대가 못 읽게)', '세컨드는 스핀으로 높게 넘기기'],
    goal: { 1: '박스 안 넣기가 먼저 (10개 중 6개)', 2: '첫 서브 타깃 10개 중 3개', 3: '첫 서브 타깃 10개 중 5개 + 세컨드 깊게' } },
  { id: 's_second', need: 1, name: '세컨드 서브 연속 성공', tags: ['serve'], lv: [2, 3], min: 10, who: '각자',
    how: ['세컨드 서브(스핀)만 연속으로 넣기', '실패하면 0부터, 최고 기록 재기'],
    tip: ['공 아래에서 위 · 옆으로 문지르기 (7시 → 1시)', '세게보다 높게 · 깊게'],
    goal: { 2: '연속 5개', 3: '연속 10개 + 서비스 라인 1m 안' } },
  { id: 'r_return', need: 2, name: '리턴 연습', tags: ['return'], lv: [1, 2, 3], min: 12, who: '서버 1 · 리터너 1~2',
    how: ['서버는 서브, 리터너는 크로스로 깊게 리턴', '서브 5개마다 역할 · 코트 바꾸기'],
    tip: ['서버가 토스할 때 한 걸음 앞으로 → 스플릿 스텝', '빠른 서브는 스윙을 짧게 (블록)'],
    goal: { 1: '리턴 넘기기 10개 중 6개', 2: '크로스 깊게 10개 중 6개', 3: '세컨드 서브는 공격 리턴 (돌아서 포핸드)' } },
  { id: 'r_chip', need: 2, name: '칩 리턴 · 블록 리턴', tags: ['return', 'dbl'], lv: [2, 3], min: 10, who: '서버 1 · 리터너 1~2',
    how: ['서버는 네트로 들어오기(서브 앤 발리), 리터너는 발 앞으로 낮게 칩 리턴', '이어서 포인트 끝까지'],
    tip: ['라켓 면을 살짝 열고 짧게 밀기', '네트 들어오는 사람의 발 앞이 목표'],
    goal: { 2: '낮은 리턴 10개 중 5개', 3: '낮은 리턴 10개 중 7개 + 포인트 따기' } },
  { id: 's_plus1', need: 2, name: '서브 + 3구 공격', tags: ['serve', 'fh'], lv: [3], min: 12, who: '2명씩',
    how: ['서브 → 상대 리턴 → 세 번째 공을 포핸드로 공격', '3구까지만 하고 다시 서브', '10개씩 교대'],
    tip: ['와이드 서브 → 빈 쪽으로 3구 패턴 익히기', '서브 뒤 바로 준비 자세'],
    goal: { 3: '3구 공격 성공 10개 중 6개' } },

  // ── 복식 ──
  { id: 'd_cross', need: 4, name: '복식 크로스 반코트 랠리', tags: ['dbl', 'fh', 'bh'], lv: [1, 2, 3], min: 12, who: '4명 (코트 반씩 2명)',
    how: ['코트를 세로로 반 나눠(복식 앨리 포함) 대각선끼리 크로스 랠리', '네트 앞 두 사람은 가운데로 오는 공만 발리로 가로채기 연습'],
    tip: ['복식 리턴 · 랠리의 기본은 크로스 낮게', '네트 앞 사람은 공 따라 좌우로 움직이기'],
    goal: { 1: '10번 이어치기', 2: '크로스 낮게 15번', 3: '네트 앞 사람이 가로채면 그 팀 1점' } },
  { id: 'd_poach', need: 4, name: '포치 (가로채기)', tags: ['dbl', 'net'], lv: [2, 3], min: 12, who: '4명',
    how: ['서브 넣는 팀의 네트 앞 사람이, 리턴 순간 대각선으로 움직여 크로스 리턴을 가로챔', '가로챈 발리는 상대 두 사람 사이 · 네트 앞 사람 발 앞으로', '4포인트마다 자리 바꾸기'],
    tip: ['리턴하는 사람이 공을 맞히는 순간 출발', '네트 쪽 대각선 앞으로 (옆으로만 가지 않기)'],
    goal: { 2: '포치 10번 시도 중 5번 성공', 3: '사인으로 포치 · 페이크 정하고 실전' } },
  { id: 'd_upback', need: 4, name: '2앞 vs 2뒤', tags: ['dbl', 'net'], lv: [2, 3], min: 12, who: '4명',
    how: ['한 팀은 둘 다 네트, 한 팀은 둘 다 베이스라인', '베이스라인 팀이 피드로 시작 → 포인트', '5포인트마다 바꾸기'],
    tip: ['네트 팀: 가운데는 포핸드 쪽이 맡기', '베이스라인 팀: 로브 · 발 앞 낮은 공 섞기'],
    goal: { 2: '네트 팀이 11점 먼저', 3: '베이스라인 팀은 로브 뒤 둘 다 들어가기' } },
  { id: 'd_ifo', need: 4, name: 'I 포메이션 · 호주식', tags: ['dbl', 'serve'], lv: [3], min: 12, who: '4명',
    how: ['서버 파트너가 센터 라인 위에 낮게 앉음(I 포메이션) → 손 사인으로 갈 방향 정하기', '호주식: 서버 파트너가 서버와 같은 쪽에 서서 크로스 리턴을 막음', '서브 게임으로 실전'],
    tip: ['사인은 서버가 확인하고 서브', '서브 직후 서버도 반대쪽으로 이동'],
    goal: { 3: '두 포메이션으로 서브 게임 각 1게임' } },

  // ── 실전 게임 ──
  { id: 'l_feed', need: 2, name: '피드로 시작하는 포인트', tags: ['live'], lv: [1, 2], min: 15, who: '2~4명',
    how: ['서브 대신 한쪽이 쉬운 공을 넘겨주고 포인트 시작', '11점 게임, 상대 바꿔서 반복'],
    tip: ['연습한 샷을 실전에서 써 보기', '먼저 실수하지 않는 쪽이 이긴다'],
    goal: { 1: '랠리 3번 넘어가면 보너스 1점', 2: '연습한 기술로 딴 점수는 2점' } },
  { id: 'l_cross', need: 2, name: '크로스 반코트 포인트', tags: ['live', 'fh', 'bh'], lv: [1, 2, 3], min: 15, who: '2명씩',
    how: ['대각선 반코트만 쓰는 단식 포인트 (11점)', '듀스 코트 한 판 · 애드 코트 한 판'],
    tip: ['깊은 크로스로 버티다가 짧은 공에 공격', '복식 리턴 연습도 됨'],
    goal: { 1: '언더 서브로 시작해도 됨', 2: '서브부터 실전', 3: '짧은 공 오면 어프로치 → 네트까지' } },
  { id: 'l_king', need: 6, name: '킹 오브 더 코트', tags: ['live', 'dbl'], lv: [2, 3], min: 20, who: '6명 이상 (2팀 + 대기)',
    how: ['한쪽이 킹 코트, 도전 팀이 피드로 시작해서 1포인트', '도전 팀이 이기면 킹 코트로 이동, 지면 대기 팀과 교대', '킹 코트에서 딴 포인트만 점수'],
    tip: ['교대가 빨라 집중력 · 긴장감 훈련', '포인트 사이 쉬지 말고 바로'],
    goal: { 2: '팀마다 점수 세서 1등 팀 발표', 3: '킹 코트에서 3점 연속이면 보너스' } },
  { id: 'l_serve', need: 2, name: '서브부터 실전 게임', tags: ['live', 'serve', 'return', 'dbl'], lv: [1, 2, 3], min: 20, who: '4명 (복식) · 2명 (단식)',
    how: ['오늘 연습한 것을 쓰며 서브부터 게임', '노애드(듀스 없음)로 빠르게, 4게임마다 파트너 바꾸기'],
    tip: ['첫 서브 확률 높이기', '포인트 끝나면 짧게 한마디 피드백'],
    goal: { 1: '세컨드는 언더 서브 가능', 2: '첫 서브 확률 60% 목표', 3: '포메이션 · 포치 사인 쓰기' } },
  { id: 'l_tb', need: 2, name: '타이브레이크 연속', tags: ['live', 'serve'], lv: [2, 3], min: 15, who: '2~4명',
    how: ['7점 타이브레이크를 계속 (이기면 남고 지면 상대 바꾸기)', '2점마다 서브 교대 (첫 서브는 1점)'],
    tip: ['압박 속에서 첫 서브 넣기 연습', '실수 뒤 바로 다음 포인트 루틴'],
    goal: { 2: '3판 이상', 3: '10점 슈퍼 타이브레이크로' } },

  // ── 정리 ──
  { id: 'c_cool', need: 1, name: '정리 운동 · 스트레칭', tags: ['cool'], lv: [1, 2, 3], min: 5, who: '전원',
    how: ['가볍게 코트 한 바퀴 걷기', '종아리 · 허벅지 앞뒤 · 어깨 · 손목 각 20초 스트레칭', '오늘 잘 된 것 하나 · 다음에 할 것 하나 말하기'],
    tip: ['호흡을 천천히', '정지 스트레칭은 운동 끝에'],
    goal: { 1: '', 2: '', 3: '' } },
];

export const drillById = (id) => DRILLS.find((d) => d.id === id);
const PHASE_OF = (d) => (d.tags.includes('warm') ? 'warm' : d.tags.includes('cool') ? 'cool' : d.tags.includes('live') ? 'live' : 'main');
export const phaseOf = (id) => PHASE_OF(drillById(id) || { tags: [] });

// 본 훈련 안 순서: 풋워크 → 스트로크 → 전환 → 네트 → 복식 → 서브 · 리턴 (몸이 풀린 뒤 서브)
const ORDER = ['foot', 'fh', 'bh', 'trans', 'net', 'dbl', 'serve', 'return'];
const orderOf = (d) => Math.min(...d.tags.map((t) => (ORDER.includes(t) ? ORDER.indexOf(t) : 99)));
const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const r5 = (n) => Math.max(5, Math.round(n / 5) * 5);

/** 이 레벨 · 집중으로 본 훈련에 쓸 수 있는 드릴 */
// 코트당 인원(per)이 모자라 못 하는 드릴은 뺌 (v1.31.4~, per 없으면 인원 제한 없음)
const fits = (d, per) => !per || (d.need || 1) <= per;
export function mainCandidates(level, focus, per) {
  const tags = (FOCUS[focus] || FOCUS.mix).tags;
  const ok = DRILLS.filter((d) => PHASE_OF(d) === 'main' && d.lv.includes(level) && fits(d, per));
  const fit = ok.filter((d) => d.tags.some((t) => tags.includes(t)));
  // 인원이 적어 이 집중 드릴이 하나도 없으면 할 수 있는 드릴 아무거나
  return fit.length ? fit : ok;
}
const liveCandidates = (level, focus, per) => {
  const all = DRILLS.filter((d) => PHASE_OF(d) === 'live' && d.lv.includes(level) && fits(d, per));
  const tags = (FOCUS[focus] || FOCUS.mix).tags;
  const fit = all.filter((d) => d.tags.some((t) => tags.includes(t)));
  return fit.length ? fit : all;
};

/**
 * 커리큘럼 만들기 → [{ id, min }] (시간 합 = minutes)
 *   워밍업(5 + 미니 테니스) → 본 훈련(집중 드릴 여러 개) → 실전 게임(약 25%) → 정리 5분
 */
export function buildPlan({ level = 2, focus = 'mix', minutes = 120, per = 0 }) {
  minutes = Math.max(30, Math.min(240, r5(minutes)));
  // 혼자면 미니 테니스 없이 다이내믹 워밍업만 길게
  const items = per === 1 ? [{ id: 'w_dyn', min: minutes <= 45 ? 5 : 10 }] : [{ id: 'w_dyn', min: 5 }, { id: 'w_mini', min: minutes <= 45 ? 5 : 10 }];
  const cool = { id: 'c_cool', min: 5 };
  const live = pick(liveCandidates(level, focus, per)); // 혼자면 실전 게임 없음
  const liveMin = !live ? 0 : minutes <= 45 ? 10 : r5(Math.min(30, minutes * 0.25));
  let left = minutes - items.reduce((s, x) => s + x.min, 0) - cool.min - liveMin;

  // 본 훈련: 집중 태그를 돌아가며 하나씩 골라 고르게 섞음 (종합은 포 · 백 · 발리 · 서브가 골고루)
  const pool = shuffle(mainCandidates(level, focus, per).filter((d) => !items.some((x) => x.id === d.id)));
  // 집중 태그 중 지금 고를 수 있는 것만 돌아가며
  const tags = (FOCUS[focus] || FOCUS.mix).tags.filter((t) => pool.some((d) => d.tags.includes(t)));
  if (!tags.length) tags.push(...new Set(pool.flatMap((d) => d.tags)));
  const main = [];
  let ti = Math.floor(Math.random() * tags.length);
  let guard = 0;
  while (left >= 8 && pool.length && guard++ < 50) {
    const tag = tags[ti++ % tags.length];
    const i = pool.findIndex((d) => d.tags.includes(tag));
    if (i < 0) continue;
    const d = pool.splice(i, 1)[0];
    // 남는 시간이 애매하면(8분 미만) 이 드릴에 다 붙임
    const min = left - d.min < 8 ? left : d.min;
    main.push({ id: d.id, min });
    left -= min;
  }
  // 남은 시간은 본 훈련에 나눠 붙이고, 그래도 남으면 실전 게임에
  for (let i = 0; left >= 5 && main.length && i < main.length * 2; i++) {
    main[i % main.length].min += 5;
    left -= 5;
  }
  main.sort((a, b) => orderOf(drillById(a.id)) - orderOf(drillById(b.id)));
  if (!live) {
    if (main.length) main[main.length - 1].min += left;
    else items[items.length - 1].min += left;
    return [...items, ...main, cool];
  }
  return [...items, ...main, { id: live.id, min: liveMin + left }, cool];
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** 한 드릴만 같은 단계의 다른 드릴로 바꾸기 (이미 있는 건 빼고) */
export function swapDrill(items, index, level, focus, per) {
  const cur = items[index];
  const phase = phaseOf(cur.id);
  const used = new Set(items.map((x) => x.id));
  const pool = phase === 'live' ? liveCandidates(level, focus, per) : phase === 'main' ? mainCandidates(level, focus, per) : [];
  const opts = pool.filter((d) => !used.has(d.id));
  if (!opts.length) return null;
  const next = items.slice();
  next[index] = { id: pick(opts).id, min: cur.min };
  return next;
}

/** 인원 · 코트 수 → 쓰는 코트 수와 코트당 인원 (가장 적은 코트 기준) */
export function groupsOf(people, courts) {
  if (!people) return null;
  const used = Math.max(1, Math.min(courts || 1, Math.floor(people / 2)));
  return { people, courts: used, per: Math.floor(people / used), extra: people % used };
}

/** 참가자 평균 NTRP로 레벨 추천 */
export const levelFromNtrp = (avg) => (!avg ? 2 : avg < 3 ? 1 : avg < 4 ? 2 : 3);
