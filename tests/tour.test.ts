// 이벤트 「명물 네 채」 — 구역 명물 넷만 차례로 떨어지고, 넷을 다 부순 시간으로 도장이 난다
import { describe, expect, it } from 'vitest';
import { SIGHT, TOUR } from '../src/config';
import { advance, makeState } from '../src/core/sim';
import { TOUR_TICKS, tourGrade, tourLaps, validTourMarks } from '../src/meta/tour';
import { stageBot } from './stageBot';

function run(seed: number): { ids: string[]; clear: number; kinds: Set<string>; s: ReturnType<typeof makeState> } {
  const s = makeState({ seed });
  s.gimmick = 'tour';
  s.sights = 0;
  const ids: string[] = [];
  const kinds = new Set<string>();
  let clear = 0;
  for (let k = 0; k < TOUR_TICKS.B && !clear; k++) {
    advance(s, stageBot(s, 0));
    for (const e of s.events) {
      kinds.add(e.kind);
      if (e.kind === 'sight' && e.n === 0) ids.push(e.sight!);
      if (e.kind === 'sight' && e.n === 1 && ids.length === SIGHT.BY_ZONE.length) clear = s.tick;
    }
    s.events.length = 0;
  }
  return { ids, clear, kinds, s };
}

describe('명물 네 채', () => {
  it('넷이 구역 차례로 하나씩 나오고 보통 건물 · 위험물 · 주문은 안 나온다', () => {
    for (const seed of [1, 2, 3]) {
      const r = run(seed);
      expect(r.ids).toEqual([...SIGHT.BY_ZONE]);
      expect(r.s.drops).toBe(SIGHT.BY_ZONE.length); // 떨어진 건 넷뿐
      for (const k of ['chapterUnlock', 'order', 'vault', 'act2Enter']) expect(r.kinds.has(k), k).toBe(false);
      expect(tourGrade(r.clear)).toBe('S'); // 늦지 않는 봇은 S
      for (let k = 0; k < 600; k++) { advance(r.s, stageBot(r.s, 0)); r.s.events.length = 0; }
      expect(r.s.stack).toBeNull(); // 넷째 뒤엔 아무것도 안 온다
    }
  });

  it('도장 문턱 — 못 깨면 없음, 빠를수록 높다', () => {
    expect([0, TOUR_TICKS.S, TOUR_TICKS.S + 1, TOUR_TICKS.A + 1, TOUR_TICKS.B + 1].map(tourGrade)).toEqual([null, 'S', 'A', 'B', null]);
    expect(TOUR.P).toHaveLength(SIGHT.BY_ZONE.length);
  });

  it('구간 기록 — 채마다 걸린 시간의 합이 기록이고, 최고 기록과 안 맞는 저장은 버린다', () => {
    const marks = [360, 800, 1500, 2200];
    expect(tourLaps(marks)).toEqual([360, 440, 700, 700]);
    expect(validTourMarks(marks, 2200)).toEqual(marks);
    for (const bad of [null, 'x', [], [360, 800, 1500], [360, 300, 1500, 2200], [360, 800, 1500, 2201], [NaN, 800, 1500, 2200]]) expect(validTourMarks(bad, 2200)).toEqual([]);
  });
});
