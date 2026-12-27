// 하늘을 지나가는 것 — 25초에 하나쯤 구역마다 다른 것이 건물 뒤를 지난다. 렌더 전용: 판 시드와 틱으로만 정해진다.
// 문법은 scenery.ts 와 같다: 종이에 곱한 한 색 면 + 옅은 먹 선. 비 · 눈 · 안개엔 안 뜬다.

import { VIEW } from '../config';
import { fullW, leftX, rightX } from './side';
import { hash, mod, puff, wash } from './ruinScene';
import { SCENE_WASH, type SceneTheme } from './scenery';

type C = CanvasRenderingContext2D;
type Paint = (c: C, t: number, dir: number) => void;
/** 한 칸(틱)에 하나 · 화면 밖 여유(가장 긴 현수막이 98px) */
export const PASSERBY = { SLOT: 1500, EDGE: 110 } as const;

const FILL = { near: '#E4DED1', far: '#EEE9DE' } as const;
const TAU = Math.PI * 2;

function pen(c: C, ...pts: number[]): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}

/** 면을 종이에 곱하고 테두리를 옅은 먹으로 두른다 */
function shape(c: C, fill: string, path: () => void): void {
  c.globalCompositeOperation = 'multiply';
  wash(c, fill, path);
  c.globalCompositeOperation = 'source-over';
  c.stroke();
}

/** 열기구 — 바구니가 풍선보다 늦게 흔들린다 */
function hotAirBalloon(c: C, t: number): void {
  c.rotate(Math.sin(t * 0.018) * 0.05);
  const swing = Math.sin(t * 0.018 - 0.7) * 2.4;
  pen(c, -9, 17, swing - 5, 34);
  pen(c, 9, 17, swing + 5, 34);
  shape(c, FILL.near, () => c.rect(swing - 5, 34, 10, 7));
  shape(c, FILL.near, () => {
    c.moveTo(-9, 18);
    c.bezierCurveTo(-34, -4, -24, -32, 0, -32);
    c.bezierCurveTo(24, -32, 34, -4, 9, 18);
    c.closePath();
  });
  for (const k of [-1, 1]) {
    c.beginPath();
    c.moveTo(k * 3.5, 18);
    c.bezierCurveTo(k * 13, -4, k * 10, -30, 0, -32);
    c.stroke();
  }
}

/** 비행기 — 뒤에 끈 현수막이 물결친다 */
function biplane(c: C, t: number, dir: number): void {
  c.scale(dir, 1);
  c.rotate(Math.sin(t * 0.03) * 0.05);
  const wave = (k: number): number => Math.sin(t * 0.11 - k * 0.75) * (1 + k * 0.45);
  pen(c, -20, 0, -34, wave(0));
  shape(c, FILL.far, () => {
    c.moveTo(-34, wave(0) - 6);
    for (let k = 1; k <= 8; k++) c.lineTo(-34 - k * 8, wave(k) - 6);
    for (let k = 8; k >= 0; k--) c.lineTo(-34 - k * 8, wave(k) + 6);
    c.closePath();
  });
  shape(c, FILL.near, () => {
    c.moveTo(-20, -2);
    c.lineTo(-22, -9);
    c.lineTo(-16, -9);
    c.lineTo(-12, -3);
    c.quadraticCurveTo(6, -6, 14, -1);
    c.quadraticCurveTo(12, 5, 0, 5);
    c.closePath();
  });
  shape(c, FILL.near, () => c.rect(-8, -12, 17, 2.6));
  shape(c, FILL.near, () => c.rect(-7, 5, 15, 2.6));
  pen(c, -4, -9, -4, 5);
  pen(c, 5, -9, 5, 5);
  c.beginPath();
  c.ellipse(15.5, -1, 1.4, 8, 0, 0, TAU);
  c.stroke();
}

/** 가오리연 떼 — 셋이 제각각 흔들리고 꼬리가 늦게 따른다 */
function kites(c: C, t: number): void {
  for (const [i, [x, y]] of [[-26, 6], [0, -10], [28, 2]].entries()) {
    c.save();
    c.translate(x + Math.sin(t * 0.021 + i * 2) * 5, y + Math.sin(t * 0.033 + i) * 5);
    c.rotate(0.35 + Math.sin(t * 0.028 + i * 1.6) * 0.22);
    c.beginPath();
    c.moveTo(0, 9);
    for (let k = 1; k <= 4; k++) c.lineTo(Math.sin(t * 0.09 - k * 0.9 + i) * 3, 9 + k * 5);
    c.stroke();
    shape(c, FILL.near, () => {
      c.moveTo(0, -9);
      c.lineTo(8, -1);
      c.lineTo(0, 9);
      c.lineTo(-8, -1);
      c.closePath();
    });
    pen(c, 0, -9, 0, 9);
    c.restore();
  }
}

/** 두루미 한 쌍 — 세 번 치고 한참 난다. up = 날개가 선 만큼(1 = 위로 끝까지, 음수 = 아래로 내려침) */
function cranes(c: C, t: number, dir: number): void {
  c.scale(dir, 1);
  for (const [i, [x, y]] of [[16, -12], [-20, 12]].entries()) {
    const beat = mod(t + i * 34, 210);
    const up = beat < 126 ? 0.2 + 0.75 * Math.cos((beat / 42) * TAU) : 0.95 - 0.35 * Math.sin(((beat - 126) / 84) * Math.PI);
    c.save();
    c.translate(x, y + up * 2.5); // 내려칠 때 몸이 떠오른다
    pen(c, -9, 1, -22, 3);
    craneWing(c, 5, up * 0.9, FILL.far);
    shape(c, FILL.near, () => {
      c.moveTo(-10, 1);
      c.quadraticCurveTo(-2, -4, 7, -1);
      c.lineTo(20, -5);
      c.lineTo(26, -4);
      c.lineTo(20, -2.6);
      c.quadraticCurveTo(4, 6, -10, 1);
    });
    craneWing(c, 0, up, FILL.near);
    c.restore();
  }
}

