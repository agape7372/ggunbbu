// 깔림 유예(9판 · 사용자 승인 12-18): 마지막 한 층이 Z 한 번에 깨질 만하면 목숨을 PIN_GRACE_TICKS 늦게 뺀다.
// 그 사이 Z로 깨면 목숨 · 콤보를 안 잃는다. 두 층 이상 · 단단한 층은 예전처럼 바로 뺀다.
import { describe, it, expect } from 'vitest';
import { makeState, advance } from '../src/core/sim';
import { makeFloor, makeStack } from '../src/core/building';
import { EMPTY_INPUT, type GameState, type InputFrame, type JuiceEvent, type Material } from '../src/core/types';
import { PLAYER } from '../src/config';

const step = (s: GameState, f: InputFrame = EMPTY_INPUT): JuiceEvent[] => { advance(s, f); const e = s.events.slice(); s.events.length = 0; return e; };
const lost = (ev: JuiceEvent[]) => ev.filter((e) => e.kind === 'lifeLost').length;

/** 땅에 선 몸 위로 층 몇 개가 막 내려앉는 판 — 다음 틱에 깔린다 */
function crushed(mats: Material[]): { s: GameState; ev: JuiceEvent[] } {
  const s = makeState({ seed: 3 });
  s.hat = false; s.player.invulnTicks = 0; s.combo = 30;
  s.stack = makeStack({ variant: 'building', theme: 'europe', floors: mats.map(makeFloor), y: 1, vy: -300 });
  const ev = step(s);
  return { s, ev };
}

describe('깔림 유예', () => {
  it('마지막 한 층(약한 층)에 깔리면 그 틱엔 목숨이 안 빠지고, 바로 Z로 깨면 목숨 · 콤보가 그대로다', () => {
    const { s, ev } = crushed(['weak']);
    expect(s.player.pose).toBe('pinned');
    expect(lost(ev)).toBe(0);
    const lives = s.lives;
    // 깔린 쿵(hurt)의 히트스톱 동안 누른 Z도 버퍼에 남아 풀리자마자 나간다
    const ev2 = [...step(s, { ...EMPTY_INPUT, attack: true })];
    for (let t = 0; t < 30 && s.stack; t++) ev2.push(...step(s));
    expect(s.stack).toBeNull();
    expect(lost(ev2)).toBe(0);
    expect(s.lives).toBe(lives);
    expect(s.combo).toBe(30);
    expect(ev2.some((e) => e.kind === 'pinEscape')).toBe(true);
  });
  it('가만히 있으면 (쿵의 히트스톱 +) PIN_GRACE_TICKS 뒤에 한 번만 빠지고 콤보가 끊긴다', () => {
    const { s } = crushed(['mid']);
    const lives = s.lives;
    let n = 0;
    for (let t = 0; t < PLAYER.PIN_GRACE_TICKS + 40; t++) n += lost(step(s));
    expect(n).toBe(1);
    expect(s.lives).toBe(lives - 1);
    expect(s.combo).toBe(0);
  });
  it('가드로 빠져나가면 늦춘 목숨을 그때 뺀다 — Z를 같이 눌러도(가드가 이긴다, 코드 검토 12-18)', () => {
    const { s, ev: ev0 } = crushed(['weak']);
    expect(lost(ev0)).toBe(0);
    const lives = s.lives;
    const both = { ...EMPTY_INPUT, guard: true, attack: true };
    const ev = [...step(s, both)];
    for (let t = 0; t < 30 && s.player.pose === 'pinned'; t++) ev.push(...step(s, both));
    expect(lost(ev)).toBe(1);
    expect(s.lives).toBe(lives - 1);
    expect(s.player.pose).not.toBe('pinned');
  });
  it('두 층 이상이거나 Z로 안 깨지는 층이면 예전처럼 깔린 틱에 바로 뺀다', () => {
    expect(lost(crushed(['weak', 'weak']).ev)).toBe(1);
    expect(lost(crushed(['lobby']).ev)).toBe(1);
  });
});
