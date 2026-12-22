// 용접한 층(12판) — 가드로 깨는 단단한 층. 아케이드 1막 · CALM 뒤에만, 본 난수 줄은 읽기만 한다.
import { describe, expect, it } from 'vitest';
import { ARCADE_VARY, WAZA_GAUGE, WELD } from '../src/config';
import { makeFloor, makeStack } from '../src/core/building';
import { tryGuardBounce } from '../src/core/combat';
import { spawnAct1Building } from '../src/core/spawner';
import { advance, makeState } from '../src/core/sim';
import { EMPTY_INPUT, type GameState } from '../src/core/types';

/** 맨 아래가 용접한 층인 건물이 y에서 내려오는 판 */
function weldState(y: number): GameState {
  const s = makeState({ seed: 3 });
  const floors = [makeFloor('hard'), makeFloor('mid'), makeFloor('mid')];
  floors[0] = { ...floors[0], segs: [{ hp: WELD.HP, maxHp: WELD.HP }], weld: 2 };
  s.stack = makeStack({ variant: 'building', theme: 'europe', floors, y, vy: -300 });
  s.combo = 12;
  s.events.length = 0;
  return s;
}
const kinds = (s: GameState): string[] => s.events.map((e) => (e.kind === 'weld' ? `weld${e.n}` : e.kind));

describe('용접한 층', () => {
  it('지면 가드 두 번에 갈라지고, 콤보는 안 끊기며 게이지가 찬다', () => {
    const s = weldState(10);
    expect(tryGuardBounce(s, 'ground', 0)).toBe(true);
    expect(s.stack!.floors[0].segs[0].hp).toBe(WELD.HP - WELD.GUARD);
    expect(kinds(s)).toEqual(['guardBounce', 'weld1']);
    expect(s.combo).toBe(12);
    s.stack!.vy = -300;
    s.events.length = 0;
    const gauge = s.wazaGauge;
    tryGuardBounce(s, 'ground', 0);
    expect(kinds(s)).toEqual(['guardBounce', 'weld2', 'floorCollapse']);
    expect(s.stack!.floors.length).toBe(2);
    expect(s.wazaGauge).toBe(Math.min(WAZA_GAUGE.MAX, gauge + WELD.GAUGE));
  });

  it('공중 가드는 한 번에 가른다', () => {
    const s = weldState(150);
    s.player.y = 90;
    expect(tryGuardBounce(s, 'air', 90, 200)).toBe(true);
    expect(kinds(s)).toEqual(['guardAirBounce', 'weld2', 'floorCollapse']);
    expect(s.combo).toBe(12);
  });

  it('보통 층을 받은 지면 가드는 그대로 콤보를 끊는다', () => {
    const s = weldState(10);
    s.stack!.floors.shift();
    tryGuardBounce(s, 'ground', 0);
    expect(s.combo).toBe(0);
  });

  it('깔린 채 공격하면 용접한 층도 깨고 나온다 — 처음 보는 층 때문에 목숨을 더 잃지 않는다', () => {
    const s = weldState(0);
    s.player.pose = 'pinned';
    s.stack!.vy = 0;
    s.stack!.resting = true;
    const lives = s.lives;
    advance(s, { ...EMPTY_INPUT, attack: true });
    for (let i = 0; i < 4 && s.player.pose === 'pinned'; i++) advance(s, EMPTY_INPUT);
    expect(s.player.pose).not.toBe('pinned');
    expect(s.lives).toBe(lives);
    expect(s.stack!.floors.some((f) => f.weld)).toBe(false);
  });

  it('현관 · 지붕 · 금고 · 딸려 온 것 층이 아니고, CALM 전 · 토코톤엔 없다', () => {
    let seen = 0;
    for (let seed = 1; seed <= 1500; seed++) {
      const s = makeState({ seed });
      s.drops = ARCADE_VARY.CALM + seed;
      s.p = (seed % 100) / 100;
      const t = makeState({ seed });
      t.drops = 1;
      t.p = s.p;
      const u = makeState({ seed });
      u.drops = s.drops;
      u.p = s.p;
      u.mode = 'tokoton';
      for (const q of [s, t, u]) spawnAct1Building(q);
      for (const q of [t, u]) expect(q.stack!.floors.some((f) => f.weld)).toBe(false);
      const { floors } = s.stack!;
      floors.forEach((f, i) => {
        if (!f.weld) return;
        seen += 1;
        expect(i > 0 && i < floors.length - 1).toBe(true);
        expect(f.vault ?? f.guest).toBeUndefined();
        expect(f.segs[0].hp).toBe(WELD.HP);
      });
      expect(floors.filter((f) => f.weld).length).toBeLessThanOrEqual(1);
    }
    expect(seen).toBeGreaterThan(100);
  });

  it('본 난수 줄은 읽기만 한다 — 같은 시드에서 용접이 있든 없든 rngState가 같다', () => {
    const ends = new Set<number>();
    const has = new Set<boolean>();
    for (let i = 0; i < 60; i++) {
      const s = makeState({ seed: 77 });
      s.drops = ARCADE_VARY.CALM + i;
      s.p = 0.9;
      spawnAct1Building(s);
      ends.add(s.rngState);
      has.add(s.stack!.floors.some((f) => f.weld));
    }
    expect(has.size).toBe(2);
    expect(ends.size).toBe(1);
  });
});
