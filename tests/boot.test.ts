// 시작 화면 — 막대(건물이 내려온 만큼)는 부른 만큼만, 뒤로 안 간다. 새 판을 받는 동안 그림 셈이 섞여 와도 마찬가지
import { describe, expect, it } from 'vitest';
import { nextFill } from '../src/ui/boot';

describe('시작 화면', () => {
  it('목표를 넘지 않고 뒤로 가지 않는다', () => {
    expect(nextFill(0.2, 0.25, 1000, false)).toBe(0.25);
    expect(nextFill(0.5, 0.3, 16, false)).toBe(0.5);
    expect(nextFill(0.5, 1, -40, false)).toBe(0.5); // 첫 프레임 시각이 시작보다 이를 수 있다
  });

  it('다 불러온 뒤에는 0.4초 안에 끝까지 찬다', () => {
    let v = 0;
    for (let t = 0; t < 400; t += 16) v = nextFill(v, 1, 16, true);
    expect(v).toBe(1);
  });
});
