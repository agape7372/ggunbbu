// 금고문 대검 v3 — 직선 · 직각 · 무게. 친 자리 아래 땅이 직각 계단으로 갈라지고, 그 금을 따라 비취 철판 기둥이 앞뒤 두 열로 솟고,
// 기둥 사이로 빗장이 철컥 꽂힌다. 버티다가 아래부터 깎이며 가라앉고 쇳조각이 땅에서 끝난다.
// 겹: 땅 · 깊이 · 규모 · 반복. 다른 넷(곡선)과 갈린다: 이쪽은 곧은 판과 막대.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, VIEW, WEAPON_FX } from '../../config';
import { bent, later, n01, put, sgn, vel, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPoint, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;
const TAU = Math.PI * 2;
/** 땅 줄(화면) — 앞 열이 이 아래로 몇 px 내려와도 땅 밑으로 안 밀린다 */
const GR = VIEW.GROUND_Y - 9;

/** 장면 틀 — x 친 자리 · gy 땅 줄(로컬) · u 길이 배율 · tm 박자 배율(키우지 않은 부름은 직접 늘인다) */
interface Sc { x: number; gy: number; u: number; tm: number; k: number; c: string }
const sceneAt = (x: number, y: number, c: string): Sc => ({ x, gy: y + (GR - y) / WEAPON_FX.SIZE, u: 1, tm: 1, k: WEAPON_FX.SIZE, c });
const bloomAt = (x: number, c: string): Sc => ({ x, gy: GR, u: WEAPON_FX.SIZE * 0.7, tm: WEAPON_FX.LIFE, k: 1, c });

/** 판 하나 — 밑 중심 (x, y) · 키 h · 굵기 w · 기울기 t(+ 오른쪽) */
interface Slab { x: number; y: number; h: number; w: number; t: number }

/** 마르지 않는 붓 — 음수 마름은 삶의 8할 넘어서야 0을 넘는다(가장자리가 갈라져 수풀로 읽히지 않게) */
const CLEAN = { pr: 2, dry: -0.6 } as const;
/** 솟는 빠르기 — 판은 땅 밑에서 시작해 이 감쇠로 빠르게 올라와 안착한다(세 프레임에 거의 다 올라온다 = 0.05초) */
const DRAG = 40;
/** 처음 속도 계수 — 한 프레임마다 (1 − DRAG/60)씩 줄어드는 합이 거리와 맞게(60틱 기준) */
const KICK = DRAG / (1 - DRAG / 60);

/** 꺾은 붓(bent와 같되 감쇠 · 마름 없음) — 굵은 면 획 */
function brush(pts: number[], w: number, o: { body?: string; gr: number; fd: number; fe: number; life: number; vy?: number; drag?: number }): void {
  const [x, y] = pts;
  put('zig', x, y, { life: o.life, size: 0, v: w, c1: o.body ?? INK, c2: '', ...CLEAN, gr: o.gr, fd: o.fd, fe: o.fe, vy: o.vy, drag: o.drag, pts: pts.map((q, i) => q - (i % 2 ? y : x)) });
}

/** 땅 금 — (sx, sy)에서 dir 쪽으로 직각 계단(가로 run, 세로 dep가 번갈아). 원근이라 세로 걸음은 가로의 1할 남짓 */
function crack(S: Sc, sx: number, sy: number, dir: number, n: number, run: number, dep: number, at: number, life: number, w: number): void {
  let x = S.x + sx * S.u;
  let y = S.gy + sy * S.u;
  const pts = [x, y];
  for (let i = 0; i < n; i++) {
    x += dir * run * (0.6 + 0.8 * n01()) * S.u;
    pts.push(x, y);
    if (i < n - 1) {
      y += dep * (3 + 5 * n01()) * S.u;
      pts.push(x, y);
    }
  }
  later(at * S.tm, () => brush(pts, w * S.u, { gr: 0.08, life: life * S.tm, fd: 0.5, fe: 2 }));
}

/** 판 축의 위쪽 단위 방향 */
const upOf = (s: Slab): [number, number] => [Math.sin(s.t), -Math.cos(s.t)];

/** 판 옆면 어두운 비취(먹이 섞인 쪽) — 평면 한 색 */
const DARK = '#1d3a2d';

/** 판 좌표(옆 u · 위 v, 밑 중심 기준)의 네모 하나 — 땅 밑에서 dy만큼 솟아 안착(처음 자리가 땅 아래로 내려가도 중심은 땅 위) */
function plate(S: Sc, s: Slab, u0: number, u1: number, v0: number, v1: number, c: string, life: number, dy: number): void {
  const [sn, cs] = [Math.sin(s.t), Math.cos(s.t)];
  const [uc, vc] = [(u0 + u1) / 2, (v0 + v1) / 2];
  put('pix', s.x + cs * uc + sn * vc, s.y + sn * uc - cs * vc + dy, { life: life * S.tm, size: u1 - u0, v: (v1 - v0) / (u1 - u0), rot: s.t, c1: c, vy: -KICK * dy, drag: DRAG });
}

interface SlabOpt { rows?: number; grooves?: number; lite?: boolean; rear?: boolean }
/**
 * 두꺼운 철판 — 먹 테 → 비취 앞면 → 오른쪽 어두운 옆면 띠 → 왼쪽 밝은 날 → 홈 줄(먹) → 비스듬히 잘린 밝은 윗면 → 리벳.
 * 전부 네모(pix)라 각이 살고, 땅에서 솟아 한 몸으로 안착한 뒤 줄어든다. rear = 먹 네모 판(뒤 열)
 */
function slab(S: Sc, s: Slab, at: number, life: number, { rows = 0, grooves = 0, lite = true, rear = false }: SlabOpt = {}): void {
  const f = 1 / 60;
  const dy = s.h * 0.35;
  const [w, h] = [s.w, s.h];
  const [sn, cs] = [Math.sin(s.t), Math.cos(s.t)];
  if (rear) {
    later(at * S.tm, () => plate(S, s, -w / 2, w / 2, 0, h, INK, life, dy));
    return;
  }
  const a = (n01() < 0.5 ? -1 : 1) * (0.22 + 0.06 * n01());
  const capT = w * 0.28;
  const hb = h - w * Math.tan(Math.abs(a)) + capT / 2; // 몸 윗변 = 윗면 낮은 쪽 위
  const ft = 2.2 * S.u; // 먹 테 두께
  const vc = h - (w / 2) * Math.tan(Math.abs(a));
  const cw = w / Math.cos(a) + 1;
  // 한 몸 — 같은 틱에 아래 겹부터 차례로(풀이 같은 틱 안에서는 순서를 못 지켜 한 번에 묶는다)
  later(at * S.tm, () => {
    plate(S, s, -w / 2 - ft, w / 2 + ft, -ft, hb + ft * 0.6, INK, life, dy);
    plate(S, s, -w / 2, w / 2, 0, hb, S.c, life, dy);
    plate(S, s, w * 0.22, w / 2, 0, hb, DARK, life, dy);
    if (lite) plate(S, s, -w / 2, -w * 0.4, 0, hb, liteOf(S.c), life, dy);
    for (let i = 0; i < grooves; i++) {
      const u = -w * (0.3 - 0.34 * i);
      plate(S, s, u - 0.7 * S.u, u + 0.7 * S.u, h * (0.1 + 0.08 * i), h * (0.84 - 0.12 * i), INK, life, dy);
    }
    // 윗면 — 비스듬히 반듯하게 잘린 밝은 판(붓 끝이 아니라 네모)
    put('pix', s.x + sn * vc, s.y - cs * vc + dy, { life: life * 0.62 * S.tm, size: cw, v: capT / cw, rot: s.t + a, c1: liteOf(S.c), vy: -KICK * dy, drag: DRAG });
  });
  // 리벳 가로줄 — 아래 줄부터 차례로(박자가 고르지 않다), 줄마다 점 셋이 왼쪽에서 오른쪽으로 찍힌다
  for (let i = 0; i < rows; i++) {
    const hh = 0.26 + (0.5 * i) / Math.max(1, rows - 1) + 0.04 * sgn();
    for (let j = 0; j < 3; j++) {
      const u = w * (-0.16 + 0.17 * j);
      later((at + (11 + 2.2 * i + 1.5 * n01() + 1.4 * j) * f) * S.tm, () => {
        put('pix', s.x + cs * u + sn * h * hh, s.y + sn * u - cs * h * hh, { life: life * 0.6 * S.tm, size: 2.6, v: 1, rot: s.t, c1: INK });
      });
    }
  }
}

/**
 * 빗장 — 판을 가로질러 박히는 쇠막대(먹 테 + 비취 막대, 먹 테를 아래로 비켜 아랫면 어두운 띠가 된다). 옆에서 미끄러져 들어와 철컥 멈추고 오그라든다.
 * (cx, cy) 가운데 · L 길이 · th 굵기 · slide = 들어오는 쪽(±1) · tilt 기울기(라디안)
 */
function rod(S: Sc, cx: number, cy: number, L: number, th: number, slide: number, at: number, life: number, lite = false, tilt = 0): void {
  later(at * S.tm, () => {
    const [l, t] = [L * S.u, th * S.u];
    const mv = { vx: slide * 320, drag: 13, rot: tilt, life: life * S.tm } as const;
    const [x0, y0] = [cx - slide * 24 * S.u, cy];
    put('pix', x0, y0 + 1.4, { ...mv, size: l + 3, v: (t + 4.4) / (l + 3), c1: INK });
    put('pix', x0, y0 - 0.6, { ...mv, size: l, v: t / l, c1: lite ? liteOf(S.c) : S.c });
  });
}
/** 쇳조각 — 판 꼭대기 둘레에서 떨어져 땅에서 한 번 튀고 끝난다 */
function chips(S: Sc, s: Slab, n: number, size: number, at: number): void {
  later(at * S.tm, () => {
    for (let i = 0; i < n; i++) {
      const [ax, ay] = upOf(s);
      const f = 0.55 + 0.45 * n01();
      const side = i % 2 ? 1 : -1;
      put('pix', s.x + ax * s.h * f + side * s.w * 0.4, s.y + ay * s.h * f, {
        ...vel(side > 0 ? -0.9 + sgn() * 0.5 : Math.PI + 0.9 + sgn() * 0.5, 40 + 90 * n01()), g: 1100,
        life: 0.55 + n01() * 0.35, size: size * S.u * (0.7 + n01() * 0.7), v: 0.4 + 0.5 * n01(), rot: n01() * TAU, spin: sgn() * 8,
        c1: i % 3 === 2 ? INK : i % 2 ? liteOf(S.c) : S.c, bounce: 1,
      });
    }
  });
}

/** 판 자리표 → Slab (dx, dy는 로컬 · u로 늘린다) */
const mk = (S: Sc, dx: number, dy: number, h: number, w: number, t: number): Slab => ({ x: S.x + dx * S.u, y: S.gy + dy * S.u, h: h * S.u, w: w * S.u, t });

/** 빗장 하나를 판 s의 높이 f에 — 판을 가로질러 양옆으로 ext만큼씩(왼 l · 오른 r) 삐져나온다 */
function rodAt(S: Sc, s: Slab, f: number, l: number, r: number, th: number, slide: number, at: number, life: number, lite = false): void {
  const [ax, ay] = upOf(s);
  const w = s.w / S.u;
  const L = w + l + r;
  rod(S, s.x + ax * s.h * f + ((r - l) / 2) * S.u, s.y + ay * s.h * f, L, th, slide, at, life, lite);
}

/** 판 a와 b 사이를 높이 hy(로컬)에서 가로지르는 빗장 — 두 판 가운데까지 박힌다 */
function rodBetween(S: Sc, a: Slab, b: Slab, hy: number, th: number, slide: number, at: number, life: number, lite = false): void {
  const at1 = (s: Slab): [number, number] => {
    const v = (hy * S.u) / Math.cos(s.t);
    return [s.x + Math.sin(s.t) * v, s.y - Math.cos(s.t) * v];
  };
  const [[xa, ya], [xb, yb]] = [at1(a), at1(b)];
  const L = (Math.hypot(xb - xa, yb - ya) + (a.w + b.w) * 0.3) / S.u;
  rod(S, (xa + xb) / 2, (ya + yb) / 2, L, th, slide, at, life, lite, Math.atan2(yb - ya, xb - xa));
}

// 몸(발 위 6~60 · 좌우 ±18)과 콤보 도장(발 오른쪽 68~150 · 발 위 6~100)은 화면 px — 로컬로 ±11 · 42~94라 판 밑자리를 그 밖에 둔다.
/** 부채 한 장 — 친 자리 왼쪽 낮은 데서 오른쪽 위로 갈수록 높고 기울어진다(올려 베기 호의 접선). dx 옆자리 · h 키 · w 굵기 · t 기울기 */
const FAN = [
  { dx: -92, h: 30, w: 14, t: -0.34, lite: false },
  { dx: -70, h: 42, w: 16, t: -0.24, lite: false },
  { dx: -48, h: 56, w: 18, t: -0.16, lite: false },
  { dx: -26, h: 72, w: 16, t: -0.08, lite: false },
  { dx: 19, h: 96, w: 18, t: 0, lite: true, grooves: 1 },
  { dx: 100, h: 140, w: 20, t: 0.06, lite: true },
] as const;
/** 솟는 때(초) — 호 순서대로, 간격은 0.035~0.055로 고르지 않게 */
const FAN_AT = [2, 4.4, 7.4, 9.8, 13, 17.5].map((n) => n / 60);

/** 판 꼭대기 자리 */
const topAt = (s: Slab): [number, number] => [s.x + Math.sin(s.t) * s.h, s.y - Math.cos(s.t) * s.h];

/** 예비 붓 — 판 꼭대기들을 잇는 굵은 먹 한 획. 빨리 그어지고 꼬리부터 깎인다(판이 이 획 자리에서 솟는다) */
function sweepBrush(S: Sc, ss: Slab[], life: number): void {
  const tops = ss.map(topAt);
  const [a, b] = [tops[0], tops[tops.length - 1]];
  const q = tops[tops.length - 2];
  const ctl = [[a[0] - 18 * S.u, a[1] + 6 * S.u], ...tops, [b[0] + (b[0] - q[0]) * 0.1, b[1] + (b[1] - q[1]) * 0.1]];
  // 꼭대기들을 부드러운 곡선(Catmull-Rom)으로 잇는다 — 위로 휘는 호
  const pts: number[] = [];
  for (let i = 0; i + 1 < ctl.length; i++) {
    const [p0, p1, p2, p3] = [ctl[Math.max(0, i - 1)], ctl[i], ctl[i + 1], ctl[Math.min(ctl.length - 1, i + 2)]];
    for (let j = 0; j < 4; j++) {
      const u = j / 4;
      const c = (k: number): number => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u);
      pts.push(c(0), c(1));
    }
  }
  pts.push(...ctl[ctl.length - 1]);
  later(0, () => brush(pts, 6.5 * S.u, { gr: 0.34, fd: 0.12, fe: 1.6, life: life * S.tm }));
}

