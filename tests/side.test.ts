// 넓은 화면(render/side.ts) — 그림만 화면 끝까지 넓어지고, 판 자리 0 ~ 360은 그대로다.
import { afterEach, describe, expect, it } from 'vitest';
import { CAMERA, VIEW } from '../src/config';
import { fullW, leftX, rightX, setSide, SIDE_MAX, sideW, stretchX, stripBeyond } from '../src/render/side';

afterEach(() => { setSide(0); });

describe('넓은 화면 폭', () => {
  it('좁은 화면이면 예전 그대로 0 ~ 360', () => {
    setSide(0);
    expect([leftX(), rightX(), fullW()].map((n) => n + 0)).toEqual([0, VIEW.W, VIEW.W]);
    expect(stretchX(-20, 50, 20)).toBe(-20);
  });

  it('남는 띠만큼 넓어지고 바뀔 때만 true(캔버스를 다시 잡는다). 반 픽셀은 올려 끝에 실금이 안 남는다', () => {
    expect(setSide(66.9)).toBe(true);
    expect([leftX(), rightX(), fullW()]).toEqual([-67, 427, 494]);
    expect(setSide(66.2)).toBe(false);
  });

  it('이상한 값은 0, 너무 넓으면 한도에서 멈추고 남는 띠가 있다고 알린다', () => {
    setSide(Number.NaN);
    expect(sideW()).toBe(0);
    setSide(340);
    expect(sideW()).toBe(SIDE_MAX);
    expect(stripBeyond()).toBe(true);
    setSide(67);
    expect(stripBeyond()).toBe(false);
  });
});

describe('기둥 언저리에서 생기고 사라지는 것', () => {
  it('시뮬이 만들고 지우는 문턱(−20 · 380)이 화면 끝 밖으로 나가고, 멈춰 서는 자리 안쪽은 시뮬 자리 그대로다', () => {
    setSide(67);
    expect(stretchX(-20, 50, 20)).toBeCloseTo(leftX() - 20);
    expect(stretchX(VIEW.W + 20, 50, 20)).toBeCloseTo(rightX() + 20);
    for (const x of [50, 180, 310]) expect(stretchX(x, 50, 20)).toBe(x);
  });
});

it('배경은 홈이 땅선을 내리는 만큼보다 위로 더 그려져 있다 — 하늘 끝에 다른 색 띠가 안 보인다', () => {
  expect(CAMERA.BG_MAX).toBeGreaterThanOrEqual(VIEW.H - VIEW.FIELD_H);
});
