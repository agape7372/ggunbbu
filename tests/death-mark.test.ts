import { expect, it } from 'vitest';
import type { LossWhy } from '../src/core/types';
import { drawDeathMark } from '../src/render/deathMark';

it('쓰러진 자국 — 번개와 맞은 것만, 서로 다르게. 깔림은 건물이 말해 준다', () => {
  const trace = (why: LossWhy | undefined): string => {
    const calls: string[] = [];
    const ctx = new Proxy({}, { get: (_, k) => () => { calls.push(String(k)); }, set: () => true });
    drawDeathMark(ctx as unknown as CanvasRenderingContext2D, why, 0, 0);
    return calls.join();
  };
  for (const why of [undefined, 'crush', 'pinTime', 'pinZ', 'landmark'] as const) expect(trace(why)).toBe('');
  expect(trace('bolt')).not.toBe('');
  expect(trace('rock')).not.toBe(trace('bolt'));
  for (const why of ['shot', 'boss', 'pile'] as const) expect(trace(why)).toBe(trace('rock'));
});
