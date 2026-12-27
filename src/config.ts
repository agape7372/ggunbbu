// 건뿌 — 전 튜닝 상수 단일 출처.
//
// ★2026-08-30 딱지 재분류. 이 파일의 어떤 숫자도 원작 exe 근거가 없다.
// 예전 [정본] 딱지 15건은 전부 계획 정본(나무위키 서술 기반 계획서)에서 왔고,
// 프로젝트 최초 커밋부터 검토 없이 존재하다가 값만 드리프트했다. 전량 강등했다.
//   [튜닝]   = 리메이크 밸런싱. 유래가 문서화된 값 (원작 근거 없음 ≠ 나쁜 값)
//   [검증요] = 유래 불명 드리프트. 왜 이 값인지 아무도 모른다 — 재판정 대상
// 원작 실측값과의 대조는 docs/ORIGINAL_BENCHMARK_2026-08-30.md §3 델타표가 정본이다.
// 여기에 원작 숫자를 복사하지 마라 — 사본이 늘면 그게 다음 드리프트다.
// 체크포인트 산술(30/40/148/168/180/228/230)은 tests/checkpoints.test.ts가 가드한다.

import type { GuestId, ItemId, PerkId, Theme, WeaponId } from './core/types';

export const TICK = 1 / 60;
export const TPS = 60;

// ── 화면/좌표 (논리 캔버스, 물리 y축: 지면=0, 위가 +) ─────────────
// ★08-30 사용자 지시("공간 너무 낭비야. 플레이화면이 더 넓어야지"): 논리 캔버스를 세로로 늘려
// 요즘 폰(19.5:9)에서 위아래로 남던 죽은 띠를 필드로 돌린다. 375×812 기준 배율이
// min(375/360, 812/780)=1.041 이 되어 띠가 사실상 0이 되고, 필드는 화면상 489px → 635px(+30%).
// ★시뮬은 안 건드린다 — FIELD_H/GROUND_Y는 렌더 뷰포트 상수고 core는 자기 단위(지면=0)로 돈다.
// 조작 존 높이(170)는 그대로. ★그 뒤 원작 물리 도입으로 정점이 555px가 됐다 — 필드(560)를
// 거의 꽉 채운다. 그래서 08-30 4차에 데드존 추종 카메라가 붙었다(CAMERA 주석).
export const VIEW = {
  W: 360,
  H: 780,
  FIELD_H: 610,          // 필드 하단선(= 지면). 하단은 조작 존
  // ★08-30 3차 감식: 필드를 키웠더니 "HUD와 낙하 건물이 같은 좌표를 놓고 부딪히는" 골격 문제가
  // 드러났다 — 건물이 화면에 들어오는 첫 250ms 동안 HUD 글자 뒤를 지난다(진입 = 반응이 가장
  // 필요한 구간). HUD에 자기 띠를 주고 필드는 그 아래에서 시작한다. 렌더 전용 상수 — core 무관.
  FIELD_TOP: 50,
  // 원작 실측 비율 이식: 건물 1채 = 화면폭 75%(480/640), 층 높이 = 화면높이 25%(120/480),
  // 캐릭터 높이 = 층의 0.82배(98/120). 세로 화면(360폭)에 균일 스케일 0.5625 적용.
  // ★08-30 정정: 여기 있던 "원작에 좌우 이동이 없다(사용자 원작 대조)"는 사실이 아니다.
  // 원작 디컴파일이 반박한다 — 3레인(x 136/256/376, 플레이어 +0x28 에 0·1·2 가드)과
  // 좌·우 대시 전용 상태함수 2개가 존재한다(벤치마크 §5-B). 단일 레인은 "원작에 없어서"가
  // 아니라 세로 360폭 모바일 조작성 때문에 고른 것이다 — 그 근거로만 유지한다.
  // ★2026-08-30 사용자 확정: **단일 레인 고정. 3레인 복원 제안·재질문 금지.**
  LANE_W: 270,                // 건물/세그먼트 폭 = 360의 75%
  LANE_X: [180] as const,     // 레인 중심 (단일 — 사용자 확정, 불변)
  BUTTER_W: 90,               // 버터바 폭 (좁은 낙하물 — 건물과 구분)
  FLOOR_H: 68,                       // 120 × 0.5625
  GROUND_Y: 610,         // 캔버스 픽셀상 지면 라인 (렌더 변환용) = FIELD_H
  // 적응형 해상도 [튜닝] — 저사양 폰에서 메인 캔버스 배율만 한 단계씩 낮춘다(세션 중 다시 올리지 않음)
  DPR_LADDER: [2, 1.5, 1] as const,
  ADAPT_WINDOW_MS: 1000,   // 최근 이 시간의 평균 프레임 간격을 본다
  ADAPT_SLOW_MS: 20,       // 평균 간격이 이보다 길면 느린 상태(50fps 미만)
  ADAPT_HOLD_MS: 2000,     // 느린 상태가 이만큼 이어지면 한 단계 내린다
  ADAPT_MAX_DT_MS: 100,    // 한 번 크게 멈춘 프레임은 이 값으로 자른다(백그라운드 복귀·GC 한 번에 안 흔들리게)
} as const;

// ── 카메라 (렌더 전용. 시뮬 y는 그대로) ─────────────────────────
// ★08-30 재설계: "발 1:1 추종(max(0, y-140))"을 실측 근거로 폐기 — QA 계측에서 체공의
// 75.9% 동안 지면·번개 예고·대포가 화면 밖이었다.
// 새 규칙: 플레이어가 필드 상단을 뚫으려 할 때만 최소로 딸려 올라간다. 정점이 필드 안이면
// cam=0 — 지면과 예고 마커가 항상 보인다. 이 기록 없이 추종 카메라로 되돌리지 말 것.
//
// ★08-30 4차 개정 — 위 기록을 지우지 않고 잇는다. 사용자 실플레이 영상 판정: "카메라가 고정
// 되어있잖아". 체감이 아니라 사실이었다 — 정점에서 cam = 555+55+24−610 = **24px**(필드 560의 4%).
// 벤치마크 §2가 원래 이걸 예고했다: "원작 점프 높이를 도입하려면 카메라부터 되살려야 한다."
// 08-30에 원작 점프(정점 555px)는 도입됐는데 카메라만 안 따라왔다 — 이 개정이 그 나머지 절반이다.
//
// ⚠ 폐기 사유였던 "지면 소실"은 **산술적으로 못 피한다.** 렌더가 `translate(0, cam)`이라
// 카메라가 올라가면 지면선(GROUND_Y=610 = 필드 클립의 바닥변)은 그만큼 화면 아래로 밀려
// 나간다. cam>0이면 지면은 화면에 없다. 필드 560px에 정점 555px를 담으면서 지면도 붙잡아
// 두는 구성은 존재하지 않는다 — 옛 규칙이 cam≈0을 고른 게 그래서였고, 그 대가가 붙박이 화면이었다.
// 그래서 "소실 0%"를 목표로 삼지 않는다. 대신 셋으로 관리한다:
//   ① MAX 150 — 지면은 필드 바닥에서 최대 150px 아래까지만. 폐기된 1:1 추종(정점에서 415px)의 36%.
//   ② ~~가변 점프가 짧은 탭을 cam=0으로 남긴다~~ ← 5차에 가변 점프 철거(단발 복귀). 대신 점프가
//      0.80초로 짧아져 **cam>0 구간 자체가 짧다** — 지면이 사라져 있는 절대 시간이 1/2.9로 줄었다.
//   ③ 지면 인디케이터 — cam>0이면 필드 바닥변에 지면선을 고정 표시한다(renderer.drawGame).
//      "내가 어디로 떨어지는가"는 카메라가 어디에 있든 화면에서 안 사라진다.
// 예고 마커(번개·대포)는 Wave 0-4가 이미 카메라 변환 밖으로 빼놨다 — 그쪽은 애초에 무관하다.
// 되돌리려면 이 세 줄부터 뒤집을 것.
//
// ★11-22 개정 — 사용자: "점프, 카메라 따라가기가 너무 역동적이지 않음. 원작처럼 높게 올라가서
// 다다다다다 쳐야 하는데". 재 보니 옛 규칙(발 높이 381px부터 · 상한 150)은 실제 판에서 한 번도
// 안 움직였다 — 뛰면 그 전에 건물 밑면에 막힌다(tests/air-climb.test.ts 기준선: cam 0).
// 이제 발이 FOLLOW_Y를 넘으면 1:1로 따라간다. 높이는 공중 베기 상한(PLAYER.AIR_CUT_CEIL)이 묶는다.
// 지면 소실은 그대로 못 피한다 — 지면 인디케이터(③)가 진다.
//
// ★11-22 2차 — 사용자: "원작 영상보고 고쳐봐". 원작 플레이 영상을 프레임 단위로 실측했다(벤치마크 §10):
// 오를 땐 발이 화면 높이의 16%(76/480px)만 떠도 카메라가 붙고 그 뒤로 화면 속 자리가 1px도 안 움직인다(보간 없음).
// 떨어질 땐 땅에 서 있을 때와 같은 자리에 묶인다 — 내려서는 순간 카메라는 이미 0이다. 그 사이 띠에선 안 움직인다.
// 그래서 보간(LERP 0.18)과 화면 안 묶기(KEEP_TOP · KEEP_BOTTOM)를 걷고 같은 식으로 옮겼다(core/camera.cameraClamp).
//
// ★11-22 3차 — 사용자: "점프했을때 땅이랑 너무 안떨어져서 답답해". 2차는 원작 비율(16%)을 그대로 옮겼는데
// 원작 화면은 4층 높이고 여기는 8.2층이라 같은 16%가 화면 맨 아래 띠에만 머문다: 건물 밑 점프(발 145px)가 화면에선
// 90px만 뜨고, 떨어질 땐 발이 화면 바닥 지면선에 붙은 채 내려왔다. 식(보간 없이 묶기)은 그대로 두고 화면 속 자리만
// 올렸다 — 오를 땐 RISE_Y, 떨어질 땐 FALL_Y. 시뮬 문턱(FOLLOW_Y · camera.holdSpawn)은 그대로라 판 실측은 안 바뀐다.
export const CAMERA = {
  FOLLOW_Y: 90,          // 시뮬 문턱 — 발이 이 높이를 넘으면 다음 건물 대기를 세운다(camera.holdSpawn). 화면 자리는 아래 둘
  RISE_Y: 270,           // 오를 때 발이 화면 바닥에서 머무는 높이 = 필드 560 × 48% [튜닝] (3차 220에서 더 띄움 · 사용자 요청) 건물 밑 점프는 화면이 안 움직이고 뜬 높이가 다 보인다
  FALL_Y: 160,           // 떨어질 때 발이 머무는 높이 [튜닝] 마지막 이만큼은 화면 안에서 땅으로 떨어진다
  MAX: 1400,             // 안전 상한(공중 베기 상한 + 솟는 높이보다 크게) [튜닝]
  GROUND_FADE: 150,      // 지면 인디케이터가 다 짙어지는 카메라 거리
  BG_PARALLAX: 0.35,     // 배경이 카메라를 따라오는 비율. 1.0이면 깊이 단서가 죽는다
  BG_MAX: 240,           // 배경이 내려앉는 한도(px) = 배경 · 구름을 위로 더 그려 두는 높이. 홈이 땅선을 내리는 170보다 크다
} as const;

// ── 플레이어 물리 ───────────────────────────────────────────────
export const PLAYER = {
  // ★2026-08-30 4차(원작 물리 도입, 사용자 확정): 원작 실측(벤치마크 §3: 초속 840px/s ·
  // 중력 360px/s² · 정점 980px=8.2층 · 체공 4.67s)을 층 비율 68/120 로 스케일해 GRAVITY 204 ·
  // JUMP_V0 476 으로 이식했다. 이전 값 1150/1780(정점 371px)의 경위는 git에.
  //
  // ★★08-30 5차 재개정 — **시간축만 리메이크 튜닝으로 분리한다.** 사용자 지시:
  //   "점프가 한번 누르면 슝 솟아야하는데 왜 누르고있게만들었어?"
  // 그 앞 4차에서 나는 원작 수치를 지키려고 **가변 점프(홀드 컷)**를 넣었다 — 수치는 지켰지만
  // 조작 문법을 바꿔버렸다. 원작 점프는 **단발 엣지**다. 홀드 계열(jumpHold·JUMP_CUT·FALL_MUL)은
  // 전부 철거했다. 그러면 느린 원인이 수치 하나만 남는다:
  //
  //   원작 체공 4.67초는 **원작에서 실제로 일어나지 않는다.** 벤치마크 §2-B 동적 실측 — 원작
  //   플레이어는 42px 오르고 낙하 건물 밑면에 막혀 vy가 리셋된다. 4.67초는 "장애물이 없을 때의
  //   이론값"이다. 리메이크는 **건물 없는 시간이 26%**(실기기 영상 43프레임 실측)라 그 이론값을
  //   온전히 겪는다 — 같은 숫자가 다른 게임을 만든다.
  //
  // 그래서 **"몇 층까지 닿는가"(정점 555px = 8.2층)는 원작 그대로 두고 시간축만 압축**한다.
  // 정점 보존식: h = v²/(2g). g를 k배 하면 v는 √k배, 상승시간은 1/√k배.
  //   GRAVITY 204→1735 (8.5배) · JUMP_V0 476→1388 (2.92배)
  //   → 정점 1388²/(2·1735) = **555.2px = 8.17층** (불변)
  //   → 상승 1388/1735 = **0.80초** · 체공 **1.60초** (4.67초의 1/2.9)
  // ⚠ 벤치마크 §3 "체공은 시간축이라 스케일 불변(4.67s=280f)"을 **의도적으로 깬다.** 원작 대조
  // 항목이 아니라 리메이크 튜닝으로 강등한 것이다 — 딱지도 [원작 이식]에서 [튜닝]으로 내렸다.
  // 원작 대조가 살아 있는 것은 **정점(8.2층)** 하나뿐. 되돌리려면 이 문단부터 뒤집을 것.
  GRAVITY: 1735,          // px/s² [튜닝] 정점 보존·시간축 압축 (원작 파생 204의 8.5배)
  JUMP_V0: 1388,          // px/s  [튜닝] 정점 555px = 8.17층은 [원작 이식] 그대로
  H: 55,                 // 원작 98 × 0.5625
  // 원작은 한 번의 참격이 "한 층"에 닿는다(참격 스프라이트 67px vs 층 120px).
  // 기존 128px는 40px 층 기준 3.2개 층을 동시에 때려 위치 선정을 무의미하게 만들었다.
  ATTACK_REACH: 68,       // = FLOOR_H (층 1개)
  // 원작 slash.wav = 88ms → 연타 주기 ~100ms(10타/s). 총 6f.
  ATTACK_PRE: 1, ATTACK_ACTIVE: 3, ATTACK_POST: 2,
  INPUT_BUFFER: 3,        // f
  // ★12-18 9판: 공중에서 누른 점프는 착지까지 이만큼 기다린다. 3f(버퍼 감쇠 뒤 실효 2f = 33ms)면 착지 직전에 누른
  // 점프가 거의 다 사라졌다 — 체공 1.6초 뒤 바로 다시 뛰려는 손이 「눌렀는데 안 뛴다」가 된다. 10f = 착지 전 실효 8f(133ms, 흔한
  // 점프 버퍼 값) + 착지 틱 · 감쇠 몫 2f. tests/land-jump-buffer.test.ts가 실효 창을 잰다
  LAND_JUMP_BUFFER: 10,   // f [튜닝]
  GUARD_STARTUP_GROUND: 4, // f — "착지 직후 점프가드 불가"의 근원
  GUARD_TAP: 7,           // f — 톡 누른 땅 가드가 버티는 길이(선딜 4 + 받는 틱 셋) [튜닝]
  GUARD_BREAK_STUN: 20,
  HIT_IFRAMES: 90,
  PIN_ESCAPE_IFRAMES_LIFT: 60,
  PIN_ESCAPE_IFRAMES_ATK: 90,
  PIN_REPEAT_TICKS: 120,  // 깔림 방치 시 라이프 반복 손실 주기
  PIN_Z_DMG: 5,           // 깔린 채 공격(Z) — 최하층에 주는 대미지
  // 깔림 유예(9판 · 사용자 승인 12-18): 마지막 한 층이 Z 한 번에 깨질 만하면 목숨을 이만큼 늦게 뺀다.
  // 그 사이 Z로 그 층을 깨면 목숨 · 콤보를 안 잃는다(늦게 누른 손을 봐준다 — 점프 선입력과 같은 8틱)
  PIN_GRACE_TICKS: 8,
  // ★08-30 4차 [사용자 증언] 방치 손실은 자비 바운스를 동반한다(sim.stepPinned 주석 참조).
  // 이 무적은 **튕긴 프레임의 겹침만** 넘기는 최소치다. 탈출 무적(60/90f)을 쓰면 스택 왕복
  // (≈47f)보다 길어서 다시 내려앉아도 안 깔린다 = "쿵"이 사라진다. 늘리기 전에 왕복 틱수부터 재라.
  PIN_TIMEOUT_IFRAMES: 12,
  // ★11-22 공중 베기 — "원작처럼 높게 올라가서 다다다다다"(사용자). 기준선은 뛰어서 연타해도 공중 타격 1번 뒤
  // 전부 헛스윙이었다(벤 건물은 떠밀려 올라가고 몸은 떨어진다 · 층이 깨져도 위층이 내려앉아 밑면이 안 오른다).
  // 벤치마크 §5 세부 1 「공중 공격은 층을 부수며 오른다 — 원작 게임감의 고갱이」의 리메이크 판:
  //   ① 공중에서 벤 건물엔 AIR_HANG_TICKS 동안 매달린다(다음 베기가 닿는다)
  //   ② 공중에서 맨 아래층을 깨면 위층이 내려앉지 않고 밑면이 한 층 올라가며 몸이 AIR_CUT_RISE_V로 솟는다
  // 땅에서 벤 층은 그대로 내려앉는다(땅 연타 균형 · 봇 실측은 안 바뀐다).
  AIR_HANG_TICKS: 14,     // [튜닝] 연타 5타/s(12틱)까지 이어진다
  AIR_HANG_GAP: 6,        // px — 매달린 동안 이 틈까지는 밑면에 다시 붙인다
  // 11-22 2차: 원작은 층을 깨도 속도가 안 끊긴다(영상 실측 640px/s 그대로 · 0.2초에 한 층). 900일 땐 한 층을 5틱에 솟고
  // 다음 베기까지 서 있었다(13틱 중 8틱 멈춤). 520이면 붕괴 히트스톱 말고는 안 선다 — 깨는 박자(약 13틱)는 그대로다.
  AIR_CUT_RISE_V: 520,    // px/s [튜닝] 한 층(68px)을 다음 베기까지 8틱쯤에 오른다
  // ponytail: 밑면이 이 높이를 넘으면 층이 다시 내려앉는다 — 2막 108층 탑을 타고 5000px까지 오르지 않게. 더 높이 올릴 땐 2막 낙뢰 흐름부터 본다
  AIR_CUT_CEIL: 1000,
  LIVES: 3,
} as const;