function craneWing(c: C, x: number, up: number, fill: string): void {
  shape(c, fill, () => {
    c.moveTo(x + 6, -1);
    c.quadraticCurveTo(x + 7, -1 - 17 * up, x - 9, -1 - 27 * up);
    c.quadraticCurveTo(x - 9, -1 - 10 * up, x - 7, 0);
    c.closePath();
  });
}

/** 풍등 다섯 — 천천히 오르며 옆으로 흘러간다 */
function skyLanterns(c: C, t: number): void {
  for (let i = 0; i < 5; i++) {
    const s = 0.75 + 0.3 * hash(i + 3);
    c.save();
    c.translate((i - 2) * 25 + Math.sin(t * 0.014 + i * 2) * 5, 26 * hash(i * 7) - 13 - t * 0.02);
    c.rotate(Math.sin(t * 0.02 + i) * 0.1);
    c.scale(s, s);
    shape(c, FILL.near, () => {
      c.moveTo(-6, 11);
      c.lineTo(-9, -5);
      c.quadraticCurveTo(-9, -12, 0, -12);
      c.quadraticCurveTo(9, -12, 9, -5);
      c.lineTo(6, 11);
      c.closePath();
    });
    shape(c, FILL.far, () => puff(c, 0, 11, 6, 1.8)); // 아래 구멍
    pen(c, -2.6, -11.6, -2, 9.3);
    pen(c, 2.6, -11.6, 2, 9.3);
    c.restore();
  }
}

function blimp(c: C, t: number, dir: number): void {
  c.scale(dir, 1);
  c.rotate(Math.sin(t * 0.012) * 0.03);
  shape(c, FILL.near, () => {
    c.moveTo(-36, -3);
    c.lineTo(-43, -13);
    c.lineTo(-37, 0);
    c.lineTo(-43, 13);
    c.lineTo(-36, 3);
    c.closePath();
  });
  shape(c, FILL.near, () => c.rect(-9, 12, 19, 6));
  shape(c, FILL.near, () => puff(c, 0, 0, 38, 14));
  c.beginPath();
  c.ellipse(0, 0, 38, 5, 0, 0, Math.PI);
  c.stroke();
  c.beginPath(); // 뒤 프로펠러
  c.ellipse(-11, 15, 1.2, 1 + 4 * Math.abs(Math.sin(t * 0.5)), 0, 0, TAU);
  c.stroke();
}

/** 헬기 — 나아가는 쪽으로 숙이고, 매단 짐이 늦게 끌려온다 */
function helicopter(c: C, t: number, dir: number): void {
  c.scale(dir, 1);
  c.rotate(0.09 + Math.sin(t * 0.03) * 0.03);
  const lag = -7 + Math.sin(t * 0.035) * 4;
  pen(c, 0, 8, lag, 32);
  shape(c, FILL.near, () => c.rect(lag - 6, 32, 12, 9));
  shape(c, FILL.near, () => {
    c.moveTo(-10, -4);
    c.lineTo(-32, -5);
    c.lineTo(-34, -11);
    c.lineTo(-37, -11);
    c.lineTo(-35, -1);
    c.lineTo(-9, 4);
    c.quadraticCurveTo(0, 11, 13, 5);
    c.quadraticCurveTo(15, -7, 2, -8);
    c.closePath();
  });
  pen(c, 5, -7, 6, 0, 14, 0);
  pen(c, 0, -8, 0, -12);
  const r = 12 + 13 * Math.abs(Math.sin(t * 0.45));
  pen(c, -r, -12, r, -12);
}

const BY_THEME: Readonly<Record<SceneTheme, readonly (readonly [Paint, number])[]>> = { // [그림, 틱마다 가는 거리]
  europe: [[hotAirBalloon, 0.42], [biplane, 0.95]],
  asia: [[kites, 0.5], [hotAirBalloon, 0.42]],
  eastasia: [[cranes, 0.85], [skyLanterns, 0.4]],
  modern: [[blimp, 0.4], [helicopter, 0.9]],
};

/** 배경 바로 위, 건물보다 뒤 */
export function drawPasserby(c: C, theme: SceneTheme, seed: number, tick: number): void {
  const at = tick + PASSERBY.SLOT * 0.6; // 판을 열고 10초쯤에 첫 번째가 온다
  const slot = Math.floor(at / PASSERBY.SLOT);
  if (slot === 0) return;
  const roll = hash((seed % 9973) + slot * 5.7);
  const t = at - slot * PASSERBY.SLOT;
  const [paint, speed] = BY_THEME[theme][(slot + (seed % 2)) % 2];
  const gone = t * speed;
  if (gone > fullW() + PASSERBY.EDGE * 2) return;
  const dir = roll < 0.5 ? 1 : -1;
  c.save();
  c.translate(dir > 0 ? leftX() + gone - PASSERBY.EDGE : rightX() + PASSERBY.EDGE - gone, VIEW.FIELD_TOP + 130 + 130 * hash(slot * 3.1 + 1) + Math.sin(t * 0.017) * 5);
  c.strokeStyle = SCENE_WASH.bird;
  c.lineWidth = 1.2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  paint(c, t, dir);
  c.restore();
}
