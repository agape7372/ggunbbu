// 2막 원경 — 단계마다 하늘이 다르다: 대성당 = 연기, 마천루 = 허리에 걸린 운무, 궤도 낙뢰 = 먹구름 천장, 화산탄 = 화산.
// 문법은 scenery.ts 와 같다: 한 색으로 평평한 면을 종이에 곱한다(번짐 · 그라데이션 · 번쩍 없음). 렌더 전용, 시뮬은 단계와 틱만 읽는다.

import { CAMERA, VIEW } from '../config';
import type { Act2Phase } from '../core/types';
import { SCENE_WASH } from './scenery';
import { fullW, leftX, rightX, sideW } from './side';

type C = CanvasRenderingContext2D;
const W = VIEW.W;
const G = VIEW.GROUND_Y;
const TAU = Math.PI * 2;

/** 곱하는 면 색 — 옅을수록 멀다 */
export const WASH = { hill: '#F4F1EA', cone: '#E6E1D6', cloudFar: '#F1EEE6', cloudNear: '#E2DDD1', plume: '#E9E4D9' } as const;

export const hash = (n: number): number => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** 한 색 면 하나 — 조각이 겹쳐도 한 번만 어두워진다 */
export function wash(c: C, color: string, path: () => void): void {
  c.fillStyle = color;
  c.beginPath();
  path();
  c.fill();
}

export function puff(c: C, x: number, y: number, rx: number, ry: number): void {
  c.moveTo(x + rx, y);
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
}

/** 먹구름 천장 — 필드 위 끝에 붙어(카메라가 오르면 배경째 내려앉으니 그만큼 위로 더) 옆으로 천천히 흐른다. 아랫변은 크기가 제각각인 둥근 배 */
export function ceiling(c: C, tick: number, bottom: number, speed: number, step: number, salt: number): void {
  const shift = tick * speed;
  c.rect(leftX() - 40, VIEW.FIELD_TOP - CAMERA.BG_MAX, fullW() + 80, bottom - VIEW.FIELD_TOP + CAMERA.BG_MAX);
  const first = Math.floor((leftX() - 60 - shift) / step);
  for (let i = first; i * step + shift < rightX() + 60; i++) {
    const r = step * (0.52 + 0.34 * hash(i * 3 + salt));
    puff(c, i * step + shift, bottom - r * 0.25, r, r * (0.62 + 0.3 * hash(i * 5 + salt)));
  }
}

/** 운무 한 자락 — 길고 얇은 면 넷이 어긋나 겹친다 */
const MIST = [[-46, 0, 78, 7], [18, -9, 60, 8], [58, 3, 84, 6], [-8, 9, 52, 5]] as const;

export function mistBand(c: C, tick: number, y: number, speed: number, k: number, gap: number, salt: number): void {
  const n = Math.ceil((fullW() + 320) / gap);
  for (let i = 0; i < n; i++) {
    const x = mod(i * gap + tick * speed + salt, n * gap) - 160 + leftX();
    const cy = y + 26 * hash(i + salt);
    for (const [dx, dy, rx, ry] of MIST) puff(c, x + dx * k, cy + dy * k, rx * k, ry * k);
  }
}

/** 기둥 연기 — 아래에서 위로 갈수록 크고, 한쪽으로 눕는다. 사라질 땐 줄어든다 */
function plume(c: C, tick: number, x: number, y: number, rise: number, lean: number, big: number): void {
  const N = 16;
  const LIFE = 560;
  for (let i = 0; i < N; i++) {
    const a = mod(tick + (i * LIFE) / N, LIFE) / LIFE;
    const r = big * Math.min(1, a / 0.05) * (a < 0.82 ? 0.38 + 0.77 * a : (1 - a) * 5.6);
    puff(c, x + lean * a * a + Math.sin(a * 7 + i) * 5, y - rise * a, r * 1.2, r);
  }
}

const CONE = { X: 262, TOP: G - 268, LIP: 21 } as const;

