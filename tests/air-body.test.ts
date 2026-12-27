// 뛴 몸과 받아 낸 몸 — 솟음 · 꼭대기 · 떨어짐이 몸만 보고 갈리고, 가드로 받은 무게가 무릎에 실린다. 이펙트는 몸을 오래 덮지 않는다
import { describe, expect, it } from 'vitest';
import { advance, makeState } from '../src/core/sim';
import { EMPTY_INPUT, type WeaponId } from '../src/core/types';
import { bladeReact, drawBladeFx, resetBladeFx, updateBladeFx, type FxPart } from '../src/render/bladeFx';
import { brace, BRACE_TICKS, moveBody, noteBrace } from '../src/render/moveBody';
import type { Body } from '../src/render/sprites';

const NO_STACK = 99999;
/** 뛰어오른 뒤 틱마다 그린 몸. cutAt = 그 틱에 벤다 */
function leap(cutAt = -1, w: WeaponId = 'sword'): Body[] {
  const s = makeState({ seed: 7 });
  s.weapon = w;
  s.stack = null; s.stackSpawnCd = NO_STACK;
  for (let t = 0; t < 5; t++) { advance(s, EMPTY_INPUT); moveBody(s); }
  const out: Body[] = [];
  for (let t = 0; t < 90; t++) {
    advance(s, { ...EMPTY_INPUT, jump: t === 0, attack: t === cutAt });
    out.push(moveBody(s)!);
  }
  return out;
}

describe('뛰기 — 세 자세가 제 몫만큼 보인다', () => {
  const b = leap();
  const tall = (x: Body): number => Math.max(x.fF[1], x.fB[1]) - x.head[1];
  it('솟는 동안은 길게 뻗고 꼭대기에서 웅크린다', () => {
    expect(tall(b[15])).toBeGreaterThan(tall(b[46]) + 10);
  });
  it('떨어지는 동안은 칼이 머리 위에 있다 — 내려오는 건물을 벨 채비', () => {
    for (const t of [70, 80, 88]) expect(Math.sin(b[t].sa), `${t}틱`).toBeLessThan(-0.5);
    expect(Math.sin(b[15].sa)).toBeGreaterThan(0.3); // 솟을 땐 뒤로 끌린다
  });
  it('공중에서 벤 칼이 6틱 안에 한 바퀴를 헛돌지 않는다', () => {
    for (const cut of [12, 40]) {
      const c = leap(cut, 'iron'); // 앞에서 뒤로 넘겨 베는 무기
      // 베기가 끝나고 뛴 자세로 돌아오는 구간 — 칼이 도는 양을 모두 더한다
      let turn = 0;
      for (let t = cut + 6; t < cut + 16; t++) {
        const d = c[t + 1].sa - c[t].sa;
        turn += Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
      }
      expect(turn, `${cut}틱에 벰`).toBeLessThan(Math.PI * 1.1);
    }
  });
});

describe('가드로 받은 무게', () => {
  it('무릎이 꺾였다가 솟으며 돌아온다 · 땅에서는 발이 바닥에 남는다', () => {
    const s = makeState({ seed: 7 });
    s.stack = null; s.stackSpawnCd = NO_STACK;
    const hold = { ...EMPTY_INPUT, guard: true };
    for (let t = 0; t < 20; t++) { advance(s, hold); moveBody(s); }
    const calm = moveBody(s)!;
    noteBrace(s.tick);
    const hips: number[] = [];
    for (let t = 0; t <= BRACE_TICKS; t++) {
      const m = moveBody(s)!;
      hips.push(m.hip[1] - calm.hip[1]);
      expect(m.fF[1], '앞발').toBe(calm.fF[1]);
      expect(m.fB[1], '뒷발').toBe(calm.fB[1]);
      advance(s, hold);
    }
    expect(Math.max(...hips)).toBeGreaterThan(6);
    expect(hips.indexOf(Math.max(...hips))).toBeLessThan(5); // 빨리 꺾이고 천천히 편다
    expect(Math.min(...hips)).toBeLessThan(-0.5);
    expect(hips[BRACE_TICKS]).toBeCloseTo(0, 1);
  });
  it('공중에서는 다리가 딸려 올라간다', () => {
    const b = leap()[46];
    expect(brace(b, 3, true).fF[1]).toBeLessThan(b.fF[1] - 3);
  });
});

describe('이펙트가 몸을 덮지 않는다 — 묵은 획은 졸라맨 뒤로', () => {
  /** 그 겹에 그린 붓질 수 */
  const marks = (part: FxPart): number => {
    let n = 0;
    const ctx = new Proxy({}, { get: (_t, k) => () => { if (k === 'fill' || k === 'stroke' || k === 'fillRect') n++; }, set: () => true });
    drawBladeFx(ctx as unknown as CanvasRenderingContext2D, 0, part);
    return n;
  };
  it('맞은 순간은 앞에서 터지고 두 틱 뒤에는 뒤로 물러난다', () => {
    const s = makeState({ seed: 7 });
    s.weapon = 'hammer';
    s.player.pose = 'attack';
    resetBladeFx();
    bladeReact(s, { kind: 'hit', lane: 0, y: 120, combo: 10 });
    expect(marks('new')).toBeGreaterThan(0);
    expect(marks('old')).toBe(0);
    expect(marks('all')).toBe(marks('new'));
    for (let t = 0; t < 3; t++) updateBladeFx(1 / 60);
    expect(marks('new')).toBe(0);
    expect(marks('old')).toBeGreaterThan(0);
  });
});
