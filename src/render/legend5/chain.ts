// 쇠사슬 대검(점수 무기, 12-18 판 이펙트 화려하게) — 사슬 채찍: 고리 마디가 줄지어 S자로 뻗고(앞 3할에 다 뻗음) → 끝 마디가 튕기고 → 마디가 처져 떨어진다.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, VIEW, WEAPON_FX } from '../../config';
import { bent, later, n01, put, sgn, vel, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPoint, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;
const TAU = Math.PI * 2;

/** 사슬 길 — (x, y)에서 ang 쪽으로 L, 한 번 S로 휜다(amp = 휨 폭, side ±1). 점 n+1 */
function path(x: number, y: number, ang: number, L: number, amp: number, side: number, n: number): number[] {
  const [cx, cy] = [Math.cos(ang), Math.sin(ang)];
  const [nx, ny] = [-cy * side, cx * side];
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const off = amp * Math.sin(Math.PI * 1.7 * u) * (0.35 + 0.65 * u);
    pts.push(x + cx * L * u + nx * off, y + cy * L * u + ny * off);
  }
  return pts;
}

/** 고리 하나 — 정면(속 빈 타원 붓 고리) 또는 옆면(진행 방향 굵은 토막). a = 길이 반 · b = 폭 반 */
function link(x: number, y: number, ang: number, a: number, b: number, face: boolean, w: number, c: string, life: number, vy: number): void {
  if (!face) {
    const [dx, dy] = [Math.cos(ang) * a * 1.05, Math.sin(ang) * a * 1.05];
    bent([x - dx, y - dy, x + dx, y + dy], w * 1.5, '', { body: INK, pr: 2, dry: 0.2, gr: 0.05, life: life * 0.9, vy });
    return;
  }
  const pts: number[] = [];
  const a0 = n01() * TAU;
  for (let i = 0; i <= 10; i++) {
    const t = a0 + (i / 10) * TAU * 1.04;
    const lx = Math.cos(t) * a, ly = Math.sin(t) * b;
    pts.push(x + lx * Math.cos(ang) - ly * Math.sin(ang), y + lx * Math.sin(ang) + ly * Math.cos(ang));
  }
  bent(pts, w, '', { body: c, pr: 2, dry: 0.25, gr: 0.06, life, vy });
}

/** 떨어지는 고리 — 돌며 튀어 떨어져 땅에서 한 번 튄다 */
function falls(x: number, y: number, n: number, size: number, c: string): void {
  for (let i = 0; i < n; i++) {
    put('pix', x + sgn() * 10, y + sgn() * 6, {
      ...vel(-Math.PI / 2 + sgn() * 1.2, 120 + 160 * n01()), g: 1100,
      life: 0.7 + n01() * 0.3, size: size * (0.8 + n01() * 0.5), v: 1.5, a: 5, rot: n01() * TAU, spin: sgn() * 9,
      c1: i % 3 === 2 ? INK : i % 2 ? liteOf(c) : c, bounce: 1,
    });
  }
}

/**
 * 사슬 채찍 — (x, y)에서 ang 쪽으로 L. 먹 잔상 한 획이 길을 먼저 긋고, 고리가 뿌리부터 차례로(앞 3할에 몰아) 선다.
 * 정면 · 옆면이 번갈고, 끝 고리는 크게 · 밝은 짝으로 튕긴다. 몸은 버티다 아래로 처지며 사그라든다(뿌리 쪽이 먼저)
 */
