// core 암묵 불변 — 반례 재현 · 전수 증명 · 속성 시험(2026-11-29). 조사 원본 = tmp/x100/invariants-core.md(69개 · 반례 9).
// 시험 이름 앞 등급: 증명(전수 N) = 유한 영역을 다 열거 · 속성(M회) = 씨앗 무작위(tests/prop.ts forAll) · 구성 = 아래 표에 근거만.
// 큰 판은 FUZZ_BIG=1 npx vitest run tests/inv-core.test.ts (판 수 · 틱 수가 열 배 남짓).
//
// 불변 번호 → 어디에 걸렸나(「틱 검사」 = 속성 「모드 전부 틱마다」의 checkTick, 괄호는 조사표의 R 번호)
//  1 NaN · Infinity 없음 ............ 안 건다 — tests/core-fuzz.test.ts nonFinite가 본다
//  2 combo ∈ [0,999] 정수 ........... 안 건다 — core-fuzz.test.ts 「콤보」 범위
//  3 이벤트 combo ≤ 999 ............. 반례① · 틱 검사(R15b)  [고침: combat.ts nextCombo]
//  4 score ∈ [0,CAP] 정수 ........... 범위는 core-fuzz · 정수는 틱 검사(R3b)
//  5 wazaGauge ∈ [0,100] ............ 안 건다 — core-fuzz.test.ts 「필살 게이지」
//  6 guardGauge ≤ guardMax(퍽) ...... 틱 검사(R5b) — core-fuzz는 GUARD_GAUGE.MAX만 본다
//  7 lives ≥ 0 · 끝난 뒤 손실 없음 .. 반례② · 틱 검사(R6 · R15c · R6e)  [고침: hurtPlayer · loseLife가 s.over면 안 깎는다]
//  8 player.y ≥ 0 ................... 안 건다 — core-fuzz.test.ts
//  9 무적 · poseTick ≥ 0, 버퍼 [0,3]·점프 [0,10] 틱 검사(R8f · R8g)
// 10 stack.y ≥ 0 · 층 hp ∈ [1,maxHp] . 틱 검사(R11c · R11d)
// 11 층 수 ≤ totalFloors ............ 틱 검사(R11b) — 빈 스택(≥ 1)은 core-fuzz
// 12 groundRocks ≤ 3 ............... 틱 검사(R12) — ≥ 0은 core-fuzz
// 13 hitstop ∈ [0, JUICE 최대] ...... 틱 검사(R16)
// 14 stackSpawnCd ≥ 0 .............. 틱 검사(R17)
// 15 보스 hp ≥ 0 .................... 반례③ · 틱 검사(R18c)  [고침: boss.ts specialHitBoss]
// 16 bonus.ticksLeft ≥ 0 ........... 반례④ · 틱 검사(R19)  [고침: sim.ts stepBonus]
// 17 버터바 destroyed ≤ total ....... 틱 검사(R19b)
// 18 지시서 step 범위 · wait · hastyT  틱 검사(R21c · R21d)
// 19 종탑 wave 범위 · 몸 층 hp ≥ 1 .. 틱 검사(R22b · R22c)
// 20 사거리 ≥ PLAYER.H .............. 증명 「reachOf 하한」 · 증명 「공중 밑면 최소 사거리」 · 반례⑤  [고침: perks.ts reachOf + config PERK_RUN.REACH_MIN]
//                                     조사표는 「> H」였다. 전수로 재 보니 H에서 이미 모든 높이를 벤다 — 하한은 H다
// 21 liftOf · guardMax 범위 ......... 증명 「liftOf · guardMax」
// 22 점수 단조 ...................... 틱 검사(R3c)
// 23 peakCombo 단조 · ≥ combo ....... 틱 검사(R4 · R4b)
// 24 목숨 안 늘고 lifeLost 수 = 잃은 수  틱 검사(R6c · R6d)
// 25 콤보 증가 = 타격 이벤트 수 ...... 틱 검사(R23, 아케이드 · 튜토리얼)
// 26 같은 건물의 사라진 층 = 층 이벤트  틱 검사(R23b)
// 27 보스 hp = max(0, 처음 HP − dmg) . 틱 검사(R18 · R18b) — 고침 ③ 뒤 「hp + dmg 보존」을 이 꼴로 바꿔 쓴다
// 28 보스 티어 단조 ................. 틱 검사(R18d)
// 29 2막 체크포인트 단조 ............ 틱 검사(R20)
// 30 지시서 phase · step 단조 ........ 틱 검사(R21 · R21c)
// 31 명물 몸 층 단조 ................ 틱 검사(R22)
// 32 rngState는 정해진 자리에서만 ... 틱 검사(R25)
// 33 rngSkip = rngNext n번 .......... 증명 「rngSkip」(구성상으로도 성립 rng.ts:15)
// 34 진행 중 틱 +1 .................. 틱 검사(R7c)
// 35 결정성 · 이벤트 안 비워도 같음 .. 속성 「결정성」
// 36 JSON 왕복 같은 미래 ............. 성립하지 않는다(고치지 않음). types.ts:3 주석을 사실대로 고치고 속성 「structuredClone」을 건다
// 37 끝난 판은 입력에 안 바뀐다 ...... 구성 sim.ts:72 `if (s.over) return` · 틱 검사가 게임오버마다 한 번 확인(R27)
// 38 쪽지 중엔 틱이 안 간다 .......... 구성 sim.ts:74 · 틱 검사(R7b)
// 39 pose · 보스 st 값 ............... 구성 types.ts(유니온) · 틱 검사(R8b · R18e)
// 40 깔림 ⇒ 땅 · jump ⇒ 공중 ......... 틱 검사(R8c · R8d)
// 41 지면 가드(선딜 끝) ⇒ 땅 ......... 반례⑦ · 틱 검사(R8e)  [고침: sim.ts grantMercyLife가 공중이면 jump 자세]
// 42 dead ⇔ gameover ............... 틱 검사(R9)
// 43 cleared ⇒ lives > 0 · done · clearTick 한 번  틱 검사(R10 · R21b · R21e · R21f)
// 44 모드 깃발 쌍 ................... 틱 검사(R13 ~ R13g)
// 45 boss · lm 동시 없음 · 작전 판 perk 없음  틱 검사(R13h · R13i)
// 46 깬 뒤 손실 · 안전모 · 깔림 · 게임오버 없음  틱 검사(R14 ~ R14g) · 속성 「묶음 3 깬 뒤」
// 47 쓰러진 보스는 안 맞고 hp ≤ 0 ⇒ defeated  틱 검사(R18f · R18g)
// 48 (관찰) 깬 뒤 점수 · 콤보 오름 .... 안 건다 — 의도인지 판정 보류(끝 보고)
// 49 이벤트 kind 집합 ............... 구성 types.ts JuiceKind · 틱 검사(R15)
// 50 stackDestroy.n · bossDefeat ≤ 1/틱  틱 검사(R15d · R15e)
// 51 WEAPON ↔ WEAPON_INK · LITE · MAT .. 증명 「무기 · 재질 표」
// 52 HAT · COMBO_MARK · MILESTONES 순서  증명 「고비 표」
// 53 MAT_DIST · matDist 확률 ......... 증명 「MAT_DIST 행」(5행) · 속성(격자) 「matDist」 — p는 실수라 격자는 증명이 아니다
// 54 chapterOf 단조 · 0~3 ........... 속성(격자) 「chapterOf」
// 55 ARCADE_VARY 길이 · 쪽지 수 ...... 증명 「변종 · 쪽지」
// 56 JUICE hitstop ................. 증명 「JUICE」
// 57 BOSS 표 ........................ 증명 「BOSS 표」
// 58 LANDMARK · 난이도 표 ............ 증명 「LANDMARK」
// 59 WAZA_RUN ....................... 증명 「WAZA_RUN」
// 60 SUPPLY · BONUS · 무기 칸 · 튜토리얼 높이 · 작전 · 등급  증명 「잡표」
// 61 gaugePerHit 단조 ............... 증명 「gaugePerHit」(콤보 0..999)
// 62 rngNext ∈ [0,1) ................ 속성(표본) 「rngNext」 — 상태 2^32라 표본이다(식은 (t>>>0)/2^32 구성상 성립)
// 63 advance가 예외를 안 던진다 ...... 속성 「모드 전부 틱마다」(forAll이 예외를 실패로 센다) · core-fuzz
// 64 빈 입력이면 유한 틱에 끝난다 .... 속성 「빈 입력 끝남」(튜토리얼 제외 — 키를 기다리는 설계)
// 65 STAGES 표 · 대본 파서 ........... 증명 「STAGES」
// 66 대본 번개 cueTicks ≥ 1 ......... 증명 「번개 예고」
// 67 튜토리얼 LESSONS ............... 증명 「LESSONS」
// 68 가드만 쥐어도 끝난다 ............ 안 건다 — 보스판에 시간 제한이 없다(설계 문제 · 끝 보고 ⑧)
// 69 튜토리얼은 마구 눌러도 넘어간다 . 결함 아님(반례⑨): 모든 키를 매 틱 누르면 점프 · 공격이 가드보다 먼저라 가드를 안 한 것과 같다.
//                                     대신 속성 「튜토리얼」 = 요구 키를 섞어 누르면 유한 틱 안에 끝난다
// 묶음 3(bugs.md C11 · C12 · C13 · C14) ... 속성 「묶음 3 …」 넷 + 틱 검사(R14 · C13 · C14)
import { describe, it, expect, vi } from 'vitest';
import { makeState, advance, grantMercyLife, enterBonus, applyStartKit } from '../src/core/sim';
import { enterAct2, enterAct2Phase, continueFromCheckpoint } from '../src/core/act2';
import { makeFloor, makeStack } from '../src/core/building';
import { startStage, stageSeed, stageScript } from '../src/core/stage';
import { STAGES } from '../src/core/stages';
import { guardActive } from '../src/core/player';
import { wonAlready, gaugePerHit } from '../src/core/combat';
import { reachOf, liftOf, guardMax } from '../src/core/perks';
import { chapterOf, matDist } from '../src/core/spawner';
import { parseScript, scriptStats } from '../src/core/script';
import { rngNext, rngSkip } from '../src/core/rng';
import { startTraining, trainingGuide, LESSONS } from '../src/core/training';
import { EMPTY_INPUT, type GameState, type InputFrame, type JuiceEvent, type JuiceKind, type PerkId, type WazaId, type WeaponId } from '../src/core/types';
import {
  ACT1, ACT2, ARCADE_VARY, AUDIO, BONUS, BOSS, COMBO_MARK, GIMMICK, GUARD_GAUGE, HAT, JUICE, LANDMARK, MAT_HP, MAT_LIFT, OPERATION,
  PERK, PERK_RUN, PLAYER, SCORE, SPECIAL, STACK, STAGE, SUPPLY, TOKOTON, TRAINING, WAZA_GAUGE, WAZA_RUN, WEAPON, WEAPON_INK, WEAPON_LITE,
} from '../src/config';
import { stageBot } from './stageBot';
import { forAll, type Gen } from './prop';

