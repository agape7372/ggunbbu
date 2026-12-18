// 레미콘 대검(점수 무기 · 아케이드 최고 기록 150만) 레시피 — 도는 통.
// bladeFx RECIPES가 이어 붙이기만 한다.
// 꼴: 납작한 타원으로 눌린 나선 획(먹 머리 → 자홍 몸 → 밝은 짝 끝). 완파 땐 위에서 굵은 띠가 쏟아져 땅에 퍼진다.
// 다른 전설과 갈린다: 불새 = 위로 큰 면 · 해일 = 옆 큰 면 · 고압선 = 꺾인 선 · 고드름 = 덩이 · 그림자 = 땅 촉수 · 제비 = 가는 활 + V.
// 이쪽은 제자리에서 감기는 나선이다.
// 문법(불변 13): 알파 지우기 금지(모양으로) · shadowBlur · 블룸 · 가운데 동그라미 별 · 아이콘 금지.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, VIEW } from '../../config';
import { bent, drops, later, n01, sgn, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPts, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;

function spiral(x: number, y: number, r: number, turns: number, a0: number, dir: number, squash = 0.5, n = Math.max(10, Math.round(turns * 16))): number[] {
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = a0 + dir * u * turns * Math.PI * 2;
    const rad = r * (0.2 + 0.8 * u);
    pts.push(x + Math.cos(a) * rad, y + Math.sin(a) * rad * squash);
  }
  return pts;
}

/** 통 하나 — 먹 나선 위에 자홍 몸이 겹치고 끝 한 토막은 밝은 짝 */
function coil(x: number, y: number, r: number, turns: number, w: number, c: string, life = 0.42, delay = 0): void {
  later(delay, () => {
    const p = spiral(x, y, r, turns, n01() * Math.PI * 2, sgn() > 0 ? 1 : -1);
    bent(p, w, '', { pr: 3, dry: 0.3, gr: 0.12, life });
    const h = Math.floor(p.length / 12) * 2; // 몸은 6분의 1부터(큰 통에서도 색이 보이게)
    later(1 / 60, () => bent(p.slice(h), w * 0.8, '', { body: c, pr: 1, dry: 0.25, gr: 0.12, life: life * 0.9 }));
    const t = p.length - 8;
    later(2 / 60, () => bent(p.slice(t), Math.max(1, w * 0.5), '', { body: liteOf(c), pr: 1, dry: 0.2, gr: 0.12, life: life * 0.8 }));
  });
}

/** 쏟아짐 — 위에서 땅까지 흔들리는 굵은 띠 → 땅에서 양옆으로 퍼지는 웅덩이 획 → 반죽 방울 */
function pour(x: number, top: number, w: number, c: string, life = 0.6): void {
  const gy = VIEW.GROUND_Y - 4;
  const pts: number[] = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push(x + Math.sin(u * Math.PI * 2.2) * 7 * (1 - u), top + (gy - top) * u);
  }
  bent(pts, w, '', { pr: 3, dry: 0.35, gr: 0.1, life: life * 0.8 });
  later(1 / 60, () => bent(pts.slice(2), w * 0.72, '', { body: c, pr: 3, dry: 0.25, gr: 0.1, life }));
  later(4 / 60, () => {
    for (const s of [-1, 1]) {
      const L = 34 + 14 * n01();
      bent([x, gy, x + s * L * 0.5, gy - 3, x + s * L, gy], Math.max(2, w * 0.7), '', { body: s > 0 ? c : liteOf(c), pr: 3, dry: 0.25, gr: 0.12, life: life * 0.9 });
    }
    drops(x, gy - 6, 6, -Math.PI * 0.95, -Math.PI * 0.05, 140, 260, 3.6, c, 1000, true);
  });
}

