// 상점 칸 상태 — 보유가 지갑보다 먼저다(이미 가진 걸 「사기」로 다시 그리면 이중 결제 버튼이 된다)
import { describe, expect, it } from 'vitest';
import { BACK_MIN, backSpot, cardState } from '../src/ui/shopView';

describe('상점 칸 상태', () => {
  it('보유면 지갑과 상관없이 보유', () => {
    expect(cardState(true, 0, 300)).toBe('owned');
    expect(cardState(true, 999, 300)).toBe('owned');
  });

  it('값과 같으면 살 수 있다, 하나 모자라면 모자람', () => {
    expect(cardState(false, 300, 300)).toBe('ok');
    expect(cardState(false, 299, 300)).toBe('short');
  });
});

describe('「보던 곳으로」 — 목록 아래에서 고르고 큰 칼까지 끌려 올라왔을 때', () => {
  it('멀리 끌려 올라오면 보던 자리를 기억한다', () => {
    expect(backSpot(-1200, 1356)).toBe(1356);
  });
  it('큰 칼이 보이거나 바로 밑 줄에서 고르면 단추가 없다', () => {
    expect(backSpot(40, 0)).toBeNull();
    expect(backSpot(-BACK_MIN, 360)).toBeNull();
  });
});