const BIG = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FUZZ_BIG;
vi.setConfig({ testTimeout: BIG ? 600_000 : 20_000 });
const inp = (o: Partial<InputFrame> = {}): InputFrame => ({ ...EMPTY_INPUT, ...o });
function step(s: GameState, f: InputFrame): JuiceEvent[] { advance(s, f); const e = s.events.slice(); s.events.length = 0; return e; }
const WAZAS: WazaId[] = ['tenchi', 'ageba', 'mukjul', 'dalmuri', 'nakgwan', 'baram'];
const WEAPONS = Object.keys(WEAPON) as WeaponId[];
const ALL: InputFrame = { jump: true, guard: true, attack: true, special: true, attackHeld: true };

describe('반례 재현', () => {
  it('반례① 콤보 999에서 친 타격의 이벤트 combo ≤ COMBO_CAP (건물 · 명물 · 시간차 필살)', () => {
    const bad: string[] = [];
    const look = (tag: string, ev: JuiceEvent[]) => { for (const e of ev) if (e.combo !== undefined && e.combo > SCORE.COMBO_CAP) bad.push(`${tag} ${e.kind} ${e.combo}`); };
    // 건물 한 층 베기(combat.ts tryHitStack)
    {
      const s = makeState({ seed: 6 }); s.combo = 999; s.peakCombo = 999; s.stackSpawnCd = 9999;
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('hard'), makeFloor('hard')], y: 40, vy: 0 });
      for (let i = 0; i < 4; i++) look('베기', step(s, inp({ attack: i === 0 })));
    }
    // 시간차 필살 연참(sim.ts wazaHit)
    {
      const s = makeState({ seed: 9 }); s.waza = 'nakgwan'; s.combo = 999; s.peakCombo = 999; s.stackSpawnCd = 9999; s.wazaGauge = WAZA_GAUGE.MAX;
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: Array.from({ length: 6 }, () => makeFloor('hard')), y: 200, vy: -100 });
      for (let i = 0; i < 200; i++) look('연참', step(s, inp({ special: i === 0 })));
    }
    // 명물 몸 베기(landmark.ts tryHitLandmark) — 명물 판 넷, 콤보를 999에 묶고 봇이 벤다
    for (const id of ['1-B', '2-B', '3-B', '4-B']) {
      const s = makeState({ seed: stageSeed(id) }); startStage(s, { id, diff: 0, weapon: 'sword', waza: 'tenchi' });
      for (let i = 0; i < 2500 && !s.over; i++) { s.combo = 999; s.peakCombo = 999; look(id, step(s, stageBot(s))); }
    }
    expect(bad.slice(0, 6)).toEqual([]);
  });

  it('반례② 마지막 목숨에 깔림과 화산탄이 같은 틱 — lives 0에서 멈추고 lifeLost는 한 번', () => {
    const s = makeState({ seed: 1 }); enterAct2Phase(s, 'rock'); s.stackSpawnCd = 9999;
    s.lives = 1; s.groundRocks = 1;
    Object.assign(s.player, { y: 2, vy: -300, pose: 'jump', invulnTicks: 0 });
    s.entities.push({ kind: 'rock', lane: 0, y: 3, vy: -500, hp: 2 });
    const ev = step(s, EMPTY_INPUT);
    expect(s.over).toBe('gameover');
    expect(s.lives).toBe(0);
    expect(ev.filter((e) => e.kind === 'lifeLost').map((e) => e.n)).toEqual([0]);
  });

  it('반례② 지시서 4-1 마지막 목숨에 건물 접지 깔림과 번개가 같은 틱 — lives 0에서 멈춘다(두 층 — 마지막 한 층이면 깔림 유예로 목숨이 늦게 빠진다)', () => {
    const s = makeState({ seed: stageSeed('4-1') }); startStage(s, { id: '4-1', diff: 1, weapon: 'sword', waza: 'tenchi' });
    s.lives = 1;
    s.stack = makeStack({ variant: 'building', theme: 'modern', floors: [makeFloor('hard'), makeFloor('hard')], y: 1, vy: -300 });
    s.entities.push({ kind: 'bolt', lane: 0, y: 2, vy: -600, cueTicks: 0 });
    const ev = step(s, EMPTY_INPUT);
    expect(s.over).toBe('gameover');
    expect(s.lives).toBe(0);
    expect(ev.filter((e) => e.kind === 'lifeLost').map((e) => e.n)).toEqual([0]);
  });

  it('반례③ 집행기 hp 3에서 천지개벽(10) — hp는 0에서 멈추고 dmg는 다 쌓인다', () => {
    const s = makeState({ seed: 5 }); enterAct2Phase(s, 'moon');
    const b = s.boss!; b.st = 'idle'; b.stTick = 0; b.hp = 3; b.dmg = BOSS.HP - 3; b.tier = 2; b.hittable = true;
    s.wazaGauge = WAZA_GAUGE.MAX;
    const ev = step(s, inp({ special: true }));
    expect(b.st).toBe('defeated');
    expect(b.hp).toBe(0);
    expect(b.dmg).toBe(BOSS.HP + 7);
    expect(ev.filter((e) => e.kind === 'bossHit').map((e) => e.n)).toEqual([0]);
  });

  it('반례③ 본사 견습 월하난무 연타 — 집행기 hp가 음수로 안 간다', () => {
    const s = makeState({ seed: stageSeed('HQ') }); startStage(s, { id: 'HQ', diff: 0, weapon: 'sword', waza: 'dalmuri', fromBoss: true });
    let minHp = Infinity;
    for (let i = 0; i < 6000 && !s.over; i++) {
      if (s.boss && s.boss.st !== 'enter') s.wazaGauge = WAZA_GAUGE.MAX;
      step(s, inp({ special: i % 3 === 0, guard: s.player.y <= 0 && i % 2 === 0 }));
      if (s.boss) minHp = Math.min(minHp, s.boss.hp);
    }
    expect(minHp).toBe(0);
  });

  it('반례④ 버터바 남은 5틱에 무음일섬 — ticksLeft는 0에서 멈춘다', () => {
    const s = makeState({ seed: 4 }); enterBonus(s, 1); s.waza = 'mukjul';
    s.bonus!.queue.push(1, 1, 1, 1); s.bonus!.total += 4; // 손 놓은 판이 30초 전에 다 떨어져 끝나지 않게(12판부터 버터바가 빨라졌다)
    let minLeft = Infinity; let fired = false;
    for (let i = 0; i < 4000 && s.mode === 'bonus'; i++) {
      const b = s.bonus!;
      let f = inp();
      if (!fired && b.ticksLeft <= 5 && s.stack) { s.wazaGauge = WAZA_GAUGE.MAX; f = inp({ special: true }); fired = true; }
      step(s, f);
      if (s.bonus) minLeft = Math.min(minLeft, s.bonus.ticksLeft);
      if (!fired && s.bonus && s.bonus.ticksLeft < 30 && !s.stack) { s.bonus.queue.unshift(1); s.stackSpawnCd = 0; }
    }
    expect(fired).toBe(true);
    expect(minLeft).toBe(0);
  });

  it('반례⑤ 짧은 자루(bare)를 든 철거칼 · 망치도 공중에서 밑면을 벤다', () => {
    for (const [weapon, picked] of [['sword', []], ['sword', ['bare']], ['hammer', ['bare']]] as const) {
      const s = makeState({ seed: 3 }); s.weapon = weapon; s.perk = { picked: [...picked], seen: [], offer: null };
      s.stackSpawnCd = 9999;
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: Array.from({ length: 8 }, () => makeFloor('hard')), y: 260, vy: 0 });
      let airHits = 0;
      for (let i = 0; i < 200 && !s.over; i++) {
        const ev = step(s, i === 0 ? inp({ jump: true }) : inp({ attack: i % 7 === 0 && s.player.y > 0 }));
        if (s.player.y > 0) airHits += ev.filter((e) => (e.kind === 'hit' || e.kind === 'floorCollapse') && e.combo !== undefined).length;
      }
      expect(airHits, `${weapon}+${picked.join('')}`).toBeGreaterThan(0);
    }
  });

  it('반례⑦ 공중에서 죽은 뒤 광고 부활 — 가드를 쥐어도 공중에선 지면 가드가 안 선다', () => {
    const s = makeState({ seed: 2 }); s.stackSpawnCd = 9999;
    Object.assign(s.player, { y: 300, vy: 0, pose: 'dead' }); s.lives = 0; s.over = 'gameover';
    grantMercyLife(s);
    for (let i = 0; i < 120; i++) {
      step(s, inp({ guard: true }));
      expect(guardActive(s.player) === 'ground' && s.player.y > 0, `틱 ${i} y=${s.player.y}`).toBe(false);
    }
  });
});

