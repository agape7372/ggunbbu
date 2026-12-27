// 얼굴 달린 철거 중장비 "집행기" FSM. moon 페이즈 ID는 저장/미션 호환용으로 유지.
// [정본] HP 230 (= 원문 50+100+80), 티어 임계 누적대미지 50/150, 230+타 격파.
// 패턴: 돌진/영거리(B)/강화돌진(C)/번개5/번개9(C)/드론5/대포3(C).

import type { BossPattern, BossState, GameState } from './types';
import { registerHit, hurtPlayer, addScore } from './combat';
import { guardCatches } from './player';
import { rand, randInt } from './rng';
import { spawnBolt } from './act2';
import { BOSS, SCORE, SPECIAL, STAGE, TICK, VIEW } from '../config';

export function initBoss(): BossState {
  return {
    hp: BOSS.HP, dmg: 0, tier: 0,
    st: 'enter', stTick: 0,
    pattern: null, lastPattern: null, step: 0,
    y: VIEW.H + BOSS.ENTER_Y_OFFSET, targetLane: 0, hittable: false,
  };
}

function tierPool(tier: 0 | 1 | 2): BossPattern[] {
  if (tier === 0) return ['charge', 'riseBolt5', 'rabbits'];
  if (tier === 1) return ['charge', 'riseBolt5', 'rabbits', 'pbCharge']; // 영거리 돌진을 첫 선택지로도 — 티어0과의 체감 차
  return ['multiCharge', 'riseBolt9', 'rabbits', 'cannons'];
}

