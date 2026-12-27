// 사고 경위서: 목숨을 잃는 사건(lifeLost)마다 원인(why)이 붙고, 결과 비고 줄이 그 원인 규칙을 고른다.
// 원인은 core 호출부가 넘긴다(hurtPlayer · loseLife 인자에 기본값이 없어 빠진 호출부는 타입 오류로 드러난다).
import { describe, expect, it } from 'vitest';
import { advance, makeState } from '../src/core/sim';
import { enterAct2Phase } from '../src/core/act2';
import { startStage, stageSeed } from '../src/core/stage';
import { STAGES } from '../src/core/stages';
import { EMPTY_INPUT, type GameState, type InputFrame, type LossWhy } from '../src/core/types';
import { GAMEOVER_QUIPS, isBanterRun, QUIP_LADDER, QUIP_RULES, pickQuip, type QuipCtx } from '../src/content/screens';
import { QUIP_STREAK_FROM } from '../src/config';
import { humanBot } from './stageBot';

/** 원인 전체 — 빠지면 satisfies 가 타입 오류를 낸다 */
const ALL = { crush: 1, pinTime: 1, pinZ: 1, pile: 1, bolt: 1, rock: 1, shot: 1, boss: 1, landmark: 1 } satisfies Record<LossWhy, 1>;
const WHYS = Object.keys(ALL) as LossWhy[];
/** `why:` 규칙이 없는 원인 — 집행기 판(shot · boss)은 `boss:` 규칙이 먼저 받고, 명물은 지시서 판(반려 사유가 따로)이다 */
const NO_LINE: readonly LossWhy[] = ['shot', 'boss', 'landmark'];

/** 결정적 엉성한 손 — 무작위로 누르고, 깔리면 가끔 공격 · 가끔 그냥 둔다(시간 초과 · Z 실패 · 진입이 다 나오게) */
function sloppy(seed: number): (s: GameState) => InputFrame {
  let x = seed >>> 0 || 1;
  const r = (): number => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 2 ** 32; };
  return () => {
    const v = r();
    return { ...EMPTY_INPUT, attack: v < 0.25, jump: v > 0.97, guard: v > 0.7 && v < 0.8 };
  };
}

/** 손 놓음 — 깔리면 그대로 둔다(시간 초과). zTap 이면 깔린 동안만 공격을 톡톡 누른다(단단한 층이면 Z 실패) */
const idle = (zTap = false) => (s: GameState): InputFrame => ({ ...EMPTY_INPUT, attack: zTap && s.player.pose === 'pinned' && s.tick % 10 === 0 });

function collect(s: GameState, policy: (s: GameState) => InputFrame, max = 60 * 60 * 4): JuiceWhy[] {
  const out: JuiceWhy[] = [];
  while (!s.over && s.tick < max) {
    advance(s, policy(s));
    for (const e of s.events) if (e.kind === 'lifeLost') out.push({ why: e.why, mode: s.mode });
    s.events.length = 0;
  }
  return out;
}
interface JuiceWhy { why: LossWhy | undefined; mode: string }

describe('lifeLost 원인(why)', () => {
  const seen: JuiceWhy[] = [];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    seen.push(...collect(makeState({ seed }), sloppy(seed)));
    seen.push(...collect(makeState({ seed: seed + 100 }), humanBot(30, 8)));
    for (const ph of ['cathedral', 'tower', 'bolt', 'rock', 'moon'] as const) {
      const s = makeState({ seed: seed * 7 });
      enterAct2Phase(s, ph);
      seen.push(...collect(s, seed % 2 ? sloppy(seed) : humanBot(30, 8)));
    }
  }
  for (const z of [false, true]) {
    seen.push(...collect(makeState({ seed: 9 }), idle(z)));
    for (const ph of ['tower', 'moon', 'rock'] as const) { // rock = 아무도 안 막는 화산탄(닿는 순간 누른 가드도 받아서 엉성한 손은 이제 안 맞는다)
      const s = makeState({ seed: 9 });
      enterAct2Phase(s, ph);
      seen.push(...collect(s, idle(z)));
    }
  }
  for (const d of STAGES) {
    for (const diff of [0, 2] as const) {
      const s = makeState({ seed: stageSeed(d.id) });
      startStage(s, { id: d.id, diff, weapon: 'sword', waza: 'tenchi' });
      seen.push(...collect(s, sloppy(diff + 1)));
      const t = makeState({ seed: stageSeed(d.id) });
      startStage(t, { id: d.id, diff, weapon: 'sword', waza: 'tenchi' });
      seen.push(...collect(t, idle(diff === 2)));
    }
  }

  it('모든 lifeLost 사건이 정해진 원인 하나를 가진다(아케이드 · 2막 · 지시서, 여러 시드)', () => {
    expect(seen.length).toBeGreaterThan(50);
    const bad = seen.filter((e) => !e.why || !WHYS.includes(e.why));
    expect(bad).toEqual([]);
  });

  it('봇이 원인 대부분을 실제로 낸다 — 호출부 배선이 살아 있다', () => {
    const got = new Set(seen.map((e) => e.why));
    expect([...got].sort(), JSON.stringify([...got])).toEqual(expect.arrayContaining(['crush', 'pinTime', 'pinZ', 'pile', 'bolt', 'rock', 'shot', 'boss', 'landmark'] as LossWhy[]));
  });
});

