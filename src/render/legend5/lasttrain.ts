// 막차 대검(점수 무기 · 야근 최고 기록 100만) 레시피 — 깔린 철로.
// bladeFx RECIPES가 이어 붙이기만 한다.
// 꼴: 나란한 먹 레일 두 줄이 그어지고 침목이 한 칸씩 다다닥 깔린다. 완파 땐 긴 철로 위로 속도 획 셋이 한쪽에서 지나간다.
// 다른 전설과 갈린다: 레미콘 = 제자리 나선 · 제비 = 가는 활 + V · 고압선 = 꺾인 선. 이쪽은 곧은 평행선과 가로 토막이다.
// 침목은 넷 이상(둘 셋이면 글자처럼 읽힌다) · 레일은 조금 기울인다.
// 문법(불변 13): 알파 지우기 금지(모양으로) · shadowBlur · 블룸 · 가운데 동그라미 별 · 아이콘 금지.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE } from '../../config';
import { bent, later, n01, put, sgn, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPts, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;

/** 철로 한 토막 — 가운데 (x, y) · 길이 len · 기울기 ang · 레일 사이 gap. 레일 둘 → 침목 ties개가 앞에서부터 한 칸씩.
 *  thin = 레일을 색 한 번만(먹 밑칠 없이) — 필살 획처럼 여럿 깔 때 조각을 아낀다 */
function track(x: number, y: number, len: number, ang: number, gap: number, w: number, c: string, ties = 4, life = 0.4, delay = 0, thin = false): void {
  later(delay, () => {
    const [ux, uy] = [Math.cos(ang), Math.sin(ang)];
    const [nx, ny] = [-uy, ux];
    const h = len / 2;
    for (const s of [-1, 1]) {
      const ox = nx * s * gap / 2;
      const oy = ny * s * gap / 2;
      const p = [x - ux * h + ox, y - uy * h + oy, x + ux * h + ox, y + uy * h + oy];
      if (thin) { bent(p, w, '', { body: s > 0 ? c : INK, pr: 2, dry: 0.3, gr: 0.12, life }); continue; }
      bent(p, w, '', { pr: 3, dry: 0.3, gr: 0.12, life });
      later(1 / 60, () => bent(p, w * 0.6, '', { body: s > 0 ? c : liteOf(c), pr: 1, dry: 0.25, gr: 0.12, life: life * 0.9 }));
    }
    const t = gap * 0.75; // 침목은 레일 밖으로 조금 나온다
    for (let i = 0; i < ties; i++) {
      const u = (i + 0.5) / ties - 0.5;
      const cx = x + ux * len * u;
      const cy = y + uy * len * u;
      later((i + 1) / 60, () => bent([cx - nx * t, cy - ny * t, cx + nx * t, cy + ny * t], Math.max(1.5, w * 0.8), '', { body: i % 2 ? c : INK, pr: 1, dry: 0.2, gr: 0.12, life: life * 0.85 }));
    }
  });
}

const tilt = (): number => (sgn() > 0 ? 1 : -1) * (0.05 + 0.08 * n01());

const LAMP = PALETTE.YELLOW_DEEP;

function rails(x: number, y: number, len: number, ang: number, gap: number, w: number, c: string, life: number, ties = true): void {
  const [ux, uy] = [Math.cos(ang), Math.sin(ang)];
  const [nx, ny] = [-uy, ux];
  for (const s of [-1, 1]) {
    const ox = nx * s * gap / 2, oy = ny * s * gap / 2;
    bent([x - ux * len / 2 + ox, y - uy * len / 2 + oy, x + ux * len / 2 + ox, y + uy * len / 2 + oy], w, '', { body: s > 0 ? c : INK, pr: 2, dry: 0.3, gr: 0.05, life });
  }
  // 침목 — 간격을 고르지 않게(고른 간격 = 기계)
  const us = [0.08, 0.2, 0.29, 0.45, 0.58, 0.66, 0.81, 0.93];
  if (ties) us.forEach((u, i) => {
    const cx = x + ux * len * (u - 0.5), cy = y + uy * len * (u - 0.5);
    const t = gap * 0.8;
    later(i / 120, () => bent([cx - nx * t, cy - ny * t, cx + nx * t, cy + ny * t], Math.max(1.5, w * 0.8), '', { body: i % 3 === 1 ? c : INK, pr: 1, dry: 0.2, gr: 0.08, life: life * 0.8 }));
  });
}

/** 불티 — 바퀴 자리에서 뒤쪽 위로 짧게 튀어 떨어진다 */
function sparks(x: number, y: number, back: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = back + (n01() - 0.5) * 0.9 - 0.35 * Math.cos(back);
    put('pix', x + sgn() * 6, y, { vx: Math.cos(a) * (180 + 160 * n01()), vy: -80 - 140 * n01(), g: 900, life: 0.3 + 0.25 * n01(), size: 2.6 + 1.6 * n01(), v: 0.4, rot: n01() * 6.28, spin: sgn() * 9, c1: i % 3 ? LAMP : INK, bounce: 1 });
  }
}