function whip(x: number, y: number, ang: number, L: number, sz: number, c: string, life = 0.5): void {
  const side = sgn() > 0 ? 1 : -1;
  const n = Math.max(3, Math.round(L / (sz * 1.3)));
  const p = path(x, y, ang, L, L * 0.13, side, n);
  // 휘두른 잔상 — 굵은 먹 → 색 몸(뿌리 굵게 · 끝 가늘게)
  bent(p, sz * 0.55, '', { pr: 0, dry: 0.5, gr: 0.08, life: life * 0.3 });
  later(1 / 60, () => bent(p.slice(4), sz * 0.35, '', { body: c, pr: 0, dry: 0.35, gr: 0.1, life: life * 0.36 }));
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const [px, py] = [p[i * 2], p[i * 2 + 1]];
    const a = Math.atan2(py - p[i * 2 - 1], px - p[i * 2 - 2]);
    const end = i === n;
    const s = sz * (end ? 1.35 : 0.85 + 0.25 * u);
    // 뿌리 → 끝, 앞이 빠르고 끝이 늦다(채찍이 뻗는다). 처짐 = 끝 쪽이 늦게 더 처진다
    later(0.075 * u ** 1.4, () => link(px, py, a, s * 0.75, s * 0.48, i % 2 === 1 || end, Math.max(2, s * 0.26), i % 4 === 3 ? c : liteOf(c), life * (0.7 + 0.5 * u) * (0.9 + 0.2 * n01()), 18 + 40 * u));
  }
  // 끝 튕김 — 끝 고리 바깥으로 짧은 꺾인 획 하나(밝은 짝)
  later(0.12, () => {
    const L2 = p.length;
    const [tx, ty] = [p[L2 - 2], p[L2 - 1]];
    const a = Math.atan2(ty - p[L2 - 3], tx - p[L2 - 4]);
    bent([tx, ty, tx + Math.cos(a - side * 0.5) * sz * 2, ty + Math.sin(a - side * 0.5) * sz * 2, tx + Math.cos(a + side * 0.3) * sz * 3.4, ty + Math.sin(a + side * 0.3) * sz * 3.4],
      Math.max(1.4, sz * 0.25), '', { body: liteOf(c), pr: 1, dry: 0.2, gr: 0.12, life: 0.24 });
  });
}

const fwd = (): number => (sgn() > 0 ? 0 : Math.PI);

// ── 기록 대검 3판: 구리 초승달 면 + 기운 타원 궤도(감김 → 조임 → 끊김) + 튀는 고리 + 땅 웅덩이 ──

const PI = Math.PI;
type P2 = [number, number];
/** 한 벌 설정 — d = 쪽(±1) · z = 크기 · gnd = 땅 높이(키우기 전) · lf = 키운 그림이면 later가 1.2배 늘어나는 걸 되돌리는 몫 */
interface Gear { d: number; z: number; gnd: number; lf: number; c: string; lite: string }

/** 기운 타원 위 th 자리 */
function ell(cx: number, cy: number, rx: number, ry: number, tilt: number, th: number): P2 {
  const [lx, ly] = [Math.cos(th) * rx, Math.sin(th) * ry];
  return [cx + lx * Math.cos(tilt) - ly * Math.sin(tilt), cy + lx * Math.sin(tilt) + ly * Math.cos(tilt)];
}
/** 타원 th0 → th1 꺾은선(n+1점) */
function arcPts(cx: number, cy: number, rx: number, ry: number, tilt: number, a: number, b: number, n: number): number[] {
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) pts.push(...ell(cx, cy, rx, ry, tilt, a + ((b - a) * i) / n));
  return pts;
}

/** 고리 마디 — 정면 고리(속 빈 타원) ↔ 옆면 막대(짧고 굵은 토막). 둘 다 구리라 먹 줄 위에서 읽힌다 */
function lk(x: number, y: number, ang: number, a: number, b: number, face: boolean, w: number, c: string, life: number): void {
  const [ca, sa] = [Math.cos(ang), Math.sin(ang)];
  if (!face) {
    bent([x - ca * a * 0.75, y - sa * a * 0.75, x + ca * a * 0.75, y + sa * a * 0.75], w * 1.7, '', { body: c, pr: 2, dry: 0.1, gr: 0.05, life });
    return;
  }
  const pts: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = 1.2 + (i / 10) * TAU * 1.04;
    const [lx, ly] = [Math.cos(t) * a, Math.sin(t) * b];
    pts.push(x + lx * ca - ly * sa, y + lx * sa + ly * ca);
  }
  bent(pts, w, '', { body: c, pr: 2, dry: 0.15, gr: 0.06, life });
}

/** 튀어 떨어지는 고리 하나 — 바깥으로 튀어 땅에서 한 번 튄다. splash = 닿는 자리에 작은 먹 튐 */
function fling(px: number, py: number, ox: number, oy: number, G: Gear, i: number, splash: boolean): void {
  const sp = 90 + 90 * n01();
  const vx = ox * sp;
  const vy = oy * sp * 0.6 - 70 - 60 * n01();
  put('pix', px, py, {
    vx, vy, g: 1100, life: 0.8 + 0.25 * n01(), size: (6.5 + 3 * n01()) * G.z, v: 0.7 + 0.5 * n01(), a: 5, rot: n01() * TAU, spin: sgn() * 10,
    c1: i % 3 === 2 ? INK : i % 2 ? G.lite : G.c, bounce: 1,
  });
  if (!splash) return;
  const dh = Math.max(0, G.gnd - py);
  const tl = (-vy + Math.sqrt(vy * vy + 2200 * dh)) / 1100;
  later(tl * G.lf, () => put('spat', px + vx * tl, G.gnd - 1, { life: 0.34, size: (2.2 + 1.4 * n01()) * G.z, rot: -PI / 2 + sgn() * 0.6, v: 3, c1: INK }));
}

