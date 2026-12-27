// 층 그림 갈래(12판) — 같은 층은 깨질 때까지 같은 그림이고, 딸려 온 것이 붙은 벽은 비워 둔다.
import { describe, expect, it } from 'vitest';
import { makeFloor, makeStack } from '../src/core/building';
import { SIGHT } from '../src/config';
import { FLOOR_ROWS, SPECIAL_ROWS } from '../src/render/floorSheets';
import { dressStack, FILL_KEYS, lookIndex, LOOK_KEYS, wasCrowned } from '../src/render/floorLooks';
import { floorLook } from '../src/render/sprites';

const stackOf = (n: number) => makeStack({ variant: 'building', theme: 'europe', floors: Array.from({ length: n }, () => makeFloor('weak')) });

describe('층 그림 갈래', () => {
  it('갈래 이름은 전부 시트에 있는 줄이다', () => {
    for (const [key] of LOOK_KEYS) {
      const [name, row] = key.split(':');
      if (row === undefined) expect(SPECIAL_ROWS).toContain(name); // 특별작전 층은 구역이 없다
      else expect(FLOOR_ROWS).toContain(row);
    }
  });

  it('시트의 빈 창을 채우는 그림은 시트에 있는 줄에만 얹고, 네 구역 약재 층(동아시아는 창살이 시트에 있다)과 현관을 빠뜨리지 않는다', () => {
    for (const key of FILL_KEYS) {
      const [name, row] = key.replace('+', '').split(':');
      expect(row === undefined ? SPECIAL_ROWS : FLOOR_ROWS).toContain(row ?? name);
      if (key.endsWith('+')) expect(FILL_KEYS).toContain(key.slice(0, -1)); // 딸려 온 것이 붙은 벽의 짝
    }
    for (const t of ['europe', 'asia', 'modern']) for (const row of ['weak', 'entrance']) expect(FILL_KEYS).toContain(`${t}:${row}`);
  });

  it('명물의 시계 · 날개 · 북 · 등이 걸리는 층은 벽 가운데가 빈 시트 그림이다', () => {
    for (const [ch, sight, every] of [[0, 'bell', 3], [0, 'mill', 3], [1, 'wheel', 3], [2, 'drum', 2], [3, 'light', 3]] as const) {
      const theme = (['europe', 'asia', 'eastasia', 'modern'] as const)[ch];
      let free = 0;
      for (let seed = 1; seed < 20; seed++) {
        const st = makeStack({ variant: 'building', theme, floors: SIGHT.FLOORS[ch].map((m) => makeFloor(m)), vy: 0 });
        st.sight = sight;
        dressStack(st, seed * 7919);
        const last = st.floors.length - 1;
        st.floors.forEach((f, i) => {
          const n = lookIndex(`${theme}:${f.mat}`, f);
          if ((last - i) % every === 1) expect(n, `${sight} ${i}층`).toBe(0);
          else free += n > 0 ? 1 : 0;
        });
      }
      expect(free, `${sight}의 나머지 층은 그대로 섞인다`).toBeGreaterThan(20);
    }
  });

  it('석조 대성당은 정문 위에 장미창이 오고 꼭대기가 종루다. 첨탑과 안테나는 꼭대기 층에만 서고, 밑에서 깎아도 남는다', () => {
    const face = (seed: number) => {
      const st = makeStack({ variant: 'cathedral', theme: 'europe', floors: Array.from({ length: 6 }, () => makeFloor('cathedral')), vy: 0 });
      dressStack(st, seed, { door: 0, roof: 0 });
      return st;
    };
    for (let seed = 1; seed < 12; seed++) {
      const st = face(seed * 7919);
      const looks = st.floors.map((f) => lookIndex('cathedral', f));
      expect([looks[0], looks[1], looks[5]]).toEqual([6, 0, 2]);
      expect(new Set(looks).size, '여섯 층이 다 다르다').toBe(6);
      expect(st.floors.map(wasCrowned)).toEqual([false, false, false, false, false, true]);
      st.floors.splice(0, 5);
      expect(wasCrowned(st.floors[0])).toBe(true);
    }
    const home = makeStack({ variant: 'cathedral', theme: 'europe', floors: Array.from({ length: 4 }, () => makeFloor('cathedral')), vy: 0 });
    dressStack(home, 7); // 홈의 그림은 종이가 층 높이까지라 첨탑이 잘린다
    expect(home.floors.some(wasCrowned)).toBe(false);
  });

  it('다시 입혀도 · 아래층이 깨져도 남은 층은 하나 남을 때까지 제 그림을 지킨다', () => {
    const st = stackOf(6);
    dressStack(st, 7);
    const faces = () => st.floors.map((_, i) => floorLook(st, i, 'none'));
    const before = faces();
    expect(before[0]).toMatch(/^europe:entrance#/);
    for (let cut = 1; cut < 6; cut++) {
      st.floors.shift();
      dressStack(st, 99);
      expect(faces()).toEqual(before.slice(cut));
    }
  });

  it('안 입힌 건물(홈의 지시서 건물 · 명물 몸 · 상점 그림)은 맨 아래가 현관, 맨 위가 지붕이다', () => {
    const st = stackOf(3);
    expect(st.floors.map((_, i) => floorLook(st, i, 'none'))).toEqual(['europe:entrance#0', 'europe:weak#0', 'europe:roof#0']);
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

  it('건물도 같은 재질이 위아래로 붙으면 다른 그림이고, 네 구역 세 재질 모두 갈래를 다 쓴다', () => {
    for (const theme of ['europe', 'asia', 'eastasia', 'modern'] as const) for (const mat of ['weak', 'mid', 'hard'] as const) {
      const key = `${theme}:${mat}`;
      const st = makeStack({ variant: 'building', theme, floors: Array.from({ length: 60 }, () => makeFloor(mat)) });
      dressStack(st, 7919);
      const faces = st.floors.slice(1, -1).map((f) => lookIndex(key, f)); // 현관 · 지붕 빼고
      faces.forEach((x, i) => { if (i) expect(x, `${key} ${i}층`).not.toBe(faces[i - 1]); });
      expect(new Set(faces).size).toBe(LOOK_KEYS.find(([k]) => k === key)![1] + 1);
    }
  });

  it('버터바 · 대성당 · 마천루는 위아래로 붙은 층이 다른 그림이고 갈래를 다 쓴다', () => {
    for (const mat of ['butter', 'cathedral', 'office'] as const) {
      const st = makeStack({ variant: 'skyscraper', theme: 'modern', floors: Array.from({ length: 108 }, () => makeFloor(mat)) });
      dressStack(st, 7919);
      const faces = st.floors.map((f) => lookIndex(mat, f));
      faces.forEach((x, i) => { if (i) expect(x, `${mat} ${i}층`).not.toBe(faces[i - 1]); });
      expect(new Set(faces).size).toBe(LOOK_KEYS.find(([k]) => k === mat)![1] + 1);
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
