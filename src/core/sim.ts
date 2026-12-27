// 1틱 오케스트레이터 — 순서: 버퍼 수집 → 히트스톱 → 필살기 → 깔림 → 플레이어 →
// 스택 물리/접지 → 가드 바운스 → 공격 판정 → 모드 진행(스폰·챕터·보너스·막 전환).
// act2/보스 스테핑은 act2.ts/boss.ts (M4/M5)에서 이 파일에 연결된다.

import type { GameState, InputFrame, LossWhy } from './types';
import { holdSpawn } from './camera';
import { makePlayer, stepPlayer, collectBuffers, guardActive, guardCatches, attackActive, carryUnderStack } from './player';
import { arcadeRule, sightOver, stackPhysics, stepStack, damageStack, floorMidY } from './building';
import { tryHitStack, tryGuardBounce, destroyStack, breakCombo, cutCombo, addGauge, addScore, registerHit, wonAlready, nextCombo, dropBottom, guardStrike } from './combat';
import { spawnAct1Building, spawnButterbar, chapterOf, spawnHazard, spawnSight } from './spawner';
import { ACT1, ACT2, BONUS, DEBRIS, GUARD_GAUGE, JUICE, JUICE_SYS, PERK_RUN, PLAYER, SCORE, SIGHT, SPECIAL, STACK, STAGE, TICK, TOKOTON, TOUR, TPS, VIEW, WAZA_GAUGE, WAZA_RUN, WEAPON, WELD, WELD_DAY } from '../config';
import type { WazaRunId } from '../config';
import { stepAct2, enterAct2, tryHitAct2Targets, stepEntities, liveHazard } from './act2';
import { absorbWithHat, onBuildingDown, openVault } from './items';
import { specialHitBoss } from './boss';
import { hastyDue, stepStage, tallyGuard } from './stage';
import { guardMax, guardRegenMul, openOffer, stepOffer } from './perks';
import { stepOrder } from './orders';
import { specialHitLandmark } from './landmark';
import { holdTraining, hoverStack, stepTraining } from './training';

export function makeState(opts?: { seed?: number; mode?: GameState['mode'] }): GameState {
  return {
    tick: 0,
    rngState: opts?.seed ?? 12345,
    mode: opts?.mode ?? 'act1',
    act2Phase: null,
    chapter: 0,
    player: makePlayer(),
    stack: null,
    stackSpawnCd: 30,
    entities: [],
    debris: [],
    groundRocks: 0,
    boss: null,
    bonus: null,
    act2c: null,
    combo: 0,
    peakCombo: 0,
    score: 0,
    guardGauge: GUARD_GAUGE.MAX,
    wazaGauge: 0,
    wazaBank: 0,
    wazaFree: false,
    guardRegenCd: 0,
    lives: PLAYER.LIVES,
    hitstop: 0,
    p: 0,
    checkpoint: 0,
    fullCombo: true,
    events: [],
    over: null,
    gimmick: 'none',
    waza: 'tenchi',
    weapon: 'sword',
    drops: 0,
    hazDrops: -1,
    vaultDry: 0,
    hat: false,
    pinSaved: 0,
    pinDowns: 0,
    chainN: 0,
    hitAt: -1e9,
    counterAt: -1e9,
    lostAt: -1e9,
    tokotonCycle: 0,
    stage: null,
    lm: null,
    training: null,
    wazaRun: null,
    wazaHitTick: -1,
    perk: null,
    order: null,
    sights: null,
  };
}

