// 딸려 온 것(12판) — 건물 약재 층에 붙어 오는 간판 · 손님의 그림과, 층이 깨질 때 떨어져 나오는 연기.
// 무엇이 언제 붙는지는 core(spawner hangGuest) 몫이고 여기는 그리기만 한다. 판정 · 점수와 상관없다.
// 좌표 = 층 안(왼쪽 위 0,0 · 폭 270 · 높이 68). 매달린 것은 낙하 속도에 끌려 뒤늦게 따라온다(lift: +1 = 떨어지며 위로 떠오름).

import { PALETTE, VIEW, WEAPON_INK } from '../config';
import { leftX, rightX } from './side';
import type { FallingStack, GuestId } from '../core/types';
import { spawnPaintedPiece } from './effects';
import { brushFont } from './screenfx';

type C = CanvasRenderingContext2D;
type Box = readonly [x: number, y: number, w: number, h: number];
interface Mood { lift: number; t: number; alarm: boolean }

const { INK, BG: PAPER, YELLOW_DEEP: GOLD, RUBBLE: GREY } = PALETTE;
const BRICK = WEAPON_INK.brick;
const LEAF = WEAPON_INK.drill;
const WOOD = WEAPON_INK.shovel;
const CLAY = WEAPON_INK.rod;
const NAVY = WEAPON_INK.crowbar;
const TIN = WEAPON_INK.pipe;
const MID = VIEW.LANE_W / 2;
const CALM: Mood = { lift: 0, t: 0, alarm: false };

// ── 붓 ──────────────────────────────────────────────────────────

/** 채우고 먹 테 — pts = x, y 번갈아 */
function poly(c: C, pts: readonly number[], fill: string): void {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.stroke();
}

function oval(c: C, x: number, y: number, rx: number, ry: number, fill: string, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  c.stroke();
}

function line(c: C, ...pts: number[]): void {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}

function rope(c: C, x0: number, x1: number, y: number, sag: number): void {
  c.beginPath();
  c.moveTo(x0, y);
  c.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y);
  c.stroke();
}

function letters(c: C, text: string, x: number, y: number, px: number, color: string): void {
  c.font = brushFont(px);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y);
}

/** 매달린 천 한 장 — 모양은 (u −0.5~0.5, v 0~1), 끝으로 갈수록 lift에 더 꺾인다 */
function cloth(c: C, shape: readonly number[], x: number, y: number, w: number, len: number, lift: number, fill: string): void {
  const pts: number[] = [];
  for (let i = 0; i < shape.length; i += 2) {
    const v = shape[i + 1];
    const a = lift * 2.4 * (0.35 + 0.65 * v);
    pts.push(x + shape[i] * w + Math.sin(a) * len * v * 0.35, y + Math.cos(a) * len * v);
  }
  poly(c, pts, fill);
}
const SHIRT = [-0.16, 0, 0.16, 0, 0.5, 0.14, 0.42, 0.4, 0.28, 0.32, 0.28, 1, -0.28, 1, -0.28, 0.32, -0.42, 0.4, -0.5, 0.14];
const PANTS = [-0.34, 0, 0.34, 0, 0.4, 1, 0.1, 1, 0, 0.36, -0.1, 1, -0.4, 1];
const SOCK = [-0.24, 0, 0.24, 0, 0.24, 0.6, 0.62, 0.78, 0.54, 1, -0.24, 1];
const WASH: readonly { shape: readonly number[]; x: number; w: number; len: number; fill: string }[] = [
  { shape: SOCK, x: 97, w: 10, len: 17, fill: BRICK },
  { shape: SHIRT, x: 118, w: 30, len: 27, fill: PAPER },
  { shape: PANTS, x: 146, w: 22, len: 31, fill: TIN },
  { shape: SOCK, x: 169, w: 10, len: 17, fill: BRICK },
];

/** 천 간판 — 네 귀를 묶었다. 떨어지면 아랫단이 부푼다 */
function banner(c: C, text: string, w: number, fill: string, m: Mood, x = MID, y = 14): void {
  const h = 34;
  const up = m.lift * 9 + Math.sin(m.t * 0.07) * 1.2;
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.quadraticCurveTo(x, y + 3, x + w / 2, y);
  c.lineTo(x + w / 2, y + h);
  c.quadraticCurveTo(x, y + h - up * 2, x - w / 2, y + h);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.stroke();
  letters(c, text, x, y + h / 2 + 1 - up * 0.5, 30, PAPER);
}

/** 사슬 둘에 매단 판때기 — 위쪽을 축으로 흔들린다 */
function board(c: C, text: string, m: Mood, fill: string, ink: string, trim: string): void {
  c.save();
  c.translate(MID, 3);
  c.rotate(m.lift * 0.16 * Math.sin(m.t * 0.35) + Math.sin(m.t * 0.05) * 0.02);
  line(c, -24, 0, -24, 12);
  line(c, 24, 0, 24, 12);
  plank(c, text, 0, 31, fill, ink, trim);
  c.restore();
}
function plank(c: C, text: string, x: number, y: number, fill: string, ink: string, trim: string): void {
  c.fillStyle = INK;
  c.fillRect(x - 37, y - 21, 74, 42);
  c.fillStyle = trim;
  c.fillRect(x - 34, y - 18, 68, 36);
  c.fillStyle = fill;
  c.fillRect(x - 31, y - 15, 62, 30);
  letters(c, text, x, y + 1, 34, ink);
}
const SALE = ['급매', PAPER, INK, GOLD] as const;
const ORIGIN = ['원조', GOLD, INK, PAPER] as const;
const MYEONG = ['명당', INK, WEAPON_INK.gold, WEAPON_INK.gold] as const;

function lantern(c: C, x: number, y: number, fill: string): void {
  line(c, x, y - 14, x, y - 9);
  oval(c, x, y, 9, 9.5, fill);
  c.fillStyle = INK;
  c.fillRect(x - 5, y - 11, 10, 3);
  c.fillRect(x - 5, y + 8, 10, 3);
  line(c, x, y - 8, x, y + 8);
  line(c, x, y + 11, x, y + 16);
}
const LANTERNS = [97, 122.5, 148, 173.5];

