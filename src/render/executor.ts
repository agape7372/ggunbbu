// 집행기 — 하늘에서 줄에 매달려 내려오는 얼굴 달린 중장비(12-27 사용자가 고른 3안). 그림 파일 없이 코드로 긋는다. 시뮬 상태는 읽기 전용.
// 표정이 곧 신호다: 처마가 내려오고 김을 뿜으면 덮친다 · 주저앉으면 눈이 돈다(벨 때) · 단계마다 굴뚝 · 이 · 눈 · 줄을 하나씩 잃는다.
import type { BossState } from '../core/types';
import { BOSS, VIEW, PALETTE } from '../config';
import { flashK } from './screenfx';

type C = CanvasRenderingContext2D;
type Pts = readonly number[];
const INK = PALETTE.INK, HI = '#D3D2CC', MID = '#B3B2AE', LOW = '#8D8C8A', SMOKE = '#DCD8CD';

const clamp = (n: number): number => Math.max(0, Math.min(1, n));
const ease = (n: number): number => { const t = clamp(n); return t * t * (3 - 2 * t); };

// ── 피격 반응(렌더 전용 타이머) ───────────────────────────────────
// 230타를 몸으로 받는다: 본체 지터 · 아이보리 얹기 · 10타마다 턱 덜컥.
// renderer가 bossHit 이벤트를 받아 bossBodyHit()을, 매 그리기 끝에 stepBossFx()를 부른다.
const FX_HIT = 3;      // 지터 틱
const FX_FLASH = 2;    // 아이보리 얹는 틱
const FX_JAW = 6;      // 턱 덜컥 틱
const FX_RISE = 8;     // 티어 전이 — 시뮬은 한 틱에 높은 곳으로 옮기니, 그린 몸은 그 틱 전 자리에서 이만큼 걸쳐 솟는다(3판 6)
const bossFx = { hit: 0, flash: 0, jaw: 0, rise: 0, from: 0, lastY: NaN };

/** 굴뚝 김 — 뿜은 자리(땅에서 잰 높이)에 남아 몸이 덮쳐 내려가도 따라가지 않는다 */
interface Puff { x: number; h: number; vx: number; age: number; r: number }
const puffs: Puff[] = [];
const PUFF_LIFE = 34;
/** 지금 뿜는 굴뚝 [가로, 높이] · 몇 틱마다 */
let vents: { at: readonly (readonly [number, number])[]; gap: number } | null = null;
let clock = 0;

/** 본체를 맞았다 — clunk면 이번 타에 턱이 한 번 덜컥 벌어진다(10타마다). */
export function bossBodyHit(clunk: boolean): void {
  bossFx.hit = FX_HIT;
  bossFx.flash = FX_FLASH;
  if (clunk) bossFx.jaw = FX_JAW;
}
/** 티어 전이(포효 시작) — 마지막으로 그린 높이에서 솟기 시작한다 */
export function bossTierRise(): void {
  if (!Number.isFinite(bossFx.lastY)) return;
  bossFx.from = bossFx.lastY;
  bossFx.rise = FX_RISE;
}
export function stepBossFx(): void {
  if (bossFx.rise > 0) bossFx.rise -= 1;
  if (bossFx.hit > 0) bossFx.hit -= 1;
  if (bossFx.flash > 0) bossFx.flash -= 1;
  if (bossFx.jaw > 0) bossFx.jaw -= 1;
  clock += 1;
  if (vents && clock % vents.gap === 0) {
    vents.at.forEach(([x, h], i) => {
      const k = (clock / vents!.gap + i * 3) % 5;
      puffs.push({ x: x + (k % 3 - 1) * 3, h, vx: (x < 0 ? -1 : 1) * (0.2 + k * 0.22), age: 0, r: 6 + ((k * 7) % 5) * 1.5 });
    });
  }
  vents = null;
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.age += 1; p.x += p.vx; p.h += 1.5 * (1 - p.age / PUFF_LIFE) + 0.3;
    if (p.age >= PUFF_LIFE) puffs.splice(i, 1);
  }
}
export function resetBossFx(): void {
  bossFx.hit = 0; bossFx.flash = 0; bossFx.jaw = 0; bossFx.rise = 0; bossFx.lastY = NaN;
  puffs.length = 0; vents = null; clock = 0;
}

