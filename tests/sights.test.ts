// 구역 명물(12판, config SIGHT) — 경계를 넘으면 명물 한 채가 먼저 내려오고, 깨야 다음 구역이 열린다.
import { describe, expect, it } from 'vitest';
import { advance, makeState } from '../src/core/sim';
import { destroyStack } from '../src/core/combat';
import { makeFloor, makeStack } from '../src/core/building';
import { spawnCueCd } from '../src/core/landmark';
import { EMPTY_INPUT, type GameState, type JuiceEvent } from '../src/core/types';
import { ACT1, JUICE, JUICE_SYS, SIGHT, WAZA_GAUGE } from '../src/config';
import { drawSight } from '../src/render/sightArt';
import { drawTwin } from '../src/render/sightTwins';
import { spawnSight } from '../src/core/spawner';

/** 구역 ch의 끝 — 다음 경계를 막 넘은 점수 */
function atBound(ch: number, sights: number | null = ch, seed = 5): GameState {
  const s = makeState({ seed });
  const bounds = [...ACT1.CHAPTER_BOUNDS, 1];
  s.chapter = ch;
  s.score = Math.ceil(ACT1.UNLOCK_SCORE * bounds[ch]);
  s.sights = sights;
  s.stackSpawnCd = 0;
  return s;
}
function run(s: GameState, ticks: number, until: (e: JuiceEvent) => boolean): JuiceEvent | undefined {
  for (let i = 0; i < ticks; i++) {
    advance(s, EMPTY_INPUT);
    const hit = s.events.find(until);
    s.events.length = 0;
    if (hit) return hit;
  }
  return undefined;
}