/** 꼬리를 묶어 말리는 생선 — bone = 고양이가 다녀간 한 마리 */
function fish(c: C, x: number, y: number, bone: boolean): void {
  if (bone) {
    line(c, x, y, x, y + 20);
    for (const k of [6, 10, 14]) line(c, x - 4, y + k, x + 4, y + k);
  } else {
    poly(c, [x, y + 5, x - 5, y - 1, x + 5, y - 1], TIN);
    oval(c, x, y + 14, 5, 10, TIN);
  }
  oval(c, x, y + 23, 4, 4, bone ? PAPER : TIN);
  c.fillStyle = INK;
  c.fillRect(x - 1, y + 22, 2, 2);
}
const FISH = [95, 115, 135, 155, 175];

function jar(c: C, x: number, floor: number, r: number, h: number, lid: number): void {
  c.beginPath();
  c.moveTo(x - r * 0.62, floor);
  c.quadraticCurveTo(x - r * 1.35, floor - h * 0.62, x - r * 0.7, floor - h);
  c.lineTo(x + r * 0.7, floor - h);
  c.quadraticCurveTo(x + r * 1.35, floor - h * 0.62, x + r * 0.62, floor);
  c.closePath();
  c.fillStyle = CLAY;
  c.fill();
  c.stroke();
  line(c, x - r * 0.7, floor - h * 0.62, x + r * 0.2, floor - h * 0.62);
  oval(c, x, floor - h - 2 - lid, r * 0.92, 3, WOOD);
}
const PERCH = [104, 137, 166];
const JARS = [[111, 14, 32], [140, 12, 25], [164, 9, 18]] as const;

function birdcage(c: C, y: number): void {
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(MID - 16, y + 46);
  c.lineTo(MID - 16, y + 18);
  c.arc(MID, y + 18, 16, Math.PI, 0);
  c.lineTo(MID + 16, y + 46);
  c.stroke();
  for (const dx of [-8, 0, 8]) line(c, MID + dx, y + (dx ? 4 : 2), MID + dx, y + 46);
  c.fillStyle = INK;
  c.fillRect(MID - 19, y + 45, 38, 4);
  c.lineWidth = 1.8;
}

/** 새 한 마리 — wing −1(내림)~1(올림), 접으면 null. 부리가 오른쪽 */
interface Plume { body: string; wing: string; belly?: string; tail: number; beak: string }
const PIGEON: Plume = { body: GREY, wing: TIN, tail: 7, beak: GOLD };
const PARROT: Plume = { body: LEAF, wing: NAVY, tail: 12, beak: GOLD };
const MAGPIE: Plume = { body: INK, wing: NAVY, belly: PAPER, tail: 15, beak: INK };
function bird(c: C, p: Plume, x: number, y: number, dir: number, wing: number | null, nod = 0): void {
  c.save();
  c.translate(x, y);
  c.scale(dir, 1);
  poly(c, [-6, -1, -8 - p.tail, 3, -7 - p.tail, 6, -4, 4], p.body); // 꼬리깃
  oval(c, 0, 0, 8.5, 5.6, p.body, -0.25);
  if (p.belly) { c.beginPath(); c.ellipse(2, 2.2, 5, 2.8, -0.25, 0, Math.PI * 2); c.fillStyle = p.belly; c.fill(); }
  poly(c, [10.5 + nod, -7.5, 15.5 + nod, -5.8, 10.5 + nod, -4.4], p.beak);
  oval(c, 7.5 + nod, -6.5, 4, 4, p.body);
  c.fillStyle = p.body === INK ? PAPER : INK;
  c.fillRect(8 + nod, -7.8, 1.8, 1.8);
  if (wing === null) poly(c, [3, -2, -9, 0, -3, 4], p.wing);
  else poly(c, [4, -2, -3, -2 - wing * 15, -10, -3 - wing * 10, -5, 1], p.wing);
  c.restore();
}