/** 준비 → 내려찍기 → 가드 반동을 같은 전투 시계로 그린다. 렌더 프레임 수와 무관. */
export function executorPose(b: BossState): { lift: number; open: number; tilt: number; split: number } {
  const t = b.stTick;
  switch (b.st) {
    case 'enter': return { lift: 0, open: t < BOSS.INTRO.RELEASE ? 0 : 0.25, tilt: 0, split: 0 };
    case 'telegraph': return { lift: -8 * ease(t / 18), open: 0.3 * ease(t / 18), tilt: 0, split: 0 };
    case 'descend': return { lift: -8 * (1 - clamp(t / BOSS.CHARGE.DESCEND)), open: 0.3, tilt: 0, split: 0 };
    case 'charging': {
      const duration = b.pattern === 'pbCharge' ? BOSS.PB_CHARGE.DASH : BOSS.CHARGE.DASH;
      const contact = duration / 2;
      const progress = clamp(t / contact);
      return { lift: -12 * (1 - progress * progress), open: 0.3 * (1 - progress), tilt: 0, split: 0 };
    }
    case 'stagger': return { lift: -12 * Math.sin(Math.PI * clamp(t / 24)), open: 0.22,
      tilt: Math.sin(t * 0.65) * 0.025 * Math.max(0, 1 - t / 36), split: 0 };
    case 'roar': return { lift: 0, open: 0.25, tilt: Math.sin(t * 0.8) * 0.012, split: 0 };
    case 'defeated': return { lift: 0, open: 0.15, tilt: 0.06 * ease(t / 60), split: 8 * ease(t / 90) };
    default: return { lift: Math.sin(t * 0.055) * 1.5, open: 0.06, tilt: 0, split: 0 };
  }
}

/** 입장 연출에서 물고 온 층의 윗변 y(화면 좌표). 부서지는 틱의 파편 위치에도 쓴다. */
export function introFloorTop(b: BossState, groundY: number): number {
  const dt = Math.max(0, b.stTick - BOSS.INTRO.RELEASE);
  return groundY - b.y + BOSS.BODY_BOTTOM + dt * dt * 0.12;
}

function drawIntroFloor(ctx: CanvasRenderingContext2D, b: BossState, cy: number): void {
  if (b.st !== 'enter' || b.stTick >= BOSS.INTRO.CLEAR) return;
  const t = b.stTick;
  const dt = Math.max(0, t - BOSS.INTRO.RELEASE);
  // 물고 온 층은 등장 소품이다. 피격 판정과 추가 콤보는 발생시키지 않는다.
  const y = cy + BOSS.BODY_BOTTOM + dt * dt * 0.12;
  const broken = t >= BOSS.INTRO.BREAK;
  const crumble = clamp((t - BOSS.INTRO.BREAK) / (BOSS.INTRO.CLEAR - BOSS.INTRO.BREAK));
  const width = VIEW.LANE_W;
  ctx.save();
  ctx.globalAlpha = broken ? 1 - crumble : 1;
  for (let i = 0; i < 3; i++) {
    const x = VIEW.W / 2 - width / 2 + width * i / 3;
    ctx.save();
    if (broken) {
      ctx.translate((i - 1) * crumble * 100, -crumble * 80);
      ctx.translate(x + width / 6, y + 16);
      ctx.rotate((i - 1) * crumble * 0.45);
      ctx.translate(-x - width / 6, -y - 16);
    }
    ctx.fillStyle = '#C0BEB8'; ctx.strokeStyle = '#4A4740'; ctx.lineWidth = 1;
    ctx.fillRect(x, y, width / 3, VIEW.FLOOR_H); ctx.strokeRect(x, y, width / 3, VIEW.FLOOR_H);
    for (let j = 0; j < 2; j++) ctx.strokeRect(x + 12 + j * 28, y + 12, 20, 32);
    ctx.restore();
  }
  ctx.restore();
}

