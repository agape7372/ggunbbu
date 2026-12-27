// GameState.events → SFX. core는 이벤트만 발행, 이 모듈이 프레임마다 소비(클리어는 씬).
// boltCue/land 등은 kind 재사용 — 페이즈·보스 상태로 전용 프리셋을 고른다.
import type { GameState, GuestId, SightId, JuiceEvent, JuiceKind, Material, WeaponId } from '../core/types';
import { ACT1, AUDIO, BOSS, HAT_FX, JUICE, STACK, TPS, WAZA_RUN, WEAPON } from '../config';
import { arcadeRule } from '../core/building';
import { playSfx, pulseDuckBgm, setComboLayer } from './audio';
import type { SfxName } from './sfx';
import { landmarkSounds, snapOf, type LmSnap } from './landmarkSfx';
import { lmAct, spawnCueCd } from '../core/landmark';

const STRONG_MAT: ReadonlySet<Material> = new Set(['hard', 'cathedral', 'lobby', 'penthouse']);

const COMBO_DROP_COVER: ReadonlySet<JuiceKind> = new Set([
  'guardBounce', 'hurt', 'butterCollapse',
]);

/** 1200부터 대검은 제 소리 — 타격에, 층 깨기·완파엔 붕괴음 위에 얹는다 */
export const GREAT_OWN: Partial<Record<WeaponId, SfxName>> = {
  flame: 'hitFlame', frost: 'hitFrost', onyx: 'hitOnyx', gold: 'hitGold', thunder: 'hitThunder', crane: 'hitCraneArm', brush: 'hitSumi',
  phoenix: 'hitPhoenix', tide: 'hitTide', volt: 'hitVolt', icicle: 'hitIcicle', shade: 'hitShade',
  swallow: 'hitSwallow', mixer: 'hitMixer', lasttrain: 'hitLasttrain',
};
/** 연장 전설의 제 소리 — 대검 전설(GREAT_OWN)과 같이 타격마다 · 층 깨기 · 완파 붕괴음 위에 얹는다 */
export const TOOL_OWN: Partial<Record<WeaponId, SfxName>> = { diadrill: 'hitDiamond' };
/** 무기별 타격음 — 연장(11-20 새것은 있는 소리를 빌린다: 삽 퍽 · 곡괭이 깨짐 · 착암기 지익 · 파이프 깡 · 드릴 틱 · 코어 드릴 지익 · 굴착 드릴 퍽), 값싼 대검(연장 소리를 빌린다: 벽돌 쿵 · 철근 깡 · 유리 틱), 전설(대검 열둘 GREAT_OWN · 연장 하나 TOOL_OWN)은 제 소리. 없으면(철거칼) 재질·변형 */
const WEAPON_HIT: Partial<Record<WeaponId, SfxName>> = {
  hammer: 'hitHammer', crowbar: 'hitBar', grinder: 'hitGrind',
  shovel: 'hitLow', pickaxe: 'hitStrong', jackhammer: 'hitGrind', pipe: 'hitBar', drill: 'hitTick', coredrill: 'hitGrind', auger: 'hitLow',
  iron: 'hitStrong', saw: 'hitGrind', hazard: 'hitBar', beam: 'hitHammer', brick: 'hitHammer', rod: 'hitBar', glass: 'hitTick', chain: 'hitBar', safe: 'hitStrong', ...GREAT_OWN, ...TOOL_OWN,
};

/** 넘김 그림이 새로 지어진 완파 — 타격음 대신 그림 박자를 딴 마무리 소리를 붕괴음 위에 얹는다 */
export const FINALE: Partial<Record<WeaponId, SfxName>> = { safe: 'finSafe', mixer: 'finMixer', lasttrain: 'finTrain', chain: 'finChain', swallow: 'finSwallow' };

/** 필살이 부순 완파 — 그때는 완파 그림이 안 돈다(renderer beginChainHold와 같은 조건) */
const brokenByWaza = (s: GameState): boolean =>
  !!s.wazaRun || s.events.some((v) => v.kind === 'special' || v.kind === 'wazaHit' || v.kind === 'wazaBurst' || v.kind === 'wazaSwing');