export function stepBoss(s: GameState): void {
  const b = s.boss;
  if (!b) return;
  b.stTick += 1;
  const p = s.player;

  // 티어 전이 체크 (enter/roar/defeated 중엔 무시)
  const tier2 = s.stage ? STAGE.EXEC_TIER2_DMG[s.stage.diff] : BOSS.TIER2_DMG; // 본사 집행기는 난이도별 스테이지 전용 값
  const newTier: 0 | 1 | 2 = b.dmg >= tier2 ? 2 : b.dmg >= BOSS.TIER1_DMG ? 1 : 0;
  if (newTier > b.tier && b.st !== 'enter' && b.st !== 'roar' && b.st !== 'defeated') {
    b.tier = newTier;
    setSt(b, 'roar');
    b.hittable = false;
    b.y = BOSS.HOVER_HIGH;
    // 끊긴 패턴의 드론 · 대포는 쏘지 않고 물러난다(포효 동안 떠남을 마저 돈다). 안 그러면 다음 같은 패턴까지 그 자리에 언다
    for (const e of s.entities) {
      if (e.kind === 'rabbit' && e.leaveTicks < 0) e.leaveTicks = BOSS.RABBIT.LEAVE;
      if (e.kind === 'cannon' && e.fireTicks > 0) e.fireTicks = -1;
    }
    s.events.push({ kind: 'phaseClear', n: 100 + newTier }); // 렌더: 포효 연출
    return;
  }

  switch (b.st) {
    case 'enter': {
      // 물고 온 층을 놓는 연출 → 빈손으로 내려온다. 연출용 층은 점수/피격 대상이 아니다.
      const arrive = Math.min(1, b.stTick / BOSS.INTRO.ARRIVE);
      const lower = Math.max(0, Math.min(1,
        (b.stTick - BOSS.INTRO.CLEAR) / (BOSS.INTRO.TICKS - BOSS.INTRO.CLEAR)));
      const ease = (t: number): number => t * t * (3 - 2 * t);
      const enterY = VIEW.H + BOSS.ENTER_Y_OFFSET;
      b.y = enterY + (BOSS.HOVER_HIGH - enterY) * ease(arrive)
        + (BOSS.HOVER_LOW - BOSS.HOVER_HIGH) * ease(lower);
      if (b.stTick >= BOSS.INTRO.TICKS) { setSt(b, 'idle'); b.y = BOSS.HOVER_LOW; b.hittable = true; }
      break;
    }
    case 'idle': { // 회복 틈 — 저공 호버, 딜 창
      b.y = BOSS.HOVER_LOW;
      b.hittable = true;
      if (b.stTick >= BOSS.RECOVER_TICKS) selectPattern(s, b);
      break;
    }
    case 'roar': {
      stepRabbits(s);
      stepCannons(s, b);
      if (b.stTick >= BOSS.ROAR_TICKS) { setSt(b, 'idle'); b.hittable = true; }
      break;
    }
    case 'telegraph': {
      b.hittable = false;
      if (b.pattern === 'pbCharge' && b.stTick <= BOSS.PB_CHARGE.TELEPORT) {
        b.y = 64; // [정본] 영거리 순간이동
      }
      const dur = b.pattern === 'pbCharge' ? BOSS.PB_CHARGE.TELEPORT + BOSS.PB_CHARGE.TELE
        : b.pattern === 'cannons' ? aimTele(s)
        : tele(s);
      if (b.stTick >= dur) {
        if (b.pattern === 'charge' || b.pattern === 'multiCharge') setSt(b, 'descend');
        else if (b.pattern === 'pbCharge') setSt(b, 'charging');
        else if (b.pattern === 'riseBolt5' || b.pattern === 'riseBolt9') setSt(b, 'rising');
        else setSt(b, 'attacking'); // rabbits/cannons
      }
      break;
    }
    case 'descend': {
      b.y = Math.max(64, BOSS.HOVER_HIGH - (BOSS.HOVER_HIGH - 64) * (b.stTick / BOSS.CHARGE.DESCEND));
      b.hittable = b.stTick >= BOSS.CHARGE.DESCEND / 2; // 하강 후반 피격 가능
      if (b.stTick >= BOSS.CHARGE.DESCEND) setSt(b, 'charging');
      break;
    }
    case 'charging': {
      b.y = 64;
      b.hittable = true;
      const dashDur = b.pattern === 'pbCharge' ? BOSS.PB_CHARGE.DASH : BOSS.CHARGE.DASH;
      // 접촉 판정: 저공 돌진 — 플레이어가 지상 부근이면 피격, 가드로 저지
      if (b.stTick === Math.floor(dashDur / 2)) {
        const ga = guardCatches(s);
        const blocked = b.pattern === 'pbCharge'
          ? ga === 'ground'                       // [정본] 영거리: 지면가드/필살 무적만
          : ga !== null;                          // [정본] 돌진: 가드로 저지
        if (blocked) {
          if (b.pattern === 'multiCharge' && b.step < BOSS.MULTI_CHARGE.COUNT - 1) {
            b.step += 1;                          // [정본] 1·2회 저지해도 반복 돌진
            setSt(b, 'telegraph');
            b.stTick = tele(s) - BOSS.MULTI_CHARGE.REAIM; // 재조준 단축
          } else {
            setSt(b, 'stagger');
            s.events.push({ kind: 'guardBounce', y: 64 });
          }
        } else if (
          (b.pattern === 'pbCharge' || p.y < 80)
          && p.invulnTicks <= 0 && p.pose !== 'special'
        ) {
          // [정본] 영거리 돌진은 점프 회피 불가 — 지면가드/필살 무적만
          hurtPlayer(s, 'boss');
          if (b.pattern === 'multiCharge' && b.step < BOSS.MULTI_CHARGE.COUNT - 1) {
            b.step += 1;
            setSt(b, 'telegraph');
            b.stTick = tele(s) - BOSS.MULTI_CHARGE.REAIM;
          } else {
            setSt(b, 'rising');
          }
        }
      }
      if (b.st === 'charging' && b.stTick >= dashDur) {
        // 통과 완료 (플레이어 무적/점프로 회피됨)
        if (b.pattern === 'multiCharge' && b.step < BOSS.MULTI_CHARGE.COUNT - 1) {
          b.step += 1;
          setSt(b, 'telegraph');
          b.stTick = tele(s) - BOSS.MULTI_CHARGE.REAIM;
        } else if (b.pattern === 'charge' && b.tier >= 1 && rand(s) < BOSS.PB_CHARGE.CHAIN_CHANCE) {
          // [정본] B티어: 돌진 후 영거리 연계
          b.pattern = 'pbCharge';
          b.targetLane = p.lane;
          setSt(b, 'telegraph');
          s.events.push({ kind: 'boltCue', lane: p.lane }); // 전용 고음 예고 (렌더: bossPbTele)
        } else {
          setSt(b, 'rising');
        }
      }
      break;
    }
    case 'stagger': {
      const dur = b.pattern === 'pbCharge' ? BOSS.PB_CHARGE.STAGGER
        : b.pattern === 'multiCharge' ? BOSS.MULTI_CHARGE.STAGGER
        : b.pattern === 'riseBolt5' || b.pattern === 'riseBolt9' ? BOSS.RISE.DOWN_WINDOW
        : BOSS.CHARGE.STAGGER;
      b.y = BOSS.HOVER_LOW;
      b.hittable = true;
      if (b.stTick >= dur) setSt(b, 'idle');
      break;
    }
    case 'rising': {
      b.y = Math.min(BOSS.HOVER_HIGH, b.y + 400 * TICK);
      b.hittable = false;
      if (b.stTick >= 40) {
        if (b.pattern === 'riseBolt5' || b.pattern === 'riseBolt9') { setSt(b, 'attacking'); b.step = 0; }
        else setSt(b, 'idle');
      }
      break;
    }
    case 'attacking': {
      stepAttackPattern(s, b);
      break;
    }
    case 'defeated': {
      b.y += 60 * TICK;
      if (b.stTick >= Math.round(BOSS.DEFEAT_SLOW_S / TICK)) s.over = 'cleared';
      break;
    }
  }
}