// ── 붓 ───────────────────────────────────────────────────────────
function path(c: C, pts: Pts, close = true): void {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  if (close) c.closePath();
}
function plate(c: C, pts: Pts, fill: string, lw: number): void {
  path(c, pts); c.fillStyle = fill; c.fill();
  if (lw > 0) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); }
}
function line(c: C, pts: Pts, lw: number, color: string = INK): void { path(c, pts, false); c.strokeStyle = color; c.lineWidth = lw; c.stroke(); }
function disc(c: C, x: number, y: number, r: number, fill: string, lw: number): void {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
  if (lw > 0) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); }
}

// ── 겉모양 — 가운데가 0, 밑면이 BOSS.BODY_BOTTOM. 단계가 오를 때마다 모서리가 떨어져 나간다 ──
const HEAD: readonly Pts[] = [
  [-102, -60, 102, -60, 122, -30, 122, 2, 104, 13, -104, 13, -122, 2, -122, -30],
  [-102, -60, 78, -60, 84, -51, 95, -49, 101, -39, 116, -34, 122, -22, 122, 2, 104, 13, -104, 13, -122, 2, -122, -30],
  [-102, -60, 78, -60, 84, -51, 95, -49, 101, -39, 116, -34, 122, -22, 122, 2, 104, 13, -74, 13, -80, 4, -93, 3, -99, -8, -114, -9, -122, -18, -122, -30],
];
const ROOF: Pts = [-52, -74, 52, -74, 66, -60, -66, -60];
/** 눈 = 운전석 앞유리(오른쪽 꼴, 왼쪽은 뒤집는다) */
const GLASS: Pts = [18, -34, 88, -36, 92, -20, 80, -13, 26, -15];
const CRACK: readonly Pts[] = [
  [101, -39, 92, -28, 99, -16, 90, -6, 95, 13],
  [-66, -60, -58, -50, -67, -42, -60, -36],
];
/** 단계마다 빠져 있는 이(가운데 = 0) */
const GONE: readonly (readonly number[])[] = [[], [2], [2, -1, -3]];
/** 이번 포효에 튀어 나가는 이 */
const POP: readonly (readonly number[])[] = [[], [2], [-1, -3]];
/** 격파 때 갈라지는 자리 — 두 눈 사이로 */
const SEAM: Pts = [3, -110, -4, -74, 6, -62, -5, -48, 5, -36, -4, -22, 5, -8, -4, 4, 3, 40];

const toothX = (i: number, y: number): number => i * (11 - 0.8 * (y + 6) / 17);
function tooth(c: C, i: number): void {
  plate(c, [toothX(i, -6) - 4, -6, toothX(i, -6) + 4, -6, toothX(i, 11) + 3.6, 11, toothX(i, 11) - 3.6, 11], HI, 0);
}

function chimney(c: C, s: number, broken: boolean): void {
  if (broken) { plate(c, [s * 84, -46, s * 84, -66, s * 88, -60, s * 91, -69, s * 97, -58, s * 97, -46], LOW, 1.4); return; }
  plate(c, [s * 84, -48, s * 97, -48, s * 97, -86, s * 84, -86], LOW, 1.4);
  plate(c, [s * 81, -86, s * 100, -86, s * 100, -93, s * 81, -93], MID, 1.4);
}

/** 굽은 삽팔 — swing이 클수록 밖으로 들린다. stump = 삽이 떨어져 나가고 호스만 남았다 */
function arm(c: C, s: number, swing: number, stump: boolean): void {
  c.save();
  c.translate(s * 116, -16); c.scale(s * 0.76, 0.76); c.rotate(-swing);
  if (stump) {
    plate(c, [-8, -10, 14, -12, 34, 22, 31, 40, 26, 33, 22, 44, 17, 36, 14, 26, -6, 8], MID, 1.8);
    const w = Math.sin(clock * 0.09) * 3;
    c.beginPath(); c.moveTo(24, 34); c.quadraticCurveTo(30, 54, 22 + w, 66); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
  } else {
    plate(c, [-8, -10, 14, -12, 34, 22, 30, 52, 16, 52, 14, 26, -6, 8], MID, 1.8);
    c.save(); c.translate(24, 48); c.rotate(-swing * 0.7); c.translate(-24, -48); // 손목은 팔보다 조금 더 젖혀진다
    plate(c, [32, 44, 37, 70, 19, 96, -14, 92, -5, 77, 9, 66, 14, 44], LOW, 1.8);
    line(c, [28, 58, 27, 70, 14, 84], 1.1);
    for (let i = 0; i < 3; i++) plate(c, [16 - i * 11, 95 - i * 1.4, 5.5 - i * 11, 93 - i * 1.4, 6.5 - i * 11, 108 - i * 2], INK, 0);
    c.restore();
    disc(c, 23, 46, 4, HI, 1.2);
  }
  disc(c, 23, 20, 3.4, HI, 1.2);
  disc(c, 1, -3, 5.4, HI, 1.5);
  c.restore();
}

