// 건뿌 — 코어 시뮬레이션 타입 정의.
// 이 파일은 전 모듈(코어/렌더/오디오/UI)과 서브에이전트 위임 계약의 근간이다.
// 제약: DOM 타입 사용 금지(순수 데이터). GameState는 structuredClone으로 복사해도 같은 미래를 돈다.
// JSON 왕복은 아니다 — wazaRun.stack이 s.stack과 같은 객체를 가리키고 sim.ts isFrozen이 그 동일성을 본다(JSON은 둘을 갈라 놓는다).

/**
 * 레인 1개. 배선(entity.lane 등)은 유지하되 값은 항상 0.
 * ★09-05 정정: 근거는 "원작에 좌우 이동이 없다"가 아니다 — 원작은 3레인 + 좌우 대시가 있다
 * (docs/ORIGINAL_BENCHMARK_2026-08-30.md §5-B). 단일 레인은 세로 360폭 모바일 조작성 선택이다
 * (사용자 확정, 불변 — 3레인 복원 제안·재질문 금지).
 */
export type Lane = 0;

/** 1막 챕터(스토리 해금) — 시각 스킨 전용, HP 규칙은 Material이 결정 */
export type Theme = 'europe' | 'asia' | 'eastasia' | 'modern';

export type Material =
  | 'weak' | 'mid' | 'hard'            // 1막 HP 1/2/3 (챕터 테마별 스킨)
  | 'butter'                           // 버터바 겹 HP1 (이벤트 스테이지 전용)
  | 'cathedral'                        // 2막 P1 HP5
  | 'lobby' | 'office' | 'penthouse'   // 2막 P2 마천루 HP 10/1/20
  | 'bell';                            // 작업 지시서 종탑의 종 — 안 베인다(깡). 가드로 되돌려 보낸다

export interface FloorSeg { hp: number; maxHp: number; }

export interface Floor {
  /** 단일 레인(M11) — 층당 세그 1개. HP 0이면 층 전체 붕괴 */
  segs: [FloorSeg];
  mat: Material;
  /** 층 높이 px (기본 FLOOR_H) */
  h: number;
  /** 금고 층(9판) — 강재 그림 위에 금고 문 · HP 강재+VAULT.HP_ADD. 깨지면 sim이 'vault'를 낸다 */
  vault?: true;
  /** 용접한 층(12판) — 베기로는 오래 걸리고 가드로 받으면 쩍 갈라진다(config WELD). 2 = 맨 아래로 드러나 안내를 냈다 */
  weld?: 1 | 2;
  /** 딸려 온 것(12판) — 약재 층에 붙어 온 간판 · 손님. 그림과 도감 몫이고 판정 · 점수는 그대로다 */
  guest?: GuestId;
}

/** 건물에 딸려 오는 것 — 구역 차례. 저장 비트 차례는 config GUEST.ORDER */
export type GuestId =
  | 'laundry' | 'pots' | 'sale' | 'pigeons' | 'closing' | 'cat'
  | 'lanterns' | 'fish' | 'origin' | 'parrot'
  | 'chime' | 'jars' | 'myeong'
  | 'movein' | 'aircon' | 'magpie'
  | 'balloons' | 'umbrella' | 'bike' | 'phono' | 'kite' | 'piano' | 'carpet' | 'melons';

export type StackVariant = 'building' | 'butterbar' | 'cathedral' | 'skyscraper';

export interface DebrisPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  life: number;
}

export interface FallingStack {
  kind: 'stack';
  variant: StackVariant;
  theme: Theme;
  /** index 0 = 최하층 */
  floors: Floor[];
  /** 최하층 바닥면의 지면 대비 고도 px (지면=0, 위가 +) */
  y: number;
  /** 수직 속도 px/s (+위) */
  vy: number;
  /** 필살기 전파괴 면역 (2막 구조물) */
  specialImmune: boolean;
  /** 접지 후 정지 상태 (깔림) */
  resting: boolean;
  /** 스폰 시 총 층수 (완파 보너스 계산용) */
  totalFloors: number;
  /** 아케이드 변종(config ARCADE_VARY) — 없으면 보통 건물 */
  vary?: StackVary;
  /** 구역 명물(config SIGHT) — 이걸 깨야 다음 구역이 열린다 */
  sight?: SightId;
  /** 얼어 멈춘 남은 틱(고드름 guardFreeze) — 그동안 떨어지지 않고 가드에 튕기지 않는다 */
  chill?: number;
}

