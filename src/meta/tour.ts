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

/** 채마다 깬 시각(누적 틱) → 채마다 걸린 틱 */
export function tourLaps(marks: readonly number[]): number[] {
  return marks.map((tick, i) => tick - (marks[i - 1] ?? 0));
}

/** 저장된 구간 기록 확인 — 채마다 하나씩, 늘어나는 순서, 마지막이 최고 기록과 같아야 한다. 아니면 비운다(비교만 안 뜬다) */
export function validTourMarks(raw: unknown, best: number): number[] {
  if (!Array.isArray(raw) || raw.length !== TOUR.P.length || raw[raw.length - 1] !== best) return [];
  return raw.every((v, i) => Number.isInteger(v) && v > (i ? raw[i - 1] : 0)) ? [...raw] : [];
}
