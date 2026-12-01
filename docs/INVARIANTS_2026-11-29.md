# 암묵 불변 115개 — 증명 · 속성 · 반례 (2026-11-29)

가지 `feat/x100-1129` `c02ba27`. 사용자 요청 「모든 암묵적 불변 조건을 찾아서 형식적으로 증명하거나 반례를 찾아」(`/fobrain 건뿌`)의 조사 기록이다. 찾은 암묵 불변은 115개다(core 69 · 시뮬 밖 순수 로직 46). 진행 기록은 `docs/DEVLOG.md` 「2026-11-29 (2)」.

## 읽는 법

- 아래 1부(core)와 2부(시뮬 밖 순수 로직)는 조사 원본 `tmp/x100/invariants-core.md` · `tmp/x100/invariants-meta.md`를 그대로 옮겼다. 표 행은 줄이거나 고쳐 쓰지 않았다.
- 본문은 조사 시점 기록이다. 그때는 고친 곳이 없었다. 본문의 「고친 곳은 없다」 문장과 `tmp/x100/...` 경로는 그 시점 그대로 둔다. 조사 뒤 아래 「고친 것」 표의 반례를 고쳤다.
- 실험 파일은 `tmp/`(git 밖)에 있었다. 남길 시험은 `tests/inv-core.test.ts` · `tests/inv-meta.test.ts`로 옮겼다.
  - `tests/inv-core.test.ts` 38개 = 증명(전수) 17 · 속성(표본) 13 · 반례 재현 8.
  - `tests/inv-meta.test.ts` 46개 = 증명 20 · 속성 18 · 구성 1 · 재현/지킴 7(결제 전이 96조합 전수 포함).
  - 도구 `tests/prop.ts`(32줄): `gen(seed)` · `forAll(runs, body, seed)`. 줄이기(shrink)는 없다. 떨어지면 회차 · 씨앗을 메시지에 박는다. fast-check를 안 들인 까닭은 devDeps가 vite · typescript · vitest 셋으로 고정이라서다(레포 불변 6).
- 등급 뜻:
  - 증명(전수 N) = 유한 입력을 N개 전부 열거했다.
  - 속성(M회) = 씨앗 난수 표본 M회다. 증명이 아니다.
  - 구성 = 코드 꼴에서 바로 성립한다.
  - 정리 증명기 같은 형식 증명 도구는 쓰지 않았다. 이 문서의 「증명」은 유한 입력 전수 열거뿐이다.
- 지금까지 고친 버그 62건을 속성 시험으로 옮긴 것은 따로 `tests/props-bugs.test.ts`(머리에 62건 대응표)에 있다. 그 시험이 새로 찾은 반례 6건도 아래 두 표에 넣었다.

## 고친 것

| 범위 | 조사 번호 | 반례 | 고친 자리 |
|---|---|---|---|
| core | 3 | 이벤트 `combo`가 999를 넘어 1000이 실린다 | `combat.ts` `nextCombo` |
| core | 7 | 한 틱 목숨 이중 손실로 `lives = -1` | `loseLife` · `hurtPlayer`에 `s.over` 가드 |
| core | 15 | 보스 `hp` 음수 | `boss.ts` `Math.max(0, …)` |
| core | 16 | `bonus.ticksLeft` 음수 | `sim.ts`(0에서 멈춤) |
| core | 20 | 사거리가 머리 높이보다 짧아 한 번도 못 베는 퍽 조합 | `PERK_RUN.REACH_MIN = PLAYER.H` |
| core | 41 | 공중 부활 뒤 허공에서 지면 가드 | `grantMercyLife` 자세 |
| core | — | 부활 · 깔림 탈출 뒤 남은 입력 버퍼가 저절로 나간다 | `sim.ts` `clearBuffers`, 일곱 군데 |
| core | 36 | `types.ts` 머리 주석 「완전 직렬화 가능」 | 주석 정정: JSON 왕복은 같은 미래가 아니다, `structuredClone`은 같다 |
| 메타 | C4 | `economy.ts` `grant`가 환불 빚을 적립 한 번에 0으로 지운다 | `economy.ts` `grant` |
| 메타 | I3 | 같은 결제 토큰이 토큰 목록 밖으로 밀리면 다시 지급된다 | `catalog.ts` `paidFor`(거둔 1회 상품 줄은 제외) |
| 메타 | C8 | 장비가 다 상한인데 장비만 주는 상품이 팔린다 | `kit.ts` `itemsFull` → `soldOut` |
| 메타 | M4 | 가면 번호 `m1000`이 다음 실행에 사라진다 | `mask.ts` `ID_RE` 네 자리 · `ID_TOP` 9999 |
| 메타 | M3 | `floodFill` · `cellLine`이 소수 · 비유한 좌표에서 안 끝난다 | `mask.ts` `floodFill` · `cellLine` |
| 메타 | S4 | 저장 진행 `count`가 비유한 값(1e999)일 때 | `storage.ts`(비유한 `count`는 0) |
| 메타 | S3 | `validateSalary` `adUntil` 왕복 불일치 | `validateSalary` |
| UI | — | `ui/html.ts` `brushNum`이 `&#39;`의 39까지 감싼다 | `ui/html.ts` `brushNum` |
| 속성 시험 | C05-n3 · C05-n4 · U08-n5 | `tests/props-bugs.test.ts`가 새로 찾은 반례 셋 | 내용은 `tests/props-bugs.test.ts` 머리 대응표 |

## 보류 (안 고침 · `it.fails` 또는 보고만)

| 조사 번호 | 반례 | 상태 |
|---|---|---|
| C02-n1 | 명물 판 1-B 종 · 2-B 좌판 · 4-B 짐이 뛰어오른 몸 속에 생기면 몸이 순간이동한다 | 고침(12-01 자체 루프 2판 3) — `landmark.ts` headBelow: 밑면이 머리 위일 때만 생김 · `it` |
| C02-n2 | 떠오르는 밑면 속으로 뛰면 박혔다가 순간이동한다(`player.ts:222` 근처) | 고침(12-01 2판 3) — 올라가는 몸은 밑면이 머리 밑이어도 막고 설 자리 없으면 땅으로 · `it` |
| U11-n6 | 13.5px 밑 글: `shop.css:134` 13px · `maskEditor.css:56 · 127 · 147 · 200` 12.5px · `:151` 11px | `tests/invariants-static.test.mjs` `it.fails` |
| 68 (core ⑧) | 보스판에서 가드만 쥐면 72000틱이 지나도 안 끝난다 | 닫음 12-01 「결함 아님」: 견습 1-B · 3-B 만(14판 중 2) · 가드 게이지 바닥 → 거부 → 회복 → 다시 튕김의 버티기. 손을 떼면 바로 진행 · 빈손이면 죽는다. 시간 제한은 새 설계라 안 넣음(LOOP1 조각 2) |
| — | 살아 있는 틱 이중 손실: 깔림 → pinned → 같은 틱 번개(`act2.ts:163-169`, 4-1에 닿음) | 고침 12-01(`hurtPlayer` 가 깔림을 면제 · 시험 `act2flow` 「깔린 동안 번개」 · 지시서 지문 그대로) |
| 48 | (관찰) 깬 뒤에도 점수 · 콤보가 오른다 | 보고만 |
| C5 | 환불 뒤 단골 보상(궤도 +300 · 앞치마)이 남는다 | 고침(12-01 자체 루프 2판 6) — revokePaid가 내려간 단계 보상을 거두고, 보유 목록에서 잠깐 빠졌다 돌아온 같은 결제는 거둔 단계를 다시 준다(장부 줄 steps). 새 저장 칸은 필요 없었다. 한계: 이미 그린 가면 칸은 못 거둔다 |
| C6 | 환불 뒤 월급 450 + 장비 몫이 남는다 | 월급 고침(12-01 2판 6) — 봉투 한 장 - 남은 날만큼 하루 몫을 거둔다(남은 봉투가 받은 날을 먼저 덮는다). ⚠ 월급은 반복 상품이라 실기기 회수는 환불 확인 서버(VITE_REFUND_URL · iap voidedOf)가 있을 때만 돈다. 특근 칸 몫은 그대로 |
| I1 · S6 · P2 · P4 · U3/T1 · X3 | 2부 표 그대로(IndexedDB 없는 기기 · 날짜 키 형식 · 월급 몰아 받기 · 광고 칸 걷기 · NaN 전제 · 이미 보유 오류) | 보고만 |
| 69 (core ⑨) | 튜토리얼 4과 멈춤 | 결함이 아니라고 판정. 속성으로 남김 |

