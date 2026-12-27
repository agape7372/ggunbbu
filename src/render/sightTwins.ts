// 구역 명물 둘째 벌 — 풍차 날개, 물레바퀴, 큰북, 등대. 돌고 흔들리는 것은 틱이 아니라 건물 높이(bottom)를 읽는다:
// 떨어지면 돌고, 쳐 올리면 거꾸로 돌고, 히트스톱에는 같이 멈춘다.
import { PALETTE } from '../config';
import type { FallingStack } from '../core/types';
import { BRONZE, CX, HALF, ROOF, TAU } from './sightArt';

type C = CanvasRenderingContext2D;
const WOOD = { base: '#9C7E57', dark: '#6E5638', light: '#C2A67C' } as const;
const BAND = '#8F979E'; // 등대 줄무늬 — 쇠 회색
const LAMP = '#F0D68A'; // 야근 창 불과 같은 색
const SAND = { base: '#BDA888', dark: '#8A7759', light: '#CFBC9C' } as const; // 강턱 시장 벽 색
const WATER = '#C3CCCB';
const LW = 2.2;

function pen(c: C, width = LW): void {
  c.strokeStyle = PALETTE.INK;
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.lineCap = 'round';
}

/** 풍차 날개 넷 — 살 한 줄에 천을 댄 격자. a = 돈 각 */
function drawSails(c: C, y: number, a: number): void {
  const R = 84;
  c.save();
  c.translate(CX, y);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate(a + (i * TAU) / 4);
    c.beginPath();
    c.rect(3, -R, 19, R - 20);
    c.fillStyle = PALETTE.WHITE;
    c.fill();
    pen(c, 1.3);
    for (let k = 1; k < 5; k++) {
      c.moveTo(3, -R + k * 12.8);
      c.lineTo(22, -R + k * 12.8);
    }
    c.moveTo(12.5, -R);
    c.lineTo(12.5, -20);
    c.stroke();
    pen(c, 4.5);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -R - 3);
    c.stroke();
    c.restore();
  }
  c.beginPath();
  c.arc(0, 0, 9, 0, TAU);
  c.fillStyle = BRONZE.base;
  c.fill();
  pen(c);
  c.stroke();
  c.restore();
}

/** 물레바퀴 — 테 둘 · 살 여덟 · 테에 매단 두레박 여덟(늘 아래로 선다). a = 돈 각 */
function drawWaterWheel(c: C, y: number, a: number): void {
  const R = 62;
  c.save();
  c.translate(CX, y);
  pen(c, 9);
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.stroke();
  c.strokeStyle = WOOD.base;
  c.lineWidth = 5;
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const t = a + (i * TAU) / 8;
    const x = Math.sin(t) * R;
    const yy = -Math.cos(t) * R;
    pen(c, 5.5);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(x * 0.96, yy * 0.96);
    c.stroke();
    c.strokeStyle = WOOD.light;
    c.lineWidth = 2.6;
    c.stroke();
  }
  pen(c, 1.6);
  c.beginPath();
  c.arc(0, 0, R * 0.56, 0, TAU);
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const t = a + ((i + 0.5) * TAU) / 8;
    const x = Math.sin(t) * R;
    const yy = -Math.cos(t) * R;
    c.beginPath();
    c.moveTo(x - 8, yy - 6);
    c.lineTo(x + 8, yy - 6);
    c.lineTo(x + 5.5, yy + 8);
    c.lineTo(x - 5.5, yy + 8);
    c.closePath();
    c.fillStyle = WOOD.dark;
    c.fill();
    pen(c, 1.8);
    c.stroke();
  }
  c.beginPath();
  c.arc(0, 0, 10, 0, TAU);
  c.fillStyle = BRONZE.base;
  c.fill();
  pen(c);
  c.stroke();
  c.restore();
}

