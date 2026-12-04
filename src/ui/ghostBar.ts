// 위 막대 피해 잔상 — 채움은 새 값으로 바로 가고, 옛 값 자리에 옅은 먹 조각이 남았다 따라온다.
// 순수 계산만 둔다(DOM · 시계 없음). 시간은 판 틱에서 환산한 초를 받아 일시정지에 같이 멎는다.
// 타이밍 근거: 위키 game-refs/health-bar-feel.md §4 (0.2초 버티기 → 0.25초 smoothstep).

import { BAR_GHOST } from '../config';

export interface GhostMove { from: number; to: number; t0: number }

const smooth = (u: number): number => u * u * (3 - 2 * u);

/** 잔상 위치 — from에서 HOLD초 버티다 CHASE초 동안 smoothstep으로 to에 닿는다 */
export function ghostAt(m: GhostMove, now: number): number {
  const e = now - m.t0 - BAR_GHOST.HOLD;
  if (e <= 0) return m.from;
  const u = Math.min(e / BAR_GHOST.CHASE, 1);
  return m.from + (m.to - m.from) * smooth(u);
}

/**
 * 채움이 새 값(fill)이 됐을 때 잔상을 어떻게 이을까.
 * - 줄었다: 지금 잔상 위치에서 다시 시작(이동 중에 또 맞아도 점프하지 않는다 — 채움 자리가 아니다)
 * - 늘었다 · 처음 · 시계가 되돌아갔다: 잔상 없이 채움에 붙인다
 */
export function nextGhost(prev: GhostMove | null, prevFill: number, fill: number, now: number): GhostMove {
  if (!prev || fill >= prevFill || now < prev.t0) return { from: fill, to: fill, t0: now };
  return { from: ghostAt(prev, now), to: fill, t0: now };
}

/** 잔상이 다 따라왔나 — 따라왔으면 매 프레임 DOM을 건드리지 않는다 */
export const ghostDone = (m: GhostMove, now: number): boolean => now - m.t0 >= BAR_GHOST.HOLD + BAR_GHOST.CHASE;
