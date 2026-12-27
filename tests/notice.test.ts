// 판 안에서 읽히는가 — 큰 안내 글(금고 · 도감 · 용접)은 잔해 더미와 깔림 쪽지에 안 가리고, 화산탄은 먹 꼬리를 단다
import { describe, expect, it } from 'vitest';
import { makeState } from '../src/core/sim';
import type { FallingStack, GameState } from '../src/core/types';
import { clearNote, holdSide, NOTE_LEFT, NOTICE_CLEAR, noteRight, noticeSide, noticeTop, noticeY, SIDE_HOLD, type NoticeSpot } from '../src/render/notice';
import { ACT2, PLAYER } from '../src/config';
import { stepEntities } from '../src/core/act2';
import { ROCK_H, ROCK_PIECES, rockTail } from '../src/render/sprites';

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
  it('막아서 튕긴 건물의 지붕이 잠깐 화면 밖으로 솟아도 글은 있던 쪽에 남는다', () => {
    const [low, high] = [at(60, 4), at(300, 4)];
    expect([noticeSide(low, 0), noticeSide(high, 0)]).toEqual(['sky', 'under']);
    const spot: NoticeSpot = { side: 'sky', off: 0 };
    for (let i = 1; i < SIDE_HOLD; i++) holdSide(spot, 'under');
    expect(noticeY(high, 0, holdSide(spot, 'sky'))).toBe(470); // 돌아왔다 — 세던 것도 처음부터
    for (let i = 1; i < SIDE_HOLD; i++) expect(holdSide(spot, 'under')).toBe('sky');
    expect(noticeY(high, 0, holdSide(spot, 'under'))).toBeLessThan(300);
  });
  it('완파 자막 판이 떠 있으면 그 밑으로 비킨다 — 높이 떠 있어도 화면에서 같은 자리, 둘째 글은 한 줄 더 밑', () => {
    expect(noticeTop(null, 0, 0)).toBe(-Infinity);
    expect(noticeTop(200, 0, 0)).toBeGreaterThan(200);
    expect(noticeTop(200, 80, 0) + 80).toBe(noticeTop(200, 0, 0));
    expect(noticeTop(200, 0, -40)).toBe(noticeTop(200, 0, 0) + 40);
  });
});

describe('화산탄 먹 꼬리', () => {
  it('빠를수록 길고 30px에서 멈춘다. 튕겨 오르거나 막 떨어지는 돌엔 없다', () => {
    expect(rockTail(-200)).toBeLessThan(rockTail(-400));
    expect(rockTail(-2000)).toBe(30);
    expect([rockTail(120), rockTail(0), rockTail(-40)]).toEqual([0, 0, 0]);
  });
});

describe('떨어지는 돌', () => {
  const rock = (mode: GameState['mode'], y: number, vy: number): GameState => {
    const s = Object.assign(makeState(), { mode });
    s.entities.push({ kind: 'rock', lane: 0, y, vy, hp: 1 });
    return s;
  };
  it('더미 한 단에 하나가 앉고, 머리만큼은 커서 목숨을 뺏는 것으로 보인다', () => {
    expect(ROCK_H).toBeLessThanOrEqual(ACT2.ROCK_PILE_H);
    expect(ROCK_H).toBeGreaterThan(PLAYER.H / 2);
  });
  it('조각 넷은 돌 안에서 나온다', () => {
    for (const p of ROCK_PIECES) for (const [x, y] of p) expect(Math.abs(x) <= 22 && Math.abs(y) <= ROCK_H / 2).toBe(true);
  });
  it('더미가 안 쌓이는 1막에선 땅에서 깨지고, 2막에선 쌓인다', () => {
    const land = (mode: GameState['mode']) => { const s = rock(mode, 1, -400); stepEntities(s); return s.events.find((e) => e.kind === 'land'); };
    expect(land('act1')?.rockBreak).toBe(true);
    expect(land('act2')?.rockBreak).toBeUndefined();
  });
});

// 「미션 · 가드 다섯 번」이 콤보 도장 위에 얹혀 둘 다 못 읽었다(12-27 캡처). 「실적 · …」과 「도감 · …」은 같은 순간에 뜬다
describe('가운데 자막과 겹치지 않는다', () => {
  const band = [204, 246] as const;
  it('같은 높이에 선 큰 안내 글은 자막 밑으로, 다른 높이면 그대로', () => {
    for (const y of [200, 230, 270]) expect(clearNote(y, band)).toBeGreaterThan(246 + 26);
    for (const y of [150, 320]) expect(clearNote(y, band)).toBe(y);
    expect(clearNote(230, null)).toBe(230);
  });
  it('콤보 도장과 부딪치면 자막이 왼쪽으로 물러서고, 한번 물러서면 돌아오지 않는다', () => {
    const hit = { left: 228, top: 190, bottom: 260 };
    const end = noteRight(band, hit, 265);
    expect(end).toBeLessThan(228);
    expect(end - NOTE_LEFT).toBeGreaterThan(150);
    expect(noteRight(band, null, end)).toBe(end);
    expect(noteRight(band, { ...hit, left: 280 }, 265)).toBe(265); // 글이 도장까지 안 닿는다
    expect(noteRight(band, { ...hit, top: 300, bottom: 360 }, 265)).toBe(265); // 높이가 다르다
    expect(noteRight(band, { ...hit, left: 90 }, 265)).toBe(265); // 설 자리가 없으면 그대로
  });
});
