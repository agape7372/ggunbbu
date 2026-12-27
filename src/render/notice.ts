// 판 위 큰 안내 글의 자리 — 그리기는 renderer popups, 여기는 높이 셈만(시험이 읽는다)
import { PLAYER } from '../config';
import type { GameState } from '../core/types';

/** 이 높이 밑은 완파 잔해 더미(200)와 깔림 쪽지(267)가 덮는다 — 큰 안내 글은 그 위에 쓴다(12-26 캡처). 글 밑선 = 이 값 + 30 */
export const NOTICE_CLEAR = 250;

/** 큰 안내 글(금고 · 도감 · 용접) 높이 — 깨는 순간 머리 위는 잔해와 남은 건물이라 안 읽힌다(9판 실측 캡처). 남은 건물 지붕 위 하늘에 쓴다.
 *  건물이 다 사라졌거나 한 층만 남았으면 잔해 더미와 깔림 쪽지 위(NOTICE_CLEAR). 너무 높으면 HUD 밑에서 멈춘다. 그 건물이 살아 있는 동안 그릴 때마다 다시 잰다 */
export function noticeY(s: GameState, cam: number, side: NoticeSide = noticeSide(s, cam)): number {
  const st = s.stack;
  const ceil = 470 + cam; // 화면 맨 위에서 HUD와 글 한 줄을 뺀 높이
  if (!st?.floors.length) return Math.min(ceil, Math.max(NOTICE_CLEAR, s.player.y + PLAYER.H + 20));
  if (side === 'sky' || st.y <= LOW) return Math.min(ceil, Math.max(NOTICE_CLEAR, roof(s) + 24));
  // 지붕이 화면 위로 솟으면 건물 밑 빈 하늘로 — 벽에 겹치면 못 읽는다(12판). 뛰어오른 몸과 겹치면 발밑으로, 발밑에 자리가 없으면 그대로 둔다
  const under = Math.min(st.y - 70, ceil);
  const overlaps = under + 20 < s.player.y + PLAYER.H; // 글 아랫변 = 높이 + 20
  return overlaps && s.player.y > 70 ? s.player.y - 70 : under;
}

/** 지붕 위 하늘 · 건물 밑 하늘 */
export type NoticeSide = 'sky' | 'under';
/** 건물 밑이 이보다 낮으면 글 자리가 없다 */
const LOW = 150;
const roof = (s: GameState): number => s.stack!.y + s.stack!.floors.reduce((h, f) => h + f.h, 0);
/** 지금 이 순간만 보면 어느 쪽이 비었나 */
export const noticeSide = (s: GameState, cam: number): NoticeSide =>
  s.stack?.floors.length && s.stack.y > LOW && Math.max(NOTICE_CLEAR, roof(s) + 24) > 470 + cam ? 'under' : 'sky';

/** 이만큼(틱) 내리 다른 쪽이어야 글이 건너간다. 막아서 튕긴 건물은 지붕이 0.1초만 화면 밖으로 솟았다 내려온다 —
 *  그때마다 글이 건물 밑으로 뛰었다 돌아와 「용접한 층 · 가드로 깨기」가 두 군데서 깜빡였다(12-27 캡처) */
export const SIDE_HOLD = 16;
export interface NoticeSpot { side: NoticeSide; off: number }
/** 틱마다 한 번 — 다른 쪽이 SIDE_HOLD 동안 이어지면 건너간다 */
export function holdSide(spot: NoticeSpot, now: NoticeSide): NoticeSide {
  spot.off = now === spot.side ? 0 : spot.off + 1;
  if (spot.off >= SIDE_HOLD) { spot.side = now; spot.off = 0; }
  return spot.side;
}

/** 큰 안내 글의 윗선(월드 y) — 완파 자막 판이 떠 있는 동안은 그 밑으로 비킨다. 필살이 꼭대기 층을 깨면 지붕이 없어진 뒤에도 글이 화면 위 끝에 남아
 *  「도감 · 풍선 다발」이 「5층 철거!」 판 뒤에 숨었다(12-27). low = 판 아래 가장자리(화면 y), dy = 겹친 글끼리 비킨 만큼 */
export const noticeTop = (low: number | null, cam: number, dy: number): number =>
  low === null ? -Infinity : low + 30 - cam + Math.abs(dy);

/** 가로로 화면 가운데 선 자막(hud .hud-note)의 위 · 아래(화면 y). 떠 있지 않으면 null */
export type Band = readonly [number, number];
/** 자막이 떠 있는 동안 큰 안내 글(글 밑선 = 화면 y)은 그 밑으로 비킨다 — 「실적 · …」과 「도감 · …」은 같은 순간에 나온다 */
export const clearNote = (y: number, band: Band | null): number =>
  band && y > band[0] - 10 && y < band[1] + 34 ? band[1] + 34 : y;

/** 콤보 도장의 자리(화면). 자막이 이것과 부딪치면 왼쪽으로 비켜 선다 */
export interface MarkBox { left: number; top: number; bottom: number }
/** 비켜 선 자막이 설 폭이 이보다 좁으면 그대로 둔다(px) */
const NOTE_MIN = 150;
/** 자막 칸의 오른쪽 끝(화면 x, 원래는 VIEW.W − 44) — 콤보 도장과 겹치지 않는 자리. was = 이미 비켜 선 끝(다시 돌아가지 않는다) */
export function noteRight(band: Band, mark: MarkBox | null, was: number): number {
  if (!mark || mark.bottom < band[0] - 8 || mark.top > band[1] + 8 || mark.left - 6 >= was) return was;
  return mark.left - 6 - NOTE_LEFT >= NOTE_MIN ? mark.left - 6 : was;
}
/** 비켜 선 자막 칸의 왼쪽 끝 */
export const NOTE_LEFT = 12;
