// 명물 장식 — 종탑 시계 · 지붕, 바람탑 차양, 구층탑 처마, 크레인 팔. 작업 지시서 명물(landmarkFx)과 아케이드 구역 명물(sprites drawStack)이 같이 쓴다.
import { PALETTE, VIEW } from '../config';
import type { FallingStack } from '../core/types';

export const CX = VIEW.LANE_X[0];
export const HALF = VIEW.LANE_W / 2;
export const BRONZE = { base: '#8A6F3E', dark: '#6B5530', light: '#A88A52', deep: '#3E3020' } as const; // sprites.ts 종 재질 색
export const ROOF = '#5E5B57';
export const CLOTH = PALETTE.INK; // 깃발 · 차양 천 — 먹 + 한지 줄. 주홍은 「노릴 곳」(인장 · 크레인 띠)에만 쓴다
export const TAU = Math.PI * 2;

/** 시계 — 몸 최하층 가운데. 시침 = 그 파의 시각(3 · 6 · 12), 초침은 cue가 줄어드는 동안 똑딱 */
export function drawClock(ctx: CanvasRenderingContext2D, y: number, hour: number, sec: number, minute: number | null = null): void {
  const R = 22; // 아랫단에 문턱 칸이 들어갈 자리를 남긴다
  ctx.save();
  ctx.translate(CX, y);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, R + 3, 0, TAU);
  ctx.fillStyle = BRONZE.dark;
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R - 1, 0, TAU);
  ctx.fillStyle = PALETTE.WHITE;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.INK;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const big = i % 3 === 0;
    ctx.lineWidth = big ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * (R - 3), -Math.cos(a) * (R - 3));
    ctx.lineTo(Math.sin(a) * (R - (big ? 8 : 6)), -Math.cos(a) * (R - (big ? 8 : 6)));
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.sin(hour) * 12, -Math.cos(hour) * 12);
  ctx.stroke();
  if (minute !== null) { // 2막 정각 — 12시 눈금에 먹 쐐기, 분침이 한 바퀴 돌아 거기 닿으면 남은 종이 한 덩이로 떨어진다
    ctx.beginPath();
    ctx.moveTo(-4.5, -R - 8);
    ctx.lineTo(4.5, -R - 8);
    ctx.lineTo(0, -R + 1);
    ctx.closePath();
    ctx.fillStyle = PALETTE.INK;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(minute) * (R - 5), -Math.cos(minute) * (R - 5));
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.RED;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-Math.sin(sec) * 4, Math.cos(sec) * 4);
  ctx.lineTo(Math.sin(sec) * 18, -Math.cos(sec) * 18);
  ctx.stroke();
  ctx.fillStyle = PALETTE.INK;
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** 종탑 지붕 — 몸 꼭대기 위(평소엔 화면 밖, 내려앉는 창에 드러난다) */
export function drawBellRoof(ctx: CanvasRenderingContext2D, top: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(CX - HALF - 8, top);
  ctx.lineTo(CX, top - 52);
  ctx.lineTo(CX + HALF + 8, top);
  ctx.closePath();
  ctx.fillStyle = ROOF;
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.lineWidth = 1.5;
  for (const f of [0.34, 0.68]) {
    ctx.beginPath();
    ctx.moveTo(CX - (HALF + 8) * (1 - f), top - 52 * f);
    ctx.lineTo(CX + (HALF + 8) * (1 - f), top - 52 * f);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(CX, top - 57, 5, 0, TAU);
  ctx.fillStyle = BRONZE.base;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

const STONE = { base: '#B4B5B6', light: '#C6C7C6', dark: '#8F9193' } as const; // floorLooks 대성당 벽 색

/** 대성당 꼭대기 — 양옆 첨탑 둘과 가운데 박공 */
export function drawSpires(ctx: CanvasRenderingContext2D, top: number): void {
  const poly = (pts: readonly (readonly [number, number])[], fill: string): void => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 2;
  poly([[CX - 74, top], [CX, top - 50], [CX + 74, top]], STONE.base);
  ctx.lineWidth = 1.4;
  poly([[CX - 52, top], [CX, top - 35], [CX + 52, top]], STONE.light);
  ctx.beginPath();
  ctx.arc(CX, top - 13, 8, 0, TAU);
  ctx.fillStyle = STONE.dark;
  ctx.fill();
  ctx.stroke();
  for (const s of [-1, 1]) {
    const x = CX + s * (HALF - 32);
    ctx.lineWidth = 2;
    poly([[x - 26, top], [x - 26, top - 34], [x + 26, top - 34], [x + 26, top]], STONE.base);
    poly([[x - 30, top - 34], [x, top - 118], [x + 30, top - 34]], ROOF);
    ctx.lineWidth = 1.4;
    for (const d of [-10, 10]) { // 종루 창
      ctx.beginPath();
      ctx.moveTo(x + d - 6, top);
      ctx.lineTo(x + d - 6, top - 18);
      ctx.quadraticCurveTo(x + d - 5, top - 25, x + d, top - 28);
      ctx.quadraticCurveTo(x + d + 5, top - 25, x + d + 6, top - 18);
      ctx.lineTo(x + d + 6, top);
      ctx.fillStyle = STONE.dark;
      ctx.fill();
      ctx.stroke();
    }
    for (const f of [0.3, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(x - 30 * (1 - f), top - 34 - 84 * f);
      ctx.lineTo(x + 30 * (1 - f), top - 34 - 84 * f);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, top - 121, 4, 0, TAU);
    ctx.fillStyle = BRONZE.base;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** 마천루 꼭대기 — 옥상 난간과 안테나 */
export function drawMast(ctx: CanvasRenderingContext2D, top: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 2;
  const box = (x: number, y: number, w: number, h: number, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  };
  box(CX - 86, top - 16, 172, 16, '#989A9D');
  box(CX - 40, top - 34, 80, 18, '#B4B5B6');
  ctx.beginPath(); // 안테나 뼈대
  ctx.moveTo(CX - 13, top - 34);
  ctx.lineTo(CX - 2, top - 118);
  ctx.lineTo(CX + 2, top - 118);
  ctx.lineTo(CX + 13, top - 34);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const [a, b] = [13 - 2.2 * k, 13 - 2.2 * (k + 1)];
    const y = top - 34 - 16.8 * k;
    ctx.moveTo(CX - a, y);
    ctx.lineTo(CX + b, y - 16.8);
    ctx.moveTo(CX + a, y);
    ctx.lineTo(CX - b, y - 16.8);
  }
  for (const x of [-70, -58, 58, 70]) {
    ctx.moveTo(CX + x, top - 16);
    ctx.lineTo(CX + x, top - 30);
  }
  ctx.moveTo(CX - 74, top - 30);
  ctx.lineTo(CX - 54, top - 30);
  ctx.moveTo(CX + 54, top - 30);
  ctx.lineTo(CX + 74, top - 30);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, top - 122, 4, 0, TAU);
  ctx.fillStyle = PALETTE.RED;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** 바람탑 시장 차양 — 몸 밑동에 매달린 줄무늬 천(가장자리 물결) */
export function drawAwning(ctx: CanvasRenderingContext2D, base: number): void {
  const n = 9;
  const w = (VIEW.LANE_W + 16) / n;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.INK;
  for (let i = 0; i < n; i++) {
    const x0 = CX - HALF - 8 + i * w;
    ctx.beginPath();
    ctx.moveTo(x0, base - 4);
    ctx.lineTo(x0 + w, base - 4);
    ctx.lineTo(x0 + w, base + 8);
    ctx.arc(x0 + w / 2, base + 8, w / 2, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? CLOTH : PALETTE.WHITE;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** 크레인 지브(팔) — 몸 밑면에 걸친 가로 격자. 가운데에 케이블이 매달리는 수레 */
export function drawJib(ctx: CanvasRenderingContext2D, base: number, half = false): void {
  const x0 = CX - HALF - 30;
  const x1 = CX + HALF + 22;
  const strip = (xa: number, xb: number): void => {
    ctx.fillStyle = '#808184';
    ctx.fillRect(xa, base - 12, xb - xa, 12);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = xa; x + 14 < xb; x += 14) {
      ctx.moveTo(x, base);
      ctx.lineTo(x + 7, base - 12);
      ctx.lineTo(x + 14, base);
    }
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeRect(xa, base - 12, xb - xa, 12);
  };
  const cart = (): void => {
    ctx.fillStyle = '#545556';
    ctx.fillRect(CX - 11, base - 14, 22, 18); // 수레
    ctx.strokeRect(CX - 11, base - 14, 22, 18);
  };
  ctx.save();
  if (!half) {
    strip(x0, x1);
    cart();
  } else { // 반창: 팔이 반만 꺾였다 — 마디 바깥쪽이 치켜들려 있고 마디에 검은 점이 보인다
    const hx = x0 + (x1 - x0) * HALF_JIB_AT;
    strip(x0, hx);
    ctx.save();
    ctx.translate(hx, base - 6);
    ctx.rotate(-HALF_JIB_ANGLE);
    ctx.translate(-hx, -(base - 6));
    strip(hx, x1);
    cart();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(hx, base - 6, 5, 0, TAU);
    ctx.fillStyle = PALETTE.INK;
    ctx.fill();
  }
  ctx.restore();
}
/** 반창 지브 마디 위치(팔 길이의 몫) · 치켜드는 각(라디안) */
const HALF_JIB_AT = 0.4;
const HALF_JIB_ANGLE = 0.3;

/** 처마 한 줄 — 층 윗면에 걸친 기와 띠, 끝이 올라간다. 끝에 풍경 하나씩(빛나면 놋쇠 노랑 + 울림 고리) */
export function drawEave(ctx: CanvasRenderingContext2D, yTop: number, glow: number, i: number, tick: number): void {
  const xl = CX - HALF;
  const xr = CX + HALF;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(xl - 18, yTop - 6);
  ctx.lineTo(xl + 14, yTop + 3);
  ctx.lineTo(xr - 14, yTop + 3);
  ctx.lineTo(xr + 18, yTop - 6);
  ctx.lineTo(xr + 8, yTop + 8);
  ctx.lineTo(xl - 8, yTop + 8);
  ctx.closePath();
  ctx.fillStyle = ROOF;
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  const swing = glow * Math.sin(tick * 0.8 + i) * 0.5;
  for (const x of [xl - 12, xr + 12]) {
    ctx.save();
    ctx.translate(x, yTop + 7);
    ctx.rotate(swing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 4);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2.5, 4);
    ctx.lineTo(2.5, 4);
    ctx.lineTo(4.5, 11);
    ctx.lineTo(-4.5, 11);
    ctx.closePath();
    ctx.fillStyle = glow > 0 ? PALETTE.YELLOW_DEEP : BRONZE.base;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (glow > 0.02) { // 울림 고리 — 먹 선이 퍼지며 가늘어진다
      ctx.beginPath();
      ctx.arc(x, yTop + 12, 6 + (1 - glow) * 12, 0, TAU);
      ctx.strokeStyle = PALETTE.INK;
      ctx.lineWidth = 2 * glow;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 구층탑 꼭대기 장식 */
export function drawFinial(ctx: CanvasRenderingContext2D, top: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(CX - 6, top);
  ctx.lineTo(CX, top - 38);
  ctx.lineTo(CX + 6, top);
  ctx.closePath();
  ctx.fillStyle = BRONZE.base;
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const dy of [10, 18, 26]) {
    ctx.fillStyle = BRONZE.light;
    ctx.fillRect(CX - 8 + (dy - 10) / 8, top - dy, 16 - (dy - 10) / 4, 3);
    ctx.strokeRect(CX - 8 + (dy - 10) / 8, top - dy, 16 - (dy - 10) / 4, 3);
  }
  ctx.restore();
}

/** 타워크레인 꼭대기 — 기둥 · 긴 팔 · 짧은 뒤팔의 추 · 당김줄 · 갈고리. 트러스 띠만으로는 크레인으로 안 읽혔다 */
export function drawCraneTop(ctx: CanvasRenderingContext2D, top: number): void {
  const x = CX - 34; // 기둥을 왼쪽에 두어 오른팔이 길다 — 양쪽이 같으면 다시 들보로 읽힌다
  const arm = top - 46;
  const back = x - 52;
  const tip = CX + HALF + 10;
  const truss = (x0: number, y0: number, x1: number, y1: number, pts: [number, number][]): void => {
    ctx.fillStyle = ROOF;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.INK;
  // 당김줄 — 꼭지에서 두 팔로
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(back + 6, arm);
  ctx.lineTo(x, arm - 26);
  ctx.lineTo(x + (tip - x) * 0.62, arm);
  ctx.stroke();
  truss(x - 6, arm, x + 6, top, Array.from({ length: 5 }, (_, i) => [x + (i % 2 ? 6 : -6), top - (i * (top - arm)) / 4]));
  const n = 18;
  truss(back, arm - 4, tip, arm + 4, Array.from({ length: n + 1 }, (_, i) => [back + ((tip - back) * i) / n, arm + (i % 2 ? -4 : 4)]));
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 6, arm - 4);
  ctx.lineTo(x, arm - 27);
  ctx.lineTo(x + 6, arm - 4);
  ctx.closePath();
  ctx.fillStyle = ROOF;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.INK;
  ctx.fillRect(back + 2, arm + 2, 16, 14); // 추
  ctx.fillStyle = PALETTE.WHITE; // 운전실
  ctx.fillRect(x + 6, arm + 4, 13, 13);
  ctx.strokeRect(x + 6, arm + 4, 13, 13);
  // 갈고리
  const hx = tip - 26;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hx, arm + 4);
  ctx.lineTo(hx, arm + 22);
  ctx.stroke();
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(hx, arm + 27, 4.5, -Math.PI / 2, Math.PI * 0.8);
  ctx.stroke();
  ctx.restore();
}

/** 아케이드 구역 명물 장식 — 꼭대기부터 세어 붙인다(밑에서 깎아도 남은 층의 것은 제자리). bottom = 건물 밑면 */
export function drawSight(ctx: CanvasRenderingContext2D, st: FallingStack, bottom: number): void {
  const last = st.floors.length - 1;
  let y = bottom;
  st.floors.forEach((f, i) => {
    const k = last - i;
    const top = y - f.h;
    if (st.sight === 'bell' && k % 3 === 1) drawClock(ctx, y - f.h / 2, (k * Math.PI) / 6, k * 1.3);
    if (st.sight === 'wind' && k % 3 === 0) drawAwning(ctx, top + 4);
    if (st.sight === 'crane' && k > 0 && k % 3 === 0) drawJib(ctx, top); // 꼭대기는 진짜 크레인이 선다(drawCraneTop)
    if (st.sight === 'pagoda') drawEave(ctx, top, 0, i, 0);
    y = top;
  });
  if (st.sight === 'bell') drawBellRoof(ctx, y);
  if (st.sight === 'pagoda') drawFinial(ctx, y);
  if (st.sight === 'crane') drawCraneTop(ctx, y);
}
