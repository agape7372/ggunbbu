// 층 그림 갈래(12판) — 층 시트 한 장 위에 창 · 문 · 지붕 부품만 덧그려 같은 재질의 다른 층을 만든다.
// 재질은 벽 결로 읽히므로(약재 민벽 · 중간재 판자 줄 · 강재 돌) 결은 그대로 두고 부품만 바꾼다. 판정 · 난수와 상관없다.
// 좌표 = 층 안(왼쪽 위 0,0 · 폭 270 · 높이 68). 그림 파일을 늘리지 않게 처음 쓸 때 한 번 굽는다.

import { PALETTE, VIEW } from '../config';
import type { FallingStack, Floor, Material } from '../core/types';
import { rngNext } from '../core/rng';

type C = CanvasRenderingContext2D;
/** from = 지울 자리를 덮을 빈 벽(왼쪽 x · 폭). 같은 높이의 벽을 옮겨 와 결이 이어진다 */
type Wipe = (x: number, y: number, w: number, h: number, from: number, fromW?: number) => void;
type Paint = (c: C, wipe: Wipe) => void;

const W = VIEW.LANE_W;
const H = VIEW.FLOOR_H;
const SHADE = 'rgba(38,32,30,0.13)';
const DARK = 'rgba(38,32,30,0.3)';
const LIGHT = 'rgba(255,252,242,0.38)';
const PLATE = '#9d9d9d'; // 4구역 강재의 철판 바탕
const THIN = 0.55;

// ── 자 ──────────────────────────────────────────────────────────

function line(c: C, ...p: number[]): void {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.stroke();
}

function box(c: C, x: number, y: number, w: number, h: number, fill?: string): void {
  if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
  c.strokeRect(x, y, w, h);
}

function ring(c: C, x: number, y: number, r: number, fill?: string): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  c.stroke();
}

/** 머리가 둥글거나(point 0) 뾰족한 문 · 창. x = 가운데, y = 바닥 */
function arch(c: C, x: number, y: number, w: number, h: number, point: number, fill?: string): void {
  const r = w / 2;
  c.beginPath();
  c.moveTo(x - r, y);
  c.lineTo(x - r, y - h + r);
  c.quadraticCurveTo(x - r, y - h + r * 0.25, x, y - h - point);
  c.quadraticCurveTo(x + r, y - h + r * 0.25, x + r, y - h + r);
  c.lineTo(x + r, y);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  c.stroke();
}

function slats(c: C, x: number, y: number, w: number, h: number, step: number): void {
  for (let k = y + step; k < y + h - 0.5; k += step) line(c, x, k, x + w, k);
}

function bars(c: C, x: number, y: number, w: number, h: number, step: number): void {
  for (let k = x + step; k < x + w - 0.5; k += step) line(c, k, y, k, y + h);
}

/** 난간 — 손잡이 · 살 · 바닥판 */
function rail(c: C, x: number, y: number, w: number, h: number, step = 5): void {
  bars(c, x, y, w, h, step);
  box(c, x - 1, y - 2, w + 2, 2.4, SHADE);
  box(c, x - 3, y + h, w + 6, 3, SHADE);
}

function clock(c: C, x: number, y: number, r: number): void {
  ring(c, x, y, r + 3, SHADE);
  ring(c, x, y, r, LIGHT);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    line(c, x + Math.sin(a) * (r - 2.5), y - Math.cos(a) * (r - 2.5), x + Math.sin(a) * (r - 0.8), y - Math.cos(a) * (r - 0.8));
  }
  c.lineWidth = 1.5;
  line(c, x + 4.5, y + 3.5, x, y, x - 1.5, y - r + 4);
}

/** 겉벽이 떨어져 속 벽돌이 드러난 자리 */
function bricks(c: C, x: number, y: number, rows: readonly (readonly [from: number, to: number])[]): void {
  rows.forEach(([a, b], r) => {
    for (let k = a; k < b; k++) box(c, x + k * 9 + (r % 2) * 4.5, y + r * 5, 9, 5, SHADE);
  });
}

// ── 특별작전 층(유리 골목 · 빙결 부두) ───────────────────────────

const GLASS = '#dbe5e3';
const ICE = '#d3e0e4';

/** 비스듬히 비친 빛 */
function glint(c: C, x: number, y: number, w: number, h: number): void {
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.beginPath();
  c.moveTo(x, y + h); c.lineTo(x + h * 0.6, y); c.lineTo(x + h * 0.6 + w, y); c.lineTo(x + w, y + h);
  c.closePath();
  c.fill();
}
/** 유리 층의 틀 — 위아래 쇠 띠 사이가 통유리 */
function glassWall(c: C): void {
  box(c, 0, 0, W, H, '#a9afaf');
  box(c, 4, 5, W - 8, H - 10, GLASS);
}
/** 마천루 사무층 — 콘크리트 슬래브 사이 통유리. 유리 안은 14~52 */
function officeWall(c: C, pane = GLASS): void {
  box(c, 0, 0, W, H, '#b9b7b1');
  box(c, 0, 58, W, 10, '#a3a19b');
  box(c, 6, 12, W - 12, 42, pane);
}
/** 창살로 나눈 유리 n칸 */
function mullions(c: C, n: number): void {
  for (let k = 1; k < n; k++) box(c, 6 + (k * (W - 12)) / n - 1.5, 12, 3, 42, '#a3a19b');
}
function desk(c: C, x: number): void {
  box(c, x, 41, 34, 2.6, DARK);
  line(c, x + 3, 43.6, x + 3, 54); line(c, x + 31, 43.6, x + 31, 54);
  box(c, x + 10, 29, 14, 9, '#8b8d90');
  line(c, x + 17, 38, x + 17, 41);
}
/** 대성당 벽 — 돌 띠 둘. 띠 사이는 8~60 */
function churchWall(c: C): void {
  box(c, 0, 0, W, H, '#b4b5b6');
  box(c, 0, 0, W, 7, '#9fa1a3');
  box(c, 0, 61, W, 7, '#9fa1a3');
}
/** 얼음 벽 — 맨 아래 고드름은 시트 그림을 둔다. 고드름은 48 아래 */
function iceWall(c: C, fill: string): void {
  c.fillStyle = 'rgba(196,216,222,0.45)';
  c.fillRect(0, 0, W, H);
  box(c, 0, 0, W, 48, fill);
}
function fish(c: C, x: number, y: number, dir: number): void {
  c.save();
  c.translate(x, y);
  c.scale(dir, 1);
  c.beginPath();
  c.moveTo(-15, 0); c.quadraticCurveTo(-3, -10, 12, -1); c.lineTo(20, -7); c.lineTo(18, 0); c.lineTo(20, 7); c.lineTo(12, 1); c.quadraticCurveTo(-3, 10, -15, 0);
  c.closePath();
  c.fillStyle = '#9fb0b6'; c.fill(); c.stroke();
  line(c, -6, -5.4, -4, 0, -6, 5.2);
  line(c, -11, -1.5, -10, -1.5);
  c.restore();
}
function anchor(c: C, x: number, y: number): void {
  c.lineWidth = 3;
  line(c, x, y - 11, x, y + 17);
  line(c, x - 8, y - 6, x + 8, y - 6);
  c.beginPath(); c.arc(x, y + 5, 13, 0.25, Math.PI - 0.25); c.stroke();
  c.lineWidth = 1.4;
  ring(c, x, y - 14, 3.4);
  c.lineWidth = THIN;
}

// ── 구역별 갈래 ──────────────────────────────────────────────────

/** 유럽 약재의 네모 창 둘을 지운다 */
const bareEurope = (wipe: Wipe): void => { for (const x of [48, 185]) wipe(x, 14, 37, 40, 110); };
const bareAsia = (wipe: Wipe): void => { for (const x of [66, 184]) wipe(x, 28, 20, 20, 110); };
const bareEastasia = (wipe: Wipe): void => { for (const x of [48, 172]) wipe(x, 16, 47, 43, 100, 24); };
/** 강턱 지붕의 돔과 탑 · 철근 지붕의 물통와 실외기를 지운다(난간은 살 간격에 맞춰 옮겨 온다) */
const bareAsiaRoof = (wipe: Wipe): void => { wipe(58, 4, 76, 43.8, 14, 50); wipe(159, 4, 39, 43.8, 14, 50); };
const bareModernRoof = (wipe: Wipe): void => { wipe(33, 3, 34, 56, 80.75); wipe(166, 3, 34, 56, 99.15); wipe(200, 3, 36, 56, 104.5); };
const bareModern = (wipe: Wipe): void => { for (const x of [56, 180]) wipe(x, 17, 34, 35, 126, 16); };

/** 버터바는 폭 90으로 눌러 그린다 — 가로를 세 배로 늘려 90 × 68 안에 그리면 제 비율이 나온다 */
const butter = (draw: (c: C) => void): Paint => (c) => { c.scale(3, 1); draw(c); };
const RIND = '#e0a800';

// ── 시트의 빈 창 채우기(12-27) ───────────────────────────────────
// 시트의 약재 층 창은 테두리 네모뿐이라 창살 · 덧창을 그린 갈래 옆에서 그리다 만 칸으로 보였다. 네모 자리(잰 값)에 창살과 턱을 넣는다.

/** 1구역 여닫이창 둘 */
function sashes(c: C): void {
  for (const x of [50.5, 186.5]) {
    box(c, x + 0.5, 17.5, 32, 33, LIGHT);
    box(c, x + 3, 20, 27, 28);
    line(c, x + 16.5, 20, x + 16.5, 48);
    line(c, x + 3, 29, x + 30, 29);
    box(c, x - 1.5, 12.5, 36, 3.6, SHADE);
    box(c, x - 3, 50.5, 39, 3.4, SHADE);
  }
}