/** 아케이드 변종 건물 — 지시서 대본 「!」 · 「~」 · 「>」와 같은 동작. 건물과 함께 사라진다 */
export interface StackVary {
  /** 빠른 낙하(한 단계 빠르게 + 빠른 초속) */
  fast: boolean;
  /** 성급한 건물 · 최하층이 HP1로 남은 틱(stage.ts hastyDue) */
  hasty: boolean;
  hastyT: number;
  /** 이 건물을 부수면 다음 건물이 붙어 온다(STAGE.JOINED_GAP) */
  joined: boolean;
  /** 낙하 배율 — 성급 급락이 곱한다 */
  fall: number;
}

export interface Bolt {
  kind: 'bolt';
  lane: Lane;
  y: number;
  vy: number;
  /** 발사 전 예고 카운트다운 (틱). >0이면 아직 낙하 전(큐 표시 구간) */
  cueTicks: number;
  /** 존 통과 속도(px/s). 없으면 ACT2.BOLT_ZONE_V — 작업 지시서 대본 번개만 난이도별로 넣는다 */
  zoneV?: number;
}

export interface Rock {
  kind: 'rock';
  lane: Lane;
  y: number;
  vy: number;
  hp: number;
  /** 격파 연출 잔해 — 타격 시 콤보만, 착지 무해 [정본] */
  remnant?: boolean;
  /** 낙하 배율(G · 끝속도). 건물과 같이 나온 대본 화산탄만 난이도 값을 단다(stage.ts emit). 없으면 1 = 아케이드 그대로 */
  fall?: number;
}

export interface Shot {
  kind: 'shot';
  lane: Lane;
  x: number;
  y: number;
  vx: number;
  vy: number;
  guardable: boolean;
  /** 공격으로 상쇄 가능 여부 (드론탄 true / 대포탄·스파크 false) */
  cancellable: boolean;
}

export interface Rabbit {
  kind: 'rabbit';
  /** 진입 측 화면 x */
  x: number;
  y: number;
  side: -1 | 1;
  hp: number;
  /** 발사까지 남은 틱 */
  fireTicks: number;
  /** 퇴장까지 남은 틱 (발사 후) */
  leaveTicks: number;
}

export interface Cannon {
  kind: 'cannon';
  lane: Lane;
  /** 설치 x — 단일 레인이라 대포는 좌/중/우로 벌려 설치된다 (가운데 것이 플레이어 직격) */
  x: number;
  hp: number;
  /** 다음 발사까지 틱 */
  fireTicks: number;
}

export type Entity = FallingStack | Bolt | Rock | Shot | Rabbit | Cannon;

export type PlayerPose =
  | 'idle' | 'jump' | 'guardG' | 'guardA' | 'guardBreak'
  | 'attack' | 'special' | 'pinned' | 'dead';

export interface PlayerState {
  lane: Lane;
  /** 발 높이 (지면=0) */
  y: number;
  vy: number;
  pose: PlayerPose;
  /** 현재 pose 진행 틱 (0=시작). guard 선딜/attack 프레임/스턴 카운트에 사용 */
  poseTick: number;
  invulnTicks: number;
  /** 지금 땅 가드가 공중 가드로 쥔 채 내려온 것인가 — 땅에서 새로 누른 가드만 선딜 중에도 받는다(player.ts guardCatches) */
  guardLanded?: boolean;
  /** 공격 입력 버퍼 남은 틱 */
  bufAttack: number;
  bufJump: number;
  bufGuard: number;
  /** 히트스톱 중 누른 필살 — 풀린 첫 틱에 쓰고 비운다 */
  bufSpecial: number;
  /** 깔림 반복 라이프 손실 타이머 */
  pinTick: number;
  /** 깔림 유예 남은 틱 — 0보다 크면 이번 깔림 목숨을 아직 안 뺐다(PLAYER.PIN_GRACE_TICKS) */
  pinGrace: number;
  /** 이번 attack 판정 묶음에서 이미 명중했는가 (묶음당 1히트) */
  attackHit: boolean;
  /** attack 종료 후 복귀할 상태가 공중인가 */
  attackFromAir: boolean;
  /** 착암기(WeaponSpec.holdRepeat) 누름 셈. 0 = 닫힘(공격 엣지가 1로 연다), 쥐고 있는 동안 틱마다 +1. 놓거나 깔리면 0 */
  holdTick: number;
  /** 이번 누름에서 반복으로 벤 횟수(WeaponSpec.holdMin 가속). 공격 엣지가 0으로 */
  holdN: number;
  /** 이번 휘두름이 쥔 채 반복(holdRepeat)으로 나갔다 — 건물을 밀어 올리지 않고 끌어내린다(combat.tryHitStack) · 다시 누르거나 떼면 끊긴다(stepPlayer). 누름 엣지로 나가면 false */
  attackHold: boolean;
}