function hitScene(S: Sc, lite = false): void {
  const a = mk(S, 19, 2, 62, 18, 0.05);
  const [tx, ty] = topAt(a);
  later(0, () => brush([S.x - 26 * S.u, S.gy - 34 * S.u, S.x - 2 * S.u, S.gy - 60 * S.u, tx, ty], 7 * S.u, { gr: 0.3, fd: 0.3, fe: 2, life: 0.26 * S.tm }));
  if (!lite) crack(S, 14, 3, 1, 2, 18, -1, 0, 0.36, 4.2);
  slab(S, a, 1.5 / 60, 0.4, { lite: false });
  rodAt(S, a, 0.6, 0, 0, 6, -1, 0.075, 0.24);
}

function floorScene(S: Sc): void {
  const ss = [FAN[2], FAN[3], FAN[4], FAN[5]].map((f) => mk(S, f.dx, 2, f.h * 0.78, f.w, f.t));
  sweepBrush(S, ss, 0.24);
  ss.forEach((s, i) => slab(S, s, FAN_AT[i + 1] - 0.015, 0.5 - 0.03 * i, { lite: i > 1, grooves: i === 2 ? 1 : 0 }));
  rodBetween(S, ss[0], ss[1], 40, 6, 1, 0.12, 0.26);
  rodBetween(S, ss[2], ss[3], 66, 6, -1, 0.21, 0.24, true);
  crack(S, -16, 3, -1, 3, 22, -1, 0, 0.4, 4.4);
  crack(S, 14, 3, 1, 2, 18, -1, 0.01, 0.36, 3.6);
  chips(S, ss[2], 2, 5.5, 0.22);
  chips(S, ss[3], 1, 5, 0.3);
}