/** 굵은 통 — 먹 나선(넓게) 위에 자홍 몸 · 밝은 짝 줄무늬. 바깥 끝이 가장 굵게 버틴다 */
function drum(x: number, y: number, r: number, turns: number, w: number, c: string, life = 0.5, delay = 0): void {
  later(delay, () => {
    const dir = sgn() > 0 ? 1 : -1;
    const p = spiral(x, y, r, turns, n01() * Math.PI * 2, dir, 0.46);
    bent(p, w * 0.55, '', { pr: 3, dry: 0.45, gr: 0.09, life: life * 0.6, fd: 0.5 });
    const h = Math.floor(p.length / 10) * 2;
    later(1 / 60, () => bent(p.slice(h), w, '', { body: c, pr: 3, dry: 0.28, gr: 0.1, life, fd: 0.55 }));
    const t = Math.floor(p.length * 0.55 / 2) * 2;
    later(2 / 60, () => bent(p.slice(t), Math.max(1.5, w * 0.28), '', { body: liteOf(c), pr: 1, dry: 0.15, gr: 0.1, life: life * 0.85, fd: 0.5 }));
  });
}

export const mixer: Recipe = {
  trail: { w: 13, dry: 0.3 },
  own: true,
  // 칼길 — 지나간 호를 먹으로 긋고, 칼끝 자리에 작은 통이 한 번 감긴다
  swing(fx, fy, w, life, c, turn, grow) {
    const p = moonPts(swingMoon(fx, fy, turn, grow), 8).map((q) => q + sgn() * 1.2);
    bent(p, w * 1.2, '', { pr: 3, dry: 0.35, gr: 0.12, life });
    later(1 / 60, () => bent(p.slice(8), w * 0.6, '', { body: c, pr: 1, dry: 0.25, gr: 0.12, life: life * 0.9 }));
    const L = p.length;
    later(2 / 60, () => coil(p[L - 2], p[L - 1], 9 + w, 1.1, Math.max(1.5, w * 0.5), c, life));
  },
  hit(x, y, k, c) {
    drum(x, y, 24 * Math.sqrt(k), 1.3, 7, c, 0.42);
    later(0.06, () => drops(x, y, 3, -Math.PI * 0.9, -Math.PI * 0.1, 110, 200, 2.6, c, 1000, true));
  },
  floor(x, y, k, c) {
    const q = Math.sqrt(Math.min(k, 1.5));
    drum(x, y - 6, 44 * q, 1.2, 11, c, 0.5);
    later(0.08, () => drops(x, y, 5, -Math.PI * 0.95, -Math.PI * 0.05, 140, 240, 3.2, c, 1000, true));
  },
  // 완파 — 큰 통이 감기고 → 0.12초 통 옆으로 쏟아지고 → 0.2초 반대쪽 작은 통 하나 더
  destroy(x, y, k, c) {
    const q = Math.sqrt(Math.min(k, 1.5));
    drum(x, y - 20 * q, 82 * q, 1.25, 18, c, 0.62);
    const side = sgn() > 0 ? 1 : -1;
    later(0.12, () => pour(x + side * 48 * q, y - 40 * q, 13, c));
    later(0.2, () => drum(x - side * 56 * q, y - 64 * q, 30 * q, 1.3, 8, c, 0.46));
  },
  whiff(x, y, c) {
    coil(x, y, 8, 1, 2, c, 0.34);
  },
  // 칼 기운 — 둘에 하나, 칼끝에서 작은 통이 감긴다
  aura(b, n, c) {
    if (n % 2) return;
    const [, , tx, ty] = b;
    coil(tx, ty, 7 + 3 * n01(), 1, 2.2, n % 4 ? c : INK, 0.45);
  },
  every: 0.12,
  tint: true,
  waza: {
    // 필살 큰 획을 따라 — 획 점마다 통이 감긴다(한 통 = 조각 셋 → 즉시 + later 24 안)
    along(pts, k, c, dur) {
      const n = Math.min(7, Math.max(2, Math.round(pathLen(pts) / 70)));
      follow(pts, 0, dur, n, (x, y, _a, _u, i) => coil(x, y, (12 + (i % 2) * 6) * k, 1.2, 3 * k, c, 0.45));
    },
    bloom(x, y, _ang, k, c) {
      const q = Math.sqrt(Math.min(k, 1.5));
      drum(x, y, 76 * q, 1.25, 16, c, 0.6);
      later(0.12, () => drops(x, y, 6, -Math.PI * 0.95, -Math.PI * 0.05, 160, 280, 3.6, c, 1000, true));
    },
  },
};
