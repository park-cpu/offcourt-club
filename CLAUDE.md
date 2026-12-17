# Offcourt Club — 프로젝트 메모

테니스클럽 Offcourt 운영 웹앱. 빌드 도구 없는 순수 HTML/CSS/JS(ES modules).
- 사이트: https://park-cpu.github.io/offcourt-club/ (GitHub Pages, `main` 브랜치 root)
- 저장소: github.com/park-cpu/offcourt-club
- DB: Firebase Firestore 프로젝트 `offcourt-club` (서울), 경로 `clubs/offcourt/{collection}/{id}`
- 사용자는 비개발자. 설명은 한국어로, 쉬운 말로, 단계별로.

## 업데이트 절차
1. 코드 수정 → `js/version.js`의 `APP_VERSION` 올리기 → `CHANGELOG.md`에 한 줄 기록
2. 커밋까지 Claude가 함 (git user.name이 없으므로 `-c user.name="Offcourt" -c user.email="noreply@anthropic.com"`)
3. 푸시 · 규칙 게시 · 서버 배포는 **허락만 받고 Claude가 직접**(2026-12-11 사용자 지정): `git push`(키체인 자격 증명), `npx firebase-tools deploy --only firestore:rules`, `npx firebase-tools deploy --only functions --non-interactive` (이 Mac의 firebase-tools 로그인됨). 안 되면 예전처럼 사용자가 GitHub Desktop Push origin · 콘솔 게시
4. 실제 Firestore에는 테스트 데이터를 쓰지 말 것 (운영 데이터). 기능 테스트는 `js/config.js`를 임시로 `FIREBASE_CONFIG = null && {`(체험 모드)로 바꿔 로컬에서 하고, 커밋 전에 되돌린 뒤 `git show HEAD:js/config.js`로 확인할 것.
5. 로컬 테스트 서버: `python3 -m http.server 8766 --directory "<이 폴더>"` (사용자 허락 받고 실행) → 브라우저 창에서 http://localhost:8766 → 첫 화면 "데모 데이터로 체험하기". (미리보기 도구가 예전 폴더를 띄우는 문제가 있었음). 브라우저가 예전 JS를 캐시하면 `fetch(url,{cache:'reload'})`로 갱신 후 새로고침.
6. 빌드 도구가 없어 JS 파일에 버전 쿼리가 안 붙음 → 업데이트 직후(GitHub Pages 캐시 10분) 휴대폰에 예전/새 파일이 섞일 수 있음. index.html의 8초 안전장치가 새로고침 버튼을 띄움. 새 export를 추가할 때 이 점 유의.