/** 판자로 막은 창 둘 — 겉벽이 떨어진 층 */
function boarded(c: C): void {
  for (const [x, s] of [[50.5, 1], [186.5, -1]] as const) {
    box(c, x + 0.5, 17.5, 32, 33, DARK);
    for (const [y, tilt] of [[23, 5], [33, -3], [43, 2]] as const) {
      const d = tilt * s;
      c.beginPath();
      c.moveTo(x - 4, y - 3.4 - d / 2); c.lineTo(x + 37, y - 3.4 + d / 2); c.lineTo(x + 37, y + 3.4 + d / 2); c.lineTo(x - 4, y + 3.4 - d / 2);
      c.closePath();
      c.fillStyle = '#cbbda3';
      c.fill();
      c.stroke();
      c.fillStyle = PALETTE.INK;
      for (const nx of [x - 1, x + 34]) c.fillRect(nx - 0.5, y + (nx - x - 16.5) * d / 41 - 0.5, 1.2, 1.2);
    }
  }
}

/** 1구역 반달 창의 창살. x = 가운데 */
function fanlight(c: C, x: number): void {
  arch(c, x, 50, 18, 31, 0, LIGHT);
  line(c, x, 19, x, 50);
  line(c, x - 9, 29, x + 9, 29);
  line(c, x - 9, 39.5, x + 9, 39.5);
}

/** 2구역 흙벽의 쇠창살 구멍 둘 */
function grilles(c: C): void {
  for (const x of [68.5, 187]) {
    box(c, x, 31, 13, 15, DARK);
    bars(c, x, 31, 13, 15, 3.25);
    box(c, x - 2, 46, 17, 2.6, SHADE);
  }
}

/** 4구역 미닫이창 둘 */
function sliders(c: C): void {
  for (const x of [59, 182.5]) {
    box(c, x, 20.5, 28, 28.5, LIGHT);
    box(c, x + 2, 22.5, 13, 24.5);
    box(c, x + 13, 22.5, 13, 24.5);
    line(c, x + 17, 34, x + 22, 27);
    line(c, x + 18.5, 37, x + 23.5, 30);
    box(c, x - 2, 49, 32, 2.8, SHADE);
  }
}

/** 2구역 흙벽 가운데의 세모 바람 구멍 — 딸려 온 것이 없을 때만 */
function vents(c: C): void {
  for (const [row, n] of [[0, 2], [1, 3], [2, 4]] as const) for (let k = 0; k < n; k++) {
    const x = W / 2 + (k - (n - 1) / 2) * 12;
    const y = 26 + row * 9;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3.6, y + 6.4); c.lineTo(x - 3.6, y + 6.4); c.closePath();
    c.fillStyle = DARK; c.fill(); c.stroke();
  }
}

/** 1구역 현관 양옆의 작은 창 */
function sideLights(c: C): void {
  for (const x of [26.5, 224]) {
    box(c, x, 18.5, 20.5, 20.5, LIGHT);
    line(c, x + 10.25, 18.5, x + 10.25, 39);
    line(c, x, 28.75, x + 20.5, 28.75);
  }
}

/** 1구역 지붕창 — xs = 창 왼쪽 */
function dormers(c: C, xs: readonly number[]): void {
  for (const x of xs) {
    box(c, x, 32, 16, 21, LIGHT);
    line(c, x + 8, 32, x + 8, 53);
    line(c, x, 40, x + 16, 40);
  }
}

/** 2구역 돌 회랑 — 아치 안쪽 그늘과 낮은 난간. xs = 아치 가운데 */
function arcade(c: C, xs: readonly number[]): void {
  for (const x of xs) {
    arch(c, x, 66, 20, 40, 2, DARK);
    rail(c, x - 10, 53, 20, 13, 4);
  }
}

/** 갈래 0(시트 그림 그대로)에 얹는 것. 딸려 온 것이 붙은 벽도 창은 채운다 — 가운데 벽만 비워 둔다 */
const SHEET_FILL: Record<string, Paint> = {
  'europe:weak': sashes,
  'europe:mid': (c) => { for (const x of [40.7, 102.8, 165, 227.8]) fanlight(c, x); },
  'asia:weak': grilles,
  'asia:weak+': (c) => { grilles(c); vents(c); }, // + = 딸려 온 것이 없는 벽
  'asia:hard': (c) => arcade(c, [36, 75.5, 115, 153.5, 192, 231]),
  'modern:weak': sliders,
  'modern:mid': (c) => { for (const [x, y] of [[30, 16], [128, 38], [202, 16], [80, 60], [248, 60]] as const) { line(c, x, y, x + 6, y - 8); line(c, x + 4, y + 1, x + 10, y - 7); } }, // 비친 하늘
  'europe:entrance': sideLights,
  'asia:entrance': (c) => { for (const x of [42.5, 134.5, 226.5]) arch(c, x, 61.5, 30, 41, 2, DARK); }, // 열린 문 안의 그늘
  'modern:entrance': (c) => { // 유리문 두 짝씩
    for (const x of [60, 87, 154.5, 181.5]) { box(c, x + 3, 19, 21, 38, LIGHT); line(c, x + 8, 40, x + 17, 25); }
    for (const x of [87, 181.5]) for (const d of [-5, 5]) { c.lineWidth = 1.4; line(c, x + d, 36, x + d, 46); c.lineWidth = THIN; }
  },
  'europe:roof': (c) => dormers(c, [57, 125.5, 196.5]),
  cathedral: (c) => { // 장미창의 색유리와 양옆 뾰족창
    const [cx, cy] = [134.5, 35.3];
    const tints = ['#a9b7bd', '#bda9a4', '#b9b596'];
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      c.save();
      c.translate(cx, cy);
      c.rotate(a);
      c.beginPath(); c.moveTo(-2.4, -8.9); c.lineTo(-4.4, -18.6); c.arc(0, -18.6, 4.4, Math.PI, 0); c.lineTo(2.4, -8.9); c.closePath();
      c.fillStyle = tints[k % 3]; c.fill(); c.stroke();
      c.restore();
    }
    ring(c, cx, cy, 8.7, LIGHT);
    ring(c, cx, cy, 3.6, tints[1]);
    for (const x of [52, 80, 189, 217]) { arch(c, x, 60, 17, 34, 2, tints[x === 52 || x === 217 ? 0 : 2]); line(c, x, 26, x, 60); line(c, x - 8.5, 44, x + 8.5, 44); }
  },
  'asia:roof': (c) => { // 둥근 지붕의 골
    c.beginPath(); c.moveTo(68, 48); c.bezierCurveTo(69, 15, 120, 15, 121, 48); c.closePath(); c.fillStyle = SHADE; c.fill();
    for (const d of [-1, 0, 1]) { c.beginPath(); c.moveTo(94.5, 23.5); c.quadraticCurveTo(94.5 + d * 14, 28, 94.5 + d * 14, 48); c.stroke(); }
  },
};

