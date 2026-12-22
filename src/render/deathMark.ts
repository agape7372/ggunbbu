// 쓰러진 졸라맨에 남는 자국 — 무엇에 졌는지가 결과 카드 밑의 그림으로 보인다. 번개 = 그을린 머리와 연기, 맞은 것 = 혹과 별.
// 깔림은 위에 얹힌 건물이 이미 말해 준다.

import { PALETTE } from '../config';
import type { LossWhy } from '../core/types';

type C = CanvasRenderingContext2D;
const HEAD_R = 5;

/** 삐죽 선 머리카락 + 피어오르는 연기 세 줄 */
function drawScorch(c: C): void {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * (0.95 - i * 0.16);
    const len = i % 2 ? 6 : 8.5;
    c.moveTo(Math.cos(a) * HEAD_R, Math.sin(a) * HEAD_R);
    c.lineTo(Math.cos(a) * (HEAD_R + len), Math.sin(a) * (HEAD_R + len));
  }
  for (const [x, y, h] of [[0, -17, 13], [13, -9, 16], [27, -7, 11]] as const) {
    c.moveTo(x, y);
    c.bezierCurveTo(x + 6, y - h * 0.35, x - 6, y - h * 0.65, x + 1, y - h);
  }
  c.stroke();
}

function star(c: C, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
  c.fill();
  c.stroke();
}

/** 머리 위의 혹 + 도는 별 셋 */
function drawBump(c: C): void {
  c.fillStyle = PALETTE.RED;
  c.beginPath();
  c.ellipse(0.5, -HEAD_R - 1.5, 3, 4, 0, Math.PI, 0);
  c.fill();
  c.stroke();
  c.fillStyle = PALETTE.YELLOW;
  star(c, -12, -11, 3.6);
  star(c, 0, -18, 4.4);
  star(c, 12, -12, 3.6);
}

const MARKS: Partial<Record<LossWhy, (c: C) => void>> = { bolt: drawScorch, rock: drawBump, shot: drawBump, boss: drawBump, pile: drawBump };

/** hx, hy = 머리 중심 */
export function drawDeathMark(c: C, why: LossWhy | undefined, hx: number, hy: number): void {
  const draw = why && MARKS[why];
  if (!draw) return;
  c.save();
  c.translate(hx, hy);
  c.strokeStyle = PALETTE.INK;
  c.lineWidth = 1.2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  draw(c);
  c.restore();
}