// ── 스택(건물) 물리 ─────────────────────────────────────────────
export const STACK = {
  // 타격 밀어올림. 원작 설명서 "방어를 콤보보다 먼저 익혀라" = 연타만으로는 못 버티고
  // 가드 바운스가 주 방어 수단이어야 한다 → 연타 주기(100ms) 대비 작게.
  HIT_LIFT_V: 80,
  // 아래 둘 = 계획서 700/400 을 FLOOR_H 40→68 이식 때 ×1.7 동반 스케일(커밋 00c7416).
  // 파생 근거는 있으나 원작 근거는 없다. ⚠원작은 공중 가드 반동이 방향부터 다르다 — §3 참조.
  GUARD_GROUND_V: 1190,    // 지면 가드 바운스 [튜닝]
  GUARD_AIR_V: 680,       // 공중 가드 바운스(스택을 띄움) [튜닝]
  // ★2026-08-30 사용자 확정: 공중가드 반동은 원작을 따른다 — 바운스 성공 시 **플레이어가
  // 아래로 튕긴다**(원작 `FUN_00405490` 포즈10: vy=8.0px/f=480px/s 아래로, ×68/120 스케일).
  // 스택 띄우기(GUARD_AIR_V)는 별개로 유지 — "점프가드로 건물 띄워 버티기"는 계획 정본 루프고,
  // 원작의 건물 층 처리기는 공중가드 포즈를 아예 안 다룬다(대응물 없음, 벤치마크 §5).
  // ★10-28 원작 대조 검수: 272(= 480 × 68/120)는 4차 시간축 값이었다. 5차가 초속을 2.92배로 올릴 때
  // 같이 안 올라 초속 대비 반동이 원작의 0.34배로 줄어 있었다. 반동/초속을 원작 비율(8.0/14.0 px/f,
  // 벤치마크 §3·§5)로 묶어 시간축을 또 바꿔도 따라가게 한다 — 현행 793.
  GUARD_AIR_RECOIL_V: Math.round(PLAYER.JUMP_V0 * 8 / 14), // 플레이어 하향 반동 px/s [원작 이식]
  PIN_ESCAPE_V: 850,      // 깔림 '하' 탈출 띄우기
  PIN_MERCY_V: 680,       // 깔림 Z 실패 자비 바운스
  GUARD_ZONE_GROUND: 66,  // building.y ≤ 66(플레이어 키 55 + 여유) 에서 지면 가드 판정
  GUARD_ZONE_AIR: 12,     // |building.y − (footY + PLAYER.H)| ≤ 12
  /** 용오름이 띄운 건물 밑면이 닿는 가장 높은 자리 */
  WAZA_LIFT_TOP: 440,
  SPAWN_Y: 720,           // 화면 밖 위
  RESPAWN_TICKS: 45,      // 완파 후 다음 스폰
  // ★08-30 7차: 완파 후 스폰까지의 공백에 아무 신호도 없었다(사용자 영상 판정) — 화면이 빈 채로
  // 0.75초(버터바는 1.5초) 흐르고 건물이 툭 떨어진다. 남은 카운트가 이 값 이하면 예고 마커를 띄운다.
  // 렌더 전용 상수 — 시뮬 타이밍은 안 건드린다. [튜닝]
  SPAWN_CUE_TICKS: 30,
  // 페이즈별 낙하 물리 [g_b px/s², V_TERM px/s]
  ACT1_G: [1530, 3400] as const,       // p=0 → p=1 선형
  ACT1_VTERM: [238, 714] as const,    // 238 + 476·p^0.7
  // 12판: 153 · 생김 720 · 첫 출발 3초로는 가장 높이 뛰어 필살까지 써도 1회차 7/8 · 2회차 6/7이라 「완벽」을 받을 수 없었다.
  // 지금 값(생김은 화면 맨 위 camera.spawnTopY) = 1 · 2회차를 하나도 안 놓치면 2초쯤 남기고 끝난다. 100겹이 든 3회차는 땅에서만 베면 필살이 있어야 하고, 뛰어 매달려 베면 없이도 된다(12-25 밑면 차단 뒤). tests/butter.test.ts가 지킨다
  BUTTER_G: 1020, BUTTER_VTERM: 220,
  // 12-27: 4080 · 952였다. 아케이드 낙하를 2구역 가운데서 멈춘 뒤로(12-24) 1막에서 본 가장 빠른 집의 곱절이 되어, 사람 흉내 다섯이 모두
  // 여기서 3초 만에 목숨 셋을 잃었다(그 뒤 관문은 다 넘는다). 지금 값은 다섯이 다 넘고 목숨 하나쯤 잃는다. tests/act2gate.test.ts
  CATHEDRAL_G: 2400, CATHEDRAL_VTERM: 620,
  TOWER_G: 1190, TOWER_VTERM: 170,
  /** 마천루가 생기는 높이 — 화면 맨 위 바로 위. 천천히 내려오는 건물이라 SPAWN_Y(720)에서 내리면 막간 뒤 1초 가까이 빈 하늘만 보인다 */
  TOWER_SPAWN_Y: 566,
  /** 필살이 마천루를 띄우는 빠르기. 깔림 탈출(850)로 띄우면 천천히 내려오는 이 건물만 303px 떠서, 필살을 쓸 때마다 3~4초를 빈 하늘 밑에서 기다렸다.
   *  지금은 110px쯤 떠서 필살 자세(48틱)가 풀리고 곧 다시 벤다 */
  TOWER_SPECIAL_V: 520,
  ROCK_G: 1700, ROCK_VTERM: 544,
  TOKOTON_G_MAX: 4080, TOKOTON_VTERM_MAX: 952,
} as const;

// ── 무기 [튜닝] ──────────────────────────────────────────────────
// 대미지는 전부 1, 공격 프레임(1/3/2)도 전부 같다 — 체크포인트가 층 HP 합(=타격 수)이고,
// 프레임을 무기마다 바꾸면 3f 입력 버퍼 안에서 탭이 버려진다(10-25 반론 실측: 8탭/s에 오함마 50% 유실).
// 그래서 무기는 세 칸을 바꾼다: 사거리(건물 판정창 위끝) · 띄우기(타격 밀어올림) · 필살 게이지 배율.
// 11-20 연장 여덟(삽 · 비계 파이프 · 전동 드릴 · 곡괭이 · 코어 드릴 · 굴착 드릴 · 착암기 · 다이아 드릴)과 대검 다섯(벽돌 · 철근 · 번개 · 크레인 · 먹)은
// 세 칸에 고유 규칙 하나를 더한다(아래 선택 칸). 11-21 원소 대검 다섯(불새 · 해일 · 고압선 · 고드름 · 그림자)도 하나씩. 무기는 모두 서른한 자루다.
// 고유 규칙도 대미지 · 프레임 · 띄우기 상한 · 층 HP를 건드리지 않는다(2막 30/138타는 그대로 · tests/weapons.test.ts).
// 예외 = 원소 대검 셋(해일 · 고압선 · 그림자)이 베기 대미지를 늘리는 것 — 1막 · 토코톤만이라 2막 · 지시서 셈은 그대로다.
// core는 무기 id로 가르지 않고 이 칸만 읽는다. 칸 값은 봇 비교(tests/weapon-measure.test.ts)로 맞췄다.
//   ⚠ 띄우기 상한: 연타 1주기(7f) 동안 건물이 **1막 어디서든 가라앉아야** 한다 — 안 그러면
//   "연타만으로는 못 버틴다"(STACK.HIT_LIFT_V 주석)가 깨진다. 조건 lift < ACT1_G[0]·8/120 ≈ 102.
//   tests/weapons.test.ts가 지킨다.
//   ⚠ 사거리는 건물(1막·대성당·마천루)에만 먹는다. 2막 표적은 ACT2.REACH·BOSS.HIT_REACH 고정.
// shake = 타격·층붕괴 흔들림 배율(렌더 전용).
export interface WeaponSpec {
  reach: number;
  lift: number;
  gauge: number;
  shake: number;
  /** 땅 가드로 튕겨도 콤보가 0이 되지 않고 이 몫(0~1)이 남는다. 다 남기면 콤보가 999까지 안 끊겨 점수(기본 × 콤보)가 흑철의 1.7배였다(봇 실측) */
  keepCombo?: number;
  /** 층이 무너질 때마다 필살 게이지 +이 값(무기 배율 안 곱함 · 상한 100) */
  collapseGauge?: number;
  /** 공격 키를 누르고 있으면 이 틱마다 벤다(탭은 그대로). 쥔 채 나간 반복 타격은 건물을 밀어 올리지 않고 holdPull만큼 끌어내린다(combat.tryHitStack) */
  holdRepeat?: number;
  /** 쥔 채 반복 타격 한 번에 건물을 끌어내리는 높이(px) — 끝속도에 안 막히게 높이를 바로 깎는다. 구층탑(끝속도 6.9)도 쥐고만 있으면 금방 깔린다.
   *  2막은 끌어내리지 않는다. 무기마다 다르다: 쥐고 갈다가 다시 누르는 손이 탭보다 낫되 철거칼 사용자 × 1.25를 넘지 않게(tests/weapons.test.ts · 11-22 봇 실측) */
  holdPull?: number;
  /** 있으면 누르고 있는 동안 벨 때마다 holdRepeat 간격이 1틱씩 줄어 이 값까지 빨라진다. 떼면 처음으로 */
  holdMin?: number;
  /** 콤보가 높을수록 필살 게이지 배율에 더한다: 콤보 100에서 +이 값(그 위는 같다) */
  comboGauge?: number;
  /** 이 횟수만큼 깔려도 목숨을 안 잃고 빠져나온다(판 시작에 든다) */
  pinSave?: number;
  /** 쓴 pinSave는 건물을 이 채 수만큼 부수면 하나씩 다시 찬다(pinSave를 넘지 않는다) */
  pinSaveEvery?: number;
  /** 가드로 튕길 때마다 필살 게이지 +이 값(배율 안 곱함 · 상한 100) */
  guardGauge?: number;
  /** 가드 튕김 속도(땅 · 공중) 배율 */
  guardLift?: number;
  /** 발이 땅에서 떨어져 있으면 사거리 +이 값 */
  airReach?: number;
  /** 필살을 쓰면 게이지가 0이 아니라 이 값에서 다시 시작한다 */
  gaugeKeep?: number;
  /** 콤보 100까지 띄우기에 곧게 더한다: lift + comboLift × min(콤보, 100)/100. 합은 PERK_RUN.LIFT_MAX에서 자른다(perks liftOf) */
  comboLift?: number;
  /** 콤보 100까지 사거리에 곧게 더한다: reach + comboReach × min(콤보, 100)/100(크레인 comboLift와 같은 꼴). 끊기면 처음 길이. 합은 PERK_RUN.REACH_MAX에서 자른다(perks reachOf) */
  comboReach?: number;
  /** 층을 무너뜨린 타격은 콤보가 이 값만큼 더 오른다 */
  collapseCombo?: number;
  /** 깔려서 목숨을 잃고 판이 이어지면 필살 게이지 +이 값(안전모 · 굴착 드릴 구제 · 마지막 깔림 · 튜토리얼은 없음) */
  pinGauge?: number;
  /** 가드를 쥐고 있는 동안 방어 게이지 소모에 이 배율 */
  guardDrain?: number;
  /** 목숨이 하나 남으면 필살 게이지 배율에 이 값을 곱한다 */
  lastLifeGauge?: number;
  /** 1막 · 토코톤(구역 작전 포함)에서 건물 낙하 중력 · 종단 속도에 이 배율 */
  fallMul?: number;
  /** 깔려도 콤보가 0이 되지 않고 이 몫(0~1)이 남는다(삽 keepCombo와 같은 꼴) */
  pinCombo?: number;
  /** 건물 완파 보너스 점수(SCORE.DESTROY_BONUS)에 이 배율 */
  destroyMul?: number;
  /** 스스로 채운 게이지로 필살을 쓰면 게이지가 바로 한 번 다시 찬다(그 두 번째는 다시 채우지 않는다) */
  wazaEcho?: boolean;
  // ── 11-21 새 전설 다섯(불새는 위 comboReach). 아래 넷(대미지 · 낙하를 바꾸는 칸)은 1막 · 토코톤만 — 2막 30/138타 · 지시서 기록 · 튜토리얼은 그대로(building arcadeRule)
  /** 콤보가 이 수의 배수가 되는 베기는 같은 층을 한 번 더 깎는다(대미지 2) */
  comboDouble?: number;
  /** 베기로 층을 이 번 무너뜨릴 때마다 한 번, 남은 맨 아래층에 대미지 1(그 층이 무너지면 콤보 없이 층 깨기) */
  collapseChain?: number;
  /** 가드로 튕긴 건물이 이 틱 동안 얼어 멈춘다(그동안 벨 수 있다) */
  guardFreeze?: number;
  /** 베기가 건물에 이 틱 넘게 안 닿았다가 닿은 첫 베기는 맨 아래층을 통째로 깬다 */
  restBreak?: number;
  /** 점수 무기(무기 루프) — 조건이 맞는 베기는 두 번 깎는다(1막 · 토코톤). 가드로 튕긴 뒤 이 틱 안 첫 베기 */
  counterTicks?: number;
  /** 단단한 층(hard) · 금고 층을 칠 때 */
  hardDouble?: true;
  /** 용접한 층(12판)을 칠 때 */
  weldDouble?: true;
  /** 깔림에서 가드로 빠져나올 때 맨 아래층을 뜯어낸다(1막 · 토코톤) */
  pry?: true;
  /** 공중(몸이 땅에서 뜬 채)에서 벨 때 */
  airDouble?: true;
  /** 필살 게이지가 가득 찬 동안 베기가 층을 두 번 깎는다(레미콘 · 1막 · 토코톤만) — 쏘면 잃는다 */
  fullDouble?: true;
  /** 막차 대검: 건물 밑면이 발에서 이 높이(px) 안까지 내려와 있을 때 벤 베기는 두 번 깎는다(1막 · 토코톤). 깔리기 직전까지 버틴 값 */
  lowDouble?: number;
}
export const WEAPON: Record<WeaponId, WeaponSpec> = {
  sword: { reach: PLAYER.ATTACK_REACH, lift: STACK.HIT_LIFT_V, gauge: 1, shake: 1 },
  hammer: { reach: 60, lift: 95, gauge: 1, shake: 1.6, collapseChain: 6 }, // 띄우기 ↑ · 여섯째 층마다 아래층까지 울림(12판) / 사거리 ↓
  crowbar: { reach: 88, lift: STACK.HIT_LIFT_V, gauge: 0.8, shake: 1, pry: true }, // 사거리 ↑ · 깔림에서 가드로 나오며 층을 뜯음(12판) / 필살 ↓
  grinder: { reach: PLAYER.ATTACK_REACH, lift: 72, gauge: 1.5, shake: 0.8, weldDouble: true }, // 필살 ↑ · 용접한 층을 두 번 깎음(12판) / 띄우기 ↓
  // 연장 일곱(11-20 다섯 → 맨홀 뚜껑 빼고 드릴 셋). 세 칸 + 고유 규칙 하나
  shovel: { reach: 66, lift: 82, gauge: 0.8, shake: 1.1, keepCombo: 0.5 },
  pickaxe: { reach: 72, lift: 78, gauge: 0.8, shake: 1.2, collapseGauge: 2 },
  jackhammer: { reach: 64, lift: 76, gauge: 0.95, shake: 1.5, holdRepeat: 8, holdPull: 4 },
  pipe: { reach: 65, lift: 80, gauge: 1, shake: 1, airReach: 26 },
  drill: { reach: 60, lift: 84, gauge: 1.05, shake: 0.9, holdRepeat: 10, holdMin: 7, holdPull: 6 },
  coredrill: { reach: 70, lift: 76, gauge: 0.85, shake: 1, comboGauge: 0.5 },
  auger: { reach: 70, lift: 84, gauge: 0.75, shake: 1.5, pinSave: 1, pinSaveEvery: 25 },
  diadrill: { reach: 64, lift: 92, gauge: 1.15, shake: 1.2, holdRepeat: 7, holdPull: 7 }, // 전설 · 처음부터 전동 드릴의 끝 간격
  // 대검 — 모두 맞교환(철거칼보다 나은 칸과 못한 칸이 함께 있다). 무쇠 · 유리 말고는 고유 규칙이 하나씩 있다(11-20)
  iron: { reach: 78, lift: STACK.HIT_LIFT_V, gauge: 0.9, shake: 1.2 },   // 사거리 ↑ / 필살 ↓
  brick: { reach: 62, lift: 92, gauge: 0.95, shake: 1.5, guardLift: 1.2 }, // 띄우기 ↑ · 가드 튕김 ↑ / 사거리 ↓
  rod: { reach: 80, lift: 70, gauge: 0.9, shake: 1.1, guardGauge: 10 },   // 사거리 ↑ · 가드가 필살을 채움 / 띄우기 ↓
  glass: { reach: 90, lift: 58, gauge: 1.3, shake: 0.8 },                  // 사거리 · 필살 ↑↑ / 띄우기 ↓↓
  saw: { reach: 66, lift: 70, gauge: 1.1, shake: 0.9, collapseCombo: 2 },  // 층 붕괴 콤보 ↑ · 필살 ↑ / 띄우기 ↓
  hazard: { reach: 72, lift: 84, gauge: 0.85, shake: 1.2, pinGauge: 100 }, // 깔리면 필살 가득 · 사거리·띄우기 조금 ↑ / 필살 ↓
  beam: { reach: 64, lift: 98, gauge: 1, shake: 1.7, guardDrain: 0.6 },  // 가드가 오래 · 띄우기 ↑↑ / 사거리 ↓
  flame: { reach: 76, lift: 72, gauge: 1.2, shake: 1.1, lastLifeGauge: 2 }, // 목숨 하나면 필살 ×2 · 사거리·필살 ↑ / 띄우기 ↓
  frost: { reach: 80, lift: 68, gauge: 0.9, shake: 1, fallMul: 0.88 },    // 건물이 천천히 · 사거리 ↑↑ / 띄우기 ↓
  onyx: { reach: 92, lift: 92, gauge: 0.7, shake: 1.5, pinCombo: 0.5 },  // 깔려도 콤보 절반 · 사거리·띄우기 ↑↑ / 필살 ↓↓
  gold: { reach: 74, lift: 72, gauge: 1.5, shake: 1.3, destroyMul: 1.5 }, // 완파 점수 ↑ · 필살 ↑↑ / 띄우기 ↓
  thunder: { reach: 82, lift: 72, gauge: 1, shake: 1.3, gaugeKeep: 20 },  // 필살 뒤 게이지가 남는다 / 띄우기 ↓
  crane: { reach: 78, lift: 62, gauge: 1, shake: 1.6, comboLift: 36 },     // 콤보가 쌓일수록 띄우기 ↑ / 처음엔 띄우기 ↓↓
  brush: { reach: 74, lift: 86, gauge: 0.7, shake: 1.1, wazaEcho: true },   // 필살을 바로 한 번 더 / 필살 ↓↓
  // 11-21 원소 다섯(사용자 영상 「이펙트 생긴게 다르잖아」). 값은 봇 비교로 맞췄다(기존 전설 점수대 안 · 흑철 아래)
  phoenix: { reach: 68, lift: 84, gauge: 0.9, shake: 1.3, comboReach: 16 },  // 콤보가 쌓일수록 사거리 ↑(콤보 100에서 84) · 띄우기 ↑ / 처음엔 철거칼만큼 · 필살 ↓
  tide: { reach: 76, lift: 78, gauge: 0.95, shake: 1.4, comboDouble: 10 },   // 콤보 10마다 두 번 깎는다 / 띄우기 · 필살 ↓
  volt: { reach: 80, lift: 74, gauge: 1, shake: 1.2, collapseChain: 2 },     // 층 둘을 깰 때마다 위층에 전류 / 띄우기 ↓
  icicle: { reach: 84, lift: 70, gauge: 0.95, shake: 1, guardFreeze: 18 },   // 가드로 튕긴 건물이 얼어 멈춘다 / 띄우기 ↓
  shade: { reach: 70, lift: 86, gauge: 0.9, shake: 1.4, restBreak: 90 },     // 쉬었다 친 첫 베기는 층째 / 필살 ↓
  // 점수 무기(무기 루프 12-18) — 아케이드 최고 기록 30만 · 60만 · 100만. 조건부 두 번 깎기 한 가족 · 값은 봇 비교로 맞춘다
  chain: { reach: 74, lift: 76, gauge: 1, shake: 1.3, counterTicks: 120 },  // 가드로 튕긴 뒤 첫 베기 둘(튕긴 건물이 돌아오는 데 80~100틱) · 사거리 ↑ / 띄우기 ↓
  safe: { reach: 62, lift: 90, gauge: 0.95, shake: 1.6, hardDouble: true },  // 단단한 층 · 금고 둘 · 띄우기 ↑ / 사거리 · 필살 ↓
  swallow: { reach: 76, lift: 74, gauge: 1.1, shake: 1.2, airDouble: true }, // 공중 베기 둘 · 사거리 · 필살 ↑ / 띄우기 ↓
  mixer: { reach: 68, lift: 74, gauge: 1.15, shake: 1.4, fullDouble: true }, // 필살이 가득 찬 동안 베기 둘(쏠지 둘지) · 필살 ↑ / 띄우기 ↓
  lasttrain: { reach: 68, lift: 84, gauge: 0.9, shake: 1.3, lowDouble: 30 }, // 야근 최고 기록 100만 · 머리 위까지 내려온 건물 베기 둘(30px · 40은 숙련 목숨 손실 두 배) · 띄우기 ↑ / 필살 ↓
};