/** 큰북 — 북틀에 매단 북 하나. swing = 흔들린 각 */
function drawDrum(c: C, y: number, swing: number): void {
  c.save();
  c.translate(CX, y - 30);
  pen(c, 6);
  c.beginPath(); // 북틀 — 가로대와 두 기둥
  c.moveTo(-46, 0);
  c.lineTo(46, 0);
  c.moveTo(-40, 0);
  c.lineTo(-40, 62);
  c.moveTo(40, 0);
  c.lineTo(40, 62);
  c.stroke();
  c.rotate(swing);
  pen(c, 1.8);
  c.beginPath();
  c.moveTo(-16, 0);
  c.lineTo(-16, 12);
  c.moveTo(16, 0);
  c.lineTo(16, 12);
  c.stroke();
  c.beginPath();
  c.arc(0, 32, 27, 0, TAU);
  c.fillStyle = WOOD.dark;
  c.fill();
  pen(c, 2.5);
  c.stroke();
  c.beginPath();
  c.arc(0, 32, 21, 0, TAU);
  c.fillStyle = PALETTE.WHITE;
  c.fill();
  pen(c, 1.5);
  c.stroke();
  c.fillStyle = PALETTE.INK;
  for (let i = 0; i < 12; i++) { // 북 못
    const t = (i / 12) * TAU;
    c.beginPath();
    c.arc(Math.sin(t) * 24, 32 - Math.cos(t) * 24, 1.3, 0, TAU);
    c.fill();
  }
  c.beginPath(); // 가죽의 먹 소용돌이
  for (let i = 0; i <= 26; i++) {
    const t = i * 0.42;
    const r = 1.5 + i * 0.42;
    c.lineTo(Math.cos(t) * r, 32 + Math.sin(t) * r);
  }
  pen(c, 2.6);
  c.stroke();
  c.restore();
}

/** 등대 사선 줄무늬 — 두 층에 한 줄씩 감고 오른다. 층마다 제 몫(세모)만 칠해 아래층이 깨져도 남은 줄은 그대로다 */
function drawStripe(c: C, top: number, h: number, lower: boolean): void {
  const l = CX - HALF;
  const r = CX + HALF;
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = BAND;
  c.beginPath();
  c.moveTo(l, top + h);
  c.lineTo(r, lower ? top : top + h);
  c.lineTo(lower ? l : r, top);
  c.closePath();
  c.fill();
  c.restore();
}

/** 등대 몸의 등 — 둥근 유리 안에서 불이 돈다. a = 등이 돈 각 */
function drawLens(c: C, y: number, a: number): void {
  c.save();
  c.translate(CX, y);
  c.beginPath();
  c.arc(0, 0, 25, 0, TAU);
  c.fillStyle = PALETTE.WHITE;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = LAMP;
  c.beginPath();
  for (const s of [0, Math.PI]) {
    c.moveTo(0, 0);
    c.arc(0, 0, 25, a + s - 0.55, a + s + 0.55);
    c.closePath();
  }
  c.fill();
  c.restore();
  pen(c, 5);
  c.beginPath();
  c.arc(0, 0, 25, 0, TAU);
  c.stroke();
  pen(c, 1.4);
  c.beginPath();
  for (const r of [9, 17]) {
    c.moveTo(r, 0);
    c.arc(0, 0, r, 0, TAU);
  }
  c.stroke();
  c.restore();
}

/** 등대 난간 — 층 윗면에 두른 쇠 난간 */
function drawRail(c: C, top: number): void {
  const l = CX - HALF - 10;
  const r = CX + HALF + 10;
  c.save();
  c.fillStyle = ROOF;
  c.fillRect(l, top - 3, r - l, 7);
  pen(c, 2);
  c.strokeRect(l, top - 3, r - l, 7);
  pen(c, 1.6);
  c.beginPath();
  c.moveTo(l + 2, top - 17);
  c.lineTo(r - 2, top - 17);
  for (let x = l + 4; x <= r - 2; x += 18) {
    c.moveTo(x, top - 17);
    c.lineTo(x, top - 3);
  }
  c.stroke();
  c.restore();
}

