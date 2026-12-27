// 접촉 처리 계약: 떠오르는 몸은 어떻게 떠 있게 됐든 건물 속에 남지 않는다.
// 왜: C02-n2 속성은 땅에서 점프하는 길만 본다. 점프 입력만 막는 고침도 통과해 버려서
// (12-05 제거 평가에서 6판 중 3판이 그 꼴), contactWithStack 자체를 건다.
import { describe, expect, it } from 'vitest';
import { advance, makeState } from '../src/core/sim';
import { makeFloor, makeStack } from '../src/core/building';
import { EMPTY_INPUT } from '../src/core/types';
import { openOffer } from '../src/core/perks';
import { PERK_RUN, PLAYER, WAZA_GAUGE } from '../src/config';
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

  // 12-27: 건물을 멈춰 두고 나중에 터뜨리는 필살은 뛰면서 쓰면 졸라맨이 건물을 뚫고 지붕 위까지 솟았다
  it('뛰면서 필살을 써도 버티고 선 건물을 뚫고 올라가지 않는다', () => {
    for (const waza of ['mukjul', 'dalmuri', 'nakgwan'] as const) {
      const s = makeState({ seed: 7 });
      s.waza = waza;
      s.stackSpawnCd = 1e9;
      s.wazaGauge = WAZA_GAUGE.MAX;
      const floors = Array.from({ length: 5 }, () => makeFloor('hard'));
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors, y: 170, vy: -60 });
      advance(s, { ...EMPTY_INPUT, jump: true });
      advance(s, { ...EMPTY_INPUT, special: true });
      for (let i = 0; i < 2 && s.player.pose !== 'special'; i++) advance(s, EMPTY_INPUT);
      expect(s.player.pose, waza).toBe('special');
      for (let i = 0; i < 40 && s.stack; i++) {
        advance(s, EMPTY_INPUT);
        const st = s.stack as typeof s.stack | null;
        if (st && s.player.y > 0) expect(s.player.y + PLAYER.H, `${waza} ${i}틱`).toBeLessThanOrEqual(st.y + 0.5);
      }
    }
  });
});

describe('현장 조건 쪽지', () => {
  it('쪽지가 뜨기 직전에 누른 것이 고른 뒤에 저절로 나가지 않는다', () => {
    const s = makeState({ seed: 3 });
    s.perk = { picked: [], seen: [], offer: null };
    s.stackSpawnCd = 1e9;
    s.player.bufAttack = s.player.bufSpecial = 5;
    openOffer(s);
    for (let i = 0; i < PERK_RUN.CALM + 2; i++) advance(s, EMPTY_INPUT);
    advance(s, { ...EMPTY_INPUT, attack: true });
    expect(s.perk!.picked).toHaveLength(1);
    for (let i = 0; i < 30; i++) { advance(s, EMPTY_INPUT); expect(s.player.pose).toBe('idle'); }
  });
});
