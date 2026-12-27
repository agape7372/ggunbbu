// 넓은 화면 옆 띠 — 번쩍이 가운데 기둥만 물들이면 상자로 보인다(12-26, 416×657). 띠도 캔버스와 같은 셈으로 물든다
import { afterEach, describe, expect, it } from 'vitest';
import { PALETTE } from '../src/config';
import { flash, inkFrame, pageTint, resetScreenFx, setFlashLevel, stepScreenFx } from '../src/render/screenfx';

afterEach(() => { resetScreenFx(); setFlashLevel(2); });

describe('옆 띠 물들이기', () => {
  it('아무 일 없으면 종이색 그대로', () => {
    expect(pageTint('#F4F1E8', true)).toBe('#F4F1E8');
    expect(pageTint('rgb(240, 238, 228)', true)).toBe('rgb(240, 238, 228)');
  });

  it('번쩍은 띠 전체에, 색은 알파만큼 섞이고 식으면 돌아온다', () => {
    flash({ color: '#FF0000', a: 0.5, ticks: 2 });
    expect(pageTint('#000000', false)).toBe('rgb(128,0,0)');
    expect(pageTint('rgb(0, 0, 0)', true)).toBe('rgb(128,0,0)');
    stepScreenFx(); stepScreenFx();
    expect(pageTint('#000000', false)).toBe('#000000');
  });

  it('반전은 필드 띠만 뒤집는다 · 번쩍임 끄면 안 물든다', () => {
    inkFrame(3);
    expect(pageTint('#FFFFFF', true)).toBe('rgb(0,0,0)');
    expect(pageTint(PALETTE.BG, false)).toBe(PALETTE.BG);
    resetScreenFx();
    setFlashLevel(0);
    flash({ color: '#FF0000', a: 0.5, ticks: 4 });
    expect(pageTint('#000000', false)).toBe('#000000');
  });
});