describe('사고 경위서 — 비고 줄이 원인 규칙을 고른다', () => {
  const base: QuipCtx = { score: 1000, hatBroke: false, chapter: 0, mode: 'act1', boss: false, streak: 0, seed: 0 };
  const linesOf = (why: LossWhy): readonly string[] | undefined => QUIP_RULES.find((r) => r.id === `why:${why}`)?.lines;

  it('쉬어 가는 판은 조언 대신 만담 — 금고 조언은 그대로', () => {
    const c: QuipCtx = { ...base, why: 'crush', banter: true };
    const lines = (id: string): readonly string[] => QUIP_RULES.find((r) => r.id === id)!.lines;
    expect(GAMEOVER_QUIPS).toContain(pickQuip(c, ''));
    expect(lines('tokoton')).toContain(pickQuip({ ...c, mode: 'tokoton' }, ''));
    expect(lines('vault')).toContain(pickQuip({ ...c, vault: true }, ''));
    expect([1, 29, 30, 31, 32, 33].map(isBanterRun)).toEqual([false, false, false, true, false, true]);
  });

  it('줄이 있는 원인마다 2줄 이상 · 줄 없는 원인은 NO_LINE 셋뿐', () => {
    for (const w of WHYS) {
      if (NO_LINE.includes(w)) expect(linesOf(w)).toBeUndefined();
      else expect(linesOf(w)!.length).toBeGreaterThanOrEqual(2);
    }
    // 360 카드 비고 칸은 21자 안팎이 한 줄이다(12-10 실측 tmp/loop6/why/fit.cjs, 글자 폭에 따라 21자도 접힌다) — 원인 줄은 21자 상한
    for (const w of WHYS) {
      for (const l of linesOf(w) ?? []) expect(l.length, l).toBeLessThanOrEqual(21);
    }
  });

  it('원인 규칙은 boss · zero · vault(금고 깔림) · weld(용접한 층, 12판) · lastFloor(마지막 한 층, 9판) 뒤, 일반 규칙(hat · tokoton · act2 · deep) 앞이다', () => {
    const ids = QUIP_RULES.map((r) => r.id);
    const first = ids.findIndex((id) => id.startsWith('why:'));
    const last = ids.length - 1 - [...ids].reverse().findIndex((id) => id.startsWith('why:'));
    expect(ids.slice(0, first)).toEqual(['boss:shot', 'boss:boss', 'boss:bolt', 'boss', 'zero', 'vault', 'weld', 'lastFloor']);
    expect(ids.slice(last + 1)).toEqual(['hat', 'tokoton', 'act2', 'deep']);
  });

  it('원인이 있으면 그 원인 줄을 고른다 — 안전모 · 야근 · 2막 · 높은 구역보다 먼저', () => {
    for (const w of WHYS.filter((x) => !NO_LINE.includes(x))) {
      for (const o of [{}, { hatBroke: true }, { mode: 'tokoton' as const }, { mode: 'act2' as const }, { chapter: 3 }]) {
        for (const seed of [0, 1, 2, 7]) expect(linesOf(w)).toContain(pickQuip({ ...base, ...o, why: w, seed }, ''));
      }
    }
  });

  it('집행기 앞에서 지면 무엇에 졌는지와 어떻게 넘는지를 말한다. 조언을 다 본 사람의 쉬는 판은 농담', () => {
    const at = (id: string) => QUIP_RULES.find((r) => r.id === id)!.lines;
    for (const why of ['shot', 'boss', 'bolt'] as const) {
      expect(at(`boss:${why}`)).toContain(pickQuip({ ...base, boss: true, mode: 'act2', why }, ''));
      expect(at('boss')).toContain(pickQuip({ ...base, boss: true, mode: 'act2', why, banter: true }, ''));
      for (const l of at(`boss:${why}`)) expect(l.length, l).toBeLessThanOrEqual(21);
    }
  });

  it('0점 · 연속 사망 사다리는 원인보다 이긴다', () => {
    const zero = QUIP_RULES.find((r) => r.id === 'zero')!.lines;
    expect(zero).toContain(pickQuip({ ...base, score: 0, why: 'crush' }, ''));
    expect(pickQuip({ ...base, streak: QUIP_STREAK_FROM, why: 'crush' }, '')).toBe(QUIP_LADDER[0]);
  });

  it('금고 낀 건물에 깔려 끝나면(crush · pinTime · pinZ) 금고 줄 — 금고가 없거나 다른 원인이면 원인 줄(9판)', () => {
    const vault = QUIP_RULES.find((r) => r.id === 'vault')!.lines;
    for (const w of ['crush', 'pinTime', 'pinZ'] as const) {
      for (const seed of [0, 1, 2, 7]) {
        expect(vault).toContain(pickQuip({ ...base, why: w, vault: true, seed }, ''));
        expect(linesOf(w)).toContain(pickQuip({ ...base, why: w, vault: false, seed }, ''));
      }
    }
    expect(linesOf('bolt')).toContain(pickQuip({ ...base, why: 'bolt', vault: true }, ''));
  });

  it('마지막 한 층에 깔려 끝나면(crush) 깔림 유예를 알려 주는 줄 — 금고가 먼저, pinTime · pinZ는 원인 줄(9판)', () => {
    const last = QUIP_RULES.find((r) => r.id === 'lastFloor')!.lines;
    const vault = QUIP_RULES.find((r) => r.id === 'vault')!.lines;
    for (const seed of [0, 1, 2, 7]) {
      expect(last).toContain(pickQuip({ ...base, why: 'crush', lastFloor: true, seed }, ''));
      expect(vault).toContain(pickQuip({ ...base, why: 'crush', lastFloor: true, vault: true, seed }, ''));
      expect(linesOf('pinTime')).toContain(pickQuip({ ...base, why: 'pinTime', lastFloor: true, seed }, ''));
    }
  });

  it('같은 원인 연속이어도 직전 줄은 안 쓴다', () => {
    for (const w of WHYS.filter((x) => !NO_LINE.includes(x))) {
      const a = pickQuip({ ...base, why: w }, '');
      expect(pickQuip({ ...base, why: w }, a)).not.toBe(a);
    }
  });
});