export function advance(s: GameState, input: InputFrame): void {
  if (s.over) return;
  // 이벤트 「용접의 날」 — 공격 · 필살이 없다. 깔렸을 때 빠져나오는 공격만 된다
  if (s.gimmick === 'weld') input = { ...input, attack: input.attack && s.player.pose === 'pinned', attackHeld: false, special: false };
  // 현장 조건 쪽지가 떠 있으면 판이 선다 — 틱도 안 센다(시간 · 버터바 · 토코톤 셈이 그대로)
  if (s.perk?.offer) { stepOffer(s, input); return; }
  s.tick += 1;

  // 히트스톱 중에도 입력 버퍼는 수집 (연타 리듬 보존)
  collectBuffers(s.player, input);
  tallyGuard(s, input); // 버퍼와 같은 자리에서 센다 — 히트스톱 중 누른 가드도 쓰인다
  if (s.hitstop > 0) {
    s.hitstop -= 1;
    return;
  }
  // 튜토리얼 박자 — 판이 서 있다(그 키를 누르면 이 틱부터 다시 돈다 · 다른 버퍼는 비운다)
  if (holdTraining(s, input)) return;
  // 시작 장비 「필살 충전」 — 게이지가 비면(쓴 뒤 · 2막 진입 리셋 뒤) 하나 써서 다시 채운다
  if (s.wazaBank > 0 && s.wazaGauge < WAZA_GAUGE.COST) {
    s.wazaBank -= 1;
    s.wazaGauge = WAZA_GAUGE.MAX;
    s.wazaFree = true;
  }
  // 이번 틱에 발행되는 이벤트만 히트스톱 주입 대상 (advance 말미 참조)
  const evStart = s.events.length;
  // 보급 상자는 틱 시작 모드로 센다 — 마지막 건물이 챕터 경계를 넘기면 같은 틱에 모드가 바뀐다
  const countsDrops = s.mode === 'act1' || s.mode === 'tokoton';
  // 금고 층 — 틱 시작에 쥐고, 이 틱에 깨졌으면(층 HP 0 · 건물째 완파) 연다. 깨는 길이 여럿(타격 · 필살 · 전류 · 깔림 Z)이라 한 곳에서 본다
  // 딸려 온 것(층 guest)도 같은 자리에서 본다 — 건물 하나에 금고 하나 · 딸려 온 것 하나까지
  const vSt = s.stack;
  const vF = vSt?.floors.find((f) => f.vault);
  const gF = vSt?.floors.find((f) => f.guest);
  const vY = vF ? floorMidY(vSt!, vF) : 0;
  const gY = gF ? floorMidY(vSt!, gF) : 0;

  // ── 필살기 발동 (게이지 100, 깔림 중에도 가능 [정본]) ──
  // 히트스톱 중 누른 것도 여기서 한 번만 쓴다. 판정 뒤엔 늘 비워 필살 자세 중 누른 것은 쌓이지 않는다
  const wantSpecial = s.player.bufSpecial > 0;
  s.player.bufSpecial = 0;
  if (wantSpecial && s.player.pose !== 'dead' && s.player.pose !== 'special') {
    // ★11-28 사용자 「제한 다 없애」: 거부는 게이지 부족뿐이다. 대상이 없어도(공중 · 허공) 나가고,
    // 시간차 필살이 아직 안 터졌으면 그걸 지금 터뜨린 뒤 새 필살을 낸다 — 베어 둔 건물이 멈춘 채 남지 않게
    if (s.wazaGauge < WAZA_GAUGE.COST) {
      s.events.push({ kind: 'guardDenied' }); // 조용한 무반응 금지 (08-30, D-5)
    } else {
      if (s.wazaRun) flushWazaRun(s);
      triggerSpecial(s);
    }
  }

  // ── 깔림 상태 ──
  const wasAirborne = s.player.y > 0;
  if (s.player.pose === 'pinned') {
    s.player.holdTick = 0; // 깔린 동안 누른 공격(탈출 시도)이 풀린 뒤 착암기 반복으로 이어지지 않게
    stepPinned(s, input);
  } else {
    stepPlayer(s, input, TICK);
  }

  // 착지 순간의 깔림 검사. ★09-05 정정: 여기 있던 "점프 무적의 이면"은 사실이 아니다 —
  // **점프 무적 같은 건 없다**(08-30에 관통·공중무적 계약이 폐기됐다). 공중이 안전한 건
  // 무적이라서가 아니라 밑면 접촉·접지 판정이 지면에서만 성립하기 때문이다.
  // 실제 계약: 지면에 놓인(resting) 스택 위/옆에 착지하면 그때 깔린다. 단 무적(invulnTicks)
  // 중에는 이 검사를 통과한다 — 무적이 끝난 뒤 착지·재착지에서 다시 걸린다.
  if (s.player.y <= 0 && s.player.pose !== 'pinned' && s.player.pose !== 'dead'
    && s.stack?.resting && s.player.invulnTicks <= 0 && s.player.pose !== 'special'
    && s.mode !== 'bonus') {
    onPlayerCrushed(s, 'crush');
  }

  // [정본] 화산탄 더미 위 착지 = 깔림 — 공중이면 무해, 착지 순간에만.
  // ★08-30: hurtPlayer 직행(피어싱 연쇄 피격)이던 것을 깔림 상태기계로 라우팅 —
  // 탈출 3분기(하/Z/X)가 그대로 적용된다. 더미 파밍(반복 타격 점수)은 불변.
  if (wasAirborne && s.player.y <= 0 && s.groundRocks > 0
    && s.player.pose !== 'pinned' && s.player.pose !== 'dead'
    && s.player.invulnTicks <= 0 && s.player.pose !== 'special'
    && s.mode !== 'bonus') {
    onPlayerCrushed(s, 'pile');
  }

  // ── 방어 게이지 회복 (가드를 놓고 있을 때만) ──
  if (s.guardRegenCd > 0) s.guardRegenCd -= 1;
  else {
    const max = guardMax(s); // 현장 조건 「속전속결」이 낮춘다 · 「두꺼운 장갑」이 회복을 곱한다
    if (s.guardGauge < max) s.guardGauge = Math.min(max, s.guardGauge + GUARD_GAUGE.REGEN_PER_S * TICK * guardRegenMul(s));
  }

  // ── 시간차 필살 (연참 · 검풍 · 터짐) ──
  if (s.wazaRun) stepWazaRun(s);

  // ── 스택 물리 + 접지 ── 시간차 필살이 벤 건물은 터질 때까지 멈춘다(물리 · 가드 바운스 없음)
  const stack = s.stack;
  const chilled = (stack?.chill ?? 0) > 0; // 고드름 대검이 튕긴 건물 — 녹을 때까지 떨어지지 않고 가드에 안 튕긴다(벨 수는 있다)
  if (chilled) stack!.chill! -= 1;
  const frozen = stack !== null && (chilled || isFrozen(s, stack));
  let prevStackY = 0;
  if (stack && !frozen) {
    prevStackY = stack.y;
    const { g, vterm } = stackPhysics(s);
    const grounded = stepStack(stack, g, vterm, TICK);
    if (s.training) hoverStack(s, stack); // 교육판 멈춤 높이 — 밑면 붙어 내려가기 앞
    // 접지 전에 가드 스윕 판정 기회를 준다 (공중가드가 접지 직전 프레임을 잡도록)
    if (grounded && !tryGuardBounce(s, guardCatches(s), s.player.y, prevStackY)) {
      onStackGrounded(s);
    }
  }
  // 밑면에 붙어 같이 내려가기 — 건물이 움직인 뒤라야 머리가 밑면에 딱 붙어 그려진다(player.ts).
  // 가드 바운스·타격 판정보다 앞이라 둘 다 붙은 자리를 본다.
  carryUnderStack(s, TICK);

  // ── 가드 바운스 (비접지 프레임) ──
  if (s.stack && !s.stack.resting && !frozen) {
    tryGuardBounce(s, guardActive(s.player), s.player.y, prevStackY);
  }

  // ── 공격 판정 (활성 프레임 묶음당 1히트) ──
  // 우선순위: 투사체(자기 레인) → 보스/드론/대포 → 바닥 더미 → 스택 최하층
  if (attackActive(s.player) && !s.player.attackHit) {
    if (tryHitAct2Targets(s)) s.player.attackHit = true;
    else if (tryHitStack(s, s.player.lane, s.player.y)) s.player.attackHit = true;
  }
  if (s.player.pose === 'attack' && s.player.poseTick === PLAYER.ATTACK_PRE && !s.player.attackHit) {
    s.events.push({ kind: 'slash' });
  }

  stepDebris(s);

  // ── 모드 진행 ──
  if (s.mode === 'act1') stepAct1(s);
  else if (s.mode === 'tokoton') stepTokoton(s);
  else if (s.mode === 'bonus') stepBonus(s);
  else if (s.mode === 'act2') stepAct2(s);
  else if (s.mode === 'stage') stepStage(s, evStart);
  else if (s.mode === 'training') stepTraining(s, evStart);

  const razed = (vF || gF) && s.stack !== vSt && s.events.slice(evStart).some((e) => e.kind === 'stackDestroy');
  if (vF && (vF.segs[0].hp <= 0 || razed)) openVault(s, vY, vSt!.theme);
  if (gF && (gF.segs[0].hp <= 0 || razed)) s.events.push({ kind: 'guest', guest: gF.guest, y: gY });
  const low = s.stack?.floors[0];
  if (low?.weld === 1) { // 용접한 층이 맨 아래로 드러났다 — 화면이 「가드로 받기」를 띄울 자리
    low.weld = 2;
    s.events.push({ kind: 'weld', n: 0, y: s.stack!.y });
  }
  stepOrder(s, evStart, vSt);

  // ── 보급 상자 (완파 수) ── 완파 경로가 여럿(타격·필살·깔림 Z)이라 이벤트로 모아 센다
  if (countsDrops) {
    for (let i = evStart; i < s.events.length; i++) {
      if (s.events[i].kind === 'stackDestroy') onBuildingDown(s);
    }
    // early first offer: arcade only (s.perk), once per run (seen empty), deferred past a running waza like the zone offer.
    // 완파를 볼 틈(LEAD)이 지난 빈 하늘에서만 — 위험물이 떠 있으면 그 다음 틈으로 미룬다
    if (s.perk && s.perk.seen.length === 0 && s.mode === 'act1' && s.gimmick === 'none'
      && s.drops >= PERK_RUN.FIRST && !s.wazaRun && !s.over
      && !s.stack && s.stackSpawnCd <= PERK_RUN.LEAD && !liveHazard(s)) openOffer(s);
  }
  // ── 굴착 드릴 다시 채우기 (완파 수) ── 상자 셈과 따로 · 모든 모드 · 버터바는 건물이 아니다(완파 점수 pts가 없다)
  const every = WEAPON[s.weapon].pinSaveEvery;
  if (every && s.pinSaved > 0) {
    for (let i = evStart; i < s.events.length && s.pinSaved > 0; i++) {
      if (s.events[i].kind !== 'stackDestroy' || s.events[i].pts === undefined) continue;
      s.pinDowns += 1;
      if (s.pinDowns < every) continue;
      s.pinDowns = 0;
      s.pinSaved -= 1;
      s.events.push({ kind: 'pinReady', y: s.player.y + PLAYER.H });
    }
  }

  // ── 히트스톱 주입 (JUICE 테이블) ──
  // ★08-30: 렌더러가 s.hitstop을 쓰던 역방향 오염(P0-5)을 제거하고 core가 직접 주입한다.
  // 헤드리스 테스트와 브라우저가 같은 시뮬을 돌게 하는 조건 — 렌더는 읽기 전용.
  for (let i = evStart; i < s.events.length; i++) {
    const e = s.events[i];
    const spec = JUICE[e.kind];
    const stop = spec ? spec.hitstop + (e.cut2 ? JUICE_SYS.CUT2_HITSTOP : 0) + (e.great ? JUICE_SYS.GREAT_HITSTOP : 0) : 0;
    if (stop > s.hitstop) s.hitstop = stop;
  }

  // 최고 콤보 갱신. breakCombo 쪽에도 같은 캡처가 있다 — 한 틱 안에서 올랐다가 끊기는
  // 경우(타격 직후 피격)는 여기까지 못 오기 때문이다. 두 지점이 함께 있어야 빠짐이 없다.
  if (s.combo > s.peakCombo) s.peakCombo = s.combo;
}

