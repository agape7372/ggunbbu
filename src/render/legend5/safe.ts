// 금고문 대검(점수 무기, 12-18 판 이펙트 화려하게) — 내리찍는 문짝: 넓은 비취 판이 위에서 2프레임에 내리꽂히고 → 빗장이 양옆으로 고르지 않은 박자로 철컥 튀어나오고 →
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
// 판 밑에서 쇳조각 · 먼지가 옆으로 튄다. 판은 버티다 위에서부터 깎이고, 빗장은 먼저 짧게 사그라든다.
// 다른 칼과 갈린다: 막차 = 긴 가로 레일 · 쇠사슬 = 가로 S 고리 줄 · 제비 = 가는 활. 이쪽은 굵은 세로 판 + 짧은 가로 빗장.
import { PALETTE } from '../../config';
import { bent, later, n01, put, sgn, vel, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPoint, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;
const TAU = Math.PI * 2;

/** 빗장 하나 — (x, y)에서 dir(±1) 쪽 가로로 L. 먹 토막 + 끝 밝은 짝 마개. 판 가장자리에서 미끄러져 나온다 */
function bolt(x: number, y: number, dir: number, L: number, w: number, c: string, life: number): void {
  bent([x, y, x + dir * L, y], w, '', { body: c, pr: 2, dry: 0.2, gr: 0.04, life });
  later(1 / 60, () => bent([x + dir * L * 0.78, y, x + dir * L * 1.06, y], w * 1.15, '', { body: liteOf(c), pr: 2, dry: 0.1, gr: 0.05, life: life * 0.8 }));
}

/** 쇳조각 — 각진 토막이 옆 · 아래로 튀어 땅에서 한 번 튄다 */
function shards(x: number, y: number, n: number, size: number, c: string): void {
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    put('pix', x + side * 6, y + sgn() * 4, {
      ...vel(side > 0 ? -0.5 + sgn() * 0.4 : Math.PI + 0.5 + sgn() * 0.4, 150 + 170 * n01()), g: 1100,
      life: 0.6 + n01() * 0.3, size: size * (0.7 + n01() * 0.6), v: 0.55, rot: n01() * TAU, spin: sgn() * 8, c1: i % 3 === 2 ? INK : i % 2 ? liteOf(c) : c, bounce: 1,
    });
  }
}

/**
 * 문짝 — 친 자리 (x, y) 위 H에서 내리꽂는 넓은 판(폭 W). 먹 판 위에 비취 몸이 한 프레임 늦게 겹치고, 한쪽 가장자리에 밝은 짝 날 선.
 * bolts = 빗장 수(양옆 번갈아, 위 → 아래, 간격 · 박자 고르지 않게). 판 밑에 가로 먹 받침 획이 찍힌다
 */
function door(x: number, y: number, H: number, W: number, bolts: number, c: string, life = 0.55): void {
  const top = y - H;
  const bot = y + H * 0.12;
  const lean = sgn() * W * 0.08;
  // 판 — 위에서 아래로 빨리(2프레임) 그어 버틴다. 먹 판이 조금 넓고 비취 몸이 그 안에
  bent([x + lean, top, x, bot], W, '', { pr: 2, dry: 0.18, gr: 0.05, life: life * 0.8, fd: 0.55, fe: 2 });
  later(1 / 60, () => bent([x + lean, top + W * 0.2, x, bot - 2], W * 0.74, '', { body: c, pr: 2, dry: 0.22, gr: 0.06, life, fd: 0.55, fe: 2 }));
  later(2 / 60, () => bent([x + lean + W * 0.3, top + W * 0.3, x + W * 0.3, bot - W * 0.2], Math.max(2, W * 0.12), '', { body: liteOf(c), pr: 2, dry: 0.2, gr: 0.08, life: life * 0.85 }));
  // 받침 — 판이 닿은 자리에 가로 먹 획(내리찍은 무게)
  later(2 / 60, () => bent([x - W * 1.3, bot + 2, x + W * 1.3, bot + 4], Math.max(3, W * 0.22), '', { pr: 3, dry: 0.5, gr: 0.08, life: life * 0.6 }));
  // 빗장 — 판 가장자리에서 양옆 번갈아, 박자 · 자리 · 길이가 제각각
  const t0 = 3 / 60;
  for (let i = 0; i < bolts; i++) {
    const dir = i % 2 ? -1 : 1;
    const u = (i + 0.5 + 0.35 * sgn()) / bolts;
    const yy = top + W * 0.4 + (bot - top - W * 0.6) * u;
    const L = W * (0.75 + 0.45 * n01());
    later(t0 + (i * 0.6 + 0.4 * n01()) / 60 * 2, () => bolt(x + dir * W * 0.42, yy, dir, L, Math.max(3, W * 0.2), i % 3 === 1 ? INK : c, life * (0.55 + 0.25 * n01())));
  }
}

const size = (base: number, k: number): number => base * Math.sqrt(Math.min(k, 1.5));

export const safe: Recipe = {
  trail: { w: 15, dry: 0.12 },
  own: true,
  // 칼길 — 지나간 호를 따라 빗장 토막이 호에 가로질러 박힌다(넷, 칼끝 쪽이 길다)
  swing(fx, fy, w, life, c, turn, grow) {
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
  hit(x, y, k, c) {
    door(x, y, size(60, k), 22, 1, c, 0.4);
    later(0.04, () => shards(x, y + 6, 1, 5, c));
  },
  floor(x, y, k, c) {
    door(x, y, size(90, k), 26, 4, c, 0.38);
    later(0.04, () => shards(x, y + 10, 4, 6, c));
    put('dust', x, y + 12, { life: 0.42, size: 16, v: 10, c1: c, vx: sgn() * 14, vy: 30, drag: 1.2 });
  },
  // 완파 — 큰 문짝 + 빗장 여섯 → 둘째 박자에 옆에 작은 문짝 하나 더(반대쪽으로 기운다) → 쇳조각 · 먼지
  destroy(x, y, k, c) {
    const H = size(118, k);
    door(x, y, H, 40, 6, c, 0.42);
    const s = sgn() > 0 ? 1 : -1;
    later(0.14, () => door(x + s * 64, y + 6, H * 0.55, 24, 3, c, 0.46));
    later(0.05, () => shards(x, y + 14, 7, 7, c));
    put('dust', x, y + 14, { life: 0.55, size: 28, v: 14, c1: INK, vx: sgn() * 14, vy: 40, drag: 1.2 });
  },
  whiff(x, y, c) {
    bolt(x - 8, y, 1, 18, 4, c, 0.26);
  },
  waza: {
    // 필살 큰 획을 따라 — 획에 가로질러 빗장이 박히고, 둘에 하나 작은 쇳조각
    along(pts, k, c, dur) {
      const n = Math.min(6, Math.max(2, Math.round(pathLen(pts) / 70)));
      const q = Math.sqrt(k);
      follow(pts, 0, dur, n, (x, y, ang, _u, i) => {
        const a = ang + Math.PI / 2;
        const L = (14 + 8 * (i % 2)) * q;
        bent([x - Math.cos(a) * L, y - Math.sin(a) * L, x + Math.cos(a) * L, y + Math.sin(a) * L], 5 * q, '', { body: i % 3 === 2 ? liteOf(c) : c, pr: 2, dry: 0.2, gr: 0.05, life: 0.42 });
        if (i % 2) later(0.05, () => shards(x, y, 2, 5 * q, c));
      });
    },
    bloom(x, y, _ang, k, c) {
      door(x, y, size(150, k), 46, 6, c, 0.62);
      later(0.05, () => shards(x, y + 14, 6, 7, c));
    },
  },
};
