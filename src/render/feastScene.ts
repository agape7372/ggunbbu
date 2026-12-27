// 버터바 원경 — 장날이다: 양옆 천막과 머리 위 만국기 두 줄.
// 문법은 scenery.ts 와 같다: 한 색으로 평평한 면을 종이에 곱한다. 렌더 전용, 시뮬 상태는 안 건드린다.

import { VIEW } from '../config';
import { SCENE_WASH } from './scenery';
import { wash } from './ruinScene';
import { fullW, leftX } from './side';

type C = CanvasRenderingContext2D;
const G = VIEW.GROUND_Y;

const FLAG = ['#F6E3A0', '#F1D3C4', '#E6E1D5'] as const;
/** 줄 [왼쪽 끝 y, 오른쪽 끝 y, 처짐, 깃발 수] — 위에 뜨는 「버터바 타임!」 글 밑에서 시작한다 */
type Rope = readonly [y0: number, y1: number, sag: number, flags: number];
const ROPES: readonly Rope[] = [[112, 128, 34, 13], [150, 134, 52, 11]];
/** 천막 [가운데 x, 폭, 처마 높이, 꼭대기 높이] */
type Tent = readonly [x: number, w: number, eave: number, peak: number];
const TENTS: readonly Tent[] = [[52, 96, 56, 98], [304, 108, 64, 112]];
const STRIPES = 6;
const EVEN = [0, 2, 4] as const;
const ODD = [1, 3, 5] as const;

/** 지붕 한 칸 — 꼭대기에서 처마까지, 처마 끝은 둥글게 늘어진다 */
function awning(c: C, [x, w, eave, peak]: Tent, i: number): void {
  const step = w / STRIPES;
  const left = x - w / 2 + i * step;
  c.moveTo(x, G - peak);
  c.lineTo(left, G - eave);
  c.quadraticCurveTo(left + step / 2, G - eave + 16, left + step, G - eave);
  c.closePath();
}

function drawTent(c: C, tent: Tent, paper: string): void {
  const [x, w, eave] = tent;
  const body = (): void => c.rect(x - w / 2 + 8, G - eave, w - 16, eave);
  const roof = (stripes: readonly number[]): void => stripes.forEach((i) => awning(c, tent, i));
  c.globalCompositeOperation = 'source-over'; // 뒤 건물 선이 비치지 않게 종이색으로 먼저 가린다
  wash(c, paper, () => { body(); roof(EVEN); roof(ODD); });
  c.globalCompositeOperation = 'multiply';
  wash(c, SCENE_WASH.mid, body);
  wash(c, FLAG[0], () => roof(EVEN));
  wash(c, FLAG[1], () => roof(ODD));
}

function drawRope(c: C, tick: number, [y0, y1, sag, flags]: Rope, phase: number): void {
  const n = Math.round((flags * fullW()) / VIEW.W); // 넓은 화면은 줄이 길어진 만큼 깃발을 더 단다
  const x0 = leftX();
  const dip = sag + Math.sin(tick * 0.02 + phase) * 3;
  const at = (u: number): number => y0 + (y1 - y0) * u + dip * 4 * u * (1 - u);
  const gap = fullW() / n;
  FLAG.forEach((color, k) => wash(c, color, () => {
    for (let i = k; i < n; i += FLAG.length) {
      const [a, b] = [(i + 0.16) * gap, (i + 0.84) * gap];
      c.moveTo(x0 + a, at(a / fullW()));
      c.lineTo(x0 + b, at(b / fullW()));
      c.lineTo(x0 + (a + b) / 2 + Math.sin(tick * 0.05 + i * 0.9 + phase) * 4, at((i + 0.5) / n) + 24);
      c.closePath();
    }
  }));
  c.strokeStyle = SCENE_WASH.bird;
  c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i <= n; i++) c.lineTo(x0 + i * gap, at(i / n));
  c.stroke();
}

/** paper = 배경 종이색 */
export function drawFeastScene(c: C, tick: number, paper: string): void {
  c.save();
  for (const t of TENTS) drawTent(c, t, paper);
  ROPES.forEach((r, i) => drawRope(c, tick, r, i * 2));
  c.restore();
}
