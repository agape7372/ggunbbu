// 일어서기(loop6 가3) — 깔림 탈출 · 부활 틱에 이미 선 몸이 없고, GETUP_TICKS에 대기 몸과 이음매 없이 같으며, 그동안 움찔이 끼지 않는다.
import { describe, it, expect } from 'vitest';
import { getUp, GETUP_TICKS, moveBody } from '../src/render/moveBody';
import { STAND, STAND_GREAT } from '../src/render/wazaBody';
import { GREAT_L, SWORD_L } from '../src/render/sprites';
import { advance, grantMercyLife, makeState } from '../src/core/sim';
import { EMPTY_INPUT, type GameState } from '../src/core/types';

describe('일어서기 — 순수 계산', () => {
  for (const [name, st, L] of [['칼', STAND, SWORD_L], ['대검', STAND_GREAT, GREAT_L]] as const) {
    it(`${name}: +0은 웅크림 · 끝은 서기 · 발은 땅`, () => {
      const low = getUp(st, 0, L);
      expect(-low.head[1]).toBeLessThan(-st.head[1] - 15); // 몸 높이(머리) — 선 몸보다 15px 넘게 낮다
      expect(getUp(st, GETUP_TICKS, L)).toEqual(st);
      for (let t = 0; t <= GETUP_TICKS; t++) {
        const b = getUp(st, t, L);
        expect(b.fF[1]).toBe(0);
        expect(b.fB[1]).toBe(0);
        expect(b.hF[1] + Math.sin(b.sa) * L * b.sl).toBeLessThanOrEqual(0.5); // 칼끝이 땅 밑으로 안 간다
      }
      const ys = Array.from({ length: GETUP_TICKS + 1 }, (_, t) => getUp(st, t, L).head[1]);
      expect(Math.max(...ys)).toBe(ys[3]); // 예비 — 3틱이 가장 낮다
      for (let t = 3; t < GETUP_TICKS; t++) expect(ys[t + 1]).toBeLessThanOrEqual(ys[t] + 1e-9); // 그 뒤로는 솟기만
    });
  }
});

/** 서 있는 판 — 30틱 돌려 대기 몸을 쥔다 */
function calmState(): GameState {
  const s = makeState();
  s.stackSpawnCd = 99999;
  for (let t = 0; t < 30; t++) { advance(s, EMPTY_INPUT); moveBody(s); }
  return s;
}
/** 풀린 틱부터 그리며 머리 높이를 모은다 */
function heads(s: GameState, n: number): number[] {
  const out: number[] = [];
  for (let t = 0; t < n; t++) { out.push(moveBody(s)!.head[1]); advance(s, EMPTY_INPUT); }
  return out;
}
function expectGetUp(ys: number[], calm: number): void {
  expect(ys[0]).toBeGreaterThan(calm + 15); // +0에 선 몸이 없다
  for (let t = 3; t < GETUP_TICKS; t++) expect(ys[t + 1]).toBeLessThanOrEqual(ys[t] + 1e-9); // 움찔 꺾임(다시 숙임) 없음
  expect(Math.abs(ys[GETUP_TICKS] - calm)).toBeLessThan(1.5); // 대기 숨 폭 안
}

describe('일어서기 — 그리는 순서대로 moveBody 를 부른다', () => {
  it('깔림 시간 초과(목숨이 같은 틱에 준다) — 움찔 대신 일어선다', () => {
    const s = calmState();
    const calm = moveBody(s)!.head[1];
    s.lives -= 1; s.player.pose = 'pinned'; moveBody(s); // 깔림 진입 — 목숨이 준다
    for (let t = 0; t < 5; t++) { s.tick += 1; moveBody(s); } // 깔린 동안(건물이 없어 advance면 바로 풀린다 — 틱만 흘린다)
    s.lives -= 1; s.player.pose = 'idle'; s.player.poseTick = 0; // 시간 초과로 풀림
    expectGetUp(heads(s, GETUP_TICKS + 2), calm);
  });

  it('부활 — 게임오버 동안 멈춘 틱이 남긴 움찔이 겹치지 않는다', () => {
    const s = calmState();
    const calm = moveBody(s)!.head[1];
    s.lives = 0; s.player.pose = 'dead'; s.over = 'gameover'; moveBody(s);
    for (let t = 0; t < 30; t++) { advance(s, EMPTY_INPUT); moveBody(s); } // 틱이 멈춰 있다
    grantMercyLife(s);
    expectGetUp(heads(s, GETUP_TICKS + 2), calm);
  });
});