function stepDebris(s: GameState): void {
  if (s.debris.length === 0) return;
  const g = DEBRIS.GRAVITY;
  const dt = TICK;
  for (let i = s.debris.length - 1; i >= 0; i--) {
    const d = s.debris[i];
    d.vy -= g * dt;
    d.y += d.vy * dt;
    d.x += d.vx * dt;
    d.life -= 1;
    if (d.y <= 0) { d.y = 0; d.vy *= DEBRIS.BOUNCE_VY; d.vx *= DEBRIS.BOUNCE_VX; }
    if (d.life <= 0) s.debris.splice(i, 1);
  }
}
// ── 필살기 ──────────────────────────────────────────────────────
function triggerSpecial(s: GameState): void {
  const p = s.player;
  const wasPinned = p.pose === 'pinned';
  p.pinGrace = 0; // 깔림 유예 중 필살로 나갔다 — 게이지를 통째로 치렀으니 목숨은 그대로
  s.wazaGauge -= WAZA_GAUGE.COST;
  s.wazaGauge += WEAPON[s.weapon].gaugeKeep ?? 0; // 번개 대검: 필살 뒤 이 값에서 다시 찬다(필살 종류 무관 · 여기 한 곳)
  // 먹 대검: 스스로 채운 게이지로 쓴 필살이면 바로 한 번 더 찬다. 그 덤 · 시작 장비 · 충전으로 받은 게이지는 다시 안 채운다
  const gift = s.wazaFree;
  s.wazaFree = false;
  if (WEAPON[s.weapon].wazaEcho && !gift && !s.training) {
    s.wazaGauge = WAZA_GAUGE.MAX;
    s.wazaFree = true;
  }
  p.pose = 'special';
  p.poseTick = 0;
  p.invulnTicks = SPECIAL.IFRAMES;
  p.pinTick = 0;
  // 히트스톱은 'special' 이벤트를 advance 말미 JUICE 주입이 처리 — 이중 출처 금지 (08-30 검증)
  s.events.push({ kind: 'special', lane: p.lane });
  if (wasPinned) s.events.push({ kind: 'pinEscape' }); // 필살은 깔림에서도 나간다 [정본]

  const run = runOf(s.waza);
  if (run) {
    // 시간차 필살 — 지금은 베어 두기만 한다. 깔려 있었으면 건물을 머리 위로 밀어 두고 멈춘다
    if (wasPinned && s.stack) { s.stack.y = Math.max(s.stack.y, PLAYER.H + 4); s.stack.resting = false; }
    s.wazaRun = { id: s.waza, t: 0, stack: s.stack };
  } else if (s.waza === 'ageba') {
    applyAgeba(s);
  } else {
    applyTenchi(s);
  }

  // 화산탄은 어느 필살이든 지운다. 용오름(baram)은 하늘의 번개 · 포탄까지 쓸어 낸다.
  let cleared = 0;
  const sweep = s.waza === 'baram';
  s.entities = s.entities.filter((e) => {
    if (e.kind === 'rock') { cleared += 1; return false; }
    if (sweep && (e.kind === 'bolt' || e.kind === 'shot')) return false;
    return true;
  });
  cleared += s.groundRocks;
  s.groundRocks = 0;
  if (cleared > 0) addScore(s, cleared * SCORE.FLOOR_BONUS);
  if (run) return; // 보스 · 명물 대미지는 터질 때(검풍은 한 번마다)
  s.wazaHitTick = s.tick;
  if (s.boss) specialHitBoss(s);
  if (s.lm) specialHitLandmark(s);
}

const runOf = (w: GameState['waza']) => (w in WAZA_RUN ? WAZA_RUN[w as WazaRunId] : null);

function isFrozen(s: GameState, stack: NonNullable<GameState['stack']>): boolean {
  const r = s.wazaRun;
  return r !== null && r.stack === stack && runOf(r.id)!.freeze;
}

