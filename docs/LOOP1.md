# 건뿌 자체 루프 1판 (2026-12-01 ~ )

사용자: 「필요한 스킬,플러그인,게임스튜디오,디즈니원칙 등 모두 로드. 게임 루프에 "건뿌" 넣고 자체 루프 시작」 · 「게임을 확장 및 발전 포함」.
장부 = Game-studio `studio/ledger.md` T-064. 본보기 = 여우등불 `D:\fox-loop\docs\LOOP1.md`.

- 작업 자리 = 워크트리 `D:\gunbbu-loop` · 가지 `feat/loop1-1201` · 밑 origin/main `a745d22`(x100 승격본). 본 레포 `코딩\gunbbu`(`feat/impact-overhaul`)는 안 건드린다.
- 기준선(12-01 07:16): `npm test` 98파일 1436 통과 / 14 건너뜀. 지시서 판 지문 `tmp/loop/digest/base.txt` 234줄 = x100 `final2.txt` 와 같음.
- 커밋 · 합침 · 게시는 사용자 승인 뒤. 루프 안에서는 가지에 커밋만 한다(밖으로 안 나감).

## 1. 바퀴 규칙
- 한 바퀴 = 조각 하나(gs-loop). 파일 다섯을 넘으면 쪼갠다. 재시도 예산 2. 넘기면 되돌리고 「막힘」으로 적고 다음 조각.
- 닫힘 = `npm test` · `npm run typecheck` · `npm run build` 통과 + 지시서 지문 diff(달라지면 왜 달라졌는지 적는다) + 바뀐 화면은 실제 게임 캡처.
- core 를 바꾸면 지문: `OUT=tmp/loop/digest/<이름>.txt npx vitest run --no-cache --config tmp/loop/digest/vitest.config.ts` → `diff tmp/loop/digest/base.txt …`.
- 큰 조각(이벤트 · 오늘의 현장 · 본사 뒤 · 재화)은 차례가 오면 설계 + Opus 반론 먼저. 재화 · 결제가 닿으면 Game-studio `studio/04-review.md` §10 먼저.
- 그림 · 모션 느낌 · 글 톤은 판정 거리(§4)에 쌓는다. 동작 · 배치 · 수치 · 회귀는 시험 · 캡처로 닫는다.
- 움직임은 디즈니 12원칙(`Game-studio/knowledge/external/github-skills.md` §11 표에서 한 파일). 불변 13(먹 한 획 · 깜빡임 금지 · 빛 번짐 금지)이 이긴다.
- 함정: 시험 뒤 `tests/__snapshots__/fx-approved.test.ts.snap` 줄 끝만 바뀜 → `git checkout --`. src `.ts` 에 새 한글 글자 → `tests/font-glyphs.test.mjs` 깨짐(글꼴 다시 굽기).
- 안 하는 것: 커뮤니티 · 공유 · 기록 코드(사용자 「커뮤니티는빼줘」) · 서버 랭킹 · 절반 삭제(11-29 아니오) · 조작 문법 되돌리기(CLAUDE.md 불변 7) · 11-27 기각 표의 판 수치 안.

