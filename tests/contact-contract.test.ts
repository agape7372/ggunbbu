// 접촉 처리 계약: 떠오르는 몸은 어떻게 떠 있게 됐든 건물 속에 남지 않는다.
// 왜: C02-n2 속성은 땅에서 점프하는 길만 본다. 점프 입력만 막는 고침도 통과해 버려서
// (12-05 제거 평가에서 6판 중 3판이 그 꼴), contactWithStack 자체를 건다.
import { describe, expect, it } from 'vitest';
import { advance, makeState } from '../src/core/sim';
import { makeFloor, makeStack } from '../src/core/building';
import { EMPTY_INPUT } from '../src/core/types';
import { PLAYER } from '../src/config';
import { forAll } from './prop';

describe('접촉 처리 계약', () => {
  it('밑면이 머리 높이보다 낮아도, 떠오르던 몸은 막힌다(땅 또는 밑면 아래)', () => {
    forAll(40, (g) => {
      const s = makeState({ seed: g.int(1e9) });
      s.stackSpawnCd = 1e9;
      s.player.invulnTicks = 60;
      s.player.pose = 'jump';
      s.player.y = 5 + g.int(10);
      s.player.vy = 300 + g.int(500);
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('hard')], y: 10 + g.int(PLAYER.H - 11), vy: 300 + g.int(300) });
      advance(s, EMPTY_INPUT);
      const p = s.player, st = s.stack!;
      if (p.y > 0 && p.y + PLAYER.H > st.y + 0.5) return `몸 y ${p.y.toFixed(1)} · 밑면 ${st.y.toFixed(1)} — 건물 속에 떠 있다`;
    }, 205);
  });
});
