// 판 안에서 읽히는가 — 큰 안내 글(금고 · 도감 · 용접)은 잔해 더미와 깔림 쪽지에 안 가리고, 화산탄은 먹 꼬리를 단다
import { describe, expect, it } from 'vitest';
import { makeState } from '../src/core/sim';
import type { FallingStack, GameState } from '../src/core/types';
import { NOTICE_CLEAR, noticeY } from '../src/render/notice';
import { rockTail } from '../src/render/sprites';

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

describe('화산탄 먹 꼬리', () => {
  it('빠를수록 길고 30px에서 멈춘다. 튕겨 오르거나 막 떨어지는 돌엔 없다', () => {
    expect(rockTail(-200)).toBeLessThan(rockTail(-400));
    expect(rockTail(-2000)).toBe(30);
    expect([rockTail(120), rockTail(0), rockTail(-40)]).toEqual([0, 0, 0]);
  });
});
