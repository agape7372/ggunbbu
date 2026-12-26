// 넓은 화면 — 판(360)은 그대로 두고 그림만 화면 끝까지 이어 그린다. 규칙 · 조작 · 글자 자리는 여전히 0 ~ 360 안이다.
// 폭은 main fitStage가 정한다(화면비 6:13보다 넓을 때만 0보다 크다). core는 이 값을 모른다.
import { VIEW } from '../config';

/** 한쪽 최대(논리 px) — 이보다 넓은 화면은 남는 띠를 종이색으로 둔다(style.css #stage::before) */
export const SIDE_MAX = 120;
/** 화면이 흔들릴 때 드러나는 만큼 더 그려 두는 여유 */
export const SHAKE_PAD = 16;

let px = 0;
let beyond = false;

/** 한쪽 폭. 바뀌었으면 true — 캔버스를 다시 잡아야 한다 */
export function setSide(ox: number): boolean {
  beyond = ox > SIDE_MAX;
  const next = Number.isFinite(ox) ? Math.ceil(Math.min(Math.max(ox, 0), SIDE_MAX)) : 0;
  if (next === px) return false;
  px = next;
  return true;
}

export const sideW = (): number => px;
/** 캔버스 밖에도 종이 띠가 남나 — 화면 끝에 두르는 틀은 이때 기둥을 두른 상자로 보인다 */
export const stripBeyond = (): boolean => beyond;
/** 화면 왼쪽 끝 · 오른쪽 끝 · 폭(논리 px). 좁은 화면이면 0 · 360 · 360 */
export const leftX = (): number => -px;
export const rightX = (): number => VIEW.W + px;
export const fullW = (): number => VIEW.W + 2 * px;

/**
 * 시뮬이 360 기둥 언저리(문턱 edge)에서 만들고 지우는 것의 그릴 자리 — 화면 끝 밖에서 들어오고 밖으로 나가게 문턱 구간만 늘인다.
 * from = 늘이기 시작하는 안쪽 자리. 그 안에서는 시뮬 자리 그대로라 맞고 베는 자리가 안 어긋난다
 */
export function stretchX(x: number, from: number, edge: number): number {
  if (px === 0) return x;
  const k = (from + edge + px) / (from + edge);
  if (x < from) return from - (from - x) * k;
  const far = VIEW.W - from;
  return x > far ? far + (x - far) * k : x;
}