## 확정된 규칙 (사용자와 합의됨)
- 레이팅: NTRP 시작값(3.0=1000, 0.5당 100) + Elo, 복식은 팀 평균, 점수차 배수(6:0 ×1.5 … 7:6 ×1.0), 처음 8경기(`RULES.provisionalGames`, v1.13.1~ 예전 10) K=40(v1.11.1~, 예전 32) 이후 20
- 시즌 순위는 공식전·코인전 따로 (v1.6.0~). 공식전 포인트 = 공식전 레이팅 변동 합 + 경기당 1점. 코인전 포인트 = 코인전 레이팅 변동 합 + 경기당 1점 + 코인전 순수익 × 10 (`RULES.coinPoint`, 출석·지급·대출 코인 제외). 시즌 포인트의 레이팅 변동은 고정 K=20(`RULES.kSeason`, v1.6.2~)으로 따로 계산해 신입 부풀림 방지. 각각 그 유형 최소 5경기부터 순위. 적응 기간(v1.11.0~): 회원마다 처음 8경기(`RULES.provisionalGames`, 레이팅 반영 경기 기준, v1.13.1~ 예전 10)는 시즌 포인트·경기 수에서 제외 (`spDeltas` 값 null → `computeStats`가 range 있을 때 `adapt`로 셈). 관리자 홈 'NTRP 확인 필요'(`ntrpChecks`)는 v1.47.14에 화면에서 뺌. **화면엔 NTRP 대신 레이팅(v1.50.0~, 사용자 지정 — 레이팅에서 바꾼 NTRP가 외부 NTRP 기준보다 너무 쉽게 올라 어색함)**: 회원 표시 = `Math.round(ratingOf(id))`(store.js). NTRP는 '시작 NTRP' 입력 · 표시와 게스트 입력값에만. `levelOf`는 커리큘럼 레벨 계산(안에서만)에 남김. 예전(v1.47.14~1.49.x)엔 화면의 NTRP = `levelOf(id)`(회원 = ratingToNtrp(레이팅)). players.ntrp는 '시작 NTRP'(레이팅 시작점, 관리자만 수정, 회원 폼 칸 이름도 '시작 NTRP') — 자동으로 고쳐 쓰지 않음(쓰면 지난 경기까지 재계산되어 돌고 돎). 레이팅은 두 유형 합산. 시즌은 상·하반기 고정(v1.27.8~ `seasonList` in store.js가 첫 경기 · 일정 반기부터 자동 생성, 예전 `settings.seasons`와 기간이 같으면 그 id · 이름 사용, 관리자는 이름만 바꿈). 홈 Top 3·순위는 공식전 기준(v1.40.0~ 공식전 복식 — 순위 탭 공식전 · 코인전 안에 복식/단식, `computeStats` type 'official:d|s' · 'coin:d|s', 화면 주소 #/rank/official[-s] · coin[-s], 예전 #/rank/singles는 공식전 단식으로). 반올림한 점수가 같으면 같은 등수(`withPlaces` in rank.js, `r.place`, v1.11.2~). 레이팅 탭 등수는 8경기 이상 + 최근 30일(`RULES.ratingActiveDays`, v1.11.4~ 30) 안에 경기한 회원만, 나머지는 '적응 중' · '쉬는 중' (v1.11.3~). 단식 순위(v1.10.0~, `computeStats` type `'singles'`) = 1:1 공식전·코인전 합산, 포인트 = 레이팅 변동 + 경기당 1점
- 경기 유형: 코인전(승패·레이팅·코인) / 공식전(승패·레이팅) / 친선전(출석만)
- 코인: 가입 3, 도착 체크 시 +1, 코인전 승 +1/패 −1, 베이글 ±2. 마이너스 허용. 1개 미만이면 코인전 → 공식전 자동 전환
- 대출: 잔액 ≤0 + 남은 대출 없음 → 3코인(설정 가능). 상환 전 출석 코인은 상환에 사용, 보유 코인 상환, 관리자 탕감. 실제 돈 연동 없음
- 게스트: 대진 참여 가능, 게스트 낀 경기는 코인전 불가. 공식전은 승패·레이팅·순위에 반영(v1.30.0~, 예전엔 제외) — 게스트는 입력한 NTRP 레이팅으로 고정(`computeRatings`가 게스트는 안 바꿈), 같이 뛴 회원만 변동. `isRated`에서 게스트 조건 뺌. 게스트가 나중에 회원이 되면 관리자 회원 관리의 '게스트 기록 → 회원'(`guestMoveBlock` in admin.js, v1.27.7~)으로 경기 teamA·teamB의 게스트 id → 회원 id, 출석 문서 재생성, 게스트 문서 삭제
- 노쇼 벌칙 없음
- 회원 등록은 관리자만 (자가 가입 없음). 회원 삭제(v1.27.8~, `deletePlayer` in admin.js): 경기 기록 없으면 관련 문서까지 완전 삭제, 있으면 `deleted:true, active:false`로 숨김 (문서를 지우면 상대 경기가 게스트 경기가 되어 레이팅이 바뀌므로). 관리자 1명, 로그인은 이름 + PIN 4자리
- 권한: 회원은 일정 등록·참가·출석·자기 경기 점수 입력·수정 — 단 일정 종료 후 30분(`RULES.recordGraceMin`)까지만 (`canRecord`/`recordOpen`, v1.13.0~), 관리자는 전부. 일정 종료 시간이 지나면(`scheduleEnded`) 회원은 새 대진·대진 취소 불가, 경기 화면은 결과 탭부터. 끝난 일정은 홈 카드 · 일정 상세에서 '결과 보기', 경기 탭 목록에서는 '지난 일정 결과'로 (v1.13.3~, 최근 7일만 v1.13.4~). 시작 NTRP 수정은 관리자만 (바꾸면 지난 경기까지 레이팅 재계산, 보이는 NTRP는 자동)
- 성별(M/F) 있음. 대진 성별 규칙(v1.28.0~, 사용자 지정): 복식 = 남 2:2 · 여 2:2(안 섞음), 혼복 = 남3·여1(남남 vs 남녀) / 남2·여2(남녀 vs 남녀) / 남1·여3(남녀 vs 여여) — `groupOk · splitsOf · capacity` in matchmaker.js, 직접 대진 검사도 같음. 성별 미입력은 자동 대진 제외. 복식에서 도착한 사람 중 한 성별이 1명뿐이면(남 3명 이상 + 여 1명 등) 그 사람은 다른 성별로 보고 섞어서 대진(v1.48.0~, 사용자 지정, play.js `loneOf · genderMap(here, format)`, 직접 대진 검사도 같음). 자동 대진은 최선과 `NEAR_BEST`(30) 안의 조합 중 무작위(다시 돌리면 바뀜), 공평(경기 수)이 실력 균형보다 먼저(`LOAD_WEIGHT`)
- 코인·레이팅·순위는 저장하지 않고 경기 기록에서 매번 재계산 (`js/rules.js`)

## 아바타 · 볼 (v1.7.0~)
- 볼 = 꾸미기 전용 화폐 (코인전 코인과 별개). 모든 회원 기본 300개(`RULES.balls.start`), 관리자 지급 · 회수는 `ballLogs` 컬렉션(v1.8.0~). `RULES.balls` + `computeBalls` (rules.js): 도착·경기·승리·주간 미션 적립 − purchases. 저장하지 않고 재계산. 볼·미션 규칙은 관리자가 `#/admin/balls`에서 변경 → `settings.ballRules` 버전 목록(from 날짜). 날짜별 적립은 `ballRulesAt(date)`, 주간 미션은 그 주 일요일 기준 `weekRules(월요일)` → 바꾼 주부터 적용, 지난 기록은 그대로
- 그림: `js/pixel.js` (v1.7.3~ 배경 80×80, 아바타 34×66). 몸은 사용자가 준 레퍼런스(남·녀 캐릭터, 약 31×63칸)를 원본 해상도 그대로 옮긴 역할 문자 템플릿 `js/avatar-tpl.js` → 역할별로 피부·머리·옷 색을 칠함. 상의·하의·신발 아이템 = 색(color)만, 모자·얼굴·손 = paint(g, ANCHOR[성별]). 스타일 기준은 이 레퍼런스 (검은 테두리 대신 같은 색의 진한 톤, 작은 눈·볼터치). 기본 아이템은 `js/avatar-items.js`(id `b_…`, 바꾸지 말 것). 테니스 의류(v1.7.7~)는 `js/avatar-tennis.js` (id `b_t_…`): 역할 격자에 무늬(pattern)를 칠하고 강조색은 `acc`(상의 a·b, 하의 v, 신발 w·밑창 e, 양말 y·Y·z 고정). 상의·하의·신발 순서로 pattern 적용, 반바지·스커트·민소매는 맨살 역할(S·s·L)로 바꿈. 예전 단색 옷·모자는 `active:false`. 신발은 `SHOE_SHAPES`(모양 5가지, 왼발 16칸 글자 → 오른발 뒤집기, v1.7.8~). 라켓(v1.7.9~)은 `racket` 칸, `js/avatar-rackets.js`의 `racketPaint` (45도, s·t 회전 좌표로 그림, 줄 사이 '#rrggbbaa' 반투명 → `Grid.toCanvas`가 알파 지원). 아바타 폭 `AVATAR_W` 50. 테니스 모자는 `js/avatar-tennis.js`의 `capT·visorT·bandT·bucketT`(실제 색으로 그림). 기본 옷(아무것도 안 입었을 때)은 숨은 아이템 `b_d_tee · b_d_shorts · b_d_shoes` (`pixel.js`의 `BASE_WEAR`, `hidden:true`). 헤어스타일은 `js/avatar-hair.js`(top = 템플릿 위쪽 줄 교체, back = 몸 뒤에 먼저 그림), 목록은 `HAIRS_BY_SEX`. 상점 헤어(v1.49.0~): `avatar-hair.js` 아래쪽 절차 생성(`paintHair` · `bumpy` 등)으로 새 스타일, 판매 아이템은 `cat:'look'`(`slot` 'hair' + `hair` 키 + `sex` / 'hairColor' + 번호 6~11 = `HAIR_COLORS` 뒤쪽) — 옷장은 이 아이템이 있는 키 · 색이면 산 것만 보여 줌(avatar.js `hairOk · colorOk`), 상점 '헤어' 탭은 내 성별만. v1.49.0 새 옷은 id `b_t2_…`, 한정 아이템은 `limited:true` + 이름 앞 ★. **상점 아이템은 실제 판매 제품 이름 · 색으로**(v1.49.1~, 사용자 지정 — 지어낸 상품은 안 됨, 바꿀 땐 id 그대로 두고 이름 · 그림만, 실제 제품이 아니면 `active:false`)
- 선수 스킨(v1.26.0~, 칸 이름 '선수 스킨'): `js/avatar-pros.js`의 `PROS` (id `b_pro_…`, slot `partner`). v1.26.1~ 선수마다 새로 그린 글자 격자 `partner: {rows(35칸 = 몸 31 + 양옆 머리 2), pal, ox:2, dy:1, racket, lefty}` — 사용자는 조합이 아니라 실제 선수 얼굴 · 스타일을 따라 새로 그리길 원함. 손 · 발 자리는 회원 템플릿과 같게(라켓 손 위치 맞음). (예전 `look` 방식도 pixel.js에 남아 있음). v1.27.1~ 나달은 사용자가 AI로 만들어 준 도트 그림을 옮긴 것(`NADAL_ROWS` 40×63, v1.27.2~ 회원 비율에 맞춰 머리 1.3배 · 몸 세로 0.9배 — 선수는 회원 아바타처럼 머리 27줄 + 몸 36줄로 맞출 것, 라켓 포함, 오른쪽을 봄): 그림의 도트 격자(피치) 찾기 → 칸 가운데 색 → 흰 배경 flood-fill 제거 → k-means 20색 → 로고 지움 (analyzer/.venv의 cv2로 처리). 손으로 찍은 도트는 사용자가 별로라 함, 사진 그대로 픽셀화는 '모자이크'라 싫어함 → 새 선수도 사용자가 도트 그림을 주면 같은 방식으로. v1.27.6~ 야닉 시너(`SINNER_ROWS` 40×63)는 나달 그림체 — 사용자가 '나달 그림과 같은 스타일로' 원함: 나달 격자를 틀로 다시 칠함(헤어밴드 → 흰 캡 돔 + 챙, 머리 구릿빛, 옷 · 신발 빨강). 새 선수도 사용자가 다른 그림체를 주지 않으면 이 그림체(나달 틀)로. 필드 `w/body/dy` (racket 없으면 라켓 안 얹음). 미간 넓고 넙대대하면 안 닮음 `pixel.js` `partnerCanvas`(왼손잡이 좌우 반전) · `drawStage`: v1.27.3~ **스킨** — 선수를 착용하면 내 아바타 대신 선수만 같은 자리(사람 부분 `person` 가운데를 x 40에)에 그림. 예전 두 명 · 2배 무대(v1.26.0~1.27.2)는 사용자가 바꿈. 관리자 이미지 아이템 종류에서는 '선수' 뺌
- 관리자 아이템 = `items` 문서에 작은 PNG data URL(`img`, 200KB 제한). 변환은 `js/pixelate.js` (기기 안에서 처리). 기본 아이템 수정(v1.7.4~) = 같은 id(`b_…`)의 `items` 문서에 name·price·active만 저장 → `itemsMap`이 덮어씀, 관리자 목록은 `customItems()`
- 컬렉션: `items`, `purchases`(id `회원_아이템`), `avatars`(id = 회원 id), `ballLogs`. firestore.rules에 추가됨 → Firebase 콘솔 규칙도 같이 바꿔야 저장됨
- 화면: `#/avatar[/closet|shop|missions]`, `#/avatars`(구경), `#/hub/ops/items`(v1.40.0~ 서비스 운영자 — 예전 `#/admin/items`는 그쪽으로 보냄)
- 서비스 전체 아이템(v1.40.0~): `js/catalog.js` → 최상위 `catalog/{id}`(규칙: 읽기 누구나, 쓰기 운영자). `itemsMap`은 기본 + catalog + 예전 클럽 items(같은 id면 catalog가 이김). 구매(purchases) · 착용(avatars) · 볼은 그대로 클럽마다

## 날씨
- `js/weather.js`: Open-Meteo(무료·키 없음). 경기장별 위치(v1.14.0~): `settings.venues[].lat/lon/wxPlace`, 일정의 venue 이름으로 찾음(`placeOf`), 없으면 기본 `WEATHER_PLACE` 고양시 일산(37.66, 126.77). 위치는 `admin-venues.js`의 `findPlace`가 Nominatim(OpenStreetMap, 1초 1회)으로 주소 → 이름 순서로 검색. 일정 시간대 기온 범위 + 최대 강수확률 + 최대 풍속(v1.18.0~, m/s, 5 이상 `WINDY` 강조). 표시 모양은 모든 화면 '8~11℃ | 9% | 5m/s'(v1.22.0~, 사용자 지정). 홈 카드는 `weatherChip(s, 'compact next-wx')`로 카드 그리드 2·3칸을 같이 써서 한 줄. 일정 상세엔 지역 이름 안 붙임(v1.20.1~), 카드 그리드 2·3칸을 같이 씀. 위치별 1시간 캐시(localStorage `offcourt-weather-v3`). 실패해도 앱은 정상 동작.

## 앱 설치 · 서비스 워커 (v1.5.0~)
- `sw.js`는 `js/install.js`가 `sw.js?v=APP_VERSION`으로 등록 → 버전을 올리면 새 서비스 워커·캐시로 교체됨. 같은 사이트 파일은 항상 서버 먼저(no-cache), 오프라인일 때만 캐시. Firebase·날씨 등 외부 요청은 건드리지 않음
- 아이콘: `assets/icon-192/512/180.png`, `icon-maskable-512.png` (badge.png + 크림 배경)
- 새 버전 적용(v1.13.5~): `controllerchange` 때 컨트롤러 sw의 v가 `APP_VERSION`과 같으면 무시, 다르면 자동 `hardReload`(입력 창 · 랠리 중이면 update-bar 버튼). 당겨서 새로고침도 같은 hardReload(app.js에 복사본 — 파일 섞임 대비로 export 안 함)
- 기기 저장소 멈춤 대비(v1.48.0~): Firestore persistentMultipleTabManager(IndexedDB)가 아이폰에서 멈추면 첫 데이터가 안 와 로딩에서 멈춤 → app.js boot가 7초 안에 startStore가 안 끝나면 localStorage `oc-fs-mem`(시각)을 적고 다시 불러옴 → db.js `memMode()`가 3일 동안 메모리 캐시(getFirestore). index.html 8초 안전장치 버튼도 같은 키를 적음. 키는 app.js · db.js에 따로(새 export 없이 — 파일 섞임 대비)
- 첫 화면 빠르게(v1.49.3~): index.html `<style>`에 흰 바탕 · `.boot` 모양을 직접 넣고, 글꼴 CSS(Newsreader · Pretendard)는 `media="print" onload` 로 화면 그리기를 안 막음 — 예전엔 글꼴 CSS를 받을 때까지 검은 화면. manifest background_color 흰색
- 미리보기 브라우저 창은 서비스 워커를 막아 로컬 테스트 불가 → 배포 후 실제 사이트에서 확인

## 공개 범위 · 일정 (v1.8.0~)
- 로그인 안 한 방문자는 홈 · 주간 일정 · 일정 상세만 (`app.js`의 PUBLIC, 나머지는 `membersOnly`). 일정 수정 · 삭제는 등록자 + 관리자 (`canEditSchedule`)
- 경기장 목록 `settings.venues` = [{id, name, address, mapUrl}] (v1.8.1~, `venueList()` in schedule.js — 비어 있으면 지난 일정 경기장명으로 임시 목록). 관리자 `#/admin/venues`, 일정 등록 때 '새 경기장 직접 입력' → 목록 저장 선택. 일정 문서에 venue · address · mapUrl 복사 저장
- 지도 = `mapUrl`(선택) → 없으면 `https://map.naver.com/p/search/주소(없으면 경기장명)`

## 일정 종류 (v1.29.0~)
- 일정 `kind`: 'match'(매치) | 'practice'(연습), 없으면 매치 (`kindOf` · `SESSION_KINDS` in store.js, 표시 `kindBadge` in schedule.js). 새 일정 기본값 = 마지막 등록 일정의 종류. 연습 일정의 경기 화면(v1.31.2~)은 탭이 커리큘럼(`plan`, 기본) · 출석뿐 — 대진 없음, 경기 기록 없음(예전 기록이 있으면 결과 탭만). 출석은 참여 횟수 · 코인 · 볼 때문에 남김
- 훈련 커리큘럼(v1.31.0~): 연습 일정 상세의 `trainingBlock`(js/views/training.js). 드릴 목록 · `buildPlan`은 `js/training.js` (`DRILLS` id는 바꾸지 말 것 — 일정 문서 `training {level 1~3, focus, minutes, items:[{id,min}], by, at}`에 id만 저장). 만들기 · 다시 짜기 · 드릴 바꾸기(↻) · 지우기는 일정 등록자 + 관리자(`canEditSchedule`). 레벨 기본값 = 참가자 평균 NTRP. 인원(v1.31.4~): 드릴 `need`(코트당 최소 인원, 피더 포함) ≤ 코트당 인원(`groupsOf(참가 확정 인원, 코트 수)` — 코트당 2명 이상 되게 코트 수를 줄임)만 고름, `training.per`에 기준 저장. 다시 짜기 · 드릴 바꾸기는 지금 인원 기준. 드릴 도식(v1.31.3~) `js/drill-anim.js`의 `ANIM[드릴 id]` = {p 선수 [x, y, 역할], s 단계 [치는 사람, 받는 사람, x, y, opts], z 목표 구역} (코트 m 좌표, 가까운 쪽 y+ · 화면 왼쪽) → `drillAnim`이 SVG로 반복 재생, details를 펼칠 때만 넣고 접으면 뺌. 새 드릴을 넣으면 ANIM도 같이
- 일정 등록 폼(v1.31.1~): 날짜는 `datePicker`(schedule.js, 앱 달력 — 누르면 바로 선택 · 닫힘, `type=date` 안 씀), 시작 시간을 바꾸면 종료 = 시작 + 2시간(`autoEnd`)
- 참여 횟수 = 도착 체크(arrived)한 일정 수, 게스트 제외 (`sessionCounts(range)`). 회원 페이지 `activityBlock`, 순위 '참여' 탭 `#/rank/activity[/시즌 id]` (`activityView` in rank.js)

## 일정 채팅 · 늦참 (v1.51.0~)
- `js/views/chat.js`: 채팅 = `clubs/{c}/chat/{id}` {scheduleId, date, playerId, text(300자), kind 'text'|'late', at}. COLLECTIONS에 없음(앱 시작 때 안 받음) → 일정 화면에서 `db.watch(col, field, value, cb)`(db.js, v1.51.0~)로 그 일정 것만, 다른 화면 가면 그만 봄. 화면이 다시 그려져도 입력 글 · 포커스가 안 날아가게 일정마다 같은 요소(`boxes`) 재사용. 회원(로그인)만 보임. 지우기 = 본인 · 관리자
- 늦참 = 출석 문서 `late`(분) · `lateAt`, `lateButton · lateText` — 일정 상세 버튼 · 참가 명단 · 경기 출석 탭. 늦어요 · 취소하면 채팅에 kind 'late' 한 줄
- 알림: functions `onChatMsg` → 그 일정 참가자(게스트 빼고) + 등록자, 보낸 사람 빼고, prefs.chat(없으면 켜짐), tag `chat-일정`. firestore.rules 클럽 데이터 목록에 'chat'

## 월 대회 (v1.52.0~, 사용자 결정)
- 일정 kind 'cup'(SESSION_KINDS 대회, `kindOf`가 'cup'도 돌려줌 — 참여 횟수는 매치로 셈). 경기 화면 탭 = 대회(`cupTab` in js/views/cup.js) · 출석 · 결과 (대진 탭 없음)
- 계산 `js/cup.js`: 레이팅 자동 짝(강+약 `autoPairs`), 조 = 3~4팀 뱀 배치(`makeGroups`, 5팀 이하 1조), 리그 순서 `roundRobin`, 조 순위 = 승수 → 게임 득실 → (두 팀만) 승자승 → 레이팅, 본선 크기 = 4팀 이하 결승 · 8팀 이하 4강 · 그 위 8강(`bracketSize`), 시드 자리 `seedOrder`(1·2번 결승), 부전승
- 일정 문서 `cup` {format 'group'|'ko', unit 'd'|'s', pairing, target(선취 게임), start(시작 점수, 1 = 1:1), third, prize{win, second}(볼, 선수마다), teams[{id, p}], status setup|group|ko|done, groups, seeds, result{champion, runnerUp, third[]}}. 준비 중 설정은 기기에만(`drafts`), 시작하면 저장
- 경기 = matches(type 'official' → 레이팅 · 시즌 순위 반영), id 고정(`cupMatchId` m_일정_g조_n · k라운드_자리 · k3) → 여러 기기가 만들어도 하나. 'queued' + seq로 만들어 기존 `startNext`가 빈 코트에 넣음. 본선 다음 라운드 · 3·4위전은 대회 탭을 볼 때 `advance`가 자동으로. 점수 시트는 m.cup이면 대회 시작 점수 · 선취 게임 · 공식전 고정
- 마치기 = result 저장 + 볼 상금 ballLogs(id `bl_cup_일정_회원`, 게스트 제외). 회원 페이지 `trophyRow`, 명예의 전당 `champLine`(최근 대회 우승)

## 기본 출석 · 예상 대진 (v1.53.0~, 사용자 지정)
- 기본 출석: 일정 날짜 ≥ `AUTO_ATTEND_FROM`('2026-12-12', store.js)이면 `normalizeAtt`가 state.attendance의 arrived = !absent && 정원 안(auto: true)으로 다시 계산. 원본은 `rawAtt`. 출석 탭은 '빠짐' 표시(setArrived가 absent도 씀). 코인 · 볼 · 참여 횟수 · 출석왕은 `rewardAtt`(auto면 날짜 ≤ 오늘만). 예전 일정은 도착 체크 그대로
- 예상 대진: 시작 전(`isEarly`)이면 대진 탭 제목 '예상 대진', autoDraw가 모두 queued로(바로 시작 안 함), 경기 수 = 코트 수 × (시간 ÷ 30분) 기본 · 조절(`planCount`). 일정 상세 미래 매치에 '예상 대진 ›'. 시작 뒤엔 다음 경기 목록 위 '빈 코트 N곳에 다음 경기 시작'(startNext). 예상 대진에만 있으면 참가 취소 가능
- 대진 방식 '자동'(prefs 기본, `fmtFor`): 여자 짝수 → matchmaker `balanced`(MMMM · FFFF · MF vs MF), 홀수 → 모두 같은 성별로 보고 doubles. 저장 format은 `matchFormat`(섞이면 mixed). PARTNER_PENALTY 300 · OPPONENT_PENALTY 40

## 업데이트 공지 (v1.54.0~, 사용자 지정)
- `js/views/notice.js` `NOTICES`(새것이 맨 앞, {id, date, title, items:[[아이콘, 제목, 설명]]}) → app.js render가 `maybeNotice(key)`: 로그인 회원 + 안 본 공지 있으면 시트로 한 번(localStorage `oc-notice-seen`, 열면 모든 id를 본 것으로). 첫 화면 · 랠리에선 안 띄움
- **기능 업데이트 때마다 NOTICES 맨 앞에 짧게 추가할 것. 디자인 · 글자만 바뀐 건 넣지 않음** (id는 그 버전 번호)

## 티어 · 대회 부상 · 응원 베팅 (v1.55.0~, 사용자 지정)
- 티어 `js/tier.js` `TIERS`(점수 고정: 아이언 ~849 · 브론즈 850 · 실버 950 · 골드 1050 · 플래티넘 1150 · 다이아 1250 · 마스터 1350), 레이팅 반영 경기 < provisionalGames면 '배치 중', 게스트 없음. `tierBadge(id, {big, short})` — 순위 · 레이팅 줄, 회원 페이지 `hero-tier`(+ `tierNext`), 내 정보 '티어' 칸, 참가 명단(아이콘만), 아바타 구경
- 대회 부상 `js/honors.js` `honorOf(id)` = {best 1~3, count} (cupHonors) → `stageCanvas(look, items, cls, honors)` · `drawStage(..., {honors})`가 `drawHonors`로 발 옆 트로피(TROPHY · MEDAL) + 머리 위 별(v1.57.1~ 7×7 + 진한 테두리 `STAR · STAR_PAL · STAR_EDGE`). **v1.58.0~ 사용자 지정: 입상 5회마다 루비 금테 왕별(시안 R2, `kingStar` in pixel.js — 9×8 별 + 금테 + 금 왕관, 머리카락(y 13) 위 y 0~12 안) 1개, 나머지(5로 나눈 나머지)는 작은 별. 왕별 최대 3 · 작은 별 최대 4**. 내 정보 · 아바타 화면 · 구경 · avatarBlock
- 응원 베팅 — **v1.57.3~ 사용자 지정으로 닫아 둠**(사용자가 다시 열자고 할 때까지): bet.js `BET_ON = false`(betStrip · betSheet · betResult 숨김), store.js가 computeCoins에 bets 대신 [] 넘김. 다시 열 때 둘 다 되돌리고 NOTICES에 공지. `js/views/bet.js`: bets/{bt_경기_회원} {matchId, scheduleId, date, playerId, side, amount 1~BET_MAX(3), key = betKey(m), at}. 경기 status 'queued' · 친선전 아님 · 그 경기 선수 아님 · 쓸 수 있는 코인(잔액 − 결과 안 난 경기에 건 것) 안에서. 대진 탭 다음 경기 줄 `betStrip`, 결과 탭 `betResult`. 정산은 rules.js `computeCoins(…, bets)`: 이긴 쪽 = round(건 코인 × 진 쪽 합 ÷ 이긴 쪽 합), 진 쪽 = −건 코인. 한쪽만 · 무승부 · 경기 없어짐 · 팀이 바뀜(key 다름) · 선수 본인 베팅 = 무효. 시즌 코인 포인트(코인전 순수익)에는 안 들어감. COLLECTIONS · firestore.rules에 'bets'
- 외부 대회 입상(v1.56.0~, 사용자 지정): 관리자 `#/admin/trophies`(admin-trophies.js `trophiesAdmin`) → honors/{hn_…} {playerId, place 1~3, title, date, by, at}. `honorOf`(honors.js) · `trophyRow`(cup.js)가 앱 대회(cupHonors)와 합침. COLLECTIONS · firestore.rules에 'honors'
- 트로피 보관함(v1.57.0~, 사용자 지정): **v1.57.2~ 캐릭터 칸에는 트로피를 그리지 않음(사용자: 애매함) — 별(입상 횟수)만**, 트로피는 보관함에만 (`drawHonors`의 트로피 부분 꺼 둠). `honorItems(id)`(honors.js) = 앱 대회 + honors, 최근 것부터. `js/views/trophies.js` `trophiesView`(#/trophies/회원, app.js FLOAT · 내 정보 탭) · `trophyLink`(회원 페이지, 예전 trophyRow 자리) · `trophyCount`(내 정보 메뉴). 트로피 그림은 pixel.js TROPHY · MEDAL 복사본 — 같이 고칠 것

## 정원 · 대기 · 공유
- 일정 `capacity`(0=무제한). 신청 순서(createdAt)로 정원까지 확정, 나머지 대기 (`rosterOf` in store.js). 신청 마감 없음
- 공유 텍스트는 `js/share.js` (navigator.share → 클립보드 → 복사용 창)

## 랠리 게임 (v1.9.0~)
- `js/views/rally.js` 하나에 전부 (캔버스 256×240, 원근 `proj`, 5×7 글꼴 `FONT`, 공 궤적은 해석식 `ballAt` → 타이밍 판정 정확). 난이도 `DIFFS`, 샷 품질 `QUAL`. 상대 샷 종류 `SPINS`(v1.12.0~, 공마다 rest·damp) — 어려움·프로만 `vary` 확률로 리듬 변화 + `jitter`. 파워 라인(v1.12.1~): 목표 `POWER_LINE` 0.65 고정(v1.12.2~), 퍼펙트는 타이밍 퍼펙트 + |힘−pt| ≤ `DIFFS.band`. 화면이 다시 그려져도 게임이 안 끊기게 `game.root`를 재사용. 기록은 localStorage `oc_rally_v1` (Firestore 아님). `_rally` export는 테스트용
- 조작(v1.9.4~): 왼쪽 조이스틱(`game.stick`) + 오른쪽 SWING. 쉬움은 자동 이동(`DIFFS.auto`), 나머지는 조이스틱으로 직접 이동(`RUN`) + 칠 때 민 쪽이 방향, 타점 거리 `REACH`
- 클럽 랭킹(v1.9.1~): `rallyScores` 컬렉션, id `회원_난이도`, 항목별 최고값만 저장 (`submitClub`). 로그인 회원만 올라감. 점수 단위 v1.12.2~ 1/10 (`SCORE_V`=2): 예전 문서(sv 없음)는 `clubRows()`가 /10 해서 보여주고 다음 제출 때 sv:2로 저장, 이 기기 기록은 `loadRec`이 한 번 변환
- 그래픽은 레퍼런스 분위기(NES 테니스)만 참고한 자체 그림 — 특정 게임 로고 · 캐릭터는 쓰지 않음

## 영상 분석 — v1.37.0에 없앰
- 사용자 결정(기술 수준 부족): 앱 화면 · 파일(js/analysis.js · coach.js · tracks.js · views/analysis.js) · 메뉴 · 요금제 · 규칙 쓰기 삭제. `analyzer/`(Mac 분석기) 폴더와 Firestore의 예전 analyses 데이터는 남아 있음. 다시 하려면 git 기록(v1.36.0 이전)에서 되살릴 것

## 여러 클럽 서비스 (v1.32.0~ 진행 중)
- 계획(사용자와 합의): 1) 클럽 설정 분리 ✅ v1.32.0 · 종목 팩(테니스) ✅ v1.33.0 · 2~4단계(구글 로그인 · 가입 · 승인 · 내 클럽 · 운영자) ✅ v1.34.0 — 카카오 · 애플 · 실제 결제는 아직 2) 로그인 · 보안(카카오 · 구글 · 애플 + Firestore 규칙, 기존 회원은 명단에서 고르고 PIN 확인으로 계정 연결 — 재가입 없음) 3) 클럽 검색 · 가입 신청 · 관리자 승인 · 여러 클럽 가입 · 클럽 바꾸기 · '내 일정 모아보기' 4) 서비스 운영자 화면 · 요금제(무료 30명 / 프로 19,900원, 프로 플러스는 v1.36.0에 없앰, 베타 클럽 혜택 — 추정치, 베타 때 운영진 인터뷰로 확인) 5) 읽기 줄이기(지난 시즌 요약 저장). 코트 예약은 ① 예약 링크 → ② 오픈 알림 → ③ 사설 코트 제휴 순
- 지금 클럽: `js/club.js` `CLUB_ID` = 주소 `?c=` → localStorage `oc-club` → config 기본 'offcourt'. 기기 저장값은 `clubKey(이름)` (기본 클럽은 예전 이름 그대로 → 기존 로그인 · 체험 데이터 유지). 공유 링크는 다른 클럽이면 `?c=` 붙임
- 클럽 정보: settings.main `clubName · clubColor · clubLogo(PNG data URL, 세로 120px) · features{키: bool}` — 관리자 '클럽 설정' 위쪽(`admin-club.js`). 색은 `brand.js` `applyBrand`가 --blue · --blue-deep · --blue-soft · --win을 바꿈, 로고는 `clubMark`(common.js). 기능 스위치 `featureOn`/`featureEnabled`(features.js, 기본값 `FEATURES`) — 꺼진 기능은 관리자만 들어감
- 계정 · 서비스 (v1.34.0~): `js/auth.js`(구글 로그인 · 체험 모드는 이름만 넣는 체험 계정 `oc-auth-demo`) · `js/account.js`(`myMember` · `syncSession` — 승인된 계정이면 render마다 session을 그 회원으로 · `isOpenClub`) · `js/service.js`(지금 클럽 밖 데이터: `clubs/{id}` 공개 정보 { admins:[uid], plan, visibility, open? }, `clubs/{id}/members/{uid}`(id = uid, status pending|approved|rejected, playerId, linkTo), `accounts/{uid}`{clubs}, `service/config`{operators}. 체험 모드는 localStorage `oc-svc-v1` + 다른 클럽 체험 저장소, `SERVICE_NAME`(가칭 'Rallio') · `PLANS`) · `views/join.js`(로그인 창 계정 칸 · 명단 + PIN 연결 · 가입 신청 · 홈 안내 · 관리자 `#/admin/requests` · 클럽 설정 공개 정보) · `views/hub.js`(`#/hub` 내 클럽 · 이번 주 일정, `#/hub/find` · `new` · `ops`). 클럽 들어가기 = `?c=id`로 다시 불러옴(`enterClub`). players 문서 `uid` = 연결된 계정. members는 COLLECTIONS에 있지만 백업 · 복원에서 뺌(`DATA_COLS`)
- 보안 규칙 `firestore.rules`(v1.34.0~): 새 클럽 데이터 쓰기 = 승인 회원 · 관리자 계정만, 예전 클럽 `offcourt`는 공개 정보가 없거나 `open`이 켜져 있으면 지금처럼 누구나(옮기는 기간, PIN 확인으로 바로 연결 가능). Offcourt 공개 정보 등록 · 요금제 변경은 서비스 운영자만(운영자는 `#/hub/ops`에서 처음 한 번 등록). ⚠️ 규칙은 콘솔에 사용자가 게시해야 적용됨. 모두 계정 연결 뒤 클럽 설정에서 'PIN 로그인 계속 허용'을 끄면 Offcourt도 잠김