const LOOKS: Record<string, readonly Paint[]> = {
  butter: [
    butter((c) => { // 반쯤 벗긴 포장지
      c.beginPath();
      c.moveTo(0, 30);
      for (let x = 0; x < 90; x += 15) { c.lineTo(x + 7.5, 24 + (x % 30 ? 5 : 0)); c.lineTo(x + 15, 31); }
      c.lineTo(90, 68); c.lineTo(0, 68);
      c.closePath();
      c.fillStyle = '#f7f3e6'; c.fill(); c.stroke();
      box(c, 22, 40, 46, 17, '#c8382a');
      c.fillStyle = '#f7f3e6';
      for (const [y, w] of [[45, 30], [50.5, 18]] as const) c.fillRect(45 - w / 2, y, w, 2.4);
      for (const x of [9, 81]) line(c, x, 36, x, 64);
    }),
    butter((c) => { // 칼금 눈금
      for (let k = 1; k < 6; k++) { line(c, k * 15, 6, k * 15, k === 3 ? 34 : 24); line(c, k * 15, 62, k * 15, k === 3 ? 48 : 54); }
      box(c, 0, 0, 90, 6, RIND);
      box(c, 0, 62, 90, 6, RIND);
    }),
    butter((c) => { // 꽃 누름틀 자국
      c.fillStyle = RIND;
      for (const r of [25, 22]) { c.beginPath(); c.ellipse(45, 34, r * 1.35, r, 0, 0, Math.PI * 2); c.stroke(); }
      for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(45 + Math.cos(k * 1.047) * 11, 34 + Math.sin(k * 1.047) * 11, 7, 4.2, k * 1.047, 0, Math.PI * 2); c.fill(); c.stroke(); }
      ring(c, 45, 34, 4.5, '#fff1b0');
    }),
    butter((c) => { // 한쪽을 베어 문 자리
      c.beginPath();
      c.moveTo(90, 8);
      c.quadraticCurveTo(76, 8, 75, 18); c.quadraticCurveTo(64, 20, 67, 31); c.quadraticCurveTo(60, 40, 71, 46); c.quadraticCurveTo(72, 57, 90, 58);
      c.closePath();
      c.fillStyle = '#fff1b0'; c.fill(); c.stroke();
      for (const [x, y] of [[80, 24], [76, 37], [83, 48]] as const) ring(c, x, y, 1.8, RIND);
      line(c, 10, 14, 42, 14); line(c, 10, 20, 30, 20);
    }),
  ],
  office: [
    (c) => { // 책상이 줄지은 사무실
      officeWall(c);
      for (let k = 0; k < 5; k++) desk(c, 14.8 + k * 51.6);
      mullions(c, 5);
    },
    (c) => { // 블라인드 높이가 제각각인 창
      officeWall(c);
      [30, 14, 38, 22, 34, 10].forEach((h, k) => {
        const x = 6 + k * 43;
        box(c, x, 12, 43, h, '#cfcdc7');
        slats(c, x, 12, 43, h, 4);
        line(c, x + 37, 12 + h, x + 37, Math.min(54, 18 + h));
      });
      mullions(c, 6);
    },
    (c) => { // 회의실 — 긴 탁자와 내리막 그래프
      officeWall(c);
      box(c, 96, 17, 78, 21, '#e9e6dc');
      line(c, 102, 21, 116, 25, 130, 23, 146, 31, 166, 34);
      box(c, 60, 43, 150, 3, DARK);
      line(c, 78, 46, 78, 54); line(c, 192, 46, 192, 54);
      for (const x of [34, 52, 212, 230]) { box(c, x, 34, 8, 11, '#8b8d90'); line(c, x + 4, 45, x + 4, 54); }
    },
    (c) => { // 설비층 — 환기 창살과 송풍기 둘
      box(c, 0, 0, W, H, '#a9a7a1');
      for (const x of [8, 184]) { box(c, x, 10, 78, 46, '#96948e'); slats(c, x, 10, 78, 46, 5); }
      for (const x of [113, 157]) {
        ring(c, x, 33, 19, '#96948e');
        for (let k = 0; k < 4; k++) { const a = 0.4 + (k * Math.PI) / 2; c.beginPath(); c.moveTo(x, 33); c.arc(x, 33, 16, a, a + 0.75); c.closePath(); c.fillStyle = DARK; c.fill(); c.stroke(); }
        ring(c, x, 33, 3.5, '#c9c7c0');
      }
    },
    (c) => { // 서류장 층
      officeWall(c, '#a9aaa9');
      for (let k = 0; k < 9; k++) {
        const x = 12 + k * 28;
        box(c, x, 20, 22, 34, '#c4c2bb');
        for (const y of [31, 42.5]) line(c, x, y, x + 22, y);
        for (const y of [25, 36, 47.5]) line(c, x + 8, y, x + 14, y);
        if (k % 3 === 1) for (let i = 0; i < 3; i++) box(c, x + 3 + (i % 2), 17.4 - i * 2.4, 15, 2.4, '#e9e6dc');
      }
    },
    (c) => { // 휴게실 — 자판기 · 긴 의자 · 화분
      officeWall(c);
      box(c, 24, 17, 26, 37, '#8b8d90');
      box(c, 27, 20, 14, 21, '#e9e6dc');
      slats(c, 27, 20, 14, 21, 7);
      box(c, 28, 46, 12, 4, DARK);
      box(c, 92, 38, 76, 5, '#8b8d90'); box(c, 92, 43, 76, 4, DARK);
      line(c, 98, 47, 98, 54); line(c, 162, 47, 162, 54);
      for (const x of [68, 196, 238]) {
        box(c, x - 6, 44, 12, 10, '#c4a27a');
        c.fillStyle = '#8f9c80';
        for (const a of [-0.8, 0, 0.8]) { c.beginPath(); c.ellipse(x + a * 9, 33, 4, 11, a, 0, Math.PI * 2); c.fill(); c.stroke(); }
      }
      mullions(c, 2);
    },
    (c) => { // 창에 매단 청소 발판
      officeWall(c);
      mullions(c, 6);
      line(c, 96, 0, 96, 34); line(c, 174, 0, 174, 34);
      box(c, 88, 34, 94, 17, '#c4a27a');
      line(c, 88, 40, 182, 40);
      box(c, 104, 27, 10, 9, '#8b8d90');
      c.fillStyle = LIGHT;
      for (const x of [22, 36, 204]) { c.beginPath(); c.moveTo(x + 9, 16); c.lineTo(x + 15, 16); c.lineTo(x + 3, 50); c.lineTo(x - 3, 50); c.closePath(); c.fill(); }
    },
  ],
  cathedral: [
    (c) => { // 색유리 뾰족창 다섯
      churchWall(c);
      ['#a9b7bd', '#bda9a4', '#b9b596', '#bda9a4', '#a9b7bd'].forEach((tint, k) => {
        const x = 35 + k * 50;
        arch(c, x, 58, 32, 40, 4, tint);
        line(c, x, 15, x, 58); line(c, x - 16, 38, x + 16, 38);
        ring(c, x, 28, 5, LIGHT);
      });
    },
    (c) => { // 종이 걸린 아치 셋
      churchWall(c);
      for (const x of [55, 135, 215]) {
        arch(c, x, 60, 54, 46, 3, '#8f9193');
        line(c, x - 24, 24, x + 24, 24);
        c.beginPath();
        c.moveTo(x - 4, 26); c.quadraticCurveTo(x - 8, 40, x - 14, 45); c.lineTo(x + 14, 45); c.quadraticCurveTo(x + 8, 40, x + 4, 26);
        c.closePath(); c.fillStyle = '#c4a27a'; c.fill(); c.stroke();
        ring(c, x, 47.5, 2.4, DARK);
      }
    },
    (c) => { // 파이프 오르간
      churchWall(c);
      for (let k = 0; k < 21; k++) {
        const x = 32 + k * 9.8;
        const top = 12 + Math.abs(Math.sin(k * 0.45)) * 18;
        box(c, x, top, 7.6, 49 - top, '#cbccca');
        box(c, x + 2, 41, 3.6, 3, DARK);
      }
      box(c, 24, 49, 222, 11, '#a08a70');
    },
    (c) => { // 돌 천사가 선 벽감 넷
      churchWall(c);
      for (const x of [42, 104, 166, 228]) {
        arch(c, x, 60, 38, 44, 2, '#969899');
        c.fillStyle = '#c6c7c6';
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x, 34); c.quadraticCurveTo(x + s * 17, 24, x + s * 13, 48); c.closePath(); c.fill(); c.stroke(); }
        c.beginPath(); c.moveTo(x - 4, 32); c.lineTo(x + 4, 32); c.lineTo(x + 8, 56); c.lineTo(x - 8, 56); c.closePath(); c.fill(); c.stroke();
        ring(c, x, 27.5, 4.4, '#c6c7c6');
        box(c, x - 11, 56, 22, 4, '#9fa1a3');
      }
    },
    (c) => { // 늘어선 기둥과 세 갈래 등잔
      churchWall(c);
      box(c, 0, 7, W, 54, '#969899');
      for (let k = 0; k < 7; k++) { const x = 9 + k * 42; box(c, x - 6, 7, 12, 54, '#c6c7c6'); box(c, x - 9, 7, 18, 5, '#b4b5b6'); box(c, x - 9, 56, 18, 5, '#b4b5b6'); line(c, x, 12, x, 56); }
      for (let k = 0; k < 6; k++) { const x = 30 + k * 42; line(c, x, 38, x, 61); line(c, x - 7, 36, x - 7, 39, x + 7, 39, x + 7, 36); for (const dx of [-7, 0, 7]) box(c, x + dx - 1.4, 29, 2.8, 8, '#e9e6dc'); }
    },
    (c) => { // 겹겹이 들어간 정문 셋과 기둥
      churchWall(c);
      for (const [x, w, h] of [[56, 48, 42], [135, 66, 53], [214, 48, 42]] as const) {
        arch(c, x, 68, w, h, 4, '#c6c7c6');
        arch(c, x, 68, w - 10, h - 6, 3, '#9fa1a3');
        arch(c, x, 68, w - 20, h - 12, 2, '#a08a70');
        line(c, x, 68 - h + 10, x, 68);
        line(c, x - w / 2 + 10, 40, x + w / 2 - 10, 40);
        for (const d of [-3.5, 3.5]) ring(c, x + d, 54, 1.3, PALETTE.INK);
      }
      for (const x of [16, 95, 175, 254]) { box(c, x - 6, 14, 12, 54, '#c6c7c6'); line(c, x - 6, 14, x, 5, x + 6, 14); box(c, x - 8, 60, 16, 8, '#9fa1a3'); }
    },
  ],
  lobby: [
    (c) => { // 회전문 · 차양 · 양옆 통유리
      box(c, 0, 0, W, H, '#989a9d');
      for (const x of [14, 182]) { box(c, x, 16, 74, 48, GLASS); line(c, x + 37, 16, x + 37, 64); line(c, x, 34, x + 74, 34); }
      box(c, 104, 18, 62, 50, GLASS);
      line(c, 135, 18, 135, 68); line(c, 120, 18, 120, 68); line(c, 150, 18, 150, 68);
      for (const x of [124, 146]) line(c, x, 40, x, 50);
      box(c, 92, 9, 86, 9, '#5d5e61');
      box(c, 0, 64, 100, 4, '#808184'); box(c, 170, 64, 100, 4, '#808184');
    },
  ],
  penthouse: [
    (c) => { // 사장실 — 큰 책상 · 초상화 · 휘장 · 화분
      box(c, 0, 0, W, H, '#989a9d');
      box(c, 0, 0, W, 6, '#c4a27a'); box(c, 0, 60, W, 8, '#808184');
      box(c, 14, 12, 242, 48, GLASS);
      for (const x of [14, 226]) { box(c, x, 12, 30, 48, '#a0564a'); bars(c, x, 12, 30, 48, 6); }
      box(c, 116, 15, 38, 24, '#c4a27a'); box(c, 119, 18, 32, 18, '#e9e6dc');
      line(c, 122, 33, 130, 24, 135, 29, 141, 21, 148, 33);
      box(c, 88, 45, 94, 15, '#a08a70'); box(c, 84, 42, 102, 4, '#c4a27a');
      for (const x of [98, 152]) box(c, x, 49, 20, 7, '#c4a27a');
      for (const x of [62, 208]) { ring(c, x, 38, 9, '#8f9c80'); line(c, x, 47, x, 52); box(c, x - 6, 51, 12, 9, '#c4a27a'); }
    },
  ],
  glass: [
    (c) => { // 병을 늘어놓은 진열창
      glassWall(c);
      for (const x of [92, 178]) box(c, x - 3, 5, 6, H - 10, '#a9afaf');
      line(c, 4, 52, W - 4, 52);
      for (const [x, w, h] of [[22, 10, 24], [40, 14, 15], [62, 9, 30], [112, 16, 13], [134, 9, 27], [154, 12, 19], [198, 9, 29], [218, 15, 14], [242, 10, 22]] as const) {
        box(c, x - w / 2, 52 - h, w, h, SHADE);
        box(c, x - w / 5, 46 - h, w * 0.4, 6, LIGHT);
      }
      for (const x of [14, 104, 190]) glint(c, x, 9, 9, 38);
    },
    (c) => { // 마름모 납틀
      glassWall(c);
      c.save();
      c.beginPath(); c.rect(4, 5, W - 8, H - 10); c.clip();
      for (let x = -60; x < W + 60; x += 19) { line(c, x, 63, x + 58, 5); line(c, x, 5, x + 58, 63); }
      c.restore();
      for (const x of [68, 135, 202]) ring(c, x, 34, 15, '#eef3f1');
      for (const x of [68, 135, 202]) { ring(c, x, 34, 10, GLASS); glint(c, x - 7, 29, 4, 10); }
    },
    (c) => { // 유리 벽돌
      glassWall(c);
      for (let y = 0; y < 3; y++) for (let x = 0; x < 13; x++) {
        const [bx, by] = [5 + x * 20, 6 + y * 18.8];
        box(c, bx, by, 20, 18.8);
        box(c, bx + 4, by + 4, 12, 10.8, (x * 5 + y * 3) % 7 < 2 ? 'rgba(255,255,255,0.7)' : SHADE);
      }
    },
    (c) => { // 온실 — 화분이 비친다
      glassWall(c);
      for (const x of [48, 135, 222]) arch(c, x, 63, 74, 52, 3, LIGHT);
      for (const x of [48, 135, 222]) {
        line(c, x, 63, x, 9);
        line(c, x - 37, 36, x + 37, 36);
        for (const dx of [-18, 18]) {
          for (const k of [-6, 0, 6]) { c.beginPath(); c.ellipse(x + dx + k, 46 + Math.abs(k) * 0.5, 3, 8, k * 0.09, 0, Math.PI * 2); c.fillStyle = '#a3b3a4'; c.fill(); c.stroke(); }
          box(c, x + dx - 6, 54, 12, 9, '#a9afaf');
        }
      }
    },
  ],
  // 재질마다 둘씩 — 약재(맑은 얼음) · 중간재(얼음 벽돌 · 현창) · 강재(얼어붙은 돌벽)
  ice: [
    (c) => { // 물고기가 든 맑은 얼음
      iceWall(c, ICE);
      fish(c, 58, 18, 1); fish(c, 128, 33, -1); fish(c, 206, 20, 1);
      for (const [x, y, r] of [[34, 12, 2], [86, 37, 1.6], [100, 12, 2.4], [162, 16, 1.8], [178, 38, 2.2], [240, 36, 2]] as const) ring(c, x, y, r, LIGHT);
      for (const x of [10, 150, 228]) glint(c, x, 5, 8, 38);
    },
    (c) => { // 성에 낀 통유리
      iceWall(c, ICE);
      for (const x of [12, 98, 184]) {
        box(c, x, 6, 74, 36, LIGHT);
        line(c, x + 37, 6, x + 37, 42);
        for (const [cx, cy, a] of [[x, 42, -0.8], [x + 74, 42, -2.35]] as const) for (const d of [-0.5, 0, 0.5]) line(c, cx, cy, cx + Math.cos(a + d) * 19, cy + Math.sin(a + d) * 19);
        glint(c, x + 40, 10, 7, 26);
      }
    },
    (c) => { // 얼음 벽돌
      iceWall(c, '#c3d2d7');
      for (let y = 0; y < 3; y++) for (let x = -1; x < 7; x++) {
        const bx = Math.max(0, x * 45 + (y % 2) * 22.5);
        const w = Math.min(W, (x + 1) * 45 + (y % 2) * 22.5) - bx;
        if (w > 0) { box(c, bx, y * 16, w, 16); if ((x + y * 2) % 3 === 0 && w > 30) glint(c, bx + 6, y * 16 + 3, 6, 10); }
      }
    },
    (c) => { // 배에서 떼어 온 현창
      iceWall(c, '#c3d2d7');
      for (const y of [12, 24, 36]) line(c, 0, y, W, y);
      for (const x of [45, 105, 165, 225]) {
        ring(c, x, 24, 17, '#a5b3b8');
        ring(c, x, 24, 12, LIGHT);
        for (let k = 0; k < 6; k++) ring(c, x + Math.cos(k * 1.047) * 14.5, 24 + Math.sin(k * 1.047) * 14.5, 0.9);
        glint(c, x - 8, 18, 4, 11);
      }
    },
    (c) => { // 눈이 얹힌 돌벽 — 돌 결은 시트 그대로
      c.fillStyle = 'rgba(168,186,194,0.4)'; c.fillRect(0, 0, W, H);
      c.beginPath();
      c.moveTo(0, 0);
      for (let x = 0; x < W; x += 30) c.quadraticCurveTo(x + 15, 7 + (x % 90) / 9, x + 30, 3);
      c.lineTo(W, 0);
      c.closePath();
      c.fillStyle = '#eef3f3'; c.fill(); c.stroke();
    },
    (c) => { // 쇠갈고리와 사슬이 걸린 돌벽
      c.fillStyle = 'rgba(168,186,194,0.4)'; c.fillRect(0, 0, W, H);
      for (const x of [68, 202]) anchor(c, x, 23);
      c.setLineDash([4, 2.5]);
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(68, 9); c.quadraticCurveTo(135, 40, 202, 9); c.stroke();
      c.setLineDash([]);
      c.lineWidth = THIN;
    },
  ],
  'europe:weak': [
    (c, wipe) => { // 덧창 달린 긴 창 셋
      bareEurope(wipe);
      for (const x of [45, 135, 225]) {
        box(c, x - 11, 13, 22, 40, LIGHT);
        line(c, x, 13, x, 53);
        line(c, x - 11, 27, x + 11, 27);
        for (const sx of [x - 23, x + 12]) { box(c, sx, 13, 11, 40, SHADE); slats(c, sx + 1.5, 14, 8, 38, 3.4); }
        box(c, x - 14, 53, 28, 3, SHADE);
      }
    },
    (c, wipe) => { // 쇠 난간 발코니 둘
      bareEurope(wipe);
      for (const x of [68, 202]) {
        for (const dx of [-13, 1]) { box(c, x + dx, 9, 12, 48, LIGHT); box(c, x + dx + 2.5, 12, 7, 18); box(c, x + dx + 2.5, 33, 7, 20); }
        box(c, x - 17, 6, 34, 3, SHADE);
        rail(c, x - 27, 38, 54, 19);
        for (const dx of [-20, 16]) line(c, x + dx, 60, x + dx + 2, 65, x + dx + 4, 60);
      }
    },
    (c, wipe) => { // 둥근 창과 벽기둥
      bareEurope(wipe);
      for (const x of [67, 203]) {
        ring(c, x, 34, 17, SHADE);
        ring(c, x, 34, 13, LIGHT);
        line(c, x - 13, 34, x + 13, 34);
        line(c, x, 21, x, 47);
      }
      for (const x of [14, 128, 242]) { box(c, x, 8, 14, 52, SHADE); box(c, x - 2, 3, 18, 5, SHADE); box(c, x - 2, 60, 18, 5, SHADE); line(c, x + 5, 11, x + 5, 57); line(c, x + 9, 11, x + 9, 57); }
    },
    (c) => { // 겉벽이 떨어진 자리
      boarded(c);
      bricks(c, 96, 12, [[1, 4], [0, 5], [0, 4], [1, 3]]);
      bricks(c, 6, 44, [[0, 2], [0, 3], [0, 3], [0, 4]]);
      bricks(c, 226, 8, [[1, 4], [0, 4], [1, 3]]);
      line(c, 141, 30, 150, 36, 149, 42, 157, 49);
    },
  ],
  'europe:mid': [
    (c) => { // 커튼 친 창과 닫힌 덧창
      for (const [x, shut] of [[41, 1], [103, 0], [165, 0], [228, 1]] as const) {
        if (shut) { box(c, x - 9, 20, 18, 30, SHADE); line(c, x, 20, x, 50); slats(c, x - 9, 20, 18, 30, 3.4); continue; }
        c.fillStyle = LIGHT;
        c.fillRect(x - 9, 18, 18, 32);
        for (const s of [-1, 1]) for (const d of [9, 6.5, 4]) { c.beginPath(); c.moveTo(x + s * d * 0.45, 17); c.quadraticCurveTo(x + s * d * 0.6, 34, x + s * (d * 0.4 + 5), 50); c.stroke(); }
      }
    },
    (c, wipe) => { // 가운데 돌출창
      for (const x of [40.7, 227.8]) fanlight(c, x);
      for (const x of [88, 150]) wipe(x, 10, 31, 44, 57, 30);
      box(c, 98, 12, 74, 42, SHADE);
      for (const [x, w] of [[102, 14], [119, 32], [154, 14]] as const) { box(c, x, 16, w, 32, LIGHT); line(c, x, 26, x + w, 26); line(c, x + w / 2, 26, x + w / 2, 48); }
      line(c, 94, 12, 102, 6, 168, 6, 176, 12, 94, 12);
      line(c, 98, 54, 108, 62, 162, 62, 172, 54);
    },
  ],
  'europe:hard': [
    (c) => { // 벽을 붙드는 쇠 고정판
      for (const x of [46, 89, 132, 175, 218]) {
        ring(c, x, 34, 6, SHADE);
        c.lineWidth = 1.3;
        line(c, x - 3.4, 30.6, x + 3.4, 37.4);
        line(c, x + 3.4, 30.6, x - 3.4, 37.4);
        c.lineWidth = THIN;
      }
    },
  ],
  'europe:roof': [
    (c, wipe) => { // 시계 다락
      dormers(c, [57, 196.5]);
      wipe(108, 5.5, 54, 57, 97, 11); // 97~108 = 판 이음선이 없는 자리(선이 들면 늘어나 번진다)
      box(c, 113, 27, 44, 35, SHADE);
      line(c, 108, 27, 135, 7, 162, 27, 108, 27);
      clock(c, 135, 42, 13);
    },
    (c, wipe) => { // 둥근 다락 창 셋
      for (const x of [48, 118, 188]) wipe(x, 5.5, 34, 57, 97, 11);
      for (const x of [65, 135, 205]) {
        c.beginPath();
        c.moveTo(x - 19, 57); c.quadraticCurveTo(x - 17, 52, x - 16, 38); c.quadraticCurveTo(x, 6, x + 16, 38); c.quadraticCurveTo(x + 17, 52, x + 19, 57); c.closePath();
        c.fillStyle = SHADE; c.fill(); c.stroke();
        ring(c, x, 39, 12, SHADE);
        ring(c, x, 39, 9, LIGHT);
        line(c, x - 9, 39, x + 9, 39);
        line(c, x, 30, x, 48);
        box(c, x - 21, 57, 42, 3, SHADE);
      }
    },
    (c, wipe) => { // 화실 — 비스듬한 유리창
      dormers(c, [57, 196.5]);
      wipe(119, 13, 32, 47, 97, 11);
      c.beginPath();
      c.moveTo(101, 12); c.lineTo(169, 12); c.lineTo(178, 58); c.lineTo(92, 58); c.closePath();
      c.fillStyle = '#d6cabd'; c.fill(); c.stroke();
      for (let k = 1; k < 6; k++) line(c, 101 + k * 11.33, 12, 92 + k * 14.33, 58);
      for (const f of [0.34, 0.67]) line(c, 101 - 9 * f, 12 + 46 * f, 169 + 9 * f, 12 + 46 * f);
      box(c, 98, 8.5, 74, 3.5, SHADE);
      box(c, 89, 58, 92, 3, SHADE);
      line(c, 112, 30, 121, 17);
      line(c, 117, 32, 127, 17);
    },
  ],
  'europe:entrance': [
    (c, wipe) => { // 줄무늬 차양 가게
      sideLights(c);
      wipe(70, 12, 126, 56, 54, 15);
      for (const x of [74, 151]) { box(c, x, 26, 46, 30, LIGHT); box(c, x, 56, 46, 9, SHADE); line(c, x + 23, 26, x + 23, 56); line(c, x + 6, 48, x + 16, 34); line(c, x + 10, 50, x + 19, 38); }
      box(c, 125, 26, 21, 40, SHADE); box(c, 128, 30, 15, 22, LIGHT); ring(c, 142.6, 57, 0.9, PALETTE.INK);
      for (let k = 0; k < 14; k++) {
        const x = 65 + k * 10;
        c.beginPath();
        c.moveTo(x + 2, 12); c.lineTo(x + 12 - (k > 6 ? 4 : 0), 12); c.lineTo(x + 10, 25);
        c.arc(x + 5, 25, 5, 0, Math.PI); c.closePath();
        c.fillStyle = k % 2 ? LIGHT : DARK;
        c.fill(); c.stroke();
      }
    },
    (c, wipe) => { // 마차가 드나들던 큰 대문
      sideLights(c);
      wipe(70, 12, 126, 56, 54, 15);
      arch(c, 135, 67, 62, 53, 0, SHADE);
      arch(c, 135, 67, 52, 47, 0, LIGHT);
      line(c, 135, 20, 135, 67);
      for (const x of [113, 139]) { box(c, x, 36, 18, 12); box(c, x, 51, 18, 13); }
      line(c, 109, 33, 161, 33);
      for (const x of [88, 182]) { line(c, x, 24, x, 28); box(c, x - 4, 28, 8, 11, LIGHT); line(c, x - 6, 28, x, 23, x + 6, 28); line(c, x, 39, x, 43); }
    },
    (c, wipe) => { // 회랑 — 아치 다섯
      wipe(70, 12, 126, 56, 54, 15);
      for (const x of [21, 219]) wipe(x, 12, 33, 40, 54, 15);
      for (const x of [33, 84, 135, 186, 237]) {
        arch(c, x, 67, 41, 50, 0, SHADE);
        arch(c, x, 67, 33, 45, 0, DARK);
        box(c, x - 5, 13.5, 10, 6, LIGHT);
      }
      line(c, 135, 22, 135, 30);
      box(c, 131, 30, 8, 11, LIGHT);
    },
    (c, wipe) => { // 양쪽에서 오르는 층계 위 문
      sideLights(c);
      wipe(70, 12, 126, 56, 54, 15);
      box(c, 119, 12.5, 32, 3.5, SHADE);
      box(c, 122, 16, 26, 28, LIGHT);
      line(c, 135, 16, 135, 44);
      for (const x of [125, 137.5]) { box(c, x, 19, 7.5, 9); box(c, x, 31, 7.5, 10); }
      box(c, 113, 44, 44, 23, SHADE);
      arch(c, 135, 67, 18, 16, 0, DARK);
      for (const d of [-1, 1]) {
        for (let k = 0; k < 6; k++) box(c, 135 + d * (22 + k * 6.5) - (d < 0 ? 6.5 : 0), 47 + k * 3.4, 6.5, 20 - k * 3.4, SHADE);
        c.lineWidth = 1.1;
        line(c, 135 + d * 22, 34, 135 + d * 61, 54.5, 135 + d * 61, 64);
        c.lineWidth = THIN;
        for (let k = 0; k < 6; k++) line(c, 135 + d * (25 + k * 6.5), 35.5 + k * 3.4, 135 + d * (25 + k * 6.5), 47 + k * 3.4);
      }
    },
    (c, wipe) => { // 접이 유리문을 단 카페 — 바깥에 의자 둘과 탁자
      wipe(70, 12, 126, 56, 54, 15);
      for (const x of [21, 219]) wipe(x, 12, 33, 40, 54, 15);
      box(c, 28, 14, 214, 8, DARK);
      for (let k = 0; k < 8; k++) {
        const x = 32 + k * 25.8;
        box(c, x, 24, 23.5, 42, LIGHT);
        line(c, x, 51, x + 23.5, 51);
        line(c, x + 11.7, 24, x + 11.7, 51);
      }
      for (const x of [58, 212]) {
        c.lineWidth = 1.1;
        box(c, x - 9, 53, 18, 2, PALETTE.INK);
        line(c, x, 55, x, 66, x - 5, 67.5);
        line(c, x, 66, x + 5, 67.5);
        for (const d of [-1, 1]) line(c, x + d * 19, 45, x + d * 17, 57, x + d * 11, 57, x + d * 11, 67);
        for (const d of [-1, 1]) line(c, x + d * 17, 57, x + d * 19, 67);
        c.lineWidth = THIN;
      }
    },
  ],
  'asia:weak': [
    (c, wipe) => { // 뾰족창 셋
      bareAsia(wipe);
      for (const x of [67, 135, 203]) { arch(c, x, 58, 28, 38, 3, SHADE); arch(c, x, 58, 20, 32, 2, LIGHT); bars(c, x - 10, 36, 20, 22, 5); slats(c, x - 10, 34, 20, 24, 6); }
    },
    (c, wipe) => { // 바람 구멍 띠
      bareAsia(wipe);
      line(c, 0, 22, W, 22);
      line(c, 0, 46, W, 46);
      for (let x = 13.5; x < W; x += 27) {
        c.beginPath(); c.moveTo(x, 25); c.lineTo(x + 9, 34); c.lineTo(x, 43); c.lineTo(x - 9, 34); c.closePath();
        c.fillStyle = DARK; c.fill(); c.stroke();
        box(c, x + 11.5, 32, 4, 4, SHADE);
      }
    },
    (c) => { // 겉흙이 떨어진 자리
      grilles(c);
      bricks(c, 98, 24, [[1, 5], [0, 5], [0, 6], [2, 5]]);
      bricks(c, 10, 46, [[0, 3], [0, 4], [0, 4]]);
      line(c, 153, 40, 162, 46, 160, 54, 170, 62);
    },
  ],
  'asia:mid': [
    (c, wipe) => { // 큰 뾰족창 둘
      for (const x of [14, 80, 145, 210]) wipe(x, 5, 44, 60, 57, 22);
      for (const x of [67, 203]) {
        box(c, x - 34, 8, 68, 54, SHADE);
        arch(c, x, 62, 46, 46, 3, LIGHT);
        for (const d of [-15, -7.5, 0, 7.5, 15]) line(c, x + d, 62, x + d, 30 + Math.abs(d) * 0.4);
        slats(c, x - 22, 32, 44, 30, 7);
      }
    },
  ],
  'asia:hard': [
    (c) => { // 문살 창 — 아치마다 빗살을 끼웠다
      for (const x of [36, 76, 115, 154, 192, 231]) {
        c.save();
        c.beginPath();
        c.rect(x - 11, 24, 22, 42);
        c.clip();
        c.fillStyle = SHADE;
        c.fillRect(x - 11, 24, 22, 42);
        for (let k = -48; k < 48; k += 7) { line(c, x - 24, 45 + k, x + 24, 45 + k + 48); line(c, x - 24, 45 + k, x + 24, 45 + k - 48); }
        c.restore();
      }
    },
    (c) => { // 하나 건너 쇠띠 두른 널문
      arcade(c, [75.5, 153.5, 231]);
      for (const x of [36, 115, 192]) {
        box(c, x - 11, 26, 22, 40, DARK);
        bars(c, x - 11, 26, 22, 40, 5.5);
        for (const y of [34, 54]) { box(c, x - 11, y, 22, 3.4, '#8d8577'); for (const d of [-8, 0, 8]) ring(c, x + d, y + 1.7, 0.7); }
        ring(c, x + 6, 46, 2.2, LIGHT);
      }
    },
  ],
  'asia:roof': [
    (c, wipe) => { // 작은 돔 셋
      bareAsiaRoof(wipe);
      for (const [x, r] of [[56, 19], [135, 29], [214, 19]] as const) {
        c.beginPath();
        c.moveTo(x - r, 48); c.quadraticCurveTo(x - r * 1.12, 48 - r * 0.75, x, 48 - r * 1.25); c.quadraticCurveTo(x + r * 1.12, 48 - r * 0.75, x + r, 48); c.closePath();
        c.fillStyle = SHADE; c.fill(); c.stroke();
        for (const d of [-0.45, 0.45]) { c.beginPath(); c.moveTo(x + r * d, 48); c.quadraticCurveTo(x + r * d * 1.25, 48 - r * 0.7, x, 48 - r * 1.25); c.stroke(); }
        line(c, x, 48 - r * 1.25, x, 42 - r * 1.25);
        ring(c, x, 40.5 - r * 1.25, 1.6, SHADE);
      }
    },
    (c, wipe) => { // 옥상에서 차 마시는 자리 — 기둥 넷에 친 천
      bareAsiaRoof(wipe);
      for (const x of [70, 113, 157, 200]) line(c, x, 19, x, 48);
      c.beginPath();
      c.moveTo(62, 21);
      for (let k = 0; k < 3; k++) c.quadraticCurveTo(83.5 + k * 43, 12, 113 + k * 43 - (k === 2 ? -9 : 0), 21);
      for (let k = 0; k < 6; k++) c.quadraticCurveTo(196 - k * 24.3, 33, 183.6 - k * 24.3, 25);
      c.closePath();
      c.fillStyle = '#d8cab0'; c.fill(); c.stroke();
      for (const x of [88, 135, 182]) {
        c.beginPath();
        c.moveTo(x - 3, 37); c.lineTo(x + 3, 37); c.quadraticCurveTo(x + 9, 42, x + 5, 48); c.lineTo(x - 5, 48); c.quadraticCurveTo(x - 9, 42, x - 3, 37); c.closePath();
        c.fillStyle = SHADE; c.fill(); c.stroke();
      }
    },
  ],
  'asia:entrance': [
    (c) => { // 못 박은 나무문
      for (const x of [43, 135, 227]) {
        arch(c, x, 66, 31, 45, 2, SHADE);
        line(c, x, 22, x, 66);
        for (const dx of [-10, -5, 5, 10]) for (const y of [38, 46, 54, 62]) ring(c, x + dx, y, 0.8, PALETTE.INK);
      }
    },
    (c) => { // 천 차양 좌판 — 단지와 바구니
      for (const [x, tone] of [[43, '#94826a'], [135, '#d8cab0'], [227, '#94826a']] as const) { // 뒤의 아치 선이 안 비치게 속이 찬 색
        arch(c, x, 60, 32, 41, 2, '#8a7757');
        for (const d of [-1, 1]) line(c, x + d * 30, 25, x + d * 30, 67);
        c.beginPath();
        c.moveTo(x - 27, 10); c.lineTo(x + 27, 10); c.lineTo(x + 34, 27);
        for (let k = 0; k < 4; k++) c.quadraticCurveTo(x + 25.5 - k * 17, 33, x + 17 - k * 17, 27);
        c.closePath();
        c.fillStyle = tone; c.fill(); c.stroke();
        for (const d of [-13, 0, 13]) line(c, x + d, 10, x + d * 1.3, 29);
        box(c, x - 29, 51, 58, 4, '#a08c6c');
        for (const d of [-19, 0, 19]) {
          c.beginPath();
          c.moveTo(x + d - 4, 43); c.lineTo(x + d + 4, 43); c.quadraticCurveTo(x + d + 10, 47, x + d + 5, 51); c.lineTo(x + d - 5, 51); c.quadraticCurveTo(x + d - 10, 47, x + d - 4, 43); c.closePath();
          c.fillStyle = '#d8cab0'; c.fill(); c.stroke();
        }
      }
    },
    (c) => { // 묶어 올린 휘장과 등
      for (const x of [43, 135, 227]) {
        arch(c, x, 60, 32, 41, 2, DARK);
        for (const d of [-1, 1]) {
          c.beginPath();
          c.moveTo(x, 18); c.quadraticCurveTo(x + d * 14, 23, x + d * 16, 35); c.lineTo(x + d * 16, 60); c.lineTo(x + d * 9, 60); c.quadraticCurveTo(x + d * 15, 49, x + d * 13, 44); c.quadraticCurveTo(x + d * 5, 34, x, 18); c.closePath();
          c.fillStyle = LIGHT; c.fill(); c.stroke();
          line(c, x + d * 11, 44, x + d * 16, 44);
        }
      }
      for (const x of [89, 181]) {
        line(c, x, 0, x, 14);
        c.beginPath();
        c.moveTo(x - 3, 14); c.lineTo(x + 3, 14); c.lineTo(x + 8, 23); c.lineTo(x, 34); c.lineTo(x - 8, 23); c.closePath();
        c.fillStyle = LIGHT; c.fill(); c.stroke();
        line(c, x - 8, 23, x + 8, 23);
      }
    },
  ],
  'eastasia:weak': [
    (c, wipe) => { // 둥근 달창
      bareEastasia(wipe);
      for (const x of [72, 196]) {
        ring(c, x, 37, 22, SHADE);
        ring(c, x, 37, 18, LIGHT);
        c.save();
        c.beginPath(); c.arc(x, 37, 18, 0, Math.PI * 2); c.clip();
        bars(c, x - 18, 19, 36, 36, 7.2);
        line(c, x - 18, 31, x + 18, 31); line(c, x - 18, 43, x + 18, 43);
        c.restore();
      }
    },
    (c) => { // 반쯤 말아 올린 대발
      for (const [x, y] of [[51.5, 40], [175.5, 30]] as const) {
        box(c, x - 2, 17, 45, y - 17, '#cdbf9f');
        slats(c, x - 2, 17, 45, y - 17, 2.2);
        for (const dx of [9, 32]) line(c, x + dx, 17, x + dx, y);
        box(c, x - 4, y, 49, 4.4, '#b9a985');
        line(c, x + 20, y + 4, x + 20, y + 13);
      }
    },
  ],
  'eastasia:mid': [
    (c, wipe) => { // 가운데 두 칸은 미닫이 넉 짝
      for (const x of [72, 138]) {
        wipe(x + 12, 26, 36, 34, 8, 11);
        for (let k = 0; k < 4; k++) {
          const l = x + k * 14.8;
          box(c, l, 25, 14.8, 42, LIGHT);
          box(c, l + 2.2, 28, 10.4, 26);
          bars(c, l + 2.2, 28, 10.4, 26, 3.5);
          for (const y of [34, 41, 48]) line(c, l + 2.2, y, l + 12.6, y);
          box(c, l + 2.2, 57, 10.4, 7, SHADE);
        }
      }
    },
    (c) => { // 창 밑 마루 난간
      for (const x of [6, 72, 138, 204]) {
        rail(c, x, 51, 59, 11, 59);
        for (let k = 0; k < 4; k++) { const l = x + 2 + k * 14; line(c, l, 51, l + 13, 62); line(c, l + 13, 51, l, 62); }
      }
    },
  ],
  'eastasia:hard': [
    (c) => { // 세로 쇠띠와 못
      for (const x of [48, 88, 131, 175, 217]) {
        box(c, x - 4, 4, 8, H - 4, SHADE);
        for (let y = 9; y < H; y += 9) ring(c, x, y, 1.3, DARK);
      }
    },
    (c) => { // 빗장 지른 널벽
      for (const y of [17, 49]) {
        box(c, 0, y, W, 6, '#a59c8e');
        for (const x of [48, 88, 131, 175, 217]) { box(c, x - 5, y - 3, 10, 12, SHADE); ring(c, x, y + 3, 1.4, DARK); }
      }
    },
  ],
  'eastasia:roof': [
    (c) => { // 용마루 위로 솟은 누각
      box(c, 111, 25, 48, 24, '#a79d86');
      for (const x of [115, 137]) { box(c, x, 29, 18, 16, LIGHT); bars(c, x, 29, 18, 16, 4.5); line(c, x, 37, x + 18, 37); }
      box(c, 105, 48, 60, 4, '#a79d86');
      for (let k = 0; k <= 8; k++) line(c, 105 + k * 7.5, 45, 105 + k * 7.5, 48);
      line(c, 105, 45, 165, 45);
      c.beginPath();
      c.moveTo(94, 27); c.quadraticCurveTo(110, 24, 117, 8); c.lineTo(153, 8); c.quadraticCurveTo(160, 24, 176, 27); c.lineTo(174, 30.5); c.lineTo(96, 30.5); c.closePath();
      c.fillStyle = '#948a75'; c.fill(); c.stroke();
      for (let k = 1; k < 9; k++) line(c, 117 + k * 4, 9, 101 + k * 7.6, 30);
      box(c, 113, 5, 44, 4, '#a79d86');
    },
  ],
  'eastasia:entrance': [
    (c) => { // 문 위에 건 천
      for (let k = 0; k < 5; k++) {
        const x = 93.5 + k * 16.6;
        c.beginPath();
        c.moveTo(x, 13); c.lineTo(x + 15.6, 13); c.lineTo(x + 15.2, 33); c.quadraticCurveTo(x + 8, 35.5, x + 0.6, 33); c.closePath();
        c.fillStyle = '#8f8574'; c.fill(); c.stroke();
        ring(c, x + 7.8, 23, 3.6, '#d9cdb0');
      }
    },
    (c, wipe) => { // 둥근 달문 — 안쪽에 대나무
      wipe(78, 4, 114, 55.5, 40, 36);
      c.beginPath();
      c.arc(135, 35, 26, Math.PI * 0.62, Math.PI * 2.38);
      c.closePath();
      c.fillStyle = SHADE; c.fill(); c.stroke();
      c.beginPath();
      c.arc(135, 35, 22, Math.PI * 0.6, Math.PI * 2.4);
      c.closePath();
      c.fillStyle = LIGHT; c.fill(); c.stroke();
      for (const [x, y] of [[124, 18], [131, 15], [143, 16]] as const) {
        box(c, x, y, 2.6, 53 - y, DARK);
        for (let k = y + 8; k < 50; k += 9) line(c, x - 0.8, k, x + 3.4, k);
        for (const d of [-1, 1]) line(c, x + 1.3, y + 11, x + 1.3 + d * 7, y + 7, x + 1.3 + d * 10, y + 10);
      }
      for (const x of [66, 204]) { box(c, x - 17, 22, 34, 20, SHADE); bars(c, x - 17, 22, 34, 20, 4.2); line(c, x - 17, 32, x + 17, 32); }
    },
    (c) => { // 활짝 연 문 — 처마에 초롱 둘
      box(c, 95.5, 9.5, 80, 48.5, '#6d6455');
      box(c, 118, 26, 35, 21, LIGHT);
      for (const x of [129.7, 141.3]) line(c, x, 26, x, 47);
      box(c, 121, 49, 28, 3, SHADE);
      for (const x of [95.5, 162.5]) { box(c, x, 9.5, 13, 48.5, LIGHT); bars(c, x, 11, 13, 28, 3.2); line(c, x, 39, x + 13, 39); }
      for (const x of [52, 218]) {
        line(c, x, 7.5, x, 14);
        box(c, x - 4, 14, 8, 2.5, DARK);
        c.beginPath();
        c.ellipse(x, 25, 10.5, 8.5, 0, 0, Math.PI * 2);
        c.fillStyle = LIGHT; c.fill(); c.stroke();
        for (const w of [3.5, 7.5]) { c.beginPath(); c.ellipse(x, 25, w, 8.5, 0, 0, Math.PI * 2); c.stroke(); }
        box(c, x - 4, 33.5, 8, 2.5, DARK);
        line(c, x, 36, x, 43);
      }
    },
  ],
  'modern:weak': [
    (c, wipe) => { // 가로 띠창
      bareModern(wipe);
      box(c, 0, 20, W, 27, '#dedbd1');
      bars(c, 0, 20, W, 27, 22.5);
      for (const k of [1, 2, 5, 8, 9]) { box(c, k * 22.5, 20, 22.5, k % 2 ? 17 : 10, SHADE); slats(c, k * 22.5, 20, 22.5, k % 2 ? 17 : 10, 2.6); }
      box(c, 0, 47, W, 3.4, SHADE);
    },
    (c) => { // 바깥 비상계단
      sliders(c);
      line(c, 101, 0, 156, 56); line(c, 107, 0, 162, 56);
      for (let k = 0; k < 9; k++) line(c, 104 + k * 6, 3 + k * 6.1, 110 + k * 6, 3 + k * 6.1);
      line(c, 113, 0, 168, 44);
      rail(c, 96, 42, 78, 15, 6);
      for (const x of [98, 168]) line(c, x, 60, x + 2, 67);
    },
    (c) => { // 벽을 타고 내린 배관
      sliders(c);
      for (const x of [20, 135, 238]) {
        c.fillStyle = SHADE; c.fillRect(x, 0, 7, H);
        line(c, x, 0, x, H); line(c, x + 7, 0, x + 7, H);
        for (const y of [12, 50]) box(c, x - 2, y, 11, 4, '#a9a9a7');
      }
      box(c, 142, 31, 9, 6, SHADE);
      box(c, 151, 22, 24, 24, '#b9b9b6'); slats(c, 154, 24, 18, 20, 3.2);
    },
  ],
  'modern:mid': [
    (c) => { // 블라인드와 비친 하늘
      for (const [col, row, hgt] of [[1, 0, 20], [2, 0, 12], [5, 1, 20], [6, 1, 20], [9, 0, 9], [3, 2, 14], [8, 2, 20]] as const) {
        const [x, y] = [0.8 + col * 24.45, 1.2 + row * 22.2];
        box(c, x, y, 22.6, hgt, SHADE);
        slats(c, x, y, 22.6, hgt, 2.7);
      }
      for (const [col, row] of [[4, 0], [7, 0], [0, 1], [9, 1], [5, 2]] as const) {
        const [x, y] = [0.8 + col * 24.45, 1.2 + row * 22.2];
        line(c, x + 5, y + 16, x + 14, y + 4); line(c, x + 10, y + 17, x + 18, y + 6);
      }
    },
  ],
  'modern:hard': [
    (c) => { // 골판 — 짐 상자 벽. 가운데 칸은 빗장 문
      for (const x of [7, 94, 180.5]) {
        c.fillStyle = PLATE;
        c.fillRect(x, 4.6, 81, 58);
        for (let k = 3; k < 80; k += 9) { c.fillStyle = SHADE; c.fillRect(x + k, 6, 4, 55); line(c, x + k, 6, x + k, 61); line(c, x + k + 4, 6, x + k + 4, 61); }
      }
      box(c, 104, 7, 61, 54, PLATE);
      line(c, 134.5, 7, 134.5, 61);
      for (const x of [115, 127, 142, 154]) { box(c, x - 1, 7, 2, 54, LIGHT); for (const y of [14, 52]) box(c, x - 3, y, 6, 3, SHADE); box(c, x - 1, 36, 7, 2.4, DARK); }
    },
    (c) => { // 환풍기 셋
      for (const x of [47.5, 134.5, 221]) {
        c.fillStyle = PLATE;
        c.fillRect(x - 40.5, 4.6, 81, 58);
        for (const s of [-1, 1]) { box(c, x + s * 33 - 5, 12, 10, 43, SHADE); slats(c, x + s * 33 - 5, 12, 10, 43, 4.3); }
        ring(c, x, 33.5, 25, SHADE);
        ring(c, x, 33.5, 22, DARK);
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + 0.35;
          c.beginPath();
          c.moveTo(x, 33.5);
          c.arc(x, 33.5, 20, a, a + 0.85);
          c.closePath();
          c.fillStyle = PLATE;
          c.fill();
          c.stroke();
        }
        ring(c, x, 33.5, 4.5, LIGHT);
      }
    },
  ],
  'modern:roof': [
    (c, wipe) => { // 옥탑방과 접시 안테나
      bareModernRoof(wipe);
      box(c, 150, 16, 62, 25, '#cfcfcd');
      box(c, 146, 12.5, 70, 3.5, DARK);
      box(c, 158, 22, 14, 19, SHADE);
      box(c, 182, 22, 20, 10, LIGHT);
      line(c, 192, 22, 192, 32);
      c.beginPath();
      c.moveTo(60, 9); c.quadraticCurveTo(56, 29, 78, 29); c.closePath();
      c.fillStyle = LIGHT; c.fill(); c.stroke();
      line(c, 69, 19, 76, 13);
      line(c, 65, 27, 65, 41);
      for (const y of [6, 11, 16]) line(c, 105, y, 121, y);
      line(c, 113, 3, 113, 41);
    },
    (c, wipe) => { // 빈 광고판
      bareModernRoof(wipe);
      for (const x of [75, 115, 155, 195]) line(c, x, 30, x, 41);
      box(c, 58, 6, 154, 27, '#cfcfcd');
      box(c, 62, 9.5, 146, 20, LIGHT);
      for (const x of [84, 135, 186]) { line(c, x, 33, x, 37, x - 6, 37); box(c, x - 11, 35, 6, 4, DARK); }
    },
  ],
  'modern:entrance': [
    (c) => { // 내린 철문
      for (const x of [59.5, 154.5]) { box(c, x, 20, 55.5, 46, '#b3b3b1'); slats(c, x, 20, 55.5, 40, 3.3); box(c, x, 60.5, 55.5, 5.5, SHADE); box(c, x + 25, 61.5, 5.5, 3.4, PALETTE.INK); }
    },
    (c, wipe) => { // 유리 로비와 회전문
      wipe(50, 8, 170, 60, 37, 13);
      box(c, 46, 9, 178, 5, DARK);
      for (const x of [55, 80, 165, 190]) { box(c, x, 14, 25, 53, LIGHT); line(c, x, 48, x + 25, 48); line(c, x + 6, 40, x + 17, 22); }
      box(c, 105, 14, 60, 53, SHADE);
      box(c, 112, 22, 46, 45, LIGHT);
      for (const x of [123, 135, 147]) line(c, x, 22, x, 67);
      c.beginPath();
      c.ellipse(135, 22, 23, 4, 0, 0, Math.PI * 2);
      c.fillStyle = DARK; c.fill(); c.stroke();
      for (const x of [119, 151]) line(c, x, 38, x, 52);
    },
    (c, wipe) => { // 지하 주차장 — 높이 막대와 차단기
      wipe(50, 8, 170, 60, 37, 13);
      box(c, 57, 14, 108, 53, SHADE);
      box(c, 62, 19, 98, 48, '#77777a');
      c.beginPath();
      c.moveTo(62, 67); c.lineTo(88, 44); c.lineTo(134, 44); c.lineTo(160, 67); c.closePath();
      c.fillStyle = SHADE; c.fill(); c.stroke();
      line(c, 111, 46, 111, 66);
      for (const x of [74, 148]) line(c, x, 19, x, 25);
      box(c, 68, 25, 86, 5, LIGHT);
      c.fillStyle = PALETTE.INK;
      for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(70 + k * 12, 30); c.lineTo(75 + k * 12, 25); c.lineTo(80 + k * 12, 25); c.lineTo(75 + k * 12, 30); c.closePath(); c.fill(); }
      box(c, 176, 26, 36, 41, LIGHT);
      box(c, 172, 22, 44, 4, DARK);
      box(c, 181, 31, 26, 15, SHADE);
      line(c, 194, 31, 194, 46);
    },
  ],
};