// ── 보급 상자 [튜닝] ─────────────────────────────────────────────
// 1막·토코톤 완파 3·8·13…번째에 상자 하나. 바로 지급하고 낙하·열림은 렌더 연출이다
// (한 레인이라 상자는 반드시 졸라맨에게 떨어진다 — 결정 없는 낙하를 시뮬에 둘 이유가 없다).
// 종류는 고정 순서 — 난수(rngState)를 쓰면 스포너 결정성이 흔들린다. 점수 배수·목숨은 넣지 않는다
// (점수 = 1막 진행도 p라 배수가 곧 난이도 가속, 목숨은 광고 부활과 겹침 — 10-25 반론).
export const SUPPLY = {
  EVERY: 5,
  FIRST: 3,
  // 안전모는 상자에서 뺐다 — 콤보로 번다(아래 HAT)
  ROTATION: ['coffee', 'gloves', 'dust'] as readonly ItemId[],
  COFFEE_GAUGE: 50,
} as const;

// ── 안전모 [튜닝] ─────────────────────────────────────────────────
// 그냥 주지 않고 콤보로 번다(10-31 사용자 「특정 조건을 달성해야」). 2막이 아닐 때 콤보가 이 수에 닿는 타격에 하나.
// 이미 쓰고 있으면 없다(이월 없음). 콤보 도장 고비(COMBO_MARK.STEPS)와 같은 수라 「SUPER!」 같은 말과 함께 받는다.
export const HAT = {
  COMBO_AT: [50, 200, 500] as readonly number[],
} as const;

// ── 잔해(파편) 물리 ─────────────────────────────────────────────
export const DEBRIS = {
  GRAVITY: 1780,     // px/s²
  BOUNCE_VY: -0.25,  // 지면 반사 시 vy 감쇠 배수
  BOUNCE_VX: 0.7,    // 지면 반사 시 vx 감쇠 배수
  LIFE_F: 90,        // 층 붕괴 잔해 수명(틱) — 렌더는 이 값 근처로 막 생긴 잔해를 알아본다
} as const;

// ── 재질 HP 테이블 [튜닝] (구조도 계획서 유래 — 원작 대조 없음) ──
export const MAT_HP: Record<string, number> = {
  weak: 1, mid: 2, hard: 3,
  butter: 1,
  cathedral: 5,            // 아래 넷은 2막 체크포인트 산술(30/40/148/168)의 층 HP — checkpoints.test 가드
  lobby: 10, office: 1, penthouse: 20,
  bell: 999,               // 안 깎인다(building.damageStack) — 깔림 Z 탈출도 실패한다
};

/** 베기 띄우기 재질 배율 — 없으면 1. 종은 연타로 띄워 저글링한다(작업 지시서 종탑) */
export const MAT_LIFT: Readonly<Record<string, number>> = { bell: 3 };

// ── 1막 곡선 ────────────────────────────────────────────────────
export const ACT1 = {
  /** arcade (no gimmick) fall-speed curve exponent: vterm = lo + (hi - lo) * p^VTERM_EXP. Ops / tokoton keep 0.7.
   *  11-29: 0.9 = longest user-bot run that keeps act1curve 10-min score > 700,000 on 7 seeds (1 and 0.85 dip under). */
  VTERM_EXP: 0.9,
  /** 아케이드와 구역 작전의 구역 넷(gimmick none): 진행 p가 이 값(2구역 가운데)을 넘으면 더 빨라지지 않는다. 층 체력은 그대로 오른다. 없으면 사람 손은 3 · 4구역을 거의 못 본다(DECISIONS 19) */
  FALL_CAP_P: 0.375,
  /** 숨 고르기(12-26): 목숨을 잃으면 낙하 진행을 FROM배로 낮췄다가 TICKS 동안 되돌린다. 없으면 한 번 깔린 뒤 5초 안에 또 깔리는 일이
   *  대역 봇 28% · 빠른 봇 51%였다(줄줄이 죽음). 이 값에서 1% · 11%, 판 길이는 5%쯤 는다. 층 체력 · 점수는 그대로다 */
  BREATH: { TICKS: 900, FROM: 0.3 },
  // [검증요] 2막 해금 문턱. 계획서(나무위키) 유래. ⚠원작 save/score.sav 의 저자 1막 최고기록이
  // 17,048,529 로 이 문턱을 넘는다 — "9,999,999에서 2막으로 넘어간다"와 어긋나 보인다.
  // 단 그 기록의 의미(누적/평생 최고 vs 해금 직전값)가 불명이라 모순 확정이 아니라 가설이다.
  // 11-22 9,999,999 → 1,500,000(사용자 「플레이타임이 너무 길어」). 기본 봇 해금 64.9 → 10.4분(목표 7~9분),
  // 사용자 대역 1구역 9.3 → 2.6분 · 2구역 19.7 → 4.5분. 점수 배점 · 먼지(건물마다)는 그대로다.
  // 다시 재기: ARCADE=1 npx vitest run --no-cache tests/arcade-measure.test.ts
  UNLOCK_SCORE: 1_500_000,
  // 특별작전 · 토코톤은 옛 값으로 p를 센다(p = 점수 / 이 값). 아케이드 1막만 짧게 하고 작전 등급 · 토코톤 난이도는 그대로 둔다
  OPS_P_SCORE: 9_999_999,
  FLOORS_MIN: 5, FLOORS_ADD: 5,   // 층수 = 5 + floor(5p) — 11-01 (5) 「여러 층이어야 깨는 맛」: 처음부터 5층, 끝은 그대로 10층
  // 재질 분포 [p, weak, mid, hard] — 구간 선형 보간
  MAT_DIST: [
    [0.0, 0.70, 0.30, 0.00],
    [0.25, 0.50, 0.40, 0.10],
    [0.5, 0.35, 0.40, 0.25],
    [0.75, 0.25, 0.40, 0.35],
    [1.0, 0.15, 0.35, 0.50],
  ] as const,
  // 챕터 경계 (p) → 챕터 index = 경계 통과 수
  // 12-27: 넷이 똑같이 [0.25, 0.5, 0.75]일 때 느린 사람 대역은 2구역을 한 번도 못 봤고(60판), 보통 대역도 3구역을 열에 두 판만 봤다.
  // 지금 값은 느린 대역의 절반이 2구역을, 보통 대역의 거의 다가 3구역을 본다. 구역마다 40초쯤이고 판 길이 · 점수는 그대로다: 15만 · 42만 · 82만 5천 점
  CHAPTER_BOUNDS: [0.1, 0.28, 0.55] as const,
  /** 구역 작전의 2 · 3 · 4구역이 시작하는 진행 — 난이도와 기록이 이 값에 묶여 있어 아케이드 경계를 따라가지 않는다 */
  OPS_ZONE_P: [0.25, 0.5, 0.75] as const,
  CHAPTER_THEMES: ['europe', 'asia', 'eastasia', 'modern'] as const,
} as const;

// ── 아케이드 변종 건물(11-19 「판 안 재미」) [튜닝] ─────────────────
// 지시서 대본의 「!」 빠른 낙하 · 「~」 성급한 건물 · 「>」 붙어 오기를 아케이드 1막 · 토코톤 스폰에 섞는다.
// 동작 · 예고는 지시서와 같다(STAGE.FAST_* · HASTY_* · JOINED_GAP). 특별작전 · 2막 · 버터바 · 지시서엔 없다.
// 추첨은 층 재질 추첨 뒤에 세 번(빠름 · 성급 · 붙어 옴). 판 시작 뒤 CALM채를 부술 때까지는 뽑지 않는다.
// 구역(0~3)마다 얼굴이 다르다: 1구역 거의 없음 · 2구역 빠름 + 붙어 옴 · 3구역 성급 · 4구역 셋 다.
export const ARCADE_VARY = {
  CALM: 5,
  /** 구역마다 [들머리, 끝] 확률 — 구역 안에서 p를 따라 선형으로 오른다. tests/arcade-vary.test.ts가 구역 얼굴을 지킨다 */
  RATE: [
    { fast: [0, 0.04], hasty: [0, 0], joined: [0, 0.04] },
    { fast: [0.1, 0.2], hasty: [0, 0], joined: [0.1, 0.2] },
    { fast: [0, 0], hasty: [0.15, 0.25], joined: [0, 0] },
    { fast: [0.1, 0.18], hasty: [0.1, 0.18], joined: [0.1, 0.18] },
  ],
} as const;

