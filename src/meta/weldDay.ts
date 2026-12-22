// 이벤트 「용접의 날」 도장 — 60초 동안 가드로 가른 층 수. 수치는 config WELD_DAY 한 곳.
import { WELD_DAY } from '../config';
import type { OpGrade } from './ops';

export function weldGrade(floors: number): OpGrade | null {
  if (floors >= WELD_DAY.S) return 'S';
  if (floors >= WELD_DAY.A) return 'A';
  return floors >= WELD_DAY.B ? 'B' : null;
}

/** 다음에 노릴 도장. S면 없다 */
export function nextGrade(grade: OpGrade | null): OpGrade | null {
  if (grade === 'S') return null;
  if (grade === 'A') return 'S';
  return grade === 'B' ? 'A' : 'B';
}