// ── 고르기 · 굽기 ────────────────────────────────────────────────

const looks = new WeakMap<Floor, number>();
/** 처음부터 맨 아래 · 맨 위였던 층(2층 이상 건물) */
const feet = new WeakSet<Floor>();
const tops = new WeakSet<Floor>();
export const wasFoot = (f: Floor): boolean => feet.has(f);
export const wasRoof = (f: Floor): boolean => tops.has(f);
const snowy = new WeakSet<Floor>();
/** 눈 오는 날 내려온 건물의 지붕층인가 */
export const wasSnowy = (f: Floor): boolean => snowy.has(f);
/** 2막 건물의 꼭대기 층 — 위에 첨탑이나 안테나가 선다. 홈의 일감 그림은 종이 높이가 층까지라 안 세운다 */
const crowned = new WeakSet<Floor>();
export const wasCrowned = (f: Floor | undefined): boolean => !!f && crowned.has(f);
/** 가운데에 시계 · 날개 · 북 · 등이 걸리는 명물 층 — 벽 가운데를 비운다(sightArt · sightTwins가 거는 자리와 같다) */
const hung = new WeakSet<Floor>();
const HANGS: Record<string, number> = { bell: 3, mill: 3, wheel: 3, light: 3, drum: 2 };
/** 입힌 건물의 현관 아닌 층. 안 입힌 건물(홈의 지시서 건물 · 명물 몸 · 상점 그림)의 층은 여기 안 든다 */
export const wasUpper = (f: Floor): boolean => looks.has(f) && !feet.has(f);
const baked = new Map<string, HTMLCanvasElement>();