export type Act2Phase = 'cathedral' | 'tower' | 'bolt' | 'rock' | 'moon';

export type BossPattern =
  | 'charge' | 'pbCharge' | 'multiCharge'
  | 'riseBolt5' | 'riseBolt9' | 'rabbits' | 'cannons';

export type BossSt =
  | 'enter' | 'idle' | 'telegraph' | 'descend' | 'charging'
  | 'rising' | 'attacking' | 'stagger' | 'roar' | 'defeated';

export interface BossState {
  /** 남은 격파 필요 타격 수 (초기 BOSS.HP=230 · 본사 집행기는 STAGE.EXEC_HP) */
  hp: number;
  /** 누적 대미지 (티어 판정용) */
  dmg: number;
  tier: 0 | 1 | 2;
  st: BossSt;
  stTick: number;
  pattern: BossPattern | null;
  /** 마지막 사용 패턴 (연속 금지) */
  lastPattern: BossPattern | null;
  /** 패턴 내부 진행 카운터 (돌진 반복 수, 번개 발사 수 등) */
  step: number;
  /** 보스 표시 고도 */
  y: number;
  /** 돌진 조준 레인 */
  targetLane: Lane;
  hittable: boolean;
}

export type Mode = 'act1' | 'act2' | 'tokoton' | 'bonus' | 'stage' | 'training';

/** 튜토리얼 진행 — 걸음(lesson) 안에서 정한 수만큼 해내면 다음 걸음(core/training.ts) */
export interface TrainingRun {
  /** 지금 걸음(LESSONS 자리). 다 하면 LESSONS.length */
  lesson: number;
  /** 이 걸음에서 해낸 수 */
  rep: number;
  /** 이번 건물을 냈나 */
  spawned: boolean;
  /** 다음 건물까지 쉼(틱) */
  wait: number;
  /** 판 멈춤 — 0 = 안 멈춤 · 양수 = 남은 틱 · -1 = need 키를 누를 때까지 */
  hold: number;
  /** 이번 건물에서 다음에 설 박자(걸음의 beats 자리). 박자는 건물 하나에 한 번씩 */
  beat: number;
  /** 판이 기다리는 키(서 있을 때만) */
  need: 'jump' | 'guard' | 'attack' | 'special' | 'any' | null;
  /** 한 번 해냈다 — 다음 건물까지 쉬는 동안 「통과」. 걸음은 쉼이 끝나야 넘어간다 */
  ok: boolean;
  /** 해낸 건물을 위로 날려 보내는 중 — 화면 위로 나가면 걷는다 */
  launch: boolean;
}

/** 작업 지시서 난이도 — 0 견습 · 1 정규 · 2 외주 */
export type StageDiff = 0 | 1 | 2;

/** 현장 일지 한 판의 진행. 대본 자체는 id로 core/stages.ts에서 다시 찾는다(상태엔 위치만) */
export interface StageRun {
  id: string;
  diff: StageDiff;
  /** 다음에 낼 대본 걸음 */
  step: number;
  /** 다음 걸음 대기를 이미 걸었다 */
  armed: boolean;
  /** 건물 없는 걸음(번개 · 화산탄 · 쉼)의 대기 틱. 건물 걸음은 stackSpawnCd가 센다(▼ 예고) */
  wait: number;
  phase: 'script' | 'boss' | 'done';
  /** 지금 떨어지는 건물의 낙하 — 스폰 때 정해 stackPhysics가 읽는다(명물은 숨 · 무게로 바꾼다) */
  fallG: number;
  fallV: number;
  /** 베기 띄우기 배율(바람탑 들숨) — combat.tryHitStack이 읽는다 */
  liftMul: number;
  /** 지금 건물이 성급한가(대본 「~」) · 최하층이 HP1로 남은 틱 */
  hasty: boolean;
  hastyT: number;
  /** 끝난 틱(대본을 다 치운 틱 · 보스가 쓰러진 틱). 0 = 아직 */
  clearTick: number;
  tally: StageTally;
}