/** 예고 길이 — 본사 집행기는 스테이지 전용 값 */
function tele(s: GameState): number {
  return s.stage ? STAGE.EXEC_TELE : BOSS.CHARGE.TELE;
}

function aimTele(s: GameState): number {
  return s.stage ? STAGE.EXEC_AIM_TELE : BOSS.CANNON.AIM_TELE;
}

/** 번개 예고에 더하는 틱 — 본사 집행기는 대본 번개처럼 난이도를 따른다(결함 J) */
function boltCue(s: GameState): number {
  return s.stage ? STAGE.DIFF[s.stage.diff].cue : 0;
}

function setSt(b: BossState, st: BossState['st']): void {
  b.st = st;
  b.stTick = 0;
}

function selectPattern(s: GameState, b: BossState): void {
  const pool = tierPool(b.tier).filter((x) => x !== b.lastPattern);
  const pick = pool[randInt(s, pool.length)];
  b.pattern = pick;
  b.lastPattern = pick;
  b.step = 0;
  b.targetLane = s.player.lane;
  setSt(b, 'telegraph');
  s.events.push({ kind: 'boltCue', lane: s.player.lane }); // 렌더: bossTele
}

function stepAttackPattern(s: GameState, b: BossState): void {
  const pat = b.pattern;
  if (pat === 'riseBolt5') {
    b.hittable = false;
    if (b.step < 5 && b.stTick % BOSS.RISE.BOLT_GAP_5 === 1) {
      spawnBolt(s, 0, boltCue(s));  // 단일 레인 — 이동 회피 불가, 존 16f 창에서 베어라 [정본]
      b.step += 1;
    }
    if (b.step >= 5 && !s.entities.some((e) => e.kind === 'bolt')) setSt(b, 'stagger');
  } else if (pat === 'riseBolt9') {
    b.hittable = false;
    if (b.step < 3 && b.stTick % BOSS.RISE.WAVE_GAP_9 === 1) {
      // [정본 재해석] 9발 유지. 원작 3레인 동시 → 단일 레인에선 12f 시차 3연발로 흩는다.
      const c = boltCue(s);
      spawnBolt(s, 0, c); spawnBolt(s, 0, 12 + c); spawnBolt(s, 0, 24 + c);
      b.step += 1;
    }
    if (b.step >= 3 && !s.entities.some((e) => e.kind === 'bolt')) setSt(b, 'stagger');
  } else if (pat === 'rabbits') {
    b.y = BOSS.HOVER_LOW;
    b.hittable = true; // 패턴 내내 주 딜 창
    if (b.step < BOSS.RABBIT.COUNT && b.stTick % BOSS.RABBIT.ENTER_GAP === 1) {
      const side = (b.step % 2 === 0 ? -1 : 1) as -1 | 1;
      s.entities.push({
        kind: 'rabbit',
        x: side === -1 ? -20 : VIEW.W + 20,
        y: 200, side, hp: BOSS.RABBIT.HP,
        fireTicks: BOSS.RABBIT.FIRE_DELAY,
        leaveTicks: -1,
      });
      b.step += 1;
    }
    stepRabbits(s);
    const anyLeft = s.entities.some((e) => e.kind === 'rabbit' || (e.kind === 'shot' && e.cancellable));
    if (b.step >= BOSS.RABBIT.COUNT && !anyLeft) setSt(b, 'idle');
  } else if (pat === 'cannons') {
    b.hittable = false;
    if (b.step < BOSS.CANNON.COUNT && b.stTick % BOSS.CANNON.AIM_GAP === 1) {
      // 좌/중/우 고정 설치 [정본 재해석]: 가운데 대포만 수직탄이 직격,
      // 양옆은 착탄 스파크로 위협한다 → "대포 하나를 잡고 빠르게 없애라"가 그대로 성립.
      const cx = BOSS.CANNON.X[b.step];
      s.entities.push({ kind: 'cannon', lane: 0, x: cx, hp: BOSS.CANNON.HP, fireTicks: BOSS.CANNON.AIM_TELE });
      s.events.push({ kind: 'boltCue', lane: 0 });
      b.step += 1;
    }
    stepCannons(s, b);
    const anyLeft = s.entities.some((e) => e.kind === 'cannon' || (e.kind === 'shot' && !e.guardable));
    if (b.step >= BOSS.CANNON.COUNT && !anyLeft) setSt(b, 'stagger');
  } else {
    setSt(b, 'idle');
  }
}