/** 앞 건물의 현관 · 지붕 갈래 */
export interface LastLook { door: number; roof: number }

/** 갈래 번호 하나. prev를 주면 그것과 다른 번호 */
function pickLook(key: string, roll: number, prev?: number): number {
  const n = LOOKS[key]?.length ?? 0;
  if (prev === undefined || !n) return Math.floor(roll * (n + 1));
  return (prev + 1 + Math.floor(roll * n)) % (n + 1);
}

/** 판에 처음 나온 건물의 층마다 갈래 번호를 하나씩 준다. last를 주면 현관과 지붕은 앞 건물과 다르게 뽑는다(판). 안 주면 같은 seed에 늘 같은 얼굴(홈) */
export function dressStack(stack: FallingStack, seed: number, last?: LastLook, snow = false): void {
  if (!stack.floors.length || looks.has(stack.floors[0])) return;
  let r = rngNext(seed);
  const door = pickLook(`${stack.theme}:entrance`, r.value, last?.door);
  r = rngNext(r.state);
  const roof = pickLook(`${stack.theme}:roof`, r.value, last?.roof);
  const foot = stack.floors[0];
  const top = stack.floors[stack.floors.length - 1];
  // 1층짜리와 버터바는 현관도 지붕도 안 보인다 — 「앞 건물」로 안 친다
  if (stack.variant === 'building' && stack.floors.length > 1) {
    feet.add(foot);
    tops.add(top);
    if (snow) snowy.add(top);
    if (last) Object.assign(last, { door, roof });
  }
  const every = HANGS[stack.sight ?? ''];
  if (every) stack.floors.forEach((f, i) => { if ((stack.floors.length - 1 - i) % every === 1) hung.add(f); });
  // 석조 대성당 — 정문 위로 장미창, 꼭대기는 종루. 섞어 뽑으면 성당이 아니라 층마다 다른 창고로 보인다
  if (stack.variant === 'cathedral') {
    const mid = [0, 4, 1, r.value < 0.5 ? 3 : 5];
    stack.floors.forEach((f, i) => looks.set(f, i === 0 ? 6 : i === stack.floors.length - 1 ? 2 : mid[(i - 1) % mid.length]));
    if (last) crowned.add(top);
    return;
  }
  if (stack.variant === 'skyscraper' && last) crowned.add(top);
  let below: number | undefined;
  let prev: Floor | undefined;
  for (const f of stack.floors) {
    r = rngNext(r.state);
    if (LOOKS[f.mat]) { // 버터바 · 대성당 · 마천루는 바로 아래층과 다른 그림
      below = pickLook(f.mat, r.value, below);
      looks.set(f, below);
    } else {
      looks.set(f, Math.floor(r.value * 64));
      // 같은 재질이 붙으면 한 칸 옮긴다 — 똑같은 그림이 잇달아 쌓이지 않게
      const key = `${stack.theme}:${f.mat}`;
      if (prev?.mat === f.mat && lookIndex(key, prev) === lookIndex(key, f)) looks.set(f, looks.get(f)! + 1);
    }
    prev = f;
  }
  if (!feet.has(foot)) return;
  looks.set(foot, door);
  looks.set(top, roof);
}

