import { describe, expect, it } from 'vitest';
import { VIEW } from '../src/config';
import { drawPasserby, PASSERBY } from '../src/render/passersby';
import type { SceneTheme } from '../src/render/scenery';

/** 첫 translate = 지나가는 것의 자리. 아무것도 안 그리면 null */
function spot(theme: SceneTheme, seed: number, tick: number): [number, number] | null {
  let at: [number, number] | null = null;
  const target: Record<string, unknown> = {};
  const ctx = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : (...a: number[]) => { if (k === 'translate') at ??= [a[0], a[1]]; }),
    set: (t, k: string, v) => { t[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  drawPasserby(ctx, theme, seed, tick);
  return at;
}

describe('하늘을 지나가는 것', () => {
  it('판을 열자마자는 없고, 칸마다 화면 밖에서 들어와 다음 칸 전에 다 나간다', () => {
    for (const theme of ['europe', 'asia', 'eastasia', 'modern'] as const) {
      for (let seed = 0; seed < 6; seed++) {
        expect(spot(theme, seed, 0)).toBeNull();
        for (let slot = 1; slot < 5; slot++) {
          const from = Math.round(PASSERBY.SLOT * (slot - 0.6));
          const enter = spot(theme, seed, from);
          expect(enter).not.toBeNull();
          expect(enter![0] <= -PASSERBY.EDGE || enter![0] >= VIEW.W + PASSERBY.EDGE).toBe(true);
          expect(spot(theme, seed, from + PASSERBY.SLOT - 1)).toBeNull();
        }
      }
    }
  });
});