/** 도는 시간차 필살을 지금 끝낸다 — 아직 안 터졌으면 바로 터뜨리고, 남은 타는 버린다 */
function flushWazaRun(s: GameState): void {
  const r = s.wazaRun!;
  const cfg = runOf(r.id)!;
  if (r.t < cfg.burst) wazaBurst(s, r, cfg.floorMul, cfg.bossDmg);
  s.wazaRun = null;
}

/** 시간차 필살 한 틱 — 연참 · 검풍 한 타, 터짐, 끝. 히트스톱 동안은 advance가 먼저 돌아가서 안 센다 */
function stepWazaRun(s: GameState): void {
  const r = s.wazaRun!;
  const cfg = runOf(r.id)!;
  r.t += 1;
  if (cfg.hits.includes(r.t)) {
    s.events.push({ kind: 'wazaSwing', lane: s.player.lane }); // 맞든 안 맞든 휘두른 박자 — 획 · 휘두름 소리가 탄다
    wazaHit(s, r, cfg.lift, cfg.bossDmg);
  }
  if (r.t === cfg.burst) wazaBurst(s, r, cfg.floorMul, cfg.bossDmg);
  const end = Math.max(cfg.burst, cfg.hits[cfg.hits.length - 1] ?? 0);
  if (r.t >= end) s.wazaRun = null;
}

/** 연참 · 검풍 한 타 — 벤 건물의 맨 아래층에 1대미지(높이와 상관없이), 콤보 +1, 게이지는 안 찬다 */
function wazaHit(s: GameState, r: NonNullable<GameState['wazaRun']>, lift: boolean, bossDmg: number): void {
  if (lift) {
    // 검풍은 보스 · 명물도 친다
    if (s.boss || s.lm) s.wazaHitTick = s.tick;
    if (s.boss) specialHitBoss(s, bossDmg);
    if (s.lm) specialHitLandmark(s, bossDmg);
  }
  const st = s.stack;
  // 멈춘 필살(낙관)은 벤 그 건물만, 검풍은 지금 떨어지는 건물을 친다
  if (!st || st.floors.length === 0 || (!lift && st !== r.stack)) return;
  const mat = st.floors[0].mat;
  const yHit = st.y;
  const res = damageStack(st, s.player.lane, st.y - 1, st.y + 1, 1);
  if (res === 'miss') return;
  if (lift && !st.specialImmune) { // 면역 건물(명물 · 2막)은 안 띄운다 — 구층탑이 화면 위로 떠 1분 넘게 손이 안 닿았다
    // 1막은 다 오른 밑면이 화면 안에 남을 만큼만 — 세 타를 가드 반동 그대로 이으면 건물이 화면 위로 사라져 빈 하늘을 2~3초 봤다
    const fit = Math.sqrt(2 * stackPhysics(s).g * Math.max(0, STACK.WAZA_LIFT_TOP - st.y));
    st.vy = Math.max(st.vy, s.mode === 'act1' ? Math.max(STACK.HIT_LIFT_V, Math.min(STACK.GUARD_GROUND_V, fit)) : STACK.GUARD_GROUND_V);
    st.resting = false;
  }
  if (res === 'collapse') {
    s.events.push({ kind: 'floorCollapse', lane: s.player.lane, y: yHit, mat, combo: nextCombo(s), ...(st.floors.length === 0 ? { last: true } : {}) });
    registerHit(s, { scoreBonus: SCORE.FLOOR_BONUS, noGauge: true });
    if (st.floors.length === 0) destroyStack(s);
  } else {
    s.events.push({ kind: 'wazaHit', lane: s.player.lane, y: yHit, mat, combo: nextCombo(s) });
    registerHit(s, { noGauge: true });
  }
}

/** 터짐 — 벤 건물이 아직 있으면 통째로(면역 건물은 맨 아래층만) + 보스 · 명물 대미지 */
function wazaBurst(s: GameState, r: NonNullable<GameState['wazaRun']>, floorMul: number, bossDmg: number): void {
  const st = s.stack;
  let n = 0;
  if (st && st === r.stack) {
    if (st.specialImmune) applyImmuneChip(s);
    else {
      n = st.totalFloors;
      addScore(s, st.floors.length * SCORE.FLOOR_BONUS * floorMul);
      destroyStack(s);
    }
  }
  s.events.push({ kind: 'wazaBurst', lane: s.player.lane, n });
  s.wazaHitTick = s.tick;
  if (s.boss) specialHitBoss(s, bossDmg);
  if (s.lm) specialHitLandmark(s, bossDmg);
}

function applyAgeba(s: GameState): void {
  const stack = s.stack;
  const p = s.player;
  if (!stack) return;
  if (stack.specialImmune) {
    applyImmuneChip(s);
    return;
  }
  const lo = p.y - 8;
  const hi = p.y + VIEW.FLOOR_H * SPECIAL.AGEBA_FLOORS;
  // ★08-30(P1-4): 기존 `if (res==='hit') break`는 HP2/3 층을 만나면 1대미지로 종료 —
  // AGEBA_FLOORS(6)가 도달 불가라 80궤도 해금이 기본기(천지)보다 약했다.
  // 올려베기 = 밴드 안 층을 최대 6층 붕괴할 때까지 연속 타격 + 강한 띄움(파밍 유지가 니치).
  let destroyed = 0;
  let iter = SPECIAL.AGEBA_ITER_MAX;
  while (iter-- > 0 && destroyed < SPECIAL.AGEBA_FLOORS && s.stack && s.stack.floors.length > 0) {
    const st = s.stack;
    const yHit = st.y;
    const mat = st.floors[0]?.mat;
    const res = damageStack(st, p.lane, lo, hi, 1);
    if (res === 'miss') break;
    if (res === 'collapse') {
      destroyed += 1;
      s.events.push({ kind: 'floorCollapse', mat, y: yHit, waza: true, ...(st.floors.length === 0 ? { last: true } : {}) });
      addScore(s, SCORE.FLOOR_BONUS);
      if (st.floors.length === 0) {
        destroyStack(s);
        break;
      }
    }
    st.vy = Math.max(st.vy, STACK.GUARD_GROUND_V);
    st.resting = false;
  }
}

function applyTenchi(s: GameState): void {
  const stack = s.stack;
  if (!stack) return;
  if (stack.specialImmune) {
    applyImmuneChip(s);
    return;
  }
  addScore(s, stack.floors.length * SCORE.FLOOR_BONUS);
  destroyStack(s);
}

