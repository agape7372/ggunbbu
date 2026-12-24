// 제비 대검(점수 무기 · 아케이드 최고 기록 100만) 레시피 — 되돌려 베는 큰 초승달 면 + 난도질 칼금 + 둘레를 도는 제비 떼.
// bladeFx RECIPES가 이어 붙이기만 한다.
// 꼴(v3): 가는 먹 일섬이 내려 긋고 → 올려 베는 큰 남빛 초승달 면(굵은 먹 테 + 남빛 몸 + 밝은 결, 테에서 깃 조각이 찢긴다)
// → 서로 다른 각도의 가는 칼금 여럿 → 기운 타원 궤도를 돌며 솟구치는 제비 떼(앞은 크고 진하게 · 뒤는 작고 가늘게).
// 제비 꼴 = 가는 몸 + 깊게 갈라진 꼬리 두 가닥 + 뒤로 젖힌 긴 낫 날개 둘.
// 다른 전설과 갈린다: 불새 = 위로 큰 면 · 해일 = 옆 큰 면 · 고압선 = 꺾인 선 · 고드름 = 덩이 · 그림자 = 땅에서 솟는 촉수.
// 이쪽은 되돌려 베는 면 하나와 궤도를 도는 작은 새 떼다.
// 문법(DECISIONS 13): 알파 지우기 금지(모양으로) · shadowBlur · 블룸 · 가운데 동그라미 별 · 아이콘 금지.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, VIEW, WEAPON_FX } from '../../config';
import { bent, later, line, n01, put, scaled, sgn, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPts, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;
const UP = -Math.PI / 2;
const PI = Math.PI;

function swoop(x: number, y: number, ang: number, len: number, dip: number, side: number, n = 10): number[] {
  const [cx, cy] = [Math.cos(ang), Math.sin(ang)];
  const [nx, ny] = [-cy * side, cx * side];
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const off = dip * Math.sin(Math.PI * Math.min(1, u / 0.7)) * (1 - 0.4 * u);
    pts.push(x + cx * len * u + nx * off, y + cy * len * u + ny * off);
  }
  return pts;
}

/** 꼬리 — 길 끝에서 나아가던 쪽으로 두 바늘. long = 길이 배율 */
function fork(pts: readonly number[], w: number, c: string, life: number, long = 1): void {
  const L = pts.length;
  const [x, y] = [pts[L - 2], pts[L - 1]];
  const a = Math.atan2(y - pts[L - 3], x - pts[L - 4]);
  const l = (7 + w * 3) * long;
  for (const s of [-1, 1]) {
    const b = a + s * 0.3;
    bent([x, y, x + Math.cos(b) * l * 0.55, y + Math.sin(b) * l * 0.55, x + Math.cos(b + s * 0.1) * l, y + Math.sin(b + s * 0.1) * l],
      Math.max(1, w * 0.45), '', { body: s > 0 ? c : liteOf(c), pr: 0, dry: 0.2, gr: 0.12, life });
  }
}

/** 작은 제비 — 칼 기운 · 헛스윙 · 필살 따라가기가 쓴다(그대로) */
function fly(x: number, y: number, ang: number, len: number, w: number, c: string, life = 0.42, delay = 0): void {
  later(delay, () => {
    const side = sgn() > 0 ? 1 : -1;
    const p = swoop(x, y, ang, len, len * (0.14 + 0.08 * n01()), side);
    bent(p, w, '', { pr: 3, dry: 0.3, gr: 0.12, life });
    const h = Math.floor(p.length / 8) * 2;
    later(1 / 60, () => bent(p.slice(h), w * 0.8, '', { body: c, pr: 1, dry: 0.25, gr: 0.12, life: life * 0.9 }));
    later(2 / 60, () => fork(p, w, c, life * 0.85));
  });
}

// ── v3: 면 · 칼금 · 제비 떼 ─────────────────────────────────────

type Pt = [number, number];
const rotBy = (x: number, y: number, th: number): Pt => [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)];

/** 돔 호 — 중심 (x, y) · 반폭 A · 높이 H · 기울기 th. t 0 = 왼쪽 끝 → 1 = 오른쪽 끝 */
function dome(x: number, y: number, A: number, H: number, th: number, t0: number, t1: number, n = 14): number[] {
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = PI * (1 - (t0 + ((t1 - t0) * i) / n));
    const [px, py] = rotBy(A * Math.cos(a), -H * Math.sin(a), th);
    pts.push(x + px, y + py);
  }
  return pts;
}