---

# 1부 — core

# core 암묵 불변 — 찾기 · 반례 사냥 (2026-11-29)

대상은 `src/core/` 17개와 `src/config.ts`다. 고친 곳은 없다. 실험 파일은 전부 `tmp/x100/inv-core/`에 있다.

## 셈

- 암묵 불변 **69개**
- 반례 **9개**: 3 · 7 · 15 · 16 · 20 · 36 · 41 · 68 · 69. 근본 원인 기준으로 셌고, 같은 원인의 다른 증상은 한 줄에 묶었다.
- 전수 열거로 증명 가능 **15개**: 20 · 21 · 33 · 51 · 52 · 55~61 · 65~67. 20은 열거해서 반례를 찾았다.
- 구성상 성립 **2개**: 37 · 38
- 속성 시험(증명 아님) **52개**
  - 퍼즈: 6000판 · 19,183,767틱, 시나리오 80, 입력 생성기 6 × 무기 31 × 필살 6, 부활 최대 6번
  - 결정성 재실행: 480판
  - 표적 시험: T1~T7
- 관찰 1개(48): 판정 보류이고 반례 셈에서 뺐다.

## 반례 재현 요약

| # | 깨진 값 | 최소 재현 | 의심 자리 |
|---|---|---|---|
| 3 | 이벤트 `hit.combo = 1000`(상태는 999) | `s.combo=999`로 건물 한 층을 벤다(T5). 퍼즈에서 2097번 나왔다 | `combat.ts:148` · `sim.ts:341,345` · `landmark.ts:184,187`이 `s.combo + 1`을 상한 없이 싣는다. 받는 곳 `renderer.ts:350-352` `markHit`에서 도장 1000이 찍힌다 |
| 7 | `lives = -1`, `lifeLost.n` = 0 다음 −1 | T1: 2막 rock 판, lives 1, 더미 위에 착지(깔림)하는 같은 틱에 화산탄이 땅에 닿는다. T1b: 4-1, 건물 접지 깔림과 같은 틱에 번개. 퍼즈 boss-3-B-2 seed 1261 tap 703틱 | `combat.ts:271-283` `hurtPlayer`가 `s.over`도 dead 포즈도 보지 않는다. 앞선 `sim.ts:135`의 `loseLife` 뒤에 `act2.ts:189`(rock)나 `:169`(bolt)가 한 번 더 깎는다 |
| 15 | 보스 `hp = -7`, `bossHit.n = -7`. HQ 월하난무는 −10 | T4: 달 판 `hp=3`에서 천지개벽. T4b: HQ 견습 판 dalmuri 연타 | `boss.ts:381` `b.hp -= dmg`에 0 바닥이 없다. 받는 곳 `stageLogic.ts:59`는 채움만 `max(0,hp)`로 막고 글자는 음수를 그대로 찍는다 |
| 16 | `bonus.ticksLeft = -90` | T3: 버터바 1, 남은 5틱에 mukjul. 퍼즈에서 158번(bonus-4 seed 498 rand) | `sim.ts:748`이 매 틱 깎고 `:760` 끝 판정이 `!s.wazaRun`을 기다린다. 받는 곳 `hud.ts:258`이 음수 초를 그린다 |
| 20 | `reachOf` 54(sword+bare) · 46(hammer+bare) ≤ `PLAYER.H` 55 | 열거 15872 조합(C12). 실제로 sword+bare로 뛰며 밑면을 베면 8번 중 0번 맞는다(퍽 없으면 28번 중 14번, T2) | `perks.ts:243`이 상한만 자르고 하한이 없다. `player.ts:216` 주석의 「사거리 > 머리 높이」를 `tests/weapons.test.ts:30`은 무기 표로만 지킨다 |
| 36 | JSON 왕복한 상태의 미래가 다르다. 점수 17000 대 0, 층 5 대 6 | `alias.test.ts`: mukjul · dalmuri · nakgwan을 쓰고 15틱 뒤 `JSON.parse(JSON.stringify(s))`. `structuredClone`은 같다 | `types.ts:3`은 「완전 직렬화 가능」이라고 하지만 `wazaRun.stack`이 `s.stack`과 같은 객체를 가리키고, `sim.ts:296`이 `r.stack === stack`으로 동일성을 비교한다. 지금 src에 JSON 왕복 경로는 없다(잠복) |
| 41 | 공중(y=452.9)에서 지면 가드 `guardG`가 선딜을 마치고 선다 | `r8e.test.ts`: stage 4-1 diff2 seed 64 rand, crowbar/mukjul. 공중에서 번개를 맞고 게임오버 → `grantMercyLife` → 가드를 쥔 채 2333틱. 퍼즈에서 135번 | `sim.ts:644`가 공중 높이를 그대로 두고 포즈만 `idle`로 바꾼다. `player.ts:83`의 idle 분기는 `tryEnterGuard(s, false)`를 높이를 보지 않고 부른다. `player.ts:110-116` 주석이 막았다는 「허공 지면가드」와 같은 부류다 |
| 68 | 가드만 쥐면 72000틱(20분)이 지나도 안 끝난다 | T6 guard: `stage-1-B-0` · `stage-3-B-0`(견습). 목숨 3이 남고 보스도 안 죽는다 | 보스판에 시간 제한이 없다(`stage.ts` 보스판 빈 대본, `boss.ts` 패턴 루프). 가드가 견습 공격을 전부 막는다 |
| 69 | 튜토리얼이 4과(가드)에서 `hold=0`으로 멈춘다 | T6 mash(전부 누름) 72000틱 | `training.ts:56-66`의 4과는 가드 튕김을 기다리는데, 공격이 건물을 먼저 부숴 튕길 거리가 안 생긴다. 다시 내리는 쪽으로 안 이어진다 |

## 표

