// 아케이드 구역 위험물(7판 나1) — 건물 사이에 하나가 먼저 온다: 2구역 기와 · 3구역 번개 · 4구역 둘 다.
// 2구역부터인 이유: 구역마다 새로 만나는 것을 하나씩 두는데, 사용자 대역 판은 대부분 2구역에서 끝난다(끝 구역 평균 1.74)
import { describe, expect, it } from 'vitest';
import { ACT1, ARCADE_HAZARD, ARCADE_VARY, STACK } from '../src/config';
import { advance, makeState } from '../src/core/sim';
import { spawnAct1Building, spawnHazard } from '../src/core/spawner';
import { EMPTY_INPUT, type GameState } from '../src/core/types';

const GUARD = { ...EMPTY_INPUT, guard: true };

/** 구역 ch 안 0.96 자리의 진행 */
function nearEnd(ch: number): number {
  const at = [0, ...ACT1.CHAPTER_BOUNDS, 1];
  return at[ch] + (at[ch + 1] - at[ch]) * 0.96;
}

/** 아케이드 1막 · 구역 ch의 끝 무렵 · CALM 뒤 · 건물 없음 */
function zone(ch: number, drops: number = ARCADE_VARY.CALM, seed = 7): GameState {
  const s = makeState({ seed });
  const p = nearEnd(ch);
  s.score = Math.ceil(ACT1.UNLOCK_SCORE * p);
  s.p = p;
  s.chapter = ch;
  s.drops = drops;
  s.stack = null;
  s.entities = [];
  return s;
}

const rocks = (s: GameState) => s.entities.filter((e) => e.kind === 'rock').length;
const bolts = (s: GameState) => s.entities.filter((e) => e.kind === 'bolt').length;

/** 구역 ch에서 kind가 뽑히는 첫 drops의 판(시드 고정 · 결정적) */
function hazardAt(ch: number, kind: 'rock' | 'bolt'): GameState {
  for (let d = ARCADE_VARY.CALM; d < 2000; d++) {
    const t = zone(ch, d);
    spawnHazard(t);
    if ((kind === 'rock' ? rocks(t) : bolts(t)) > 0) return zone(ch, d);
  }
  throw new Error(`${kind}가 안 뽑힌다`);
}

