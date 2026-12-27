// 상태 표시줄 글자 — 어두운 모드 폰에서 한지 바탕 위 시계가 흰 글자로 사라지지 않게(12-27).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const setStyle = vi.fn(() => Promise.resolve());
beforeEach(() => {
  vi.resetModules();
  setStyle.mockClear();
  vi.stubGlobal('window', { Capacitor: { Plugins: { SystemBars: { setStyle } } } });
});
afterEach(() => vi.unstubAllGlobals());

it('띠가 한지 위에 있을 때만(위 인셋 > 0) 한 번 먹색으로 바꾼다', async () => {
  const { inkBars } = await import('../src/platform/native');
  inkBars(0); // 옛 웹뷰 — 셸이 어두운 띠를 따로 둔다
  expect(setStyle).not.toHaveBeenCalled();
  inkBars(34);
  inkBars(34);
  expect(setStyle).toHaveBeenCalledTimes(1);
  expect(setStyle).toHaveBeenCalledWith({ style: 'LIGHT' });
});

it('웹 · 플러그인 없는 셸에선 아무 일도 없다', async () => {
  vi.stubGlobal('window', {});
  const { inkBars } = await import('../src/platform/native');
  expect(() => inkBars(34)).not.toThrow();
});