describe('구역 명물', () => {
  it('네 구역 모두: 명물 → 깨기 → 숨 고르기 → 다음 구역(4구역은 2막). 본 난수 줄은 안 건드린다', () => {
    for (let ch = 0; ch < 4; ch++) {
      const s = atBound(ch);
      const rng = s.rngState;
      expect(run(s, 5, (e) => e.kind === 'sight')).toMatchObject({ n: 0 });
      expect([SIGHT.ALL[ch], SIGHT.ALL[ch + 4]]).toContain(s.stack!.sight);
      expect([s.chapter, s.mode, s.stack!.floors.length, s.rngState]).toEqual([ch, 'act1', SIGHT.FLOORS[ch].length, rng]);

      const before = s.score;
      destroyStack(s);
      expect(s.score - before).toBeGreaterThan(SIGHT.PTS);
      expect(s.events.map((e) => e.kind)).toContain('sight');
      s.events.length = 0;
      for (let i = 0; i < SIGHT.SAVOR - 1; i++) { advance(s, EMPTY_INPUT); s.events.length = 0; }
      expect([s.chapter, s.mode, s.stack, spawnCueCd(s)]).toEqual([ch, 'act1', null, 0]);
      for (let i = 0; i < 5; i++) advance(s, EMPTY_INPUT);
      expect(ch < 3 ? s.chapter : s.mode).toBe(ch < 3 ? ch + 1 : 'act2');
    }
  });

  it('명물 · 대성당 · 마천루의 완파만 히트스톱이 길다. 0.3초는 안 넘는다', () => {
    const stop = (o: { sight?: (typeof SIGHT.ALL)[number]; variant?: 'building' | 'cathedral' | 'skyscraper' }): number => {
      const s = makeState();
      s.stack = makeStack({ variant: o.variant ?? 'building', theme: 'europe', floors: [makeFloor('weak')], vy: 0, y: 40 });
      if (o.sight) s.stack.sight = o.sight;
      s.stack.floors[0].segs[0].hp = 1;
      let max = 0;
      for (let i = 0; i < 40 && s.stack; i++) { advance(s, { ...EMPTY_INPUT, attack: i % 12 === 0 }); max = Math.max(max, s.hitstop); }
      expect(s.stack).toBeNull();
      return max;
    };
    const plain = stop({});
    expect(plain).toBe(JUICE.stackDestroy.hitstop);
    for (const o of [{ sight: 'mill' }, { variant: 'cathedral' }, { variant: 'skyscraper' }] as const) expect(stop(o)).toBe(plain + JUICE_SYS.GREAT_HITSTOP);
    expect((plain + JUICE_SYS.GREAT_HITSTOP) / 60).toBeLessThan(0.3);
  });

  it('명물 뒤 틈엔 덤 건물도 위험물도 안 나온다 — 시간차 필살이 전환을 미뤄도', () => {
    for (const ch of [1, 3]) for (const waza of ['mukjul', 'dalmuri', 'nakgwan', 'baram'] as const) for (let seed = 1; seed <= 20; seed++) {
      const s = atBound(ch, ch, seed);
      s.waza = waza;
      s.drops = 10; // 위험물이 나올 수 있는 때
      s.hazDrops = 10;
      run(s, 5, (e) => e.kind === 'sight');
      destroyStack(s);
      s.drops += 1;
      const at = waza === 'mukjul' ? 5 : 70;
      let i = 0;
      for (; i < 400 && s.chapter === ch && s.mode === 'act1'; i++) {
        if (i === at) s.wazaGauge = WAZA_GAUGE.MAX;
        advance(s, i === at ? { ...EMPTY_INPUT, special: true } : EMPTY_INPUT);
        s.events.length = 0;
        if (s.chapter === ch && s.mode === 'act1') expect([s.stack, s.entities.length]).toEqual([null, 0]);
      }
      expect(i).toBeLessThan(400);
    }
  });

  it('구역마다 두 명물이 반반쯤 온다 — 층은 같다', () => {
    for (let ch = 0; ch < 4; ch++) {
      let second = 0;
      for (let seed = 1; seed <= 400; seed++) {
        const s = atBound(ch, ch, seed);
        run(s, 5, (e) => e.kind === 'sight');
        expect(s.stack!.floors.map((f) => f.mat)).toEqual([...SIGHT.FLOORS[ch]]);
        if (s.stack!.sight === SIGHT.ALL[ch + 4]) second += 1;
      }
      expect(second).toBeGreaterThan(150);
      expect(second).toBeLessThan(250);
    }
  });

  it('하나만 본 구역에는 안 본 쪽이 온다', () => {
    for (let ch = 0; ch < 4; ch++) for (const [seen, want] of [[ch, ch + 4], [ch + 4, ch]]) for (let seed = 1; seed <= 20; seed++) {
      const s = atBound(ch, ch, seed);
      s.sightSeen = 1 << seen;
      run(s, 5, (e) => e.kind === 'sight');
      expect(s.stack!.sight).toBe(SIGHT.ALL[want]);
    }
  });

  it('명물이 없는 판(sights null)은 경계에서 바로 넘어간다', () => {
    const s = atBound(0, null);
    expect(run(s, 2, (e) => e.kind === 'chapterUnlock')).toBeDefined();
  });

  it('서 있던 건물은 마저 깨게 둔다 — 경계를 넘어도 사라지지 않는다', () => {
    const s = atBound(0);
    s.score = 0;
    for (let i = 0; i < 5; i++) advance(s, EMPTY_INPUT);
    const st = s.stack!;
    s.score = Math.ceil(ACT1.UNLOCK_SCORE * ACT1.CHAPTER_BOUNDS[0]);
    for (let i = 0; i < 10; i++) advance(s, EMPTY_INPUT);
    expect([s.stack === st, s.chapter]).toEqual([true, 0]);
  });
});

describe('명물 꼭대기 그림', () => {
  /** 그린 선의 가장 높은 자리(작을수록 높다) */
  function topOf(sight: 'crane' | 'wind' | 'wheel'): number {
    const s = atBound(3);
    spawnSight(s);
    s.stack!.sight = sight;
    let top = Infinity;
    const y = (_x: number, v: number): void => { top = Math.min(top, v); };
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, k) => (k === 'moveTo' || k === 'lineTo' ? y : t[k as string] ?? (() => undefined)),
      set: (t, k, v) => { t[k as string] = v; return true; },
    }) as unknown as CanvasRenderingContext2D;
    drawSight(ctx, s.stack!, 0);
    drawTwin(ctx, s.stack!, 0);
    return top + s.stack!.floors.reduce((n, f) => n + f.h, 0);
  }
  it('지붕 위로 팔과 꼭지가 선다 — 트러스 띠만으로는 이름값을 못 했다', () => {
    expect(topOf('crane')).toBeLessThan(-60);
  });
  it('강턱 시장 명물 둘도 지붕선 위로 제 꼭대기를 올린다 — 이 둘만 평평하게 잘려 보였다', () => {
    expect(topOf('wind')).toBeLessThan(-60);
    expect(topOf('wheel')).toBeLessThan(-30);
  });
});