결과 칸 표기는 셋이다.
- 「구성상 성립(근거)」
- 「전수 열거 가능 · 영역 크기 N」
- 「속성 시험(증명 아님) · 판 수 · 반례 수」. 속성 판 수는 모두 퍼즈 6000판이다.

| 번호 | 불변 문장 | 기대는 자리 file:line | 이미 있는 가드 | 검증 길 | 결과 | 반례 재현 |
|---|---|---|---|---|---|---|
| 1 | 상태 안에 NaN · Infinity가 없다 | 전 core 산술 | `tests/core-fuzz.test.ts` nonFinite | 퍼즈 R1 | 속성 6000 · 반례 0 | |
| 2 | `combo` ∈ [0,999] 정수 | `combat.ts:26` addCombo | `core-fuzz.test.ts:80` | 퍼즈 R2 | 속성 6000 · 반례 0 | |
| 3 | 이벤트 `combo` ≤ 999 | `combat.ts:148` · `sim.ts:341,345` · `landmark.ts:184,187` → `renderer.ts:350` | 없음 | 퍼즈 R15b · T5 | **반례** | T5 |
| 4 | `score` ∈ [0,CAP] 정수 | `combat.ts` 점수 더하기 | `core-fuzz.test.ts:81` | R3 · R3b | 속성 6000 · 반례 0 | |
| 5 | `wazaGauge` ∈ [0,100] | `combat.ts` addGauge | `core-fuzz.test.ts:82` | R5 | 속성 6000 · 반례 0 | |
| 6 | `guardGauge` ∈ [0, guardMax(s)] (퍽 반영 상한) | `sim.ts:146` · `perks.ts:81` | `core-fuzz:83` (GUARD_GAUGE.MAX만 본다) | R5b | 속성 6000 · 반례 0 | |
| 7 | `lives` ≥ 0, `lifeLost.n` ≥ 0 | `sim.ts:546-557` loseLife · `combat.ts:271` hurtPlayer | `core-fuzz:85`(드물어서 못 잡음) | R6 · R15c · T1 · T1b | **반례** | T1 · T1b · boss-3-B-2 s1261 |
| 8 | `player.y` ≥ 0 | `player.ts:160` land · `:231` | `core-fuzz:84` | R8 | 속성 6000 · 반례 0 | |
| 9 | 무적 · poseTick ≥ 0, 입력 버퍼 ∈ [0,3] | `player.ts` 버퍼 | 없음 | R8f · R8g | 속성 6000 · 반례 0 | |
| 10 | `stack.y` ≥ 0, 층 hp ∈ [1,maxHp] | `combat.ts:121` · `building.ts` | 없음 | R11c · R11d | 속성 6000 · 반례 0 | |
| 11 | 스택 층 수 ∈ [1, totalFloors] | `combat.ts:204` destroyStack | `core-fuzz` 빈 스택 | R11 · R11b | 속성 6000 · 반례 0 | |
| 12 | `groundRocks` ∈ [0,3] | `act2.ts` | `core-fuzz` (≥0만) | R12 | 속성 6000 · 반례 0 | |
| 13 | `hitstop` ∈ [0,30] | `sim.ts:219-222` | 없음 | R16 | 속성 6000 · 반례 0 | |
| 14 | `stackSpawnCd` ≥ 0 | `spawner.ts` | 없음 | R17 | 속성 6000 · 반례 0 | |
| 15 | 보스 hp ≥ 0 | `boss.ts:381` → `stageLogic.ts:59` | 없음 | R18c · T4 · T4b | **반례** (퍼즈 0, 표적에서 나옴) | T4 · T4b |
| 16 | `bonus.ticksLeft` ≥ 0 | `sim.ts:748,760` → `hud.ts:258` | 없음 | R19 · T3 | **반례** | T3 · bonus-4 s498 |
| 17 | 버터바 destroyed ≤ total | `sim.ts:745-774` | 없음 | R19b | 속성 6000 · 반례 0 | |
| 18 | 지시서 step 범위 안, wait · hastyT ≥ 0 | `stage.ts:179` hastyDue · `:224` | 없음 | R21c · R21d | 속성 6000 · 반례 0 | |
| 19 | 종탑 wave 범위, 명물 몸 층 hp ≥ 1 | `landmark.ts:205` damageBody | 없음 | R22b · R22c | 속성 6000 · 반례 0 | |
| 20 | 무기 × 퍽 사거리 > PLAYER.H 55 | `player.ts:216` 주석 · `perks.ts:240-244` | `weapons.test.ts:30`(무기 표만) | C12 열거 · T2 | **반례** · 전수 열거 가능 · 영역 크기 15872 | C12 · T2 |
| 21 | liftOf ∈ (0,LIFT_MAX] · < ACT1_G[0]·8/120, guardMax ≥ MIN_TO_GUARD | `perks.ts` | 없음 | C13 · C14 · C14b | 전수 열거 가능 · 영역 크기 15872 · 성립 | |
| 22 | 점수는 판 안에서 줄지 않는다 | 점수 더하기만 있다 | 없음 | R3c | 속성 6000 · 반례 0 | |
| 23 | peakCombo 단조, 틱 끝에 ≥ combo | `sim.ts:226` | 없음 | R4 · R4b | 속성 6000 · 반례 0 | |
| 24 | 판 안에서 목숨이 늘지 않고, lifeLost 이벤트 수 = 잃은 목숨(부활 제외) | `sim.ts:546` · `items.ts` | 없음 | R6c · R6d | 속성 6000 · 반례 0 (7과 겹치는 틱은 7로 셈) | |
| 25 | 콤보 증가 = 유효 타격 이벤트 수 (CLAUDE 불변 4 · 5) | `combat.ts:26,137,148` | act2run 테스트(일부 모드) | R23 | 속성 6000 · 반례 0 | |
| 26 | 같은 건물에서 사라진 층 수 = 층 깨짐 이벤트 수 | `combat.ts:137` · butterCollapse | 없음 | R23b | 속성 6000 · 반례 0 | |
| 27 | 보스 hp + dmg = 처음 HP (보존) | `boss.ts:364,378` | 없음 | R18 · R18b | 속성 6000 · 반례 0 | |
| 28 | 보스 티어는 오르기만 한다 | `boss.ts` | 없음 | R18d | 속성 6000 · 반례 0 | |
| 29 | 2막 체크포인트는 단조 | `act2.ts` | `checkpoints.test.ts`(산술만) | R20 | 속성 6000 · 반례 0 | |
| 30 | 지시서 phase · step 단조 | `stage.ts:224-247` | 없음 | R21 · R21c | 속성 6000 · 반례 0 | |
| 31 | 명물 몸 층은 줄기만 한다 | `landmark.ts:205` | 없음 | R22 | 속성 6000 · 반례 0 | |
| 32 | `rngState`는 정해진 자리에서만 전진한다(스폰 = 층당 2~3회 + vary, 판 끝 `rngSkip`). Δ를 C⁻¹로 횟수로 바꿔 잼 | `spawner.ts:100-114` · `stage.ts:235` | 없음 | R25 | 속성 6000 · 반례 0 | |
| 33 | `rngSkip(s,n)` = `rngNext` n번 | `rng.ts:15` | 없음 | C23 (n 0..5000 × 시드 8) | 구성상 성립(`rng.ts:15` 32비트 덧셈) · 전수 40008 | |
| 34 | 진행 중 틱은 정확히 +1 | `sim.ts:72-93` | 없음 | R7c | 속성 6000 · 반례 0 | |
| 35 | 같은 씨앗 · 같은 입력 → 같은 상태(이벤트를 안 비워도 같음) | core 전체 · CLAUDE 불변 14 | `core-fuzz` 같은 씨앗 · `invariants-static`(Math.random 금지) | R24 (2번 돌림 + 안 비움) | 속성 480 · 반례 0 | |
| 36 | GameState는 JSON 왕복해도 같은 미래를 돈다 | `types.ts:3` · `sim.ts:296,354` | 없음 | T7 `alias.test.ts` | **반례** (structuredClone은 성립) | T7 |
| 37 | 끝난 판은 어떤 입력에도 안 바뀐다 | `sim.ts:72` `if (s.over) return` | 없음 | R7 · R27 | 구성상 성립(`sim.ts:72`) · 속성 0 | |
| 38 | 쪽지가 떠 있는 동안 틱이 안 간다 | `sim.ts:74` | 없음 | R7b | 구성상 성립(`sim.ts:74`) | |
| 39 | pose ∈ 9종, 보스 st ∈ 10종 | `types.ts:141` | 없음 | R8b · R18e | 속성 6000 · 반례 0 | |
| 40 | 깔림 ⇒ 땅, jump ⇒ 공중 | `sim.ts:431-522` · `player.ts:162` | 없음 | R8c · R8d | 속성 6000 · 반례 0 | |
| 41 | 지면 가드(선딜 끝) ⇒ 땅 | `player.ts:22,83,279` · `sim.ts:644` | 없음 (`act2flow.test.ts:212`는 땅에서만 부활) | R8e · `r8e.test.ts` | **반례** | stage 4-1-2 s64 |
| 42 | dead ⇔ gameover | `sim.ts:546` | 없음 | R9 | 속성 6000 · 반례 0 (7 틱 제외) | |
| 43 | cleared ⇒ lives > 0 · 지시서 done · clearTick 한 번만 | `stage.ts:247` clearStage | 없음 | R10 · R21b · R21e · R21f | 속성 6000 · 반례 0 | |
| 44 | 모드 플래그 쌍(stage · training · bonus · act2Phase · act2c · lm · boss ⇔ mode) | `sim.ts:665,676,711` 전이 | 없음 | R13 ~ R13g | 속성 6000 · 반례 0 | |
| 45 | boss와 lm이 같이 없고, 작전 판엔 perk가 없다 | `stage.ts` 시작 | 없음 | R13h · R13i | 속성 6000 · 반례 0 | |
| 46 | 깬 뒤엔 목숨 손실 · 안전모 · 드릴 소모 · 깔림 · 게임오버가 없고 wonAlready가 되돌아가지 않는다 | `combat.ts:266,273` | `core-fuzz`(격파 뒤 게임오버만) | R14 · R14b ~ R14d · R14g | 속성 6000 · 반례 0 | |
| 47 | 쓰러진 보스는 맞지 않고, hp ≤ 0 ⇒ defeated | `boss.ts:321` defeatBoss | 없음 | R18f · R18g | 속성 6000 · 반례 0 (T4도 st=defeated) | |
| 48 | (관찰) 깬 뒤 점수 · 콤보가 오른다 | `combat.ts:266` wonAlready 뒤 타격 | 없음 | I14e · I14f | 관찰 3 · 16 (stage-3-B, guardDenied+hit). 의도인지 판정 보류 | stage-3-B-0 s136 mash |
| 49 | 이벤트 kind ∈ 정해진 집합 | `types.ts` JuiceKind | 없음 | R15 | 속성 6000 · 반례 0 | |
| 50 | stackDestroy에 n이 있고, bossDefeat는 틱당 ≤ 1 | `combat.ts:204` · `boss.ts:321` | 없음 | R15d · R15e | 속성 6000 · 반례 0 | |
| 51 | WEAPON ↔ WEAPON_INK 키, LITE ⊆ WEAPON, MAT_HP · MAT_LIFT | `config.ts` | 일부 `weapons.test.ts` | C1 ~ C4 | 전수 열거 가능 · 영역 크기 31+13+9+1 · 성립 | |
| 52 | HAT.COMBO_AT · COMBO_MARK.STEPS · AUDIO.MILESTONES 오름차순, 부분집합 | `config.ts` | 없음 | C5 · C6 · C6b | 전수 열거 가능 · 영역 크기 20 · 성립 | |
| 53 | MAT_DIST 행 합 1 · 음수 없음, matDist(p)는 확률 | `config.ts` · `spawner.ts` | 없음 | C7 열거 5행 + C8 p 격자 10001 | 속성(격자 · 증명 아님) · 반례 0 | |
| 54 | chapterOf 단조 · 0~3 · 분모 ≠ 0 | `config.ts` | `checkpoints.test.ts`(경계값) | C9 격자 20001 | 속성(격자) · 반례 0 | |
| 55 | ARCADE_VARY.RATE 길이 = 구역 수 · [0,1], 쪽지 수 ≥ PERK_RUN.MAX | `config.ts` · `perks.ts` | 없음 | C10 · C11 | 전수 열거 가능 · 영역 크기 4+7 · 성립 | |
| 56 | JUICE hitstop 정수 ≥ 0 · 0이어야 할 키 넷 · 키 ⊆ JuiceKind | `config.ts` JUICE | 없음 | C15 · C15b | 전수 열거 가능 · 영역 크기 25 · 성립 | |
| 57 | BOSS 표(대포 x · 재조준 · 돌진 반 · 포효 · 티어) | `boss.ts:111,125,136,250` | 없음 | C16 | 전수 열거 가능 · 영역 크기 8 · 성립 | |
| 58 | LANDMARK · 난이도 표 | `landmark.ts` | 없음 | C17 | 전수 열거 가능 · 영역 크기 40 · 성립 | |
| 59 | WAZA_RUN 타 오름 · 터짐 뒤 타 없음 · 무적이 끝까지 덮음 · 6종 분기 | `sim.ts:296-354` | 없음 | C20 | 전수 열거 가능 · 영역 크기 6 · 성립 | |
| 60 | SUPPLY · BONUS · 무기 선택 칸 · 튜토리얼 높이 · 작전 시작 p · 등급 | `config.ts` | 일부 | C21 | 전수 열거 가능 · 영역 크기 60 · 성립 | |
| 61 | gaugePerHit ∈ [1,10] 단조 | `combat.ts` | 없음 | C22 콤보 0..999 | 전수 열거 가능 · 영역 크기 1000 · 성립 | |
| 62 | rngNext ∈ [0,1) | `rng.ts` | 없음 | C24 표본 2^20 | 속성(표본, 상태 2^32) · 반례 0 | |
| 63 | 어떤 입력열에도 advance가 예외를 던지지 않는다 | core 전체 | `core-fuzz` | R0 | 속성 6000 · 반례 0 | |
| 64 | 빈 입력이면 유한 틱 안에 끝난다(튜토리얼 제외, 키를 기다리는 설계) | 생성 · 깔림 | 없음 | T6 empty | 속성(케이스 45) · 전부 5043틱 안에 gameover | |
| 65 | STAGES id 유일 · par ≥ master · 30틱 단위 · 테마 · speed · 대본 파서 · 보스판 빈 대본 | `stages.ts` · `stage.ts` | `invariants-static`(Math.pow 금지) | C18 | 전수 열거 가능 · 영역 크기 13 · 성립 | |
| 66 | 대본 번개 cueTicks ≥ 1 | `stage.ts` emit | 없음 | C19 | 전수 열거 가능 · 영역 크기 36 · 성립 | |
| 67 | 튜토리얼 LESSONS 정합 | `training.ts:56-66` | 없음 | C25 | 전수 열거 가능 · 영역 크기 8 · 성립 | |
| 68 | 가드만 쥐어도 판이 유한 틱 안에 끝난다 | 보스판 시간 제한 없음 | 없음 | T6 guard | **반례** | stage-1-B-0 · 3-B-0 |
| 69 | 튜토리얼은 마구 눌러도 다음 과로 넘어간다 | `training.ts` 4과 | 없음 | T6 mash | **반례** | lesson 4 hold 0 |

