// 띠 가운데 둘째 줄의 셈 — 버터바의 남은 초와 개수는 판 위가 아니라 여기 선다(판 위에 두면 버터바와 겹쳐 안 읽혔다).
import { describe, expect, it } from 'vitest';
import { enterAct2, enterAct2Phase } from '../src/core/act2';
import { enterBonus, makeState } from '../src/core/sim';
import { perkPairHtml, phaseCount } from '../src/ui/hud';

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
  it('2막 번개 · 화산탄은 몇 번째인지만 — 다 떨어지면 끝나는데 40초를 세면 거짓말이다', () => {
    const s = makeState({ seed: 1 });
    enterAct2(s);
    enterAct2Phase(s, 'rock');
    s.act2c!.rocks = 3;
    expect(phaseCount(s)).toBe('3/24');
  });
});

describe('현장 조건 쪽지', () => {
  it('두 쪽지는 고르는 키와 같은 쪽에 선다 — 왼손 조작에서 왼쪽 쪽지를 고르려면 오른쪽 키를 눌러야 했다', () => {
    const keys = (h: string): string[] => [...h.matchAll(/data-k="(\w+)"/g)].map((m) => m[1]);
    const right = perkPairHtml({ a: 'hat', b: 'rod' }, false);
    const left = perkPairHtml({ a: 'hat', b: 'rod' }, true);
    expect(keys(right)).toEqual(['jump', 'attack']);
    expect(right).toContain('두면 왼쪽');
    expect(keys(left)).toEqual(['attack', 'jump']);
    expect(left).toContain('두면 오른쪽');
  });
});