interface Look { tier: number; swing: number; jaw: number; brow: number; eye: 'look' | 'glare' | 'dizzy' | 'out'; t: number; pale: number }

function eyes(c: C, k: Look): void {
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    plate(c, GLASS, INK, 0);
    const lost = k.tier >= 2 && s === 1; // 오른눈은 깨졌다
    const x = 54, y = -25;
    if (lost && k.eye !== 'out') {
      line(c, [30, -33, 44, -26, 38, -16], 1.3, HI); line(c, [44, -26, 58, -30, 70, -23, 86, -28], 1.3, HI); line(c, [58, -30, 60, -36], 1.3, HI); line(c, [70, -23, 66, -14], 1.3, HI);
    } else if (k.eye === 'out') {
      line(c, [x - 6, y - 5, x + 6, y + 5], 2.6, HI); line(c, [x + 6, y - 5, x - 6, y + 5], 2.6, HI);
    } else if (k.eye === 'dizzy') {
      const a = k.t * 0.2 * s + s;
      disc(c, x + Math.cos(a) * 9, y + Math.sin(a) * 4, 3.2, PALETTE.YELLOW, 0);
    } else {
      const glare = k.eye === 'glare';
      disc(c, x - (glare ? 11 : 4 + Math.sin(k.t * 0.045) * 3), y + 1, glare ? 7 : 5.6, PALETTE.YELLOW, 0);
    }
    c.restore();
  }
  // 처마가 표정을 만든다. 덮치기 전엔 내려와 눈을 누르고, 얼이 빠지면 들린다
  c.save(); c.translate(0, k.brow);
  if (k.tier >= 2) { // 오른쪽 처마가 부러져 늘어졌다
    plate(c, [-88, -48, 20, -48, 25, -42, 21, -36, -94, -36], LOW, 1.4);
    c.translate(24, -42); c.rotate(0.13); c.translate(-24, 42);
    plate(c, [29, -48, 88, -48, 94, -36, 25, -36, 29, -42], LOW, 1.4);
  } else plate(c, [-88, -48, 88, -48, 94, -36, -94, -36], LOW, 1.4);
  c.restore();
}

function mouth(c: C, k: Look): void {
  const d = k.jaw;
  plate(c, [-52, -8, 52, -8, 46, 13 + d, -46, 13 + d], INK, 0);
  for (let i = -4; i <= 4; i++) if (!GONE[k.tier].includes(i)) tooth(c, i);
  // 아래턱 — 벌어지면 아랫니가 드러난다
  if (d > 1.5) for (let i = -4; i < 4; i++) plate(c, [i * 10.6 + 1.5, 10 + d, i * 10.6 + 9, 10 + d, i * 10.6 + 5.3, 10 + d - Math.min(8, d)], HI, 0);
  plate(c, [-54, 9 + d, 54, 9 + d, 48, 16 + d, -48, 16 + d], LOW, 1.5);
}

function machine(c: C, k: Look): void {
  arm(c, -1, k.swing, k.tier >= 2);
  arm(c, 1, k.swing, false);
  chimney(c, -1, false); chimney(c, 1, k.tier >= 1);
  plate(c, ROOF, MID, 1.6);
  line(c, [-40, -67, 40, -67], 1);
  plate(c, HEAD[k.tier], MID, 2);
  c.save();
  path(c, HEAD[k.tier]); c.clip(); // 무늬 · 금은 남은 몸 안에만
  line(c, [-122, -30, -94, -30], 1.1); line(c, [94, -30, 122, -30], 1.1);
  for (const s of [-1, 1]) for (let i = 0; i < (k.tier >= 2 && s < 0 ? 1 : 3); i++) disc(c, s * (70 + i * 14), 2, 2.2, HI, 1);
  for (let i = 0; i < k.tier; i++) line(c, CRACK[i], 1.5);
  c.restore();
  if (k.pale > 0) { // 맞은 순간 쇠만 하얗게 뜬다 — 눈과 이는 그대로 남아 표정이 안 끊긴다
    c.globalAlpha = k.pale; c.fillStyle = PALETTE.BG;
    path(c, HEAD[k.tier]); c.fill();
    c.globalAlpha = 1;
  }
  mouth(c, k);
  eyes(c, k);
}