/** 딸려 온 것이 떨어져 나오는 소리 — 무너지는 소리에 안 묻히게 조금 늦춰 낸다(GUEST_DELAY) */
const GUEST_SFX: Readonly<Record<GuestId, SfxName>> = {
  laundry: 'guCloth', pots: 'guPot', sale: 'guWood', pigeons: 'guFlap', closing: 'guCloth', cat: 'guMeow',
  lanterns: 'guCloth', fish: 'guCloth', origin: 'guWood', parrot: 'guParrot',
  chime: 'chime', jars: 'guPot', myeong: 'guWood',
  movein: 'guCloth', aircon: 'craneClunk', magpie: 'guMagpie',
  balloons: 'guBalloon', umbrella: 'guCloth', bike: 'guBell', phono: 'guPhono', kite: 'guCloth', piano: 'guPiano',
  carpet: 'guCloth', melons: 'guWood',
};
const GUEST_DELAY = 0.09;

/** 구역 명물이 내려올 때 — 작업 지시서 명물 소리 가운데 짧고 도장보다 안 큰 것 */
const SIGHT_SFX: Readonly<Record<SightId, SfxName>> = {
  bell: 'bellToss', wind: 'windIn', pagoda: 'chime', crane: 'craneClunk', mill: 'windOut', wheel: 'waterWheel', drum: 'bigDrum', light: 'fogHorn',
};

/** 기본 타격 3변형(중음·저음·노이즈 비중) — 라운드로빈으로 반복 피로를 던다 */
const HIT_VARIANTS: readonly SfxName[] = ['hit', 'hitLow', 'hitTick'];
let hitRR = 0;
let prevCombo = 0;
let bossEnter = 0; // 집행기 입장 소리를 어디까지 냈나
let incomingFired = false;

/** 콤보 → 타격음 피치(반음). 장조 펜타토닉 사다리, 상한 +7, 내려가지 않는다. */
export function comboSemitones(combo: number): number {
  const ladder = AUDIO.PITCH_LADDER;
  return ladder[Math.min(ladder.length - 1, Math.floor(combo / AUDIO.PITCH_STEP_COMBO))];
}

/**
 * 콤보가 이정표(50/100/200/300/500/999)를 올라서는 틱이면 그 값, 아니면 null.
 * 이어하기(체크포인트 콤보 168)처럼 한 번에 크게 뛰는 건 타격이 아니므로 세지 않는다.
 */
export function comboMilestone(prev: number, now: number): number | null {
  if (now <= prev || now - prev > AUDIO.MILESTONE_MAX_JUMP) return null;
  for (let i = AUDIO.MILESTONES.length - 1; i >= 0; i--) {
    const m = AUDIO.MILESTONES[i];
    if (prev < m && now >= m) return m;
  }
  return null;
}