// ── 증명 — 유한 영역 전수 ────────────────────────────────────────
const MATERIALS = ['weak', 'mid', 'hard', 'butter', 'cathedral', 'lobby', 'office', 'penthouse', 'bell'];
const KINDS: JuiceKind[] = ['hit', 'floorCollapse', 'stackDestroy', 'butterCollapse', 'special', 'hurt', 'guardBounce', 'guardAirBounce', 'bossHit', 'bossDefeat',
  'boltCue', 'boltStrike', 'shotFire', 'gaugeFull', 'comboBreak', 'chapterUnlock', 'bonusEnter', 'bonusPerfect', 'phaseClear', 'jump', 'land', 'headBonk', 'guardDenied',
  'lifeLost', 'slash', 'supply', 'hatBreak', 'hatGet', 'pinEscape', 'pinSave', 'pinReady', 'wazaSwing', 'wazaHit', 'wazaBurst', 'perkOffer', 'perkPick', 'vault', 'guest', 'weld', 'sight'];
const PERK_IDS = Object.keys(PERK) as PerkId[];
// 고를 수 있는 쪽지 조합 — 7개 중 최대 PERK_RUN.MAX개
const SUBSETS: PerkId[][] = [];
for (let m = 0; m < 1 << PERK_IDS.length; m++) {
  const set = PERK_IDS.filter((_, i) => m & (1 << i));
  if (set.length <= PERK_RUN.MAX) SUBSETS.push(set);
}
const COMBOS = [0, 50, 100, 999];
const PERK_N = WEAPONS.length * SUBSETS.length * COMBOS.length * 2;
const asc = (a: readonly number[]) => a.every((x, i) => i === 0 || x > a[i - 1]);

