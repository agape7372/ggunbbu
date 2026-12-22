// 층 그림 갈래(12판) — 같은 층은 깨질 때까지 같은 그림이고, 딸려 온 것이 붙은 벽은 비워 둔다.
import { describe, expect, it } from 'vitest';
import { makeFloor, makeStack } from '../src/core/building';
import { FLOOR_ROWS } from '../src/render/floorSheets';
import { dressStack, lookIndex, LOOK_KEYS } from '../src/render/floorLooks';
import { floorLook } from '../src/render/sprites';

const stackOf = (n: number) => makeStack({ variant: 'building', theme: 'europe', floors: Array.from({ length: n }, () => makeFloor('weak')) });

describe('층 그림 갈래', () => {
  it('갈래 이름은 전부 시트에 있는 줄이다', () => {
    for (const [key] of LOOK_KEYS) expect(FLOOR_ROWS).toContain(key.split(':')[1]);
  });

  it('다시 입혀도 · 아래층이 깨져도 그림이 안 바뀐다. 현관 그림은 건물에 하나다', () => {
    const st = stackOf(6);
    dressStack(st, 7);
    const before = st.floors.map((f) => lookIndex('europe:weak', f));
    const door = lookIndex('europe:entrance', st.floors[0]);
    st.floors.shift();
    dressStack(st, 99);
    expect(st.floors.map((f) => lookIndex('europe:weak', f))).toEqual(before.slice(1));
    expect(lookIndex('europe:entrance', st.floors[0])).toBe(door);
  });

  it('현관과 지붕은 앞 건물과 늘 다르고 갈래를 다 쓴다', () => {
    for (const theme of ['europe', 'asia', 'eastasia', 'modern'] as const) for (const part of ['entrance', 'roof']) {
      const key = `${theme}:${part}`;
      const last = { door: 0, roof: 0 };
      const doors = Array.from({ length: 60 }, (_, i) => {
        const st = makeStack({ variant: 'building', theme, floors: [makeFloor('weak'), makeFloor('weak')] });
        dressStack(st, i * 7919, last);
        dressStack(makeStack({ variant: 'building', theme, floors: [makeFloor('weak')] }), i * 104729, last); // 사이에 낀 1층짜리는 안 친다
        return lookIndex(key, st.floors[part === 'roof' ? 1 : 0]);
      });
      doors.forEach((d, i) => { if (i) expect(d).not.toBe(doors[i - 1]); });
      expect(new Set(doors).size).toBe(LOOK_KEYS.find(([k]) => k === key)![1] + 1);
    }
  });

  it('홈 건물처럼 앞 건물을 안 넘기면 같은 번호에 늘 같은 얼굴이다', () => {
    const face = () => {
      const st = stackOf(3);
      dressStack(st, 5 * 7919);
      return [lookIndex('europe:entrance', st.floors[0]), lookIndex('europe:roof', st.floors[2])];
    };
    expect(face()).toEqual(face());
  });

  it('지붕층은 하나만 남아도 지붕이고, 처음부터 1층짜리는 벽이다', () => {
    const st = stackOf(3);
    dressStack(st, 7919);
    const roof = floorLook(st, 2, 'none');
    expect(roof).toMatch(/^europe:roof#/);
    st.floors.splice(0, 2);
    expect(floorLook(st, 0, 'none')).toBe(roof);
    const one = stackOf(1);
    dressStack(one, 7919);
    expect(floorLook(one, 0, 'none')).toMatch(/^europe:weak#/);
  });

  it('갈래가 골고루 나온다 · 딸려 온 것이 붙은 층과 안 입힌 층은 시트 그림 그대로', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const st = stackOf(6);
      dressStack(st, seed * 7919);
      for (const f of st.floors) seen.add(lookIndex('europe:weak', f));
      st.floors[2].guest = 'cat';
      expect(lookIndex('europe:weak', st.floors[2])).toBe(0);
    }
    expect(seen.size).toBe(5);
    expect(lookIndex('europe:weak', makeFloor('weak'))).toBe(0);
  });
});
