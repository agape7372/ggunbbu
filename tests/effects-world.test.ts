// BL-09 — 파티클은 월드 좌표로 저장하고 그릴 때 카메라를 한 번 더한다.
// 스폰 시점 카메라를 구워 넣으면 점프 정점에서 터진 파편이 월드에 안 붙고 화면에 붙어 따라온다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VIEW } from '../src/config';
import { makeState } from '../src/core/sim';
import type { GameState } from '../src/core/types';
import {
  drawBackEffects, drawEffects, resetEffects, spawnBossBreak, spawnFloorShatter, spawnFromEvent, tickEffects, updateEffects,
} from '../src/render/effects';

/** 그린 점들의 y를 모으는 기록용 ctx — arc/moveTo/translate 좌표만 본다. */
function recorder(): { ctx: CanvasRenderingContext2D; ys: number[]; shifts: number[] } {
  const ys: number[] = [];
  const shifts: number[] = [];
  const target: Record<string, unknown> = {
    arc: (_x: number, y: number) => ys.push(y),
    moveTo: (_x: number, y: number) => ys.push(y),
    translate: (_x: number, y: number) => shifts.push(y),
  };
  const ctx = new Proxy(target, {
    get: (t, k: string) => t[k] ?? (() => undefined),
    set: (t, k: string, v) => { t[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, ys, shifts };
}

function state(): GameState {
  const s = makeState();
  s.stack = null;
  return s;
}

beforeEach(() => resetEffects());

describe('파티클 월드 좌표', () => {
  it('같은 이벤트를 cam만 달리 그리면 y가 정확히 cam만큼 밀린다', () => {
    const s = state();
    spawnFromEvent(s, { kind: 'boltStrike', lane: 0 });
    const a = recorder();
    drawEffects(a.ctx, 0);
    const b = recorder();
    drawEffects(b.ctx, 120);
    expect(a.ys.length).toBeGreaterThan(5);
    expect(b.ys).toHaveLength(a.ys.length);
    a.ys.forEach((y, i) => expect(b.ys[i] - y).toBeCloseTo(120));
  });

  it('스폰 뒤 카메라가 움직여도 파티클의 저장 좌표는 그대로다 — 그릴 때만 카메라를 탄다', () => {
    const s = state();
    s.player.y = 400;
    spawnFromEvent(s, { kind: 'stackDestroy', n: 4 });
    updateEffects(0);                     // 시간만 흘려도 좌표 적분에 cam이 끼어들지 않는다
    const a = recorder();
    drawEffects(a.ctx, 150);
    const first = a.ys.slice();
    const b = recorder();
    drawEffects(b.ctx, 20);               // 카메라가 내려온 뒤
    b.ys.forEach((y, i) => expect(first[i] - y).toBeCloseTo(130));
  });

  // 여덟 덩이가 허리 높이에 한 줄로 떠 있다 그 자리에서 오그라들어 날씨 구름으로 보였다(12-27)
  it('완파 먼지: 땅에서 터지면 끝에 땅으로 가라앉고, 공중에서 터지면 떠 있지 않고 일찍 사라진다', () => {
    const clouds = (airborne: number, after: number): number[] => {
      resetEffects();
      const s = state();
      s.player.y = airborne;
      spawnFromEvent(s, { kind: 'stackDestroy', n: 4 });
      for (let t = 0; t < after; t += 1 / 60) updateEffects(1 / 60);
      const tops: number[] = [];
      const { ctx } = recorder();
      (ctx as unknown as Record<string, unknown>).ellipse = (_x: number, y: number, _rx: number, ry: number) => tops.push(VIEW.GROUND_Y - (y - ry));
      drawBackEffects(ctx);
      return tops;
    };
    expect(Math.max(...clouds(0, 0.3))).toBeGreaterThan(25); // 막 터졌을 땐 부풀어 있다
    const late = clouds(0, 0.72);
    expect(late.length).toBeGreaterThan(0);
    expect(Math.max(...late)).toBeLessThan(30);
    expect(clouds(300, 0.72)).toHaveLength(0);
  });

  it('필살은 effects가 그리지 않는다 — 판 위 필살 그림은 wazaShow가 맡는다(화면 고정 파티클도 없다)', () => {
    spawnFromEvent(state(), { kind: 'special', lane: 0 });
    const a = recorder();
    drawEffects(a.ctx, 0);
    expect(a.ys).toHaveLength(0);
  });
  it('보급 상자도 월드 좌표 — 그릴 때 한 번 카메라 이동(translate)이 걸린다', () => {
    const s = state();
    spawnFromEvent(s, { kind: 'supply', item: 'hat', y: 100 });
    const r = recorder();
    drawEffects(r.ctx, 90);
    expect(r.shifts).toContain(90);
  });

  it('착지 먼지: 플레이어 착지(레인 없음)만 4알, 화산탄 착지(레인 있음)는 더미가 보여 준다', () => {
    const s = state();
    spawnFromEvent(s, { kind: 'land', lane: 0 });
    const rock = recorder();
    drawEffects(rock.ctx, 0);
    expect(rock.ys).toHaveLength(0);
    spawnFromEvent(s, { kind: 'land' });
    const mine = recorder();
    drawEffects(mine.ctx, 0);
    expect(mine.ys).toHaveLength(4);
  });

  it('입장 BREAK 파편은 좌·중·우 세 덩이', () => {
    spawnBossBreak(VIEW.W / 2, 300);
    const r = recorder();
    drawEffects(r.ctx, 0);
    expect(r.ys.length).toBeGreaterThanOrEqual(9);
  });
});

describe('격파 배속(slow) — 파티클만 느리다', () => {
  it('같은 시간을 slow 0.2로 흘리면 파티클이 덜 움직인다', () => {
    const s = state();
    const advance = (slow: number): number => {
      resetEffects();
      spawnFromEvent(s, { kind: 'boltStrike', lane: 0 });
      for (let i = 0; i < 6; i++) updateEffects((1 / 60) * slow);
      const r = recorder();
      drawEffects(r.ctx, 0);
      return Math.min(...r.ys);
    };
    const fast = advance(1);
    const slow = advance(0.2);
    expect(slow).toBeGreaterThan(fast); // 위로 덜 올라갔다(화면 y는 위가 작다)
  });

  it('tickEffects(slow)는 호출 형태만 검증 — 던지지 않는다', () => {
    expect(() => tickEffects(0.2)).not.toThrow();
    expect(() => tickEffects()).not.toThrow();
  });
});

describe('층 조각 — 땅 판정', () => {
  // 조각 경로는 캔버스가 있어야 탄다 — 아무 일도 안 하는 가짜 캔버스로 굽는다
  const noop = (): CanvasRenderingContext2D =>
    new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D;
  const fakeCanvas = (): HTMLCanvasElement => ({ width: 0, height: 0, getContext: noop }) as unknown as HTMLCanvasElement;
  /** 살아 있는 층 조각 수 = drawBackEffects가 부른 drawImage 수 */
  const countFrags = (where?: 'behind' | 'front'): number => {
    let n = 0;
    const ctx = new Proxy({}, {
      get: (_t, k) => (k === 'drawImage' ? () => { n += 1; } : () => undefined),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    drawBackEffects(ctx, where);
    return n;
  };
  afterEach(() => vi.unstubAllGlobals());

  it('땅에 붙은 층(깔림 탈출)을 부숴도 위로 뜨는 조각은 바로 부서지지 않는다', () => {
    vi.stubGlobal('document', { createElement: fakeCanvas });
    spawnFloorShatter(fakeCanvas(), VIEW.LANE_X[0] - VIEW.LANE_W / 2, VIEW.GROUND_Y - VIEW.FLOOR_H, VIEW.LANE_W, VIEW.FLOOR_H);
    const born = countFrags();
    for (let i = 0; i < 15; i++) updateEffects(1 / 60); // 0.25초
    expect(born).toBeGreaterThan(0);
    expect(countFrags()).toBe(born);
  });

  it('공중에서 터진 조각은 떨어지다 말고 줄어들지 않는다 — 줄기 시작하는 것은 땅에 닿은 뒤다', () => {
    vi.stubGlobal('document', { createElement: fakeCanvas });
    resetEffects();
    spawnFloorShatter(fakeCanvas(), VIEW.LANE_X[0] - VIEW.LANE_W / 2, VIEW.GROUND_Y - 420, VIEW.LANE_W, VIEW.FLOOR_H);
    const shrunkAt: number[] = [];
    let y = 0;
    const ctx = new Proxy({}, {
      get: (_t, k) => (k === 'translate' ? (_x: number, v: number) => { y = v; }
        : k === 'scale' ? () => shrunkAt.push(y) : () => undefined),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    for (let i = 0; i < 240; i++) { updateEffects(1 / 60); drawBackEffects(ctx); }
    expect(shrunkAt.length).toBeGreaterThan(5);
    expect(Math.min(...shrunkAt), '공중에서 줄었다').toBeGreaterThan(VIEW.GROUND_Y - 70);
    expect(countFrags(), '땅에 닿으면 사라진다').toBe(0);
  });

  it('터지는 순간엔 건물 앞, 곧 하나둘 건물 뒤로 넘어가 다음에 벨 밑면을 비운다', () => {
    vi.stubGlobal('document', { createElement: fakeCanvas });
    resetEffects();
    spawnFloorShatter(fakeCanvas(), VIEW.LANE_X[0] - VIEW.LANE_W / 2, 200, VIEW.LANE_W, VIEW.FLOOR_H);
    const born = countFrags('front');
    expect(born).toBeGreaterThan(3);
    expect(countFrags('behind')).toBe(0);
    let left = born;
    let steps = 0;
    for (let i = 0; i < 15; i++) {
      updateEffects(1 / 60);
      const now = countFrags('front');
      expect(now + countFrags('behind'), '두 겹을 합치면 전부').toBe(countFrags());
      if (now < left) steps++;
      left = now;
    }
    expect(left).toBe(0);
    expect(steps, '한꺼번에 사라지지 않는다').toBeGreaterThan(2);
  });
});