function stepRabbits(s: GameState): void {
  const remove: number[] = [];
  for (let i = 0; i < s.entities.length; i++) {
    const e = s.entities[i];
    if (e.kind !== 'rabbit') continue;
    if (e.leaveTicks < 0) {
      // 진입 이동 — 쏘기 전까지만 당긴다(퇴장 중에도 당기면 바깥 걸음과 상쇄돼 그 자리에 멈춰 있다가 사라졌다, 7판 가1)
      const targetX = e.side === -1 ? 50 : VIEW.W - 50;
      e.x += (targetX - e.x) * 0.1;
      e.fireTicks -= 1;
      if (e.fireTicks <= 0) {
        // 사선 전기총 — 플레이어 현재 위치 조준 [정본]
        const px = VIEW.LANE_X[s.player.lane];
        const py = s.player.y + 24;
        const dx = px - e.x;
        const dy = py - e.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const shotV = s.stage ? STAGE.EXEC_RABBIT_SHOT_V[s.stage.diff] : BOSS.RABBIT.SHOT_V; // 본사 집행기는 스테이지 전용 탄속
        s.entities.push({
          kind: 'shot', lane: s.player.lane,
          x: e.x, y: e.y,
          vx: (dx / len) * shotV,
          vy: (dy / len) * shotV,
          guardable: true, cancellable: true,   // [정본: 공격으로 상쇄 가능]
        });
        s.events.push({ kind: 'shotFire', x: e.x, y: e.y });
        e.leaveTicks = BOSS.RABBIT.LEAVE;
      }
    } else {
      e.leaveTicks -= 1;
      // 퇴장 — 들어온 쪽으로 점점 빨리(ease-in). LEAVE틱 끝엔 그림이 화면 밖이다. 지우는 틱은 그대로(판 지문)
      e.x += e.side * BOSS.RABBIT.EXIT_A * (BOSS.RABBIT.LEAVE - e.leaveTicks) * TICK;
      if (e.leaveTicks <= 0) remove.push(i);
    }
  }
  for (let i = remove.length - 1; i >= 0; i--) s.entities.splice(remove[i], 1);
}