/** 도장 판정용 집계 — core/stage.ts가 이벤트와 개체 수 차이로 센다 */
export interface StageTally {
  /** 가드를 새로 누른 횟수 · 지난 틱에 누르고 있었나 */
  guardPress: number;
  guardHeld: boolean;
  jumps: number;
  specials: number;
  /** 콤보 끊김(comboBreak 이벤트) */
  breaks: number;
  lifeLost: number;
  hatBreak: number;
  /** 땅에 꽂힌 번개 · 땅에 닿은 화산탄 · 더미 최고 */
  strikes: number;
  landed: number;
  maxPile: number;
  /** 최근 60틱 안에 없앤 화산탄 틱 · 넷을 한 번에 없앤 적이 있나 */
  rockKills: number[];
  quad: boolean;
  /** 명물 셈 — 종을 벤 횟수 · 좌판 일곱 번 · 땅에 닿은 짐 */
  bellCuts: number;
  stall7: boolean;
  cargoDown: number;
  /** 2판 숨은 막 셈 — 좌판을 벤 수(장터) · 풍경 창에서 무너뜨린 층(아홉 번) · 13시 종을 받았나 · 장터가 나왔나 */
  stallCuts: number;
  chimeBreaks: number;
  bell13: boolean;
  market: boolean;
  /** 성급한 건물이 급락한 수(대본 `~`) */
  hastyDrops: number;
  /** 보스(명물 · 집행기) 마지막 한 타가 필살 */
  finishSpecial: boolean;
  /** 걸음(건물 · 보스)마다 치운 틱 */
  splits: number[];
  /** 지난 틱 끝의 살아 있는 화산탄 수 — 이번 틱 격파를 센다 */
  rocksSeen: number;
  /** 지난 틱 끝의 번개 수 · 땅에 선 채 벤 번개 */
  boltsSeen: number;
  boltGround: number;
}

/** 명물 보스 — 종탑 · 바람탑 · 구층탑 · 타워크레인 (core/landmark.ts) */
export type LandmarkId = 'bell' | 'wind' | 'pagoda' | 'crane';
/** 구역 명물 — 명물 보스 넷 + 아케이드에만 나오는 넷(풍차 · 물레방아 · 큰북 누각 · 등대) */
export type SightId = LandmarkId | 'mill' | 'wheel' | 'drum' | 'light';

export type LandmarkSt = 'enter' | 'play' | 'sit' | 'slam' | 'rise' | 'down';

export interface LandmarkState {
  id: LandmarkId;
  st: LandmarkSt;
  /** 지금 상태에 머문 틱 */
  t: number;
  /** 몸(종탑 · 바람탑 · 크레인 추). 구층탑은 몸이 s.stack이라 null. 층 = 체력 */
  body: { floors: Floor[]; y: number } | null;
  /** 파 번호 — 종탑 시각 칸 · 바람탑 노래 박 · 크레인 짐 번호 */
  wave: number;
  /** 이번 파에서 던진 수 · 구층탑 남은 층 · 크레인 짐 상태(0 아직 · 1 땅에 닿음 · 2 걸림) */
  n: number;
  /** 종탑 이번 파 점수(공중 가드 2점) · 바람탑 장터(1 = 나옴) · 구층탑 풍경 기와까지 남은 틱 · 크레인 내리는 중엔 케이블 벤 수, 놓은 뒤엔 오르는 중(1) */
  got: number;
  /** 던질 차례까지 남은 틱(예고) · 구층탑 풍경 창 남은 틱 · 크레인 걸기 연속(0 처음 · 2 반창 중 · 1 반창 뒤라 다음 걸림이 온창) */
  cue: number;
  /** 종탑 내려찍기 판정(0 아직 · 1 지남 · 2 막음) / 바람탑 0 들숨 · 1 날숨 / 구층탑 풍경 남은 틱 / 크레인 0 내리는 중 · 1 놓음 */
  air: number;
  /** 종탑 파 시작부터 센 틱(정각) · 바람탑 지금 좌판을 띄운 횟수(−1 = 젖음) · 구층탑 마지막으로 층이 깨진 틱 · 크레인 갈고리 띠 아래 끝 */
  k: number;
  /** 종탑 공중 가드로 올린 종 · 바람탑 역풍으로 가는 중 · 구층탑 지난 틱에 크게 떠오르던 중(띄움 판정) */
  flying: boolean;
  /** 2판 보조 셈 — 종탑 13시(0 없음 · 1 걸림 · 2 떨어지는 중) · 바람탑 맞바람 남은 틱 · 구층탑 이어 허문 층 수 · 크레인 버릇 셈(−2~2) */
  x: number;
}