function applyImmuneChip(s: GameState): void {
  const stack = s.stack;
  const p = s.player;
  if (!stack) return;
  const up = s.mode === 'act2' && s.act2Phase === 'tower' ? STACK.TOWER_SPECIAL_V : STACK.PIN_ESCAPE_V;
  const res = damageStack(stack, p.lane, stack.y - 1, stack.y + 1, SPECIAL.IMMUNE_DMG);
  if (res === 'collapse') {
    s.events.push({ kind: 'floorCollapse', mat: 'cathedral', y: stack.y, ...(stack.floors.length === 0 ? { last: true } : {}) });
    addScore(s, SCORE.FLOOR_BONUS);
    if (stack.floors.length === 0) destroyStack(s);
    else stack.vy = Math.max(stack.vy, up);
  } else {
    stack.vy = Math.max(stack.vy, up);
  }
  stack.resting = false;
}

// ── 깔림 ────────────────────────────────────────────────────────
function stepPinned(s: GameState, input: InputFrame): void {
  const p = s.player;
  const stack = s.stack;
  const byStack = !!(stack && stack.resting);
  // ★08-30: 화산탄 더미 깔림도 같은 상태기계를 탄다 (sim 착지 검사에서 진입)
  const byRocks = !byStack && s.groundRocks > 0;
  if ((!byStack && !byRocks) || wonAlready(s)) {
    // 깔림 원인이 사라졌거나 판을 깼으면 자동 해방(유예 중이었으면 목숨도 그대로)
    p.pinGrace = 0;
    p.pose = 'idle';
    p.poseTick = 0;
    return;
  }

  // 방치 페널티: 120f마다 라이프 반복 손실 + **자비 바운스**
  //
  // ★08-30 4차 [사용자 증언] — 원작은 깔린 채로 정지해 있지 않다:
  //   "라이프 깎이면서 바닥에 퉁 하고 살짝 떴다가, 못 막거나 못 부수면 다시 쿵 하고 또 깔리면서
  //    라이프 깎이는데 여기선 없네."
  // 실측(사용자 영상 10fps 계측): 2차 깔림 구간 2.0초 동안 건물 상단 y가 337에 고정 — 1px도 안
  // 움직이고 그대로 사망했다. 그 2.0초 = PIN_REPEAT_TICKS 120f. **손실은 돌고 있는데 화면에
  // 아무 일도 안 일어났다.** 빠진 건 라이프 로직이 아니라 그 손실이 만들어야 할 물리·연출이다.
  //
  // 계획 정본 §깔림도 "이후 120f 경과마다 lives−1 반복"을 규정하고, 로드맵의
  // "방치 사망 템포 재검(PIN_REPEAT 120f)"이 미완으로 남아 있었다 — 새 설계가 아니라 그 이행이다.
  // ⚠ 단 ORIGINAL_BENCHMARK에는 깔림 라이프·튕김의 원작 실측이 **없다**. 근거는 사용자 증언과
  // 계획서(나무위키 유래)뿐이라 [정본] 딱지를 붙이지 않는다.
  //
  // 값은 Z 실패 분기와 같은 PIN_MERCY_V를 쓴다 — 결과가 같으면("라이프 깎고 튕김") 값도 같아야 한다.
  // "쿵"(재깔림)은 새 코드가 없다: 튕긴 스택이 다시 내려앉으면 sim 루프의 매 틱 착지 검사가
  // onPlayerCrushed로 받는다. 사이클이 기존 물리에서 저절로 닫힌다.
  p.pinTick += 1;
  if (p.pinTick >= PLAYER.PIN_REPEAT_TICKS) {
    p.pinTick = 0;
    loseLife(s, 'pinTime');
    if (s.over) return;
    s.events.push({ kind: 'hurt', y: 0 }); // 화면·진동·둔탁음 — lifeLost 단독은 JUICE 항목이 없다
    if (byStack && stack) {
      // 돌더미 깔림(byRocks)은 튕길 대상이 없다 — 이벤트만 내고 깔린 채로 둔다.
      stack.vy = STACK.PIN_MERCY_V;
      stack.resting = false;
      stack.y = Math.max(stack.y, 0.001);
      p.pose = 'idle';
      p.poseTick = 0;
      // ★탈출 무적(60/90f)을 쓰면 안 된다 — 스택 왕복(≈47f)보다 길어서 "쿵"이 영영 안 온다.
      p.invulnTicks = PLAYER.PIN_TIMEOUT_IFRAMES;
      clearBuffers(p);
      return; // 방금 풀려났다 — 이번 틱은 탈출 입력을 먹지 않는다
    }
  }

  if (byRocks) {
    stepPinnedByRocks(s, input);
    return;
  }
  if (!stack) return; // byStack 보장 — 타입 내로잉용

  // 깔림 유예: Z가 아닌 길(가드 · 시간 끝)로 나가면 늦춘 목숨을 그때 뺀다
  if (p.pinGrace > 0 && p.bufAttack <= 0) {
    p.pinGrace -= 1;
    if (p.pinGrace === 0) {
      settleCrush(s, 'crush');
      if (s.over) return;
    }
  }

  if (input.guard || p.bufGuard > 0) {
    if (p.pinGrace > 0) {
      // 가드로 나간다 — Z를 같이 눌렀어도 가드가 이기니 늦춘 목숨을 뺀다(코드 검토 12-18)
      settleCrush(s, 'crush');
      if (s.over) return;
    }
    // 하: 지면 가드로 띄우기 [정본] — 게이지 무관, 소모 없음
    clearBuffers(p); // 탈출 분기는 셋 다 비운다(onPlayerCrushed와 같은 꼴) — 깔린 동안 누른 다른 키가 풀린 뒤 저절로 나가지 않게
    stack.vy = STACK.PIN_ESCAPE_V;
    stack.resting = false;
    stack.y = Math.max(stack.y, 0.001);
    p.pose = 'idle';
    p.poseTick = 0;
    p.invulnTicks = PLAYER.PIN_ESCAPE_IFRAMES_LIFT;
    s.events.push({ kind: 'guardBounce', y: 0 }, { kind: 'pinEscape' });
    if (WEAPON[s.weapon].pry && arcadeRule(s) && !stack.floors[0]?.weld) dropBottom(s, stack);
    else guardStrike(s, stack, WELD.GUARD);
    return;
  }

  if (p.bufAttack > 0) {
    // Z: 최하층에 5대미지 [정본]. 용접한 층은 한 번에 — 처음 보는 층 때문에 목숨을 더 잃지 않게(12판). 실패(고HP층) 시 라이프 추가 손실 [정본]
    clearBuffers(p);
    const mat = stack.floors[0]?.mat; // 깨지면 floors[0]은 다음 층이다
    const res = damageStack(stack, p.lane, stack.y - 1, stack.y + 1, stack.floors[0]?.weld ? WELD.HP : PLAYER.PIN_Z_DMG);
    if (p.pinGrace > 0 && !(res === 'collapse' && stack.floors.length === 0)) {
      settleCrush(s, 'crush'); // 유예 중 Z가 마지막 층을 못 깼다 — 늦춘 목숨부터
      if (s.over) return;
    }
    p.pinGrace = 0; // 깼으면 목숨 · 콤보 그대로(깔림 유예)
    if (res === 'collapse') {
      s.events.push({ kind: 'floorCollapse', mat, y: 0, ...(stack.floors.length === 0 ? { last: true } : {}) });
      addScore(s, SCORE.FLOOR_BONUS); // 층붕괴 점수만, 타격점수/콤보 없음 [설계]
      if (stack.floors.length === 0) destroyStack(s);
      else { stack.vy = STACK.PIN_ESCAPE_V; stack.resting = false; }
      p.pose = 'idle';
      p.invulnTicks = PLAYER.PIN_ESCAPE_IFRAMES_ATK;
      s.events.push({ kind: 'pinEscape' });
    } else {
      loseLife(s, 'pinZ');
      if (s.over) return;
      s.events.push({ kind: 'hurt', y: 0 }); // 시간초과 분기와 같이 — lifeLost 단독은 JUICE 항목이 없다
      stack.vy = STACK.PIN_MERCY_V; // 자비 바운스
      stack.resting = false;
      p.pose = 'idle';
      p.invulnTicks = PLAYER.PIN_ESCAPE_IFRAMES_ATK;
    }
    p.poseTick = 0;
  }
}

