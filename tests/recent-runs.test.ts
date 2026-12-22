import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY } from '../src/config';
import { noteRecent, recentGain, recentRank } from '../src/meta/recentRuns';
import { DEFAULT_SAVE, loadSave } from '../src/storage';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});

describe('최근 열 판', () => {
  it('새 판은 뒤에 붙고, 같은 판을 다시 저장하면 마지막 칸만 바뀐다. 열 칸까지', () => {
    expect(noteRecent([1, 2], 3, false)).toEqual([1, 2, 3]);
    expect(noteRecent([1, 2, 3], 9, true)).toEqual([1, 2, 9]);
    expect(noteRecent([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 11, false)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
  it('오른 만큼만 말한다 — 여섯 판 전 · 떨어졌을 때는 0', () => {
    expect(recentGain([1, 1, 9, 9, 9])).toBe(0);
    expect(recentGain([100, 100, 100, 150, 150, 150])).toBe(50);
    expect(recentGain([9, 9, 9, 1, 1, 1])).toBe(0);
  });
  it('등수는 여섯 판부터, 셋째 안만 말한다', () => {
    expect(recentRank([1, 2, 3, 4, 9])).toBe(0);
    expect(recentRank([9, 1, 2, 3, 4, 8])).toBe(2);
    expect(recentRank([9, 8, 7, 1, 2, 6])).toBe(0);
    expect(recentRank([0, 0, 0, 0, 0, 0])).toBe(0);
  });
  it('깨진 값은 버리고, 필드 없는 옛 저장은 비어 있다', () => {
    store.set(SAVE_KEY, JSON.stringify({ ...DEFAULT_SAVE, recent: [5, 'x', -3, null, 7] }));
    expect(loadSave().recent).toEqual([5, 7]);
    store.set(SAVE_KEY, JSON.stringify({ ...DEFAULT_SAVE, recent: undefined }));
    expect(loadSave().recent).toEqual([]);
  });
});