/** 구역 작전 기믹. none = 아케이드 기본. 수치 테이블 MAT_HP 구조는 유지. */
export type GimmickId = 'none' | 'glass' | 'ice' | 'night' | 'orbit' | 'tour' | 'weld';

/** 장착 필살. 체크포인트 타격 수에 영향을 주면 안 된다. */
export type WazaId = 'tenchi' | 'ageba' | 'mukjul' | 'dalmuri' | 'nakgwan' | 'baram';

/**
 * 장착 무기. 대미지는 전부 1이다 — 2막 체크포인트가 층 HP 합(=타격 수)이라 대미지를 바꾸면
 * 산술이 깨진다. 무기는 사거리·띄우기·필살 게이지 배율만 바꾼다(config WEAPON).
 */
export type WeaponId = 'sword' | 'hammer' | 'crowbar' | 'grinder' | ToolId | GreatswordId | ScoreWeaponId;

/** 점수 무기(무기 루프 12-18) — 상점에서 안 판다. 아케이드 최고 기록이 문턱을 넘으면 들어온다(meta/economy SCORE_WEAPONS) */
export type ScoreWeaponId = 'chain' | 'safe' | 'swallow' | 'mixer' | 'lasttrain';

/** 연장(11-20 다섯 → 맨홀 빼고 드릴 셋). 세 칸에 고유 규칙 하나씩(config WeaponSpec 선택 칸). 대미지 · 프레임은 같다 */
export type ToolId = 'shovel' | 'pickaxe' | 'jackhammer' | 'pipe' | 'drill' | 'coredrill' | 'auger' | 'diadrill';

/** 대검 — 칼날 모양·색(render/sprites)과 세 칸(config WEAPON)만 다르다. 쥐는 자세는 하나 */
export type GreatswordId = 'iron' | 'brick' | 'saw' | 'hazard' | 'rod' | 'beam' | 'glass' | 'flame' | 'frost' | 'thunder' | 'tide' | 'icicle' | 'onyx' | 'volt' | 'crane' | 'phoenix' | 'shade' | 'brush' | 'gold';

/** 보급품. 상자는 고정 순서로 돈다(config SUPPLY.ROTATION) — 확률 없음. 안전모(hat)는 상자 밖, 콤보로 번다(HAT). */
export type ItemId = 'gloves' | 'coffee' | 'hat' | 'dust';

/** 타격감 이벤트 — core가 발행, 렌더/오디오/햅틱이 소비 (JUICE 매트릭스 키) */
export type JuiceKind =
  | 'hit' | 'floorCollapse' | 'stackDestroy' | 'butterCollapse'
  | 'special' | 'hurt' | 'guardBounce' | 'guardAirBounce' | 'bossHit' | 'bossDefeat'
  | 'boltCue' | 'boltStrike' | 'shotFire' | 'gaugeFull' | 'comboBreak'
  | 'chapterUnlock' | 'bonusEnter' | 'bonusPerfect' | 'phaseClear'
  | 'jump' | 'land' | 'headBonk' | 'guardDenied' | 'lifeLost' | 'slash'
  | 'supply' | 'hatBreak' | 'hatGet' | 'pinEscape' | 'pinSave' | 'pinReady'
  | 'wazaSwing' | 'wazaHit' | 'wazaBurst'
  | 'perkOffer' | 'perkPick' | 'vault' | 'guest' | 'weld' | 'order' | 'sight';