interface Orb { up?: boolean; ls?: number; rx: number; ry: number; tilt: number; w: number; t0: number; links: number; back: number; tight: boolean; frags: number; splats: number }

/**
 * 사슬 궤도 하나 — 건물 둘레를 기운 타원으로 감는다. 앞 반쪽(아래 호) = 굵은 먹 줄 + 구리 고리 마디(정면 고리 ↔ 옆면 막대),
 * 뒤 반쪽(위 호) = 가는 먹 선이고 가운데에서 끊긴다. 0.2초 뒤 tight면 더 작은 반지름으로 다시 그어져 조이고 → 앞 줄이 갈라지며 고리가 튄다
 */
function orbit(cx: number, cy: number, G: Gear, o: Orb): void {
  const { rx, ry, tilt, w } = { rx: o.rx * G.z, ry: o.ry * G.z, tilt: o.tilt * G.d, w: o.w * G.z };
  const s = o.up ? -G.d : n01() < 0.5 ? 1 : -1; // up = 아래 끝에서 위 끝으로 감아 오른다
  later(o.t0, () => {
    const [a, b] = s > 0 ? [0.04 * PI, 0.96 * PI] : [0.96 * PI, 0.04 * PI];
    bent(arcPts(cx, cy, rx, ry, tilt, a, b, 10), w, '', { pr: 4, dry: 0.15, gr: 0.22, life: 0.34 });
    if (o.back >= 2) {
      bent(arcPts(cx, cy, rx, ry, tilt, 1.02 * PI, 1.38 * PI, 6), w * 0.4, '', { pr: 2, dry: 0.25, gr: 0.2, life: 0.3 });
      bent(arcPts(cx, cy, rx, ry, tilt, 1.64 * PI, 1.98 * PI, 6), w * 0.4, '', { pr: 2, dry: 0.25, gr: 0.2, life: 0.3 });
    } else if (o.back === 1) bent(arcPts(cx, cy, rx, ry, tilt, 1.02 * PI, 1.4 * PI, 6), w * 0.4, '', { pr: 2, dry: 0.25, gr: 0.2, life: 0.3 });
    for (let i = 0; i < o.links; i++) {
      const u = (i + 0.5 + 0.3 * sgn()) / o.links;
      const th = PI * (0.1 + 0.8 * u);
      const [px, py] = ell(cx, cy, rx, ry, tilt, th);
      const [ex, ey] = [-Math.sin(th) * rx, Math.cos(th) * ry];
      const ang = Math.atan2(ex * Math.sin(tilt) + ey * Math.cos(tilt), ex * Math.cos(tilt) - ey * Math.sin(tilt));
      const sc = (0.7 + 0.5 * Math.sin(PI * u)) * G.z * (o.ls ?? 1);
      later(0.012 + (s > 0 ? u : 1 - u) * 0.05, () => lk(px, py, ang, 6.4 * sc, 3.9 * sc, i % 2 === 0, 2.6 * sc, G.lite, 0.3));
    }
  });
  if (!o.tight) return;
  later(o.t0 + 0.2, () => {
    const [r2, cy2, t2] = [0.66, cy + 3 * G.z, tilt * 0.7];
    const thg = (0.38 + 0.24 * n01()) * PI;
    bent(arcPts(cx, cy2, rx * r2, ry * r2, t2, 0.04 * PI, thg - 0.06 * PI, 6), w * 1.25, '', { pr: 3, dry: 0.2, gr: 0.3, life: 0.26 });
    bent(arcPts(cx, cy2, rx * r2, ry * r2, t2, thg + 0.06 * PI, 0.96 * PI, 6), w * 1.25, '', { pr: 3, dry: 0.2, gr: 0.3, life: 0.26 });
    // 끊김 — 갈라진 자리와 그 둘레에서 고리가 바깥으로 튄다
    later(0.1, () => {
      const ths = [thg, (0.12 + 0.2 * n01()) * PI, (0.68 + 0.2 * n01()) * PI, 1.3 * PI];
      for (let i = 0; i < o.frags; i++) {
        const [px, py] = ell(cx, cy2, rx * r2, ry * r2, t2, ths[i]);
        const l = Math.hypot(px - cx, py - cy2) || 1;
        fling(px, py, (px - cx) / l, (py - cy2) / l, G, i, i < o.splats);
      }
    });
  });
}