describe('증명 — 유한 영역 전수', () => {
  it(`증명(전수 ${WEAPONS.length + Object.keys(WEAPON_LITE).length + MATERIALS.length + Object.keys(MAT_LIFT).length}) 무기 · 재질 표 — WEAPON ↔ WEAPON_INK · LITE ⊆ WEAPON · MAT_HP 양의 정수 · MAT_LIFT ⊆ MAT_HP`, () => {
    expect([
      ...WEAPONS.filter((w) => !(w in WEAPON_INK)), ...Object.keys(WEAPON_INK).filter((w) => !(w in WEAPON)),
      ...Object.keys(WEAPON_LITE).filter((w) => !(w in WEAPON)),
      ...MATERIALS.filter((m) => !(Number.isInteger(MAT_HP[m]) && MAT_HP[m] > 0)),
      ...Object.keys(MAT_LIFT).filter((m) => !(m in MAT_HP)),
    ]).toEqual([]);
  });

  it(`증명(전수 ${HAT.COMBO_AT.length + COMBO_MARK.STEPS.length + AUDIO.MILESTONES.length}) 고비 표 — HAT.COMBO_AT · COMBO_MARK.STEPS · AUDIO.MILESTONES 오름 · HAT ⊆ STEPS · ≤ COMBO_CAP`, () => {
    expect(asc(HAT.COMBO_AT) && HAT.COMBO_AT.every((c) => c >= 1 && c <= SCORE.COMBO_CAP)).toBe(true);
    expect(asc(COMBO_MARK.STEPS.map((x) => x.at)) && asc(AUDIO.MILESTONES)).toBe(true);
    expect(HAT.COMBO_AT.filter((c) => !COMBO_MARK.STEPS.some((x) => x.at === c))).toEqual([]);
  });

  it(`증명(전수 ${ACT1.MAT_DIST.length}) MAT_DIST 행 — p 0→1 오름 · 행 합 1 · 음수 없음`, () => {
    const md = ACT1.MAT_DIST;
    expect([md[0][0], md[md.length - 1][0]]).toEqual([0, 1]);
    expect(asc(md.map((r) => r[0]))).toBe(true);
    expect(md.filter((r) => Math.abs(r[1] + r[2] + r[3] - 1) > 1e-9 || r.slice(1).some((x) => x < 0))).toEqual([]);
  });

  it(`증명(전수 ${ARCADE_VARY.RATE.length + PERK_IDS.length}) 변종 · 쪽지 — ARCADE_VARY.RATE 길이 = 구역 수 · [0,1] · 안전 > MAX · 욕심 ≥ MAX`, () => {
    expect(ARCADE_VARY.RATE.length).toBe(ACT1.CHAPTER_THEMES.length);
    expect(ARCADE_VARY.RATE.flatMap((r) => [r.fast, r.hasty, r.joined].flat().filter((x) => x < 0 || x > 1))).toEqual([]);
    const side = (k: string) => PERK_IDS.filter((i) => PERK[i].side === k).length;
    expect(side('safe') > PERK_RUN.MAX && side('greed') >= PERK_RUN.MAX).toBe(true);
  });

  it(`증명(전수 ${PERK_N}) reachOf 하한 — 무기 ${WEAPONS.length} × 쪽지 조합 ${SUBSETS.length} × 콤보 ${COMBOS.length} × 땅 · 공중: PERK_RUN.REACH_MIN(= PLAYER.H) ≤ 사거리 ≤ REACH_MAX`, () => {
    expect(PERK_RUN.REACH_MIN).toBe(PLAYER.H);
    const bad: unknown[] = [];
    for (const w of WEAPONS) for (const set of SUBSETS) for (const combo of COMBOS) for (const y of [0, 40]) {
      const s = makeState(); s.weapon = w; s.combo = combo; s.player.y = y; s.perk = { picked: set, seen: [], offer: null };
      const r = reachOf(s);
      if (r < PERK_RUN.REACH_MIN || r > PERK_RUN.REACH_MAX) bad.push({ w, set, combo, y, r });
    }
    expect(bad.slice(0, 4)).toEqual([]);
  });

  it(`증명(전수 ${PERK_N}) liftOf ∈ (0, LIFT_MAX] · LIFT_MAX < ACT1_G[0]·8/120 · guardMax ≥ MIN_TO_GUARD`, () => {
    expect(PERK_RUN.LIFT_MAX).toBeLessThan(STACK.ACT1_G[0] * 8 / 120);
    const bad: unknown[] = [];
    for (const w of WEAPONS) for (const set of SUBSETS) for (const combo of COMBOS) for (const y of [0, 40]) {
      const s = makeState(); s.weapon = w; s.combo = combo; s.player.y = y; s.perk = { picked: set, seen: [], offer: null };
      const l = liftOf(s); const gm = guardMax(s);
      if (l <= 0 || l > PERK_RUN.LIFT_MAX || gm < GUARD_GAUGE.MIN_TO_GUARD) bad.push({ w, set, l, gm });
    }
    expect(bad.slice(0, 4)).toEqual([]);
  });

  // 머리가 밑면에 닿으면 밑면 = 발 + H. 사거리 r로 건물 높이 · 낙하 속도 · 누르는 틱을 다 돌려 「한 번이라도 베는 높이」를 센다
  const Y0S = Array.from({ length: 18 }, (_, i) => 70 + 30 * i);
  const VY0S = [0, -60];
  const KS = Array.from({ length: 60 }, (_, i) => i + 1);
  it(`증명(전수 ${2 * Y0S.length * VY0S.length * KS.length}) 공중 밑면 최소 사거리 = REACH_MIN — H−1이면 어느 높이도 못 베고 H면 모든 높이를 벤다`, () => {
    // 철거칼 사거리를 r로 바꿔 돈다. 하한을 잠시 걷는다(안 걷으면 H − 1이 H로 올라간다)
    const sword = WEAPON.sword as unknown as { reach: number };
    const run = PERK_RUN as unknown as { REACH_MIN: number };
    const keep = sword.reach; const min = run.REACH_MIN;
    run.REACH_MIN = 0;
    const cuts = (r: number) => {
      sword.reach = r;
      let heights = 0;
      for (const y0 of Y0S) for (const vy0 of VY0S) {
        let any = false;
        for (const k of KS) {
          const s = makeState({ seed: 3 }); s.stackSpawnCd = 9999;
          s.stack = makeStack({ variant: 'building', theme: 'europe', floors: Array.from({ length: 8 }, () => makeFloor('hard')), y: y0, vy: vy0 });
          for (let i = 0; i < 90 && !(i > 1 && s.player.y <= 0); i++) {
            const ev = step(s, inp({ jump: i === 0, attack: i === k }));
            if (i >= k && s.player.y > 0 && ev.some((e) => (e.kind === 'hit' || e.kind === 'floorCollapse') && e.combo !== undefined)) { any = true; break; }
          }
          if (any) break;
        }
        if (any) heights += 1;
      }
      return heights;
    };
    try {
      expect(cuts(min - 1)).toBe(0);
      expect(cuts(min)).toBe(Y0S.length * VY0S.length);
    } finally { sword.reach = keep; run.REACH_MIN = min; }
  });

  it(`증명(전수 ${Object.keys(JUICE).length}) JUICE — hitstop 정수 ≥ 0 · 반응 없는 넷은 0 · 키 ⊆ JuiceKind ∪ 렌더 전용 셋`, () => {
    expect(Object.entries(JUICE).filter(([, v]) => !(Number.isInteger(v.hitstop) && v.hitstop >= 0)).map(([k]) => k)).toEqual([]);
    expect((['guardDenied', 'hatGet', 'wazaSwing', 'slash'] as const).filter((k) => JUICE[k].hitstop !== 0)).toEqual([]);
    expect(Object.keys(JUICE).filter((k) => !(KINDS as string[]).includes(k) && !['bossBreak', 'bossRoar', 'bossSplit'].includes(k))).toEqual([]);
  });

  it('증명(전수 8) BOSS 표 — 대포 x · 재조준 ≤ 예고 · 돌진 반 ≥ 1 · 포효가 퇴장보다 길다 · 티어 문턱', () => {
    expect(BOSS.CANNON.X.length).toBeGreaterThanOrEqual(BOSS.CANNON.COUNT);
    expect(BOSS.MULTI_CHARGE.REAIM).toBeLessThanOrEqual(Math.min(BOSS.CHARGE.TELE, STAGE.EXEC_TELE));
    expect(Math.min(Math.floor(BOSS.CHARGE.DASH / 2), Math.floor(BOSS.PB_CHARGE.DASH / 2))).toBeGreaterThanOrEqual(1);
    expect(BOSS.ROAR_TICKS).toBeGreaterThanOrEqual(Math.max(BOSS.RABBIT.LEAVE, 29));
    expect(BOSS.TIER1_DMG < BOSS.TIER2_DMG && BOSS.TIER2_DMG < BOSS.HP).toBe(true);
    expect(STAGE.EXEC_TIER2_DMG.every((t) => t > BOSS.TIER1_DMG)).toBe(true);
    expect(BOSS.MULTI_CHARGE.COUNT).toBeGreaterThanOrEqual(1);
  });

  it('증명(전수 40) LANDMARK · 난이도 표 — 반격 ≤ 앉음 · 막 문턱 · 종 시각 · 기와 · 짐 · 좌판 · 노래 · SIT_Y · 난이도 셋', () => {
    const lb: unknown[] = [];
    for (let d = 0; d < 3; d++) if (LANDMARK.COUNTER_TICKS[d] > LANDMARK.SIT_TICKS[d]) lb.push(['COUNTER > SIT', d]);
    const floorsOf = { bell: [LANDMARK.BELL.FLOORS], wind: [...LANDMARK.WIND.FLOORS], pagoda: [LANDMARK.PAGODA.FLOORS], crane: [LANDMARK.CRANE.FLOORS] } as const;
    for (const [id, [a2, a3]] of Object.entries(LANDMARK.ACT)) for (const f of floorsOf[id as keyof typeof floorsOf]) if (!(a3 < a2 && a2 < f)) lb.push(['ACT', id, f]);
    if (LANDMARK.BELL.HOURS.length !== LANDMARK.BELL.TELL.length) lb.push('HOURS/TELL');
    if (LANDMARK.BELL.ACT3_WAVE >= LANDMARK.BELL.HOURS.length) lb.push('ACT3_WAVE');
    if (LANDMARK.PAGODA.TILES.length !== LANDMARK.PAGODA.FLOORS) lb.push('TILES');
    LANDMARK.CRANE.CARGO.forEach(([k, band]) => { if ((band !== LANDMARK.CRANE.BAND_LO && band !== LANDMARK.CRANE.BAND_HI) || !/^[wmh]+$/.test(k)) lb.push(['짐', k]); });
    LANDMARK.WIND.STALLS.forEach((k) => { if (!/^[wmh]+$/.test(k)) lb.push(['좌판', k]); });
    [...LANDMARK.WIND.SONG, ...LANDMARK.WIND.SONG_OUTSOURCE].forEach(([a, beats]) => { if ((a !== 0 && a !== 1) || beats < 1) lb.push(['노래', a, beats]); });
    if (LANDMARK.WIND.SONG.length !== LANDMARK.WIND.SONG_OUTSOURCE.length) lb.push('노래 길이');
    if (!(LANDMARK.SIT_Y > PLAYER.H && LANDMARK.SIT_Y < Math.min(...WEAPONS.map((w) => WEAPON[w].reach)))) lb.push('SIT_Y');
    for (const arr of [LANDMARK.SIT_TICKS, LANDMARK.COUNTER_TICKS, LANDMARK.WIND.FLOORS, LANDMARK.WIND.LIGHT, LANDMARK.PAGODA.LIFT_TILES, LANDMARK.CRANE.BAND_H,
      STAGE.DIFF, STAGE.ROCK_FALL, STAGE.EXEC_HP, STAGE.EXEC_TIER2_DMG, STAGE.EXEC_RABBIT_SHOT_V]) if (arr.length !== 3) lb.push(['난이도 셋', arr]);
    expect(lb).toEqual([]);
  });

  it(`증명(전수 ${WAZAS.length}) WAZA_RUN — 타 오름 · 터진 뒤 타 없음 · 필살 무적이 끝까지 덮음 · 필살 여섯 다 분기`, () => {
    const wb: unknown[] = [];
    for (const [id, r] of Object.entries(WAZA_RUN)) {
      if (!asc(r.hits)) wb.push([id, '순서']);
      const end = Math.max(r.burst, r.hits[r.hits.length - 1] ?? 0);
      if (end <= 0) wb.push([id, '끝 0']);
      if (r.burst > 0 && r.hits.length && r.hits[r.hits.length - 1] >= r.burst) wb.push([id, '터진 뒤 타']);
      if (SPECIAL.IFRAMES < end) wb.push([id, '무적 < 끝']);
    }
    for (const w of WAZAS) if (!(w in WAZA_RUN) && w !== 'tenchi' && w !== 'ageba') wb.push(['분기 없음', w]);
    expect(wb).toEqual([]);
  });

  it(`증명(전수 ${20 + WEAPONS.length}) 잡표 — SUPPLY · BONUS · 무기 선택 칸 · 튜토리얼 높이 · 작전 시작 p · 등급 · 외주 안전모`, () => {
    const misc: unknown[] = [];
    if (!(SUPPLY.FIRST < SUPPLY.EVERY && SUPPLY.FIRST >= 0)) misc.push('SUPPLY');
    if ((SUPPLY.ROTATION as readonly string[]).includes('hat')) misc.push('상자에 안전모');
    if ((BONUS.ROUNDS as readonly (readonly number[])[]).some((r) => r.length === 0 || r.some((x) => x < 1)) || BONUS.TOKOTON_ROUND.some((x) => x < 1)) misc.push('BONUS');
    if (SPECIAL.AGEBA_ITER_MAX < 3 * SPECIAL.AGEBA_FLOORS) misc.push('AGEBA');
    if (WAZA_GAUGE.COST > WAZA_GAUGE.MAX) misc.push('COST');
    for (const w of WEAPONS) {
      const k = WEAPON[w];
      if ((k.gaugeKeep ?? 0) >= WAZA_GAUGE.COST) misc.push([w, 'gaugeKeep']);
      for (const f of ['keepCombo', 'pinCombo'] as const) if (k[f] !== undefined && !(k[f]! > 0 && k[f]! < 1)) misc.push([w, f]);
      if (k.pinSaveEvery && !k.pinSave) misc.push([w, 'pinSaveEvery']);
      if (k.holdMin && (!k.holdRepeat || k.holdMin > k.holdRepeat)) misc.push([w, 'holdMin']);
      if (k.holdRepeat && k.holdPull === undefined) misc.push([w, 'holdPull']);
      if (k.comboDouble !== undefined && k.comboDouble < 2) misc.push([w, 'comboDouble']);
    }
    if (!(TRAINING.HOVER_LOW > PLAYER.H && TRAINING.HOVER_LOW <= Math.min(...WEAPONS.map((w) => WEAPON[w].reach)))) misc.push('HOVER_LOW');
    if (!(TRAINING.HOVER_HIGH > Math.max(...WEAPONS.map((w) => WEAPON[w].reach)) && TRAINING.HOVER_HIGH < PLAYER.JUMP_V0 * PLAYER.JUMP_V0 / (2 * PLAYER.GRAVITY))) misc.push('HOVER_HIGH');
    for (const g of ['glass', 'ice', 'night', 'orbit'] as const) if (ACT1.OPS_ZONE_P.filter((b) => GIMMICK.START_P[g] >= b).length !== ['glass', 'ice', 'night', 'orbit'].indexOf(g)) misc.push(['START_P', g]);
    for (const [g, o] of Object.entries(OPERATION)) if (!(o.grade.B < o.grade.A && o.grade.A < o.grade.S)) misc.push(['등급', g]);
    if (!STAGE.DIFF.every((d, i) => d.hat === (i !== 2))) misc.push('외주만 안전모 없음');
    if (TOKOTON.P_MAX < 1 || !Number.isSafeInteger(SCORE.CAP)) misc.push('P_MAX · CAP');
    expect(misc).toEqual([]);
  });

  it(`증명(전수 ${SCORE.COMBO_CAP + 1}) gaugePerHit ∈ [PER_HIT_BASE, PER_HIT_MAX] · 단조 (콤보 0..999)`, () => {
    let prev = 0; const bad: number[] = [];
    for (let c = 0; c <= SCORE.COMBO_CAP; c++) {
      const g = gaugePerHit(c);
      if (g < WAZA_GAUGE.PER_HIT_BASE || g > WAZA_GAUGE.PER_HIT_MAX || g < prev) bad.push(c);
      prev = g;
    }
    expect(bad).toEqual([]);
  });

  const RNG_SEEDS = [0, 1, 12345, -1, 0x7fffffff, -0x80000000, 0x811c9dc5 | 0, 987654321];
  it(`증명(전수 ${RNG_SEEDS.length * 2001}) rngSkip(s, n) = rngNext n번 (n 0..2000 × 씨앗 ${RNG_SEEDS.length}) — 식이 32비트 덧셈이라 모든 n에 성립(rng.ts:15)`, () => {
    const bad: unknown[] = [];
    for (const seed of RNG_SEEDS) {
      let st = seed | 0;
      for (let n = 0; n <= 2000; n++) { if (rngSkip(seed | 0, n) !== st) { bad.push([seed, n]); break; } st = rngNext(st).state; }
    }
    expect(bad).toEqual([]);
  });

  it(`증명(전수 ${STAGES.length}) STAGES — id 유일 · par ≥ master · 0.5초 단위 · 테마 · speed · 대본 파서 · 보스판 = 빈 대본`, () => {
    const sb: unknown[] = []; const seen = new Set<string>();
    for (const d of STAGES) {
      if (seen.has(d.id)) sb.push(['id', d.id]); seen.add(d.id);
      if (!(d.par >= d.master && d.master > 0) || d.par % 30 || d.master % 30) sb.push(['par', d.id]);
      if (!(ACT1.CHAPTER_THEMES as readonly string[]).includes(d.theme)) sb.push(['테마', d.id]);
      if (d.speed < 0 || d.speed + STAGE.FAST_SPEED_ADD > 1.25) sb.push(['speed', d.id]);
      const steps = parseScript(d.script);
      if (!!(d.boss && d.boss !== 'executor') !== (steps.length === 0)) sb.push(['보스판', d.id]);
      void scriptStats(steps, MAT_HP);
    }
    expect(sb).toEqual([]);
  });

  it('증명(전수 36) 대본 번개 cueTicks ≥ 1 (개수 1~12 × 난이도 3, stage.ts emit)', () => {
    const cb: unknown[] = [];
    for (let d = 0; d < 3; d++) for (let i = 0; i < 12; i++) {
      const c = ACT2.BOLT_CUE_TICKS + Math.max(1 - ACT2.BOLT_CUE_TICKS, i * STAGE.BOLT_STAGGER + STAGE.DIFF[d].cue);
      if (c < 1) cb.push([d, i, c]);
    }
    expect(cb).toEqual([]);
  });

  it(`증명(전수 ${LESSONS.length}) 튜토리얼 LESSONS — 첫 걸음 인사 · 층 있음 · reps ≥ 1 · hover = spawnY`, () => {
    expect(LESSONS[0].goal).toBe('start');
    expect(LESSONS.flatMap((l, i) => [
      ...(l.goal !== 'start' && l.floors.length === 0 ? [[i, '층']] : []), ...(l.reps < 1 ? [[i, 'reps']] : []),
      ...(l.hover !== undefined && l.hover !== l.spawnY ? [[i, 'hover']] : []),
    ])).toEqual([]);
  });

  // 실수 · 큰 상태 공간이라 격자 · 표본이다(증명 아님)
  it('속성(격자 10001) matDist(p) — 음수 없고 합 1 (p 0..1 간격 1e-4)', () => {
    const bad: number[] = [];
    for (let i = 0; i <= 10000; i++) { const d = matDist(i / 10000); if (d.some((x) => x < -1e-12) || Math.abs(d[0] + d[1] + d[2] - 1) > 1e-9) bad.push(i); }
    expect(bad).toEqual([]);
  });
  it('속성(격자 20001) chapterOf(p) — 단조 · 0~3 (p 0..2 간격 1e-4) · 경계 오름', () => {
    const b = ACT1.CHAPTER_BOUNDS;
    expect(asc(b) && b[0] > 0 && b[b.length - 1] < 1 && b.length === ACT1.CHAPTER_THEMES.length - 1).toBe(true);
    let prev = 0; const bad: number[] = [];
    for (let i = 0; i <= 20000; i++) { const c = chapterOf(i / 10000); if (c < prev || c < 0 || c > 3) bad.push(i); prev = c; }
    expect(bad).toEqual([]);
  });
  it('속성(표본 65536) rngNext 값 ∈ [0,1)', () => {
    let st = 1; let bad = 0;
    for (let i = 0; i < 1 << 16; i++) { const r = rngNext(st); if (!(r.value >= 0 && r.value < 1)) bad++; st = r.state; }
    expect(bad).toBe(0);
  });
});