/** 쇠줄 — 몸의 (x, y)에서 하늘로. 카메라가 올라가도 줄의 시작은 화면 밖에 남는다 */
function cable(c: C, x: number, y: number): void {
  line(c, [x, -900, x, y], 1.6);
  c.beginPath();
  for (let v = y - 6; v > -900; v -= 13) { c.moveTo(x - 1.6, v + 2); c.lineTo(x + 1.6, v - 2); }
  c.lineWidth = 0.9; c.stroke();
}
/** 끊어진 줄 — 끝이 풀린 채 허공에서 흔들린다 */
function cutCable(c: C, x: number, y: number): void {
  const sw = Math.sin(clock * 0.06) * 12;
  c.strokeStyle = INK; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(x, -900); c.lineTo(x, y - 230); c.quadraticCurveTo(x, y - 90, x + sw, y); c.stroke();
  c.lineWidth = 1;
  for (const d of [-5, 0, 6]) { c.beginPath(); c.moveTo(x + sw, y - 1); c.quadraticCurveTo(x + sw * 1.1 + d * 0.3, y + 6, x + sw * 1.15 + d, y + 12); c.stroke(); }
}

/** 빠진 이 — 입에서 튀어 땅에 구른다. t = 빠진 뒤 틱, floor = 몸 원점에서 땅까지 */
function flyTooth(c: C, i: number, t: number, floor: number): void {
  const k = t / 60, vx = i * 34 + (i < 0 ? -30 : 30), vy = 150 + ((i * 53 + 400) % 90);
  const land = (vy + Math.sqrt(vy * vy + 2 * 700 * Math.max(0, floor - 4))) / 700;
  const u = Math.min(k, land);
  c.save();
  c.translate(i * 11 + vx * u, 2 - vy * u + 350 * u * u);
  c.rotate(k < land ? i * 0.7 + k * 9 * Math.sign(vx) : Math.PI / 2);
  plate(c, [-4, -8, 4, -8, 3.6, 8, -3.6, 8], HI, 1.3);
  c.restore();
}

/** 김 한 덩이 — 옅어지지 않고 부풀었다 줄어 사라진다 */
function drawPuffs(c: C, groundY: number): void {
  for (const p of puffs) {
    const u = p.age / PUFF_LIFE;
    const r = p.r * (u < 0.3 ? 0.45 + 0.55 * ease(u / 0.3) : 1 - ease((u - 0.45) / 0.55));
    if (r < 1) continue;
    const x = VIEW.W / 2 + p.x, y = groundY - p.h;
    c.beginPath();
    for (const [dx, dy, k] of [[-0.6, 0.15, 0.62], [0.1, -0.3, 0.78], [0.75, 0.2, 0.55]] as const) {
      c.moveTo(x + (dx + k) * r, y + dy * r); c.arc(x + dx * r, y + dy * r, k * r, 0, Math.PI * 2);
    }
    c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.fillStyle = SMOKE; c.fill();
  }
}