## 2. 대기열
| 차례 | 조각 | 상태 | 증거 |
|---|---|---|---|
| 1 | 깔린 몸 이중 손실: 깔림 → 같은 틱 · 깔린 동안 번개 · 보스탄이 목숨을 또 깎음(`act2.ts:168` · INVARIANTS 보류) | 끝(12-01 07:3x) | `combat.ts` `hurtPlayer` 가 `pinned` 면제(호출부 다섯 = 번개 · 돌 · 전기탄 · 보스 · 명물이 한 곳을 지남) · 고치기 전 실패 확인한 시험 `tests/act2flow.test.ts` 「깔린 동안 번개」 · npm test 98파일 1437(두 번) · typecheck · build 통과 · 지시서 지문 diff 0 |
| 2 | 보스판 가드만 쥐면 안 끝남(INVARIANTS 68) — 끝나게 할 장치 설계 판단 | 닫음 「결함 아님」(12-01) | 프로브 `tmp/loop/probe/guard.test.ts`(git 밖): 보스판 다섯 × 난이도 셋 가드만 → 견습 1-B · 3-B 만 72000틱 생존, 나머지 13판은 게임오버. 빈손이면 견습도 죽는다(1-B 3687 · 3-B 5043틱). 원인 = 게이지 바닥 → 거부 → 회복 → 튕김 순환. 손을 떼면 진행되는 버티기라 시간 제한(새 설계)은 안 넣음 |
| 3 | 12원칙 움직임 점검 1차: 주인공 공격 · 점프 · 착지 · 깔림 탈출 띠 캡처 → 가장 기계적인 동작 하나 | 끝(12-01 08시대) | 점검: 예비(쳐듦) · 착지 주저앉음 · 숨쉬기 · 무기별 휘두름 · 자세 잇기는 이미 있음(`moveBody.ts`). 빈자리 = 맞아도 몸 반응 0(과장 · 히트 리액션) → 움찔(`flinch` · 2틱 확 숙임 · 3틱 버팀 · 16틱 slow-out · 서 있을 때만 · 목숨 줄어듦으로 감지 · 부활은 제외). 시험 `tests/flinch.test.ts` 3 · 띠 `docs/loop1/flinch-before.png` · `flinch-after.png`(+3~+6 꺾임). 하네스 `hurt` 장면 피격을 2틱으로(맞기 전 한 장을 그려야 감지). 무적 점멸은 11-24 사용자 선택이라 그대로. 덤: 부하 시간 초과 고침 `vite.config.ts` `testTimeout` 30초. npm test 99파일 1440(두 번) · typecheck · build 통과 |
| 4 · 5 | 확장: 「오늘의 현장」을 이벤트 둘째로(정본 `docs/TODAY_SITE.md` · 반론 15건 수용) — 4가 묶음 · 등록 / 4나 저장 · 보상 / 4다 화면 · 씬 | 끝(12-01 09시대) | 4다: 이벤트 목록 둘째 칸(잠김 = 옅은 칸 「종탑을 깨면 열린다」 · 열림 = 그날 곳 이름 · 완수) · `startTodayRun`(그날 키 = `ensureDaily().dateKey` · 맨몸 정규 · `registerStage` + 글 `setStageText` · `save.stages` 안 씀) · 끝 = 시작 때 쥔 날로만 `claimToday` → 먼지 30(시험판 전해금이면 안 줌) · 「다음」 없음 · 돌아가기 전부 이벤트 목록(`toStageList` 한 곳) · 띠 · 보고서에 날 id 안 찍음 · 보고서 이름표 「오늘의 현장」. 실제 화면 캡처 `docs/loop1/today-*.png`(잠김 · 열림 · 판 · 깬 보고서 · 보상 창) · 저장 `done:true` · 먼지 +30 확인 · npm test 101파일 1504 · build · 지문 diff 0. 12번(다 깬 뒤 지시서 쪽지)은 6으로 넘김. 4나: `src/meta/today.ts`(todayTier · enterToday = 새 날은 key 가 앞설 때만 · 하루 안 단계 고정 · todayDef = 묶음에서 `hash32(today+key)` · 테마 · 이름 = demoSite · claimToday = 시작 때 쥔 날만 · validateToday) · `storage.ts` `today` 칸(무버전 추가 키) · 시험 `tests/today-meta.test.ts`(속성 400회 × 40걸음 시계 오가기 · 05:00 넘김) · `inv-meta` 모양 줄 · npm test 101파일 1504. 4가: `src/core/todaySites.ts` tier 넷 × 7판(생성기 `scripts/today-gen.mjs` = 정적 대본 토큰 재조합) · `stage.ts` `registerStage` · 시험 `tests/today-sites.test.ts` 58(토큰 · 첫 걸음 · 기믹 셋 · 기한 · 전임자) · 사용자 대역 정규 통과 tier1 100 · tier2 89~100 · tier3 64~91 · tier4 55~75%(정적 판과 같은 띠) · 평균 29~54초(`docs/loop1/today-measure.txt`) · npm test 100파일 1498 · build · 지문 diff 0 |
| 6 | 확장: 본사 뒤(다 깬 뒤 할 것 없음 · `homeLogic.ts:50`) — 6가 도장 사냥 쪽지 / 6나 EX 시험장 · 엔딩(나중) | 6가 끝(12-01 10시대) | 6가-2(특기 사항 도달): 프로브(봇 55길 × 13판) = 기본 봇들이 받는 특기 사항 여덟 · 못 받는 다섯(2-B 일곱 번 · 3-1 셋 쌓기 · 3-2 넷 한 박 · 3-B 기와 0 · 4-1 공중 번개). HQ 필살 마무리는 보스 hp 8 아래까지 필살을 아끼면 받음. 회귀 시험 `tests/stage-secret.test.ts` 10(6가-3: 3-2 넷 한 박 = 기와 넷 모일 때 필살 · 4-1 공중 번개 = 300 아래면 뛰어 연타 추가). 쪽지 순서를 기본 도장 → 특기 사항 → 전임자로(못 받는 특기 사항이 있어도 다른 판 쉬운 도장부터). npm test 102파일 1512 · build. 6가: 13판을 다 깨면 홈 지시서 쪽지가 「정규 도장 N/65」 · 빈 도장이 있는 첫 판(전임자는 맨 뒤 — 봇 기록 0.5초 안쪽이라 한 판에 묶이지 않게) · 남은 도장(하나면 이름 · 둘 이상이면 수) · 키 착수 = 그 판 정규(도장은 정규에서만). `homeLogic.ts` `nextGoal` · 시험 `home-logic`(다 깸 → 첫 판 정규 · 전임자 맨 뒤 · 다 찍음 → 지도). 캡처 `docs/loop1/hunt-slip.png`. Opus 반론 5건: 1 전임자 묶임 · 4 줄 넘침 · 5 셈 중복(`stampTotals`) 고침 / 2 특기 사항 13종이 판마다 찍히는지 시험 없음 · 3 쪽지를 눌러 지도로 가면 고른 난이도 그대로(띠가 「고르기」라 둠) = §5 발견. npm test 101파일 1504 · build |
| 7 | 발전: 먼지 출구(무기 · 1급 뒤 반복 출구가 마스크 · 교환뿐) | 04-review §10 먼저 | - |
| 8 | 디테일 패스(gs-detail-pass): 지시서 · 홈의 반복 반응 · 조사 글 | 대기 | - |

