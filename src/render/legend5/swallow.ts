// 제비 대검(점수 무기 · 아케이드 최고 기록 100만) 레시피 — 낮게 내리꽂혔다 솟는 제비 길.
// bladeFx RECIPES가 이어 붙이기만 한다.
// 꼴: 가는 활 획 하나가 처음 7할에서 한 번 꺾였다 솟고(먹 머리 → 남색), 끝에서 두 바늘로 갈라진다(제비 꼬리 V · 밝은 짝 끝).
// 다른 전설과 갈린다: 불새 = 위로 큰 면 · 해일 = 옆 큰 면 · 고압선 = 꺾인 선 · 고드름 = 덩이 · 그림자 = 땅에서 솟는 촉수.
// 이쪽은 공중을 가로지르는 가는 활 선 여럿이고, 끝이 늘 V로 갈라진다.
// 문법(불변 13): 알파 지우기 금지(모양으로) · shadowBlur · 블룸 · 가운데 동그라미 별 · 아이콘 금지.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, VIEW } from '../../config';
import { bent, later, n01, put, sgn, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPts, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;
const UP = -Math.PI / 2;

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

/** 깃 조각 — 남빛 · 밝은 짝 조각이 좌우로 흔들리며 천천히 떨어진다 */
function feathers(x: number, y: number, n: number, q: number, c: string): void {
  for (let i = 0; i < n; i++) {
    later((i * 0.7 + n01()) / 60 * 3, () => put('leaf', x + sgn() * 40 * q, y + sgn() * 20 * q, {
      vx: sgn() * 30, vy: 20 + 30 * n01(), g: 60, drag: 1.2, life: 0.8 + 0.5 * n01(), size: (3.4 + 2 * n01()) * q, rot: n01() * 6.28, spin: sgn() * 3,
      c1: i % 3 === 2 ? INK : i % 2 ? liteOf(c) : c, st: 3,
    }));
  }
}

/**
 * 급강하 — 친 자리 (x, y) 둘레로 폭 W · 깊이 D의 U(한쪽 높은 데서 시작 · 밑이 친 자리보다 조금 아래 · 반대쪽은 덜 높게 솟음).
 * 먹 굵은 머리 → 남빛 몸 → 밝은 짝 빛줄, 끝에서 긴 꼬리. 몸은 버티다(앞 3할에 다 그어 · fd 늦게) 꼬리부터 깎인다
 */
function dive(x: number, y: number, W: number, D: number, w: number, c: string, life = 0.55): void {
  const s = sgn() > 0 ? 1 : -1;
  const gy = Math.min(y + D * 0.18, VIEW.GROUND_Y - 8);
  const pts: number[] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const px = x + s * W * (u - 0.45);
    // 왼쪽 높이 D, 밑 gy, 오른쪽 높이 0.7D — 밑은 앞 4할 자리(내리꽂고 길게 솟는다)
    const dip = u < 0.42 ? ((0.42 - u) / 0.42) ** 2 : ((u - 0.42) / 0.58) ** 2 * 0.72; // 밑이 둥근 U(뾰족하면 체크 표시로 읽혔다)
    pts.push(px, gy - D * dip);
  }
  bent(pts, w, '', { pr: 0, dry: 0.4, gr: 0.08, life: life * 0.7, fd: 0.5 });
  later(1 / 60, () => bent(pts.slice(2), w * 0.78, '', { body: c, pr: 0, dry: 0.3, gr: 0.09, life, fd: 0.55 }));
  later(2 / 60, () => bent(pts.slice(10), Math.max(1.5, w * 0.22), '', { body: liteOf(c), pr: 1, dry: 0.15, gr: 0.1, life: life * 0.85, fd: 0.5 }));
  later(4 / 60, () => fork(pts, w * 0.9, c, life * 0.8, 1.6));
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
    dive(x, y, 90 * Math.sqrt(k), 40 * Math.sqrt(k), 7, c, 0.4);
  },
  floor(x, y, k, c) {
    const q = Math.sqrt(Math.min(k, 1.5));
    dive(x, y, 150 * q, 70 * q, 11, c, 0.5);
    later(0.12, () => { for (let i = 0; i < 2; i++) fly(x + sgn() * 10, y - 20, UP + (i - 0.5) * 1.4 + sgn() * 0.15, 46 * q, 4, c, 0.42, i / 60); });
    feathers(x, y - 30, 3, q, c);
  },
  // 완파 — 화면을 가르는 큰 급강하 → 둘째 박자에 작은 제비 넷이 위로 흩어지고 → 깃 조각이 내려앉는다
  destroy(x, y, k, c) {
    const q = Math.sqrt(Math.min(k, 1.5));
    dive(x, y, 215 * q, 110 * q, 17, c, 0.6);
    later(0.13, () => { for (let i = 0; i < 4; i++) fly(x + sgn() * 16, y - 30 * q, UP + (i - 1.5) * 0.55 + sgn() * 0.12, (52 + 16 * n01()) * q, 4.4, c, 0.45, (i % 3) / 60); });
    feathers(x, y - 50 * q, 6, q, c);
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
      const q = Math.sqrt(Math.min(k, 1.5));
      dive(x, y, 230 * q, 120 * q, 16, c, 0.6);
      later(0.13, () => { for (let i = 0; i < 3; i++) fly(x, y - 20, ang + (i - 1) * 0.5, 50 * q, 4, c, 0.45, i / 60); });
    },
  },
};
