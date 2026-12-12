// 토끼 퇴장(7판 가1) — 쏘고 나면 들어온 쪽으로 빠져 화면 밖에서 사라진다.
// 옛 판: 퇴장 중에도 진입 당김이 돌고 퇴장 부호가 안쪽이라 x≈63에 30틱 서 있다가 그 자리에서 사라졌다.
import { it, expect } from 'vitest';
import { makeState, advance } from '../src/core/sim';
import { enterAct2Phase } from '../src/core/act2';
import { EMPTY_INPUT } from '../src/core/types';
import { BOSS, VIEW } from '../src/config';

it('쏜 토끼는 바깥으로 점점 빨리 나가 화면 밖에서 지워진다', () => {
  for (const side of [-1, 1] as const) {
    const s = makeState({ seed: 3 });
    enterAct2Phase(s, 'moon');
    const b = s.boss!;
    b.st = 'attacking'; b.stTick = 2; b.pattern = 'rabbits'; b.step = BOSS.RABBIT.COUNT;
    b.y = BOSS.HOVER_LOW; b.hittable = true; b.tier = 0;
    const startX = side === -1 ? 50 : VIEW.W - 50;
    s.entities.push({ kind: 'rabbit', x: startX, y: 200, side, hp: 1, fireTicks: 1, leaveTicks: -1 });
    const xs: number[] = [];
    let seen = -2; // 히트스톱 틱엔 토끼가 안 돈다 — 퇴장 셈이 바뀐 틱만 적는다
    for (let i = 0; i < 120; i++) {
      advance(s, EMPTY_INPUT);
      s.events.length = 0;
      const r = s.entities.find((e) => e.kind === 'rabbit');
      if (!r || r.kind !== 'rabbit') break;
      if (r.leaveTicks >= 0 && r.leaveTicks !== seen) { seen = r.leaveTicks; xs.push(r.x); }
    }
    expect(xs.length).toBe(BOSS.RABBIT.LEAVE); // 지우는 틱은 그대로(판 지문)
    const out = xs.map((x) => (x - startX) * side); // 바깥쪽 거리
    for (let i = 1; i < out.length; i++) {
      expect(out[i] - out[i - 1]).toBeGreaterThan(0);                    // 늘 바깥으로
      if (i > 1) expect(out[i] - out[i - 1]).toBeGreaterThanOrEqual(out[i - 1] - out[i - 2]); // 점점 빨리(ease-in)
    }
    const last = xs[xs.length - 1];
    expect(side === -1 ? last < -20 : last > VIEW.W + 20).toBe(true); // 그림(반폭 14 + 테)이 화면 밖
  }
});