## 종목 팩 (v1.33.0~)
- 클럽 하나 = 종목 하나. `settings.main.sport`(없으면 'tennis') → `store.settings()`가 부를 때마다 `setSport` (`js/sport.js`의 `SPORTS` 등록부, `sport()`로 지금 팩)
- 테니스 팩 `js/sports/tennis.js`: `level`(label 'NTRP', options · text · toRating · fromRating · step/min/max · newbie · hint) · `scoring`(max · start · presets · margin · stake) · `outdoor`(날씨) · `extras`{rally, analysis} · `training`(`tennis-training.js`의 LEVEL_HINT · FOCUS · DRILLS · levelOf + WARM · COOL · ORDER) · `court`{viewBox, draw} · `anim`(`tennis-court.js`의 ANIM)
- 등급 값은 종목과 상관없이 `players.ntrp` 칸 그대로. 화면 글자는 `levelLabel()` · 입력칸 `levelInput()` (ui.js). rules.js의 `ntrpToRating · ratingToNtrp · marginMult · coinStake`, training.js · drill-anim.js 엔진, play.js 점수 시트, weather.js(`outdoor` 아니면 숨김), features.js(`SPORT_ONLY` rally · analysis는 팩 extras가 켜야 — 관리자도)가 팩을 읽음
- 예전 이름 export(`NTRP_OPTIONS`, training.js의 `FOCUS · DRILLS · LEVEL_HINT`, drill-anim.js의 `ANIM`)는 배포 직후 캐시 섞임 대비로 남김
- TODO: 규칙 설명 화면(rank.js `rulesView`)은 아직 테니스 글. 새 종목 팩 = 피클볼(DUPR 등급, 11점 · 2점차, 키친 드릴) · 배드민턴(급수, 21점 랠리 포인트)

