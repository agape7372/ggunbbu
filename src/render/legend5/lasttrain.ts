// 막차 대검(점수 무기 · 야근 최고 기록 100만) 레시피 — 깔린 철로.
// bladeFx RECIPES가 이어 붙이기만 한다.
// 꼴: 나란한 먹 레일 두 줄이 그어지고 침목이 한 칸씩 다다닥 깔린다. 완파 땐 긴 철로 위로 속도 획 셋이 한쪽에서 지나간다.
// 다른 전설과 갈린다: 레미콘 = 제자리 나선 · 제비 = 가는 활 + V · 고압선 = 꺾인 선. 이쪽은 곧은 평행선과 가로 토막이다.
// 침목은 넷 이상(둘 셋이면 글자처럼 읽힌다) · 레일은 조금 기울인다.
// 문법(불변 13): 알파 지우기 금지(모양으로) · shadowBlur · 블룸 · 가운데 동그라미 별 · 아이콘 금지.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE } from '../../config';
import { bent, later, n01, sgn, type Recipe } from '../bladeFx';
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

/** 속도 획 — 철로를 따라 한쪽에서 지나가는 긴 가는 획(지나간 막차) */
function rush(x: number, y: number, len: number, ang: number, w: number, c: string, life = 0.34): void {
  const [ux, uy] = [Math.cos(ang), Math.sin(ang)];
  const p = [x - ux * len / 2, y - uy * len / 2, x + ux * len / 2, y + uy * len / 2];
  bent(p, w, '', { body: c, pr: 2, dry: 0.4, gr: 0.1, life });
}

const tilt = (): number => (sgn() > 0 ? 1 : -1) * (0.08 + 0.1 * n01());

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
    track(x, y, 36 * k, tilt(), 9 * k, 3, c);
  },
  // 층 깨기 — 철로 하나 + 위로 짧은 속도 획(작은 철로 둘을 겹치면 어지러운 격자로 읽혔다)
  floor(x, y, k, c) {
    const a = tilt();
    track(x, y, 56 * k, a, 12 * k, 3.6, c, 5);
    later(4 / 60, () => rush(x + sgn() * 8 * k, y - 18 * k, 48 * k, a, 2.4, c, 0.3));
  },
  // 완파 — 긴 철로가 깔리고 → 둘째 박자에 그 위로 속도 획 셋이 한쪽에서 지나간다
  destroy(x, y, k, c) {
    const a = tilt() * 0.6;
    track(x, y, 130 * k, a, 16 * k, 5, c, 8, 0.6);
    const side = sgn() > 0 ? 1 : -1;
    for (let i = 0; i < 3; i++) {
      later(0.14 + i * 0.04, () => rush(x + side * (40 - i * 30) * k, y - (22 + i * 9) * k, (90 - i * 18) * k, a, 3.2 - i * 0.6, i % 2 ? INK : c));
    }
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
    bloom(x, y, ang, k, c) {
      for (let i = 0; i < 3; i++) track(x, y - (i - 1) * 18 * k, (60 - Math.abs(i - 1) * 14) * k, ang + (i - 1) * 0.12, 10 * k, 3.2 * k, c, 4, 0.5, i / 60, true);
    },
  },
};