/** 화산탄 더미 깔림 — 하: 몸만 빼냄(무상) / Z: 최상단 돌 파괴 후 탈출 / X: 필살(전역 처리) */
function stepPinnedByRocks(s: GameState, input: InputFrame): void {
  const p = s.player;
  if (input.guard || p.bufGuard > 0) {
    clearBuffers(p);
    p.pose = 'idle';
    p.poseTick = 0;
    p.invulnTicks = PLAYER.PIN_ESCAPE_IFRAMES_LIFT;
    s.events.push({ kind: 'guardBounce', y: 0 }, { kind: 'pinEscape' });
    return;
  }
  if (p.bufAttack > 0) {
    clearBuffers(p);
    s.groundRocks = Math.max(0, s.groundRocks - 1);
    s.events.push({ kind: 'floorCollapse', y: 0 }, { kind: 'pinEscape' });
    addScore(s, SCORE.FLOOR_BONUS);
    p.pose = 'idle';
    p.poseTick = 0;
    p.invulnTicks = PLAYER.PIN_ESCAPE_IFRAMES_ATK;
  }
}

function clearBuffers(p: GameState['player']): void {
  p.bufAttack = 0;
  p.bufJump = 0;
  p.bufGuard = 0;
}

function loseLife(s: GameState, why: LossWhy): void {
  if (s.over) return; // 같은 틱에 먼저 끝났다(combat.ts hurtPlayer와 같은 꼴)
  if (s.mode === 'training') return; // 수습 교육판은 목숨이 안 준다 — 깔림 · 피격 연출(hurt)은 호출부가 그대로 낸다
  s.lives -= 1;
  s.lostAt = s.tick;
  s.events.push({ kind: 'lifeLost', n: s.lives, why });
  if (s.lives <= 0) {
    s.player.pose = 'dead';
    s.over = 'gameover';
    // 호출부는 사망이면 곧장 return 해서 자기 hurt를 못 낸다 — 방치·깔림 시간초과 사망에도 피격 연출
    // (흔들림·적색·진동·피격음)이 따라가도록 여기서 한 번 낸다. 생존 경로의 hurt는 각 호출부가 그대로 낸다.
    s.events.push({ kind: 'hurt', y: 0 });
  }
}

// ── 접지 처리 ───────────────────────────────────────────────────
function onStackGrounded(s: GameState): void {
  const stack = s.stack;
  if (!stack) return;
  stack.vy = 0;
  stack.resting = true;

  // 작업 지시서 종탑: 종은 땅에 닿으면 깨진다(빗나감) — 깔지 않는다. 빗나간 수는 landmark.ts가 파 끝에 센다
  if (stack.floors[0]?.mat === 'bell') {
    s.events.push({ kind: 'floorCollapse', y: 0, mat: 'bell' });
    s.stack = null;
    // 외주: 깨진 종은 더미로 남는다(안전모가 없어서 그 위 착지 = 깔림)
    if (s.stage?.diff === 2 && s.lm && s.lm.st !== 'down' && s.groundRocks < ACT2.ROCK_STACK_MAX) s.groundRocks += 1;
    return;
  }

  if (s.player.invulnTicks > 0 || s.player.pose === 'special') return; // 무적 중 접지 무시

  // ★09-05 정정: 여기 붙어 있던 정본 딱지("점프 중에는 짓눌리지 않음")를 뗀다 —
  // 08-30에 **밑면이 덮으면 같이 눌린다**로 뒤집힌 계약이다(
  // player.ts contactWithStack ②분기). 접지 틱에 공중이면 이 경로가 안 받을 뿐, 그 전에
  // 밑면에 눌려 지면까지 내려와 있으면 여기서 깔린다.
  if (s.player.y > 0) return;

  if (s.mode === 'bonus') {
    // 버터바는 뭉개질 뿐 — 라이프 무손실, 콤보만 단절 [설계]
    breakCombo(s);
    s.events.push({ kind: 'butterCollapse', y: 0 });
    s.stack = null;
    s.stackSpawnCd = 20;
    return;
  }

  onPlayerCrushed(s, 'crush');
}