export function consumeAudio(s: GameState): void {
  const kinds = new Set<JuiceKind>();
  for (const e of s.events) kinds.add(e.kind);

  for (const e of s.events) {
    const mapped = mapEvent(e, s, kinds);
    if (mapped) {
      const semis = e.kind === 'hit' ? comboSemitones(e.combo ?? 0) : 0;
      // 구역 재질 — 일반 무너짐 · 완파 소리만 구역마다 반음 몇 개 옮긴다(무기 전용 소리 · 종은 그대로)
      const theme = s.stack?.theme ?? ACT1.CHAPTER_THEMES[s.chapter];
      const crumble = theme ? AUDIO.COLLAPSE_SEMIS[theme] : 0;
      for (const name of mapped) {
        // 필살 폭발은 히트스톱이 풀리는 틱에 화면에서 터진다 — 폭발음도 그 박자로 늦춘다
        if (name === 'special' && e.kind === 'special') {
          playSfx('specialCharge'); // 휘익은 지금, 폭발은 히트스톱이 풀릴 때
          playSfx(name, { delay: JUICE.special.hitstop / TPS });
        } else if (name === 'inkSnap' && e.kind === 'special') playSfx(name, { delay: JUICE.special.hitstop / TPS }); // 무음일섬 — 한 줄을 뽑는 프레임(wazaShow)
        else if (name === 'sheathe') playSfx(name, { delay: (JUICE.special.hitstop + WAZA_RUN.mukjul.burst - 8) / TPS }); // 터지기 여덟 틱 전
        else if (name === 'hatGet') playSfx(name, { delay: HAT_FX.LAND / TPS }); // 고비 소리는 지금, 「팅」은 머리에 씌워질 때
        else if ((name === 'floorCollapse' || name === 'destroy') && crumble !== 0) playSfx(name, { pitchSemitones: crumble });
        else if (e.kind === 'guest') playSfx(name, { delay: GUEST_DELAY });
        else playSfx(name, semis !== 0 ? { pitchSemitones: semis } : undefined);
      }
    }
  }
  // 덕킹은 틱당 한 번 — 필살·격파(깊게)가 완파(가볍게)와 겹치면 깊은 쪽만
  if (kinds.has('special') || kinds.has('wazaBurst') || kinds.has('bossDefeat')) pulseDuckBgm();
  else if (kinds.has('stackDestroy') || s.events.some((e) => e.kind === 'vault' && e.n === 2)) pulseDuckBgm(AUDIO.DUCK_DESTROY, AUDIO.DUCK_DESTROY_S); // 꽉 찬 금고도 완파만큼

  if (comboMilestone(prevCombo, s.combo) !== null) playSfx('milestone');
  prevCombo = s.combo;
  setComboLayer(s.combo);

  // 보스 입장 — 곡이 빠진 정적 속에 집행기가 층을 놓고(철컥), 그 층이 부서지는 틱에 포효와 곡이 같이 터진다. 상태 읽기, 이벤트 없음. 한 번씩만.
  const b = s.boss;
  const cue = b?.st !== 'enter' ? 0 : b.stTick >= BOSS.INTRO.BREAK ? 2 : b.stTick >= BOSS.INTRO.RELEASE ? 1 : 0;
  if (cue > bossEnter) playSfx(cue === 2 ? 'bossRoar' : 'craneClunk');
  bossEnter = cue;

  // 다음 건물 낙하 예고(렌더의 ▼가 뜨는 바로 그 틱) — 히트스톱으로 틱이 반복돼도 한 번만
  const incoming = spawnCueCd(s) === STACK.SPAWN_CUE_TICKS;
  if (incoming && !incomingFired) playSfx('incoming');
  incomingFired = incoming;

  playLandmark(s);
}

// 명물 소리 — 이벤트가 없는 것(똑딱 · 댕 · 휘파람 · 풍경 · 끼릭 · 철컥)은 직전 틱과의 차이로 낸다.
// 판이 바뀌거나(다른 state) 틱이 되감기면 비운다. 상태는 읽기만 한다.
let lmPrev: LmSnap | null = null;
let lmOwner: GameState | null = null;

function playLandmark(s: GameState): void {
  const cur = snapOf(s);
  if (lmOwner !== s || (lmPrev && cur && cur.tick < lmPrev.tick)) lmPrev = null;
  lmOwner = s;
  if (!cur) { lmPrev = null; return; }
  for (const snd of landmarkSounds(lmPrev, cur)) {
    playSfx(snd.name, { pitchSemitones: snd.semis, dur: snd.dur, delay: snd.delay });
  }
  if (!lmPrev || cur.tick !== lmPrev.tick) lmPrev = cur; // 같은 틱(히트스톱)은 직전 장면을 지킨다
}

/** 층이 무엇으로 됐나 — 콘크리트와 돌은 무너지는 소리 그대로, 유리 · 얼음 · 판자만 꼬리를 얹는다 */
function floorTail(mat: Material | undefined, s: GameState): SfxName | null {
  if (!mat) return null;
  if (s.gimmick === 'ice') return 'flIce';
  if (mat === 'office' || (s.gimmick === 'glass' && mat === 'weak')) return 'flGlass'; // 유리 골목은 약한 층만 유리로 그린다
  if (mat !== 'mid') return null;
  // 중간재 그림은 구역마다 다르다 — 현대 구역만 유리 격자, 나머지는 판자와 나무 창살
  return (s.stack?.theme ?? ACT1.CHAPTER_THEMES[s.chapter]) === 'modern' ? 'flGlass' : 'flWood';
}

