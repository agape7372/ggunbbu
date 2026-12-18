// 제비 대검(점수 무기 · 아케이드 최고 기록 100만) 레시피 — 낮게 내리꽂혔다 솟는 제비 길.
// bladeFx RECIPES가 이어 붙이기만 한다.
// 꼴: 가는 활 획 하나가 처음 7할에서 한 번 꺾였다 솟고(먹 머리 → 남색), 끝에서 두 바늘로 갈라진다(제비 꼬리 V · 밝은 짝 끝).
// 다른 전설과 갈린다: 불새 = 위로 큰 면 · 해일 = 옆 큰 면 · 고압선 = 꺾인 선 · 고드름 = 덩이 · 그림자 = 땅에서 솟는 촉수.
// 이쪽은 공중을 가로지르는 가는 활 선 여럿이고, 끝이 늘 V로 갈라진다.
// 문법(불변 13): 알파 지우기 금지(모양으로) · shadowBlur · 블룸 · 가운데 동그라미 별 · 아이콘 금지.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, VIEW } from '../../config';
import { bent, later, n01, sgn, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPts, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;
const UP = -Math.PI / 2;

/** 제비 길 — (x, y)에서 ang 쪽으로 len. 처음 7할은 dip만큼 한쪽으로 꺾였다 펴진다(side ±1). 점 n+1개 */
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

/** 꼬리 V — 길 끝에서 나아가던 쪽으로 두 바늘이 벌어진다 */
function fork(pts: readonly number[], w: number, c: string, life: number): void {
  const L = pts.length;
  const [x, y] = [pts[L - 2], pts[L - 1]];
  const a = Math.atan2(y - pts[L - 3], x - pts[L - 4]);
  const l = 7 + w * 3;
  for (const s of [-1, 1]) {
    const b = a + s * 0.34;
    bent([x, y, x + Math.cos(b) * l * 0.55, y + Math.sin(b) * l * 0.55, x + Math.cos(b + s * 0.08) * l, y + Math.sin(b + s * 0.08) * l],
      Math.max(1, w * 0.45), '', { body: s > 0 ? c : liteOf(c), pr: 1, dry: 0.2, gr: 0.12, life });
  }
}

/** 제비 한 마리 — 먹 길 위에 남색 몸이 겹치고 끝이 V로 갈라진다 */
function fly(x: number, y: number, ang: number, len: number, w: number, c: string, life = 0.42, delay = 0): void {
  later(delay, () => {
    const side = sgn() > 0 ? 1 : -1;
    const p = swoop(x, y, ang, len, len * (0.14 + 0.08 * n01()), side);
    bent(p, w, '', { pr: 3, dry: 0.3, gr: 0.12, life });
    const h = Math.floor(p.length / 8) * 2; // 등은 앞 4분의 1부터 시그니처 색
    later(1 / 60, () => bent(p.slice(h), w * 0.8, '', { body: c, pr: 1, dry: 0.25, gr: 0.12, life: life * 0.9 }));
    later(2 / 60, () => fork(p, w, c, life * 0.85));
  });
}

/** 부채 — 위쪽 반원 안에서 n마리가 서로 다른 각도 · 길이로 */
function flock(x: number, y: number, n: number, len: number, w: number, c: string, spread = 1.3): void {
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    fly(x + sgn() * 4, y, UP + (u - 0.5) * 2 * spread + sgn() * 0.12, len * (0.75 + 0.5 * n01()), w, c, 0.4 + 0.1 * n01(), (i % 3) / 60);
  }
}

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
  hit(x, y, k, c) {
    flock(x, y, 2, 40 * k, 3.6, c, 0.9);
  },
  floor(x, y, k, c) {
    flock(x, y, 3, 52 * k, 4.2, c, 1.1);
  },
  // 완파 — 땅 위를 낮게 가로지르는 긴 제비 하나 → 둘째 박자에 위로 흩어지는 무리
  destroy(x, y, k, c) {
    const gy = Math.min(y + 6, VIEW.GROUND_Y - 6);
    fly(x - 70 * k, gy, -0.08, 160 * k, 6, c, 0.6);
    flock(x, y, 3, 62 * k, 4.6, c, 1.25);
    later(0.12, () => flock(x, y - 30 * k, 2, 70 * k, 3.6, c, 0.8));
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
    bloom(x, y, ang, k, c) {
      for (let i = 0; i < 4; i++) fly(x, y, ang + (i - 1.5) * 0.45, (50 + 14 * n01()) * k, 3.2 * k, c, 0.5, (i % 2) / 60);
    },
  },
};