// ── 속성 — 판 시나리오 ───────────────────────────────────────────
interface Scn { name: string; make: (seed: number, w: WeaponId, z: WazaId) => GameState }
const SCNS: Scn[] = [];
const arcade = (name: string, f: (s: GameState) => void, perk = true): Scn => ({ name, make: (k, w, z) => {
  const s = makeState({ seed: k }); s.weapon = w; s.waza = z; if (perk) s.perk = { picked: [], seen: [], offer: null }; f(s); return s;
} });
SCNS.push(arcade('act1', () => {}));
SCNS.push(arcade('act1-noperk', () => {}, false));
SCNS.push(arcade('act1-p0.24', (s) => { s.score = Math.floor(ACT1.UNLOCK_SCORE * 0.245); }));
SCNS.push(arcade('act1-p0.74', (s) => { s.score = Math.floor(ACT1.UNLOCK_SCORE * 0.745); s.chapter = 2; }));
SCNS.push(arcade('act1-p0.99', (s) => { s.score = Math.floor(ACT1.UNLOCK_SCORE * 0.995); s.chapter = 3; s.drops = 7; }));
SCNS.push(arcade('act1-combo995', (s) => { s.combo = 995; s.peakCombo = 995; }));
SCNS.push(arcade('act1-combo48', (s) => { s.combo = 48; s.peakCombo = 48; }));
for (const g of ['glass', 'ice', 'night', 'orbit'] as const) {
  SCNS.push(arcade(`op-${g}`, (s) => {
    s.gimmick = g; s.chapter = ['glass', 'ice', 'night', 'orbit'].indexOf(g); s.p = GIMMICK.START_P[g]; s.score = Math.floor(ACT1.OPS_P_SCORE * s.p);
  }, false));
}
SCNS.push(arcade('tokoton', (s) => { s.mode = 'tokoton'; }, false));
SCNS.push(arcade('tokoton-late', (s) => { s.mode = 'tokoton'; s.tick = 7100; s.score = 12_000_000; }, false));
SCNS.push(arcade('tokoton-combo997', (s) => { s.mode = 'tokoton'; s.combo = 997; s.peakCombo = 997; }, false));
for (const r of [1, 2, 3, 4]) SCNS.push(arcade(`bonus-${r}`, (s) => enterBonus(s, r, r === 4 ? 'tokoton' : 'act1'), false));
SCNS.push(arcade('act2', (s) => enterAct2(s)));
for (const ph of ['tower', 'bolt', 'rock', 'moon'] as const) SCNS.push(arcade(`act2-${ph}`, (s) => { enterAct2Phase(s, ph); s.fullCombo = ph === 'moon' ? s.rngState % 2 === 0 : false; }));
SCNS.push(arcade('act2-moon-hp12', (s) => { enterAct2Phase(s, 'moon'); s.boss!.hp = 12; s.boss!.dmg = BOSS.HP - 12; }));
SCNS.push(arcade('act2-cont40', (s) => { enterAct2(s); s.checkpoint = 40; s.over = 'gameover'; continueFromCheckpoint(s); }));
SCNS.push(arcade('act2-cont148', (s) => { enterAct2(s); s.checkpoint = 148; s.over = 'gameover'; continueFromCheckpoint(s); }));
for (const d of STAGES) for (const diff of [0, 1, 2] as const) {
  SCNS.push({ name: `stage-${d.id}-${diff}`, make: (k, w, z) => { const s = makeState({ seed: stageSeed(d.id) ^ k }); startStage(s, { id: d.id, diff, weapon: w, waza: z }); return s; } });
  if (d.boss === 'executor') SCNS.push({ name: `boss-${d.id}-${diff}`, make: (k, w, z) => {
    const s = makeState({ seed: stageSeed(d.id) ^ k }); startStage(s, { id: d.id, diff, weapon: w, waza: z, fromBoss: true }); return s;
  } });
}
SCNS.push({ name: 'training', make: (k, w, z) => { const s = makeState({ seed: k, mode: 'training' }); s.weapon = w; s.waza = z; startTraining(s); return s; } });

type InGen = (s: GameState, g: Gen, i: number) => InputFrame;
/** 입력 생성기 여섯 — 가드 쥠은 판마다 새로(guardHold) */
function inputGens(): Record<string, InGen> {
  let hold = false;
  return {
    rand: (_s, g) => { if (g.bool(0.08)) hold = !hold; return { attack: g.bool(0.35), jump: g.bool(0.06), guard: hold, special: g.bool(0.03), attackHeld: g.bool(0.5) }; },
    mash: () => ALL,
    flip: (_s, _g, i) => (i % 2 ? ALL : EMPTY_INPUT),
    tap: (_s, g, i) => ({ attack: i % 6 === 0, jump: g.bool(0.02), guard: g.bool(0.3), special: g.bool(0.01), attackHeld: g.bool(0.7) }),
    bot: (s, g) => {
      if (g.bool(0.6)) { try { return stageBot(s); } catch { return EMPTY_INPUT; } }
      if (g.bool(0.08)) hold = !hold;
      return { attack: g.bool(0.35), jump: g.bool(0.06), guard: hold, special: g.bool(0.05), attackHeld: g.bool(0.5) };
    },
    guard: (_s, g) => ({ attack: g.bool(0.2), jump: false, guard: true, special: g.bool(0.02), attackHeld: true }),
  };
}
const GEN_NAMES = Object.keys(inputGens());

const POSES = new Set(['idle', 'jump', 'guardG', 'guardA', 'guardBreak', 'attack', 'special', 'pinned', 'dead']);
const BOSS_ST = new Set(['enter', 'idle', 'telegraph', 'descend', 'charging', 'rising', 'attacking', 'stagger', 'roar', 'defeated']);
const KIND_SET = new Set<string>(KINDS);
const MAX_HITSTOP = Math.max(...Object.values(JUICE).map((j) => j.hitstop));
const COMBO_KINDS = new Set(['hit', 'floorCollapse', 'wazaHit', 'butterCollapse']);
const bossHp0 = (s: GameState) => (s.stage ? STAGE.EXEC_HP[s.stage.diff] : BOSS.HP);
// 난수 한 번 = 상태 + C. 두 상태 차이 × C⁻¹ (mod 2³²) = 뽑은 수
const C = 0x6d2b79f5;
let CINV = C; for (let i = 0; i < 6; i++) CINV = Math.imul(CINV, 2 - Math.imul(C, CINV));
const draws = (a: number, b: number) => Math.imul((b - a) | 0, CINV) >>> 0;

interface Snap {
  tick: number; score: number; peak: number; combo: number; rng: number; lives: number; over: GameState['over'];
  stack: GameState['stack']; floors: number; mode: string; won: boolean; checkpoint: number; phase: string | null;
  tier: number; lmFloors: number | null; perkOffer: boolean; clearTick: number; stageStep: number;
  wazaRun: WazaId | null; bossSt: string | null;
}
function snap(s: GameState): Snap {
  return {
    tick: s.tick, score: s.score, peak: s.peakCombo, combo: s.combo, rng: s.rngState, lives: s.lives, over: s.over,
    stack: s.stack, floors: s.stack?.floors.length ?? 0, mode: s.mode, won: wonAlready(s), checkpoint: s.checkpoint,
    phase: s.stage?.phase ?? null, tier: s.boss?.tier ?? 0,
    lmFloors: s.lm ? (s.lm.body ? s.lm.body.floors.length : (s.stack?.floors.length ?? 0)) : null, perkOffer: !!s.perk?.offer,
    clearTick: s.stage?.clearTick ?? 0, stageStep: s.stage?.step ?? 0, wazaRun: s.wazaRun?.id ?? null, bossSt: s.boss?.st ?? null,
  };
}

