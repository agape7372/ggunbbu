// 버터바(보너스 30초) — 「완벽」(50,000점 · 실적)을 받을 수 있어야 한다. 12판 전에는 떨어지는 시간만으로 30초를 넘겼다.
import { describe, expect, it } from 'vitest';
import { advance, enterBonus, makeState } from '../src/core/sim';
import { spawnButterbar } from '../src/core/spawner';
import { EMPTY_INPUT } from '../src/core/types';
import { PLAYER } from '../src/config';
import { userBot } from './stageBot';

/** 봇 한 판 — 완벽이면 true */
function perfect(round: number, seed: number): boolean {
  const s = makeState({ seed });
  enterBonus(s, round);
  const bot = userBot(16, 9, { J: 8, seed }); // 느린 손
  while (s.bonus) {
    s.events.length = 0;
    advance(s, bot(s));
  }
  return s.events.some((e) => e.kind === 'bonusPerfect');
}

describe('버터바', () => {
  it('손을 놓으면 하나도 못 부순다 — 완벽은 거저 주지 않는다', () => {
    const s = makeState({ seed: 4 });
    enterBonus(s, 1);
    while (s.bonus) advance(s, EMPTY_INPUT);
    expect(s.score).toBe(0);
    expect(s.events.some((e) => e.kind === 'bonusPerfect')).toBe(false);
  });

  it('공중에서 생겨도 화면 맨 위 바로 밖이다 — 뛰는 손이 더 기다리지 않는다', () => {
    const at = (py: number): number => {
      const s = makeState({ seed: 4 });
      s.player.y = py;
      spawnButterbar(s, 1);
      return s.stack!.y;
    };
    expect([at(0), at(100), at(300)]).toEqual([600, 600, 740]); // 카메라는 발 − FALL_Y(160)까지만 오른다
  });

  it('1 · 2회차는 느린 손도 땅에서 베기만으로 시간 안에 다 부순다', () => {
    for (const round of [1, 2]) for (let seed = 1; seed <= 6; seed++) expect(perfect(round, seed * 7919), `${round}회차 ${seed}`).toBe(true);
  });
});

describe('버터바도 밑면에서 막힌다(12-25 사용자 「왜 졸라맨이 버터바를 뚫고 올라가?」)', () => {
  /** 계속 뛰는 손으로 1회차 — 머리가 버터바 속으로 가장 깊이 들어간 px와 박은 횟수 */
  function jumper(slash: boolean): { deep: number; bonk: number; broke: number } {
    const s = makeState({ seed: 4 });
    enterBonus(s, 1);
    let deep = 0, bonk = 0, broke = 0;
    for (let t = 0; s.bonus; t++) {
      s.events.length = 0;
      advance(s, { ...EMPTY_INPUT, jump: t % 4 === 0, attack: slash && t % 8 === 2 });
      bonk += s.events.filter((e) => e.kind === 'headBonk').length;
      broke = s.bonus?.destroyed ?? broke;
      // 밑면이 머리 높이 밑이면 깔림 영역이라 땅에 선 몸과 겹친다 — 공중만 잰다
      if (s.stack && s.player.y > 0) deep = Math.max(deep, s.player.y + PLAYER.H - s.stack.y);
    }
    return { deep, bonk, broke };
  }

  it('그냥 뛰면 머리를 박고, 몸이 버터바 속에 안 들어간다', () => {
    const r = jumper(false);
    expect(r.deep).toBeLessThanOrEqual(0.5);
    expect(r.bonk).toBeGreaterThan(0);
  });

  it('뛰면서 베어도 안 뚫고, 버터바는 깨진다', () => {
    const r = jumper(true);
    expect(r.deep).toBeLessThanOrEqual(0.5);
    expect(r.broke).toBeGreaterThan(0);
  });
});