/** 깃 조각 하나 — 남빛 · 밝은 짝 · 먹이 돌아가며. 날아가다 천천히 떨어진다 */
function shard(x: number, y: number, vx: number, vy: number, size: number, c: string, i: number, life = 0.7): void {
  put('leaf', x, y, {
    vx, vy, g: 150, drag: 1.2, life: life * 0.8 + 0.35 * n01(), size, rot: n01() * 6.28, spin: sgn() * 4,
    c1: i % 3 === 2 ? INK : i % 2 ? liteOf(c) : c, st: 3,
  });
}

interface Cfg {
  A: number; H: number; th: number;
  /** 굵기 배율 */
  T: number;
  /** 일섬 · 밝은 결 줄 수 · 찢긴 깃 조각 수 */
  down: boolean; stripes: number; shards: number;
  /** 칼금 [중심 dx, dy, 각, 길이, 지연(초), 굵기, 끝 깃 조각] */
  cuts: readonly (readonly [number, number, number, number, number, number, boolean])[];
  /** 제비 [궤도 번호, 끝 각, 호 길이(라디안, 0 = 호 없음), 지연(초)] */
  birds: readonly (readonly [number, number, number, number])[];
  /** 궤도 [중심 dx, dy, 가로 반지름, 세로 반지름, 기울기] */
  rings: readonly (readonly [number, number, number, number, number])[];
  /** 제비 크기(날개 반폭 U, 가장 앞일 때) */
  U: number;
  /** 땅 겹 — 돔 양 발 자리의 납작한 먹 자국 둘 + 땅에 닿아 끝나는 깃 조각 하나 */
  ground?: boolean;
}

/** 초승달 면 — 굵은 먹 테(앞 3할이 가장 굵다) · 남빛 몸 · 밝은 결 · 찢긴 깃 조각 */
function moonFace(x: number, y: number, cf: Cfg, c: string, life: number): void {
  const { A, H, th, T } = cf;
  const lite = liteOf(c);
  bent(dome(x, y, A, H, th, 0, 1), 8 * T, '', { pr: 0, dry: 0.25, gr: 0.1, life: life * 0.9, fd: 0.5, fe: 1.5 });
  later(1 / 60, () => bent(dome(x, y, A * 0.96, H - 10 * T, th, 0.02, 0.98), 13 * T, '', { body: c, pr: 5, dry: 0.2, gr: 0.1, life, fd: 0.5, fe: 1.5 }));
  for (let i = 0; i < cf.stripes; i++) {
    const t0 = 0.08 + 0.06 * i;
    const t1 = 0.9 - 0.08 * i;
    later((3 + 2 * i + n01()) / 60, () => bent(dome(x, y, A * (0.94 - 0.04 * i), H - (24 + 12 * i) * T, th, t0, t1, 12), (2.8 - 0.5 * i) * T, '', {
      body: lite, pr: 0, dry: 0.15, gr: 0.12, life: life * (0.82 - 0.12 * i), fd: 0.45,
    }));
  }
  // 테에서 찢겨 나는 깃 조각 — 호 가운데께에서 바깥으로
  for (let i = 0; i < cf.shards; i++) {
    const t = 0.22 + 0.6 * ((i + n01() * 0.7) / Math.max(1, cf.shards));
    const a = PI * (1 - t);
    const [px, py] = rotBy(A * Math.cos(a), -H * Math.sin(a), th);
    const [ox, oy] = rotBy(H * Math.cos(a), -A * Math.sin(a), th);
    const L = Math.hypot(ox, oy) || 1;
    const sp = 55 + 40 * n01();
    later((2 + i * 1.7 + n01() * 2) / 60, () => shard(x + px, y + py, (ox / L) * sp, (oy / L) * sp - 12, (5.5 + 3 * n01()) * Math.max(0.7, T), c, i));
  }
}

