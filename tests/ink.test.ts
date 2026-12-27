import { describe, expect, it } from 'vitest';
import { brushLine, PRESS } from '../src/render/ink';

/** 지나간 점만 적는 가짜 캔버스 */
function pen(): { ctx: CanvasRenderingContext2D; pts: [number, number][]; fills: () => number } {
  const pts: [number, number][] = [];
  let fills = 0;
  const put = (x: number, y: number): void => { pts.push([x, y]); };
  const ctx = { fillStyle: '', beginPath() {}, closePath() {}, fill() { fills++; }, moveTo: put, lineTo: put };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, pts, fills: () => fills };
}

describe('붓 획', () => {
  it('점마다 누름을 한 번만 잰다 — 양쪽 변이 가운데 줄을 나눠 쓴다(느린 폰에서 획이 많은 칼이 무겁던 까닭)', () => {
    const p = pen();
    let asked = 0;
    brushLine(p.ctx, 0, 0, 200, 0, 12, 0, 1, 0.5, 3, 0, (s) => { asked++; return PRESS.cut(s); });
    expect(p.fills()).toBeGreaterThan(5); // 몸통 + 가닥
    expect(p.pts.length).toBe(asked * 2);
  });

  it('모양은 그대로다 — 계산을 줄이기 전에 적어 둔 점', () => {
    const p = pen();
    brushLine(p.ctx, 10, 20, 200, 300, 14, 0, 1, 0.55, 1, 7, PRESS.cut);
    const at = (i: number): string => p.pts[i].map((v) => v.toFixed(2)).join(',');
    expect([p.pts.length, at(0), at(20), at(60), at(200), at(500)]).toEqual(
      [1216, '9.31,20.40', '55.87,108.35', '96.35,147.13', '36.44,56.69', '145.15,227.28'],
    );
  });
});