// ── 아케이드 구역 위험물(7판 나1) [튜닝] ─────────────────────────
// 건물 사이에 하나가 먼저 온다: 2구역 = 기와(지시서 「R2」 · 1막엔 더미가 안 쌓인다) · 3구역 = 번개 · 4구역 = 둘 다 조금.
// 확률은 ARCADE_VARY처럼 구역 안 p로 [들머리, 끝]을 잇는다. CALM(5채) 전 · 특별작전 · 토코톤 · 2막 · 지시서엔 없다.
// 수치는 지시서 것 그대로(STAGE.ROCK_SPACING · ROCK_FALL[1] · BOLT_STAGGER · ACT2.BOLT_ZONE_V) — 11-27 기각 표를 안 건드린다
export const ARCADE_HAZARD = {
  RATE: [
    { rock: [0, 0], bolt: [0, 0] },
    { rock: [0.15, 0.3], bolt: [0, 0] },
    { rock: [0, 0], bolt: [0.15, 0.3] },
    { rock: [0.08, 0.15], bolt: [0.08, 0.15] },
  ],
  ROCKS: 2,
  /** 구역 안 p가 이만큼 오면 번개가 2발(BOLT_STAGGER 시차) */
  BOLT2_FROM: 0.5,
} as const;

// ── 금고 층(12-18 9판) [튜닝] ───────────────────────────────────
// 아케이드 1막(기믹 없음) · CALM 뒤 건물에 드물게 금고가 낀 층이 하나(맨 아래 빼고). 단단하다(강재 +HP_ADD) — 밑에 오래 서야 한다.
// 깨면 먼지가 등급으로 갈린다(변동 비율): 한 줌 · 자루 · 통째. 통째 없이 PITY-1번 열면 다음은 반드시 통째(천장 · 저장 칸 vaultDry).
// 점수는 안 준다 — 천장이 판 밖 저장에 걸려 있어 같은 시드 판(오늘의 현장)도 점수는 같아야 한다.
// 본 난수 줄은 읽기만 한다(위험물과 같은 꼴) — 금고가 있든 없든 건물 · 변종 줄이 같은 차례로 나온다
export const VAULT = {
  RATE: 0.06,          // 건물당
  HP_ADD: 2,           // 강재 3 + 2 = 5대
  W: [0.6, 0.32],      // 한 줌 · 자루 — 나머지(0.08)가 통째
  DUST: [4, 10, 40],   // 한 줌 · 자루 · 통째
  PITY: 10,            // 통째 없이 9번 열면 10번째는 통째
} as const;

// ── 용접한 층(12판) [튜닝] ──────────────────────────────────────
// 가드로 깨는 층. 베면 HP번이지만 가드로 받으면 크게 깎이고 콤보도 안 끊긴다 — 「때릴까 받을까」를 고르는 자리.
// 아케이드 1막 · CALM 뒤에만. 현관 · 지붕 · 금고 층은 아니다. 확률은 ARCADE_VARY처럼 구역 안 p로 [들머리, 끝]을 잇는다
export const WELD = {
  RATE: [[0, 0.12], [0.12, 0.18], [0.14, 0.2], [0.2, 0.28]],
  HP: 8,               // 이음새의 용접 자국 수 = 남은 체력
  GUARD: 4,            // 지면 가드 한 번
  GUARD_AIR: 8,        // 공중 가드는 한 번에
  GAUGE: 20,           // 가드로 갈랐을 때 필살 게이지
  TELL: 3,             // 처음 이만큼은 드러날 때 「가드로 받기」를 띄운다(save.weldTold)
} as const;

// ── 딸려 온 것(12판) [튜닝] ──────────────────────────────────────
// 아케이드 1막 · 야근 건물의 약재 층(현관 · 지붕 빼고)에 간판 · 손님이 하나 붙어 온다. 판정 · 점수 · 먼지는 그대로고,
// 그 층이 깨지면 떨어져 나오며 도감 「딸려 온 것」에 찍힌다. 금고처럼 본 난수 줄은 읽기만 한다.
// BY = 구역마다 [무엇, 무게] — 뒤로 갈수록 드물다. 1구역이 판 시간의 8할이라 열둘, 나머지는 여섯 · 셋 · 셋.
// 여섯뿐일 때는 봇 24판 가운데 5판이면 다 봤다 → 드문 것을 더해 뒤 판에도 처음 보는 것이 남게
export const GUEST = {
  RATE: 0.3,
  /** 저장 비트 차례(save.guests) — 새 것은 맨 뒤에만 더한다 */
  ORDER: [
    'laundry', 'pots', 'sale', 'pigeons', 'closing', 'cat', 'lanterns', 'fish', 'origin', 'parrot',
    'chime', 'jars', 'myeong', 'movein', 'aircon', 'magpie',
    'balloons', 'umbrella', 'bike', 'phono', 'kite', 'piano', 'carpet', 'melons',
  ],
  BY: {
    europe: [['laundry', 5], ['pots', 5], ['sale', 4], ['pigeons', 3], ['closing', 2], ['cat', 1],
      ['balloons', 2], ['umbrella', 2], ['bike', 1.5], ['phono', 1], ['kite', 0.8], ['piano', 0.5]],
    asia: [['lanterns', 4], ['fish', 4], ['origin', 2], ['parrot', 1], ['melons', 1.5], ['carpet', 0.8]],
    eastasia: [['jars', 3], ['chime', 3], ['myeong', 1]],
    modern: [['aircon', 3], ['movein', 2], ['magpie', 1]],
  },
} as const satisfies { RATE: number; ORDER: readonly GuestId[]; BY: Record<Theme, readonly (readonly [GuestId, number])[]> };

// ── 현장 조건(11-19) [튜닝] ─────────────────────────────────────
// 아케이드 구역 경계를 넘는 틱에 쪽지 둘 중 하나를 골라 판 끝까지 단다. 한 판에 MAX번.
// 왼쪽 = 안전, 오른쪽 = 욕심(얻는 것과 치르는 것이 함께). 점수 배수 · 목숨은 넣지 않는다(SUPPLY 주석과 같은 이유).
// 값은 PERKS=1 tests/arcade-measure.test.ts 로 재서 사용자에게 보인 뒤에 바꾼다.
// 무기 표(WEAPON)는 그대로 — 이 값은 아케이드 판 상태(s.perk)에만 얹는다. 지시서 판엔 perk가 없다.
export interface PerkSpec {
  side: 'safe' | 'greed';
  name: string;
  gain: string;
  cost?: string;
  /** 사거리 · 띄우기 · 가드 최대 · 건물 층수에 더한다 */
  reach?: number;
  lift?: number;
  guardMax?: number;
  floors?: number;
  /** 필살 게이지 획득 · 가드 회복 · 그 판 먼지에 곱한다 */
  waza?: number;
  guardRegen?: number;
  dust?: number;
  /** 고르면 안전모를 바로 쓴다(쓰고 있으면 후보에서 빠진다) */
  hat?: boolean;
  /** 금고 층이 나올 확률에 곱한다 · 금고 층 HP에 더한다(9판) */
  vault?: number;
  vaultHp?: number;
  // 손이 달라지는 조건(12판) — 숫자를 키우는 대신 언제 무엇을 누르나를 바꾼다
  /** 가드로 받을 때 맨 아래층에 주는 대미지 */
  guardHit?: number;
  /** 가드로 받은 건물이 튕겨 오르는 속도에 곱한다(무기 guardLift와도 곱한다) */
  guardLift?: number;
  /** PERK_RUN.REST틱 쉬고 벤 대미지 · 공중에서 벤 대미지(무기 두 배와 겹치면 큰 쪽) */
  restHit?: number;
  airHit?: number;
  /** 땅에서 벨 때만 띄우기에 더한다 */
  groundLift?: number;
  /** 건물 사이 번개 확률에 더한다(1구역 포함) · 번개를 벨 때 필살 게이지에 더한다 */
  bolt?: number;
  boltGauge?: number;
}
export const PERK: Readonly<Record<PerkId, PerkSpec>> = {
  reach: { side: 'safe', name: '긴 자루', gain: '사거리 +10', reach: 10 },
  glove: { side: 'safe', name: '두꺼운 장갑', gain: '더 높이 튕기고 1대', guardLift: 1.25, guardHit: 1 }, // 가드 회복 ×1.4는 봇 셋 모두 점수가 그대로였다(12-27). 이 값은 느린 손 1.33배 · 보통 1.02배 · 빠른 손 1.00배
  coffee: { side: 'safe', name: '진한 커피', gain: '필살 게이지 ×1.3', waza: 1.3 },
  hat: { side: 'safe', name: '새 안전모', gain: '안전모 +1', hat: true },
  breath: { side: 'safe', name: '숨 고르기', gain: '1초 쉬고 베면 ×3', restHit: 3 },
  overtime: { side: 'greed', name: '야근', gain: '먼지 ×1.5', cost: '건물 +1층', dust: 1.5, floors: 1 },
  rush: { side: 'greed', name: '속전속결', gain: '필살 게이지 ×1.6', cost: '가드 최대 −25', waza: 1.6, guardMax: -25 },
  bare: { side: 'greed', name: '짧은 자루', gain: '띄우기 최대 +18', cost: '사거리 −8', lift: 18, reach: -8 },
  vault: { side: 'greed', name: '금고 냄새', gain: '금고 ×2', cost: '금고 단단함 +3', vault: 2, vaultHp: 3 }, // 9판 — 단단한 층이 늘어 깔릴 위험이 곧 값이다
  counter: { side: 'greed', name: '받아치기', gain: '가드하면 2대 친다', cost: '가드 회복 ×0.7', guardHit: 2, guardRegen: 0.7 },
  rope: { side: 'greed', name: '외줄 작업', gain: '공중 베기 ×2', cost: '땅에서 덜 띄움', airHit: 2, groundLift: -12 },
  rod: { side: 'greed', name: '피뢰침', gain: '번개 베면 필살 +30', cost: '번개가 따라온다', bolt: 0.3, boltGauge: 30 },
};
/** 담당자 주문(12판, core/orders.ts) — 아케이드 1막. 완파 FIRST채 뒤 첫 주문, 그 뒤 EVERY채마다. 해내면 PTS점 + 필살 게이지 GAUGE, 놓쳐도 벌은 없다 */
export const ORDER = {
  FIRST: 5,
  EVERY: 9,
  MIN_FLOORS: 3,
  PTS: 3000,
  GAUGE: 30,
  NEED: { guard: 1, airGuard: 1, air: 2, special: 1, quick: 1, finish: 1, noGuard: 1, noJump: 1 },
  /** quick = 건물이 나온 뒤 이 틱 안에 부순다. 한 채 부수는 시간의 가운데(봇): 느린 손 11.7초 · 보통 손 1구역 3.8 · 2구역 7.6 */
  QUICK: 600,
  /** 구역마다 고르는 것(필살은 게이지가 차 있을 때만) */
  BY_ZONE: [
    ['guard', 'air', 'special', 'quick', 'finish', 'noGuard', 'noJump'],
    ['guard', 'air', 'special', 'quick', 'finish', 'noGuard', 'noJump', 'airGuard'],
  ],
} as const;

/** 구역 명물 — 경계를 넘으면 마지막으로 내려오는 높은 건물. 층은 무르게, 두 배로 높게: 어려운 관문이 아니라 몰아 베는 끝맛이다 */
export const SIGHT = {
  BY_ZONE: ['bell', 'wind', 'pagoda', 'crane'],
  /** 저장 비트 · 도감 차례. 앞 넷 = BY_ZONE, 뒤 넷 = 같은 구역의 둘째 명물(층은 같고 그림 · 소리만 다르다) */
  ALL: ['bell', 'wind', 'pagoda', 'crane', 'mill', 'wheel', 'drum', 'light'],
  FLOORS: [
    ['weak', 'weak', 'weak', 'weak', 'weak', 'weak', 'weak', 'weak', 'weak', 'weak'],
    ['weak', 'weak', 'mid', 'weak', 'weak', 'mid', 'weak', 'weak', 'mid', 'weak'],
    ['mid', 'weak', 'mid', 'weak', 'mid', 'weak', 'mid', 'weak', 'mid'],
    ['mid', 'mid', 'weak', 'mid', 'mid', 'weak', 'mid', 'mid', 'weak', 'mid'],
  ],
  PTS: 10_000,
  /** 낙하 배율 — 끝맛이 관문이 되지 않게 천천히 */
  FALL: 0.7,
  /** 깬 뒤 다음 구역 화면까지 — 완파 자막을 읽을 틈 */
  SAVOR: 80,
} as const;

/** 이벤트 「명물 네 채」 — 구역 명물 넷만 차례로 떨어진다. 낙하 진행도 p는 점수 대신 구역마다 고정 */
export const TOUR = {
  P: [0.1, 0.18, 0.26, 0.34],
  /** 틱마다 p가 따라가는 폭 — 하늘의 해가 튀지 않게(구역 하나에 약 0.3초) */
  P_STEP: 0.004,
  /** 한 채 깬 뒤 「0.4초 빠름」을 띄워 두는 틱 */
  SPLIT_TICKS: 100,
  /** 아케이드 명물보다 더 높은 층 수 */
  TALLER: 8,
  LIMIT_SEC: 120,
  /** 도장 — 봇 30판씩: 늦지 않는 봇 33초 · 사용자 대역 35~42~52초 · 느린 손은 세 채까지 */
  S_SEC: 36,
  A_SEC: 50,
} as const;

/** 이벤트 「용접의 날」 — 모든 층이 용접한 층, 공격 · 필살 없이 가드로만. 가른 층 수가 기록이다 */
export const WELD_DAY = {
  SEC: 60,
  /** 낙하 진행도 p — 시작에서 끝까지 시간으로 곧게 */
  P: [0.05, 0.3],
  /** 한 층 가를 때 돌아오는 가드 게이지 — 공격이 없는 판이라 바닥나면 피할 길이 없다 */
  BREATH: 6,
  /** 도장 문턱(가른 층) — 봇 30판씩: 땅에서만 16 · 섞어 27 · 공중 위주 46 · 어긋나지 않는 손 54 */
  S: 45,
  A: 26,
  B: 12,
} as const;

export const PERK_RUN = {
  MAX: 3,
  /** arcade: first offer after this many buildings down (once per run; zone offers unchanged) */
  FIRST: 10,
  /** 첫 쪽지는 다음 건물까지 이만큼 남았을 때 뜬다 — 완파 틱에 바로 뜨면 완파 그림을 덮고 뛰어오른 채 멈춘다(12-27) */
  LEAD: 10,
  /** 이만큼(10초) 안 고르면 왼쪽으로 정한다 */
  AUTO: 600,
  /** 손을 이만큼 놓았다가 새로 눌러야 고른다 — 버터바 연타가 쪽지를 고르지 않게(결과 키 KEY_QUIET_MS 250과 같은 뜻) */
  CALM: 15,
  /** 숨 고르기 — 이만큼 안 닿았으면 쉰 것이다 */
  REST: 60,
  /** 띄우기 상한 — WEAPON 주석의 lift < ACT1_G[0]·8/120 ≈ 102(tests/weapons.test.ts) */
  LIFT_MAX: 101,
  /** 사거리 상한 = 흑철 92 + 긴 자루 10(지금 가장 긴 사거리). 불새 comboReach에 퍽을 더해도 이보다 길어지지 않는다 */
  REACH_MAX: 102,
  /** 사거리 하한 = 머리 높이 PLAYER.H. 공중에서 머리가 밑면에 닿으면 밑면 = 발 + H라 이보다 짧으면 한 번도 못 벤다
   *  (tests/inv-core.test.ts 전수: H − 1은 0번, H는 모든 높이에서 벤다). 짧은 자루를 든 망치 · 전동 드릴 · 파이프 · 벽돌 · 금고가 여기서 멈춘다 */
  REACH_MIN: PLAYER.H,
} as const;