/** 등대 등실 — 유리 방 · 등 · 도는 빛줄기 둘. a = 등이 돈 각 */
function drawLampRoom(c: C, top: number, a: number): void {
  c.save();
  const y = top - 32;
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = LAMP;
  const reach = Math.cos(a) * 210; // 빛이 앞뒤로 돌 때 짧아지고 옆을 볼 때 길어진다
  c.beginPath();
  c.moveTo(CX, y);
  c.lineTo(CX + reach, y - 30 - Math.abs(reach) * 0.08);
  c.lineTo(CX + reach, y + 12);
  c.closePath();
  c.moveTo(CX, y);
  c.lineTo(CX - reach, y - 30 - Math.abs(reach) * 0.08);
  c.lineTo(CX - reach, y + 12);
  c.closePath();
  c.fill();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = PALETTE.WHITE;
  c.fillRect(CX - 40, top - 52, 80, 50);
  c.fillStyle = LAMP;
  c.beginPath();
  c.ellipse(CX, y, 8 + 12 * Math.abs(Math.sin(a)), 15, 0, 0, TAU);
  c.fill();
  pen(c, 2);
  c.stroke();
  c.beginPath();
  for (const x of [-40, -14, 14, 40]) {
    c.moveTo(CX + x, top - 52);
    c.lineTo(CX + x, top - 2);
  }
  c.stroke();
  c.beginPath();
  c.moveTo(CX - 50, top - 52);
  c.quadraticCurveTo(CX, top - 94, CX + 50, top - 52);
  c.closePath();
  c.fillStyle = ROOF;
  c.fill();
  pen(c, 2.5);
  c.stroke();
  c.beginPath();
  c.moveTo(CX, top - 73);
  c.lineTo(CX, top - 90);
  c.stroke();
  c.restore();
}

/** 풍차 지붕 — 둥근 지붕 */
function drawMillCap(c: C, top: number): void {
  c.save();
  c.beginPath();
  c.moveTo(CX - HALF - 8, top);
  c.bezierCurveTo(CX - HALF * 0.7, top - 62, CX + HALF * 0.7, top - 62, CX + HALF + 8, top);
  c.closePath();
  c.fillStyle = ROOF;
  c.fill();
  pen(c, 2.5);
  c.stroke();
  c.restore();
}

/** 큰북 누각 지붕 — 처마가 들린 우진각 */
function drawPavilionRoof(c: C, top: number): void {
  c.save();
  c.beginPath();
  c.moveTo(CX - HALF - 24, top - 12);
  c.quadraticCurveTo(CX - HALF, top - 4, CX - 62, top - 44);
  c.lineTo(CX + 62, top - 44);
  c.quadraticCurveTo(CX + HALF, top - 4, CX + HALF + 24, top - 12);
  c.lineTo(CX + HALF + 12, top + 4);
  c.lineTo(CX - HALF - 12, top + 4);
  c.closePath();
  c.fillStyle = ROOF;
  c.fill();
  pen(c, 2.5);
  c.stroke();
  pen(c, 1.2);
  c.beginPath();
  for (let i = -5; i <= 5; i++) {
    c.moveTo(CX + i * 11, top - 44);
    c.quadraticCurveTo(CX + i * 19, top - 14, CX + i * 25, top + 2);
  }
  c.stroke();
  pen(c, 6);
  c.beginPath();
  c.moveTo(CX - 66, top - 45);
  c.lineTo(CX + 66, top - 45);
  c.stroke();
  c.restore();
}

/** 물레방아 홈통 — 왼쪽에서 물을 끌어와 꼭대기 바퀴의 등에 떨군다. flow = 물결이 흐른 만큼, drop = 바퀴 등까지 */
function drawFlume(c: C, top: number, flow: number, drop: number): void {
  const [x0, x1, y] = [CX - HALF - 14, CX + 6, top - 34];
  c.save();
  // 떨어지는 물 — 홈통 끝에서 퍼지며 내린다
  c.beginPath();
  c.moveTo(x1 - 2, y + 3);
  c.quadraticCurveTo(x1 + 15, y + 6, x1 + 18, top + drop);
  c.lineTo(x1 + 1, top + drop);
  c.quadraticCurveTo(x1 + 1, y + 20, x1 - 2, y + 14);
  c.closePath();
  c.fillStyle = WATER;
  c.fill();
  pen(c, 1.6);
  c.stroke();
  c.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const a = (((flow + i * 0.37) % 1) + 1) % 1;
    const wy = y + 18 + (top + drop - y - 32) * a;
    c.beginPath();
    c.moveTo(x1 + 4 + i * 4, wy);
    c.lineTo(x1 + 4.6 + i * 4, wy + 9);
    c.stroke();
  }
  // 받침 셋 — 엇댄 나무 다리
  for (const x of [x0 + 22, x0 + 74, x0 + 122]) {
    pen(c, 6.5);
    c.beginPath();
    c.moveTo(x - 9, top);
    c.lineTo(x, y + 12);
    c.lineTo(x + 9, top);
    c.stroke();
    c.strokeStyle = WOOD.base;
    c.lineWidth = 3;
    c.stroke();
  }
  // 홈통 — 앞 널 한 장과 이음 띠
  c.beginPath();
  c.moveTo(x0, y - 3);
  c.lineTo(x1, y);
  c.lineTo(x1, y + 15);
  c.lineTo(x0, y + 12);
  c.closePath();
  c.fillStyle = WOOD.base;
  c.fill();
  pen(c);
  c.stroke();
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x0 + 3, y + 4);
  c.lineTo(x1 - 3, y + 7);
  for (const f of [0.2, 0.52, 0.84]) {
    const x = x0 + (x1 - x0) * f;
    c.moveTo(x, y - 3 + 3 * f);
    c.lineTo(x, y + 12 + 3 * f);
  }
  c.stroke();
  c.restore();
}