## 스크립트 · 실행

실행 위치는 `D:\gunbbu-x100`이다. 모든 명령은 같은 config를 쓴다.

```
npx vitest run --config tmp/x100/inv-core/vitest.config.ts tmp/x100/inv-core/config-enum.test.ts   # C1~C25 → out/config.json
npx vitest run --config tmp/x100/inv-core/vitest.config.ts tmp/x100/inv-core/targeted.test.ts      # T1~T6 → out/targeted.json
npx vitest run --config tmp/x100/inv-core/vitest.config.ts tmp/x100/inv-core/alias.test.ts         # T7 → out/targeted.json
npx vitest run --config tmp/x100/inv-core/vitest.config.ts tmp/x100/inv-core/r8e.test.ts           # 41번 틱 기록
N=6000 T=4000 OUT=fuzz npx vitest run --config tmp/x100/inv-core/vitest.config.ts tmp/x100/inv-core/fuzz.test.ts   # 약 96초 → out/fuzz.json
```

퍼즈 끝에 `[vitest-worker]: Timeout calling "onTaskUpdate"`가 한 번 찍힌다. 시험 하나가 96초 동안 동기로 도는 탓에 생기는 RPC 시간 초과이고, 결과에는 영향이 없다(1 passed).

## 못 덮은 범위