// ── 게이지 경제 [획득식만 정본 제약] ────────────────────────────
// 원작은 게이지가 2개다 (개발자 설명서 + 에셋 bougyobar.bmp / wazabar.bmp 로 확인):
//   방어 게이지(핑크) = 가드 전용 자원, 떨어지면 가드 불가 → 피해
//   기술 게이지(황색) = 콤보로 충전, 필살기 전용
// 두 자원을 합치면 "가드할 때마다 필살기가 깎이는" 전혀 다른 게임이 된다.
export const GUARD_GAUGE = {
  MAX: 100,
  // 아래 3개 = 계획서 20 / 15 / 10 에서 커밋 00c7416이 값만 바꿨는데 그 커밋의 어떤 근거도
  // 이 셋을 설명하지 않는다(같은 커밋의 ×1.7 스케일은 공간축이고 게이지는 시간축이다).
  // 원작 대응값은 §3 델타표에 있다 — 가드 지속이 원작 대비 크게 느슨하다.
  HOLD_DRAIN_PER_S: 22,    // 홀드 중 지속 소모 [검증요]
  BOUNCE_COST_GROUND: 12,  // 바운스 성공 시 추가 소모 [검증요]
  BOUNCE_COST_AIR: 8,      // 공중 가드가 더 싸다 (숙련 보상) [검증요]
  REGEN_PER_S: 14,         // 가드를 놓고 있으면 회복 — 가드는 반복 사용 전제
  REGEN_DELAY_TICKS: 24,   // 가드 해제 후 회복 시작까지
  MIN_TO_GUARD: 8,
} as const;

export const WAZA_GAUGE = {
  MAX: 100,
  // min(10, 1 + floor(combo/10)) — 콤보 90+에서 10/타 = 10타 풀 [튜닝]
  // (원작 필살 문턱은 별도 게이지 300 — 스케일이 다르다. §3)
  PER_HIT_BASE: 1, PER_HIT_DIV: 10, PER_HIT_MAX: 10,
  COST: 100,
} as const;

// ── 필살기 ──────────────────────────────────────────────────────
export const SPECIAL = {
  IFRAMES: 120,           // 발동 프레임부터 무적 [튜닝]
  // (히트스톱은 JUICE.special.hitstop이 단일 출처 — 08-30 이중 정의 제거)
  IMMUNE_DMG: 10,         // 2막 면역 구조물엔 최하층 10대미지만
  MOON_DMG: 10,           // 필살기가 보스에 주는 대미지
  AGEBA_ITER_MAX: 32,     // 올려베기 연속 타격 안전 상한 (HP3×6층, 용접한 층 8 · 금고 8이 끼면 28)
  POSE_TICKS: 48,         // 연출만. 시뮬 파괴는 발동 틱에 끝난다
  AGEBA_FLOORS: 6,        // 올려베기: 발끝에서 위로 최대 층수
} as const;

/**
 * 시간차 필살 넷(2026-11-01) — 베어 두고 나중에 터진다. 틱은 발동 히트스톱이 끝난 뒤부터 센다.
 * freeze = 벤 건물이 터질 때까지 그 자리에 멈춘다(졸라맨은 필살 자세라 손을 못 쓴다) · burst = 남은 층을 통째로 부수는 틱(0 = 안 부순다)
 * · floorMul = 터질 때 층 점수 배율 · bossDmg = 보스 · 명물에 주는 대미지(터질 때, 검풍은 한 번마다)
 * · hits = 연참 · 검풍 한 타 틱(맨 아래층에 1대미지, 콤보 +1, 게이지는 안 찬다) · lift = 한 타마다 건물을 띄운다.
 * 천지개벽 · 올려베기는 발동 틱에 끝난다(스테이지 봇이 천지개벽을 쓴다 — 바꾸면 3-B를 다시 잰다).
 */
export const WAZA_RUN = {
  /** 무음일섬 — 화면을 가르는 한 줄을 남겨 두고 칼을 거두면 터진다(벤 동안 건물은 멈춘다). 참철도 영상 일곱 편이 화면이 검어진 뒤
   *  1.55 ~ 1.75초에 터진다 — 그 정적이 맛이라 96틱(1.6초). 필살 무적(SPECIAL.IFRAMES 120)이 터짐까지 덮는다 */
  mukjul: { freeze: true, burst: 96, floorMul: 2, bossDmg: 10, hits: [] as readonly number[], lift: false },
  /** 월하난무 — 달 아래 고요 → 첫 칼(30) → 엇갈린 칼 넷이 네 틱마다(투두두두) → 숨 한 번 → 달을 세로로 가른다. 보스 · 명물에 가장 세다 */
  dalmuri: { freeze: true, burst: 56, floorMul: 1, bossDmg: 25, hits: [30, 36, 40, 44, 48] as readonly number[], lift: false },
  /** 십이연참 — 열두 번 휘갈기고 곧바로 도장을 찍는다(마지막 타 뒤 네 틱) */
  nakgwan: { freeze: true, burst: 30, floorMul: 1, bossDmg: 10, hits: [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26] as readonly number[], lift: false },
  /** 용오름 — 회오리 셋이 건물을 치고 띄운다. 부수지 않고, 하늘의 번개 · 포탄까지 쓸어 낸다 */
  baram: { freeze: false, burst: 0, floorMul: 0, bossDmg: 4, hits: [6, 18, 30] as readonly number[], lift: true },
} as const;
export type WazaRunId = keyof typeof WAZA_RUN;

/**
 * 무기 이펙트 크기(렌더 전용, 11-01 (5) 「너무 심심해 · 더 크고 화려하게」) — 친 자리 그림을 그 자리를 축으로 키운다
 * (자리 · 크기 · 굵기 · 속도 · 무게를 같이, 칼 잔상은 칼 길이 그대로). LIFE = 키운 그림이 더 오래 사는 배율.
 */
export const WEAPON_FX = { SIZE: 1.6, LIFE: 1.2 } as const;

// ── 구역 작전 기믹 (아케이드 gimmick='none' 이면 미적용) ────────
export const GIMMICK = {
  ICE_BOUNCE_GROUND: 0.7,
  ICE_BOUNCE_AIR: 0.55,
  NIGHT_RESPAWN_MUL: 0.45,
  ORBIT_SPAWN_VY: -120,
  DEFAULT_SPAWN_VY: -70,
  GLASS_EVERY: 2,         // 짝수 층 HP1
  // 특별작전 시작 p [튜닝, B3 봇 실측]. 점수로 주입한다(p = 점수 / 해금 점수).
  // 반드시 작전 배경 챕터 안(유리 0 · 빙결 1 · 야간 2 · 궤도 3)이어야 시작하자마자 버터바로 새지 않는다.
  // 경계 바로 아래는 피한다 — 연타 위주 판은 분당 p가 0.05 가까이 올라 90~150초 창에서 경계를 넘는다.
  START_P: { glass: 0.12, ice: 0.38, night: 0.5, orbit: 0.75 },
} as const;

// ── 점수 [산술 검증: 1,500타 ≈ 7~9분에 9,999,999] ──────────────
export const SCORE = {
  // ★08-30 재보정: 봇 실측 1.01M/10분(리치 68·HIT_LIFT 80·히트스톱 누적으로 저하).
  // 인간 산술: 평균콤보 150·5타/s 기준 30×150×5=22.5K/s → 해금 ≈7.4분(목표 7~9분 밴드).
  // 봇은 콤보 유지를 못해(combo≈4) 하한 가드일 뿐 인간 체감의 대리가 아니다 — 최종은 실플레이.
  BASE_HIT: 30,           // 타격 = 30 × min(combo, 999) (10→20→30)
  FLOOR_BONUS: 1000,
  DESTROY_BONUS: 5000,
  BOLT_BONUS: 1000,
  CANCEL_BONUS: 1000,
  BOSS_BONUS: 1_000_000,
  CAP: 99_999_999,        // 카운터스톱 [튜닝]
  COMBO_CAP: 999,         // [튜닝]
  BUTTER_DESTROY_PER_LAYER: 1000,
  BUTTER_PERFECT: 50_000,
} as const;

// ── 2막 페이즈 테이블 [튜닝 — checkpoints.test 가드] ────────────
// ⚠ 그 테스트는 표의 산술 자기정합성(30/40/148/168/180/228/230)만 지킨다. 원작 대조가 아니다.
export const ACT2 = {
  INTERLUDE_TICKS: 75,                     // 배너가 걷힌 뒤 빈 하늘. 180이면 국면마다 3.4초를 허공에 베며 서 있었다(12-27). 넘는 비율 · 잃는 목숨은 그대로다(봇 다섯 × 16판)
  // 국면의 마지막 것이 부서진 뒤 배너까지(12-27). 0이면 대성당이 무너지는 틱에 종이가 덮어 완파가 한 장도 안 보인다.
  // 건물은 가장 긴 완파(제비 대검 72틱, 자막은 38틱에 뜬다)까지, 번개 · 화산탄은 튀는 불꽃까지
  SAVOR_TICKS: 80, SAVOR_HAZARD_TICKS: 45,
  CATHEDRAL_FLOORS: 6,                     // × MAT_HP.cathedral 5 = 30
  TOWER_OFFICE_FLOORS: 108,                // 로비 +10 = 40 → 사무층 108×1 = 148 → 펜트하우스 +20 = 168 (HP는 MAT_HP)
  BOLT_COUNT: 12,                          // +12 = 180
  BOLT_EARLY: 4, BOLT_EARLY_GAP: 90,       // 전반 4발 90f 간격
  BOLT_RHYTHM_GAP: 30,                     // 후반 8발 120BPM = 30f/발
  BOLT_CUE_TICKS: 30,                      // 낙하 30f(500ms) 전 큐
  BOLT_FALL_V: 2000, BOLT_ZONE_V: 600,
  BOLT_ZONE_Y: 160,
  ROCK_COUNT: 24, ROCK_HP: 2,              // +48 = 228 ∈ [220,230]
  ROCK_GAP_START: 70, ROCK_GAP_END: 30,    // 갈수록 몰아친다(끝은 번개 후반과 같은 30f). 120 → 60은 돌 하나 베고 2초를 서 있었다(41초 · 12-27)
  ROCK_TIMEBOX_TICKS: 2400,                // 40s — 다 떨어지면 먼저 끝난다(보통 26초). 안전장치라 화면엔 안 센다
  ROCK_STACK_MAX: 3,                       // 지면 적재 상한 (단일 레인)
  ROCK_PILE_H: 40,                         // 더미 1단 판정 높이(px) = 그림 돌 하나(sprites drawGroundRocks)
  // 2막 전 대상(번개·화산탄·전기탄·보스·더미) 타격 리치. 1막 ATTACK_REACH(68, 층 1개)와
  // 별개 — 계획서 원명세 128 유지. 08-30 act2.ts 하드코딩에서 config로 승격(수치 무변경).
  REACH: 128,
} as const;

// ── 집행기 보스 [튜닝: 50+100+80=230, 임계 50/150] ──────────────
// "원문 50 100 80"의 원문 = 나무위키 서술이지 원작 파일이 아니다.
export const BOSS = {
  HP: 230,
  TIER1_DMG: 50, TIER2_DMG: 150,
  HOVER_HIGH: 480,        // 타격 불가 고도
  HOVER_LOW: 100,         // 딜 창 고도
  ENTER_Y_OFFSET: 80,     // 등장 시작 높이 = 화면 위 + 이만큼
  RECOVER_TICKS: 60,      // 패턴 종료 회복 틈 (≈6타)
  ROAR_TICKS: 45,         // 티어 전이 무적 포효
  // 외형과 판정을 분리한다. 기존 타격 여유 64는 그림 높이와 무관하다.
  HIT_REACH: 64,
  BODY_BOTTOM: 13, // 몸 원점에서 밑면까지 — 그림과 타격 불꽃이 여기 맞는다
  INTRO: { TICKS: 180, ARRIVE: 48, RELEASE: 66, BREAK: 102, CLEAR: 138 },
  CHARGE: { TELE: 40, DESCEND: 30, DASH: 20, STAGGER: 60 },
  PB_CHARGE: { TELEPORT: 6, TELE: 18, DASH: 8, STAGGER: 45, CHAIN_CHANCE: 0.5 },
  MULTI_CHARGE: { COUNT: 3, REAIM: 20, STAGGER: 75 },
  RISE: { BOLT_GAP_5: 45, WAVE_GAP_9: 60, DOWN_WINDOW: 90 },
  // EXIT_A = 퇴장 틱마다 더하는 속도(px/s) — 30틱에 약 93px 나가 그림이 화면 밖(7판 가1)
  RABBIT: { COUNT: 5, ENTER_GAP: 30, FIRE_DELAY: 20, LEAVE: 30, HP: 1, SHOT_V: 480, EXIT_A: 12 },
  CANNON: {
    COUNT: 3, AIM_GAP: 40, AIM_TELE: 30, SHOT_V: 700, HP: 2,
    MUZZLE_Y: 260,               // 포구 높이(px) — 전기탄이 생기는 곳이자 대포의 타격 높이. 렌더도 이 높이에 그린다
    X: [80, 180, 280] as const,  // 좌/중/우 설치 x — 가운데만 직격, 양옆은 스파크 위협
  },
  // 격파 뒤 파티클·카메라만 DEFEAT_SLOW배속으로 시작해 DEFEAT_SLOW_S초에 걸쳐 1배로 돌아온다(렌더 전용 — core 틱 불변).
  DEFEAT_SLOW: 0.2, DEFEAT_SLOW_S: 3,
  DEFEAT_SPLIT_TICK: 20,  // 격파 몸체가 갈라지기 시작하는 틱 — 흔들림 한 번 더 (렌더 전용)
  /** 격파 연출 낙하 잔해 수 (타격=콤보만, 점수 없음). [검증요] — 잔해 규칙만 계획서에
   *  있고 개수 4는 레포 어디에도 근거가 없다. 누가 정했는지 불명. */
  DEFEAT_REMNANT: 4,
} as const;

// ── 버터바 이벤트 스테이지 ──────────────────────────────────────
export const BONUS = {
  DURATION_TICKS: 1800,   // 30s
  BANNER_TICKS: 90,       // 첫 버터바가 나오기까지
  // 회차별 스폰 큐 (겹수 배열)
  ROUNDS: [
    [1, 1, 1, 1, 3, 3, 3, 3],
    [3, 3, 3, 3, 10, 10, 10],
    [10, 10, 10, 100],
  ] as const,
  TOKOTON_ROUND: [100, 100] as const,  // 4회차+ 반복
  SPAWN_GAP: 90,
} as const;

// ── 토코톤 ──────────────────────────────────────────────────────
export const TOKOTON = {
  // p = min(2, score/UNLOCK + elapsedMin/10)
  P_PER_MIN: 0.1,
  P_MAX: 2,
  CHAPTER_CYCLE_TICKS: 7200,  // 버터바 2분 순환
  /** 구역(그림 · 곡)이 넘어가는 틱. 2분이던 때 봇 120판이 셋째 · 넷째 구역을 한 번도 못 봤다(가운데 79~164초) */
  ZONE_TICKS: 2400,
} as const;

