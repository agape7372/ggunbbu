import { describe, expect, it } from 'vitest';
import { VIEW } from '../src/config';
import { drawSceneLive, paintSceneTiers, scareFlock, sceneTheme, sunAt } from '../src/render/scenery';
import { drawFeastScene } from '../src/render/feastScene';
import { drawHomeProp } from '../src/render/homeProps';
import { drawRuinScene } from '../src/render/ruinScene';
import { drawSeason, seasonOf } from '../src/render/seasonScene';

function fakeCtx(): { ctx: CanvasRenderingContext2D; calls: string[]; ops: string[] } {
  const calls: string[] = [];
  const ops: string[] = [];
  const target: Record<string, unknown> = {};
  const ctx = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => { calls.push(k); void a; }),
    set: (t, k: string, v) => { if (k === 'globalCompositeOperation') ops.push(String(v)); t[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, ops };
}

describe('판 원경(scenery)', () => {
  it('1막 구역 넷만 그린다 — 2막 · 버터바 · 집행기 배경은 건드리지 않는다', () => {
    expect(sceneTheme('bg-europe')).toBe('europe');
    expect(sceneTheme('bg-modern')).toBe('modern');
    for (const k of ['bg-act2', 'bg-bonus', 'bg-executor']) {
      expect(sceneTheme(k)).toBeNull();
      const { ctx, calls } = fakeCtx();
      paintSceneTiers(ctx, k, 360, 560);
      drawSceneLive(ctx, { key: k, tick: 100, p: 0.3, night: false });
      expect(calls).toEqual([]);
    }
  });

  it('해는 진행도를 따라 왼쪽에서 오른쪽으로 건너고 한낮에 가장 높다(필드 안)', () => {
    const [x0, y0] = sunAt(0);
    const [xm, ym] = sunAt(0.5);
    const [x1, y1] = sunAt(1);
    expect(x0).toBeLessThan(xm);
    expect(xm).toBeLessThan(x1);
    expect(ym).toBeLessThan(y0);
    expect(ym).toBeLessThan(y1);
    for (const [x, y] of [sunAt(-1), sunAt(0), sunAt(0.5), sunAt(1), sunAt(9)]) {
      expect(x - 30).toBeGreaterThanOrEqual(0);
      expect(x + 30).toBeLessThanOrEqual(VIEW.W);
      expect(y - 30).toBeGreaterThan(VIEW.FIELD_TOP);
    }
  });

  it('두 단은 곱하기로 한 번씩 칠한다(면 둘 · 선 없음)', () => {
    for (const t of ['europe', 'asia', 'eastasia', 'modern']) {
      const { ctx, calls, ops } = fakeCtx();
      paintSceneTiers(ctx, `bg-${t}`, 360, 560);
      expect(ops).toContain('multiply');
      expect(calls.filter((c) => c === 'fill')).toHaveLength(2);
      expect(calls).not.toContain('stroke');
    }
  });

  it('살아 있는 것은 어느 틱에도 그려지고, 야간엔 해를 그리지 않는다', () => {
    for (const t of ['europe', 'asia', 'eastasia', 'modern']) {
      for (const tick of [0, 300, 1499, 1500, 99999]) {
        const day = fakeCtx();
        drawSceneLive(day.ctx, { key: `bg-${t}`, tick, p: 0.4, night: false });
        expect(day.ops[0]).toBe('multiply');
        const night = fakeCtx();
        drawSceneLive(night.ctx, { key: `bg-${t}`, tick, p: 0.4, night: true });
        expect(night.ops).not.toContain('multiply');
      }
    }
  });

  it('야근은 해 대신 달과 별이 뜨고, 흐리면 둘 다 가린다', () => {
    const late = (overcast: boolean): string[] => {
      const { ctx, calls } = fakeCtx();
      drawSceneLive(ctx, { key: 'bg-eastasia', tick: 300, p: 0.4, night: false, late: true, overcast });
      return calls;
    };
    const moons = (calls: string[]): number => calls.filter((c) => c === 'arc').length;
    expect([moons(late(false)), moons(late(true))]).toEqual([1, 0]);
  });
});