function stepCannons(s: GameState, b: BossState): void {
  void b;
  const remove: number[] = [];
  for (let i = 0; i < s.entities.length; i++) {
    const e = s.entities[i];
    if (e.kind !== 'cannon') continue;
    e.fireTicks -= 1;
    if (e.fireTicks === 0) {
      // 수직 전기탄 [정본: 가드 불가]
      s.entities.push({
        kind: 'shot', lane: e.lane,
        x: e.x, y: BOSS.CANNON.MUZZLE_Y,
        vx: 0, vy: -BOSS.CANNON.SHOT_V,
        guardable: false, cancellable: false,
      });
      s.events.push({ kind: 'shotFire', x: e.x, y: BOSS.CANNON.MUZZLE_Y });
    }
    if (e.fireTicks <= -30) remove.push(i); // 발사 후 잠시 뒤 퇴장
  }
  for (let i = remove.length - 1; i >= 0; i--) s.entities.splice(remove[i], 1);
}

function defeatBoss(s: GameState): void {
  const b = s.boss;
  if (!b || b.st === 'defeated') return;
  setSt(b, 'defeated');
  b.hittable = false;
  // 히트스톱 30f는 JUICE.bossDefeat이 단일 출처 — advance 말미 주입 (08-30 검증)
  addScore(s, SCORE.BOSS_BONUS);
  if (s.fullCombo) s.score = SCORE.CAP; // [정본] 2막 풀콤보 = 99,999,999 고정
  s.events.push({ kind: 'bossDefeat' });
  // 격파 연출 낙하 잔해: 타격 가능, 콤보만, 점수 없음 [정본]
  for (let i = 0; i < BOSS.DEFEAT_REMNANT; i++) {
    s.entities.push({
      kind: 'rock', lane: 0, y: VIEW.H + i * 48, vy: -40, hp: 1, remnant: true,
    });
  }
}

/** 보스·드론·대포 타격 시도. 드론/대포 격파는 본체 HP 미산입. */
export function tryHitBoss(s: GameState, lo: number, hi: number): boolean {
  const b = s.boss;
  if (!b) return false;
  const px = VIEW.LANE_X[s.player.lane];

  // 드론 (HP1, 격파 가능 [정본])
  for (let i = 0; i < s.entities.length; i++) {
    const e = s.entities[i];
    if (e.kind === 'rabbit' && Math.abs(e.x - px) < 50 && e.y >= lo && e.y <= hi) {
      s.entities.splice(i, 1);
      registerHit(s);
      s.events.push({ kind: 'bossHit', y: e.y });
      return true;
    }
    // 참격 가로 리치 = 건물 폭 절반 → 벌려 놓은 대포도 전부 벨 수 있다
    if (e.kind === 'cannon' && Math.abs(e.x - px) <= VIEW.LANE_W / 2 && BOSS.CANNON.MUZZLE_Y >= lo && BOSS.CANNON.MUZZLE_Y <= hi) {
      e.hp -= 1;
      if (e.hp <= 0) s.entities.splice(i, 1);
      registerHit(s);
      s.events.push({ kind: 'bossHit', y: BOSS.CANNON.MUZZLE_Y });
      return true;
    }
  }

  // 본체
  if (b.hittable && b.y >= lo && b.y <= hi + BOSS.HIT_REACH) {
    b.hp -= 1;
    b.dmg += 1;
    registerHit(s);
    s.events.push({ kind: 'bossHit', y: b.y - BOSS.BODY_BOTTOM, n: b.hp });
    if (b.hp <= 0 && b.st !== 'defeated') {
      defeatBoss(s);
    }
    return true;
  }
  return false;
}

/** 필살기가 보스에 닿을 때 (sim 호출) */
export function specialHitBoss(s: GameState, dmg: number = SPECIAL.MOON_DMG): void {
  const b = s.boss;
  if (!b || b.st === 'defeated') return; // 등장하는 3초에도 맞는다 — 모아 온 필살을 집행기가 보이자마자 쓰면 게이지만 사라졌다(12-27)
  b.hp = Math.max(0, b.hp - dmg); // hp는 0에서 멈춘다. dmg는 다 쌓는다(단계 판정이 읽는다)
  b.dmg += dmg;
  s.events.push({ kind: 'bossHit', y: b.y - BOSS.BODY_BOTTOM, n: b.hp });
  if (b.hp <= 0) defeatBoss(s);
}