// ── 현장 일지(스테이지) ─────────────────────────────────────────
// 대본(core/stages.ts)이 순서를 정하고, 여기 수치가 박자와 낙하를 정한다.
// 이 값을 바꾸면 core/stages.ts 기한 · 전임자를 다시 잰다(tests/stage.test.ts 봇 기록이 알려 준다).
export const STAGE = {
  FIRST_WAIT: 90,          // 시작 후 첫 걸음까지(이름 도장 보는 시간)
  GAP: 30,                 // 앞 걸음을 다 치운 뒤 다음 걸음까지 = ▼ 예고 길이(STACK.SPAWN_CUE_TICKS, 예고음이 정확히 30에서 운다)
  JOINED_GAP: 8,           // 대본 「>」 — 붙어 오기
  BEAT: 30,                // 대본의 쉼 「.」 한 박
  HASTY_TICKS: 45,         // 대본 「~」 — 최하층이 HP1로 이만큼 남으면 급락
  HASTY_FALL: 2,           // 급락 낙하 배율(G · Vterm), 건물당 한 번. 3이면 꼭대기에서 0.4초 만에 닿아 사람이 못 받았다(11-01)
  // 낙하 단계 speed 0~1 → 1막 곡선의 양 끝(p 0 · p 1)을 선형으로 잇는다. pow를 안 써서 기기마다 같은 값이 나온다
  G: [1530, 3400] as const,
  VTERM: [238, 714] as const,
  SPAWN_VY: -70,           // 1막 기본 초속
  // 건물이 생기는 높이 = 화면 맨 위(카메라 목표) + 이만큼. 아케이드 STACK.SPAWN_Y 720은 화면 밖 160px를 0.7초 내려와 대본 판 기다림이 늘었다(11-14)
  SPAWN_ABOVE: 40,
  FAST_SPAWN_VY: -120,     // 대본 「!」 = 궤도 직하 초속 + 한 단계 빠르게
  FAST_SPEED_ADD: 0.1,     // 「!」 한 단계. 0.25면 2-1이 1-2의 다섯 배 속도(0.1 → 0.5)로 뛰었다(11-01)
  ROCK_SPACING: 150,       // 「R4」 화산탄 사이 높이 간격(px) — 같이 떨어지되 한 대씩 벨 틈
  // 건물과 같이 나오는 대본 화산탄(+R)의 낙하 배율(G · 끝속도) 견습 · 정규 · 외주. 견습 건물만 느리면(fall 0.73) 기와만 먼저 와 더미가 되고,
  // 더미가 땅 베기를 다 받아 3-1 · 3-2 겹침 건물을 못 벴다(견습 76% < 정규, 11-14). 기와 단독 걸음은 1.
  // 견습 0.8 · 0.73 · 0.65 = 3-1 견습 73 · 89 · 95%(사용자 대역 110판). 외주는 1.12면 3-1 외주가 65 → 40이라 1
  ROCK_FALL: [0.65, 1, 1] as const,
  BOLT_STAGGER: 12,        // 「Z3」 번개 큐 시차(틱) — 보스 riseBolt9와 같은 박
  // 본사 집행기 전용(11-09): 아케이드 BOSS 값은 그대로, 스테이지에서만 stage.ts finishScript · boss.ts가 덮는다
  // 체력 · 토끼 탄속은 난이도별(11-14): 견습 · 정규 · 외주. 사용자 대역 견습은 번개 · 토끼 탄에 진다
  EXEC_HP: [140, 215, 260] as const, // 집행기 체력(아케이드 230)
  EXEC_TIER2_DMG: [999, 165, 200] as const, // 둘째 단계(대포 · 연속 돌진 · 번개9) 시작 누적 타격: 견습 · 정규 · 외주. 견습은 둘째 단계 없음
  EXEC_RABBIT_SHOT_V: [250, 280, 400] as const, // 토끼 탄속(아케이드 480)
  EXEC_TELE: 30,           // 돌진 · 번개 · 드론 예고(아케이드 BOSS.CHARGE.TELE 40)
  EXEC_AIM_TELE: 20,       // 대포 예고(아케이드 BOSS.CANNON.AIM_TELE 30). 대포가 쏘기까지는 아케이드 값 그대로
  /** 난이도 0 견습 · 1 정규 · 2 외주. gap·fall은 배율, cue는 번개 예고에 더하는 틱 */
  DIFF: [
    // 견습 11-09: 대기 1.5 → 1.2 · 낙하 0.85 → 0.73. 사람 대역 55로 모든 판 견습이 정규보다 10%p 이상(정규 90%대는 95% 이상), 역전 0(4-B 크레인 제외)
    { gap: 1.2, fall: 0.73, cue: 12, hat: true },
    { gap: 1, fall: 1, cue: 0, hat: true },
    { gap: 1, fall: 1.12, cue: -6, hat: false },
  ] as const,
} as const;

// ── 명물 보스 (core/landmark.ts) ─────
// 체력 = 몸의 층. 창 = 몸이 내려앉아 밑면이 머리 높이에 온 시간(모든 무기 사거리 안).
export const LANDMARK = {
  ENTER_TICKS: 120,        // 위에서 내려와 자리 잡기(이름 도장 보는 시간)
  SIT_Y: 56,               // 창: 몸 밑면 = 머리 위(PLAYER.H 55) — 가장 짧은 사거리(60)도 닿는다
  SIT_TICKS: [270, 180, 180] as const, // 창 길이 견습 · 정규 · 외주(인장 먹이 마르는 시간)
  EASE: 0.14,              // 몸이 목표 높이로 다가가는 비율(틱당)
  RISE_TICKS: 50,
  DOWN_TICKS: 150,         // 쓰러지는 연출 → 끝(시간은 쓰러진 틱에서 멈춘다)
  DEFLECT_V: -240,         // 몸에 튕겨 나온 던진 것(꽂힘이 아닐 때)
  // ── 2판 기믹 ──
  /** 막 = 남은 층. [이 층 수 이하면 2막, 이 층 수 이하면 3막]. 구층탑은 몸이 s.stack */
  ACT: { bell: [2, 1], wind: [3, 1], pagoda: [6, 3], crane: [3, 1] } as const,
  // 종탑 반격 창: 막은 내려찍기 뒤 몸이 땅에 머무는 틱(견습 · 정규 · 외주). 11-14: [60,45,45] → 지금 값. 45틱이면 빗나간 파 뒤 몇 타만 벌고
  // 다음 파로 넘어가 한 바퀴를 더 돌았다(사용자 대역 정규 1:49). 75틱이면 한 층(15)의 절반 넘게 벤다
  COUNTER_TICKS: [90, 75, 60] as const,
  DOWN_MAX: 600,           // 숨은 막(13시 종 · 장터)이 남아 있어도 쓰러진 뒤 이 틱이면 끝
  BELL: {
    // 11-14: 4층 · 3 · 6 · 9 · 12시 → 3층 · 3 · 6 · 12시(9시 파를 뺐다. 1막 3시 · 2막 6시 정각 · 3막 12시 시보)
    FLOORS: 3, HP: 15, HOVER_Y: 300,
    HOURS: [3, 6, 12] as const,             // 시각 = 그 파의 종 수
    TELL: [44, 36, 24] as const,            // 종 사이 예고(틱) — 똑딱 뒤 댕. 앞 종이 올라가는 동안에도 센다
    TELL_OUTSOURCE_12: 6,                   // 외주 12시는 간격 없이
    G: 1200, VTERM: 170, // 11-09: 520 → 170 · 위 HOVER_Y 420 → 300. 지연 15틱까지 지면 가드로 종을 쳐 올린다(사람 대역 55)
    SLAM_TICKS: 24,          // 내려찍기: 몸이 땅까지
    SLAM_HIT_H: 272,         // 내려찍는 몸에 닿는 높이(4층) — 이보다 높이 떠 있으면 피한다
    AIR_POINTS: 2,           // 공중 가드로 올린 종이 꽂히면 2점. 1 · 2막은 점수가 종 수에 닿으면 파가 끝난다
    BLOCK_PACE: 120,         // 2막 정각: 파 시작부터 종 수 × 이 틱이 지나면 남은 종이 한 덩이로 [실측 11-09: 느린 종(VTERM 170)에서 정규 기본 봇이 종 하나에 쓰는 틱 최대 91.3/시 × 1.25 이상 · 11-14 3층 · 3 · 6 · 12시: 정규 82.1 · 외주 74.2/시 → 하한 103]
    ACT3_WAVE: 2,            // 3막은 12시(HOURS 칸 2)로 고정
    BELL13_T: 20,            // 13시: 쓰러진 뒤 이 틱에 화면 꼭대기에서 종 하나
  },
  WIND: {
    // 11-09: 5층·16 → 6층·22 (보스를 2-2보다 길게)
    // 11-14: 층 = 창(한 창에 한 층). 층 수는 견습 · 정규 · 외주 — 외주는 젖은 좌판이 있어 짧게
    FLOORS: [4, 7, 4] as const, HP: 19, HOVER_Y: 460,
    SPEED: 0.82,             // 좌판 기준 낙하 단계(STAGE.G · VTERM 위의 자리)
    IN: { g: 0.5, v: 0.2, lift: 2 },        // 들숨: 둥실(11-14 v 0.5 → 0.2 — 좌판이 높이 떠 있다가 날숨에 내려온다), 베면 두 배로 뜬다
    OUT: { g: 1.5, v: 1.5, lift: 1 },       // 날숨: 내려찍기(11-14 2 → 1.5)
    /** 숨 노래 [0 들숨 · 1 날숨, 박(STAGE.BEAT)]. 고정 순서라 외우면 두 박 앞을 안다 */
    SONG: [[0, 6], [1, 3], [0, 6], [1, 3], [0, 4], [1, 2], [0, 4], [1, 4]] as const,
    /** 외주: 같은 노래, 박만 흔들린다 */
    SONG_OUTSOURCE: [[0, 5], [1, 4], [0, 7], [1, 2], [0, 3], [1, 3], [0, 5], [1, 3]] as const,
    STALLS: ['wm', 'mw', 'wmw', 'mm', 'wwm', 'mwm'] as const,
    STALL_GAP: 30,
    BLOW_V: 1300,            // 역풍 띄움(지면 가드 1190보다 세게 — 탑까지 간다)
    STALL7: 7,               // 특기 사항: 좌판 하나를 땅에 안 닿게 띄운 횟수
    LIGHT: [6, 7, 9] as const, // 가벼운 좌판: 이만큼 띄운 좌판의 다음 가드는 숨과 상관없이 역풍(견습 · 정규 · 외주)
    RETURN_TICKS: 90,        // 2막 맞바람: 탑에 튕겨 나온 좌판이 날숨을 타는 틱
    BREATH_SIT_DY: 64,       // 3막 마지막 숨: 들숨엔 앉은 몸 밑면이 SIT_Y + 이만큼(점프 베기만 닿는다)
    MARKET_G: 300, MARKET_V: 120, // 장터(좌판 여섯 = 15층)가 둥실 내려와 SIT_Y에서 멈춘다
  },
  PAGODA: {
    FLOORS: 9, HP: 14,       // 11-09: HP 8 → 14 (층당 타수)
    START_Y: 330, ENTER_FROM: 820,
    G: 3000, VTERM: 6.9, VTERM_OUTSOURCE: 8.3, // 11-09: 4 → 6.9 · 4.8 → 8.3 (사람 대역 정규 62%). 6.6~7.0에서 58~64%, 7.2는 47%인 좁은 구간. 외주 ×1.2
    TILES: [3, 3, 4, 4, 5, 5, 6, 6, 0] as const, // 몇 번째 층이 깨지면 기와 몇 장
    TILE_SPACING: 70,
    MERGE_TICKS: 60,         // 앞 층이 깨진 지 이 안에 다음 층이 깨지면 기와 비가 안 온다(이어 허물기)
    CHIME_EVERY: 300, CHIME_WINDOW: 30, CHIME_MUL: 3,
    LIFT_V: 400,             // 탑이 이보다 빨리 떠오르기 시작하면 「띄움」(가드 680~1190 · 탈출 850. 베기 띄움 ≤ 98은 아니다)
    LIFT_TILES: [0, 3, 4] as const, // 띄우면 쏟아지는 기와(견습 공짜)
    CHAIN_CLEAR: 3,          // 이어 허문 층이 이만큼이면 떠 있던 기와가 부서진다
    CHIME_TILES: 2, CHIME_TILE_DELAY: 6, // 3막 풍경 기와(정규): 딸랑 뒤 6틱에 둘
    TILE_BOUNCE_V: 300,      // 외주: 가드로 받은 기와가 쌓이지 않고 튕긴다
    // 천장(11-14): 띄워도 탑 밑면이 이 위로는 안 뜬다. 필살 · 가드로 높이 띄운 탑이 내려오길 기다리던 판이 길었다(사용자 대역 정규 100% · 1:22 → 82% · 1:07).
    // 400~480에서 아홉 번(풍경 봇)이 12/12, 380이면 늦게 시작한 판 셋에서 깨진다
    CEIL_Y: 420,
  },
  CRANE: {
    FLOORS: 8, HP: 20, HOVER_Y: 520,   // 11-09: 5층 → 8층
    /** 짐 [층, 갈고리 띠 아래 끝]. 짐 꼭대기가 띠 안에서 멈추면 걸린다.
     *  지면 가드 정점(꼭대기) = 받은 높이(0~66) + 226 + 68×층. 일찍 막으면 ≈ 288+68n, 끝에 막으면 ≈ 236+68n.
     *  그래서 「한 층 덜고 일찍」과 「그대로 두고 늦게」가 같은 띠에 든다(늦게 막기 = 한 층 덜기). 띠는 둘뿐 — 336 · 404 */
    CARGO: [['mm', 404], ['mmm', 404], ['hm', 336], ['wmm', 404], ['wm', 404], ['hm', 336], ['wmm', 404], ['mmm', 336], ['hhm', 336]] as const, // 11-09: 9개(mmmm 404 뺌: 정규 점프 틈 3틱). 11-14: 다섯째 wm 336 → 404(외주 틈 2~3틱 → 9)
    // 11-14: 정규 80 → 60 · 외주 40 → 42. 사용자 대역(tests craneHuman)의 첫 시도 틈이 모든 짐에서 5틱 이상인 좁은 값(정규 56이면 4틱 · 외주 41이면 3틱이 생긴다)
    BAND_H: [100, 60, 42] as const,          // 띠 두께 견습 · 정규 · 외주
    LOWER_TOP: 520, LOWER_TO: 150, LOWER_V: 300, // 짐 꼭대기가 운전석 밑(520)에서 내려와 밑면 150에서 놓는다. 11-14: 150 → 300(기다림 반)
    G: 3000, VTERM: 520,
    NEXT_GAP: 30,            // 11-14: 40 → 30
    BAND_LO: 336, BAND_HI: 404, // 띠 둘(읽는 띠 · 외주 바뀜이 고른다)
    READ_SPLIT: 33, READ_MAX: 2, // 읽는 띠: 받은 높이 < 33 = 늦게(+1) · 이상 = 일찍(−1), ±2로 자른다
    HALF_Y: 300, HALF_TICKS: 60, // 3막 첫 걸림: 팔이 반만 꺾여 추가 300까지(점프 베기만 닿는다)
    CABLE_HITS: 3,           // 내리는 중 짐을 이만큼 베면 줄이 끊겨 바로 떨어진다
  },
} as const;

// ── 타격감 (JUICE 매트릭스 — 계획 §타격감) ──────────────────────
export interface JuiceSpec {
  hitstop: number;      // f
  shake: number;        // px — 흔들림 첫 프레임 진폭(실측 0.7~1.0배). 곡선은 선형, 반감기는 SHAKE_HALF_LIFE_F
  flash: number;        // f (0=없음)
  particles: number;
}
// ⚠ 이 표의 키가 core 이벤트 이름과 같으면 core(sim advance 말미)가 hitstop을 주입한다.
//   아래 `보스 연출 · 렌더 전용` 키(bossBreak·bossRoar·bossSplit)는 이벤트가 아니라 렌더가 상태를 읽어 쓰는 값이다.
export const JUICE: Record<string, JuiceSpec> = {
  slash:          { hitstop: 0, shake: 0, flash: 0, particles: 0 },
  hit:            { hitstop: 2, shake: 0, flash: 2, particles: 5 }, // 시안 12-07: 평타 흔들림 0 — 흔들림은 층 붕괴 · 완파 몫
  floorCollapse:  { hitstop: 3, shake: 5, flash: 2, particles: 10 },
  // 완파는 층수(e.n)로 키운다 — JUICE_SYS.STACK_K_*. 이 값은 k=1(2층) 기준.
  stackDestroy:   { hitstop: 6, shake: 8, flash: 0, particles: 24 },
  butterCollapse: { hitstop: 2, shake: 3, flash: 2, particles: 8 },
  special:        { hitstop: 10, shake: 16, flash: 4, particles: 32 },
  // 시간차 필살 — 연참 · 검풍 한 타는 평타보다 가볍게(열두 번 이어진다), 터짐은 완파 위
  wazaSwing:      { hitstop: 0, shake: 0, flash: 0, particles: 0 }, // 한 타의 박자(맞든 안 맞든) — 그림 · 소리용
  wazaHit:        { hitstop: 1, shake: 2, flash: 0, particles: 4 },
  wazaBurst:      { hitstop: 8, shake: 16, flash: 0, particles: 32 },
  hurt:           { hitstop: 4, shake: 8, flash: 3, particles: 4 },
  // 밑면 충돌 — 막혔다는 걸 손에 알리되 타격보다 약하게(적을 친 게 아니다)
  headBonk:       { hitstop: 1, shake: 2, flash: 0, particles: 4 },
  guardBounce:    { hitstop: 1, shake: 2.5, flash: 2, particles: 3 },
  guardAirBounce: { hitstop: 2, shake: 3.5, flash: 3, particles: 5 },
  // 보스전은 몸체 반응(지터·아이보리)이 번쩍을 대신한다 — 1막용 잉크 전체 번쩍은 뺀다(flash 0).
  bossHit:        { hitstop: 2, shake: 1.5, flash: 0, particles: 4 },
  bossDefeat:     { hitstop: 30, shake: 18, flash: 4, particles: 64 },
  // ⚠ 히트스톱 0 고정: 게이지 없이 필살을 연타하면 매번 나오는 이벤트라 멈춤이 붙으면 시뮬이 선다(B-10).
  guardDenied:    { hitstop: 0, shake: 1, flash: 0, particles: 0 },
  supply:         { hitstop: 0, shake: 0, flash: 0, particles: 8 },
  weld:           { hitstop: 0, shake: 0, flash: 0, particles: 0 },  // 가드 · 층 붕괴 이벤트가 같이 나가 그쪽 손맛을 쓴다
  guest:          { hitstop: 0, shake: 0, flash: 0, particles: 0 },  // 떨어져 나오는 그림은 render/guests가 맡는다
  hatBreak:       { hitstop: 3, shake: 5, flash: 0, particles: 10 },
  pinSave:        { hitstop: 3, shake: 5, flash: 0, particles: 10 }, // 굴착 드릴이 깔림을 대신 받음(안전모 깨짐과 같은 무게)
  pinReady:       { hitstop: 0, shake: 0, flash: 0, particles: 4 },  // 굴착 드릴 구제가 다시 찼다(가볍게)
  // 안전모 받기 — 시뮬은 안 세운다(봇 테스트 타이밍 보존). 화면 연출은 렌더 hatFx가 따로 맡는다
  hatGet:         { hitstop: 0, shake: 0, flash: 0, particles: 0 },
  // 번개 착탄(hurt가 따로 붙는다) — 땅에 꽂히는 순간 불꽃·먼지
  boltStrike:     { hitstop: 0, shake: 6, flash: 2, particles: 10 },
  shotFire:       { hitstop: 0, shake: 0, flash: 0, particles: 5 },   // 총구에서만 튄다 — 쏜 것이지 맞은 것이 아니다
  // ── 보스 연출 · 렌더 전용 ──
  bossBreak:      { hitstop: 0, shake: 10, flash: 0, particles: 12 },  // 입장 BREAK 틱: 물고 온 층이 부서진다
  bossRoar:       { hitstop: 0, shake: 10, flash: 0, particles: 0 },   // 티어 포효 시작(phaseClear n>=100)
  bossSplit:      { hitstop: 0, shake: 8, flash: 0, particles: 0 },   // 격파 몸체가 갈라지기 시작
};
/** 위 막대(보스 · 집행기 체력 등) 피해 잔상 — 0.2초 버티기 → 0.25초 smoothstep(health-bar-feel §4). 깜빡임 없음, 줄 때만 */
export const BAR_GHOST = {
  HOLD: 0.2,    // 초 — 채움이 줄어든 뒤 잔상이 옛 자리에서 버티는 시간
  CHASE: 0.25,  // 초 — 버틴 뒤 새 채움까지 따라오는 시간(smoothstep)
} as const;