/** 바람탑 꼭대기 — 바람을 받아 아래로 내리는 탑. 세로 틈 넷, 옆으로 삐져나온 나무 보, 깃발 하나 */
function drawWindCatcher(c: C, top: number, sway: number): void {
  const [w, h] = [51, 60];
  c.save();
  pen(c, 5); // 보 — 벽을 뚫고 나온 비계 나무
  c.beginPath();
  for (const f of [0.34, 0.68]) {
    c.moveTo(CX - w - 11, top - h * f);
    c.lineTo(CX + w + 11, top - h * f);
  }
  c.stroke();
  c.beginPath();
  c.rect(CX - w, top - h, w * 2, h);
  c.fillStyle = SAND.base;
  c.fill();
  pen(c);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    const x = CX - w + 9 + i * 22;
    c.beginPath();
    c.moveTo(x, top - 9);
    c.lineTo(x, top - h + 16);
    c.arc(x + 8.5, top - h + 16, 8.5, Math.PI, 0);
    c.lineTo(x + 17, top - 9);
    c.closePath();
    c.fillStyle = SAND.dark;
    c.fill();
    pen(c, 1.6);
    c.stroke();
  }
  c.beginPath();
  c.rect(CX - w - 6, top - h - 7, w * 2 + 12, 8);
  c.fillStyle = SAND.light;
  c.fill();
  pen(c);
  c.stroke();
  // 깃발 — 떨어지면 뒤로 누웠다가 튀어 오르면 펄럭인다
  const [px, py] = [CX, top - h - 7];
  pen(c, 2.6);
  c.beginPath();
  c.moveTo(px, py);
  c.lineTo(px, py - 30);
  c.stroke();
  c.beginPath();
  c.moveTo(px, py - 30);
  c.quadraticCurveTo(px + 16, py - 32 + sway * 6, px + 34, py - 22 + sway * 9);
  c.quadraticCurveTo(px + 15, py - 19 + sway * 4, px, py - 14);
  c.closePath();
  c.fillStyle = PALETTE.INK;
  c.fill();
  c.restore();
}

/** 둘째 벌 장식 — 꼭대기부터 세어 붙인다(sightArt drawSight와 같은 차례). 첫째 벌은 바람탑 꼭대기만 여기서 얹는다 */
export function drawTwin(c: C, st: FallingStack, bottom: number): void {
  const last = st.floors.length - 1;
  const spin = bottom / 90;
  let y = bottom;
  st.floors.forEach((f, i) => {
    const k = last - i;
    const top = y - f.h;
    const mid = y - f.h / 2;
    if (st.sight === 'mill' && k % 3 === 1) drawSails(c, mid, spin + k);
    if (st.sight === 'wheel' && k % 3 === 1) drawWaterWheel(c, mid, spin + k);
    if (st.sight === 'drum' && k % 2 === 1) drawDrum(c, mid, Math.sin(bottom / 40 + k) * 0.12);
    if (st.sight === 'light') {
      drawStripe(c, top, f.h, k % 2 === 0);
      if (k % 3 === 0) drawRail(c, top);
      if (k % 3 === 1) drawLens(c, mid, spin * 1.6 + k);
    }
    y = top;
  });
  if (st.sight === 'wind') drawWindCatcher(c, y, Math.sin(bottom / 26));
  if (st.sight === 'wheel') drawFlume(c, y, bottom / 60, st.floors.length > 1 ? st.floors[last].h + st.floors[last - 1].h / 2 - 66 : 0);
  if (st.sight === 'mill') drawMillCap(c, y);
  if (st.sight === 'drum') drawPavilionRoof(c, y);
  if (st.sight === 'light') drawLampRoom(c, y, spin);
}
