// 큰 안내 글(금고 · 도감 · 용접) 높이 — 잔해 더미와 깔림 쪽지에 안 가린다
import { describe, expect, it } from 'vitest';
import { makeState } from '../src/core/sim';
import type { FallingStack, GameState } from '../src/core/types';
import { NOTICE_CLEAR, noticeY } from '../src/render/notice';

const at = (y: number, floors: number): GameState => {
  const s = makeState();
  const st = { y, floors: Array.from({ length: floors }, () => ({ h: 68 })) } as unknown as FallingStack;
  return Object.assign(s, { stack: st });
};

describe('큰 안내 글 높이', () => {
  it('건물이 다 사라지면 잔해 더미 위에 쓴다', () => {
    expect(noticeY(Object.assign(makeState(), { stack: null }), 0)).toBe(NOTICE_CLEAR);
  });
  it('한 층만 남아 깔려도 쪽지 위로 올라간다', () => {
    expect(noticeY(at(0, 1), 0)).toBe(NOTICE_CLEAR);
  });
  it('남은 건물이 높으면 지붕 위, 지붕이 화면 밖이면 건물 밑이다', () => {
    expect(noticeY(at(60, 4), 0)).toBeGreaterThan(60 + 4 * 68);
    expect(noticeY(at(300, 5), 0)).toBeLessThan(300);
  });
});