/** 시트 그림을 안 쓰고 늘 갈래로 그리는 층 */
const NO_SHEET: ReadonlySet<string> = new Set(['glass', 'lobby', 'penthouse']);
/** LOOKS.ice의 차례 */
const ICE_MATS: readonly Material[] = ['weak', 'mid', 'hard'];
/** 이 층이 쓸 갈래 번호 — 0 = 시트 그림 그대로. 딸려 온 것이 붙은 벽은 비워 둔다 */
export function lookIndex(key: string, floor: Floor | undefined): number {
  const n = LOOKS[key]?.length ?? 0;
  const seed = floor && looks.get(floor);
  if (!n || seed === undefined || floor!.guest || hung.has(floor!)) return 0;
  if (NO_SHEET.has(key)) return 1 + (seed % n);
  if (key === 'ice') return 1 + ICE_MATS.indexOf(floor!.mat) * 2 + (seed % 2);
  return seed % (n + 1);
}

/** 시트 조각 위에 갈래를 그린 캔버스 */
export function lookTile(key: string, floor: Floor | undefined, sheet: HTMLCanvasElement): HTMLCanvasElement {
  const n = lookIndex(key, floor);
  if (!n && !floor?.guest && !(floor && hung.has(floor)) && SHEET_FILL[`${key}+`]) return bakeLook(`${key}+`, 0, sheet);
  return n || SHEET_FILL[key] ? bakeLook(key, n, sheet) : sheet;
}

export function bakeLook(key: string, n: number, sheet: HTMLCanvasElement): HTMLCanvasElement {
  const id = `${key}#${n}`;
  const hit = baked.get(id);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = sheet.width;
  cv.height = sheet.height;
  const c = cv.getContext('2d');
  if (!c) return sheet;
  const k = sheet.width / W;
  c.scale(k, k);
  c.drawImage(sheet, 0, 0, W, H);
  c.strokeStyle = PALETTE.INK;
  c.lineWidth = THIN;
  const paint = n ? LOOKS[key][n - 1] : SHEET_FILL[key];
  paint(c, (x, y, w, h, from, fromW = w) => c.drawImage(sheet, from * k, y * k, fromW * k, h * k, x, y, w, h));
  baked.set(id, cv);
  return cv;
}

export const FILL_KEYS: readonly string[] = Object.keys(SHEET_FILL);
export const LOOK_KEYS: readonly (readonly [key: string, count: number])[] = Object.entries(LOOKS).map(([k, v]) => [k, v.length]);