it('필살에 놀란 새 떼는 위로 흩어지고, 다음에 지나가는 떼는 멀쩡하다', () => {
  const birds = (tick: number): number[][] => {
    const { ctx } = fakeCtx();
    const at: number[][] = [];
    (ctx as unknown as { moveTo(x: number, y: number): void }).moveTo = (x, y) => { at.push([x, y]); };
    drawSceneLive(ctx, { key: 'bg-modern', tick, p: 0.3, night: true });
    return at.slice(-5);
  };
  const [calm, calmNext] = [birds(340), birds(1500 + 340)];
  scareFlock(300);
  const fled = birds(340);
  fled.forEach((b, i) => expect(b[1]).toBeLessThan(calm[i][1] - 20));
  expect(Math.abs(fled[0][0] - fled[4][0])).toBeGreaterThan(Math.abs(calm[0][0] - calm[4][0]) + 50);
  expect(birds(1500 + 340)).toEqual(calmNext);
});

it('2막 원경은 네 단계가 저마다 다르고, 집행기와 1막에서는 아무것도 안 그린다', () => {
  const draw = (phase: Parameters<typeof drawRuinScene>[1]) => {
    const f = fakeCtx();
    drawRuinScene(f.ctx, phase, 700);
    return f;
  };
  expect(draw('moon').calls).toEqual([]);
  expect(draw(null).calls).toEqual([]);
  const looks = (['cathedral', 'tower', 'bolt', 'rock'] as const).map((p) => {
    const { ctx, calls, ops } = draw(p);
    expect(ops[0], p).toBe('multiply');
    expect('globalAlpha' in ctx, p).toBe(false);
    expect(calls.at(-1), p).toBe('restore');
    return calls.join();
  });
  expect(new Set(looks).size).toBe(4);
});

it('버터바 장터는 종이로 먼저 가린 뒤 곱해 칠하고, 붓 상태를 되돌린다', () => {
  const { ctx, calls, ops } = fakeCtx();
  drawFeastScene(ctx, 120, '#FFF');
  expect(ops[0]).toBe('source-over');
  expect(ops.at(-1)).toBe('multiply');
  expect(calls[0]).toBe('save');
  expect(calls.at(-1)).toBe('restore');
});

it('철 — 12월은 장식, 1 · 2월은 없음. 잎과 반딧불은 갠 날에만, 반딧불은 밤에만', () => {
  expect(Array.from({ length: 12 }, (_, m) => seasonOf(m))).toEqual([
    'none', 'none', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'yearEnd',
  ]);
  const fills = (season: Parameters<typeof drawSeason>[1], late: boolean, dry: boolean): number => {
    const { ctx, calls } = fakeCtx();
    drawSeason(ctx, season, { theme: 'europe', tick: 300, paper: '#FFF', late, dry });
    expect([calls[0], calls.at(-1)]).toEqual(['save', 'restore']);
    return calls.filter((k) => k === 'fill').length;
  };
  expect(fills('none', false, true)).toBe(0);
  expect(fills('spring', false, true)).toBeGreaterThan(0);
  expect(fills('autumn', false, false)).toBe(0);
  expect(fills('summer', false, true)).toBe(0);
  expect(fills('summer', true, true)).toBeGreaterThan(0);
  expect(fills('yearEnd', false, false)).toBeGreaterThan(0);
});

it('홈 소품은 비(우산) · 눈(눈사람) 오는 날에만 선다', () => {
  const drawn = (['clear', 'cloud', 'wind', 'rain', 'fog', 'snow'] as const).filter((sky) => {
    const { ctx, calls } = fakeCtx();
    drawHomeProp(ctx, sky, 640);
    return calls.length > 0;
  });
  expect(drawn).toEqual(['rain', 'snow']);
});
