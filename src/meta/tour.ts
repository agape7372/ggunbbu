// 이벤트 「명물 네 채」 기록 — 넷을 다 부순 시간(틱). 수치는 config TOUR 한 곳.
import { TOUR, TPS } from '../config';
import type { OpGrade } from './ops';

/** 도장 문턱(틱). B = 한도 안에 넷 다 */
export const TOUR_TICKS: Readonly<Record<OpGrade, number>> = { S: TOUR.S_SEC * TPS, A: TOUR.A_SEC * TPS, B: TOUR.LIMIT_SEC * TPS };

/** 넷을 다 부순 시간 → 도장. 0 = 넷을 다 못 깼다 */
export function tourGrade(ticks: number): OpGrade | null {
  if (ticks <= 0 || ticks > TOUR_TICKS.B) return null;
  if (ticks <= TOUR_TICKS.S) return 'S';
  return ticks <= TOUR_TICKS.A ? 'A' : 'B';
}