## 3. 반론 기록
(큰 조각마다 쌓는다)

## 4. 판정 거리 (사용자 · 쌓는다)
- 움찔(조각 3): 맞은 순간 무릎이 꺾이고 머리가 숙여졌다가 천천히 서는 몸이 반가운가, 과한가(`docs/loop1/flinch-after.png` +3~+15 · 전 `flinch-before.png`). 약점 = 무적 점멸과 겹쳐 꺼진 장 사이로 보인다 · 공중 · 가드 중에 맞으면 없다 · 안전모가 받아 준 피격엔 없다.

## 5. 발견 (고치지 않은 것 · 고친 덤)
- inv-core 「속성(414회) 모드 전부」가 전체 실행에서 한 번 실패(12-01 6가-3 관문) · 단독 1회 · 전체 1회 다시 통과. 문구를 못 잡아 원인 미확인(부하 시간 초과 의심 — 앞 부하 건과 같은 꼴). 그 실행에서 커밋이 관문 결과를 안 기다리고 들어갔다(0f03905) — 이후 관문은 로그를 tmp/loop/full.log 에 남기고 통과일 때만 커밋.
- 특기 사항 셋은 봇 도달 길 없음(조각 6가-3 · 노린 봇 뒤): 2-B stall7(장치 시험만 `landmark.test.ts`) · 3-1 pile3(가드로 받으면 더미 3까지 쌓이지만 그 뒤 봇이 판을 못 끝냄 — 시간 초과 · 목숨 3, 원인 미확인 · 재시도 예산 넘김) · 3-B tileZero(봇은 기와 13장을 땅에 떨어뜨림). 3-2 quad · 4-1 airBolt 는 노린 봇으로 닿음(4-1 은 좁은 길). 쪽지는 이 도장들을 전임자 앞 · 기본 도장 뒤에 둔다.
- 디버그 무적은 깔림으로 잃는 목숨을 못 막는다(`applyDebug` 가 `invulnTicks` 만 채움). 캡처는 `__app.getState().lives` 를 되채워 깼다.
- 부하 시간 초과(고침): 속성 · 퍼즈 시험이 기본 5초 한도라 다른 세션 관문과 겹치면 번갈아 깨졌다(저장 속성 7.5초 · 4-B-2 퍼즈 5.5초, 단독 0.3초). `testTimeout` 30초.
