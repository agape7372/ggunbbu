// 무기별 내 최고(12판) — 저장을 오가도 남고, 깨진 값 · 모르는 무기는 버린다. 옛 저장(필드 없음)은 빈 기록
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY } from '../src/config';
import { DEFAULT_SAVE, loadSave, saveSave } from '../src/storage';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});

describe('무기별 내 최고', () => {
  it('저장하고 다시 읽으면 그대로다', () => {
    const s = loadSave();
    s.weaponBest.hammer = 12_345;
    saveSave(s);
    expect(loadSave().weaponBest).toEqual({ hammer: 12_345 });
  });
  it('깨진 값 · 모르는 무기는 버리고, 필드 없는 옛 저장은 비어 있다', () => {
    store.set(SAVE_KEY, JSON.stringify({ ...DEFAULT_SAVE, weaponBest: { sword: 'x', hammer: -5, nope: 9, pipe: 70 } }));
    expect(loadSave().weaponBest).toEqual({ pipe: 70 });
    store.set(SAVE_KEY, '{"v":1}');
    expect(loadSave().weaponBest).toEqual({});
  });
});