export const JUICE_SYS = {
  /** 두 번 깎은 베기(이벤트 cut2)에 더 얹는 히트스톱 프레임 — 규칙이 터진 걸 손이 안다(12-18 무기 루프) */
  CUT2_HITSTOP: 2,
  /** 명물 · 대성당 · 마천루의 완파에 더 얹는 히트스톱 — 6 + 5 = 0.18초. 마지막 한 방만 길게(hit-stop-feedback 표는 9틱, 0.3초를 넘으면 끊겨 보인다) */
  GREAT_HITSTOP: 5,
  /** 두 번 깎은 베기의 흔들림 · 킥 배율(갈림 GRIND의 반대쪽) */
  CUT2_SHAKE: 1.5,
  SHAKE_MAX_AMP: 18,
  SHAKE_HALF_LIFE_F: 8,
  PARTICLE_POOL: 384,
  ONOMATOPOEIA_MAX: 3,    // 동시 의성어 팝업 상한
  PITCH_JITTER: 0.06,     // SFX 피치 ±6%
  // 완파 규모 k = clamp(BASE + 층수 × PER_FLOOR, BASE, MAX) — 흔들림·파편·엔소·팝업을 k배
  STACK_K_BASE: 0.8, STACK_K_PER_FLOOR: 0.1, STACK_K_MAX: 1.8,
  STACK_RING_FLOORS: 3,   // 이 층수 이상이면 큰 먹 엔소 한 획 추가(속은 무기 포인트 색)
  // 번쩍 강도(설정 flashLevel 0 끔 · 1 약 · 2 기본) — 알파에 곱한다
  FLASH_LEVEL_MUL: [0, 0.5, 1] as const,
  // 몸 반응(발 기준 눌림) — 착지는 세로, 점프는 가로
  SQUASH_TICKS: 3, SQUASH_LAND_Y: 0.9, SQUASH_JUMP_X: 0.92,
  // 건물 더미(밑면 기준 세로 배율 · 가로는 반만큼 반대로) — 맞음 · 층 붕괴는 눌리고 가드 튕김은 늘어난다. TICKS 동안 1로 돌아온다(3판 4)
  STACK_SQ: { HIT: 0.97, COLLAPSE: 0.93, BOUNCE: 1.05, LAND: 0.92, TICKS: 4 },
  // 종탑의 종 — 맞으면 고리 축으로 흔들리다 잦아든다(rad · 틱 · 한 번 오가는 틱, 3판 5)
  BELL_SWING: { A: 0.12, TICKS: 14, PERIOD: 7 },
  LAND_DUST: 4,
  // 종이 오려내기 후광 — 오프스크린 캐시는 기본 HALO_SS배(졸라맨 프레임 후광은 프레임 배율을 따른다)
  HALO_PX: 1.75, HALO_SS: 2,
  // 「밝은 테」 무적 표시의 졸라맨 선 = 옅은 먹(style.css --ink3). 시험판 디버그 메뉴에서만 고른다 — 기본은 점멸(11-24 사용자 선택, renderer invulnView)
  INVULN_INK: '#A9A7AE',
  // 달군 속(ink.hotCore) — 벤 순간 포인트 색 속 한가운데 종이빛 줄의 굵기(속 굵기에 곱함) · 식는 데 드는 몫(포인트 색이 보이는 동안 중)
  HOT_W: 0.7, HOT_U: 0.7,
  // 사망 — 붉은 번쩍 틱·파티클 배속·틀 지속
  DEATH_FLASH_TICKS: 8, DEATH_SLOW: 0.3, DEATH_SLOW_TICKS: 24, DEATH_FRAME_TICKS: 18,
  // 공사 테이프 2줄(보스 포효) 지속 틱
  TAPE_TICKS: 16,
  // 구역작전 시각 시그니처(렌더 전용 · 노랑 0) — core의 gimmick은 읽기만 한다
  NIGHT_WASH_A: 0.12,          // night: 필드 잉크 워시 알파(배경 위 INK 12% = 실효 #DAD7D0)
  NIGHT_WINDOW_MAX_AREA: 900,  // night: 이 면적(2배 굽기 픽셀) 이하로 닫힌 칸을 창으로 보고 잉크로 채운다
  ORBIT_BEAM_A: 0.55,          // orbit: 직하 헤어라인(1px) 알파
  ORBIT_FLASH_A: 0.3, ORBIT_FLASH_TICKS: 4, // orbit: 건물이 궤도에서 풀리는 순간 아이보리 번쩍
  GLASS_CHIPS: 12, GLASS_CHIPS_HIT: 3,       // glass: 층 붕괴 / 타격 때 유리 조각 수
  ICE_SPARKS: 12,               // ice: 지면 가드 차가운 스파크 수
  // ── 파괴 연출 2판(10-28) — 전부 렌더 전용. 시뮬 타이밍(hitstop)은 위 표 그대로 ──
  // 흔들림: 같은 크기가 겹치면 큰 쪽 + 작은 쪽의 STACK배만 더한다(연타가 끝없이 쌓이지 않게). 회전은 진폭 비율의 제곱.
  SHAKE_STACK: 0.35, SHAKE_ROT_MAX: 0.035,
  // 방향 킥(px) — 아래에서 위로 베니 화면이 위로 툭 튀었다 용수철로 돌아온다
  KICK_PX: { hit: 1, floorCollapse: 5, stackDestroy: 7, butterCollapse: 3, bossHit: 2 } as Record<string, number>,
  // 쥔 채 반복 타격(드릴류 · 이벤트 grind) — 흔들림 · 킥과 타격 그림 크기에 곱한다(갈아 내는 작은 먹 튐)
  GRIND: 0.4,
  KICK_SPRING: 0.3, KICK_DAMP: 0.45,
  // 맞은 층 하얗게 번쩍(틱 · 알파) — 화면 전체가 아니라 그 층만
  HIT_FLASH_TICKS: 3, HIT_FLASH_A: 0.75,
  // 층 조각: 층 그림을 가로 COLS × 세로 ROWS 칸으로 자르고 칸 일부는 대각선으로 한 번 더 자른다.
  // 중력 1150은 조각이 화면 위까지 떠 1초 가까이 머물러 콘크리트가 종이처럼 날렸다(10-31 이펙트 캡처) → 1650: 정점 ~100px · 0.35초
  FRAG_COLS: 3, FRAG_ROWS: 2, FRAG_LIFE: 1.05, FRAG_G: 1650,
  // 만화 먼지 구름 수 — 층 붕괴 / 완파
  PUFF_COLLAPSE: 3, PUFF_DESTROY: 8,
  // 집중선 · 색 반전(완파 IMPACT_FLOORS층 이상 · 필살 · 보스 격파). 반전은 COOLDOWN 틱에 한 번만
  IMPACT_TICKS: 8, INVERT_TICKS: 2, IMPACT_FLOORS: 3, INVERT_COOLDOWN: 45,
  // 필살 반전(screenfx.inkFrame) 사이 최소 틱 — 전화면 번쩍은 초당 3번을 넘기지 않는다(광과민 기준)
  INK_GAP: 20,
  // 콤보 열기 — 이 콤보부터 필드 양옆에 속도선이 선다(단계마다 진해진다)
  HEAT_COMBO: [30, 60, 120, 250] as const,
  // 의성어 글자 기본 크기(px)
  ONOMATO_PX: 20,
  // 새 건물이 막 나타난 뒤 양옆에 남는 낙하 선(틱)
  DROP_STREAK_TICKS: 22,
  // 예능 자막(완파 층수 · 콤보 고비) 지속 틱 — 박혀 들어오기 6 · 빠지기 7 포함
  CAPTION_TICKS: 50,
  CAPTION_BOSS_TICKS: 110, // 집행기 격파 — 한 판에 한 번이라 갈라지는 것을 다 볼 때까지 붙어 있는다
} as const;

// ── 콤보 도장(필드) [튜닝] ─────────────────────────────────────────
// 타격 지점 옆 「COMBO」 + 숫자 하나(10-31 사용자 「옆에 뜨지 말고 부술 때 영어로」). 렌더 전용 — 시뮬 타이밍 무관.
// 칠 때마다 튀고(PUNCH), 고비(STEPS)마다 새 효과가 하나씩 더 붙는다(앞 칸 효과는 이어진다):
//   0 NICE 단어 · 1 먹 고리 · 2 노랑 베기 · 3 위에서 내리꽂기 + 집중선 · 4 X 베기 · 5 먹 방울 · 6 주홍 낙관(이후 늘) · 7 MAX
// 숫자 모양도 지나온 칸 수로 바뀐다: 10부터 앞으로 기울고, 30부터 먹 그림자, 500부터 낙관 위 흰 숫자.
export const COMBO_MARK = {
  DX: 96,           // 레인 가운데에서 오른쪽으로 — 졸라맨을 비킨다
  DY: 34,           // 맞은 자리(건물 밑면)보다 아래 — 건물 · 의성어를 안 가린다
  PX: 52,           // 숫자 기본 크기(11-01 (5) 30 → 52 「콤보가 너무 작고」). 콤보 500까지 (1 + GROW)배로 큰다
  GROW: 0.6,
  LABEL_PX: 15,     // 「COMBO」 먹 이름표
  TOP: 160,         // 도장 · 고비 말 윗선(화면) — HUD 진행 막대 줄(60 ~ 118)과 그 밑 딱지(스테이지 정보 줄 124 ~ 152) 밑. 버터바 배너도 이 위다
  PUNCH: 0.36,      // 평타 튐(배) — 칠 때마다 1.36배로 튀었다 8틱에 선다 + 좌우로 번갈아 기운다
  PUNCH_TICKS: 8,
  TILT: 0.09,       // 평타 기울기(라디안) — 튐과 같이 줄어든다
  HOLD: 75,         // 마지막 타격 뒤 버티는 틱. 지나면 EXIT 틱에 접힌다
  EXIT: 8,
  BREAK: 26,        // 콤보가 끊기면 숫자가 두 동강 나 떨어지는 틱
  BREAK_MIN: 10,    // 이 아래에서 끊기면 조용히 접는다
  BURST: 44,        // 고비 연출 길이(틱)
  STEPS: [
    { at: 10, word: 'NICE' },
    { at: 30, word: 'GREAT!' },
    { at: 50, word: 'SUPER!' },
    { at: 100, word: 'AWESOME!!' },
    { at: 200, word: 'CRAZY!!' },
    { at: 300, word: 'INSANE!!' },
    { at: 500, word: 'LEGEND!!!' },
    { at: 999, word: 'MAX' },
  ] as readonly { at: number; word: string }[],
} as const;

// 안전모 받기 연출(렌더 전용 · 틱) — 먹 띠가 IN 동안 왼쪽에서 들어와 OUT~GONE에 오른쪽으로 빠진다.
// 안전모는 띠에 박혔다가 OUT부터 머리로 날아가 LAND에 씌워진다(그 전엔 머리 위 안전모를 숨긴다). 띠 = 필드 위에서 BAND_Y.
// 띠를 필드 가운데에 둔 이유: 위쪽(FIELD_TOP+92)은 완파 자막, HUD 자막(196px~250)은 콤보 100 · 500 밈 자리다(500엔 둘이 같이 뜬다).
export const HAT_FX = { IN: 9, OUT: 34, GONE: 44, LAND: 56, END: 68, BAND_Y: 282, BAND_H: 60 } as const;

// ── 진동 패턴 (podoal feedback.ts 차용) ─────────────────────────
// 숫자 = ms 한 번, 배열 = [진동, 휴지, 진동, …] (웹 Vibration API와 같은 문법 — 네이티브도 세그먼트로 풀어 쏜다).
// 한 틱에 여러 개가 겹치면 총 길이가 가장 긴 패턴 하나만 쏜다(renderer pickHaptic).
export const HAPTIC = {
  hit: 14, floorCollapse: 20, stackDestroy: [30, 20, 30],
  butterCollapse: 10, special: [100, 50, 200], hurt: 60,
  guardBounce: 15, headBonk: 12, bossDefeat: [100, 50, 100, 50, 200],
  supply: 10, vault: [20, 30, 20], hatBreak: [30, 20, 30], hatGet: [15, 40, 30], pinEscape: [20, 30, 20],
  bossHit: 14, lifeLost: [60, 40, 90], gaugeFull: [12, 30, 12], guardDenied: 10,
  boltStrike: 25, bonusPerfect: [20, 30, 20, 30, 40], phaseClear: [20, 30, 40],
  // 시간차 필살(WAZA_RUN)은 누를 때 짧게(wazaPress가 special 대신) · 칼 박자마다 톡 · 터질 때 가장 세게(바로 터지는 필살의 special과 같은 무게)
  wazaPress: 30, wazaSwing: 10, wazaHit: 16, wazaBurst: [100, 50, 200], guardAirBounce: 15,
  // 금고 등급 사다리(9판) — 빈 금고 톡 · 금고 = vault · 꽉 찬 금고 = 보스 격파 다음 무게
  vaultSmall: 12, vaultBig: [30, 40, 30, 40, 80],
  HIT_THROTTLE: 3,       // 연타 시 3회당 1회 (hit·bossHit는 카운터를 따로 쓴다)
} as const;

// ── 코스메틱 색 (P1-3 실구현 — 팔리는 물건은 실제로 바뀐다) ─────
// body = 졸라맨 선 색 / blade = 참격 궤적·스파크 색 / letters = 콤보 팝업 기본 색.
export const COSMETIC_COLORS = {
  body: { ink: '#1A1A20', amber: '#B4690E', slate: '#3E5A82', coverall: '#2F6B4F', crown: '#7A1F1F', ash: '#6E6A63', apron: '#2B5C7E', s_night: '#27304F', s_powder: '#5A3A2E', s_high: '#A8480F' } as Record<string, string>,
  blade: { wire: '#FFD200', rebar: '#E5302E', crescent: '#4FD8E8', arc: '#FF7A1A', royal: '#B57EDC', ember: '#FF5A3C', inju: '#C8321F', s_moon: '#8FB0E8', s_fuse: '#FF9A2E', s_steel: '#7C97A6', brass: '#B8913A' } as Record<string, string>,
  letters: { flyer: '#1A1A20', stamp: '#C22A26', orbit: '#1E62D0', rivet: '#8A5A2B', gilt: '#B8860B', sprout: '#3FA34D' } as Record<string, string>,
} as const;