- `src/core` 밖은 보지 않았다: render · ui · scenes · storage. 받는 쪽 소비처 세 곳만 읽었다.
- 판당 4000틱을 넘는 장기 판(부동소수 누적)은 T6의 3가지 입력만 돌렸다.
- 부활은 6번까지만 했다. 부활 때 sim 밖 씬 경로(광고 타이밍)는 흉내 내지 않았다.
- 쪽지 고르기는 퍼즈 입력이 아니라 기본 처리에 맡겼다. 열거는 C11뿐이다.
- JSON 왕복은 필살 4종을 한 시점에서만 비교했다.
- 바람 · 학 명물의 기하는 퍼즈로만 봤고 표적 시험은 없다.
- 이어하기 경로는 `continueFromCheckpoint` 한 길만 봤다.

---

# 2부 — 시뮬 밖 순수 로직

# 시뮬 밖 순수 로직 — 암묵 불변 조건 (2026-11-29)

범위: `src/storage.ts` · `src/meta/*` · `src/platform/iap.ts` · `ota.ts`(순수 판정) · `src/ui/resultLogic.ts` · `homeLogic.ts` · `src/content/*`. `src/core/`는 다른 담당.

## 개수 요약

- 암묵 불변 **46개** (아래 전체 표 행)
- 반례 **13건**(행 14 — U3 · T1은 같은 NaN 꼴이라 한 건) — 돈에 닿는 것 7 (C4 · C5 · C6 · I1 · I3 · C8 · M4)
- 행마다 주 판정: 반례 14 · 전수 열거로 증명 12 · 속성 시험 14 · 구성상 성립 5 · 미확인 1 (I1 · P4 · U3 · T1 · M3 · M4는 반례 밖 부분이 전수 · 속성으로 통과)

## 실험

