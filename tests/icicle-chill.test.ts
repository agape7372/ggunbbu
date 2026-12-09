// 얼린 건물 서리 박자(loop6 가5 · 12-10) — 얼어 있는 틱 내내 서리가 있고(앞 4틱에 거의 다 그어져 버틴다),
// 풀린 뒤엔 잔 가지가 먼저 · 줄기가 나중에 깎여 6틱 안에 0. 풀릴 때 건물은 1.04로 한 번 늘었다 돌아온다(한 봉우리 · 깜빡임 없음).
// ⚠ legend5는 bladeFx와 순환 import — bladeFx를 먼저 들인다
import { describe, expect, it } from 'vitest';
import '../src/render/bladeFx';
import { THAW, chillPhase, chillPress, frostLen } from '../src/render/legend5/icicle';
import { makeFloor, makeStack } from '../src/core/building';
import { WEAPON } from '../src/config';

const FREEZE = WEAPON.icicle.guardFreeze!;

describe('얼린 건물 서리 박자', () => {
  it('얼어 있는 틱 전부에 서리 — 첫 틱에 절반 넘게, 4틱 뒤엔 다 서서 버틴다', () => {
    for (let left = FREEZE; left >= 1; left--) expect(frostLen(left, 0)).toBeGreaterThan(0);
    expect(frostLen(FREEZE, 0)).toBeGreaterThan(0.5);
    for (let left = FREEZE - 3; left >= 1; left--) expect(frostLen(left, 0)).toBe(1);
  });

  it('풀린 뒤 줄어들기만 하고 6틱 안에 0 · 잔 가지가 먼저 진다', () => {
    let prev = 1;
    for (let since = 1; since <= 8; since++) {
      const m = frostLen(0, since);
      expect(m).toBeLessThanOrEqual(prev); // 다시 켜지지 않는다
      expect(frostLen(0, since, true)).toBeLessThanOrEqual(m);
      prev = m;
    }
    expect(THAW).toBeLessThanOrEqual(6);
    for (let since = THAW; since <= 12; since++) expect(frostLen(0, since)).toBe(0);
  });

  it('풀림 눌림 — 1.04 한 봉우리, 얼어 있을 땐 1', () => {
    expect(chillPress(0)).toBe(1);
    expect(chillPress(1)).toBeCloseTo(1.04);
    for (let s = 2; s <= 6; s++) expect(chillPress(s)).toBeLessThanOrEqual(chillPress(s - 1));
    expect(chillPress(5)).toBe(1);
  });

  it('건물 상태 → [남은 틱, 풀린 뒤 틱] — 같은 틱을 두 번 불러도 같고, 다른 건물은 null', () => {
    const st = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('mid')], y: 100, vy: 0 });
    st.chill = 2;
    expect(chillPhase(st, 10)).toEqual([2, 0]);
    st.chill = 1;
    expect(chillPhase(st, 11)).toEqual([1, 0]);
    st.chill = 0;
    expect(chillPhase(st, 12)).toEqual([0, 1]);
    expect(chillPhase(st, 12)).toEqual([0, 1]);
    expect(chillPhase(st, 11 + THAW + 1)).toBeNull();
    const other = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('mid')], y: 100, vy: 0 });
    expect(chillPhase(other, 12)).toBeNull();
  });
});
