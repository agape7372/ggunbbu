// 버터바 챌린지 결과 카드의 글 — 옛 끝 화면은 빈 종이에 점수 한 줄이라 최고 기록도 다시 하기도 없었다.
import { describe, expect, it } from 'vitest';
import { butterEnd } from '../src/content';

describe('버터바 챌린지 결과', () => {
  it('덜 베면 남은 개수를, 다 베면 남은 말 없이 끝낸다', () => {
    const short = butterEnd({ score: 1000, prev: 5000, got: 3, total: 4 });
    expect(short.title).toBe('시간 끝');
    expect(short.progress).toBe('다 베기까지 1개');
    expect(short.rows).toEqual([['점수', '1,000', true], ['벤 버터바', '3/4']]);
    const all = butterEnd({ score: 9000, prev: 5000, got: 4, total: 4 });
    expect(all.title).toBe('다 베었다');
    expect(all.progress).toBe('');
  });
  it('최고 기록 줄: 못 넘으면 옛 최고, 넘으면 새 최고와 갱신, 없으면 없다고', () => {
    expect(butterEnd({ score: 1000, prev: 5000, got: 1, total: 4 }).foot).toBe('최고 5,000');
    expect(butterEnd({ score: 9000, prev: 5000, got: 4, total: 4 }).foot).toBe('최고 9,000 · 기록 갱신');
    expect(butterEnd({ score: 0, prev: 0, got: 0, total: 4 }).foot).toBe('아직 기록 없음');
  });
});
