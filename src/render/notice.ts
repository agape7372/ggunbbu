// 판 위 큰 안내 글의 자리 — 그리기는 renderer popups, 여기는 높이 셈만(시험이 읽는다)
import { PLAYER } from '../config';
import type { GameState } from '../core/types';

/** 이 높이 밑은 완파 잔해 더미(200)와 깔림 쪽지(267)가 덮는다 — 큰 안내 글은 그 위에 쓴다(12-26 캡처). 글 밑선 = 이 값 + 30 */
export const NOTICE_CLEAR = 250;

/** 큰 안내 글(금고 · 도감 · 용접) 높이 — 깨는 순간 머리 위는 잔해와 남은 건물이라 안 읽힌다(9판 실측 캡처). 남은 건물 지붕 위 하늘에 쓴다.
 *  건물이 다 사라졌거나 한 층만 남았으면 잔해 더미와 깔림 쪽지 위(NOTICE_CLEAR). 너무 높으면 HUD 밑에서 멈춘다. 그 건물이 살아 있는 동안 그릴 때마다 다시 잰다 */
export function noticeY(s: GameState, cam: number): number {
  const st = s.stack;
  const ceil = 470 + cam; // 화면 맨 위에서 HUD와 글 한 줄을 뺀 높이
  if (!st?.floors.length) return Math.min(ceil, Math.max(NOTICE_CLEAR, s.player.y + PLAYER.H + 20));
  const top = Math.max(NOTICE_CLEAR, st.y + st.floors.reduce((h, f) => h + f.h, 0) + 24);
  if (top <= ceil) return top;
  if (st.y <= 150) return ceil;
  // 지붕이 화면 위로 솟으면 건물 밑 빈 하늘로 — 벽에 겹치면 못 읽는다(12판). 뛰어오른 몸과 겹치면 발밑으로, 발밑에 자리가 없으면 그대로 둔다
  const under = Math.min(st.y - 70, ceil);
  const overlaps = under + 20 < s.player.y + PLAYER.H; // 글 아랫변 = 높이 + 20
  return overlaps && s.player.y > 70 ? s.player.y - 70 : under;
}

/** 큰 안내 글의 윗선(월드 y) — 완파 자막 판이 떠 있는 동안은 그 밑으로 비킨다. 필살이 꼭대기 층을 깨면 지붕이 없어진 뒤에도 글이 화면 위 끝에 남아
 *  「도감 · 풍선 다발」이 「5층 철거!」 판 뒤에 숨었다(12-27). low = 판 아래 가장자리(화면 y), dy = 겹친 글끼리 비킨 만큼 */
export const noticeTop = (low: number | null, cam: number, dy: number): number =>
  low === null ? -Infinity : low + 30 - cam + Math.abs(dy);