/** 초승달 면 — 친 자리 아래에서 사선 위로 올려 베어 연 돔. 굵은 먹 테 + 안쪽 밝은 결 + 찢겨 날아가는 먹 조각 */
function moon(x: number, y: number, G: Gear, S: number, strands: number, flakes: number, body: boolean, rim = 19, bx = 74): void {
  const d = G.d;
  const A: P2 = [x - d * 30 * S * G.z, y + 30 * S * G.z];
  const B: P2 = [x + d * bx * S * G.z, y - 105 * S * G.z];
  const [vx, vy] = [B[0] - A[0], B[1] - A[1]];
  const L = Math.hypot(vx, vy);
  const [nx, ny] = [(d * vy) / L, (-d * vx) / L];
  const pt = (t: number, bl: number): P2 => [A[0] + vx * t + nx * bl * L * Math.sin(PI * t), A[1] + vy * t + ny * bl * L * Math.sin(PI * t)];
  const run = (t0: number, t1: number, bl: number, n = 10): number[] => {
    const p: number[] = [];
    for (let i = 0; i <= n; i++) p.push(...pt(t0 + ((t1 - t0) * i) / n, bl));
    return p;
  };
  const wz = Math.max(0.5, S) * G.z;
  bent(run(0, 1, 0.42), rim * wz, '', { pr: 3, dry: 0.12, gr: 0.12, life: 0.4, fd: 0.3 });
  if (body) {
    later(0.01, () => bent(run(0.04, 0.96, 0.36), 9 * wz, '', { body: G.c, pr: 3, dry: 0.4, gr: 0.12, life: 0.38, fd: 0.3 }));
  }
  for (let i = 0; i < strands; i++) {
    later(0.012 * (i + 1), () => bent(run(0.02, 0.98, [0.27, 0.2][i]), [3.8, 3][i] * wz, '', { body: G.lite, pr: 3, dry: 0.1, gr: 0.14, life: 0.36 - 0.04 * i, fd: 0.3 }));
  }
  for (let i = 0; i < flakes; i++) {
    const t = 0.22 + 0.55 * ((i + n01()) / flakes);
    const [px, py] = pt(t, 0.42);
    const sp = 40 + 50 * n01();
    later(0.02 + 0.03 * i, () => put('leaf', px, py, {
      vx: nx * sp + sgn() * 20, vy: ny * sp * 0.8 - 10 + sgn() * 20, drag: 1, life: 0.55 + 0.3 * n01(), size: (3 + 2 * n01()) * G.z * Math.max(0.7, S),
      rot: n01() * TAU, spin: sgn() * 4, c1: i % 2 ? G.c : INK, st: 4,
    }));
  }
}

/** 땅 웅덩이 — 원근 납작 타원 먹(가로 : 세로 3~4 : 1) */
function puddle(x: number, G: Gear): void {
  const z = G.z;
  const wet = { dry: 0, pr: 4, life: 0.95, gr: 0.14 } as const;
  bent([x - 44 * z, G.gnd - 8 * z, x + 48 * z, G.gnd - 8 * z], 22 * z, '', wet);
  later(0.03, () => bent([x - 62 * z, G.gnd - 5 * z, x + 64 * z, G.gnd - 6 * z], 12 * z, '', { ...wet, dry: 0.3, life: 0.8 }));
}

const gear = (c: string, z: number, y: number, scaledUp: boolean): Gear => ({
  d: sgn() > 0 ? 1 : -1, z, c, lite: liteOf(c),
  gnd: scaledUp ? y + (VIEW.GROUND_Y - y) / WEAPON_FX.SIZE : VIEW.GROUND_Y, lf: scaledUp ? 1 / WEAPON_FX.LIFE : 1,
});