// ── 브랜드 팔레트 ───────────────────────────────────────────────
// ★명도 위계 (2026-08-30 7차, 사용자 영상 판정 "캐릭터가 잔해에 파묻힌다"):
//   캐릭터는 **선만 있는 졸라맨**이라 면 채움과 명도로만 싸운다. 그래서 규칙 하나 —
//   **잉크(INK)가 화면에서 제일 어두워야 한다.** 어떤 면 채움도 INK보다 밝게 잡는다.
//   현행 위계: BG #F4F1E8 > RUBBLE #9A958C > TILE_EDGE #4A4740(sprites.ts) > INK #1A1A20.
export const PALETTE = {
  BG: '#F4F1E8',
  INK: '#1A1A20',
  RED: '#E5302E', YELLOW: '#FFD200', BLUE: '#1E62D0',
  YELLOW_DEEP: '#E39E00', // 필드 위 글씨(의성어·콤보 숫자) 채움 — YELLOW는 너무 밝아 빨리 지나가면 안 보였다(10-28 사용자)
  WHITE: '#F4F1E8',
  RUBBLE: '#9A958C',     // 잔해 채움 [튜닝] — 구 #3A3A42 는 INK와 명도가 붙어 캐릭터를 삼켰다
} as const;

/**
 * 무기 포인트 색 — 판 이펙트는 먹 + 이 색 하나(2026-11-01 「먹 한 획」 2판).
 * 벤 순간(획의 속 · 맞은 자리)에만 쓰고 먹으로 마른다. 한지(BG) 위에서 형광이 아니게 밝기 L* 45~72로 골랐다.
 */
export const WEAPON_INK = {
  sword: '#E3A21A', hammer: '#8C877D', crowbar: '#2F5C9A', grinder: '#E8701E',
  shovel: '#C08A4E', pickaxe: '#646AA0', jackhammer: '#1F9E8A', pipe: '#9AA7B0',
  drill: '#4B7A40', coredrill: '#B44E86', auger: '#7E8A28',
  iron: '#5D7183', saw: '#9A4F2C', hazard: '#E9B21A', beam: '#C0532E',
  brick: '#A84846', rod: '#86642C', glass: '#3E9E6A',
  flame: '#D93A22', frost: '#2E8DB8', onyx: '#74407F', gold: '#C49428',
  diadrill: '#20A7B6', thunder: '#7766CC', crane: '#74B654', brush: '#4D8AE6',
  // 11-21 원소 다섯(불새는 2판에서 짙은 주황으로 — 옅은 색 반려) — 영상 색조(불 주황 · 물 파랑 · 전기 노랑 · 얼음 하늘 · 어둠 남보라) 안에서 기존 스물여섯과 OKLab 거리가 가장 먼 색
  phoenix: '#E85A28', tide: '#0072CD', volt: '#C8C832', icicle: '#4FC8F0', shade: '#9048E8',
  // 점수 무기 — 기름 먹은 쇠사슬 · 금고 녹색 · 제비 등 남색
  chain: '#7A6A4E', safe: '#2F6B4F', swallow: '#3346B8',
  lasttrain: '#455A64', // 막차 밤 철로 쇳빛 — 기존 서른다섯과 OKLab 거리 0.076(가장 가까운 금고문)
  mixer: '#C2185B', // 레미콘 통 줄무늬 자홍 — 기존 서른넷과 OKLab 거리 0.085(가장 가까운 코어 드릴)
} as const;
/**
 * 전설 열셋의 밝은 짝 — 같은 색의 한 단 밝은 붓 색(2026-11-21 여덟 · 같은 날 원소 대검 다섯).
 * 전설 이펙트는 먹 붓 화법 그대로 한 붓에 먹과 시그니처 색(WEAPON_INK)을 머금고, 이 색은 그 획의 꼬리 끝과 곁 조각(덧 혀 · 불티 · 얼음 조각 · 금박 · 오르는 방울 · 나란한 금 획)에 쓴다.
 * 형광 · 순백이 아니다. effects.isLegend도 이 표로 전설을 가린다.
 */
export const WEAPON_LITE = {
  flame: '#F2A03C', frost: '#A3D6EA', thunder: '#CDC6F4', onyx: '#B27DBE',
  crane: '#C2E39A', brush: '#A8C6F4', gold: '#EECF72', diadrill: '#8FE0C8',
  phoenix: '#FDC680', tide: '#559FEF', volt: '#D7D866', icicle: '#C4E6F2', shade: '#B286F2',
  swallow: '#8E9CE6', mixer: '#F07AA8', lasttrain: '#A7BCC6',
} as const;
/** 전설이 아닌 기록 대검의 밝은 짝 — 붓 그라데이션 · 곁 획만 전설처럼 칠한다(등급 · 칼 기운 · 제 소리는 안 바뀐다). 칼 몸 상감 색과 같다(12-18) */
export const RECORD_LITE = { chain: '#D39A62', safe: '#7CC49A' } as const;
/** 옛 칼빛 설정값(저장값은 그대로) → 먹에 맞는 포인트 색. 철거칼 획 속(effects · weaponFx · sprites 참격 호) */
export const SLASH_INK: Readonly<Record<string, string>> = {
  '#FFD200': WEAPON_INK.sword, '#E5302E': WEAPON_INK.flame, '#4FD8E8': WEAPON_INK.frost,
};
/** 도장 색 — 낙관 · 인장. 무기와 상관없이 하나(UI 주홍 인장과 같은 뜻) */
export const SEAL_INK = '#C4301E'; // style.css --seal 과 같은 색

// ── 저장 ────────────────────────────────────────────────────────
export const SAVE_KEY = 'gunbbu.v1';

// ── 소리 (B1) ───────────────────────────────────────────────────
// 믹스: 마스터 컴프레서(덜 누름) → 리미터(클리핑만 막음). 수치는 OfflineAudioContext 렌더로 잰 출발점.
export const AUDIO = {
  COMP: { THRESHOLD: -16, KNEE: 8, RATIO: 3.5, ATTACK: 0.004, RELEASE: 0.2 },
  LIMIT: { THRESHOLD: -2, KNEE: 0, RATIO: 20, ATTACK: 0.001, RELEASE: 0.1 },
  SFX_BUS: 0.9,
  BGM_BUS: 0.5,
  /** 스케줄러 — 룩어헤드 0.2초·인터벌 25ms. 이만큼 이상 밀리면 따라잡지 않고 건너뛴다. */
  LOOKAHEAD_MS: 25,
  SCHEDULE_AHEAD_S: 0.2,
  LATE_SKIP_S: 0.05,
  /** 켜고 끄는 페이드(클릭 팝 방지) · 음악 정지 페이드 */
  FADE_TC: 0.02,
  STOP_FADE_S: 0.12,
  /** BGM 덕킹 — 메뉴(일시정지·설정·광고 대기)는 상시, 필살·보스 격파는 0.3초 */
  DUCK_MENU: 0.3,
  /** 구역 재질 음높이(9판) — 일반 층 무너짐 · 완파 소리만. 돌(유럽) 0 · 나무(강턱 시장) +2 · 기와 +1 · 콘크리트(철근 해안) −2 */
  COLLAPSE_SEMIS: { europe: 0, asia: 2, eastasia: 1, modern: -2 } as Readonly<Record<'europe' | 'asia' | 'eastasia' | 'modern', number>>,
  MUFFLE_HZ: 900, MUFFLE_OPEN_HZ: 20000, // 사운드 차폐(9판) — 메뉴 · 광고 대기 땐 음악을 900Hz 아래만 남긴다(크기 0.3과 함께)
  DUCK_PULSE: 0.35,
  DUCK_PULSE_S: 0.3,
  DUCK_TC: 0.05,
  /** 건물 완파 덕킹 — 필살보다 가볍게 0.25초 */
  DUCK_DESTROY: 0.55,
  DUCK_DESTROY_S: 0.25,
  /** 콤보 층 — 햇 8분 / 아르페지오. 마디 경계에서만 켜고 끈다. */
  COMBO_HAT: 50,
  COMBO_ARP: 150,
  /** 멜로디 이중 발음 detune(±cent) */
  DETUNE_CENTS: 6,
  /** BGM 음량 — MEL은 이중 발음 한 쪽 몫. 킥 스텝에선 멜로디를 KICK_MEL_MUL배로 눌러 피크를 낮춘다. */
  LEVEL: { MEL: 0.14, BASS: 0.3, KICK: 0.4, HAT: 0.18, KICK_MEL_MUL: 0.7, LAYER_HAT: 0.1, LAYER_ARP: 0.08 },
  /** 콤보 이정표 — 경계 통과 때 한 번. 콤보 도장(COMBO_MARK.STEPS)의 큰 고비와 같다(10 · 30은 그림만) */
  MILESTONES: [50, 100, 200, 300, 500, 999],
  /** 한 틱에 이만큼보다 크게 뛴 콤보는 타격이 아니다(이어하기) — 이정표로 세지 않는다 */
  MILESTONE_MAX_JUMP: 5,
  /** 타격음 피치 사다리 — 장조 펜타토닉, 상한 +7반음, 내려가지 않는다 */
  PITCH_LADDER: [0, 2, 4, 7],
  PITCH_STEP_COMBO: 10,
  /** 판 종료 신호음 — 목숨 소리(lifeLost)가 끝난 뒤 */
  RUN_END_DELAY: 0.5,
} as const;

// ── 화면 흐름 (B2) ──────────────────────────────────────────────
// 틱 = 1/60초. 결과 카드·이야기 판이 뜨는 박자.
export const UI_FLOW = {
  /** 마지막 목숨을 잃고 결과 카드가 뜨기까지 — 그동안 캔버스는 계속 그린다 */
  GAMEOVER_CARD_DELAY: 30,
  /** 카드가 뜬 뒤 연타가 새 판으로 번지지 않게 입력을 잠그는 틱 */
  GAMEOVER_LOCK: 24,
  /** 이야기 판 진입 테이프 와이프 — 구역·막 전환 0.25초, 보스 격파 0.4초 */
  WIPE_TICKS: 15,
  WIPE_BOSS_TICKS: 24,
  /** 싸우던 손의 연타는 이야기 판을 이만큼 지나야 넘긴다 — 와이프만 잠갔을 때 구역 글이 0.3초 번쩍이고 사라졌다(12-27 실측) */
  STORY_HOLD: 84,
  /** 그 앞이라도 손을 이만큼 뗐다 누르면 일부러 넘기는 것이다 */
  STORY_REST: 24,
  /** 2막 도입 글(여섯 줄)은 조금 더 */
  ACT2_HOLD: 150,
  /** 엔딩은 이만큼 지나야 넘긴다 — 글 문단이 다 선 뒤 */
  ENDING_HOLD: 190,
  /** 멈춤에서 돌아와 판이 다시 흐르기까지 — 떨어지던 건물의 자리를 눈으로 찾을 틈. 키를 누르면 바로 흐른다 */
  RESUME_HOLD: 45,
  DRAW_REST: 60,         // 멈춤 · 메뉴가 화면을 덮은 뒤 판 그리기를 쉬기까지(틱) — 화면 넘김이 끝날 때까지는 그린다
  DRAW_REST_RESULT: 300, // 결과 · 엔딩은 쓰러짐과 조각이 다 가라앉은 뒤
} as const;

// ── 작전 · 자격 · 첫 판 안내 (B3) ──────────────────────────────
// 특별작전 등급 — 시작 p는 GIMMICK.START_P. 가드 봇 5시드 실측(tests/ops.test.ts)으로 맞췄다:
// B는 5시드 중 4 이상, S는 1 이하. 건물 작전은 한도 안에 부순 채 수, 버티기 작전은 버틴 초가 값이다.
// 11-01 (5) 1막 층수 5 + floor(5p)에 맞춰 다시 맞췄다 — 봇 채 수 유리 19 → 14 · 빙결 20 → 18 · 야간 18 → 15(중앙값), 문턱도 같은 비율로 내림(봇은 여전히 대부분 A · S 없음).
export const OPERATION = {
  glass: { limitSec: 90, metric: 'buildings', grade: { B: 10, A: 13, S: 17 } },
  ice: { limitSec: 120, metric: 'buildings', grade: { B: 14, A: 18, S: 23 } },
  night: { limitSec: 150, metric: 'buildings', grade: { B: 11, A: 14, S: 18 } },
  orbit: { limitSec: 60, metric: 'seconds', grade: { B: 20, A: 35, S: 60 } },
} as const;

export const TEACH = {
  /** 평생 첫 목숨 손실 때 판을 멈추는 틱 — 가드 가르치기 */
  GUARD_FREEZE_TICKS: 90,
  /** 가드 버튼 맥동을 유지하는 최대 틱 (가드를 누르면 바로 끝) */
  GUARD_PULSE_TICKS: 360,
} as const;

// 튜토리얼(첫 실행, core/training.ts) — 걸음마다 박자 몇 개, 그 키를 누를 때까지 판이 선다. 목숨이 줄지 않고 난수를 안 쓴다.
// 높이는 물리 좌표(지면 0). 머리 = PLAYER.H 55, 땅에서 벤 칼끝 = 무기 사거리 60~92, 점프 정점 555.
export const TRAINING = {
  /** 낮게 멈춤 — 머리 바로 위(안 깔린다), 땅에서 벤 칼이 닿는다(사거리 60 이상) */
  HOVER_LOW: 58,
  /** 높게 멈춤 — 땅에서는 안 닿고(사거리 92 위) 뛰면 닿는다 */
  HOVER_HIGH: 190,
  /** 가드 걸음 건물이 나오는 높이 — 안내판(화면 y 58~200) 밑으로 바로 보인다(화면 y = 610 − 물리 y) */
  GUARD_SPAWN_Y: 280,
  /** 걸음 사이 쉼(틱) */
  GAP: 36,
  /** 해낸 뒤 쉼(틱) — 담당자 반응 대사를 읽을 시간 */
  OK_TICKS: 100,
  /** 둘째 가드 멈춤(틱). 다른 박자는 그 키를 누를 때까지 */
  GUARD_HOLD2: 30,
  /** 해낸 건물(가드 · 빠져나오기)을 날려 보내는 속도 — 정점이 STACK.SPAWN_Y 위라 화면 밖에서 걷힌다 */
  LAUNCH_V: 1700,
  /** 끝 보상 먼지 */
  REWARD_DUST: 30,
} as const;

/** 구역 인트로 사다리 — 같은 세션에서 아케이드를 시작한 횟수로 고른다 */
export const INTRO = {
  /** 첫 판: 석 줄 + 평생 첫 판에만 숨은 줄 */
  FIRST_TICKS: 60 * 3,
  /** 2~4판째: 한 줄(「서쪽 회랑. 또.」 — 다 읽는 데 1초가 안 걸린다. 2초일 땐 지고 다시 하는 길 5.7초의 셋에 하나였다, 12-27) */
  SHORT_TICKS: 78,
  SHORT_UNTIL: 4,
  /** 5판째부터: 머리말만 0.8초 */
  HEAD_TICKS: 48,
} as const;

/** 판 도중 자막(콤보 이정표·기록 돌파·구역 도달) 지속 */
export const CAPTION_MS = 1200;

/** 게임오버 만담 — 같은 세션 연속 사망이 이 횟수부터 사다리 */
export const QUIP_STREAK_FROM = 3;

// ── 마스크 (상점 꾸미기) ─────────────────────────────────────────
/**
 * 머리에 씌우는 크기 [튜닝]. SIZE = 16칸이 차지하는 논리 px — 머리 지름 10의 1.6배(큰 머리 연출).
 * LIFT = 머리 중심보다 위로(목이 마스크 밑에서 이어지게). FLAT_SQUASH = 깔림·사망 납작 프레임에서 세로 배율.
 * HAT_UP = 마스크 위 안전모가 마스크 중심보다 올라가는 px(윗단만 덮는다).
 */
export const MASK_DRAW = { SIZE: 16, LIFT: 2, FLAT_SQUASH: 0.45, HAT_UP: 5 } as const;