/** 칼금 — 중심에서 비껴, 서로 다른 각도, 끝에 아주 작은 깃 조각 */
function cutLine(x: number, y: number, ang: number, len: number, w: number, c: string, delay: number, tip: boolean, i: number): void {
  const [dx, dy] = [Math.cos(ang) * len * 0.5, Math.sin(ang) * len * 0.5];
  const bow = sgn() * 2.2;
  const [nx, ny] = [-Math.sin(ang) * bow, Math.cos(ang) * bow];
  later(delay, () => {
    bent([x - dx, y - dy, x + nx, y + ny, x + dx, y + dy], w, '', { body: i % 2 ? liteOf(c) : INK, pr: 0, dry: 0.12, gr: 0.07, life: 0.3 + 0.08 * n01(), fd: 0.3 });
    if (tip) later(2 / 60, () => shard(x + dx, y + dy, Math.cos(ang) * 40, Math.sin(ang) * 40 - 10, 3.6 + 1.6 * n01(), c, i, 0.5));
  });
}

/** 제비 한 마리 — 몸 + 낫 날개 둘 + 갈라진 꼬리. (x, y) = 몸 가운데, h = 나아가는 쪽, U = 날개 반폭, bank = 날개 벌어짐 0~1, near = 앞쪽이면 진하게 */
function bird(x: number, y: number, h: number, U: number, bank: number, c: string, near: boolean, life: number, vx: number, vy: number): void {
  const [fx, fy] = [Math.cos(h), Math.sin(h)];
  const [sx, sy] = [-fy, fx];
  const P = (f: number, s: number): Pt => [x + (fx * f + sx * s) * U, y + (fy * f + sy * s) * U];
  const lite = liteOf(c);
  const wing = (s: number): number[] => [[0.28, 0], [0.22, 0.3], [-0.02, 0.62], [-0.42, 0.9], [-1.02, 1.04]].flatMap(([f, q]) => P(f, q * s * bank));
  const w = Math.max(1, U * 0.2);
  const o = { vx, vy, gr: 0.12 };
  const [body, wcol, tcol] = near ? [INK, c, INK] : [c, lite, lite];
  bent([...P(0.62, 0), ...P(0.2, 0), ...P(-0.42, 0)], w * 1.25, '', { ...o, body, pr: 5, dry: 0.12, life, fd: 0.55 });
  bent(wing(1), w, '', { ...o, body: wcol, pr: 1, dry: 0.15, life: life * 0.95, fd: 0.5 });
  bent(wing(-1), w, '', { ...o, body: wcol, pr: 1, dry: 0.15, life: life * 0.95, fd: 0.5 });
  bent([...P(-1.3, -0.34), ...P(-0.85, -0.13), ...P(-0.42, 0), ...P(-0.85, 0.13), ...P(-1.3, 0.34)], w * 0.5, '', { ...o, body: tcol, pr: 2, dry: 0.1, life: life * 0.8, fd: 0.4 });
}

/** 제비 떼 — 기운 타원 궤도 위. 깊이 z = sin(각)이 클수록 앞(크고 굵고 진하게) */
function flock(x: number, y: number, cf: Cfg, c: string, sc: number): void {
  const lite = liteOf(c);
  const at = (r: readonly number[], ph: number): Pt => {
    const [px, py] = rotBy(r[2] * Math.cos(ph), r[3] * Math.sin(ph), r[4]);
    return [x + r[0] + px, y + r[1] + py];
  };
  cf.birds.forEach(([ri, ph, len, t0], bi) => {
    const r = cf.rings[ri];
    const z = Math.sin(ph);
    const depth = 0.45 + 0.55 * (z + 1) * 0.5;
    const near = z > 0.15;
    const U = cf.U * depth;
    later(t0, () => {
      // 지나온 궤도 — 뒤쪽 반은 가늘고 밝게, 앞쪽 반은 굵게
      if (len > 0) {
        const n = 12;
        let seg: number[] = [];
        let front = Math.sin(ph + len) > 0;
        const flush = (): void => {
          if (seg.length >= 4) {
            bent(seg, (front ? 2.6 : 1.2) * sc, '', { body: front ? c : lite, pr: 0, dry: 0.2, gr: 0.3, life: front ? 0.36 : 0.3, fd: 0.4 });
          }
        };
        for (let i = 0; i <= n; i++) {
          const a = ph + len * (1 - i / n);
          const f = Math.sin(a) > 0;
          const [px, py] = at(r, a);
          if (f !== front) {
            seg.push(px, py);
            flush();
            seg = [px, py];
            front = f;
          } else seg.push(px, py);
        }
        flush();
      }
      later(len > 0 ? 0.05 : 0, () => {
        const [px, py] = at(r, ph);
        // 나아가는 쪽 = 각이 줄어드는 쪽의 접선, 살짝 위로 틀어 솟구친다
        const [tx, ty] = rotBy(r[2] * Math.sin(ph), -r[3] * Math.cos(ph), r[4]);
        const L = Math.hypot(tx, ty) || 1;
        const h = Math.atan2(ty / L - 0.55, tx / L);
        const sp = near ? 46 : 18;
        bird(px, py, h, U * sc, 0.7 + 0.3 * depth, c, near, near ? 0.52 : 0.42, Math.cos(h) * sp, Math.sin(h) * sp - (near ? 44 : 16));
        if (near && bi === 0 && cf.shards > 0) later(0.05, () => shard(px, py + 4, sgn() * 16, 10, 5 * sc, c, bi + 1, 0.8));
      });
    });
  });
}