export const chain: Recipe = {
  trail: { w: 11, dry: 0.35 },
  own: true,
  swing(fx, fy, w, life, c, turn, grow) {
    const m = swingMoon(fx, fy, turn, grow);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const u = 0.15 + (0.8 * i) / (n - 1);
      later(u * 0.04, () => {
        const [x, y, a] = moonPoint(m, u);
        const s = (5 + 3 * u) * Math.max(0.8, w / 11);
        link(x, y, a, s * 0.62, s * 0.4, i % 2 === 0, Math.max(1.4, s * 0.2), i === n - 1 ? liteOf(c) : c, life * (0.8 + 0.3 * u), 10);
      });
    }
  },
  // 타격 — 작은 초승달 면 + 사슬 앞 반쪽 궤도 하나(고리 마디 셋) + 튀는 고리 하나. 높이 110 남짓
  hit(x, y, k, c) {
    const G = gear(c, 0.85 + 0.15 * Math.min(1, k / 1.5), y, true);
    moon(x, y, G, 0.34, 0, 0, false, 5, 36);
    orbit(x + G.d * 12 * G.z, y - 38 * G.z, G, { up: true, ls: 1.5, rx: 62, ry: 20, tilt: -0.75, w: 6, t0: 0.02, links: k < 0.7 ? 3 : 5, back: 0, tight: false, frags: 0, splats: 0 });
    if (k >= 0.7) later(0.12, () => fling(x + G.d * 40 * G.z, y - 10 * G.z, G.d, 0.3, G, 0, false)); // 반 세기(필살 기본 판 표본)는 튀는 고리 없이
  },
  // 층 깨기 — 초승달 + 사슬 궤도 둘(감기만) + 고리 조각 넷
  floor(x, y, k, c) {
    const G = gear(c, Math.sqrt(Math.min(k, 1.5) / 1.5), y, true);
    moon(x, y, G, 0.72, 2, 2, true);
    orbit(x + G.d * 4, y - 30 * G.z, G, { rx: 66, ry: 18, tilt: 0.26, w: 4.6, t0: 0.03, links: 3, back: 1, tight: false, frags: 0, splats: 0 });
    orbit(x - G.d * 4, y - 6 * G.z, G, { rx: 54, ry: 15, tilt: -0.16, w: 5, t0: 0.07, links: 3, back: 1, tight: false, frags: 0, splats: 0 });
    later(0.2, () => {
      for (let i = 0; i < 4; i++) {
        const a = -PI / 2 + (i - 1.5) * 0.7 + sgn() * 0.15;
        fling(x + Math.cos(a) * 50 * G.z, y - 18 * G.z + Math.sin(a) * 12, Math.cos(a), Math.sin(a) + 0.4, G, i, i < 2);
      }
    });
  },
  // 완파 — 초승달(방출) → 궤도 셋이 0.03~0.07초씩 어긋나 감김 → 조임 → 끊김 · 조각 · 웅덩이
  destroy(x, y, k, c) {
    const G = gear(c, Math.sqrt(Math.min(Math.max(k, 1.25), 1.5) / 1.25), y, true);
    moon(x, y, G, 1, 2, 2, true);
    orbit(x - G.d * 6, y - 56 * G.z, G, { rx: 80, ry: 27, tilt: 0.34, w: 5.2, t0: 0.03, links: 4, back: 2, tight: true, frags: 2, splats: 1 });
    orbit(x + G.d * 8, y - 30 * G.z, G, { rx: 68, ry: 23, tilt: -0.26, w: 5.8, t0: 0.07, links: 4, back: 2, tight: true, frags: 2, splats: 1 });
    orbit(x, y - 8 * G.z, G, { rx: 56, ry: 19, tilt: 0.12, w: 6.2, t0: 0.05, links: 4, back: 2, tight: true, frags: 2, splats: 1 });
    later(0.3, () => puddle(x, G));
  },
  whiff(x, y, c) {
    whip(x - 6, y, fwd(), 34, 6, c, 0.3);
  },
  waza: {
    along(pts, k, c, dur) {
      const n = Math.min(6, Math.max(2, Math.round(pathLen(pts) / 70)));
      follow(pts, 0, dur, n, (x, y, ang, _u, i) => {
        const s = 9 * Math.sqrt(k);
        link(x, y, ang, s * 0.62, s * 0.4, i % 2 === 0, Math.max(1.6, s * 0.2), i % 3 === 2 ? liteOf(c) : c, 0.45, 20);
        if (i % 2 === 1) later(0.06, () => falls(x, y, 2, 6 * Math.sqrt(k), c));
      });
    },
    // 마무리 — 완파 꼴을 작게(키우지 않은 그림이라 z를 줄인다)
    bloom(x, y, ang, k, c) {
      const G = gear(c, 0.8 * Math.sqrt(Math.min(Math.max(k, 1), 1.5)), y, false);
      if (Math.abs(Math.cos(ang)) > 0.2) G.d = Math.cos(ang) > 0 ? 1 : -1;
      moon(x, y, G, 1, 1, 1, true);
      orbit(x, y - 30 * G.z, G, { rx: 70, ry: 19, tilt: 0.26, w: 5.2, t0: 0.03, links: 3, back: 1, tight: true, frags: 3, splats: 2 });
      orbit(x, y - 4 * G.z, G, { rx: 56, ry: 15, tilt: -0.14, w: 5.6, t0: 0.07, links: 3, back: 1, tight: false, frags: 0, splats: 0 });
    },
  },
};

void VIEW;