export interface JuiceEvent {
  kind: JuiceKind;
  lane?: Lane;
  /** 발생 고도 (렌더 좌표 계산용) */
  y?: number;
  /** 발생한 가로 자리(px) — 레인 밖에서 난 일만(shotFire의 총구 · 옆에 떨어진 대포탄 boltStrike) */
  x?: number;
  mat?: Material;
  combo?: number;
  /** 부가 수치 (완파 층수 등) */
  n?: number;
  /** floorCollapse: 그 건물의 마지막 층(같은 틱에 stackDestroy가 나간다 · 전설 그림은 완파만 그린다) */
  last?: boolean;
  /** floorCollapse: 필살 올려베기가 한 틱에 여러 층을 깬다(전설 층 깨기 그림은 건너뛴다 · 필살 그림이 맡는다) */
  waza?: boolean;
  /** floorCollapse: 고압선 대검 전류가 같은 틱에 남은 맨 아래층으로 번진다(그 층이 무너지면 combo 없는 floorCollapse가 하나 더) */
  chain?: boolean;
  /** hit · floorCollapse: 쥔 채 반복 타격(드릴류)이 갈아 낸 것 — 렌더가 먹 튐을 작게 · 흔들림을 덜 준다 */
  grind?: boolean;
  /** hit · floorCollapse: 두 번 깎은 베기(해일 · 점수 무기 규칙) — core가 히트스톱을 JUICE_SYS.CUT2_HITSTOP 더 주고, 소리는 한 겹 얹는다(히트 확인) */
  cut2?: boolean;
  /** hit · land: 떨어지던 돌이 이 틱에 깨졌다(베었거나, 더미가 안 쌓이는 1막 땅에 떨어졌다) — 렌더가 돌 조각을 낸다 */
  rockBreak?: boolean;
  /** stackDestroy: 구역 명물 · 2막 대성당 · 마천루를 쓰러뜨렸다 — 멈춤이 길다(JUICE_SYS.GREAT_HITSTOP) */
  great?: boolean;
  /** stackDestroy: 받은 완파 점수(황금 destroyMul을 탄 값 · 자막이 그대로 쓴다) */
  pts?: number;
  /** supply: 상자에서 나온 것 */
  item?: ItemId;
  /** lifeLost: 목숨을 잃은 원인 — 결과 비고 줄이 고른다(content/screens QUIP_RULES) */
  why?: LossWhy;
  /** vault: 굴림으론 안 나왔는데 천장(VAULT.PITY)이 꽉 찬 금고를 냈다 — 팝업이 「드디어」를 붙인다 */
  pity?: boolean;
  /** vault: 그 금고 건물의 구역 — 도감 「금고 문」. 깨는 타격이 구역 경계를 넘기면 같은 틱에 구역이 바뀌어 s.chapter로는 못 읽는다(9판 검토) */
  theme?: Theme;
  /** guest: 층이 깨지며 떨어져 나온 것(y = 그 층 가운데 고도). n = 1이면 도감에 처음 찍혔다(scenes가 채운다) */
  guest?: GuestId;
  /** order: 담당자 주문(core/orders.ts) — n = 0 새 주문 · 1 해냄(pts = 받은 점수) · 2 안 하고 깼다 · 3 건물이 사라졌다 */
  order?: OrderId;
  /** sight: 구역 명물 — n = 0 내려온다 · 1 깼다 */
  sight?: SightId;
}

/** 담당자 주문 — 가드로 받기 · 공중에서 받기 · 뛰어올라 깨기 · 필살 쓰기 · 시간 안에 부수기 · 마지막 층을 공중에서 베기 */
export type OrderId = 'guard' | 'airGuard' | 'air' | 'special' | 'quick' | 'finish' | 'noGuard' | 'noJump';
export interface OrderRun {
  /** until = 이 틱이 되면 끝난다(quick만) */
  now: { id: OrderId; left: number; stack: FallingStack; until?: number } | null;
  last: OrderId | null;
  /** 완파 수가 이만큼 되면 다음 주문 */
  next: number;
}

/** 목숨을 잃은 원인. crush = 건물에 깔림(진입) · pinTime = 깔린 채 시간 초과 · pinZ = 깔린 채 공격이 단단한 층에 막힘 ·
 *  pile = 돌더미에 내려앉아 깔림 · bolt = 번개 · rock = 화산탄 · shot = 전기탄 · 대포탄 · boss = 집행기 돌진 · landmark = 명물(종 내려찍기) */