const DESTROY: Cfg = {
  A: 80, H: 148, th: -0.2, T: 1, down: true, stripes: 2, shards: 2, U: 30, ground: true,
  cuts: [[-28, -30, -0.62, 190, 0.09, 2.3, true], [30, -60, 0.42, 150, 0.135, 2, true], [-4, 6, -0.12, 200, 0.19, 2.1, true], [46, -24, -1.25, 130, 0.225, 1.8, true]],
  rings: [[0, -66, 74, 26, -0.22], [4, -104, 56, 19, 0.16]],
  birds: [[0, 2.0, 1.6, 0.1], [0, 4.0, 1.4, 0.13], [0, 0.55, 1.8, 0.2], [1, 1.5, 1.5, 0.23], [1, 3.4, 1.2, 0.3] ],
};
// 필살 꽃 — 완파 꼴을 덜어 쓴다(조각 한도 48 · 천지개벽 풀 94)
const BLOOM: Cfg = {
  ...DESTROY, down: false, stripes: 2, shards: 0, ground: false,
  cuts: [[-28, -30, -0.62, 190, 0.09, 2.3, false], [46, -24, -1.25, 130, 0.225, 1.8, false]],
  rings: DESTROY.rings,
  birds: [DESTROY.birds[0], DESTROY.birds[3]],
};
const FLOOR: Cfg = {
  A: 56, H: 88, th: -0.18, T: 0.65, down: true, stripes: 2, shards: 2, U: 19, ground: true,
  cuts: [[-18, -22, -0.55, 92, 0.08, 1.5, true], [22, -46, 0.5, 80, 0.13, 1.3, true]],
  rings: [[0, -40, 52, 16, -0.2], [2, -64, 40, 12, 0.15]],
  birds: [[0, 1.9, 1.6, 0.1], [0, 4.2, 1.3, 0.14], [1, 0.7, 1.4, 0.2]],
};
const HIT: Cfg = {
  A: 36, H: 54, th: -0.16, T: 0.4, down: false, stripes: 1, shards: 0, U: 15,
  cuts: [[-8, -20, -0.7, 58, 0.06, 1.5, false]],
  rings: [[0, -34, 30, 9, -0.2]],
  birds: [[0, 1.0, 0, 0.08]],
};

const HIT_LITE: Cfg = { ...HIT, cuts: [], rings: [], birds: [] };

/** 땅 겹 — 돔 양 발 밑 땅에 납작한 먹 자국(가로 : 세로 4 : 1 남짓), 깃 조각 하나가 떨어져 땅에서 끝난다. 땅이 멀면(높은 층) 건너뛴다 */
function groundLayer(x: number, cy: number, y: number, cf: Cfg, c: string): void {
  const gap = (VIEW.GROUND_Y - y) / WEAPON_FX.SIZE - (cy - y);
  if (gap > 70) return;
  const gy = y + 400; // put이 땅(610)으로 눌러 준다
  const fx = cf.A * Math.cos(cf.th);
  [-1, 1].forEach((s, i) => later((6 + 6 * i) / 60, () => line(x + s * fx - 13 * Math.max(0.7, cf.T), gy, x + s * fx + 13 * Math.max(0.7, cf.T), gy, 7 * Math.max(0.7, cf.T), '', {
    pr: 4, dry: 0.12, gr: 0.3, life: 0.95 + 0.1 * i, body: INK, hold: 1,
  })));
  later(0.2, () => put('leaf', x - cf.A * 0.8, cy - cf.H * 0.4, {
    vx: -6, vy: 18, g: 200, drag: 0.6, life: 1.4, size: 6 * Math.max(0.7, cf.T), rot: n01() * 6.28, spin: sgn() * 3, c1: liteOf(c), st: 3,
  }));
}