function destroyScene(S: Sc, small = false): void {
  const ss = FAN.map((f) => mk(S, f.dx, 2, f.h, f.w, f.t));
  sweepBrush(S, small ? ss.slice(2) : ss, 0.26);
  ss.forEach((s, i) => {
    if (small && i < 2) return;
    const f = FAN[i];
    slab(S, s, FAN_AT[i], 0.6 - 0.02 * i, { lite: f.lite, grooves: 'grooves' in f ? f.grooves : 0 });
  });
  rodBetween(S, ss[1], ss[2], 40, 6.5, 1, 0.12, 0.28);
  rodBetween(S, ss[3], ss[4], 62, 6.5, -1, 0.19, 0.28, true);
  rodBetween(S, ss[4], ss[5], 90, 6.5, 1, 0.28, 0.3);
  crack(S, -16, 3, -1, 3, 30, -1, 0, 0.46, 5);
  crack(S, 14, 3, 1, 3, 22, -1, 0.005, 0.42, 4.4);
  chips(S, ss[5], 2, 6.5, 0.3);
  if (small) return;
  slab(S, mk(S, -50, -7, 52, 8, -0.1), 0.1, 0.34, { rear: true });
  slab(S, mk(S, 6, -7, 60, 8, 0.05), 0.12, 0.32, { rear: true });
}

