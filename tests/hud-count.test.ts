// 띠 가운데 둘째 줄의 셈 — 버터바의 남은 초와 개수는 판 위가 아니라 여기 선다(판 위에 두면 버터바와 겹쳐 안 읽혔다).
import { describe, expect, it } from 'vitest';
import { enterBonus, makeState } from '../src/core/sim';
import { phaseCount } from '../src/ui/hud';

describe('HUD 셈', () => {
  it('버터바 구간 내내 깬 개수와 남은 초를 말한다', () => {
    const s = makeState({ seed: 1 });
    expect(phaseCount(s)).toBe('');
    enterBonus(s, 1);
    expect(phaseCount(s)).toBe('0/8 · 30초');
    s.bonus!.destroyed = 3;
    s.bonus!.ticksLeft = 61;
    expect(phaseCount(s)).toBe('3/8 · 2초');
  });
});