/** 깔림 진입 [정본: 접지 = 라이프 1 손실]. 안전모를 쓰고 있으면 모자가 대신 받는다 */
function onPlayerCrushed(s: GameState, why: 'crush' | 'pile'): void {
  if (wonAlready(s)) return; // 안전모도 안 깨진다 — 깬 뒤 모자가 깨지면 「이상 없음」 도장을 잃는다
  if (s.hat) {
    absorbWithHat(s);
    return;
  }
  // 굴착 드릴(pinSave): 안전모가 없으면 남은 수만큼 안전모처럼 받는다(목숨 · 콤보 유지). 다시 차는 셈은 advance 완파 셈. 튜토리얼 「깔렸을 때」 걸음은 깔려야 배운다
  if (!s.training && s.pinSaved < (WEAPON[s.weapon].pinSave ?? 0)) {
    s.pinSaved += 1;
    absorbWithHat(s, 'pinSave');
    return;
  }
  // 깔림 유예(9판): 마지막 한 층이 Z 한 번에 깨질 만하면 목숨은 PIN_GRACE_TICKS 뒤에 뺀다(stepPinned)
  const last = why === 'crush' && s.stack?.floors.length === 1 ? s.stack.floors[0] : null;
  const grace = !!last && last.mat !== 'bell' && last.segs[0].hp <= PLAYER.PIN_Z_DMG;
  if (grace) s.player.pinGrace = PLAYER.PIN_GRACE_TICKS;
  else {
    settleCrush(s, why);
    if (s.over) return;
  }
  s.player.pose = 'pinned';
  s.player.poseTick = 0;
  s.player.pinTick = 0;
  // ★09-05: 진입 시 입력 버퍼를 비운다 — **깔림은 새 입력으로만 탈출한다.**
  // 깔리기 직전에 눌렀다 뗀 Z가 첫 pinned 틱에 탈출 시도로 소비되고, 고HP층이면 라이프를
  // 한 장 더 먹었다(stepPinned의 Z 실패 분기). 버퍼는 pinned/히트스톱 동안 감쇠하지 않아
  // (stepPlayer가 안 돌므로) 한 번 남으면 그대로 살아 있다.
  // ⚠ "버퍼 감쇠"로는 못 고친다 — advance 초입 collectBuffers가 pinned 분기보다 앞이라
  // 홀드·연타 중이면 매 틱 재장전된다. 진입 시 1회 클리어가 유일하게 유효한 지점이다.
  clearBuffers(s.player);
  s.events.push({ kind: 'hurt' }); // 깔린 쿵은 바로(유예여도) — 늦추는 건 목숨 칸 · 콤보뿐
}

/** 깔림 값 — 목숨 · 대검 게이지 · 콤보. 유예가 끝나면 stepPinned도 부른다 */
function settleCrush(s: GameState, why: LossWhy): void {
  s.player.pinGrace = 0;
  loseLife(s, why);
  if (s.over) return;
  // 공사중 대검: 목숨을 실제로 잃고 판이 이어질 때만 필살 게이지(gaugeFull이 버튼을 켠다). 튜토리얼은 목숨이 안 준다
  if (s.mode !== 'training') addGauge(s, WEAPON[s.weapon].pinGauge ?? 0);
  cutCombo(s, WEAPON[s.weapon].pinCombo); // 흑철 pinCombo는 몫만큼 남는다
}

/** 시작 장비 — 목숨 +lives, 필살 wazas번 분(첫 번은 게이지, 나머지는 wazaBank). makeState 뒤 무기를 정한 다음에 건다 */
export function applyStartKit(s: GameState, lives: number, wazas: number): void {
  s.lives += lives;
  if (wazas <= 0) return;
  s.wazaGauge = WAZA_GAUGE.MAX;
  s.wazaFree = true; // 받은 게이지 — 먹 대검 덤이 붙지 않는다
  s.wazaBank = wazas - 1;
}

/** 광고 부활 등 — 콤보·점수 유지, 라이프 1, 짧은 무적. 씬이 over===gameover 일 때 호출. */
export function grantMercyLife(s: GameState): void {
  s.over = null;
  s.lives = 1;
  const p = s.player;
  p.pose = p.y > 0 ? 'jump' : 'idle'; // 공중에서 죽었으면 공중 자세로 — idle이면 가드가 허공에서 지면 가드로 선다
  p.poseTick = 0;
  p.y = Math.max(p.y, 0.001);
  p.vy = 0;
  p.invulnTicks = PLAYER.HIT_IFRAMES;
  p.pinTick = 0;
  clearBuffers(p); p.holdTick = 0; // 일어나기도 전이다 — 죽기 전에 누른 키 · 쥔 공격이 새 누름 없이 나가지 않게(onPlayerCrushed와 같은 꼴)
  const stack = s.stack;
  if (stack?.resting) {
    stack.resting = false;
    stack.vy = Math.max(stack.vy, STACK.PIN_ESCAPE_V);
    stack.y = Math.max(stack.y, 0.001);
  }
}

// ── 1막 ─────────────────────────────────────────────────────────
/** 구역 경계를 넘었는데 그 구역 명물이 아직 안 나왔다 */
const sightDue = (s: GameState): boolean => s.mode === 'act1' && s.sights !== null && s.sights <= s.chapter
  && (s.gimmick === 'tour' || chapterOf(s.p) > s.chapter || s.score >= ACT1.UNLOCK_SCORE);
/** 다음 구역으로 가도 되나 — 명물을 깨고(또는 깔려 사라지고) 완파를 볼 틈이 지났다. 명물 없는 판은 늘 된다 */
const sightDone = (s: GameState): boolean => s.sights === null || (sightOver(s) && s.stackSpawnCd <= 0);

// 모드 전환(구역 · 2막 · 버터바 들고 남)은 시간차 필살(s.wazaRun)이 터진 뒤로 미룬다 — 전환이 s.stack을 비워
// 베어 둔 건물 · 쓴 게이지가 사라졌다. 넷 다 조건에 !s.wazaRun을 둔다(stepAct1 둘 · stepTokoton · stepBonus)
function stepAct1(s: GameState): void {
  if (s.gimmick === 'tour') { stepTour(s); return; }
  if (s.gimmick === 'weld') { stepWeldDay(s); return; }
  s.p = Math.min(1, s.score / (s.gimmick === 'none' ? ACT1.UNLOCK_SCORE : ACT1.OPS_P_SCORE));

  // 챕터 전환 → 해금 이벤트 + 구역 사이 현장 조건 쪽지. 버터바는 판에 끼지 않는다 — 홈 「이벤트 스테이지」에서만 고른다
  // 특별작전(기믹 판)은 시간제라 경계를 넘어도 그 구역에 머문다 — 난이도만 p를 따라 오른다
  const ch = chapterOf(s.p);
  // 금고 낀 건물은 마저 깨게 둔다 — 전환이 건물을 비우면 금고가 열리지도 않고 사라졌다(9판 검토 · 금고 건물의 3.7%)
  const vaultUp = s.stack?.floors.some((f) => f.vault) === true;
  // 위험물(번개 · 기와)이 판에 있으면 그것부터 — 전환이 건물만 비워 기와가 홀로 남았다(7판 나1)
  if (ch > s.chapter && s.gimmick === 'none' && !s.wazaRun && !liveHazard(s) && !vaultUp && sightDone(s)) {
    s.chapter = ch;
    s.events.push({ kind: 'chapterUnlock', n: ch });
    // 새 구역은 새 건물부터(옛 버터바 복귀와 같은 정리). 쪽지는 perk가 있는 판만 · 다음 틱부터 판이 선다
    s.stack = null;
    s.stackSpawnCd = STACK.RESPAWN_TICKS;
    openOffer(s);
    return;
  }

  // 2막 전환 [정본: 게이지 리셋, 콤보 유지]
  if (s.score >= ACT1.UNLOCK_SCORE && s.gimmick === 'none' && !s.wazaRun && !vaultUp && sightDone(s)) {
    enterAct2(s);
    return;
  }

  stepEntities(s); // 구역 위험물(7판 나1) — 2막 · 지시서와 같은 엔티티
  stepVary(s);
  trySpawn(s);
}