/** 판 하나의 기억 — 포효가 끊은 드론 · 대포(묶음 3 C13) */
interface RunMem { roar: object[] }

/** 한 틱 뒤 불변 — 어긋난 첫 점을 글로 돌려준다 */
function checkTick(s: GameState, a: Snap, ev: JuiceEvent[], mem: RunMem): string | void {
  const p = s.player;
  const kinds = () => ev.map((e) => e.kind).join(',');
  if (!Number.isInteger(s.score)) return `R3b 점수 정수 ${s.score}`;
  if (s.score < a.score) return `R3c 점수 단조 ${a.score}→${s.score}`;
  if (s.peakCombo < a.peak || s.peakCombo < s.combo) return `R4 peakCombo ${a.peak}→${s.peakCombo} combo ${s.combo}`;
  if (!(s.guardGauge <= guardMax(s) + 1e-9)) return `R5b guardGauge ≤ guardMax ${s.guardGauge}`;
  // 목숨 — 0 밑으로 안 가고, 끝난 뒤엔 lifeLost가 안 나간다
  const lost = ev.filter((e) => e.kind === 'lifeLost');
  if (s.lives < 0) return `R6 lives ${s.lives} ${kinds()}`;
  if (s.lives > a.lives) return `R6c 목숨이 늘었다 ${a.lives}→${s.lives}`;
  if (s.mode === 'training' ? s.lives !== a.lives : lost.length !== a.lives - s.lives) return `R6d lifeLost ${lost.length} · 목숨 ${a.lives}→${s.lives}`;
  if (lost.some((e) => e.n === undefined || e.n < 0)) return `R15c lifeLost.n ${lost.map((e) => e.n)}`;
  const dead = lost.findIndex((e) => (e.n ?? 1) <= 0);
  if (dead >= 0 && dead < lost.length - 1) return `R6e 끝난 뒤 lifeLost ${lost.map((e) => e.n)}`;
  // 틱
  if (a.over ? s.tick !== a.tick : a.perkOffer ? s.tick !== a.tick : s.tick !== a.tick + 1) return `R7 틱 ${a.tick}→${s.tick}`;
  // 몸
  if (!POSES.has(p.pose)) return `R8b pose ${p.pose}`;
  if (p.pose === 'pinned' && p.y > 0) return `R8c 깔림인데 공중 ${p.y}`;
  if (p.pose === 'jump' && p.y <= 0) return `R8d jump인데 땅`;
  if (guardActive(p) === 'ground' && p.y > 0) return `R8e 공중 지면 가드 y=${p.y}`;
  if (p.invulnTicks < 0 || p.poseTick < 0) return `R8f 무적 · poseTick ${p.invulnTicks} ${p.poseTick}`;
  for (const k of ['bufAttack', 'bufJump', 'bufGuard', 'bufSpecial'] as const) if (p[k] < 0 || p[k] > (k === 'bufJump' ? PLAYER.LAND_JUMP_BUFFER : PLAYER.INPUT_BUFFER)) return `R8g ${k} ${p[k]}`; // 점프만 공중 선입력 상한(9판)
  if (s.mode !== 'training' && (p.pose === 'dead') !== (s.over === 'gameover')) return `R9 dead ⇔ gameover ${p.pose} ${s.over}`;
  if (s.over === 'cleared' && s.lives <= 0) return 'R10 cleared인데 목숨 0';
  // 건물
  const st = s.stack;
  if (st) {
    if (st.floors.length > st.totalFloors && !s.lm) return `R11b 층 ${st.floors.length} > ${st.totalFloors}`;
    if (!(st.y >= 0)) return `R11c stack.y ${st.y}`;
    for (const f of st.floors) if (!(f.segs[0].hp >= 1 && f.segs[0].hp <= f.segs[0].maxHp)) return `R11d 층 hp ${f.mat} ${f.segs[0].hp}`;
    if (st.resting && (st.vy !== 0 || st.y !== 0)) return `R11e resting ⇒ y · vy 0`;
  }
  if (s.groundRocks > ACT2.ROCK_STACK_MAX) return `R12 groundRocks ${s.groundRocks}`;
  if (!(s.hitstop >= 0 && s.hitstop <= MAX_HITSTOP)) return `R16 hitstop ${s.hitstop}`;
  if (s.stackSpawnCd < 0) return `R17 stackSpawnCd ${s.stackSpawnCd}`;
  // 모드 깃발
  if ((s.stage !== null) !== (s.mode === 'stage') || (s.training !== null) !== (s.mode === 'training') || (s.bonus !== null) !== (s.mode === 'bonus')
    || (s.act2Phase !== null) !== (s.mode === 'act2') || (s.mode === 'act2' && !s.act2c) || (s.lm && s.mode !== 'stage')) return `R13 모드 깃발 ${s.mode}`;
  if (s.boss && !((s.mode === 'act2' && s.act2Phase === 'moon') || (s.mode === 'stage' && s.stage!.id === 'HQ'))) return `R13g 보스 자리 ${s.mode}`;
  if (s.boss && s.lm) return 'R13h boss · lm 같이';
  if (s.gimmick !== 'none' && s.perk) return 'R13i 작전 판 perk';
  // 깬 뒤(묶음 3 C11) — 목숨 · hurt · 안전모 · 깔림 · 게임오버 없음, 술어는 안 돌아간다
  if (a.won) {
    if (lost.length || ev.some((e) => e.kind === 'hurt')) return `R14 깬 뒤 목숨 · hurt ${kinds()}`;
    if (ev.some((e) => e.kind === 'hatBreak' || e.kind === 'pinSave') || p.pose === 'pinned' || s.over === 'gameover') return `R14b 깬 뒤 안전모 · 깔림 · 게임오버 ${kinds()}`;
    if (!wonAlready(s) && s.over !== 'cleared') return 'R14g 깼다가 되돌아감';
  }
  // 이벤트
  for (const e of ev) {
    if (!KIND_SET.has(e.kind)) return `R15 이벤트 종류 ${e.kind}`;
    if (e.combo !== undefined && (e.combo > SCORE.COMBO_CAP || e.combo < 0)) return `R15b 이벤트 combo ${e.kind} ${e.combo}`;
    if (e.kind === 'stackDestroy' && e.n === undefined) return 'R15d stackDestroy.n';
  }
  if (ev.filter((e) => e.kind === 'bossDefeat').length > 1) return 'R15e bossDefeat 두 번';
  // 보스
  if (s.boss) {
    const b = s.boss;
    if (b.hp !== Math.max(0, bossHp0(s) - b.dmg)) return `R18 보스 hp ${b.hp} = max(0, ${bossHp0(s)} − ${b.dmg})`;
    if (b.hp < 0) return `R18c 보스 hp ${b.hp}`;
    if (b.tier < a.tier) return `R18d 티어 ${a.tier}→${b.tier}`;
    if (!BOSS_ST.has(b.st)) return `R18e 보스 st ${b.st}`;
    if (b.st === 'defeated' && b.hittable) return 'R18f 쓰러진 보스 hittable';
    if (b.hp <= 0 && b.st !== 'defeated') return `R18g hp 0인데 ${b.st}`;
    // 묶음 3 C13 — 포효가 끊은 드론 · 대포는 포효가 끝날 때 다 물러났다
    if (a.bossSt !== 'roar' && b.st === 'roar') mem.roar = s.entities.filter((e) => e.kind === 'rabbit' || e.kind === 'cannon');
    if (a.bossSt === 'roar' && b.st !== 'roar') {
      const left = mem.roar.filter((e) => s.entities.includes(e as never));
      mem.roar = [];
      if (b.st !== 'defeated' && left.length) return `C13 포효 뒤 남은 드론 · 대포 ${left.length}`;
    }
  }
  if (s.bonus) {
    if (s.bonus.ticksLeft < 0) return `R19 ticksLeft ${s.bonus.ticksLeft}`;
    if (s.bonus.destroyed > s.bonus.total) return 'R19b destroyed > total';
  }
  if (s.mode === 'act2' && a.mode === 'act2' && s.checkpoint < a.checkpoint) return `R20 체크포인트 ${a.checkpoint}→${s.checkpoint}`;
  if (s.stage) {
    const order = ['script', 'boss', 'done'];
    if (a.phase && order.indexOf(s.stage.phase) < order.indexOf(a.phase)) return `R21 phase ${a.phase}→${s.stage.phase}`;
    if (a.clearTick && s.stage.clearTick !== a.clearTick) return 'R21b clearTick 두 번';
    if (s.stage.step > stageScript(s.stage.id).length || s.stage.step < a.stageStep) return `R21c step ${s.stage.step}`;
    if (s.stage.wait < 0 || s.stage.hastyT < 0) return 'R21d wait · hastyT';
    if (s.stage.phase === 'done' && !s.stage.clearTick) return 'R21e done인데 clearTick 0';
    if (s.over === 'cleared' && s.stage.phase !== 'done') return 'R21f cleared인데 done 아님';
  }
  if (s.lm) {
    const n = s.lm.body ? s.lm.body.floors.length : (s.stack?.floors.length ?? 0);
    if (a.lmFloors !== null && n > a.lmFloors && s.lm.id !== 'wind' && s.lm.st !== 'down') return `R22 명물 몸 층 ${a.lmFloors}→${n}`;
    if (s.lm.id === 'bell' && !(s.lm.wave >= 0 && s.lm.wave < LANDMARK.BELL.HOURS.length)) return `R22b 종탑 wave ${s.lm.wave}`;
    if (s.lm.body) for (const f of s.lm.body.floors) if (f.segs[0].hp < 1) return `R22c 몸 층 hp ${f.segs[0].hp}`;
  }
  // 묶음 3 C14 — 시간차 필살이 도는 틱엔 모드 · 구역이 안 바뀐다. 바뀌었으면 그 틱에 필살이 끝났고, 터짐이 있는 필살이면 터졌다
  if (a.wazaRun && (s.mode !== a.mode || ev.some((e) => e.kind === 'chapterUnlock'))) {
    if (s.wazaRun) return `C14 필살 ${a.wazaRun} 도는 중에 ${a.mode}→${s.mode}`;
    if (WAZA_RUN[a.wazaRun as keyof typeof WAZA_RUN].burst > 0 && !ev.some((e) => e.kind === 'wazaBurst')) return `C14 필살 ${a.wazaRun} 안 터지고 ${a.mode}→${s.mode}`;
  }
  // 아케이드 판의 콤보 증가 = 타격 이벤트(쪽지 · 끊김 · 깎임 틱 제외) · 같은 건물이면 사라진 층 = 층 이벤트
  if ((s.mode === 'act1' || s.mode === 'tokoton' || s.mode === 'bonus' || s.mode === 'training') && a.mode === s.mode && !a.perkOffer) {
    const quiet = !ev.some((e) => e.kind === 'comboBreak' || e.kind === 'guardBounce' || e.kind === 'hurt' || e.kind === 'pinSave' || e.kind === 'hatBreak' || e.kind === 'lifeLost');
    if (quiet && s.combo < SCORE.COMBO_CAP && s.combo >= a.combo) {
      const swing = ev.some((e) => e.kind === 'wazaSwing');
      const cc = WEAPON[s.weapon].collapseCombo ?? 0;
      let want = 0;
      for (const e of ev) if (COMBO_KINDS.has(e.kind) && e.combo !== undefined) want += 1 + ((e.kind === 'floorCollapse' || e.kind === 'butterCollapse') && e.lane !== undefined && !swing ? cc : 0);
      if (s.combo - a.combo !== want) return `R23 콤보 +${s.combo - a.combo} · 타격 ${want} ${kinds()}`;
    }
    if (a.stack && s.stack === a.stack && !ev.some((e) => e.kind === 'chapterUnlock' || e.kind === 'bonusEnter')) {
      const col = ev.filter((e) => (e.kind === 'floorCollapse' || e.kind === 'butterCollapse') && e.mat !== undefined).length;
      if (a.floors - s.stack.floors.length !== col) return `R23b 사라진 층 ${a.floors - s.stack.floors.length} · 층 이벤트 ${col}`;
    }
  }
  // 난수 — 뽑은 수 = 잔해 15 × 베기 붕괴 + 스폰(층 ~ 2층+3) + 쪽지 2
  if ((s.mode === 'act1' || s.mode === 'tokoton' || s.mode === 'bonus' || s.mode === 'training' || (s.mode === 'stage' && !s.boss)) && a.mode === s.mode) {
    const swing = ev.some((e) => e.kind === 'wazaSwing');
    const cuts = swing ? 0 : ev.filter((e) => (e.kind === 'floorCollapse' || e.kind === 'butterCollapse') && e.lane !== undefined && e.combo !== undefined).length;
    const n = draws(a.rng, s.rngState);
    let lo = 15 * cuts; let hi = lo;
    if (ev.some((e) => e.kind === 'perkOffer')) { lo += 2; hi += 2; }
    if (s.stack && s.stack !== a.stack && (s.mode === 'act1' || s.mode === 'tokoton')) { lo += 2 * s.stack.floors.length; hi += 3 * s.stack.floors.length + 3; }
    if (n < lo || n > hi) return `R25 난수 ${n}번 ∉ [${lo},${hi}] ${kinds()}`;
  }
}