describe('위험물 확률표', () => {
  it('구역 얼굴: 1 없음 · 2 기와만 · 3 번개만 · 4 둘 다', () => {
    const [c1, c2, c3, c4] = ARCADE_HAZARD.RATE;
    expect(c1.rock[1] + c1.bolt[1]).toBe(0);
    expect(c2.rock[0]).toBeGreaterThan(0);
    expect(c2.bolt[1]).toBe(0);
    expect(c3.rock[1]).toBe(0);
    expect(c3.bolt[0]).toBeGreaterThan(0);
    expect(Math.min(c4.rock[0], c4.bolt[0])).toBeGreaterThan(0);
    for (const c of ARCADE_HAZARD.RATE) expect(c.rock[1] + c.bolt[1]).toBeLessThanOrEqual(1);
  });

  it('뽑힌 빈도가 표 끝값을 따르고, 건물 사이엔 하나뿐이다(구역마다 3000번)', () => {
    for (let ch = 0; ch < 4; ch++) {
      let r = 0, b = 0;
      const N = 3000;
      for (let i = 0; i < N; i++) {
        const s = zone(ch, ARCADE_VARY.CALM + i, i);
        spawnHazard(s);
        expect(rocks(s) > 0 && bolts(s) > 0).toBe(false);
        if (rocks(s) > 0) r += 1;
        if (bolts(s) > 0) b += 1;
      }
      const at = (x: readonly [number, number]) => x[0] + (x[1] - x[0]) * 0.96; // nearEnd의 자리
      expect(Math.abs(r / N - at(ARCADE_HAZARD.RATE[ch].rock))).toBeLessThan(0.03);
      expect(Math.abs(b / N - at(ARCADE_HAZARD.RATE[ch].bolt))).toBeLessThan(0.03);
    }
  });

  it('본 난수 줄은 그대로 — 위험물이 나오든 말든 건물 · 변종이 같은 차례로 나온다', () => {
    const a = zone(3), b = zone(3);
    b.mode = 'tokoton'; // 토코톤엔 위험물이 없다 — 나머지는 같다
    let seen = 0;
    for (let i = 0; i < 200; i++) {
      for (const s of [a, b]) { s.stack = null; s.entities = []; s.drops += 1; spawnHazard(s); spawnAct1Building(s); }
      seen += a.entities.length;
      expect(b.entities.length).toBe(0);
      expect(a.rngState).toBe(b.rngState);
      // 금고 층(9판) · 용접한 층(12판)은 아케이드에만 낀다 — 그 층만 강재로 바뀌고 나머지 층은 같다(tests/vault.test.ts · weld.test.ts)
      const bm = b.stack!.floors.map((f) => f.mat);
      expect(a.stack!.floors.map((f, k) => (f.vault || f.weld ? bm[k] : f.mat))).toEqual(bm);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('CALM 전 · 특별작전 · 토코톤엔 없다', () => {
    for (let i = 0; i < 300; i++) {
      const early = zone(3, ARCADE_VARY.CALM - 1, i);
      const ops = zone(3, ARCADE_VARY.CALM + i, i); ops.gimmick = 'glass';
      const toko = zone(3, ARCADE_VARY.CALM + i, i); toko.mode = 'tokoton';
      for (const s of [early, ops, toko]) { spawnHazard(s); expect(s.entities.length).toBe(0); }
    }
  });
});

describe('위험물이 판에 있을 때', () => {
  for (const [ch, kind] of [[1, 'rock'], [2, 'bolt']] as const) {
    it(`${ch + 1}구역 ${kind === 'rock' ? '기와' : '번개'}는 건물 사이 첫 틱에 오고, 있는 동안 다음 건물 대기가 안 줄어든다(▼ 예고는 그 뒤)`, () => {
      const s = hazardAt(ch, kind);
      s.stackSpawnCd = STACK.RESPAWN_TICKS;
      advance(s, EMPTY_INPUT);
      expect(s.entities.length).toBeGreaterThan(0);
      let n = 0;
      while (s.entities.length > 0 && n < 600) {
        expect(s.stack).toBeNull();
        expect(s.stackSpawnCd).toBe(STACK.RESPAWN_TICKS);
        advance(s, GUARD);
        n += 1;
      }
      expect(s.entities.length).toBe(0);
      advance(s, EMPTY_INPUT); advance(s, EMPTY_INPUT);
      expect(s.stackSpawnCd).toBeLessThan(STACK.RESPAWN_TICKS); // 끝나면 센다
      spawnHazard(s);
      expect(s.entities.length).toBe(0); // 같은 건물 사이엔 다시 안 뽑는다
    });
  }

  it('위험물이 남아 있으면 구역 전환을 미룬다 — 끝나면 넘어간다', () => {
    const s = hazardAt(2, 'bolt');
    s.stackSpawnCd = STACK.RESPAWN_TICKS;
    advance(s, EMPTY_INPUT);
    expect(bolts(s)).toBeGreaterThan(0);
    s.score = Math.ceil(ACT1.UNLOCK_SCORE * ACT1.CHAPTER_BOUNDS[2]); // 4구역 경계
    advance(s, EMPTY_INPUT);
    expect(s.chapter).toBe(2);
    for (let i = 0; i < 600 && bolts(s) > 0; i++) advance(s, EMPTY_INPUT);
    for (let i = 0; i < 5 && s.chapter === 2; i++) advance(s, EMPTY_INPUT);
    expect(s.chapter).toBe(3);
  });

  it('1막 기와는 가드로 받으면 다치지 않고 더미로 안 쌓인다', () => {
    const s = hazardAt(1, 'rock');
    spawnHazard(s);
    expect(rocks(s)).toBe(ARCADE_HAZARD.ROCKS);
    const lives = s.lives;
    for (let i = 0; i < 600 && rocks(s) > 0; i++) advance(s, GUARD);
    expect(rocks(s)).toBe(0);
    expect(s.groundRocks).toBe(0);
    expect(s.lives).toBe(lives);
  });
});