export type LossWhy = 'crush' | 'pinTime' | 'pinZ' | 'pile' | 'bolt' | 'rock' | 'shot' | 'boss' | 'landmark';


export interface BonusState {
  /** 이벤트 회차 1~3 (토코톤 4+ = 100겹 반복) */
  round: number;
  /** 남은 틱 (30s = 1800) */
  ticksLeft: number;
  /** 이번 라운드 남은 스폰 큐 (겹수 배열) */
  queue: number[];
  /** 파괴한 버터바 수 / 총 수 (PERFECT 판정) */
  destroyed: number;
  total: number;
  perfect: boolean;
  /** 종료 후 복귀 모드 (act1 본편 / tokoton) */
  returnMode: 'act1' | 'tokoton';
}

export interface GameState {
  tick: number;
  rngState: number;
  mode: Mode;
  act2Phase: Act2Phase | null;
  /** 1막 진행 챕터 index 0~3 */
  chapter: number;
  player: PlayerState;
  /** 현재 낙하 스택 (1막/2막 P1·P2/버터바) */
  stack: FallingStack | null;
  /** 다음 스택 스폰까지 틱 */
  stackSpawnCd: number;
  entities: Entity[];
  /** 층 붕괴 후 남아 떨어지는 박스 */
  debris: DebrisPiece[];
  /** 레인별 바닥 적재 화산탄 수 */
  groundRocks: number;
  boss: BossState | null;
  bonus: BonusState | null;
  /** 2막 페이즈 진행 카운터 (act2.ts 전용) */
  act2c: { spawned: boolean; bolts: number; rocks: number; cd: number; t: number; /** 국면이 끝난 뒤 흐른 틱 */ out?: number } | null;
  combo: number;
  /**
   * 이번 판 최고 콤보. 결과화면·저장 기록이 읽는 값이다.
   * ★08-30 7차: 결과화면이 `combo`(현재 카운터)를 읽어 **항상 0**이었다 — 죽는 히트가
   * `hurtPlayer` 안에서 `breakCombo()` 를 먼저 부르고 그 다음에 over 플래그를 세우기 때문.
   */
  peakCombo: number;
  score: number;
  /** 방어 게이지 0~100 (원작 핑크 bougyobar) — 가드 전용. 0이면 가드 불가 */
  guardGauge: number;
  /** 기술 게이지 0~100 (원작 황색 wazabar) — 타격으로만 충전, 필살기 전용 */
  wazaGauge: number;
  /** 시작 장비 「필살 충전」 남은 수 — 게이지가 비면 하나 써서 가득 채운다. 평소엔 0 */
  wazaBank: number;
  /** 지금 게이지가 받은 것(시작 장비 · 충전 · 먹 대검 덤)이다. 스스로 채우기 시작하면(addGauge) 풀린다 */
  wazaFree: boolean;
  /** 방어 게이지 회복 대기 틱 (가드 사용 직후 잠시 회복 정지) */
  guardRegenCd: number;
  lives: number;
  /** 히트스톱 남은 틱 (sim 스킵, 버퍼는 수집) */
  hitstop: number;
  /** 1막 진행도 0~1 (토코톤 0~2) */
  p: number;
  /** 2막 이어하기 체크포인트 (0=없음/40/148/168) */
  checkpoint: number;
  /** 2막 풀콤보 플래그 (99,999,999 엔딩 판정) */
  fullCombo: boolean;
  /** 이번 프레임 발행 이벤트 — 소비 측이 클리어 */
  events: JuiceEvent[];
  /** 게임 종료 플래그 */
  over: 'gameover' | 'cleared' | null;
  /** 구역 작전 기믹 (아케이드는 none) */
  gimmick: GimmickId;
  /** 이번 주행 장착 필살 */
  waza: WazaId;
  /** 이번 주행 장착 무기 */
  weapon: WeaponId;
  /** 이번 판 1막·토코톤 완파 수 — 보급 상자 주기 */
  drops: number;
  /** 건물 사이 번개(7판 나1)를 마지막으로 뽑은 drops — 건물 사이 한 번만 뽑는다 */
  hazDrops: number;
  /** 통째 없이 연 금고 수(천장 · VAULT.PITY) — 판 사이엔 저장 칸 vaultDry가 잇는다 */
  vaultDry: number;
  /** 안전모를 쓰고 있다 — 다음 깔림 1회를 막는다. 2막에 들어가면 벗는다 */
  hat: boolean;
  /** 무기 pinSave(굴착 드릴)에서 쓰고 아직 다시 안 찬 수 */
  pinSaved: number;
  /** 굴착 드릴을 쓴 뒤 부순 건물 수(pinSaveEvery에서 다시 찬다) */
  pinDowns: number;
  /** 베기로 층을 무너뜨린 수(고압선 collapseChain이 센다) */
  chainN: number;
  /** 베기가 건물에 마지막으로 닿은 틱(그림자 restBreak가 잰다 · 판 시작 = 쉰 채) */
  hitAt: number;
  /** 가드로 건물을 튕긴 틱(쇠사슬 대검 counterTicks가 잰다 · 맞히면 −1e9로 되돌림) */
  counterAt: number;
  /** 마지막으로 목숨을 잃은 틱(아케이드 숨 고르기 · building breath) */
  lostAt: number;
  /** 토코톤 버터바 사이클 진입 인덱스 — 히트스톱이 경계 틱을 삼켜도 소실 없게 (08-30 검증) */
  tokotonCycle: number;
  /** 작업 지시서 진행 (mode 'stage'일 때만) */
  stage: StageRun | null;
  /** 명물 보스 (작업 지시서 보스전일 때만) */
  lm: LandmarkState | null;
  /** 수습 교육판 진행 (mode 'training'일 때만) */
  training: TrainingRun | null;
  /** 시간차 필살이 도는 중(config WAZA_RUN) — t = 발동 히트스톱 뒤 지난 틱, stack = 벤 건물(같은 건물일 때만 멈추고 터뜨린다) */
  wazaRun: WazaRun | null;
  /** 필살 대미지가 들어간 마지막 틱 — 보스를 필살로 끝냈나(작업 지시서 특기 사항)를 이 틱으로 가린다 */
  wazaHitTick: number;
  /** 현장 조건(core/perks.ts) — 아케이드 판만 있다. null = 이 판엔 없다(토코톤 · 특별작전 · 지시서 · 버터바) */
  perk: PerkRun | null;
  /** 담당자 주문(core/orders.ts) — 아케이드 판만, 평생 첫 판은 빼고. null = 이 판엔 없다 */
  order: OrderRun | null;
  /** 명물이 나온 구역 수 — 아케이드 판만. null = 이 판엔 명물이 없다 */
  sights: number | null;
  /** 도감에 찍힌 명물(SIGHT.ALL 비트) — 한 구역에서 하나만 봤으면 다른 하나가 온다 */
  sightSeen?: number;
}