- 스크립트: `D:\gunbbu-x100\tmp\x100\inv-meta\` — `lib.ts`(mulberry32 = `src/core/rng.ts` `rngNext` 재사용 · 결과 장부) · `storage.inv.ts` · `catalog.inv.ts` · `progress.inv.ts` · `mask.inv.ts` · `otaui.inv.ts` · `iap.inv.ts`
- 결과 원본: `tmp/x100/inv-meta/results.json` (행 id = 아래 번호)
- 실행(vitest include가 `tests/**`라 잠깐 심을 두고 끝나면 지운다):
  ```
  cp tmp/x100/inv-meta/run-shim.test.ts.txt tests/_x100_tmp_meta_all.test.ts
  npx vitest run tests/_x100_tmp_meta_all.test.ts --testTimeout=120000
  rm tests/_x100_tmp_meta_all.test.ts
  ```
  38 시험 · 약 21초. 시험은 실패하지 않고 판정을 results.json에 적는다.

## 반례 (돈 먼저)

| 번호 | 깨진 불변 | 최소 재현 | 깨진 값 | 원인 추정 |
|---|---|---|---|---|
| C4 ★ | 환불로 생긴 빚(음수 궤도조각 · 먼지)은 다시 벌 때까지 남는다 | `grantSku(b,'orbit_l','T1')` → `spendOrbit(b,840)` → `revokePaid(b,'T1')` → `grant(b,0,0)` | orbit -840 → **0** | `economy.ts:197-199` `grant()`가 합계를 `Math.max(0, …)`로 자른다. 부르는 곳 `scenes.ts:997`(미션 수령) · `1178`(상점 광고) · `1334`(광고 부활 `grant(save,0,0)`) · `1795`(판 먼지 `earnDust`). 먼지도 같다. `revokePaid` 머리 주석 · `storage.ts` `signed()`와 어긋남 — 사서 다 쓰고 환불받은 뒤 한 판이면 빚이 사라진다 |
| C5 ★ | 환불 회수는 그 결제로 생긴 것을 다 거둔다 | `grantSku(b,'king_set','K1')` → `takeRegular`×2 + `giveReward` → `revokePaid(b,'K1')` | orbit **+300** · `apron` 남음 · stamps 0 · got 2 | `catalog.ts:302-325`는 `regular.stamps`만 줄인다. 이미 받은 `REGULAR_STEPS` 보상은 장부(`PaidLine`)에 없다. ponytail 주석(`catalog.ts:300`)은 월급 · 특근만 적었다 |
| C6 | 〃 (알려진 누수) | 월급 봉투 30일 수령 뒤 환불 | orbit +450 · 장비 각 30 남음 | `catalog.ts:300` ponytail — 월급 칸 · 특근 칸 몫은 장부 밖 |
| I1 | 어디서 끊겨도 낸 돈 1 = 받은 것 1 | 반복 상품 · IndexedDB 없음 · 저장 성공 · 소비 성공 · 디스크 내리기 전 죽음 | 96 조합 중 1개: Play 소비됨 · 저장 지급 **0** | `iap.ts:134` `marks.put`이 IndexedDB가 없으면 표식 없이 true → 소비. 주석이 아는 한계(「더 나은 길이 없다」). 안드로이드 WebView엔 IndexedDB가 있어 실기기 확률은 거의 0 |
| I3 | 같은 결제 토큰은 두 번 지급하지 않는다 | `grantSku(b,'orbit_s','OLD')` → 다른 결제 64건 → `grantSku(b,'orbit_s','OLD')` | **true**(두 번째 지급) | `catalog.ts:254`는 `iapTokens`(`TOKEN_KEEP` 64)만 본다. 표식 길은 `ledger.has`(장부도 봄, `scenes.ts:1075`)가 막고, Play 목록 길(소비 실패가 3일 안에 64건 넘게 이어질 때)만 열린다. 현실성 낮음 |
| C8 | 결제는 줄 것이 있을 때만 판다 | 장비 각 999에서 `toolbox` 구매 | soldOut false · 지급 장비 `{}` | `kit.ts:57` `addItems`는 999에서 자르는데 `catalog.ts:223` `soldOut`은 마스크 상한만 본다. 도구함 200개급이라 현실성 낮음 |
| M4 | 만든 가면은 다음 실행에도 있다 | 한 장 남기고 만들기 · 지우기 999번 → 목록 `[m1000]` → `validMasks` | m1000 사라짐(빈 칸은 이미 씀) | `mask.ts:274` `createMask` 번호 = 최대+1은 m1000을 만들고, `mask.ts:208` `ID_RE /^m(\d{1,3})$/`는 m999까지만 읽는다. m1000 다음은 `idNo`=0이라 m1로 돈다. 999장을 만들어야 닿는다 |
| S4 | 읽은 저장은 다시 읽어도 같다(멱등) | `{"achieves":[{"id":"first_act2","count":1e999,"claimed":true}]}` | 1회 읽기 claimed true · count Infinity → 2회 읽기 **claimed false**(다시 수령 가능) · daily는 null로 날아감 | `storage.ts` `isProgress`(:318) · `isDailyState`가 `typeof number`만 보고 유한성은 안 본다. JSON `1e999` = Infinity → stringify = null. 조작한 저장에서만 생긴다 |
| S6 | 날짜 키 칸은 날짜 꼴이다 | `{attend:{key:'zzzz'},coffee:'9999-99',adDay:{key:'~'},daily:{dateKey:'zzz'}}` | 그대로 살아남음 | `progress.ts:302-315` · `storage.ts` `validateDayCount` · `coffee` · `isDailyState`가 문자열이면 받는다(`season.key` · `stages.first`만 정규식). 문자열이 오늘보다 큰 동안 출근 · 커피 · 상점 광고 · 교환 · 일일이 잠긴다. 시계를 크게 앞당긴 한 번으로도 생긴다(주석상 의도된 맞바꿈, 월급만 예외 처리) |
| P2 | 월급은 같은 날 키로 한 번 | 시계 +1일 수령 → -1일 → +1일 수령 | 같은 날 키 2회 | `progress.ts:156` 미래 키를 오늘로 내리는 설계. 총량은 `left`로 묶여 돈 손해는 없다(몰아 받기만 가능) |
| P4 | 매일 일당 둘째 단계(4개 수령)에 닿을 수 있다 | 같은 날 `ensureDaily(…, allowAd=true)` 뒤 `allowAd=false` | 366일 중 131일이 3칸 → 둘째 단계 영구 미달 | `missions.ts:357` 광고 칸만 걷고 채우지 않는다. `ads.ready()`는 플러그인 유무라 하루 안에 바뀌는 일은 드묾(셸 교체 · OTA) |
| M3 | 칸 채우기는 늘 끝난다 | `floodFill(cells, 1.5, 1, c)` | 끝나지 않음 | `mask.ts:132-150` 형식화 배열에 소수 첨자 쓰기가 무시돼 같은 칸을 계속 민다. 호출측 `maskEditor.ts:341` `Math.floor`가 막는 전제 · 가드 없음 |
| U3 · T1 | 순수 표시 함수는 모든 수에 정의된다 | `rollAt(NaN,…)` · `fmtGap(NaN)` | score NaN · "NaN" | `resultLogic.ts:142` `rollAt` · `content/stages.ts:176`. 호출측이 유한 값을 넘기는 전제 |

## 전체 표

| 번호 | 불변 문장 | 기대는 자리 file:line | 이미 있는 가드 | 검증 길 | 결과 | 반례 재현 |
|---|---|---|---|---|---|---|
| S1 | 어떤 원문(깨진 JSON · 배열 · 모르는 칸 · 틀린 타입 · 음수 · 1e300 · `__proto__`)이어도 `loadSave`는 예외 없이 돈다 | `storage.ts:168-197` | storage.test 일부 | 무작위 원문 2만 × 2 | 속성 시험 (40000) | — |
| S2 | 읽은 저장은 모양을 지킨다(유한 수 · enum · 장착은 소유물 · 가면 실재 · 상한) | `storage.ts:199-260` | storage.test 일부 | 〃 | Infinity 주입 땐 **반례**, 없으면 속성 시험 (20000) | S4 |
| S3 | `load(save(load(x))) = load(x)` (읽기-쓰기 왕복 · 멱등) | `storage.ts:199` · `:362` | 「왕복」 시험 1건 | 〃 | Infinity 땐 **반례**, 없으면 속성 시험 (20000). `salary.adUntil` 숫자 → "" → 빠짐은 무해한 비멱등 | S4 |
| S4 | 진행 count는 유한이다 | `storage.ts:318` `isProgress` · `:324` `isDailyState` | 없음 | 직접 재현 | **반례** | 위 표 |
| S5 | 재화는 유한이다 | `storage.ts:241` `signed()` | 없음 | 직접 | 구성상 성립(위 상한 없음 · 1e300 유지 · 조작 전용) | — |
| S6 | 날짜 키 칸은 날짜 꼴 | `progress.ts:302-315` · `storage.ts` | 없음 | 직접 | **반례** | 위 표 |
| S7 | 모르는 enum 값은 기본값(`homeJob` 꼴이 모든 enum 칸에) | `loadout.ts` `pickId` · `homeLogic.ts:15` · `storage.ts` `isValidShakeLevel` · `validateOpsGrade` | home-logic · storage.test | S2 술어 안 | 속성 시험 (S2b와 같이 20000) | — |
| C1 | 효율 ∈ {0} ∪ [150,∞) 정수 · 값 ≥ 0 · 100원 단위 · 가진 것이 늘면 값 비증가 · 1회 꾸미기 상품 품절 ⇔ 뺀 값 < 가격 | `catalog.ts:156-173` · `:229-239` | meta-monetize 표본 | 상품 17 × 그 상품 꾸미기 부분집합 전부 × noAds × 특근 칸 0~30 | 전수 열거로 증명 (8474) | — |
| C2 | 특근 수당 품절 ⇔ 오늘 사서 달 끝까지 갈 칸 값 < 가격 · reach ∈ [0,30] | `catalog.ts:233` · `season.ts` `rungsReach` | meta-monetize | 4달(윤년 2월 포함) 모든 날 × 점수 0~2400 | 전수 열거로 증명 (14278) | — |
| C3 | 상품 id 유일 · 꾸미기 ∩ 무기 · 필살 · 가면 = ∅ · 지급되는 꾸미기는 `sanitizeOwned`를 통과 · 이름표 있음 | `catalog.ts:58` · `loadout.ts:sanitizeOwned` | 겹침 셋만 문서 언급 | 표 전수 | 전수 열거로 증명 (63) | — |
| C4 | 환불 빚은 다시 벌 때까지 남는다 | `economy.ts:197` · `catalog.ts:302` | 「음수도 남는다」는 저장만 봄(meta-monetize:716) | 직접 | **반례 ★** | 위 표 |
| C5 | 환불 회수는 파생 보상(단골 도장)도 거둔다 | `catalog.ts:302-325` | 없음 | 직접 | **반례 ★** | 위 표 |
| C6 | 〃 월급 · 특근 칸 | `catalog.ts:300` | ponytail 주석 | 직접 | **반례(알려짐)** | 위 표 |
| C7 | 살아 있는 토큰당 지급 ≤ 1 · 회수 멱등 · blanks/items/stamps ≥ 0 · items ≤ 999 · 장부 = 실제 증감(첫 두 배 · 선물 포함) | `catalog.ts:252-331` | iap · meta-monetize 표본 | 무작위 구매 · 중복 토큰 · 환불 · 보유 맞대기 열 | 속성 시험 (30000) | — |
| C8 | 줄 것이 없으면 안 판다(장비 상한) | `catalog.ts:223` · `kit.ts:57` | 마스크 상한만 | 직접 | **반례(낮음)** | 위 표 |
| C9 | 지출 성공 ⇒ 잔액 ≥ 0 · 실패면 불변 · 음수 가격 거절 | `economy.ts:202-216` · `kit.ts:63` | economy.test 표본 | 잔액 -50~120 × 가격 표 | 전수 열거로 증명 (1710) | — |
| C10 | 첫 결제 선물 1번 · 재화 묶음 첫 두 배 1번 | `catalog.ts:257-271` · `:247` | meta-monetize | 상품 쌍 17×17 | 전수 열거로 증명 (289) | — |
| C11 | `grantSku`는 품절 상품(특근 이미 있음 · 마스크 상한 · 신입 쌍둥이)도 지급한다 — 막는 곳은 화면(`askBuy`)뿐 | `catalog.ts:252` · `scenes.ts:1104` | 없음 | 읽기 | 구성상 성립(UI 관문 의존) · Play가 미소비 같은 상품 재구매를 막아 겹침은 드묾 | — |
| I1 | 구매 → 지급 · 저장 → 표식 → 소비/승인이 어디서 끊겨도 복구 뒤 낸 돈 1 = 받은 것 1 | `iap.ts:180-197` · `:200-224` | iap.test 시나리오 12 | 반복 · 1회 × 저장 2 × 표식 2 × IDB 없음 2 × 소비 2 × 디스크 내림 2 × 죽음 2 = 96 | **반례 1/96**(IDB 없음만) · 나머지 전수 열거로 증명 | 위 표 |
| I2 | 결제 · 복구가 겹치고 같은 토큰이 표식 · Play 목록 · 이미 보유 길로 와도 1번 | `iap.ts:242` busy · `catalog.ts:254` | iap.test | 겹침 직접 | 속성 시험 (6) | — |
| I3 | 같은 토큰 두 번 지급 없음(기억 64 너머) | `catalog.ts:254` · `TOKEN_KEEP` | 없음 | 직접 | **반례(낮음)** | 위 표 |
| I4 | 1회 상품 환불 뒤 같은 토큰이 다시 오면 다시 준다 · 반복 상품은 못 받는다 | `catalog.ts:316-319` | meta-monetize | C7 열 안 | 속성 시험(C7에 포함) | — |
| P1 | `kstDateKey` 단조 · 바뀌는 순간 = KST 05:00 · `nextRollover(t)` ∈ (t, t+1일] · 기기 시간대 무관 | `missions.ts:309-322` | missions.test 표본 | 1년 분 단위 | 전수 열거로 증명 (527040) · 한계: 연도 1000~9999 밖은 문자열 순서가 깨진다 | — |
| P2 | 출근 · 커피는 같은 날 키로 한 번 · 월급 칸 소모 = 받은 횟수 | `progress.ts:70-79` · `:141` · `:155-165` | meta-monetize | 무작위 시계 2000열 × 60 | 출근 · 커피 속성 시험 · 월급 **반례(설계상 몰아 받기)** | 위 표 |
| P3 | 진행 ∈ [0, 목표] 유한 · 같은 날 같은 미션 1번 수령 · 일당 하루 ≤ 2단계 · 날짜는 앞으로만 | `missions.ts:352-547` · `progress.ts:102-115` | missions · meta-monetize | 무작위 시계 · 광고 · 이벤트 n(음수 · 0.5 · Infinity · NaN) 1500 × 80 | 속성 시험 (120000) | — |
| P4 | 매일 4칸 · 일당 둘째 단계 도달 | `missions.ts:329-365` · `progress.ts:105` | 없음 | 3년 × 광고 2 × 구역 4 | 뽑기는 전수 열거로 증명 · 같은 날 광고 칸 걷기는 **반례** | 위 표 |
| P5 | 모든 미션 · 실적이 도달 가능(트랙 또는 저장 값) · 목표 ≤ 최댓값 · id 유일 · 칭호 id 실재 · 신입 7칸 도달 | `missions.ts:255-292` · `progress.ts:200-208` · `:272` | meta-monetize 일부 | 표 전수(도감 최대 68) | 전수 열거로 증명 (63) | — |
| P6 | 시즌: rungNeed/rungsOpen 역함수 · 단조 · 한 번에 받든 나눠 받든 같은 몫 · 두 번 못 받음 · 달 넘김 1번 · 되돌린 달 안 굴림 | `season.ts:34-131` | meta-monetize | 점수 전 구간 × 특근 2 | 전수 열거로 증명 (616) | — |
| P7 | 상점 광고 하루 ≤ 5 · 교환 ≤ 10(저장 키별) · 먼지 ≥ 0 | `economy.ts:147-234` | economy.test | 무작위 시계 2000 × 60 | 속성 시험 (120000) | — |
| P8 | 특가는 한 번 닫히면 시계를 어떻게 돌려도 안 열린다 · 남은 시간 ≤ 처음 길이 · 산 특가 안 보임 | `offers.ts:46-87` | meta-monetize | 무작위 시계(±시간 · -300일) 3000 × 40 | 속성 시험 (120000) | — |
| P9 | 자격 시험은 정확히 응시료만 · 한 단계 · 결과 먼지 ≥ 0 / 단골은 받을 단계를 한 번씩 | `economy.ts:118-124` · `catalog.ts:115-124` | economy · meta-upgrade | 등급 · 건물 · 먼지 격자, 도장 0~25 × 단계 | 전수 열거로 증명 (356) | — |
| P10 | 실적 count는 저장 값을 따라 내려갈 수도 있다(도감 = 가면 장수 포함, 지우면 줄어듦) — 받은 건 안 건드림 | `progress.ts:224-237` | 없음 | 읽기 | 구성상 성립(중복 수령 없음 · 「처음 채움」 자막은 두 번 뜰 수 있음) | — |
| M1 | `MASK_PALETTE` 값 · 순서 고정 · 옛 판 → 새 판 왕복 · 새 판 `encode(cells(s)) = s` · 검정 ≠ 빈칸 | `mask.ts:10-74` | mask.test | 옛 판 칸 256 × 값 13 + 무작위 5000 | 전수 열거로 증명 (8328) | — |
| M2 | 임의 문자열 · 값에 `isMaskArt` · `maskCells` 전체성 · 깨진 값 = 빈 판 | `mask.ts:39-62` | mask.test | 2만 | 속성 시험 (20013) | — |
| M3 | HSL 왕복 오차 ≤ 4/255 · 채우기 · 선 · 가장자리는 판 안 · 늘 끝난다 | `mask.ts:94-158` | mask.test | 4096색 · 3000회 | 정수 좌표 속성 시험 · 소수 좌표 **반례(잠재)** | 위 표 |
| M4 | 가면 목록: 상한 100 · id 유일 · 쓰는 가면 실재 · 이름 정리 멱등 · 저장 왕복 장수 유지 | `mask.ts:208-330` | mask-book.test | 무작위 400 × 300 | 속성 시험 · 번호 m1000 **반례** | 위 표 |
| O1 | `compareVersions`는 전순서(반사 · 반대칭 · 전이) | `ota.ts:87-96` | ota.test 표본 | 400판 쌍 전수 + 세 판 20만 | 구성상 성립(정수 벡터 사전식) · 시험 통과. "1"="1.0"="1.x" 동치 | — |
| O2 | 서명이 틀리면 어떤 경우에도 받지도 예약하지도 않는다 | `ota.ts:44-56` · `:148` | ota.test(남의 키 · 서명 없음) | 1글자 변조 · 덧붙임 · 비움 · 타입 600 + 칸 경계 섞기 | 속성 시험 (601) · 적용 길은 signedOk 뒤 하나뿐(구성상) | — |
| O3 | 매니페스트 번들 주소의 출처 = 배포처 | `ota.ts:98-124` | ota.test | 표기 장난 10 × 꼬리 4, 3000 | 속성 시험 (3000) | — |
| U1 | `resultActs` · `resultFaces` 전체성 · 공격 키 늘 동작 · 동작 겹침 없음 · 옅음 ⇔ shut · 주홍은 열린 공격 키 · 일어나기 키 ⇔ canRevive | `resultLogic.ts:23-75` | result-logic.test | 문맥 28 × 닫힘 16 | 전수 열거로 증명 (448) | — |
| U2 | `gateStep`: 받은 키는 지난 표본에 열린 키 · 잠긴 표본 0 · 가드는 뗀 뒤 · 일어나기는 풀린 지 350ms 뒤 · 다음 shut = 잠금 ∨ 조용 미달 ∨ 보류 | `resultLogic.ts:108-131` | result-logic.test | 3000 × 120 표본 | 속성 시험 (360000) | — |
| U3 | 홈: `toJob` 닫힘 · 잠김 ⇔ 옅은 공격 키 ⇔ 쪽지 띠 없음 · 잠긴 외주로 착수 없음 · `stepJob` 왕복 · 회차 1~3 / `rollAt` 전체성 | `homeLogic.ts` 전체 · `resultLogic.ts:142` | home-logic · result-logic | 일감 8 × 기록 2 × 2 × 2 × 3 × 3 | 홈 전수 열거로 증명 · `rollAt(NaN)` **반례(잠재)** | 위 표 |
| T1 | 글 표가 코드가 찾는 키를 덮는다(지시서 13 · 지역 · 보스 퇴장 · 무기 31 · 필살 · 등급 · 칸 · regionOf -2~6 · 꾸미기 출처) · 만담 ≤ 24자 | `content/stages.ts` · `world.ts` · `screens.ts:286` · `overlay.ts:696`(가드 없는 `STAGE_TEXT[id].name`) | quips.test(24자) | 표 전수 + 만담 2만 | 전수 열거로 증명 · `fmtGap(NaN)` **반례(잠재)** | 위 표 |
| X1 | 특근 수당이 묵은 달 시즌에 붙지 않는다(지급 전에 달을 굴린다) | `scenes.ts:1066` `rollMonth` | 없음 | 읽기 | 구성상 성립 | — |
| X2 | 광고 경로 없는 환경(웹)엔 광고 미션을 안 낸다 | `missions.ts:332` | missions.test | P4에 포함 | 전수 열거로 증명(P4 뽑기) | — |
| X3 | 「이미 보유」 결제 오류가 지급 없는 성공으로 끝나지 않는다 | `iap.ts:274` | iap.test | 읽기 | 미확인(복구 건수 > 0이면 'ok' — 다른 상품의 복구도 1건으로 센다. 화면은 `fresh`로 거른다 `scenes.ts:1124-1128`) | — |

## 못 본 범위

- `scenes.ts` 흐름 전체(호출 순서 · 저장 타이밍)는 읽기로만 확인. 실제 앱 수명주기(숨김 저장 · `freezeSaves`)는 안 돌렸다.
- `platform/ads.ts` 네이티브 경로 · `native.ts` 진동 · `beacon.ts`는 순수 판정이 거의 없어 제외.
- `ui/stageLogic.ts`(GameState를 받는 함수)는 core 상태가 필요해 홈/결과만 봤다.
- 환불 서버(`ota/api/refund.ts`)와 Play 실제 동작(3일 자동 환불 · 미소비 재구매 거절)은 모형으로만 가정.

## 12-01 상태 갱신 (자체 루프 2 · 3판 · 위 표보다 이 절이 앞선다)
| 줄 | 지금 | 근거 |
|---|---|---|
| C02-n1 · n2 | 고침 | `landmark.ts` headBelow · `player.ts` contactWithStack ① · `props-bugs.test.ts` it |
| C5 · C6 | 고침(특근 칸 몫 · 그린 가면 칸은 한계) | `catalog.ts` revokePaid · takeBack · 장부 줄 steps · `meta-monetize` C5 · C6 |
| S6 · P4 | 고침 | `progress.ts` dayKey · `missions.ts` ensureDaily |
| X3 | 결함 아님 | 화면 buySku가 fresh로 거른다 |
| C8 · S4 | 이미 닫혀 있었음(표가 낡음) | `catalog.ts` soldOut 장비 상한 줄 · `storage.ts` progressOf `Number.isFinite` |
| U3 · T1 | 고침(3판) | `resultLogic.ts` rollAt · `stages.ts` fmtGap 유한 가드 · `tests/nan-guards.test.ts` |
| 48 | 그대로 둠 | 깬 뒤 점수 동결은 결과 점수를 바꾸는 판 설계 — 판 수치는 안 건드린다(자체 루프 규칙) |
| I1 | 알려진 한계로 둠 | IndexedDB 없으면 소비를 미루는 안은 그 기기에서 같은 상품을 다시 못 사게 해 더 나쁘다. 안드로이드 WebView에는 있다 |
| P2 | 설계로 둠 | 월급 몰아 받기 — 총량은 left로 묶여 손해 없음 |
| 68 · 69 | 결함 아님(판정) | LOOP1 대기열 2 · inv-core 주석 |
