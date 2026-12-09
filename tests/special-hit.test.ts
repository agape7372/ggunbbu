// 필살 키 눌림 = 보이는 마름모 꼴(style.css #btn-special::before clip-path). 사각 상자의 빈 네 모서리가
// 이웃 키(가드 윗변 위) 눌림을 먹으면 게이지를 통째로 쓴다(LOOP6 조3). 좌표는 키 논리 좌표(88×88, 보이는 마름모 3..85)
import { describe, it, expect } from 'vitest';
import { KEY_SIZE, HIT_MARGIN } from '../src/input/layout';
// @ts-ignore node 타입 패키지가 없다(다른 시험도 그냥 쓴다)
import { readFileSync } from 'node:fs';

const css: string = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const S = KEY_SIZE.special.w;
const M = HIT_MARGIN.special;
const BOX = S + 2 * M; // ::before 상자(inset -M)

/** `calc(50% - 3px)` · `3px` · `50%` → ::before 상자 안 px */
function len(t: string): number {
  const m = t.trim().match(/^calc\((-?[\d.]+)%\s*([+-])\s*([\d.]+)px\)$/);
  if (m) return (+m[1] / 100) * BOX + (m[2] === '-' ? -1 : 1) * +m[3];
  if (t.endsWith('%')) return (parseFloat(t) / 100) * BOX;
  return parseFloat(t);
}

function hitPolygon(): [number, number][] {
  const body = css.match(/#btn-special::before\s*\{([^}]*)\}/)?.[1] ?? '';
  const poly = body.match(/clip-path:\s*polygon\(([\s\S]*)\)\s*;/)?.[1] ?? '';
  // 꼭짓점 = 쉼표로 나뉘되 calc( ) 속 쉼표는 없다. 한 꼭짓점 = 「x y」(calc 안 공백 때문에 괄호 단위로 쪼갠다)
  return poly.split(',').filter((p) => p.trim()).map((p) => {
    const parts = p.trim().match(/calc\([^)]*\)|[^\s]+/g) ?? [];
    return [len(parts[0] ?? '') - M, len(parts[1] ?? '') - M]; // 키 좌표로
  });
}

/** 볼록 다각형(시계 방향 · 반시계 상관없이) 안인가 */
function inside(poly: [number, number][], x: number, y: number): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (c === 0) continue;
    if (sign === 0) sign = Math.sign(c);
    else if (Math.sign(c) !== sign) return false;
  }
  return true;
}

describe('필살 키 눌림 = 마름모', () => {
  it('키 몸은 판정에서 빠지고 ::before 만 받는다', () => {
    expect(css).toMatch(/#btn-special\s*\{\s*pointer-events:\s*none;\s*\}/);
  });

  const poly = hitPolygon();
  it('판정 다각형을 읽는다', () => { expect(poly.length).toBeGreaterThanOrEqual(4); });

  it('네 모서리 안쪽 10 은 안 눌린다', () => {
    for (const [x, y] of [[10, 10], [S - 10, 10], [10, S - 10], [S - 10, S - 10]]) expect(inside(poly, x, y), `${x},${y}`).toBe(false);
  });

  it('가운데 · 보이는 네 변 중점 안쪽 6 은 눌린다', () => {
    const d = 6 / Math.SQRT2;
    const c = S / 2;
    const pts: [number, number][] = [[c, c], [23.5 + d, 23.5 + d], [64.5 - d, 23.5 + d], [23.5 + d, 64.5 - d], [64.5 - d, 64.5 - d]];
    for (const [x, y] of pts) expect(inside(poly, x, y), `${x},${y}`).toBe(true);
  });

  it('보이는 꼭짓점(위 44,3 · 오른쪽 85,44 …)도 눌린다 · 판정은 겹침 셈 상자(-M) 밖으로 안 나간다', () => {
    for (const [x, y] of [[44, 3], [85, 44], [44, 85], [3, 44]]) expect(inside(poly, x, y), `${x},${y}`).toBe(true);
    for (const [x, y] of poly) {
      expect(x).toBeGreaterThanOrEqual(-M);
      expect(y).toBeGreaterThanOrEqual(-M);
      expect(x).toBeLessThanOrEqual(S + M);
      expect(y).toBeLessThanOrEqual(S + M);
    }
  });
});