function volcano(c: C, tick: number): void {
  wash(c, WASH.plume, () => plume(c, tick, CONE.X, CONE.TOP - 2, 190, -150, 34));
  wash(c, WASH.cone, () => {
    c.moveTo(CONE.X - 190, G);
    c.quadraticCurveTo(CONE.X - 62, G - 92, CONE.X - CONE.LIP, CONE.TOP);
    c.lineTo(CONE.X - 8, CONE.TOP + 7);
    c.lineTo(CONE.X + 5, CONE.TOP + 3);
    c.lineTo(CONE.X + CONE.LIP, CONE.TOP - 3);
    c.quadraticCurveTo(CONE.X + 58, G - 96, CONE.X + 170, G);
    c.closePath();
  });
  // 분화구에서 튀는 돌 — 셋이 차례로 포물선을 그린다
  c.globalCompositeOperation = 'source-over';
  wash(c, SCENE_WASH.bird, () => {
    for (let i = 0; i < 3; i++) {
      const t = mod(tick + i * 71, 213);
      if (t > 92) continue;
      const lap = Math.floor((tick + i * 71) / 213);
      const vx = (hash(lap * 3 + i) - 0.5) * 1.5;
      puff(c, CONE.X + vx * t, CONE.TOP - 2.5 * t + 0.0285 * t * t, 2.3, 1.9);
    }
  });
}

/** 재 — 짧은 먹 점이 비스듬히 내린다 */
function ash(c: C, tick: number): void {
  c.strokeStyle = SCENE_WASH.bird;
  c.lineWidth = 1.2;
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < 9; i++) {
    const span = 620 + i * 47;
    const a = mod(tick + i * 211, span) / span;
    const x = leftX() + mod(i * 83 - 60 * a, fullW());
    const y = VIEW.FIELD_TOP + a * (G - VIEW.FIELD_TOP);
    c.moveTo(x - 1.4, y);
    c.lineTo(x + 1.4, y + 0.8);
  }
  c.stroke();
}

function hills(c: C): void {
  c.moveTo(-20, G);
  c.lineTo(-20, G - 120);
  c.quadraticCurveTo(60, G - 214, 128, G - 128);
  c.quadraticCurveTo(186, G - 176, 236, G - 112);
  c.quadraticCurveTo(310, G - 190, W + 20, G - 104);
  c.lineTo(W + 20, G);
  c.closePath();
}

/** 배경 PNG 바로 위, 땅 · 건물보다 뒤. 집행기(moon)는 제 배경이 있어 안 그린다 */
export function drawRuinScene(c: C, phase: Act2Phase | null, tick: number): void {
  if (!phase || phase === 'moon') return;
  c.save();
  c.globalCompositeOperation = 'multiply';
  wash(c, WASH.hill, () => {
    hills(c);
    if (!sideW()) return;
    for (const seam of [-20, W + 20]) { // 넓은 화면 — 같은 언덕을 뒤집어 잇는다(배경 그림과 같은 자리)
      c.save();
      c.translate(2 * seam, 0);
      c.scale(-1, 1);
      hills(c);
      c.restore();
    }
  });
  switch (phase) {
    case 'cathedral':
      wash(c, WASH.plume, () => { plume(c, tick, 14, G - 96, 230, 44, 19); plume(c, tick + 300, 344, G - 70, 190, -48, 17); });
      break;
    case 'tower':
      wash(c, WASH.cloudFar, () => mistBand(c, tick, 150, 0.1, 0.9, 290, 40));
      wash(c, WASH.cloudNear, () => mistBand(c, tick, 330, 0.2, 1.15, 340, 210));
      break;
    case 'bolt':
      wash(c, WASH.cloudFar, () => ceiling(c, tick, VIEW.FIELD_TOP + 84, 0.1, 62, 9));
      wash(c, WASH.cloudNear, () => ceiling(c, tick, VIEW.FIELD_TOP + 40, 0.22, 46, 2));
      break;
    case 'rock':
      volcano(c, tick);
      ash(c, tick);
      break;
  }
  c.restore();
}
