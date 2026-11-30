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
| 3 | 12원칙 움직임 점검 1차: 주인공 공격 · 점프 · 착지 · 깔림 탈출 띠 캡처 → 가장 기계적인 동작 하나 | 대기 | - |
| 4 | 확장: 이벤트 둘째(지금 버터바 하나뿐 · `screens.ts:313`) | 설계 전 | - |
| 5 | 확장: 오늘의 현장(날짜 시드 지시서 변주 · STAGES §12-4) | 설계 전 | - |
| 6 | 확장: 본사 뒤(다 깬 뒤 할 것 없음 · `homeLogic.ts:50`) — EX 시험장 축소판 · 엔딩 | 설계 전 | - |
| 7 | 발전: 먼지 출구(무기 · 1급 뒤 반복 출구가 마스크 · 교환뿐) | 04-review §10 먼저 | - |
| 8 | 디테일 패스(gs-detail-pass): 지시서 · 홈의 반복 반응 · 조사 글 | 대기 | - |

## 3. 반론 기록
(큰 조각마다 쌓는다)

## 4. 판정 거리 (사용자 · 쌓는다)
(아직 없음)
