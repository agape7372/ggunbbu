// 위 막대 피해 잔상 — 30% 피해에서 0.2초까지 이전 값, 0.45초부터 새 값. 이동 중 재피격은 잔상 현재 위치에서 재시작.
import { describe, it, expect } from 'vitest';
import { ghostAt, ghostDone, nextGhost } from '../src/ui/ghostBar';

describe('막대 피해 잔상', () => {
  const start = nextGhost(null, 1, 1, 0); // 처음: 잔상 = 채움
  const m = nextGhost(start, 1, 0.7, 10); // 10초 시점에 100% → 70%

  it('0.2초까지는 이전 값, 0.45초 이후는 새 값', () => {
    expect(ghostAt(m, 10)).toBe(1);
    expect(ghostAt(m, 10.2)).toBe(1);
    expect(ghostAt(m, 10.325)).toBeCloseTo(0.85, 5); // smoothstep 한가운데
    expect(ghostAt(m, 10.45)).toBeCloseTo(0.7, 5);
    expect(ghostAt(m, 12)).toBe(0.7);
    expect(ghostDone(m, 10.44)).toBe(false);
    expect(ghostDone(m, 10.451)).toBe(true);
  });

  it('이동 중 또 맞으면 잔상 현재 위치에서 다시 시작', () => {
    const mid = ghostAt(m, 10.325); // 0.85
    const m2 = nextGhost(m, 0.7, 0.4, 10.325);
    expect(m2.from).toBeCloseTo(mid, 5);
    expect(ghostAt(m2, 10.5)).toBeCloseTo(mid, 5); // 새 0.2초 버팀
    expect(ghostAt(m2, 10.775)).toBeCloseTo(0.4, 5);
  });

  it('채움이 늘거나 시계가 되돌아가면 잔상 없이 붙는다', () => {
    expect(nextGhost(m, 0.7, 0.8, 10.1)).toEqual({ from: 0.8, to: 0.8, t0: 10.1 });
    expect(nextGhost(m, 0.7, 0.5, 3)).toEqual({ from: 0.5, to: 0.5, t0: 3 });
  });
});
