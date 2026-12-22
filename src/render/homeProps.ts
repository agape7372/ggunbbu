// 홈에서 날씨가 놓고 간 것 — 비 오는 날 꽂아 둔 우산 · 눈 오는 날 눈사람. 졸라맨(화면 가운데) 바로 옆, 땅 위.

import { PALETTE, VIEW } from '../config';
import { SCENE_WASH } from './scenery';
import { puff, wash } from './ruinScene';
import type { Weather } from './weather';

type C = CanvasRenderingContext2D;
const MID = VIEW.W / 2;
const CLOTH = ['#EDD9A0', '#F8F4E8'] as const;

/** 우산 — 졸라맨 머리 위를 덮고 대는 등 뒤 땅에 꽂혀 있다 */
function drawParasol(c: C, ground: number): void {
  const [x, top, half] = [MID - 20, ground - 88, 40];
  const rib = (i: number): number => x - half + (2 * half * i) / 4;
  c.beginPath();
  c.moveTo(x, ground);
  c.lineTo(x, top - 7);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    const [a, b] = [rib(i), rib(i + 1)];
    wash(c, CLOTH[i % 2], () => {
      c.moveTo(x, top);
      c.quadraticCurveTo(x + (a - x) * 0.86, top + 2, a, top + 24);
      c.quadraticCurveTo((a + b) / 2, top + 16, b, top + 24);
      c.quadraticCurveTo(x + (b - x) * 0.86, top + 2, x, top);
    });
    c.stroke();
  }
}

/** 눈사람 — 두 덩이 · 안전모 · 나뭇가지 팔 */
function drawSnowman(c: C, ground: number): void {
  const x = MID - 62;
  wash(c, SCENE_WASH.snow, () => puff(c, x, ground - 17, 19, 18));
  c.stroke();
  c.beginPath();
  c.moveTo(x - 16, ground - 24);
  c.lineTo(x - 30, ground - 36);
  c.moveTo(x - 25, ground - 32);
  c.lineTo(x - 26, ground - 40);
  c.moveTo(x + 16, ground - 24);
  c.lineTo(x + 29, ground - 31);
  c.stroke();
  wash(c, SCENE_WASH.snow, () => puff(c, x, ground - 44, 13, 12.5));
  c.stroke();
  wash(c, PALETTE.INK, () => { puff(c, x - 4, ground - 45, 1.4, 1.6); puff(c, x + 5, ground - 45, 1.4, 1.6); });
  c.beginPath();
  c.moveTo(x - 4, ground - 39);
  c.quadraticCurveTo(x + 1, ground - 36.5, x + 6, ground - 40);
  c.stroke();
  wash(c, '#EDC65C', () => { // 안전모
    c.moveTo(x - 12, ground - 51);
    c.quadraticCurveTo(x - 10, ground - 65, x + 1, ground - 65);
    c.quadraticCurveTo(x + 11, ground - 64, x + 12, ground - 51);
    c.lineTo(x + 17, ground - 49);
    c.lineTo(x - 13, ground - 49);
    c.closePath();
  });
  c.stroke();
}

/** ground = 홈의 땅선 높이 */
export function drawHomeProp(c: C, sky: Weather, ground: number): void {
  if (sky !== 'rain' && sky !== 'snow') return;
  c.save();
  c.strokeStyle = PALETTE.INK;
  c.lineWidth = 1.5;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (sky === 'rain') drawParasol(c, ground); else drawSnowman(c, ground);
  c.restore();
}
