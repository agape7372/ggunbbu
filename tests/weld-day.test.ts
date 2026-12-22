// 이벤트 「용접의 날」 — 60초 동안 공격 없이 가드로만. 가른 층 수로 도장이 난다
import { describe, expect, it } from 'vitest';
import { PLAYER, TPS, WELD_DAY } from '../src/config';
import { advance, makeState } from '../src/core/sim';
import { EMPTY_INPUT, type GameState, type InputFrame } from '../src/core/types';
import { nextGrade, weldGrade } from '../src/meta/weldDay';

/** 60초를 돌린다. air면 닿기 전에 뛰어 공중에서 받는다 */
function run(air: boolean, extra: Partial<InputFrame> = {}): { s: GameState; cut: number; kinds: Set<string> } {
  const s = makeState({ seed: 7 });
  s.gimmick = 'weld';
  let cut = 0;
  let hold = 0;
  const kinds = new Set<string>();
  for (let k = 0; k < WELD_DAY.SEC * TPS && !s.over; k++) {
    const input: InputFrame = { ...EMPTY_INPUT, ...extra };
    const st = s.stack;
    if (st && st.vy < 0) {
      expect(st.floors.every((f) => f.weld)).toBe(true);
      const ticks = (gap: number): number => (gap / -st.vy) * TPS;
      const y = s.player.y;
      if (air && y === 0 && ticks(st.y - PLAYER.H - 95) < 12 && ticks(st.y - PLAYER.H) > 6) input.jump = true;
      else if (ticks(st.y - y - PLAYER.H) < (y > 0 ? 6 : 8)) hold = 12;
    }
    if (hold > 0) { hold -= 1; input.guard = true; }
    advance(s, input);
    for (const e of s.events) { kinds.add(e.kind); if (e.kind === 'weld' && e.n === 2) cut += 1; }
    s.events.length = 0;
  }
  return { s, cut, kinds };
}

describe('용접의 날', () => {
  it('공중에서 받는 손이 땅에서만 받는 손보다 두 배 넘게 가른다 · 둘 다 목숨을 안 잃는다', () => {
    const ground = run(false);
    const air = run(true);
    expect(weldGrade(ground.cut)).toBe('B');
    expect(weldGrade(air.cut)).toBe('S');
    expect(air.cut).toBeGreaterThan(ground.cut * 2);
    expect([ground.s.lives, air.s.lives]).toEqual([3, 3]);
  });

  it('공격 · 필살은 안 나가고 필살 게이지도 안 찬다', () => {
    const r = run(false, { attack: true, attackHeld: true, special: true });
    for (const k of ['hit', 'special', 'chapterUnlock', 'order', 'vault']) expect(r.kinds.has(k), k).toBe(false);
    expect(r.s.wazaGauge).toBe(0);
    expect(r.s.chapter).toBe(3); // 구역은 60초를 넷으로 나눠 지나간다
  });

  it('도장 문턱과 다음 도장', () => {
    expect([0, WELD_DAY.B, WELD_DAY.A, WELD_DAY.S].map(weldGrade)).toEqual([null, 'B', 'A', 'S']);
    expect([null, 'B', 'A', 'S'].map((g) => nextGrade(g as ReturnType<typeof weldGrade>))).toEqual(['B', 'A', 'S', null]);
  });
});