/** 이벤트 「명물 네 채」 — 명물을 깨면 이야기 화면 없이 바로 다음 구역. 넷째를 깨면 빈 하늘로 끝을 기다린다 */
function stepTour(s: GameState): void {
  if (s.chapter < SIGHT.BY_ZONE.length - 1 && !s.wazaRun && sightDone(s)) s.chapter += 1;
  s.p = Math.min(TOUR.P[s.chapter], s.p + TOUR.P_STEP);
  trySpawn(s);
}

/** 이벤트 「용접의 날」 — 낙하와 구역(그림 · 곡)이 시간을 따라가고 필살 게이지는 안 찬다 */
function stepWeldDay(s: GameState): void {
  const [from, to] = WELD_DAY.P;
  const zones = ACT1.CHAPTER_THEMES.length;
  const k = Math.min(1, s.tick / (WELD_DAY.SEC * TPS));
  s.p = from + (to - from) * k;
  s.chapter = Math.min(zones - 1, Math.floor(k * zones));
  s.wazaGauge = 0;
  trySpawn(s);
}

/** 아케이드 변종 「성급한 건물」 — 지시서와 같은 셈(stage.ts hastyDue) · 같은 급락 예고음 */
function stepVary(s: GameState): void {
  const v = s.stack?.vary;
  if (!v || !hastyDue(v, s.stack!.floors[0])) return;
  v.fall *= STAGE.HASTY_FALL;
  s.events.push({ kind: 'boltCue', lane: 0 });
}

function trySpawn(s: GameState): void {
  if (!s.stack) {
    if (holdSpawn(s)) return;
    // 구역 위험물(기와 · 번개)은 건물 사이 첫 틱에 뽑고, 판에 있는 동안은 다음 건물 대기를 안 센다(지시서 busy와 같은 뜻) — ▼ 예고는 위험물이 끝난 뒤
    const due = sightDue(s);
    const over = sightOver(s);
    if (!due && !over) spawnHazard(s);
    if (liveHazard(s)) return;
    if (s.stackSpawnCd > 0) s.stackSpawnCd -= 1;
    else if (due) spawnSight(s);
    else if (!over) spawnAct1Building(s);
  }
}

// ── 토코톤 ──────────────────────────────────────────────────────
function stepTokoton(s: GameState): void {
  const elapsedMin = s.tick / 3600;
  s.p = Math.min(TOKOTON.P_MAX, s.score / ACT1.OPS_P_SCORE + elapsedMin * TOKOTON.P_PER_MIN);
  // p>1 은 현대 테마 고정. 그 전에는 40초마다 다음 구역
  if (s.p > 1) s.chapter = ACT1.CHAPTER_THEMES.length - 1;
  else s.chapter = Math.floor(s.tick / TOKOTON.ZONE_TICKS) % ACT1.CHAPTER_THEMES.length;
  // ★08-30: `tick % CYCLE === 0` 정확 일치는 경계 틱이 히트스톱에 삼켜지면 그 사이클의
  // 버터바가 통째로 소실됐다(검증 실측, 시드 18). 사이클 인덱스 비교로 스킵 내성 확보.
  const cyc = Math.floor(s.tick / TOKOTON.CHAPTER_CYCLE_TICKS);
  if (cyc > s.tokotonCycle && !s.wazaRun) {
    s.tokotonCycle = cyc;
    enterBonusTokoton(s);
    return;
  }
  stepVary(s);
  trySpawn(s);
}

function enterBonusTokoton(s: GameState): void {
  enterBonus(s, BONUS.ROUNDS.length + 1, 'tokoton'); // 4회차+ = 100겹 반복
}

// ── 버터바 이벤트 스테이지 ──────────────────────────────────────
export function enterBonus(s: GameState, round: number, returnMode: 'act1' | 'tokoton' = 'act1'): void {
  const idx = Math.min(round, BONUS.ROUNDS.length) - 1;
  const queue = idx >= 0 && round <= BONUS.ROUNDS.length
    ? [...BONUS.ROUNDS[idx]]
    : [...BONUS.TOKOTON_ROUND];
  s.mode = 'bonus';
  s.bonus = {
    round,
    ticksLeft: BONUS.DURATION_TICKS,
    queue,
    destroyed: 0,
    total: queue.length,
    perfect: false,
    returnMode,
  };
  s.stack = null;
  s.stackSpawnCd = BONUS.BANNER_TICKS; // 배너 시간만큼 첫 스폰 지연
  s.events.push({ kind: 'bonusEnter', n: round });
}

function stepBonus(s: GameState): void {
  const b = s.bonus;
  if (!b) { s.mode = 'act1'; return; }
  if (b.ticksLeft > 0) b.ticksLeft -= 1; // 시간차 필살이 끝을 미루는 동안 0에서 멈춘다

  // 스폰
  if (!s.stack && b.queue.length > 0) {
    if (s.stackSpawnCd > 0) s.stackSpawnCd -= 1;
    else {
      const layers = b.queue.shift()!;
      spawnButterbar(s, layers);
      s.stackSpawnCd = BONUS.SPAWN_GAP;
    }
  }

  const done = ((b.queue.length === 0 && !s.stack) || b.ticksLeft <= 0) && !s.wazaRun;
  if (done) {
    if (b.destroyed >= b.total) {
      b.perfect = true;
      addScore(s, SCORE.BUTTER_PERFECT);
      s.events.push({ kind: 'bonusPerfect' });
    }
    s.events.push({ kind: 'phaseClear', n: b.round });
    // 본편 복귀 — 진행도·게이지·콤보 유지 [설계]
    s.mode = b.returnMode;
    s.bonus = null;
    s.stack = null;
    s.stackSpawnCd = STACK.RESPAWN_TICKS;
  }
}