/** 한 판을 돌리며 틱마다 검사. 게임오버면 부활(2막은 이어하기)해 최대 revives번 더 간다 */
function runChecked(sc: Scn, g: Gen, genName: string, ticks: number, revives = 3): string | void {
  const s = sc.make(g.int(1 << 30), g.pick(WEAPONS), g.pick(WAZAS));
  if (g.bool(0.2) && s.mode !== 'stage' && s.mode !== 'training') applyStartKit(s, 1, 2);
  if (g.bool(0.15) && s.mode !== 'act2') s.hat = true;
  const input = inputGens()[genName];
  const mem: RunMem = { roar: [] };
  for (let i = 0; i < ticks; i++) {
    const f = input(s, g, i);
    const a = snap(s);
    const ev = step(s, f);
    const why = checkTick(s, a, ev, mem);
    if (why) return `${sc.name}/${genName}/${s.weapon}/${s.waza} 틱 ${s.tick}: ${why}`;
    if (s.over === 'cleared') return;
    if (s.over === 'gameover') {
      const j = JSON.stringify(s); advance(s, ALL); advance(s, f);
      if (JSON.stringify(s) !== j) return `${sc.name} R27 끝난 판이 입력에 바뀌었다`;
      if (revives-- <= 0) return;
      if (s.mode === 'act2' && s.act2Phase !== 'moon') continueFromCheckpoint(s); else grantMercyLife(s);
    }
  }
}

describe('속성 — 모드 전부', () => {
  const PER = BIG ? 25 : 6;
  const TICKS = BIG ? 4000 : 1500;
  it(`속성(${SCNS.length * PER}회) 모드 ${SCNS.length}종 × 무기 ${WEAPONS.length} × 필살 ${WAZAS.length} × 입력 ${GEN_NAMES.length}종, 판당 ${TICKS}틱 — 틱마다 범위 · 단조 · 이벤트 계약 · 상태 기계 · 묶음 3`, () => {
    forAll(SCNS.length * PER, (g, i) => runChecked(SCNS[i % SCNS.length], g, g.pick(GEN_NAMES), TICKS), 11);
  }, 60_000); // 혼자 돌면 수 초 · 전체 시험 부하에서 20초 기본 제한을 넘은 적이 둘(12-01)

  it(`속성(${BIG ? 160 : 24}회) 결정성 — 같은 씨앗 · 같은 입력이면 같은 상태, 이벤트를 안 비워도 같은 상태`, () => {
    forAll(BIG ? 160 : 24, (g, i) => {
      const sc = SCNS[(i * 7) % SCNS.length];
      const seed = g.int(1 << 30); const w = g.pick(WEAPONS); const z = g.pick(WAZAS);
      const frames = Array.from({ length: 800 }, (_, k) => inputGens()[k % 2 ? 'rand' : 'tap'](makeState(), g, k));
      const play = (keep: boolean) => {
        const s = sc.make(seed, w, z);
        for (const f of frames) { advance(s, f); if (!keep) s.events.length = 0; if (s.over) break; }
        s.events = [];
        return JSON.stringify(s);
      };
      const a = play(false);
      if (play(false) !== a) return `${sc.name} 두 번 돌린 판이 다르다`;
      if (play(true) !== a) return `${sc.name} 이벤트를 안 비우면 판이 다르다`;
    }, 12);
  });

  it(`속성(${BIG ? 120 : 24}회) structuredClone — 복사한 상태는 원본과 같은 미래를 돈다(시간차 필살 · 쪽지 · 보스 중에도)`, () => {
    forAll(BIG ? 120 : 24, (g, i) => {
      const sc = SCNS[(i * 5) % SCNS.length];
      const s = sc.make(g.int(1 << 30), g.pick(WEAPONS), g.pick(['mukjul', 'dalmuri', 'nakgwan', 'baram'] as WazaId[]));
      const pre = g.int(400);
      for (let k = 0; k < pre && !s.over; k++) {
        if (k === pre - 12) s.wazaGauge = WAZA_GAUGE.MAX;
        step(s, { ...inputGens().rand(s, g, k), special: k === pre - 10 });
      }
      const c = structuredClone(s);
      const frames = Array.from({ length: 300 }, (_, k) => inputGens().rand(s, g, k));
      for (const f of frames) { advance(s, f); advance(c, f); }
      if (JSON.stringify(s) !== JSON.stringify(c)) return `${sc.name} 복사본의 미래가 다르다(앞 ${pre}틱)`;
    }, 13);
  });

  it(`속성(${BIG ? 45 : 9}회) 빈 입력이면 유한 틱(20분) 안에 끝난다 — 튜토리얼 빼고 모든 판`, () => {
    const pool = SCNS.filter((x) => x.name !== 'training');
    forAll(BIG ? 45 : 9, (g, i) => {
      const sc = pool[(i * 11) % pool.length];
      const s = sc.make(g.int(1 << 30), g.pick(WEAPONS), g.pick(WAZAS));
      for (let k = 0; k < 72000 && !s.over; k++) step(s, EMPTY_INPUT);
      if (!s.over) return `${sc.name} 72000틱에도 안 끝남`;
    }, 14);
  });
});

describe('속성 — 튜토리얼(반례⑨ 가름)', () => {
  const LIMIT = 30000;
  it(`속성(${BIG ? 60 : 8}회) 판이 기다리는 키를 누르는 손 — 그 밖엔 아무 키나 섞어 눌러도 ${LIMIT}틱 안에 다 배운다`, () => {
    forAll(BIG ? 60 : 8, (g) => {
      const s = makeState({ seed: g.int(1 << 30), mode: 'training' }); s.weapon = g.pick(WEAPONS); s.waza = g.pick(WAZAS); startTraining(s);
      const rand = inputGens().rand;
      for (let k = 0; k < LIMIT && !s.over; k++) {
        const gd = trainingGuide(s);
        const need = gd?.waiting ? gd.need : null;
        step(s, need ? ({ ...EMPTY_INPUT, [need === 'any' ? 'attack' : need]: true }) as InputFrame : rand(s, g, k));
      }
      if (s.over !== 'cleared') return `${s.weapon}/${s.waza} ${LIMIT}틱에 걸음 ${s.training?.lesson}`;
    }, 21);
  });
  it(`속성(${BIG ? 60 : 8}회) 모든 키를 무작위로 섞어 누르는 손(가드 쥠 포함)도 ${LIMIT}틱 안에 다 배운다`, () => {
    forAll(BIG ? 60 : 8, (g) => {
      const s = makeState({ seed: g.int(1 << 30), mode: 'training' }); s.weapon = g.pick(WEAPONS); s.waza = g.pick(WAZAS); startTraining(s);
      const rand = inputGens().rand;
      for (let k = 0; k < LIMIT && !s.over; k++) step(s, rand(s, g, k));
      if (s.over !== 'cleared') return `${s.weapon}/${s.waza} ${LIMIT}틱에 걸음 ${s.training?.lesson} hold=${s.training?.hold}`;
    }, 22);
  });
});