/** 앉은 고양이 — 창턱(y)에 앉아 꼬리를 늘어뜨린다. 먹 한 색 + 노란 눈 */
function catSit(c: C, x: number, y: number, m: Mood): void {
  const wag = Math.sin(m.t * 0.06) * 5;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x - 7, y - 3);
  c.quadraticCurveTo(x - 15, y + 5 - m.lift * 14, x - 11 + wag, y + 14 - m.lift * 26);
  c.stroke();
  c.lineWidth = 1.8;
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(x - 10, y);
  c.quadraticCurveTo(x - 12, y - 16, x - 3, y - 21);
  c.lineTo(x + 5, y - 21);
  c.quadraticCurveTo(x + 10, y - 12, x + 9, y);
  c.closePath();
  c.fill();
  catHead(c, x + 1, y - 24, m.alarm);
}
function catHead(c: C, x: number, y: number, alarm: boolean): void {
  c.fillStyle = INK;
  const ear = alarm ? 2.5 : 0; // 놀라면 귀가 눕는다
  c.beginPath();
  c.ellipse(x, y, 8, 6.6, 0, 0, Math.PI * 2);
  c.moveTo(x - 7.5, y - 2);
  c.lineTo(x - 7.5 - ear, y - 12 + ear * 2);
  c.lineTo(x - 1, y - 5.5);
  c.moveTo(x + 1, y - 5.5); // 왼쪽 귀와 도는 쪽이 같아야 머리와 겹친 데가 안 뚫린다
  c.lineTo(x + 7.5 + ear, y - 12 + ear * 2);
  c.lineTo(x + 7.5, y - 2);
  c.fill();
  for (const dx of [-3.2, 3.2]) {
    c.fillStyle = alarm ? PAPER : GOLD;
    c.beginPath();
    c.ellipse(x + dx, y - 0.5, alarm ? 2.7 : 1.7, alarm ? 2.9 : 2.1, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = INK;
    c.fillRect(x + dx - 0.6, y - 1.8, 1.2, 2.6);
  }
}

/** 뛰는 고양이 — reach 1 = 네 발을 앞뒤로 뻗음, −1 = 모음. 발밑이 (0, 0) */
function catRun(c: C, reach: number, tail: number): void {
  const L = 12 + reach * 3;
  c.fillStyle = INK;
  c.beginPath();
  c.ellipse(0, -10 - (1 - reach) * 1.5, L, 5.4 - reach * 0.7, 0, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 3;
  line(c, L - 4, -9, L - 3 + reach * 9, -1 - Math.max(0, reach) * 3);
  line(c, L - 7, -8, L - 8 + reach * 9, 0);
  line(c, 4 - L, -9, 3 - L - reach * 9, -1 - Math.max(0, reach) * 3);
  line(c, 7 - L, -8, 8 - L - reach * 9, 0);
  c.lineWidth = 3.6;
  c.beginPath();
  c.moveTo(2 - L, -12);
  c.quadraticCurveTo(-L - 8, -14 - tail * 5, -L - 13, -13 - tail * 11);
  c.stroke();
  c.lineWidth = 1.8;
}

/** 줄에 매달린 것이 떠오르는 쪽 — 왼쪽 반은 왼쪽, 오른쪽 반은 오른쪽으로 갈려 서로 안 부딪힌다. 하나 걸러 조금 더 뜬다 */
const spread = (i: number, n: number): number => (i < (n - 1) / 2 ? 1 : -1) * (i % 2 ? 1.25 : 1);

// ── 붙어 있을 때 ────────────────────────────────────────────────

const PAINT: Readonly<Record<GuestId, (c: C, m: Mood) => void>> = {
  laundry: (c, m) => {
    rope(c, 84, 186, 15, 2.5);
    for (const [i, w] of WASH.entries()) cloth(c, w.shape, w.x, 17, w.w, w.len, m.lift + Math.sin(m.t * 0.05 + i * 1.3) * 0.05, w.fill);
  },
  pots: (c, m) => {
    for (const x0 of [48, 184]) {
      for (let i = 0; i < 4; i++) {
        const x = x0 + 5 + i * 9.3;
        const y = 42 - (i % 2) * 5 - m.lift * 4;
        const dx = Math.sin(m.t * 0.05 + i) * 1.2;
        line(c, x, 52, x + dx, y);
        oval(c, x + (i % 2 ? 3 : -3), 48, 3.4, 1.8, LEAF, i % 2 ? -0.5 : 0.5);
        oval(c, x + dx, y, 3.9, 3.9, i % 2 ? GOLD : BRICK);
      }
      poly(c, [x0, 51, x0 + 38, 51, x0 + 35, 61, x0 + 3, 61], WOOD);
    }
  },
  sale: (c, m) => board(c, SALE[0], m, SALE[1], SALE[2], SALE[3]),
  pigeons: (c, m) => {
    poly(c, [86, 47, 184, 47, 184, 51, 86, 51], PAPER);
    for (const x of [96, 170]) poly(c, [x, 51, x + 4, 51, x + 2, 59], PAPER);
    for (const [i, x] of PERCH.entries()) {
      const nod = Math.max(0, Math.sin(m.t * 0.09 + i * 2.1)) * 2;
      line(c, x - 2, 44, x - 2, 47);
      line(c, x + 2, 44, x + 2, 47);
      bird(c, PIGEON, x, 39, i === 1 ? -1 : 1, m.alarm ? Math.sin(m.t * 0.9 + i) : null, m.alarm ? 0 : nod);
    }
  },
  closing: (c, m) => {
    for (const s of [-1, 1]) line(c, MID + s * 46, 14, MID + s * 56, 6);
    banner(c, '곧 폐업', 92, BRICK, m);
  },
  cat: (c, m) => catSit(c, 67, 50, m),
  lanterns: (c, m) => {
    rope(c, 84, 186, 9, 2);
    for (const [i, x] of LANTERNS.entries()) {
      c.save();
      c.translate(x, 11);
      c.rotate(m.lift * spread(i, 4) * 1.5 + Math.sin(m.t * 0.05 + i) * 0.05);
      lantern(c, 0, 14, i % 2 ? GOLD : BRICK);
      c.restore();
    }
  },
  fish: (c, m) => {
    poly(c, [84, 9, 186, 9, 186, 12, 84, 12], WOOD);
    for (const [i, x] of FISH.entries()) {
      c.save();
      c.translate(x, 12);
      c.rotate(m.lift * spread(i, 5) * 1.7 + Math.sin(m.t * 0.06 + i * 0.9) * 0.05);
      fish(c, 0, 1, i === 3);
      c.restore();
    }
  },
  origin: (c, m) => board(c, ORIGIN[0], m, ORIGIN[1], ORIGIN[2], ORIGIN[3]),
  parrot: (c, m) => {
    c.save();
    c.translate(MID, 2);
    c.rotate(m.lift * 0.3 * Math.sin(m.t * 0.3));
    c.translate(-MID, -2);
    line(c, MID, 0, MID, 8);
    line(c, MID - 14, 41, MID + 14, 41);
    bird(c, PARROT, MID - 1, 34, 1, m.alarm ? Math.sin(m.t * 0.9) * 0.6 : null, m.alarm ? 0 : Math.max(0, Math.sin(m.t * 0.08)) * 1.5);
    birdcage(c, 6);
    c.restore();
  },
  chime: (c, m) => {
    for (const [i, x] of [96, 174].entries()) {
      c.save();
      c.translate(x, 0);
      const a = m.lift * spread(i, 2) * 1.1 + Math.sin(m.t * 0.06 + i * 2) * 0.1;
      c.rotate(a);
      line(c, 0, 0, 0, 10);
      poly(c, [-6, 10, 6, 10, 10, 26, -10, 26], GOLD);
      line(c, 0, 26, 0, 36);
      c.translate(0, 36);
      c.rotate(a * 0.8); // 물고기 판은 종보다 한 박자 더 돈다
      poly(c, [0, 0, 6, 8, 3, 17, 7, 23, -7, 23, -3, 17, -6, 8], TIN);
      c.restore();
    }
  },
  jars: (c, m) => {
    poly(c, [92, 60, 178, 60, 178, 64, 92, 64], WOOD);
    for (const [i, [x, r, h]] of JARS.entries()) jar(c, x, 60, r, h, Math.max(0, m.lift) * (5 + i * 2)); // 떨어지면 뚜껑이 먼저 뜬다
  },
  myeong: (c, m) => board(c, MYEONG[0], m, MYEONG[1], MYEONG[2], MYEONG[3]),
  movein: (c, m) => {
    for (const s of [-1, 1]) line(c, MID + s * 56, 14, MID + s * 66, 6);
    banner(c, '즉시 입주', 112, NAVY, m);
  },
  aircon: (c, m) => {
    for (const x of [112, 154]) poly(c, [x, 50, x + 4, 50, x + 4, 60], GREY);
    poly(c, [106, 16, 164, 16, 164, 50, 106, 50], PAPER);
    oval(c, 124, 33, 13.5, 13.5, TIN);
    const a = m.t * 0.16 + m.lift * 3;
    for (let i = 0; i < 3; i++) {
      const b = a + (i * Math.PI * 2) / 3;
      poly(c, [124, 33, 124 + Math.cos(b) * 12, 33 + Math.sin(b) * 12, 124 + Math.cos(b + 0.7) * 11, 33 + Math.sin(b + 0.7) * 11], INK);
    }
    for (const y of [23, 29, 35, 41]) line(c, 144, y, 158, y);
    const drip = (m.t % 90) / 90;
    if (drip > 0.4) { c.fillStyle = NAVY; c.fillRect(134, 51 + (drip - 0.4) * 22, 2.4, 4); }
  },
  magpie: (c, m) => {
    dish(c);
    bird(c, MAGPIE, 133, 16, -1, m.alarm ? Math.sin(m.t * 0.9) : null, m.alarm ? 0 : Math.max(0, Math.sin(m.t * 0.07)) * 2);
  },
  balloons: (c, m) => {
    for (const [i, [bx, by]] of BALLOONS.entries()) line(c, 135, 58, bx + Math.sin(m.t * 0.05 + i) * 2, by + 12 - m.lift * 12);
    for (const [i, [bx, by, fill]] of BALLOONS.entries()) balloon(c, bx + Math.sin(m.t * 0.05 + i) * 2, by - m.lift * 12, fill); // 가벼워서 남보다 더 뜬다
    poly(c, [128, 57, 142, 57, 142, 62, 128, 62], WOOD);
  },
  umbrella: (c, m) => {
    c.save();
    c.translate(MID, 10 - m.lift * 6);
    c.rotate(Math.sin(m.t * 0.05) * 0.05 + m.lift * 0.35 * Math.sin(m.t * 0.2));
    umbrella(c);
    c.restore();
  },
  bike: (c, m) => {
    for (const x of WHEELS) wheel(c, x, 46, m.t * 0.03 + m.lift * 4);
    bikeFrame(c);
  },
  phono: (c, m) => {
    horn(c);
    phonoBox(c);
    for (const k of [0, 0.5]) { // 노래가 샌다
      const u = (m.t / 110 + k) % 1;
      const size = Math.min(1, (1 - u) * 3, u * 6); // 작게 나와 작아지며 사라진다
      c.save();
      c.translate(172 + u * 16, 22 - u * 12 + Math.sin(u * 9) * 3);
      c.scale(size, size);
      note(c);
      c.restore();
    }
  },
  kite: (c, m) => {
    c.save();
    c.translate(MID, 24 - m.lift * 6);
    c.rotate(0.3 + Math.sin(m.t * 0.06) * 0.08);
    kite(c, 3 + Math.abs(m.lift) * 5, m.t * 1.3);
    c.restore();
  },
  piano: (c, m) => {
    c.save();
    c.translate(MID, 0);
    c.rotate(Math.sin(m.t * 0.05) * 0.015 + m.lift * 0.08 * Math.sin(m.t * 0.25));
    c.translate(-MID, 0);
    line(c, 101, 14, 135, 1, 169, 14);
    piano(c);
    c.restore();
  },
  carpet: (c, m) => {
    rope(c, 88, 182, 9, 1);
    c.save();
    c.translate(MID, 31);
    carpet(c, 78, 42, (u) => Math.sin(m.t * 0.06 + u * 5) * (0.8 + Math.max(0, m.lift) * 4));
    c.restore();
  },
  melons: (c, m) => {
    poly(c, [100, 60, 170, 60, 170, 64, 100, 64], WOOD);
    for (const [i, [x, y, r]] of MELONS.entries()) melon(c, x, y - Math.max(0, m.lift) * (i === 2 ? 7 : 2), r);
  },
};
function balloon(c: C, x: number, y: number, fill: string): void {
  poly(c, [x - 2.5, y + 13, x, y + 9, x + 2.5, y + 13], fill);
  oval(c, x, y, 8.5, 10, fill);
  c.beginPath();
  c.arc(x, y, 5, Math.PI * 1.05, Math.PI * 1.5);
  c.stroke();
}
const BALLOONS = [[103, 24, BRICK], [167, 23, NAVY], [118, 14, GOLD], [152, 15, LEAF], [135, 22, PAPER]] as const;

/** 편 우산 — 꼭지가 (0, 0) */
function umbrella(c: C): void {
  c.beginPath();
  c.moveTo(0, 2);
  c.lineTo(0, 42);
  c.arc(-4.5, 42, 4.5, 0, Math.PI);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    const a = -34 + i * 17;
    c.beginPath();
    c.moveTo(0, 2);
    c.quadraticCurveTo(a * 0.85, 4, a, 24);
    c.quadraticCurveTo(a + 8.5, 17, a + 17, 24);
    c.quadraticCurveTo((a + 17) * 0.85, 4, 0, 2);
    c.fillStyle = i % 2 ? PAPER : BRICK;
    c.fill();
    c.stroke();
  }
  line(c, 0, 2, 0, -3);
}

function wheel(c: C, x: number, y: number, a: number): void {
  c.beginPath();
  c.arc(x, y, 12, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 3; i++) {
    const b = a + (i * Math.PI) / 3;
    line(c, x - Math.cos(b) * 11, y - Math.sin(b) * 11, x + Math.cos(b) * 11, y + Math.sin(b) * 11);
  }
}
const WHEELS = [111, 159];
function bikeFrame(c: C): void {
  c.lineWidth = 3;
  c.strokeStyle = BRICK;
  line(c, 111, 46, 124, 27, 150, 27, 133, 46, 111, 46);
  line(c, 133, 46, 122, 22);
  line(c, 159, 46, 148, 19);
  c.strokeStyle = INK;
  line(c, 116, 21, 128, 21);
  line(c, 148, 19, 156, 16);
  c.lineWidth = 1.8;
  oval(c, 133, 46, 3.4, 3.4, PAPER);
}

function phonoBox(c: C): void {
  poly(c, [108, 45, 152, 45, 155, 62, 105, 62], WOOD);
  poly(c, [112, 41, 148, 41, 148, 45, 112, 45], INK);
  line(c, 155, 53, 162, 53, 162, 48);
}
function horn(c: C): void {
  poly(c, [128, 40, 131, 27, 145, 6, 171, 27, 148, 34, 135, 41], GOLD);
  oval(c, 158, 16.5, 5.5, 16.7, CLAY, -0.89);
}
function note(c: C): void {
  c.fillStyle = INK;
  c.beginPath();
  c.ellipse(0, 0, 3.2, 2.4, -0.4, 0, Math.PI * 2);
  c.fill();
  line(c, 2.8, 0, 2.8, -11, 7, -8);
}

/** 가오리연 — 가운데가 (0, 0), 꼬리는 wave 만큼 물결친다 */
function kite(c: C, wave: number, t: number): void {
  c.beginPath();
  c.moveTo(0, 18);
  for (let i = 1; i <= 5; i++) c.lineTo(Math.sin(t * 0.12 + i * 1.1) * wave, 18 + i * 5);
  c.stroke();
  for (const i of [2, 4]) {
    const x = Math.sin(t * 0.12 + i * 1.1) * wave;
    poly(c, [x - 5, 15 + i * 5, x, 18 + i * 5, x - 5, 21 + i * 5], NAVY);
    poly(c, [x + 5, 15 + i * 5, x, 18 + i * 5, x + 5, 21 + i * 5], NAVY);
  }
  poly(c, [0, -18, 0, -3, -16, -3], BRICK);
  poly(c, [0, -18, 16, -3, 0, -3], GOLD);
  poly(c, [-16, -3, 0, -3, 0, 18], GOLD);
  poly(c, [16, -3, 0, 18, 0, -3], BRICK);
}

function piano(c: C): void {
  poly(c, [97, 14, 173, 14, 173, 60, 97, 60], WOOD);
  poly(c, [102, 19, 168, 19, 168, 33, 102, 33], CLAY);
  poly(c, [93, 38, 177, 38, 177, 46, 93, 46], PAPER);
  for (let i = 1; i < 14; i++) line(c, 93 + i * 6, 40, 93 + i * 6, 46);
  c.fillStyle = INK;
  for (let i = 0; i < 13; i++) if (i % 7 !== 2 && i % 7 !== 6) c.fillRect(97 + i * 6, 38, 3.6, 5);
  for (const x of [98, 166]) poly(c, [x, 46, x + 6, 46, x + 6, 62, x, 62], WOOD);
}

/** 술 달린 깔개 — 폭 w를 열 칸으로 끊어 bend(자리 0~1)만큼 처지거나 뜬다 */
function carpet(c: C, w: number, h: number, bend: (u: number) => number): void {
  const n = 10;
  const edge = (y: number, back = false): number[] => Array.from({ length: n + 1 }, (_, k) => (back ? n - k : k)).flatMap((k) => [-w / 2 + (k * w) / n, y + bend(k / n)]);
  for (let k = 0; k <= n; k++) {
    const x = -w / 2 + (k * w) / n;
    line(c, x, h / 2 + bend(k / n), x, h / 2 + 5 + bend(k / n));
  }
  poly(c, [...edge(-h / 2), ...edge(h / 2, true)], BRICK);
  c.strokeStyle = GOLD;
  line(c, ...edge(-h / 2 + 4));
  line(c, ...edge(h / 2 - 4));
  c.strokeStyle = INK;
  for (const u of [0.2, 0.5, 0.8]) {
    const x = (u - 0.5) * w;
    const y = bend(u);
    const r = h * 0.26;
    poly(c, [x, y - r, x + 7, y, x, y + r, x - 7, y], GOLD);
  }
}

function melon(c: C, x: number, y: number, r: number): void {
  oval(c, x, y, r, r, LEAF);
  for (const k of [-0.55, 0, 0.55]) {
    c.beginPath();
    c.ellipse(x, y, Math.abs(k) * r + 0.6, r - 1, 0, k < 0 ? Math.PI / 2 : -Math.PI / 2, k < 0 ? Math.PI * 1.5 : Math.PI / 2);
    c.stroke();
  }
}
const MELONS = [[118, 49, 11], [152, 49, 11], [135, 31, 11]] as const;

function dish(c: C): void {
  poly(c, [136, 52, 141, 52, 143, 64, 134, 64], GREY);
  oval(c, 138, 38, 17, 16, PAPER, -0.3);
  c.beginPath();
  c.ellipse(139, 37, 11, 10, -0.3, 0, Math.PI * 2);
  c.stroke();
  line(c, 132, 52, 150, 32);
  oval(c, 151, 31, 3.2, 3.2, INK);
}

/** 그림이 차지하는 칸(층 안) — 도감 칸 · 떨어지는 조각이 쓴다 */
const BOX: Readonly<Record<GuestId, Box>> = {
  laundry: [82, 12, 106, 38], pots: [46, 30, 42, 34], sale: [94, 1, 82, 54], pigeons: [84, 22, 102, 39],
  closing: [77, 4, 116, 48], cat: [48, 12, 32, 54], lanterns: [82, 7, 106, 38], fish: [82, 7, 106, 36],
  origin: [94, 1, 82, 54], parrot: [114, 0, 42, 58], chime: [84, 0, 24, 61], jars: [90, 21, 90, 45],
  myeong: [94, 1, 82, 54], movein: [67, 4, 136, 48], aircon: [103, 13, 64, 50], magpie: [110, 2, 50, 64],
  balloons: [92, 2, 86, 62], umbrella: [99, 5, 72, 54], bike: [97, 13, 76, 47], phono: [103, 2, 88, 62],
  kite: [104, 5, 60, 60], piano: [92, 0, 86, 63], carpet: [87, 6, 96, 54], melons: [99, 18, 72, 48],
};

// ── 흔들림 ──────────────────────────────────────────────────────

let lift = 0;
let liftV = 0;
let clock = 0;
let onStack: FallingStack | null = null;
let actors: Actor[] = [];

/** 판이 새로 시작되면 비운다 */
export function resetGuests(): void { lift = liftV = clock = 0; onStack = null; actors = []; }

/** 판 틱마다 — 매달린 것은 용수철로 뒤늦게 낙하 속도를 따라간다(칠 때마다 건물이 튀어 올라 아래로 확 처진다) */
export function stepGuests(stack: FallingStack | null): void {
  clock += 1;
  if (stack !== onStack) { onStack = stack; lift = liftV = 0; }
  if (stack) {
    const want = Math.max(-0.35, Math.min(1, -stack.vy / 420));
    liftV = (liftV + (want - lift) * 0.045) * 0.86;
    lift += liftV;
  }
  if (actors.length) actors = actors.filter(stepActor);
}

/** 붙어 있는 그림 — (x, y) = 층 왼쪽 위 */
export function drawGuest(c: C, id: GuestId, x: number, y: number, stack: FallingStack): void {
  const live = stack === onStack;
  paintGuest(c, id, x, y, live ? { lift, t: clock, alarm: stack.vy < 0 && stack.y < 150 } : CALM);
}
function paintGuest(c: C, id: GuestId, x: number, y: number, m: Mood): void {
  c.save();
  c.translate(x, y);
  pen(c);
  PAINT[id](c, m);
  c.restore();
}
function pen(c: C): void {
  c.lineWidth = 1.8;
  c.strokeStyle = INK;
  c.lineCap = 'round';
  c.lineJoin = 'round';
}

/** 도감 칸 — w×h 안에 가운데 맞춰 그린다 */
export function drawGuestFit(c: C, id: GuestId, w: number, h: number): void {
  const [bx, by, bw, bh] = BOX[id];
  const k = Math.min((w - 6) / bw, (h - 6) / bh, 1.5);
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(k, k);
  paintGuest(c, id, -bx - bw / 2, -by - bh / 2, CALM);
  c.restore();
}

// ── 떨어져 나올 때 ──────────────────────────────────────────────

/** 층 그림 조각과 달리 제 몸짓이 있는 것: 천은 나부끼며 내려앉고, 새는 날아가고, 고양이는 착지해 한 번 돌아보고 뛴다 */
interface Actor {
  kind: 'cloth' | 'bird' | 'cat' | 'float' | 'roll';
  t: number; x: number; y: number; vx: number; vy: number;
  dir: number;
  down: number; // 땅에 닿은 뒤 틱(0 = 아직)
  paint: (c: C, a: Actor) => void;
}
const CLOTH_LIE = 44; // 땅에 깔려 있는 틱 — 끝 10틱에 접혀 사라진다
const CAT = { LAND: 6, LOOK: 22, CROUCH: 28, RUN: 5.2 } as const;

function stepActor(a: Actor): boolean {
  a.t += 1;
  if (a.kind === 'cloth') {
    if (a.down) return ++a.down < CLOTH_LIE;
    a.vy = Math.min(1.5, a.vy + 0.16);
    a.vx *= 0.97;
    a.x += a.vx + Math.sin(a.t * 0.09) * 1.1;
    a.y += a.vy;
    if (a.y >= VIEW.GROUND_Y - 3) { a.y = VIEW.GROUND_Y - 3; a.down = 1; }
    return true;
  }
  if (a.kind === 'float') { // 풍선 · 우산 · 연 · 양탄자 — 바람을 타고 천천히 오른다. 뛰면 카메라가 285px까지 올라가니 그 위까지 산다
    a.vy = Math.max(-2.6, a.vy - 0.05);
    a.x += a.vx + Math.sin(a.t * 0.06) * 0.7;
    a.y += a.vy;
    return a.y > -400 && a.x > leftX() - 60 && a.x < rightX() + 60;
  }
  if (a.kind === 'roll') { // 바퀴 · 수박 — 두어 번 튀고 굴러 나간다(가운데가 (x, y), 반지름 12)
    a.vy += 0.42;
    a.x += a.vx;
    a.y += a.vy;
    if (a.y >= VIEW.GROUND_Y - 12) { a.y = VIEW.GROUND_Y - 12; a.vy = a.vy > 2 ? a.vy * -0.45 : 0; }
    return a.x > leftX() - 20 && a.x < rightX() + 20;
  }
  if (a.kind === 'bird') {
    a.vy = Math.max(-5, a.vy - 0.09);
    a.x += a.vx;
    a.y += a.vy + Math.cos(a.t * 0.9) * 0.8;
    return a.x > leftX() - 40 && a.x < rightX() + 40 && a.t < 260;
  }
  if (!a.down) {
    a.vy += 0.42;
    a.x += a.vx;
    a.y += a.vy;
    if (a.y >= VIEW.GROUND_Y) { a.y = VIEW.GROUND_Y; a.down = 1; }
    return true;
  }
  a.down += 1;
  if (a.down > CAT.CROUCH) a.x += a.dir * Math.min(CAT.RUN, (a.down - CAT.CROUCH) * 0.7);
  return a.x > leftX() - 40 && a.x < rightX() + 40;
}

function drawCatActor(c: C, a: Actor): void {
  c.scale(a.dir, 1);
  if (!a.down) { // 공중 — 네 발을 벌리고 몸이 나는 쪽으로 기운다
    c.rotate(Math.max(-0.7, Math.min(0.7, a.vy * 0.07)));
    catRun(c, 1, 1);
    catHead(c, 15, -16, true);
  } else if (a.down <= CAT.LAND) { // 착지 — 납작
    c.scale(1.18, 0.62);
    catRun(c, -0.4, 0.6);
    catHead(c, 11, -17, true);
  } else if (a.down <= CAT.LOOK) { // 돌아본다
    catRun(c, -0.5, 1);
    catHead(c, 9, -19, false);
  } else if (a.down <= CAT.CROUCH) { // 뛰기 직전 — 웅크림
    c.scale(1.08, 0.76);
    catRun(c, -1, 0.3);
    catHead(c, 11, -17, false);
  } else {
    const p = Math.sin((a.down - CAT.CROUCH) * 0.62);
    c.translate(0, -Math.abs(p) * 3);
    catRun(c, p, 0.2);
    catHead(c, 15 + p * 2, -15, false);
  }
}

function addCloth(x: number, y: number, vx: number, paint: (c: C, lift: number) => void): void {
  actors.push({
    kind: 'cloth', t: Math.floor(Math.abs(x * 7) % 40), x, y, vx, vy: -3.2, dir: 1, down: 0,
    paint: (c, a) => {
      const lie = a.down ? Math.max(0, Math.min(1, (CLOTH_LIE - a.down) / 10)) : 1;
      c.rotate(a.down ? 0 : Math.sin(a.t * 0.08) * 0.5);
      c.scale(lie, a.down ? 0.28 * lie : 0.72 + 0.28 * Math.cos(a.t * 0.13));
      paint(c, a.down ? 0 : Math.sin(a.t * 0.11) * 0.5);
    },
  });
}
function addBird(p: Plume, x: number, y: number, vx: number, vy: number): void {
  const dir = Math.sign(vx);
  actors.push({ kind: 'bird', t: 0, x, y, vx, vy, dir, down: 0, paint: (c, a) => bird(c, p, 0, 0, dir, Math.sin(a.t * 0.9)) });
}

function addFloat(x: number, y: number, vx: number, paint: (c: C, t: number) => void): void {
  actors.push({ kind: 'float', t: 0, x, y, vx, vy: -0.6, dir: 1, down: 0, paint: (c, a) => paint(c, a.t) });
}
function addRoll(x: number, y: number, vx: number, vy: number, paint: (c: C) => void): void {
  actors.push({ kind: 'roll', t: 0, x, y, vx, vy, dir: 1, down: 0, paint: (c, a) => { c.rotate((a.x - x) / 12); paint(c); } });
}

/** 조각 하나로 구워 날린다 — 칸 box 만큼만 담는다 */
function toss(x0: number, y0: number, box: Box, vx: number, vy: number, spin: number, paint: (c: C) => void): void {
  const [bx, by, bw, bh] = box;
  spawnPaintedPiece((c) => { c.translate(-bx, -by); pen(c); paint(c); }, bw, bh, x0 + bx + bw / 2, y0 + by + bh / 2, vx, vy, spin, false);
}
const tossBoard = (x0: number, y0: number, b: readonly [string, string, string, string]): void =>
  toss(x0, y0, [97, 12, 76, 44], 210, -540, 6, (c) => plank(c, b[0], MID, 34, b[1], b[2], b[3]));

const RELEASE: Readonly<Record<GuestId, (x: number, y: number) => void>> = {
  laundry: (x, y) => WASH.forEach((w, i) => addCloth(x + w.x, y + 17, (i - 1.5) * 1.5, (c, l) => cloth(c, w.shape, 0, -w.len / 2, w.w, w.len, l * 0.4, w.fill))),
  pots: (x, y) => [48, 184].forEach((bx, i) => toss(x, y, [bx - 2, 32, 42, 31], i ? 230 : -230, -480, i ? 5 : -5, (c) => PAINT.pots(c, CALM))),
  sale: (x, y) => tossBoard(x, y, SALE),
  pigeons: (x, y) => PERCH.forEach((bx, i) => addBird(PIGEON, x + bx, y + 39, [-3.4, 1.9, 3.6][i], [-1.6, -3, -2][i])),
  closing: (x, y) => addCloth(x + MID, y + 31, -2.6, (c, l) => banner(c, '곧 폐업', 92, BRICK, { lift: l, t: 0, alarm: false }, 0, -17)),
  cat: (x, y) => { actors.push({ kind: 'cat', t: 0, x: x + 67, y: y + 50, vx: -1.2, vy: -7.2, dir: -1, down: 0, paint: drawCatActor }); },
  lanterns: (x, y) => LANTERNS.forEach((lx, i) => toss(x, y, [lx - 11, 9, 22, 34], (i - 1.5) * 170, -430 - (i % 2) * 90, (i - 1.5) * 4, (c) => lantern(c, lx, 25, i % 2 ? GOLD : BRICK))),
  fish: (x, y) => FISH.forEach((fx, i) => toss(x, y, [fx - 7, 9, 14, 32], (i - 2) * 130, -420 - (i % 3) * 80, (i - 1.5) * 6, (c) => fish(c, fx, 12, i === 3))),
  origin: (x, y) => tossBoard(x, y, ORIGIN),
  parrot: (x, y) => {
    toss(x, y, [115, 5, 40, 51], -190, -380, -5, (c) => birdcage(c, 6));
    addBird(PARROT, x + MID, y + 34, 2.8, -2.4);
  },
  chime: (x, y) => [96, 174].forEach((bx, i) => toss(x, y, [bx - 11, 0, 22, 61], i ? 200 : -200, -460, i ? 7 : -7, (c) => {
    line(c, bx, 0, bx, 10);
    poly(c, [bx - 6, 10, bx + 6, 10, bx + 10, 26, bx - 10, 26], GOLD);
  })),
  jars: (x, y) => JARS.forEach(([jx, r, h], i) => toss(x, y, [jx - r - 3, 60 - h - 6, r * 2 + 6, h + 8], (i - 1) * 220, -430 - i * 60, (i - 1) * 5 + 2, (c) => jar(c, jx, 60, r, h, 0))),
  myeong: (x, y) => tossBoard(x, y, MYEONG),
  movein: (x, y) => addCloth(x + MID, y + 31, 2.6, (c, l) => banner(c, '즉시 입주', 112, NAVY, { lift: l, t: 0, alarm: false }, 0, -17)),
  aircon: (x, y) => toss(x, y, [104, 14, 62, 38], 180, -420, 4, (c) => PAINT.aircon(c, CALM)),
  magpie: (x, y) => {
    toss(x, y, [118, 19, 40, 47], 190, -440, 6, dish);
    addBird(MAGPIE, x + 133, y + 16, -3.2, -2.6);
  },
  balloons: (x, y) => BALLOONS.forEach(([bx, by, fill], i) => addFloat(x + bx, y + by, (bx - MID) * 0.018, (c, t) => {
    line(c, 0, 12, Math.sin(t * 0.1 + i) * 4, 24, 0, 34);
    balloon(c, 0, 0, fill);
  })),
  umbrella: (x, y) => addFloat(x + MID, y + 10, 1.1, (c, t) => { c.rotate(Math.sin(t * 0.06) * 0.35); umbrella(c); }),
  bike: (x, y) => {
    WHEELS.forEach((wx, i) => addRoll(x + wx, y + 46, i ? 3.4 : -2.6, -5 - i, (c) => wheel(c, 0, 0, 0)));
    toss(x, y, [107, 12, 56, 40], 120, -560, 5, bikeFrame);
  },
  phono: (x, y) => {
    toss(x, y, [124, 2, 50, 42], 230, -560, 6, horn);
    toss(x, y, [102, 38, 63, 27], -170, -430, -4, phonoBox);
  },
  kite: (x, y) => addFloat(x + MID, y + 24, 2, (c, t) => { c.rotate(0.5 + Math.sin(t * 0.07) * 0.25); kite(c, 7, t * 1.6); }),
  piano: (x, y) => { // 두 동강 나고 건반이 흩어진다
    toss(x, y, [91, 12, 44, 52], -190, -400, -3, piano);
    toss(x, y, [135, 12, 44, 52], 190, -430, 3, piano);
    for (let i = 0; i < 8; i++) {
      const kx = 97 + i * 10;
      toss(x, y, [kx, 37, 8, 17], (i - 3.5) * 95, -620 - (i % 3) * 90, (i - 3.5) * 4, (c) => poly(c, [kx + 1.5, 38, kx + 6.5, 38, kx + 6.5, 52, kx + 1.5, 52], i % 3 === 1 ? INK : PAPER));
    }
  },
  carpet: (x, y) => addFloat(x + MID, y + 31, 2.6, (c, t) => { c.rotate(-0.12); c.scale(1, 0.62); carpet(c, 78, 42, (u) => Math.sin(t * 0.22 - u * 6) * 7); }),
  melons: (x, y) => MELONS.forEach(([mx, my, r], i) => addRoll(x + mx, y + my, [-2.4, 2.9, 1.5][i], [-4, -4.6, -7][i], (c) => melon(c, 0, 0, r))),
};

// 층 그림에서 나온 물건은 그림의 색(벽 톤)을 따른다
const TONE = { dark: '#8b7f73', light: '#d8ccbe' } as const;
function chair(c: C, x: number, dir: number): void {
  line(c, x - dir * 7, 40, x - dir * 5, 54, x + dir * 5, 54, x + dir * 5, 67);
  line(c, x - dir * 5, 54, x - dir * 7, 67);
}
function table(c: C, x: number): void {
  poly(c, [x - 11, 51, x + 11, 51, x + 11, 54, x - 11, 54], WOOD);
  line(c, x, 54, x, 65, x - 6, 67);
  line(c, x, 65, x + 6, 67);
}
function tossJars(x: number, y: number, at: readonly number[], floor: number): void {
  at.forEach((jx, i) => toss(x, y, [jx - 13, floor - 26, 26, 28], (i - 1) * 230 + 20, -440 - (i % 2) * 90, (i - 1) * 5 + 2, (c) => jar(c, jx, floor, 10, 20, 0)));
}
/** 차양 · 휘장이 떨어져 나와 내려앉는다 — 세로 줄 n칸 */
function dropAwning(x: number, y: number, w: number, h: number, n: number, vx: number, tones: readonly [string, string]): void {
  addCloth(x, y, vx, (c, l) => {
    for (let k = 0; k < n; k++) {
      const a = -w / 2 + (k * w) / n;
      const b = a + w / n;
      poly(c, [a, -h / 2, b, -h / 2, b + l * 8, h / 2, a + l * 8, h / 2], tones[k % 2]);
    }
  });
}

/** 층 그림 갈래에 그려진 물건 — 그 층이 깨질 때 제 모습으로 튀어나온다(floorLooks LOOKS의 차례 = # 뒤 번호) */
const PROPS: Readonly<Record<string, (x: number, y: number) => void>> = {
  'europe:roof#1': (x, y) => toss(x, y, [117, 24, 36, 36], 190, -560, 7, (c) => { // 시계
    oval(c, 135, 42, 16, 16, GREY);
    oval(c, 135, 42, 12.5, 12.5, PAPER);
    line(c, 140, 46, 135, 42, 133, 34);
  }),
  'europe:entrance#1': (x, y) => dropAwning(x + MID, y + 20, 110, 18, 10, 2.4, [TONE.light, TONE.dark]),
  'europe:entrance#5': (x, y) => [58, 212].forEach((tx, i) => {
    const d = i ? 1 : -1;
    toss(x, y, [tx - 13, 49, 26, 20], d * 150, -520, d * 4, (c) => table(c, tx));
    toss(x, y, [tx + d * 17 - 10, 38, 20, 31], d * 260, -430, d * 7, (c) => chair(c, tx + d * 17, -d));
  }),
  'asia:roof#2': (x, y) => { dropAwning(x + MID, y + 20, 130, 14, 3, -2.4, [TONE.light, TONE.light]); tossJars(x, y, [88, 135, 182], 48); },
  'asia:entrance#2': (x, y) => tossJars(x, y, [43, 135, 227], 51),
  'asia:entrance#3': (x, y) => [89, 181].forEach((lx, i) => toss(x, y, [lx - 11, 11, 22, 26], i ? 210 : -210, -500, i ? 5 : -5, (c) => poly(c, [lx - 3, 14, lx + 3, 14, lx + 8, 23, lx, 34, lx - 8, 23], TONE.light))),
  'eastasia:entrance#1': (x, y) => dropAwning(x + MID, y + 26, 82, 22, 5, -2.2, [TONE.dark, TONE.dark]),
  'eastasia:entrance#3': (x, y) => [52, 218].forEach((lx, i) => toss(x, y, [lx - 12, 9, 24, 34], i ? 220 : -220, -500, i ? 5 : -5, (c) => lantern(c, lx, 25, TONE.light))),
  'modern:roof#1': (x, y) => toss(x - 70, y - 22, [118, 19, 40, 47], -200, -540, -6, dish),
  'modern:roof#2': (x, y) => toss(x, y, [58, 5, 154, 30], 120, -520, 3, (c) => { // 광고판
    poly(c, [59, 6, 211, 6, 211, 33, 59, 33], GREY);
    poly(c, [64, 10, 206, 10, 206, 29, 64, 29], PAPER);
  }),
  'modern:entrance#3': (x, y) => toss(x, y, [66, 23, 90, 9], 230, -540, 8, (c) => { // 높이 막대
    poly(c, [68, 25, 154, 25, 154, 30, 68, 30], PAPER);
    for (let k = 0; k < 7; k++) line(c, 72 + k * 12, 30, 77 + k * 12, 25);
  }),
};
export function releaseProps(look: string, midY: number): void {
  PROPS[look]?.(VIEW.LANE_X[0] - MID, midY - VIEW.FLOOR_H / 2);
}

/** 층이 깨졌다 — midY = 층 가운데 화면 y */
export function releaseGuest(id: GuestId, midY: number): void {
  if (typeof document === 'undefined') return;
  RELEASE[id](VIEW.LANE_X[0] - MID, midY - VIEW.FLOOR_H / 2);
}

/** 떨어져 나온 것들 — 층 조각 앞, 졸라맨 뒤 */
export function drawGuestActors(c: C): void {
  for (const a of actors) {
    c.save();
    c.translate(a.x, a.y);
    pen(c);
    a.paint(c, a);
    c.restore();
  }
}
