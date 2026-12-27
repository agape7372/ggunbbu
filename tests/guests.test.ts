// 딸려 온 것(12판) — 아케이드 1막 약재 층에 붙어 오는 볼거리. 판정 · 점수 · 본 난수 줄을 안 건드린다.
import { describe, expect, it, vi } from 'vitest';
import { GUEST } from '../src/config';
import { advance, makeState } from '../src/core/sim';
import { spawnAct1Building } from '../src/core/spawner';
import { EMPTY_INPUT, type GameState } from '../src/core/types';
import { DEFAULT_SAVE, loadSave } from '../src/storage';
import { userBot } from './stageBot';

function spawnMany(setup: (s: GameState) => void, n = 4000): { seen: Map<string, number>; count: number } {
  const seen = new Map<string, number>();
  let count = 0;
  const s = makeState({ seed: 11 });
  setup(s);
  const from = s.drops;
  for (let i = 0; i < n; i++) {
    if (from) s.drops = from + i;
    s.p = (i % 100) / 100;
    s.chapter = i % 4;
    spawnAct1Building(s);
    const floors = s.stack!.floors;
    const has = floors.filter((f) => f.guest);
    expect(has.length).toBeLessThanOrEqual(1);
    for (const f of has) {
      const k = floors.indexOf(f);
      expect(f.mat).toBe('weak');
      expect(f.vault).toBeFalsy();
      expect(k > 0 && k < floors.length - 1).toBe(true);
      expect(GUEST.BY[s.stack!.theme].some(([id]) => id === f.guest)).toBe(true);
      seen.set(f.guest!, (seen.get(f.guest!) ?? 0) + 1);
      count += 1;
    }
    s.stack = null;
  }
  return { seen, count };
}

describe('딸려 온 것', () => {
  it('빈 벽이 있는 약재 층에 하나까지, 그 구역 것만 · 스물네 가지가 다 나온다', () => {
    const { seen, count } = spawnMany((s) => { s.drops = 1; });
    expect(count / 4000).toBeGreaterThan(GUEST.RATE * 0.5); // 약재 층이 없는 건물은 비운다
    expect(count / 4000).toBeLessThan(GUEST.RATE * 1.2);
    expect([...seen.keys()].sort()).toEqual([...GUEST.ORDER].sort());
  });

  it('첫 건물 · 지시서엔 없고 야근엔 있다', () => {
    expect(spawnMany(() => {}, 200).count).toBe(0);
    const inMode = (mode: 'stage' | 'tokoton'): number => spawnMany((s) => { s.drops = 1; s.mode = mode; }, 500).count;
    expect(inMode('stage')).toBe(0);
    expect(inMode('tokoton')).toBeGreaterThan(0);
  });

  it('본 난수 줄을 안 돌린다 — drops 0(안 나옴)과 1(나옴)이 같은 건물 · 같은 rngState', () => {
    let withGuest = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const [a, b] = [0, 1].map((drops) => {
        const s = makeState({ seed });
        s.drops = drops;
        spawnAct1Building(s);
        return s;
      });
      withGuest += b.stack!.floors.some((f) => f.guest) ? 1 : 0;
      expect(b.rngState).toBe(a.rngState);
      expect(b.stack!.floors.map((f) => f.mat)).toEqual(a.stack!.floors.map((f) => f.mat));
    }
    expect(withGuest).toBeGreaterThan(20);
  });

  it('붙은 층이 깨지는 틱에 이벤트가 한 번, 층 높이와 함께 나온다', () => {
    let hung = 0;
    let got = 0;
    for (const seed of [7919, 15838]) {
      const bot = userBot(11, 7, { J: 5, seed: 3 });
      const s = makeState({ seed });
      let last: object | null = null;
      for (let t = 0; t < 60 * 180 && s.mode === 'act1'; t++) {
        s.lives = 3;
        advance(s, bot(s) ?? EMPTY_INPUT);
        const f = s.stack?.floors.find((x) => x.guest) ?? null;
        if (f && f !== last) { hung += 1; last = f; }
        for (const e of s.events) {
          if (e.kind !== 'guest') continue;
          got += 1;
          expect(GUEST.ORDER).toContain(e.guest);
          expect(e.y).toBeGreaterThan(0);
        }
        s.events.length = 0; // 이벤트는 쓰는 쪽이 비운다
      }
    }
    expect(hung).toBeGreaterThan(5);
    expect(got).toBeGreaterThan(5);
    expect(got).toBeLessThanOrEqual(hung);
  });

  it('저장 비트: 본 것은 남고, 깨진 값은 받아들일 범위로 돌아온다', () => {
    const load = (guests: unknown): number => {
      vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ ...DEFAULT_SAVE, guests }), setItem: () => {}, removeItem: () => {} });
      return loadSave().guests;
    };
    const full = 2 ** GUEST.ORDER.length - 1;
    expect(load(0b101)).toBe(0b101);
    expect(load(full)).toBe(full);
    for (const bad of [-1, 'x', null, 1e9]) {
      expect(load(bad)).toBeGreaterThanOrEqual(0);
      expect(load(bad)).toBeLessThanOrEqual(full);
    }
    vi.unstubAllGlobals();
  });
});
