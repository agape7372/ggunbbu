// 도화선 알림 — 받는 쪽은 상점을 다시 그리며 armFuses를 또 부른다. 다 탄 도화선이 화면 전환 복제본에 남아 있으면
// 그리기 → 알림 → 그리기로 끝없이 돌아 탭이 죽었다(12-24). 알림은 1초 타이머에서만 나간다.
import { afterEach, expect, it, vi } from 'vitest';
import { armFuses, onFuseOut } from '../src/ui/packView';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); onFuseOut(() => {}); });

it('다 탄 도화선이 안 지워져도 그리기는 알리지 않고, 타이머가 1초에 한 번만 알린다', () => {
  vi.useFakeTimers();
  const burnt = { offsetParent: {}, dataset: { until: '1', span: '1000' }, querySelector: () => null, closest: (): unknown => null };
  let fuses: unknown[] = [burnt];
  vi.stubGlobal('document', { querySelectorAll: () => fuses, querySelector: () => fuses[0] ?? null });
  vi.stubGlobal('window', { setInterval: globalThis.setInterval });
  const root = {} as ParentNode;
  let told = 0;
  onFuseOut(() => { told += 1; if (told > 50) throw new Error('되부름'); armFuses(root); });
  armFuses(root);
  expect(told).toBe(0);
  vi.advanceTimersByTime(3000);
  expect(told).toBe(3);
  burnt.closest = () => ({}); // 화면 전환 복제본은 세지 않는다
  vi.advanceTimersByTime(2000);
  expect(told).toBe(3);
  fuses = [];
  vi.advanceTimersByTime(5000);
  expect(told).toBe(3);
});