/**
 * 막차 — (x, y)를 지나는 각 ang의 긴 띠. 한쪽 밖(-dir)에서 들어와 반대쪽 끝까지 2프레임에 그어진다.
 * 띠는 아래 몸(먹 굵게) · 위 몸(청회) · 창 줄(밝은 짝, 띄엄띄엄) 세 겹. 앞머리에 굵은 먹 코 + 노랑 앞등
 */
function train(x: number, y: number, L: number, H: number, ang: number, c: string, life = 0.5, full = true): void {
  const dir = sgn() > 0 ? 1 : -1;
  const [ux, uy] = [Math.cos(ang) * dir, Math.sin(ang) * dir];
  const [nx, ny] = [uy, -ux];
  const up = ny > 0 ? -1 : 1; // 위쪽 법선
  const P = (u: number, h = 0): [number, number] => [x + ux * L * (u - 0.72) + nx * h * up, y + uy * L * (u - 0.72) + ny * h * up]; // 앞머리가 친 자리 바로 앞(몸은 지나온 쪽)
  const seg = (u0: number, u1: number, h: number): number[] => [...P(u0, h), ...P((u0 + u1) / 2, h), ...P(u1, h)];
  // 레일 먼저
  rails(...P(0.5, -H * 0.15), L * 1.05, ang, H * 0.32, Math.max(2, H * 0.12), c, life * 0.9, full);
  later(2 / 60, () => {
    bent(seg(0, 1, H * 0.08), H * 0.3, '', { pr: 2, dry: 0.35, gr: 0.05, life: life * 0.85, fd: 0.55 });
    later(1 / 60, () => bent(seg(0.06, 0.97, H * 0.5), H * 0.5, '', { body: c, pr: 2, dry: 0.3, gr: 0.06, life, fd: 0.6 }));
    // 창 줄 — 띄엄띄엄 넷(칸마다 길이가 다르다)
    // full = false(타격 · 필살 곁 획) — 침목 · 불티 · 창 둘을 뺀 가벼운 판(필살 한 박 조각 한도)
    (full ? [[0.14, 0.26], [0.33, 0.41], [0.5, 0.66], [0.72, 0.8]] : [[0.3, 0.45], [0.6, 0.78]]).forEach(([a, b], i) => later((2 + i) / 120, () =>
      bent(seg(a, b, H * 0.52), Math.max(2.5, H * 0.2), '', { body: liteOf(c), pr: 1, dry: 0.15, gr: 0.08, life: life * (0.6 + 0.1 * i) })));
    // 앞머리 — 굵은 코 + 앞등
    later(2 / 60, () => {
      const [hx, hy] = P(1, H * 0.35);
      bent([hx - ux * H * 0.5, hy - uy * H * 0.5, hx + ux * H * 0.2, hy + uy * H * 0.2], H * 0.8, '', { pr: 5, dry: 0.2, gr: 0.08, life: life * 0.95 });
      const [lx, ly] = P(1.02, H * 0.42);
      bent([lx, ly, lx + ux * H * 1.8, ly + uy * H * 1.8], Math.max(3.5, H * 0.3), '', { body: LAMP, pr: 1, dry: 0.1, gr: 0.08, life: life * 0.55 });
      if (full) sparks(...P(0.88, -H * 0.05), Math.atan2(-uy, -ux), 5);
    });
  });
}