/** 격파 — 두 눈 사이로 갈라져 양옆 땅에 떨어진다. 졸라맨은 그 사이에 선다 */
function drawWreck(c: C, b: BossState, split: number): void {
  const t = b.stTick, tf = Math.max(0, t - BOSS.DEFEAT_SPLIT_TICK);
  const floor = Math.max(1, b.y - BOSS.BODY_BOTTOM - 4);
  const fall = Math.min(floor, 0.09 * tf * tf);
  const land = Math.sqrt(floor / 0.09), rest = Math.max(0, tf - land);
  const hop = rest > 0 && rest < 14 ? 7 * Math.sin((Math.PI * rest) / 14) : 0;
  const k = Math.min(1, tf / land);
  const look: Look = { tier: 2, swing: 0.5 + 0.75 * ease(tf / land), jaw: 5, brow: 0, eye: 'out', t, pale: 0 };
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * (split * 0.6 + 54 * k), fall - hop);
    c.rotate(s * 0.2 * k * (1 - 0.55 * Math.min(1, rest / 14)));
    path(c, s === -1 ? [-260, -110, ...SEAM, -260, 120] : [260, -110, ...SEAM, 260, 120]);
    c.save(); c.clip(); machine(c, look); c.restore();
    if (tf > 0) line(c, SEAM.slice(2, 16), 2);
    c.restore();
  }
  for (const i of [-4, 0, 1, 3, 4]) if (tf > 0) flyTooth(c, i, tf, b.y);
}

export function drawExecutor(ctx: C, b: BossState, groundY: number): void {
  const pose = executorPose(b);
  const x = VIEW.W / 2;
  const y = bossFx.rise > 0 ? b.y + (bossFx.from - b.y) * ease(bossFx.rise / FX_RISE) : b.y;
  bossFx.lastY = y;
  const cy = groundY - y + pose.lift;
  const t = b.stTick, tier = Math.min(2, b.tier);
  const dead = b.st === 'defeated', roar = b.st === 'roar';
  const cue = b.st === 'telegraph' || b.st === 'descend' || b.st === 'charging';
  // 맞은 순간 몸이 가로로 떤다(2px, 3틱에 걸쳐 잦아든다). 줄 끝도 같이 간다.
  const jx = bossFx.hit > 0 ? (bossFx.hit % 2 === 1 ? 1 : -1) * 2 * (bossFx.hit / FX_HIT) : 0;
  // 10타마다 턱이 덜컥 — 맞는 순간 확 벌어지고 6틱에 걸쳐 닫힌다
  const clunk = bossFx.jaw > 0 ? bossFx.jaw / FX_JAW : 0;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  drawPuffs(ctx, groundY);
  drawIntroFloor(ctx, b, cy);
  ctx.translate(x + jx, cy); ctx.rotate(pose.tilt);
  if (dead) {
    cutCable(ctx, 46, -110 - Math.min(150, t * 2)); cutCable(ctx, -46, -190 - Math.min(150, t));
    drawWreck(ctx, b, pose.split);
    ctx.restore();
    return;
  }
  const h = y - pose.lift;
  // 김은 덮치기 전 짧게 한 번 몰아 뿜는다 — 내려오면서까지 뿜으면 줄지은 점이 된다
  if ((b.st === 'telegraph' && t < 16) || (roar && t < 22)) vents = { at: tier >= 1 ? [[-90, h + 96]] : [[-90, h + 96], [90, h + 96]], gap: 4 };
  else if (tier >= 1) vents = { at: [[91, h + 70]], gap: 16 }; // 부러진 굴뚝에서 샌다
  if (tier >= 2) { cutCable(ctx, -46, -190); ctx.rotate(0.035); } else cable(ctx, -46, -74); // 한 줄로 매달려 기운다
  cable(ctx, 46, -74);
  machine(ctx, {
    tier, t,
    swing: Math.max(0, pose.open - 0.06) * 2.2 + clunk * 0.3 + (roar ? 0.35 * ease(t / 8) : 0) - (b.st === 'enter' && t < BOSS.INTRO.RELEASE ? 0.1 : 0),
    jaw: Math.max(0, pose.open - 0.06) * 30 * (b.st === 'stagger' ? 0.6 : 1) + clunk * 7 + (roar ? 9 * ease(t / 6) * (1 - ease((t - BOSS.ROAR_TICKS + 8) / 8)) : 0),
    brow: cue ? 5 * ease(b.st === 'telegraph' ? t / 12 : 1) : b.st === 'stagger' ? -4 : roar ? -2 : 0,
    eye: b.st === 'stagger' ? 'dizzy' : cue || roar ? 'glare' : 'look',
    pale: bossFx.flash > 0 ? 0.55 * flashK() * (bossFx.flash / FX_FLASH) : 0,
  });
  if (roar) for (const i of POP[tier]) flyTooth(ctx, i, t, y);
  ctx.restore();
}
