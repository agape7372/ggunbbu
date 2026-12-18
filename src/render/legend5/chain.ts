// 쇠사슬 대검(점수 무기, 12-18 판 이펙트 화려하게) — 사슬 채찍: 고리 마디가 줄지어 S자로 뻗고(앞 3할에 다 뻗음) → 끝 마디가 튕기고 → 마디가 처져 떨어진다.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, VIEW } from '../../config';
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

/** 크기 — 콤보 단 √(1.5단에서 멈춤) */
const size = (base: number, k: number): number => base * Math.sqrt(Math.min(k, 1.5));
const fwd = (): number => (sgn() > 0 ? 0 : Math.PI);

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
  hit(x, y, k, c) {
    const d = sgn() > 0 ? 1 : -1;
    whip(x - d * 24, y + 4, -Math.PI / 2 + d * 0.75, size(90, k), 14, c, 0.42);
    later(0.2, () => falls(x, y, 2, 6, c));
  },
  floor(x, y, k, c) {
    const a = fwd();
    whip(x - Math.cos(a) * 50, y - 16, a - 0.2 * Math.cos(a), size(140, k), 16, c, 0.5);
    later(0.24, () => falls(x, y, 4, 7, c));
    put('dust', x, y + 6, { life: 0.42, size: 16, v: 10, c1: c, vx: sgn() * 14, vy: 36, drag: 1.2 });
  },
  // 완파 — 사슬 둘이 엇갈려 친다: 첫째는 옆으로 길게, 둘째는 0.08초 뒤 반대쪽에서 위로 감아 올린다. 둘째 박자에 고리가 비처럼 떨어진다
  destroy(x, y, k, c) {
    const a = fwd();
    const L = size(200, k);
    whip(x - Math.cos(a) * L * 0.45, y - 24, a - 0.15 * Math.cos(a), L, 20, c, 0.6);
    later(0.08, () => whip(x + Math.cos(a) * L * 0.3, y, Math.cos(a) > 0 ? -Math.PI + 0.42 : -0.42, L * 0.62, 16, c, 0.52));
    later(0.26, () => falls(x, y - 20, 7, 8, c));
    put('dust', x, y + 6, { life: 0.55, size: 26, v: 14, c1: INK, vx: sgn() * 14, vy: 46, drag: 1.2 });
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
    bloom(x, y, ang, k, c) {
      const L = size(200, k);
      whip(x - Math.cos(ang) * L * 0.4, y, ang, L, 12, c, 0.6);
      later(0.26, () => falls(x, y - 20, 6, 8, c));
    },
  },
};

void VIEW;