export function mapEvent(e: JuiceEvent, s: GameState, kinds: Set<JuiceKind>): SfxName[] | null {
  switch (e.kind) {
    case 'slash':
      return ['whiff'];
    case 'hit': {
      if (e.mat === 'bell') return ['bellClang']; // 종은 안 깎인다 — 깡
      if (!e.mat && s.boss?.pattern === 'rabbits') return ['cancel'];
      const own = WEAPON_HIT[s.weapon];
      if (e.rockBreak) return [own ?? 'hitStrong', 'rockLand']; // 떨어지는 돌이 깨졌다 — 타격음 밑에 돌 부서지는 소리
      // 두 번 깎은 베기 — 제 타격음 밑에 묵직한 한 겹(히트 확인 · 12-18)
      if (e.cut2) return [own ?? 'hitStrong', own === 'hitStrong' ? 'hitBar' : 'hitStrong'];
      // 금고 층(맞고 남은 층 = 맨 아래) — 제 타격음 위에 쇠 울림을 얹는다(9판 히트 확인)
      if (s.stack?.floors[0]?.vault || s.stack?.floors[0]?.weld) return [own ?? 'hitStrong', 'hitBar'];
      if (own) return [own];
      if (e.mat && STRONG_MAT.has(e.mat)) return ['hitStrong'];
      return [HIT_VARIANTS[hitRR++ % HIT_VARIANTS.length]];
    }
    case 'supply':
      return ['supply'];
    case 'guest': // 도감에 처음 찍히는 도장 소리는 scenes가 낸다(이 소비가 도감 표시보다 먼저 돈다)
      return e.guest ? [GUEST_SFX[e.guest]] : null;
    case 'order': // 새 주문 = 무전 소리 · 해냄 = 도장
      return e.n === 0 ? ['uiBlip'] : e.n === 1 ? ['stamp'] : null;
    case 'sight': // 구역 명물 — 내려온다 = 제 소리(지시서 명물과 같은 것) · 깼다 = 고비 소리
      return e.n === 0 && e.sight ? ['stamp', SIGHT_SFX[e.sight]] : ['milestone'];
    case 'weld': // 가드로 받은 쇠판 — 울림, 갈라지면 묵직하게 한 겹 더
      return e.n === 2 ? ['hitBar', 'hitStrong'] : e.n === 1 ? ['hitBar'] : [];
    case 'vault': // 금고 문 철컥 + 등급만큼 짤랑(통째는 이정표 팡파르)
      return e.n === 2 ? ['craneClunk', 'milestone'] : e.n === 1 ? ['craneClunk', 'coin', 'stamp'] : ['craneClunk', 'coin'];
    case 'hatBreak':
      return ['hatBreak'];
    case 'pinSave': // 굴착 드릴이 깔림을 뚫고 나왔다 — 퍽 + 안전모 깨짐 소리를 빌린다
      return ['hitLow', 'hatBreak'];
    case 'pinReady': // 다시 찼다 — pinSave의 퍽만 가볍게
      return ['hitLow'];
    case 'hatGet':
      return ['hatGet'];
    case 'floorCollapse': {
      if (e.mat === 'bell') return ['bellThud']; // 종이 땅에서 깨졌다 — 퉁
      const own = GREAT_OWN[s.weapon] ?? TOOL_OWN[s.weapon];
      const names: (SfxName | null | undefined)[] = ['floorCollapse', floorTail(e.mat, s), own];
      return names.filter((n) => n != null);
    }
    case 'stackDestroy': {
      const fin = FINALE[s.weapon];
      if (fin && !brokenByWaza(s)) return ['destroy', 'gorogoro', fin];
      const own = GREAT_OWN[s.weapon] ?? TOOL_OWN[s.weapon];
      return own ? ['destroy', 'gorogoro', own] : ['destroy', 'gorogoro'];
    }
    case 'butterCollapse':
      return ['butterPop'];
    case 'special':
      // 시간차 필살은 휘익만 — 폭발은 터지는 틱(wazaBurst)에. 무음일섬은 뽑는 소리 · 칼 거둠을 미리 걸어 둔다
      if (s.waza === 'mukjul') return ['whiff', 'specialCharge', 'inkSnap', 'sheathe'];
      if (s.waza in WAZA_RUN) return ['whiff', 'specialCharge'];
      return ['whiff', 'special']; // 입력 틱 = 휘두름, 폭발음은 consumeAudio가 늦춘다
    case 'wazaSwing': // 용오름 = 바람 · 월하난무 = 칼마다 끊어 치는 소리 · 십이연참 = 휘익
      if (s.waza === 'baram') return ['gust'];
      return [s.waza === 'dalmuri' ? 'inkSnap' : 'whiff'];
    case 'wazaHit': {
      const own = WEAPON_HIT[s.weapon];
      return [own ?? HIT_VARIANTS[hitRR++ % HIT_VARIANTS.length]];
    }
    case 'wazaBurst':
      return s.waza === 'nakgwan' ? ['stamp', 'special'] : ['special'];
    case 'hurt':
      return ['pinned'];
    // 쇠사슬 대검 — 튕긴 순간 반격 창이 열린다는 걸 쇠 울림으로(규칙이 켜진 판만 · 글자 없이)
    case 'guardBounce':
      return WEAPON[s.weapon].counterTicks && arcadeRule(s) ? ['guardGround', 'hitBar'] : ['guardGround'];
    case 'guardAirBounce':
      return WEAPON[s.weapon].counterTicks && arcadeRule(s) ? ['guardAir', 'hitBar'] : ['guardAir'];
    case 'bossHit':
      // 종탑: 되돌린 종이 몸에 꽂힐 때(play 중) — 던질 때의 댕보다 크고 길게. 창 중 필살 타격은 그대로
      // 3막(몸 한 층)은 시보라 꽂힘이 곧 대미지 — 울림 대신 쾅
      // 점수가 종 수에 닿아 파가 바로 끝나는 꽂힘은 같은 틱에 sit이 된다(t 0) — 그것도 꽂힘이다
      if (s.lm?.id === 'bell' && (s.lm.st === 'play' || (s.lm.st === 'sit' && s.lm.t === 0))) {
        return [s.lm.body && lmAct(s) === 3 ? 'bellBoom' : 'bellBody'];
      }
      return ['bossHit'];
    case 'bossDefeat':
      return ['bossDefeat'];
    case 'boltCue':
      // 종탑 종 던지기 · 크레인 놓기도 이 이벤트를 쓴다 — 댕 · 철컥은 landmarkSounds가 따로 낸다
      if (s.lm?.id === 'bell' || s.lm?.id === 'crane') return null;
      return [mapBoltCue(s)];
    case 'shotFire': // 드론 총 · 대포
      return [s.boss?.pattern === 'cannons' ? 'zap2' : 'zap'];
    case 'boltStrike':
      return [mapBoltStrike(s)];
    case 'gaugeFull':
      return ['gaugeFull'];
    case 'comboBreak':
      for (const k of COMBO_DROP_COVER) if (kinds.has(k)) return null;
      return ['comboDrop'];
    case 'jump':
      return ['jump'];
    case 'land':
      return [e.lane !== undefined ? 'rockLand' : 'land'];
    // 밑면에 부딪힘 — 착지음을 재사용한다(둔탁한 한 방). 새 신스 없이 신호만 준다.
    case 'headBonk':
      return ['land'];
    case 'guardDenied':
      return [s.player.pose === 'guardBreak' ? 'guardBreak' : 'gaugeWarn'];
    case 'lifeLost':
      return ['lifeLost'];
    case 'bonusEnter':
      return ['uiBlip'];
    case 'bonusPerfect':
      return ['perfect'];
    case 'phaseClear': {
      // 100+ = 보스 티어 포효 · 2막 구역 도달 = checkpoint · 그 밖(2막 진입·버터바 끝) = 도장
      const n = e.n ?? 0;
      if (n >= 100) return ['bossRoar'];
      return [s.mode === 'act2' && n > 0 ? 'checkpoint' : 'stamp'];
    }
    case 'chapterUnlock':
      return ['stamp'];
    case 'perkOffer': // 현장 조건 쪽지가 뜬다 · 골랐다
      return ['uiOk'];
    case 'perkPick':
      return ['stamp'];
    default:
      return null;
  }
}

function mapBoltCue(s: GameState): SfxName {
  if (s.act2Phase === 'rock') return 'rockWhistle';
  const b = s.boss;
  if (b) {
    if (b.st === 'telegraph' && b.pattern === 'pbCharge') return 'bossPbTele';
    if (b.st === 'telegraph') return 'bossTele';
    if (b.st === 'attacking' && b.pattern === 'cannons') return 'zap2';
  }
  return 'boltCue';
}

function mapBoltStrike(s: GameState): SfxName {
  const b = s.boss;
  if (b?.pattern === 'cannons') return 'zap3';
  return 'boltStrike';
}