/** 한 장면 — 일섬 → 면 → 칼금 → 제비 떼. (x, y) = 친 자리(키우기 전 좌표) */
function scene(x: number, y: number, cf: Cfg, c: string, base: number, life: number): void {
  const cy = y + base;
  if (cf.down) bent([x - cf.A * 0.7, cy - cf.H * 0.95, x - cf.A * 0.1, cy - cf.H * 0.4, x + cf.A * 0.45, cy + 14 * cf.T], 2.8 * cf.T, '', { pr: 0, dry: 0.1, gr: 0.09, life: 0.17, fd: 0.3 });
  later(cf.down ? 3 / 60 : 0, () => moonFace(x, cy, cf, c, life));
  cf.cuts.forEach(([dx, dy, a, len, d, w, tip], i) => cutLine(x + dx, cy + dy, a, len, w, c, d, tip, i));
  flock(x, cy, cf, c, 1);
  if (cf.ground) groundLayer(x, cy, y, cf, c);
}

const zOf = (k: number, lo: number, per: number, hi: number): number => lo + per * Math.min(k, hi);

export const swallow: Recipe = {
  trail: { w: 12, dry: 0.35 },
  own: true,
  // 칼길 — 지나간 호를 가는 먹 활로 긋고 끝을 V로 가른다
  swing(fx, fy, w, life, c, turn, grow) {
    const p = moonPts(swingMoon(fx, fy, turn, grow), 8).map((q) => q + sgn() * 1.2);
    bent(p, w * 1.1, '', { pr: 3, dry: 0.4, gr: 0.12, life });
    later(1 / 60, () => bent(p.slice(8), w * 0.55, '', { body: c, pr: 1, dry: 0.25, gr: 0.12, life: life * 0.9 }));
    later(2 / 60, () => fork(p, w, c, life));
  },
  // 반 세기(필살 기본 판 표본)는 칼금 · 궤도 · 제비 없이 면만
  hit(x, y, k, c) {
    scene(x, y, k < 0.7 ? HIT_LITE : HIT, c, 16, 0.42);
  },
  floor(x, y, _k, c) {
    scene(x, y, FLOOR, c, 22, 0.5);
  },
  // 완파 — 먹 일섬 → 큰 초승달 면 → 칼금 다섯 → 제비 여섯이 궤도를 돌아 솟구친다
  destroy(x, y, _k, c) {
    scene(x, y, DESTROY, c, 30, 0.62);
  },
  whiff(x, y, c) {
    fly(x, y, UP + sgn() * 0.6, 20, 2, c, 0.34);
  },
  // 칼 기운 — 셋에 하나, 칼끝에서 작은 제비가 바깥 위로 빠져나간다
  aura(b, n, c) {
    if (n % 2) return;
    const [hx, , tx, ty] = b;
    const o = tx >= hx ? 1 : -1;
    fly(tx, ty, UP + o * (0.5 + 0.4 * n01()), 20 + 8 * n01(), 2.4, n % 4 ? c : INK, 0.45);
  },
  every: 0.12,
  tint: true,
  waza: {
    // 필살 큰 획을 따라 — 획 점마다 제비가 획을 스치며 번갈아 양쪽으로 빠져나간다
    along(pts, k, c, dur) {
      const n = Math.min(6, Math.max(2, Math.round(pathLen(pts) / 70))); // 한 마리 = 조각 넷 → 즉시 + later 24 안
      follow(pts, 0, dur, n, (x, y, a, _u, i) => fly(x, y, a + (i % 2 ? -0.6 : 0.6), 30 * k, 2.8 * k, c, 0.45));
    },
    // 마무리 — 완파 꼴을 작게(키우기 없이 불리니 scaled로)
    bloom(x, y, _ang, k, c) {
      scaled(x, y, zOf(k, 0.55, 0.3, 1.5), () => scene(x, y, BLOOM, c, 30, 0.62));
    },
  },
};
