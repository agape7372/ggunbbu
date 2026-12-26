import { describe, expect, it } from 'vitest';
import { drawWeather, overcast, weatherOf } from '../src/render/weather';

const tally = (month: number): Record<string, number> => {
  const n: Record<string, number> = {};
  for (let seed = 0; seed < 4000; seed++) { const k = weatherOf(seed * 7919, seed % 4, month); n[k] = (n[k] ?? 0) + 1; }
  return n;
};

describe('판마다 다른 날씨', () => {
  it('같은 시드 · 구역 · 달이면 늘 같다', () => {
    for (let s = 0; s < 50; s++) expect(weatherOf(s * 31337, s % 4, 11)).toBe(weatherOf(s * 31337, s % 4, 11));
  });
  it('눈은 겨울에만, 비는 겨울 밖에만 온다. 맑은 판이 가장 많다', () => {
    const winter = tally(11);
    const summer = tally(6);
    const mild = tally(3);
    expect([winter.rain, summer.snow, mild.snow]).toEqual([undefined, undefined, undefined]);
    expect(winter.snow / 4000).toBeCloseTo(0.22, 1);
    expect(summer.rain / 4000).toBeCloseTo(0.24, 1);
    for (const n of [winter, summer, mild]) expect(Math.max(...Object.values(n))).toBe(n.clear);
  });
  it('해는 구름 · 비 · 눈에만 가린다', () => {
    expect((['clear', 'cloud', 'wind', 'rain', 'fog', 'snow'] as const).filter(overcast)).toEqual(['cloud', 'rain', 'snow']);
  });
  it('안개는 원경을 다 지우지 않는다(윤곽이 비친다)', () => {
    const alphas: number[] = [];
    const c = {
      globalAlpha: 1, save() {}, restore() {}, beginPath() {}, moveTo() {}, ellipse() {}, arc() {}, closePath() {},
      fill() { alphas.push(this.globalAlpha); },
    };
    drawWeather(c as unknown as CanvasRenderingContext2D, 'fog', 0, '#fff');
    expect(alphas.length).toBeGreaterThan(0);
    for (const a of alphas) expect(a).toBeLessThan(0.85);
  });
});