## 코트 예약 · 요금제 (v1.35.0~)
- 서비스 이름 '코트메이트'(Courtmate, `SERVICE_NAME` in service.js). 종목은 테니스만 출시, 피클볼은 나중에, 배드민턴은 안 함
- 예약 연결 `js/booking.js` `BOOKING_SITES`(goyang: 매월 25일 22:00 다음 달 오픈 · 타지역 27일 07:00 / paju: 매일 07:00에 7일 뒤 날짜, 코트 번호 = 사이트 /daily/번호). 경기장 `settings.venues[].booking = {site, court} | {site:'link', url}` (경기장 관리에서 고름, `venueBookingField`). 일정은 경기장 이름으로 찾아 `bookingCard`(일정 상세 `bookingRow`는 v1.47.13에 뺌, 사용자 지정) · `bookingCard`(일정 탭, 홈은 이틀 안 매월 오픈만) — views/booking.js. 협회가 규칙을 바꾸면 BOOKING_SITES만 고침
- 오픈 알림 = 서버 없이 .ics(`addToCalendar`, 알림 10분 전 · 정각, 매월 오픈은 RRULE 반복) + 구글 캘린더 링크. 진짜 푸시는 나중에 (FCM + Cloud Functions 예약 실행 필요)
- 요금제 `features.js`: `FEATURE_PLAN`(coin · avatar · hall · training · brand · bookingAlert = pro, push = free — 프로 플러스는 v1.36.0에 없앰, 예전 'plus' 값은 pro로 봄), `BETA_ALL_FREE = true`(지금은 모두 무료 → 유료 전환 때 false), 클럽 요금제 = clubs/{id}.plan(운영자가 바꿈). 클럽 관리자 기능 스위치는 없앰(settings.features 안 읽음). 코인전 막힘 = 경기 유형 목록에서 빠지고 `fixType`이 공식전으로. 표 `PLAN_TABLE` → 클럽 설정 '요금제와 기능'
- 대표색 = 6색 + 팔레트 24색(`BRAND_PALETTE`) + 직접 고르기. 로고 없는 클럽 이름(.wordmark-text)은 산세리프

