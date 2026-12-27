// 홈 현장 — 크레인에 매달린 일감 건물. 새로 그리지 않는다: 판의 층(core makeStack · makeFloor)을 판의 붓(render/sprites drawStack)으로
// DOM 캔버스에 줄여 그린다(선례 render/wazaShow.ts drawWazaShot · ui/heroArt.ts). 일감이 바뀔 때만 다시 그린다.

import { VIEW } from '../config';
import { makeFloor, makeStack, makeWeldFloor } from '../core/building';
import { dressStack } from '../render/floorLooks';
import { todaySky } from '../render/weather';
import { drawBoss, drawEntity, drawStack } from '../render/sprites';
import { initBoss } from '../core/boss';
import type { JobBuilding, StoryArt } from './homeLogic';

const INK = '#1A1A20';
const MAX_DPR = 3;

const PAPER = '#F4F1E8';

/** 캔버스를 화면 크기 · 배율에 맞추고 비운다. 아직 안 보이는 화면이면 null */
function fitCanvas(cv: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; cssW: number; cssH: number } | null {
  const r = cv.getBoundingClientRect();
  const cssW = cv.clientWidth || r.width;
  const cssH = cv.clientHeight || r.height;
  if (cssW < 8 || cssH < 8) return null;
  const dpr = Math.min(MAX_DPR, Math.max(1, (window.devicePixelRatio || 1) * (r.width / cssW || 1)));
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  return { ctx, cssW, cssH };
}

/**
 * cab = 캔버스 위 줄 · 고리 · 멜빵 높이(css px). 건물은 그 아래에 위를 맞춰 매단다.
 * faint = 이웃 일감 — 그린 위에 한지를 덮어 옅게(반투명 없이 불투명한 옅은 색이 된다)
 */
export function paintHang(cv: HTMLCanvasElement, b: JobBuilding, cab: number, faint = false, drop = false): void {
  const fit = fitCanvas(cv);
  if (!fit) return;
  const { ctx, cssW, cssH } = fit;
  const st = makeStack({ variant: b.variant, theme: b.theme, floors: b.floors.map((m, i) => (b.welds?.includes(i) ? makeWeldFloor() : makeFloor(m))), y: 0 });
  if (b.face !== undefined) dressStack(st, b.face * 7919 + b.floors.length, undefined, todaySky() === 'snow');
  const totalW = b.variant === 'butterbar' ? VIEW.BUTTER_W : VIEW.LANE_W;
  const totalH = st.floors.reduce((a, f) => a + f.h, 0);
  const k = Math.min((cssW - 4) / totalW, (cssH - cab - 2) / totalH);
  const bw = totalW * k;
  const cx = cssW / 2;
  // drop = 건물 바닥을 캔버스 바닥에 맞춘다 — 낮은 건물은 줄이 길어진다(아래 쪽지와의 간격이 일감마다 같다)
  if (drop) cab = cssH - 2 - totalH * k;

  // 줄 · 고리 · 멜빵 — 먹 선. 멜빵 높이는 줄이 길어져도 28까지
  const sl = Math.min(28, cab * 0.4);
  const hookR = Math.min(4.5, Math.max(3, cab * 0.08));
  const hookY = cab - sl - 2;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, hookY - hookR * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, hookY, hookR, -Math.PI * 0.5, Math.PI * 0.9);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cab - sl);
  ctx.lineTo(cx - bw * 0.42, cab);
  ctx.moveTo(cx, cab - sl);
  ctx.lineTo(cx + bw * 0.42, cab);
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cab);
  ctx.scale(k, k);
  ctx.translate(-VIEW.LANE_X[0], 0);
  drawStack(ctx, st, totalH, 'none');
  ctx.restore();
  if (faint) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** 이야기 화면 그림 — 건물은 매달고, 집행기 · 번개 · 화산탄은 판의 붓 그대로 */
export function paintStoryArt(cv: HTMLCanvasElement, art: StoryArt): void {
  if (typeof art !== 'string') { paintHang(cv, art, 40, false, true); return; }
  const fit = fitCanvas(cv);
  if (!fit) return;
  const { ctx, cssW, cssH } = fit;
  const put = (k: number, cx: number, cy: number, draw: () => void): void => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(k, k);
    ctx.translate(-VIEW.LANE_X[0], 0);
    draw();
    ctx.restore();
  };
  if (art === 'executor' || art === 'broken') { // broken = 엔딩, 두 쪽으로 갈라져 땅에 누운 집행기
    const boss = { ...initBoss(), y: 0, ...(art === 'broken' ? { y: 60, st: 'defeated' as const, stTick: 150, tier: 2 as const, hp: 0 } : {}) };
    // 굴뚝이 종이 테두리 선을 넘지 않는 높이. 팔까지 폭 320(온전) · 440(갈라짐)이 다 들어간다
    const k = cssW / (art === 'broken' ? 450 : 340);
    put(k, cssW / 2, art === 'broken' ? cssH - 8 : 30 + 78 * k + (cssH > 220 ? 40 : 0), () => drawBoss(ctx, boss, 0));
    return;
  }
  for (const [x, y, k] of art === 'bolt' ? BOLTS : ROCKS) {
    put(k, cssW * x, cssH * y, () => drawEntity(ctx, art === 'bolt'
      ? { kind: 'bolt', lane: 0, y: 0, vy: 0, cueTicks: 0 }
      : { kind: 'rock', lane: 0, y: 0, vy: 0, hp: 1 }, 0));
  }
}

/** 떨어지는 것 — [가로 · 세로 자리, 배율] */
const BOLTS = [[0.24, 0.6, 1.2], [0.78, 0.7, 1.4], [0.5, 0.92, 2]] as const;
const ROCKS = [[0.2, 0.36, 0.85], [0.7, 0.3, 0.7], [0.84, 0.62, 1.1], [0.16, 0.78, 1.25], [0.52, 0.9, 1.7]] as const;
