// 레미콘 대검(점수 무기) 레시피 — 반죽 한 삽이 치솟았다 제 무게에 꺾여 넘어간다. 굵은 먹 획 하나 + 등 쪽 자홍 한 줄 + 꺾인 배에서 늘어지는 줄기.
// 드럼은 완파 넘김 그림에만 나온다 — 타격마다 드럼 소품을 그리면 분홍 덩어리로 읽힌다.
// 완파(원본 = scripts/flip) · 필살(블렌더)은 넘김 그림(render/flipFx)이 맡는다. 여기 destroy · waza는 그림을 못 불러온 판의 대신이라 층 깨기 꼴을 키우기만 한다.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, WEAPON_FX } from '../../config';
import { bent, drops, later, n01, put, scaled, leanSide, type Recipe } from '../bladeFx';
import { curve, follow, moonPts, pathLen, swingMoon, type P } from './geom';

const INK = PALETTE.INK;

/** 치솟았다 넘어가는 길(친 자리 기준) */
const HEAVE: readonly P[] = [[-40, 24], [-32, 2], [-18, -26], [2, -46], [24, -48], [40, -32]];

/** 반죽 한 삽 — d = 넘어가는 쪽, drips = 늘어지는 줄기 수. 땅 가까운 획에 아래로 속도(vy > 0)를 주면 수명이 잘린다 */
function slop(x: number, y: number, z: number, d: number, c: string, life: number, drips: number): void {
  const p = curve(HEAVE, x, y, d, z);
  bent(p, 20 * z, '', { pr: 3, dry: 0.06, gr: 0.17, ge: 0.7, fd: 0.38, fe: 1.3, life, vy: -6 });
  const back = p.slice(14, 46).map((q, i) => q - (i % 2 ? 7 * z : 2 * d * z)); // 등 쪽으로 비킨 색 줄
  later(2 / 60, () => bent(back, 3.4 * z, '', { body: c, pr: 0, dry: 0.15, gr: 0.18, fd: 0.35, life: life * 0.85, vy: -6 }));
  for (let i = 0; i < drips; i++) {
    later(0.06 + 0.035 * i, () => {
      const j = p.length - 4 - i * 10;
      const [px, py] = [p[j], p[j + 1]];
      const l = (20 - 5 * i + 6 * n01()) * z;
      bent([px, py, px + d * 1.5 * z, py + l * 0.5, px + d * z, py + l], (6 - 1.3 * i) * z, '', { pr: 1, dry: 0.03, gr: 0.4, ge: 0.8, fd: 0.45, life: life * 0.75, vy: 0 });
      later(0.07, () => put('drop', px + d * z, py + l, { vx: d * 14, vy: 30, g: 900, life: 0.8, size: (4 - 0.8 * i) * z, c1: i === 1 ? c : INK, hold: i === 1 ? 1 : 0 }));
    });
  }
  later(0.03, () => {
    for (let i = 0; i < 3; i++) {
      put('drop', x + d * (4 + 14 * i) * z, y - 48 * z, { vx: d * (40 + 90 * n01()), vy: -120 - 90 * n01(), g: 1000, life: 0.8, size: (1.8 + 2.4 * n01()) * z, c1: INK });
    }
  });
}

export const mixer: Recipe = {
  trail: { w: 13, dry: 0.3 },
  own: true,
  // 칼길 — 젖은 획 하나, 칼끝에서 반죽 두 방울
  swing(fx, fy, w, life, c, turn, grow) {
    const p = moonPts(swingMoon(fx, fy, turn, grow), 8);
    bent(p, w * 1.3, '', { pr: 3, dry: 0.08, gr: 0.12, life });
    later(1 / 60, () => bent(p.slice(6), w * 0.4, '', { body: c, pr: 0, dry: 0.15, gr: 0.12, life: life * 0.9 }));
    later(2 / 60, () => drops(p[p.length - 2], p[p.length - 1], 2, -2.4, -0.7, 60, 130, 2.6, INK, 900));
  },
  hit(x, y, k, c) {
    slop(x, y, 0.8 + 0.1 * Math.min(k, 1.8), leanSide(), c, 0.38, k < 0.7 ? 0 : 2); // 반 세기(필살 기본 판 표본)는 늘어지는 줄기 없이
  },
  floor(x, y, _k, c) {
    slop(x, y, 1.35, leanSide(), c, 0.5, 3);
  },
  destroy(x, y, _k, c) {
    slop(x, y, 2, leanSide(), c, 0.56, 3);
  },
  // 칼 기운 — 둘에 하나, 칼끝에서 반죽이 한 방울 떨어진다
  aura(b, n, c) {
    if (n % 2) return;
    put('drop', b[2], b[3], { vx: 0, vy: 10, g: 700, life: 0.6, size: 2.2 + 1.4 * n01(), c1: n % 4 ? c : INK });
  },
  every: 0.12,
  tint: true,
  waza: {
    along(pts, k, c, dur) {
      follow(pts, 0, dur, Math.min(6, Math.max(2, Math.round(pathLen(pts) / 70))), (x, y, _a, _u, i) => {
        const l = (22 + 10 * (i % 2)) * k;
        bent([x, y, x + 1, y + l * 0.5, x, y + l], 6 * k, '', { body: i % 3 === 1 ? c : INK, pr: 1, dry: 0.05, gr: 0.4, life: 0.45 });
      });
    },
    bloom(x, y, _ang, k, c) {
      scaled(x, y, WEAPON_FX.SIZE * Math.sqrt(Math.min(k, 1.5)), () => slop(x, y, 1.35, leanSide(), c, 0.5, 3));
    },
  },
};