export const lasttrain: Recipe = {
  trail: { w: 12, dry: 0.3 },
  own: true,
  // 칼길 — 지나간 호를 먹으로 긋고, 칼끝 자리에 짧은 철로가 한 번 깔린다
  swing(fx, fy, w, life, c, turn, grow) {
    const p = moonPts(swingMoon(fx, fy, turn, grow), 8).map((q) => q + sgn() * 1.2);
    bent(p, w * 1.2, '', { pr: 3, dry: 0.35, gr: 0.12, life });
    later(1 / 60, () => bent(p.slice(8), w * 0.6, '', { body: c, pr: 1, dry: 0.25, gr: 0.12, life: life * 0.9 }));
    const L = p.length;
    later(2 / 60, () => track(p[L - 2], p[L - 1], 18 + w * 2, tilt(), 6, Math.max(1.5, w * 0.4), c, 4, life));
  },
  hit(x, y, k, c) {
    const q = Math.sqrt(Math.min(k, 1.5));
    train(x, y - 28 * q, 90 * q, 14 * q, tilt(), c, 0.34, false);
  },
  floor(x, y, k, c) {
    const q = Math.sqrt(Math.min(k, 1.5));
    train(x, y - 34 * q, 160 * q, 22 * q, tilt(), c, 0.46);
  },
  // 완파 — 화면을 가로지르는 긴 막차 → 둘째 박자에 위로 가는 속도 획 둘
  destroy(x, y, k, c) {
    const q = Math.sqrt(Math.min(k, 1.5));
    const a = tilt();
    train(x, y - 50 * q, 200 * q, 30 * q, a, c, 0.6);
    for (let i = 0; i < 2; i++) later(0.16 + i * 0.05, () => {
      const L = (120 - i * 40) * q, yy = y - (70 + i * 14) * q, xx = x + sgn() * 30;
      bent([xx - Math.cos(a) * L / 2, yy - Math.sin(a) * L / 2, xx + Math.cos(a) * L / 2, yy + Math.sin(a) * L / 2], 3 - i, '', { body: i ? INK : c, pr: 2, dry: 0.4, gr: 0.06, life: 0.3 });
    });
  },
  whiff(x, y, c) {
    track(x, y, 18, tilt(), 5, 1.8, c, 4, 0.32);
  },
  // 칼 기운 — 둘에 하나, 칼끝에서 침목 한 토막
  aura(b, n, c) {
    if (n % 2) return;
    const [, , tx, ty] = b;
    const t = 5 + 2 * n01();
    bent([tx - t, ty, tx + t, ty], 2, '', { body: n % 4 ? c : INK, pr: 1, dry: 0.25, gr: 0.12, life: 0.4 });
  },
  every: 0.12,
  tint: true,
  waza: {
    // 필살 큰 획을 따라 — 획 방향으로 철로 토막이 이어 깔린다
    along(pts, k, c, dur) {
      // 한 토막 = 레일 둘 + 침목 넷 = 조각 여섯 → 넷까지(한 번 부름당 24)
      const n = Math.min(4, Math.max(2, Math.round(pathLen(pts) / 80)));
      follow(pts, 0, dur, n, (x, y, a, _u, i) => track(x, y, (40 + (i % 2) * 10) * k, a, 9 * k, 3 * k, c, 4, 0.45, 0, true));
    },
    bloom(x, y, _ang, k, c) {
      const q = Math.sqrt(Math.min(k, 1.5));
      train(x, y - 20 * q, 220 * q, 30 * q, tilt(), c, 0.58);
    },
  },
};