describe('속성 — 묶음 3(깬 뒤 · 전환 뒤, bugs.md C11 · C12 · C13 · C14)', () => {
  it(`속성(${BIG ? 60 : 10}회) C11 깬 뒤엔 목숨 · hurt · lifeLost가 안 변한다 — 지시서 · 명물 · 집행기를 봇으로 깨고, 번개 · 화산탄 · 내려앉은 건물을 던져 넣으며 아무 키나 누른다`, () => {
    let wins = 0; let post = 0;
    forAll(BIG ? 60 : 10, (g) => {
      const d = g.pick(STAGES); const diff = g.pick([0, 1, 2] as const);
      const s = makeState({ seed: stageSeed(d.id) ^ g.int(1 << 20) });
      startStage(s, { id: d.id, diff, weapon: g.pick(WEAPONS), waza: g.pick(WAZAS), fromBoss: d.boss === 'executor' && g.bool(0.7) });
      const rand = inputGens().rand;
      let after = -1;
      for (let k = 0; k < 9000 && !s.over; k++) {
        const won = wonAlready(s);
        if (won && after < 0) { after = k; wins += 1; }
        if (won) {
          post += 1;
          // 남은 탄 — 곧 땅에 닿는 번개 · 화산탄, 몸 위에 내려앉은 건물. 무적도 걷는다
          s.player.invulnTicks = 0;
          if (g.bool(0.3)) s.entities.push({ kind: 'bolt', lane: 0, y: 1 + g.int(20), vy: -600, cueTicks: 0 });
          if (g.bool(0.3)) s.entities.push({ kind: 'rock', lane: 0, y: 1 + g.int(20), vy: -500, hp: 2 });
          if (g.bool(0.1) && !s.stack) s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('hard')], y: 1, vy: -300 });
        }
        const lives = s.lives;
        const ev = step(s, won ? (g.bool(0.5) ? ALL : rand(s, g, k)) : stageBot(s));
        if (won && (s.lives !== lives || ev.some((e) => e.kind === 'hurt' || e.kind === 'lifeLost'))) return `${d.id}-${diff} 깬 뒤 ${k - after}틱: 목숨 ${lives}→${s.lives}`;
      }
    }, 31);
    expect(wins).toBeGreaterThan(0);
    expect(post).toBeGreaterThan(0); // 깬 뒤 틱이 실제로 돌았다(빈 시험이 아니다)
  });

  it(`속성(${BIG ? 80 : 16}회) C12 용오름 세 타 동안 면역 건물 밑면은 안 친 판보다 높이 안 뜨고, 일반 건물은 뜬다(대조) — 1막은 점수가 낙하 중력을 올려 조금 낮아질 수는 있다`, () => {
    const kinds = ['act2', 'act2-tower', 'stage-3-B-0', 'stage-3-B-2', 'act1'];
    forAll(BIG ? 80 : 16, (g, i) => {
      const name = kinds[i % kinds.length];
      const s = SCNS.find((x) => x.name === name)!.make(g.int(1 << 30), g.pick(WEAPONS), 'baram');
      const rand = inputGens().rand;
      for (let k = 0; k < 900 && !s.over && !(s.stack && (name === 'act1' || s.stack.specialImmune) && s.stack.y > 0 && k > g.int(300)); k++) step(s, rand(s, g, k));
      if (!s.stack || s.over) return;
      if (name === 'act1') s.stack.specialImmune = true; // 아케이드 건물에 면역을 붙여 본다(종류 넷째)
      for (const immune of [true, false]) {
        const hitRun = structuredClone(s); const still = structuredClone(s);
        for (const x of [hitRun, still]) { x.stack!.specialImmune = immune; x.wazaGauge = WAZA_GAUGE.MAX; x.waza = 'baram'; x.player.invulnTicks = SPECIAL.IFRAMES; }
        let rose = false;
        for (let k = 0; k < 40; k++) {
          hitRun.hitstop = 0; still.hitstop = 0; // 필살 · 타격 히트스톱이 한쪽 시간만 세운다 — 걷어 두 판의 시간축을 맞춘다
          step(hitRun, inp({ special: k === 0 })); step(still, EMPTY_INPUT);
          if (!hitRun.stack || !still.stack) break;
          if (immune && hitRun.stack.y > still.stack.y + 1e-9) return `${name} 면역 건물이 ${k}틱에 ${still.stack.y} → ${hitRun.stack.y}`;
          if (hitRun.stack.y > still.stack.y) rose = true;
        }
        if (!immune && hitRun.stack && still.stack && !rose) return `${name} 일반 건물이 용오름에 안 떴다(대조 실패)`;
      }
    }, 32);
  });

  it(`속성(${BIG ? 120 : 30}회) C13 포효가 끊은 패턴의 드론 · 대포는 포효가 끝날 때 다 물러났다 — 달 · 본사 집행기를 티어 문턱 바로 밑에서 시작`, () => {
    let roars = 0;
    const pool = SCNS.filter((x) => x.name === 'act2-moon' || x.name.startsWith('boss-HQ'));
    forAll(BIG ? 120 : 30, (g, i) => {
      const sc = pool[i % pool.length];
      const s = sc.make(g.int(1 << 30), g.pick(WEAPONS), g.pick(WAZAS));
      const mem: RunMem = { roar: [] };
      const input = inputGens().bot;
      let primed = false;
      for (let k = 0; k < 2500 && !s.over; k++) {
        const b = s.boss;
        if (b && !primed) { // 집행기가 나온 틱에 티어 문턱 바로 밑으로(본사는 대본 끝에 나온다)
          primed = true;
          const hp0 = bossHp0(s);
          const tier2 = s.stage ? STAGE.EXEC_TIER2_DMG[s.stage.diff] : BOSS.TIER2_DMG;
          const edge = g.bool() || tier2 >= hp0 ? BOSS.TIER1_DMG : tier2; // 견습 집행기는 둘째 단계가 없다(999)
          b.tier = edge === BOSS.TIER1_DMG ? 0 : 1;
          b.dmg = Math.max(0, edge - 1 - g.int(4)); b.hp = Math.max(0, hp0 - b.dmg);
        }
        const a = snap(s);
        const ev = step(s, input(s, g, k));
        const why = checkTick(s, a, ev, mem);
        if (why) return `${sc.name} 틱 ${s.tick}: ${why}`;
        if (a.bossSt !== 'roar' && s.boss?.st === 'roar') roars += 1;
      }
    }, 34);
    expect(roars).toBeGreaterThan(0);
  });

  it(`속성(${BIG ? 120 : 24}회) C14 전환 바로 앞에서 낸 시간차 필살 — 도는 틱엔 모드 · 구역이 안 바뀌고, 벤 건물이 터진 뒤에 넘어간다(구역 경계 · 2막 문턱 · 버터바 끝 · 토코톤 순환)`, () => {
    let deferred = 0;
    const edges: [string, (s: GameState, g: Gen) => void][] = [
      ...ACT1.CHAPTER_BOUNDS.map((b, c): [string, (s: GameState, g: Gen) => void] => [`구역 ${c + 1}`, (s) => { s.chapter = c; s.score = Math.ceil(ACT1.UNLOCK_SCORE * b) - 1; }]),
      ['2막 문턱', (s) => { s.chapter = 3; s.score = ACT1.UNLOCK_SCORE - 1; }],
      ['버터바 끝', (s, g) => { enterBonus(s, 1 + g.int(4), 'act1'); s.bonus!.ticksLeft = BONUS.BANNER_TICKS + 1 + g.int(30); }],
      ['토코톤 순환', (s, g) => { s.mode = 'tokoton'; s.tick = TOKOTON.CHAPTER_CYCLE_TICKS - 1 - g.int(20); }],
    ];
    forAll(BIG ? 120 : 24, (g, i) => {
      const [name, set] = edges[i % edges.length];
      const s = makeState({ seed: g.int(1 << 30) }); s.weapon = g.pick(WEAPONS); s.waza = g.pick(['mukjul', 'dalmuri', 'nakgwan', 'baram'] as WazaId[]);
      set(s, g);
      s.stackSpawnCd = 9999;
      s.stack = makeStack({ variant: s.mode === 'bonus' ? 'butterbar' : 'building', theme: 'europe', floors: Array.from({ length: 4 + g.int(4) }, () => makeFloor(s.mode === 'bonus' ? 'butter' : 'weak')), y: 120 + g.int(200), vy: 0 });
      s.wazaGauge = WAZA_GAUGE.MAX;
      const mem: RunMem = { roar: [] };
      for (let k = 0; k < 400 && !s.over; k++) {
        const a = snap(s);
        const ev = step(s, k === 0 ? inp({ special: true }) : inputGens().rand(s, g, k));
        const why = checkTick(s, a, ev, mem);
        if (why) return `${name}/${s.waza} 틱 ${s.tick}: ${why}`;
        if (a.wazaRun && !s.wazaRun && (s.mode !== a.mode || ev.some((e) => e.kind === 'chapterUnlock'))) deferred += 1;
      }
    }, 33);
    expect(deferred).toBeGreaterThan(0); // 필살이 끝나는 틱에 미뤄 둔 전환이 실제로 일어났다(빈 시험이 아니다)
  });
});
