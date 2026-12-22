import { expect, it } from 'vitest';
import { hudModeLabel, overtimeClock } from '../src/content';

it('야근 시각은 밤 9시에 시작해 1분에 한 시간씩 간다', () => {
  const at = (min: number): string => overtimeClock(min * 3600);
  expect([0, 2.9, 3, 4, 8, 9, 14, 15, 16, 21, 24].map(at)).toEqual([
    '밤 9시', '밤 11시', '밤 12시', '새벽 1시', '새벽 5시', '아침 6시', '아침 11시', '낮 12시', '낮 1시', '밤 6시', '밤 9시',
  ]);
  expect(hudModeLabel('tokoton', 0, null, 3 * 3600)).toBe('밤 12시');
});