/** 현장 조건 — config PERK의 키 */
export type PerkId = 'reach' | 'glove' | 'coffee' | 'hat' | 'counter' | 'breath' | 'overtime' | 'rush' | 'bare' | 'vault' | 'rope' | 'rod';

export interface PerkRun {
  /** 고른 조건(판 끝까지) · 내민 적 있는 조건(같은 판에 두 번 안 나온다) */
  picked: PerkId[];
  seen: PerkId[];
  /** 지금 내민 쪽지 — 있는 동안 시뮬이 선다. a = 왼쪽(안전 · 점프) · b = 오른쪽(욕심 · 공격) · t = 뜬 뒤 틱 · calm = 손을 놓은 틱 */
  offer: { a: PerkId; b: PerkId; t: number; calm: number } | null;
}

export interface WazaRun {
  id: WazaId;
  t: number;
  stack: FallingStack | null;
}

/** 프레임 입력 — input 레이어가 생성해 sim에 주입 */
export interface InputFrame {
  // ★08-30 5차: 점프는 **단발 엣지**다(원작 문법). 4차에 넣었던 jumpHold(가변 점프)는 사용자
  // 지시("한번 누르면 슝 솟아야하는데 왜 누르고있게만들었어?")로 철거했다. 홀드는 guard만.
  jump: boolean;    // 엣지
  guard: boolean;   // 홀드 (레벨)
  attack: boolean;  // 엣지
  special: boolean; // 엣지
  /** 공격 키를 누르고 있나(레벨). 착암기(WeaponSpec.holdRepeat)만 읽는다. 없으면 안 누름 */
  attackHeld?: boolean;
}

export const EMPTY_INPUT: InputFrame = {
  jump: false, guard: false, attack: false, special: false,
};
