// 2막 첫 관문(석조 대성당) — 1막을 넘어온 손이면 넘을 수 있다. 벽이 되면(다 죽으면) 뒤의 네 관문을 아무도 못 보고,
// 공짜가 되면(목숨을 거의 안 잃으면) 절정이 아니다. 봇은 stageBot의 사람 대역이라 「사람도 이렇다」가 아니라 앞뒤 관문과 견준 잣대다.
import { describe, expect, it } from 'vitest';
import { ACT1, ACT2, STACK, VIEW } from '../src/config';
import { enterAct2, enterAct2Phase } from '../src/core/act2';
import { stackPhysics } from '../src/core/building';
import { advance, makeState } from '../src/core/sim';
import type { GameState, InputFrame } from '../src/core/types';
import { EMPTY_INPUT as IDLE } from '../src/core/types';
import { humanBot, userBot } from './stageBot';

const HANDS: Record<string, (seed: number) => (s: GameState) => InputFrame> = {
  '사용자 대역': (seed) => userBot(10, 7, { J: 5, seed }),
  '빠른 손': (seed) => userBot(7, 6, { J: 3, seed }),
  '6틱 늦는 손': (seed) => humanBot(6, 8, 6 + (seed % 4) * 2),
  '9틱 늦는 손': (seed) => humanBot(9, 8, 9 + (seed % 4) * 2),
  '12틱 늦는 손': (seed) => humanBot(12, 8, 12 + (seed % 4) * 2),
};
const SEEDS = 4;

/** 대성당만 — 넘었나 · 잃은 목숨 */
function gate(bot: (s: GameState) => InputFrame, seed: number): { ok: boolean; lost: number } {
  const s = makeState({ seed: seed * 7919 + 1 });
  enterAct2(s);
  const lives = s.lives;
  for (let t = 0; t < 60 * 90 && !s.over && s.act2Phase === 'cathedral'; t++) { advance(s, bot(s)); s.events.length = 0; }
  return { ok: !s.over && s.act2Phase !== 'cathedral', lost: lives - s.lives };
}

describe('대성당은 넘을 수 있는 벽이다', () => {
  it('사람 대역 다섯이 열에 여덟은 넘고, 목숨은 평균 0.3~2개를 잃는다', () => {
    let ok = 0, lost = 0, n = 0;
    for (const make of Object.values(HANDS)) {
      for (let seed = 0; seed < SEEDS; seed++) { const r = gate(make(seed), seed); n++; lost += r.lost; if (r.ok) ok++; }
    }
    expect(ok / n).toBeGreaterThanOrEqual(0.8);
    expect(lost / n).toBeGreaterThan(0.3);
    expect(lost / n).toBeLessThan(2);
  });
  it('목숨을 잃은 직후엔 천천히 내려오다 제 빠르기로 돌아온다', () => {
    const s = makeState({ seed: 1 });
    enterAct2(s);
    s.tick = 5000;
    s.lostAt = 5000;
    const slow = stackPhysics(s);
    s.tick += ACT1.BREATH.TICKS;
    const full = stackPhysics(s);
    expect(slow.g).toBeLessThan(full.g * 0.7);
    expect(slow.vterm).toBeLessThan(full.vterm * 0.7);
  });
});

describe('마천루', () => {
  it('막간이 끝나면 반 초 안에 화면에 든다', () => {
    const s = makeState({ seed: 1 });
    enterAct2(s);
    enterAct2Phase(s, 'tower');
    while (!s.stack) advance(s, { ...IDLE });
    expect(s.tick).toBeLessThanOrEqual(ACT2.INTERLUDE_TICKS + 5);
    expect(STACK.TOWER_SPAWN_Y).toBeGreaterThan(VIEW.GROUND_Y - 60); // 생기는 순간은 위쪽 줄 뒤 — 뿅 나타나지 않는다
    for (let t = 0; t < 30; t++) advance(s, { ...IDLE });
    expect(s.stack!.y).toBeLessThan(VIEW.GROUND_Y - 60);
  });
});

describe('화산탄', () => {
  it('스물넷이 30초 안에 다 떨어진다 — 더 늘어지면 돌 하나 베고 멍하니 선다. 늦는 손도 목숨 하나로 버틴다', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      const s = makeState({ seed: seed + 1 });
      enterAct2(s);
      enterAct2Phase(s, 'rock');
      s.lives = 3;
      const hand = HANDS['12틱 늦는 손'](seed);
      let t = 0;
      while (s.act2Phase === 'rock' && !s.over && t < 60 * 60) { advance(s, hand(s)); s.events.length = 0; t += 1; }
      expect(s.act2Phase).toBe('moon');
      expect(t).toBeLessThan(60 * 30);
      expect(s.lives).toBeGreaterThanOrEqual(2);
    }
  });
  it('필살을 쓰고 1.5초 안에 다시 벨 높이로 내려온다 — 가장 큰 기술의 상이 빈 하늘 기다림이 아니다', () => {
    const s = makeState({ seed: 1 });
    enterAct2(s);
    enterAct2Phase(s, 'tower');
    while (!s.stack) advance(s, { ...IDLE });
    s.player.invulnTicks = 9999;
    while (s.stack.y > 100) advance(s, { ...IDLE });
    s.wazaGauge = 100;
    advance(s, { ...IDLE, special: true });
    let t = 0, top = 0;
    while ((s.stack!.y > 100 || s.stack!.vy > 0) && t < 600) { advance(s, { ...IDLE }); t++; top = Math.max(top, s.stack!.y); }
    expect(top).toBeGreaterThan(150); // 띄우기는 띄운다(필살 자세가 풀리기 전에 다시 덮치지 않는다)
    expect(t).toBeLessThan(110);
  });
});
