// 움찔(12-01 루프 1) — 서기에서 시작해 2틱에 가장 깊고, FLINCH_TICKS에 서기로 돌아온다(튀지 않음).
import { describe, it, expect } from 'vitest';
import { flinch, FLINCH_TICKS } from '../src/render/moveBody';
import { STAND, STAND_GREAT } from '../src/render/wazaBody';

describe('움찔', () => {
  for (const [name, st] of [['칼', STAND], ['대검', STAND_GREAT]] as const) {
    it(`${name}: 처음 · 끝은 서기, 2틱이 가장 깊다`, () => {
      expect(flinch(st, 0)).toEqual(st);
      expect(flinch(st, FLINCH_TICKS)).toEqual(st);
      const ys = Array.from({ length: FLINCH_TICKS + 1 }, (_, t) => flinch(st, t).head[1]);
      const deepest = ys.indexOf(Math.max(...ys));
      expect(deepest).toBeGreaterThanOrEqual(2);
      expect(deepest).toBeLessThanOrEqual(5);
      for (let t = 5; t < FLINCH_TICKS; t++) expect(ys[t + 1]).toBeLessThanOrEqual(ys[t] + 1e-9); // 일어서기는 한 방향
    });
  }
});

describe('움찔 감지 — 그리는 순서대로 moveBody 를 부른다', () => {
  it('목숨이 줄면 서 있는 몸이 숙여지고, FLINCH_TICKS 뒤 숨쉬기로 돌아온다 · 부활(목숨 늚)엔 안 움찔', async () => {
    const { makeState, advance, grantMercyLife } = await import('../src/core/sim');
    const { hurtPlayer } = await import('../src/core/combat');
    const { moveBody } = await import('../src/render/moveBody');
    const { EMPTY_INPUT } = await import('../src/core/types');
    const s = makeState();
    s.stackSpawnCd = 99999;
    for (let t = 0; t < 30; t++) { advance(s, EMPTY_INPUT); moveBody(s); }
    const calm = moveBody(s)!.head[1];
    advance(s, EMPTY_INPUT); hurtPlayer(s, 'shot');
    expect(s.player.pose).toBe('idle');
    const heads: number[] = [];
    for (let t = 0; t < FLINCH_TICKS + 4; t++) { heads.push(moveBody(s)!.head[1]); advance(s, EMPTY_INPUT); }
    expect(Math.max(...heads.slice(0, 6))).toBeGreaterThan(calm + 5); // 숙임(아래 = +y)
    expect(Math.abs(heads[FLINCH_TICKS + 2] - calm)).toBeLessThan(1.5); // 숨쉬기 폭 안으로 돌아옴
    // 부활 — 목숨이 늘 때는 움찔하지 않는다
    s.lives = 0; s.over = 'gameover'; moveBody(s);
    for (let t = 0; t < FLINCH_TICKS; t++) advance(s, EMPTY_INPUT);
    grantMercyLife(s);
    expect(Math.abs(moveBody(s)!.head[1] - calm)).toBeLessThan(1.5);
  });
});