## 운영자 클럽 활동 (v1.38.0~)
- `#/hub/ops` (hub.js `opsView · opsSheet · sparkBars`): service.js `clubActivity(id)` = 개수 세기(`scount`, Firestore getCountFromServer) — 회원(active), 4주 일정 · 참가 신청(attendance 날짜), 주별 경기 8주(날짜로만 셈, 복합 색인 피하려고 status 조건 없음), 마지막 일정. `activityLevel` hot(최근 2주 경기) · ok(4주 일정) · quiet · new(가입 2주 안). 5분 캐시. Offcourt는 공개 정보를 등록해야 목록에 나옴

## 푸시 알림 (v1.36.0~)
- 앱: `js/push.js`(`enablePush · disablePush · pushBlocker · listenForeground`, 기기 설정 localStorage `clubKey('oc-push')`) · `js/views/push.js`(내 정보 '🔔 알림 설정' `pushRow · pushSheet`). FCM 토큰(`config.js`의 `VAPID_KEY` 필요, 비어 있으면 '알림 서버 준비 중') → 최상위 `pushTokens/{토큰+클럽 해시}` {token, clubId, playerId, uid?, admin, prefs{schedule, join, booking[]}}. 규칙: 읽기 금지(서버만), 쓰기는 id · token 검사. 체험 모드는 저장만
- 표시: `sw.js`의 push · notificationclick (데이터만 보내는 메시지 {title, body, link, tag}). 아이폰은 홈 화면 앱(iOS 16.4+)만
- 서버: `functions/index.js` (Node 22, 서울 asia-northeast3, `firebase.json` · `.firebaserc`). 새 일정(등록자 빼고) · 가입 신청(관리자 = clubs.admins의 uid 또는 settings.adminId 회원) · 승인(신청 uid) · 고양 매월 25일 21:50 · 22:00. 정산 송금(v1.48.1~ `onFeeSent`: 출석 문서 paid → 'sent'면 그 일정 createdBy 회원의 기기, prefs.fee !== false — 없으면 켜짐). 파주처럼 매일 열리는 사이트는 알림 없음(v1.37.0, 사용자 결정 — 캘린더 버튼도 매월 오픈만). 예약 사이트는 js/booking.js 복사본 — 같이 고칠 것. 죽은 토큰은 보낼 때 지움. 배포: `npx firebase-tools deploy --only functions` (사용자가 로그인 후)

