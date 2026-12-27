// 닫은 일감 알림(12-27) — 해 본 사람에게만, 열려 있으면 안 뜬다.
import { expect, it } from 'vitest';
import { closedPlayed } from '../src/meta/closed';
import { DEFAULT_SAVE, readSave } from '../src/storage';

const shut = (): boolean => false;
const base = () => structuredClone(DEFAULT_SAVE);

it('해 본 적 없는 사람 · 열린 일감은 알리지 않는다', () => {
  expect(closedPlayed(base(), shut)).toEqual([]);
  expect(closedPlayed({ ...base(), bestTokoton: 120_000, weldBest: 9 }, () => true)).toEqual([]);
});

it('기록이 남은 닫은 일감만 이름을 댄다', () => {
  expect(closedPlayed({ ...base(), bestTokoton: 120_000 }, shut)).toEqual(['야근']);
  expect(closedPlayed({ ...base(), weldBest: 9, bestTokoton: 1 }, shut)).toEqual(['야근', '이벤트 스테이지']);
});

it('알린 표시는 저장을 오간다', () => {
  expect(readSave({ ...base() })?.closedTold).toBe(false);
  expect(readSave({ ...base(), closedTold: true })?.closedTold).toBe(true);
});
