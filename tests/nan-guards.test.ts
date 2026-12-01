// INVARIANTS U3 · T1 — 표시 함수는 유한 값이 아닌 입력에도 숫자 글을 낸다(3판)
import { describe, expect, it } from 'vitest';
import { ROLL, rollAt } from '../src/ui/resultLogic';
import { fmtGap } from '../src/content/stages';

describe('표시 함수 NaN 방어', () => {
  it('rollAt: 목표 점수 · 먼지가 NaN · Infinity면 0으로 센다', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      const f = rollAt(ROLL.SCORE_MS * 10, bad, 100, bad);
      expect(f.score).toBe(0);
      expect(f.dust).toBe(0);
      expect(f.done).toBe(true);
    }
  });
  it('fmtGap: NaN · Infinity면 0.0', () => {
    for (const bad of [NaN, Infinity, -Infinity]) expect(fmtGap(bad)).toBe('0.0');
    expect(fmtGap(90)).toBe('1.5');
  });
});
