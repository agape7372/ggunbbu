// 최근 아케이드 점수 — 경력증명서가 건물 줄로 그린다. 오래된 것부터.

export const RECENT_MAX = 10;

/** 이번 판 점수를 적는다. 한 판에 여러 번 저장하므로 같은 판(again)이면 마지막 칸을 고친다 */
export function noteRecent(list: readonly number[], score: number, again: boolean): number[] {
  return [...(again ? list.slice(0, -1) : list), score].slice(-RECENT_MAX);
}

/** 마지막 판이 최근 판들 중 몇 등인가 — 여섯 판부터 보고, 셋째 밖이면 0(나무라지 않는다) */
export function recentRank(list: readonly number[]): number {
  if (list.length < 6) return 0;
  const last = list[list.length - 1];
  const rank = 1 + list.filter((n) => n > last).length;
  return last > 0 && rank <= 3 ? rank : 0;
}

/** 뒤 절반 평균이 앞 절반보다 몇 % 높은가 — 여섯 판부터 보고, 안 올랐으면 0(나무라지 않는다) */
export function recentGain(list: readonly number[]): number {
  if (list.length < 6) return 0;
  const half = Math.floor(list.length / 2);
  const mean = (a: readonly number[]): number => a.reduce((s, n) => s + n, 0) / a.length;
  const before = mean(list.slice(0, half));
  return before > 0 ? Math.max(0, Math.round((mean(list.slice(-half)) / before - 1) * 100)) : 0;
}