## 카카오 로그인 (v1.39.0~)
- 흐름: 앱(auth.js `signInKakao`) → GET `KAKAO_AUTH_URL`(config.js, functions `kakaoAuth`)?redirect=사이트 맨 앞 주소&state → 카카오 로그인 · 동의 → `사이트/?code&state` → `kakaoReturn`(state는 sessionStorage `oc-kakao-state`에 {n, q(?c=), h(#)}, 주소 되살림) → POST kakaoAuth {code, redirect} → 카카오 토큰 · /v2/user/me → Firebase 계정 `kakao:번호`(이름 · 사진 updateUser/createUser) → 커스텀 토큰 → `signInWithCustomToken`. 돌아온 뒤 sessionStorage `oc-after-login`이면 join.js `afterAccountLogin`(PIN 로그인 중이면 연결, 아니면 가입 창)
- 서버 비밀값(Secret Manager): `KAKAO_REST_KEY` · `KAKAO_CLIENT_SECRET` — 채팅으로 받지 말 것, 사용자가 `npx firebase-tools functions:secrets:set …`로 넣음. 기본 compute 서비스 계정(273623876481-compute@…)에 '서비스 계정 토큰 생성자' 역할 있음(커스텀 토큰 서명용)
- 카카오 개발자 사이트: 앱 → 플랫폼 키 → REST API 키의 리다이렉트 URI = `https://park-cpu.github.io/offcourt-club/` · `http://localhost:8766/` (functions `REDIRECTS`와 같게). 동의항목 닉네임(필수) · 프로필 사진(선택). 클라이언트 시크릿 ON
- 회원 한 명 = 계정 하나(v1.40.0~, 사용자 결정 — v1.39.1의 여러 계정 허용은 되돌림): players.uid = 지금 계정, `isLiveMember`(account.js) = approved + (players.uid 없거나 같음). 다른 계정으로 PIN · 승인 연결하면 players.uid를 바꾸고 예전 members는 'replaced'(`retireOthers`, 권한 없으면 isLiveMember가 걸러 냄). `myMember`가 죽은 연결은 status 'replaced'로 돌려줌 → joinBanner '다른 계정으로 바뀌었어요'
- PIN(v1.40.0~): `isOpenClub()`(Offcourt + PIN 로그인 계속 허용)일 때만 로그인 창 '이름 + PIN' · playerForm PIN 칸 · 관리자 PIN 안내. 새 클럽은 계정 로그인만
- 클럽 고르기 첫 화면(v1.42.0~): `pickWanted()`(account.js) = 계정 clubs 2개 이상 + 주소에 ?c= 없음 + sessionStorage `oc-club-picked`(PICKED_KEY in service.js, `enterClub`이 적음) 없음 → app.js route 홈 대신 `hubView(…, {main:true})`(내 클럽 목록 맨 위 '어느 클럽으로 들어갈까요?'). 앱 창을 새로 열 때마다 물음. `startAccount`가 첫 계정 정보(clubs)까지 기다려 깜빡임 없게
- 로그아웃(v1.42.1~) = `logoutAll()`(account.js): 계정 로그아웃 → localStorage offcourt-session(@클럽 포함) · oc-club, sessionStorage oc-club-picked · oc-back 지움 → ?c= 뺀 주소로 새로 불러와 코트메이트 첫 화면. 내 정보 · 내 클럽의 로그아웃 버튼 모두 이것
- 같은 카카오 계정으로 다시 로그인하면 onAuthStateChanged가 안 불림 → `kakaoReturn`이 signInWithCustomToken 뒤 직접 `emit()` (v1.41.1). `providerName(u)` (auth.js) = 카카오 · 구글 · 체험
- 계정 연결 창 `accountSheet`: 계정 로그인돼 있으면 그 계정으로 바로 `linkMe`/`linkSheet`. 'replaced' 상태는 `joinBanner`가 지금 연결된 계정 종류 + '이 계정으로 바꾸기' 하나만 (v1.41.2~ 사용자 결정: 다른 계정 고르기 · 로그아웃 선택지 안 줌)
- 애플 로그인은 아직
- 내 클럽 느린 서버 대비(v1.47.10~): service.js `tget`/`withTimeout`(`SLOW_MS` 8초, 늦으면 code 'timeout' — 늦은 걸 '없음'으로 보지 않음). `loadAccount`는 읽기 실패 시 새 문서로 덮어쓰지 않고 오류(예전엔 clubs가 []로 덮일 수 있었음). account.js `fetchAccount · accountFailed · retryAccount`. 내 클럽 목록은 localStorage `oc-myclubs:uid`(`cachedMyClubs`)에 기억 → 기다리는 동안 · 실패 때 먼저 보여 주고 '다시 시도'. 로그아웃 때 지움

## 첫 화면 · 프로필 사진 (v1.41.0~)
- 첫 화면 `js/views/landing.js` `landingView`: `landingWanted()`(account.js) = 클럽 고른 적 없음(`clubChosen` in club.js — 주소 ?c= · localStorage oc-club 둘 다 없음) + 회원 session 없음 + 승인된 계정 아님 → app.js route가 홈('' · home) 대신 띄우고 아래 탭 숨김. v1.41.1~ 로그인한 사람(authUser)은 소개 대신 `hubView(null, null, {main:true})`(내 클럽, 뒤로 링크 없음). 로그인 블록은 `accountLoginBlock(onIn, {club:false})`(클럽 가입 창 안 띄움) → `#/hub`. 카카오로 돌아온 뒤에도 landingWanted면 `#/hub`
- 프로필 사진 `players.photo` = 128px JPEG data URL(기기에서 가운데 정사각으로 자름) 또는 계정 사진 주소. `faceImg(p, size)` · `photoPicker(p)` in common.js (사진 없으면 첫 글자 동그라미). playerForm(내 정보 · 회원 수정)에 칸, 순위 · 레이팅 · 참여 줄 · 회원 페이지 · 내 정보에 표시

## 클럽 찾기 (v1.58.1~, 사용자 지정)
- `#/hub/find`(hub.js `findView`): 처음엔 목록을 안 보여 줌 — 검색어를 넣어야 결과(클럽이 많아져도 맞게). 띄어쓰기로 나눈 낱말이 모두 이름 · 지역 · 소개에 있으면, 이름으로 시작 → 이름에 포함 → 나머지 순, 최대 `FIND_MAX`(20). 목록은 아직 `publicClubs()`로 공개 클럽을 다 받아 기기에서 거름(클럽이 수백 개가 되면 서버 검색으로 바꿀 것). Offcourt는 clubs/offcourt 공개 정보가 없어서 안 나옴(2026-12-17 확인) → 관리자 클럽 설정 '코트메이트에 클럽 공개'로 등록해야 함(규칙상 Offcourt 첫 등록은 운영자 계정)

## 화면 정리 (v1.43.0~, 사용자 지정)
- 일정 탭 위 `weekTabs`(schedule.js) '주간 일정 | 내 일정 모아보기' → `#/week/mine` = `mySchedPage`(hub.js): 이번 주 월요일 ~ 35일, 내 참가 신청만. 지금 클럽은 state, 다른 클럽은 `clubs/{id}/schedules`(날짜 범위) + `attendance`(date ≥) 읽어 members.playerId로 거름(1분 캐시). 내 클럽(#/hub)엔 일정 없음
- 내 정보 카드(v1.44.0~): 아바타 + 아래 '아바타 꾸미기' 버튼 / `dl.me-kv` 내 클럽 · 이름 · NTRP · 시작일(`sinceText`) · 코인 · 볼 — 큰 이름 · 프로필 사진 없음(사용자 지정). 프로필 사진 고르기엔 계정 사진 버튼 없음
- 내 정보 메뉴 순서: 나의 경기정보(#/p/나) · 내 클럽(오른쪽 = 지금 클럽 이름) · 내 정보 수정(#/me/edit 화면, `meEditView`) · 알림 · 앱 설치 · 관리자 · 로그아웃. 점수 규칙은 순위 화면 맨 아래 링크로만
- 아바타 '구경' 탭(`#/avatar/gallery`, `galleryGrid`), 회원 페이지엔 아바타 없음(`avatarBlock`은 안 씀)
- 순위: `.seg.sub-seg` 밑줄 탭, `.season-band.two`(시즌 이름 / 유형 · 복식, 기간 nowrap), 점수 설명 `.rank-notes` 맨 아래

## 관리자 정리 (v1.45.0~, 사용자 지정)
- 강조색 `settings.clubAccent`(brand.js `ACCENT_COLORS`, `--point`) — 클럽 설정 대표 색 아래. 색 고르기 상자는 admin-club.js `colorPicker`
- '코인 · 볼 지급' = `#/admin/coins` (`coinsAdmin` 탭 코인 | 볼, 볼은 admin-balls.js `grantSection`). `#/admin/balls` = 볼 적립 · 주간 미션만
- 가입 신청은 회원 관리 안 (`pendingBlock` 맨 위 · `linkedBlock` 아래, join.js). `#/admin/requests`(푸시 링크)는 회원 관리로 보냄. 새 신청 표시 = 관리자 메뉴 줄 `.new-badge` · 내 정보 탭 `.has-dot`(app.js `newRequests`)
- 알림 버튼(`pushButton`, v1.47.12~): 켜짐 = 색 채운 종(`.bell-btn.on .bell-ic` fill), 꺼짐 = 선 + 사선
- 내 정보 ▲▼(v1.47.11~, 사용자 지정, me.js `trend`): 기준 = '전일 대비'처럼 마지막 날 하루 변동. 코인 = 코인전 승패 코인만(v1.47.15~, 출석 · 지급 · 대출 제외), 마지막 코인전 날의 합(`coinTrend`), 레이팅 = 마지막 경기한 날 레이팅 변동 합(정수, `ratingTrend`, v1.50.0~ — 예전엔 NTRP 단위), 순위 = 이번 시즌 공식전 복식 `rankList`, 클럽의 마지막 공식전 복식 날 전 등수와 비교(`rankInfo`, 전에 순위 없었으면 표시 없음). 초록 #16a34a ▲ · 빨강 #e5484d ▼ (`.trend`)
- 내 정보 카드 아바타 칸 56%, 버튼 '꾸미기 · 구경하기'. 볼은 카드에 없음(v1.45.1~, 아바타 화면 ball-chip에서만)

## 정산 · 클럽 바꾸기 (v1.46.0~, 사용자 지정)
- 일정 정산 `js/views/fee.js`: 일정 문서 `fee {total, bank, account, holder, kakao}` (1인 금액 = 총액 ÷ 정산 인원, 100원 올림 `perOf` — v1.46.3~ 직접 정하기 없음). 정산 제외 = 출석 문서 `feeExempt`(등록자 · 관리자가 일정 화면 '제외'). 입금 상태는 출석 문서 `paid: 'sent'|'ok'` (사람마다 문서가 달라 동시 수정 안전). 회원 '송금했어요' = sent, 등록자 · 관리자 ✓ = ok, 등록자는 '받는 사람'. 카카오페이 링크는 `https://qr.kakaopay.com/…`만(`kakaoOk`) — 카카오페이 송금 API는 없어서 개인 송금코드 링크를 여는 방식. 계좌는 지난번 내 일정(createdBy = 나) 값으로 미리 채움 — 사람마다 따로. 폼의 정산 칸은 항상 펼침(v1.46.1~), 금액이 비면 fee 없음. 실제 돈은 앱을 거치지 않음. 정산 칸은 경기 끝나기 5분 전부터(`feeOpen`, v1.46.9~) 참가 명단 자리를 대신함 — 정산 인원 명단은 모두에게(회원은 상태 표시만), 열리는 시각에 `watchFeeOpen`이 다시 그림. 정산 완료(v1.49.2~, 사용자 지정): 낼 사람(등록자 · 제외 빼고) 모두 paid 'ok'면 `fee-done` 카드 + 명단은 details로 접음, 진행 중엔 `fee-bar` 진행 막대
- 클럽 고르기 첫 화면은 이 기기에 기억한 클럽(localStorage oc-club)이 내 클럽이면 안 뜸(`pickWanted`). 홈 로고 옆 ▾(`clubSwitcher` in hub.js, 계정 로그인 때만) → 클럽 바꾸기 창
- 내 정보: 알림 = 오른쪽 위 `pushButton`(push.js), '개인정보 설정'(#/me/edit), 꾸미기 → #/avatar/shop · 구경하기 → #/avatar/gallery

## 첫 화면 · 요금제 (v1.47.0~, 사용자 지정)
- 첫 화면 `landing.js`: 서비스 소개 페이지 흐름 참고(사용자가 피그마 · 노션 예시) — `.lp-nav` 고정(이름 · 무료로 시작하기 → #lp-start · ☰ `lp-menu`), 큰 제목, `FEATS`(아이콘 · 설명 · `MOCKS` HTML 예시 화면), `PERKS`, 요금제, `lp-start`(accountLoginBlock). 그림은 자체 SVG · HTML
- 요금제: 무료 = 일정 · 대진 · 알림 · 랠리 · 30명. 프로 = 인원 제한 없음 · 레이팅/순위(`FEATURE_PLAN.rank`, 화면 막기는 유료 전환 때 연결 — 아직 안 막음) · 정산(`fee`, 막기 연결됨) · 코인 · 아바타 · 명예의 전당 · 커리큘럼 · 예약 알림. 로고 · 대표색(brand)은 무료
- 코트메이트 서비스 색(v1.47.1~, 사용자 지정) = Sky #639ED9 · Sky Deep #3083D5(v1.47.3~ 노션 블루 #2383E2 채도 조금 낮춤, 진한 #2469AE) · Neon #E2FF00(v1.47.5~ 로고 네온에 맞춤, 예전 #C4FF2E) · Ink #0E1B2C — `.lp` 안 `--cm-*` 변수, 클럽 색(--blue)과 별개. 버튼 = 블루(Sky Deep), 네온 = 포인트만(v1.47.2~), 박스 배경 네온 동그라미 라인 없음(v1.47.3~). 로고(v1.47.4~, 사용자 디자인) = 공 5개로 된 C + 검은 m (v1.47.8~ 색 공) — index.html `.boot` 안 SVG(viewBox 1000×807), 로딩 화면에서 공이 차례로 커짐(`boot-dot`, `--i` 순서). 로딩 바탕 = 흰색(v1.47.9~, 예전 v1.47.5 블루). v1.47.13~ 로딩 로고 = 글자 로고 이미지(`assets/courtmate-wordmark.png`, 사용자 지정 — 공 애니메이션 없음), `BOOT_MIN_MS` 0. 시안 `design/courtmate-logos.html`은 커밋 안 함
- 첫 화면 기능 미리보기 애니메이션(v1.47.2~) `landing-anim.js`: `animMock(종류)` = 예시 화면 + 재생 함수, `startAnims(page)`(onMount)가 IntersectionObserver로 보일 때만 재생 · `.reveal` 나타나기. 움직임 줄이기 설정이면 마지막 모습만
- 첫 화면 정리(v1.47.6~): 공통 부분 `js/views/lp-shell.js` — `cmLogo`(로고 SVG, index.html 로딩 화면과 같은 그림) · `lpNav`(위 줄 + 메뉴: `MENU_FEATS` 모집 · 대진 · 기록 · 정산 · 알림 → 첫 화면 `lp-f-종류` 칸, 다른 화면에서 누르면 `takePendingScroll`로 첫 화면에 와서 내려감) · `startSheet`(시작하기 = 계정 로그인 창). 요금제는 첫 화면에서 빼고 `#/pricing`(`js/views/pricing.js`, 노션 요금제 흐름: 카드 · 비교 표 `COMPARE` · `FAQ`, app.js route에서 key 'landing'이라 아래 탭 없음). 무엇이 프로인지 바뀌면 `FEATURE_PLAN` · `PLAN_TABLE` · pricing.js 같이 고칠 것
- 로고(v1.47.8~) = 색 공 5개(아래부터 초록 #36ED85 · 보라 #8750FF · 하늘 #00B6FF · 빨강 #FF3737 · 주황 #FF7237) + 검은 m — lp-shell.js `CM_LOGO` · index.html 로딩 화면 둘 다 고칠 것. 위 줄 = 흰 바탕 + 글자 로고 'cour+mate' 이미지(`assets/courtmate-wordmark.png`, v1.47.12~ 사용자 지정 — 예전 v1.47.8은 색 공 로고), 버튼 블루, 맨 아래 시작하기만 네온. 글자 로고 'cour+mate'는 `assets/courtmate-wordmark(-white).png`(v1.47.7, 지금은 안 씀)
- 홈 로고: `homeMark`(home.js)가 같은 그림이면 예전 요소 재사용 → 깜빡임 방지. 로고 20px + 꺾쇠 svg(`.club-caret`)

## 나중에 할 것
- 애플 로그인

## 기타 화면 (v1.13.0~)
- 뒤로 가기(v1.23.0~): 여러 곳에서 들어오는 화면(app.js `FLOAT` = s · p · rules · avatars · avatar)은 들어온 곳을 `trail`로 기억 → sessionStorage `oc-back`에 적고 `backLink`(common.js)가 그쪽으로, 아래 탭도 들어온 쪽. 바로 열었을 땐 각 화면의 기본값(backLink 인자 · TABS). 일정별 경기 화면(`#/play/일정`)도 trail에 들어감(v1.31.5~, `keyOf` = 'play/일정' — 출석 · 대진 · 결과 탭은 같은 화면, 예전엔 따로 기억해서 일정 ↔ 경기 뒤로가 무한 반복): `track`이 바로 앞 화면을 sessionStorage `oc-back-play`{sid, hash, label}에 적고 playView가 '‹ 뒤로'로 씀, 없으면 끝난 일정만 '‹ 경기' (v1.29.7~). 끝난 일정엔 오른쪽 위 '일정' 버튼 없음 (v1.29.6~)
- 상단 고정 줄(v1.21.0~): 긴 화면의 탭 · 이동 버튼은 `h('div', { class: 'sticky-bar' }, …)`로 감싸 스크롤해도 위에 붙게 함 (`.block` 안이면 카드 색). 새 화면에 탭을 만들면 같이 적용
- 당겨서 새로고침: app.js 안 IIFE (`.ptr`, v1.25.2~ 테니스공 — 당기면 굴러 내려옴, 새로고침 중 `.spin` = CSS `ptr-bounce` 바운드. touchmove · touchend는 누른 요소(`held`)에 직접 담 — 다시 그려져 빠진 요소는 document로 안 올라옴 (v1.25.3). 궤적선 버전(v1.25.1)은 사용자가 별로라 함), 랠리 · 캔버스 · 시트 위에서는 꺼짐. CSS `overscroll-behavior-y: contain`으로 브라우저 기본 새로고침은 막음
- 회원 페이지 최근 경기 = `recentList` (rank.js) 한 줄 요약, 5개 + 더 보기 10개씩

## 홈 (v1.24.0~)
- 상단 바 = 시즌 + '이름님 (레이팅 | 승패 | N위)' (`home-me`). 승패는 이번 시즌 코인전·공식전 전체(적응 기간 포함, 실제 deltas로 computeStats), 순위는 공식전(조건 전이면 '순위 대기', v1.25.0~). 예전 내 기록 카드(stats4) 없앰
- 홈만 바탕 블루(v1.24.7~): `.home-page` + `body:has(.home-page)`, 로고 바 투명, 랠리 배너 오렌지 #ee7b2c. '이번 주 매치' 칸 자체는 흰 바탕(블루 칸 시험은 되돌림)
- 일정 카드 인원: 정원 있으면 '2/2'만, 없으면 'N명'
- 명예의 전당 `js/views/hall.js` (`hallBlock`): 주간·월간, offset ≤0. 기간 표시 '11월 넷째주'(목요일이 든 달) · '2026년 11월' (v1.25.4~). 항목 순서 = 연승왕(best ≥2) · 다승왕 · 레이팅 급상승(deltas 합) · 출석왕(arrived) (v1.24.1~ 사용자가 4개로 정함, 순서 v1.29.1~). 활동 회원만, `withPlaces`로 동점 같은 등수, 3명 + '외 N명'. 디자인은 홈 톤(흰 .block + 블루 + --slide-bg 카드, 등수 숫자) — 외부 예시 이미지 디자인은 따르지 않기로 함

## 대진 (v1.25.0~)
- 직접 대진(`manualSheet` in play.js): 다른 칸에서 고른 선수는 회색 '선택됨' disabled(`refill`, v1.27.8~ 예전엔 목록에서 뺌). `manualSheet(…, edit)` = 진행 중 · 다음 경기 수정
- 대진표(v1.27.8~): '대진표 8경기 자동 만들기'(`PLAN_GAMES`, `autoDraw`) — 코트 흐름을 흉내 내며 한 경기씩(다른 코트에서 뛰는 중일 사람 빼고) 짬. 빈 코트는 바로 'playing', 나머지는 match `status: 'queued'` + `seq`. 점수 입력 · 취소 때 `startNext`가 빈 코트를 모두 채움(선수 전원 도착 · 쉬는 중인 첫 다음 경기). 못 채우면 빈 코트에 '쉬는 사람으로 바로 한 경기'(`fillNow`). queued는 레이팅 · 결과 · 오늘 경기 수에서 제외(status 'done'만 셈). v1.27.9~: '남은 대진표 다시 짜기'(`autoDraw(s, p, true)`), 연속 출전 벌점(`REST_PENALTY` in matchmaker.js, `justPlayed`), 동시 조작은 `db.claim`(Firestore 트랜잭션, LocalDB는 바로) — 경기 시작 `claimStart`, 대진표 잠금 = 일정 문서 `planAt · planBy` 15초. 끝난 일정(기록 마감 후)의 queued는 `cleanQueue`가 지움. queued에만 있는 사람은 도착 해제 가능
- 대진 탭 '처음이세요? 만드는 순서' → `guideSheet` (`GUIDE` 6단계)

## 디자인
- Offcourt 브랜드: 블루 #1D5294, 크림 #F7F1D6, 클레이 #B8835A, 포인트(레드) #E94C2B (`--point`), 홈 일정 카드 배경 #E7E3D9 (`--slide-bg`, 테두리 없음), 그레이. 홈 로고 = `assets/wordmark.png`, 앱 아이콘 = OC 심볼(`assets/icon-*.png`). 숫자·워드마크는 세리프(Newsreader), 본문 Pretendard
- 확대 · 글자 선택 금지(v1.9.6~): index.html viewport `user-scalable=no`, style.css 전체 `user-select:none`(입력칸 제외), app.js에서 iOS gesture · 두 손가락 touchmove 막음. 길게 누르기(v1.29.4~): app.js가 contextmenu 막음(입력칸 제외), rally.js `noHold`가 캔버스 · 조작판의 touchstart를 preventDefault(돋보기 방지 — 조작은 포인터 이벤트라 그대로, 그 안에는 onclick 버튼을 두지 말 것)
- 시트(v1.31.6~): `sheet()`(ui.js)의 `dragToClose` — 내용이 맨 위일 때 아래로 100px 또는 빠르게 끌면 닫힘, 손잡이는 `.sheet-head::before`. 모든 시트가 `sheet()`를 쓰므로 새 창도 자동 적용
- 원칙: 한 화면에 한 정보, 큰 숫자, 높은 대비, 모바일 우선