/** 빗장 한 토막 — 헛스윙용 */
function stub(x: number, y: number, dir: number, L: number, w: number, c: string, life: number): void {
  bent([x, y, x + dir * L, y], w, '', { body: c, pr: 2, dry: 0.2, gr: 0.04, life });
  later(1 / 60, () => bent([x + dir * L * 0.78, y, x + dir * L * 1.06, y], w * 1.15, '', { body: liteOf(c), pr: 2, dry: 0.1, gr: 0.05, life: life * 0.8 }));
}

function shards(x: number, y: number, n: number, size: number, c: string): void {
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    put('pix', x + side * 6, y + sgn() * 4, {
      ...vel(side > 0 ? -0.5 + sgn() * 0.4 : Math.PI + 0.5 + sgn() * 0.4, 150 + 170 * n01()), g: 1100,
      life: 0.6 + n01() * 0.3, size: size * (0.7 + n01() * 0.6), v: 0.55, rot: n01() * TAU, spin: sgn() * 8, c1: i % 3 === 2 ? INK : i % 2 ? liteOf(c) : c, bounce: 1,
    });
  }
}

export const safe: Recipe = {
  trail: { w: 15, dry: 0.12 },
  own: true,
  // 칼길 — 지나간 호를 따라 빗장 토막이 호에 가로질러 박힌다(넷, 칼끝 쪽이 길다)
  swing(fx: number, fy: number, w: number, life: number, c: string, turn: number, grow: number) {
    const m = swingMoon(fx, fy, turn, grow);
    const s = Math.max(0.8, w / 15);
    for (let i = 0; i < 4; i++) {
      const u = 0.2 + 0.25 * i + 0.05 * n01();
      later(u * 0.04, () => {
        const [x, y, , out] = moonPoint(m, Math.min(1, u));
        const L = (10 + 10 * u) * s;
        bent([x - Math.cos(out) * L * 0.3, y - Math.sin(out) * L * 0.3, x + Math.cos(out) * L, y + Math.sin(out) * L], 4.2 * s, '', { body: i === 3 ? liteOf(c) : c, pr: 2, dry: 0.2, gr: 0.05, life });
      });
    }
  },
  // 반 세기(필살 기본 판 표본)는 금 · 쇳조각 없이 판 하나 + 빗장만
  hit(x: number, y: number, k: number, c: string) {
    hitScene(sceneAt(x, y, c), k < 0.7);
  },
  floor(x: number, y: number, _k: number, c: string) {
    floorScene(sceneAt(x, y, c));
  },
  destroy(x: number, y: number, _k: number, c: string) {
    destroyScene(sceneAt(x, y, c));
  },
  whiff(x: number, y: number, c: string) {
    stub(x - 8, y, 1, 18, 4, c, 0.26);
  },
  waza: {
    // 필살 큰 획을 따라 — 획에 가로질러 빗장이 박히고, 둘에 하나 작은 쇳조각
    along(pts: number[], k: number, c: string, dur: number) {
      const n = Math.min(6, Math.max(2, Math.round(pathLen(pts) / 70)));
      const q = Math.sqrt(k);
      follow(pts, 0, dur, n, (x, y, ang, _u, i) => {
        const a = ang + Math.PI / 2;
        const L = (14 + 8 * (i % 2)) * q;
        bent([x - Math.cos(a) * L, y - Math.sin(a) * L, x + Math.cos(a) * L, y + Math.sin(a) * L], 5 * q, '', { body: i % 3 === 2 ? liteOf(c) : c, pr: 2, dry: 0.2, gr: 0.05, life: 0.42 });
        if (i % 2) later(0.05, () => shards(x, y, 2, 5 * q, c));
      });
    },
    // 마무리 — 완파 꼴을 작게(땅 금 · 기둥 셋 · 빗장 셋 · 쇳조각)
    bloom(x: number, _y: number, _ang: number, _k: number, c: string) {
      destroyScene(bloomAt(x, c), true);
    },
  },
};
