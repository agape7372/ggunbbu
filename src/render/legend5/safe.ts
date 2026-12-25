// 금고문 대검(점수 무기) 레시피 — 둥근 문짝이 한 번에 돌아 풀린다. 굵은 고리 획 하나(먹) + 안쪽 비취 줄 + 반대로 물려 도는 짧은 획.
// 제비(위로 열린 돔) · 레미콘(치솟아 넘어가는 획)과 갈리는 건 닫힌 고리와 도는 힘이다 — 고리를 반원으로 줄이지 않는다.
// 완파(원본 = scripts/flip) · 필살(블렌더)은 넘김 그림(render/flipFx)이 맡는다. 여기 destroy · waza는 그림을 못 불러온 판의 대신이라 층 깨기 꼴을 키우기만 한다.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, WEAPON_FX } from '../../config';
import { bent, later, line, n01, put, scaled, sgn, leanSide, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPts, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;

/** 문이 한 번 돈다 — d = 도는 쪽(1 = 시계 방향) */
function turnDoor(x: number, y: number, z: number, d: number, c: string, life: number): void {
  const cy = y - 20 * z;
  const ring = (t: number, r: number, a0: number, sw: number, w: number, spin: number, lf: number, body: string = INK): void => later(t / 60, () => put('sweep', x, cy, {
    life: lf, size: r * z, rot: d > 0 ? a0 : Math.PI - a0, sw: sw * d, v: w * z, a: 1, c1: body, dry: 0.16, pr: 5, gr: 0.12, ge: 0.6, fd: 0.45, fe: 1.6, spin: spin * d,
  }));
  ring(0, 38, 2.3, 5.3, 15, 1.4, life);
  ring(1, 28, 2.6, 4.2, 3, 1.4, life * 0.85, liteOf(c));
  ring(3, 17, 0.9, -2.4, 7, -3, life * 0.8);
  later(4 / 60, () => { // 네모난 쇳조각 넷 — 테두리에서 바깥 위로
    for (let i = 0; i < 4; i++) {
      const a = -0.4 - 0.7 * i;
      put('pix', x + Math.cos(a) * 40 * z, cy + Math.sin(a) * 40 * z, {
        vx: Math.cos(a) * (90 + 90 * n01()), vy: Math.sin(a) * 120 - 70, g: 1100, life: 0.5 + 0.25 * n01(),
        size: (4.5 + 3 * n01()) * z, v: 0.6, rot: n01() * 6, spin: sgn() * 9, c1: i === 2 ? c : INK, bounce: 1,
      });
    }
  });
}

export const safe: Recipe = {
  trail: { w: 15, dry: 0.12 },
  own: true,
  // 칼길 — 무거운 쇠라 굵고 덜 마른 획 하나, 안쪽에 비취 한 줄
  swing(fx, fy, w, life, c, turn, grow) {
    const p = moonPts(swingMoon(fx, fy, turn, grow), 8);
    bent(p, w * 1.25, '', { pr: 5, dry: 0.12, gr: 0.12, life });
    later(1 / 60, () => bent(p.slice(6), w * 0.3, '', { body: liteOf(c), pr: 0, dry: 0.15, gr: 0.12, life: life * 0.85 }));
  },
  hit(x, y, k, c) {
    turnDoor(x, y, 0.66 + 0.08 * Math.min(k, 1.8), leanSide(), c, 0.28);
  },
  floor(x, y, _k, c) {
    turnDoor(x, y - 4, 1.12, leanSide(), c, 0.44);
  },
  destroy(x, y, _k, c) {
    turnDoor(x, y, 1.7, leanSide(), c, 0.5);
  },
  waza: {
    along(pts, k, c, dur) {
      const L = 13 * Math.sqrt(k);
      follow(pts, 0, dur, Math.min(8, Math.max(2, Math.round(pathLen(pts) / 60))), (x, y, ang, _u, i) => {
        const [ux, uy] = [Math.cos(ang) * L, Math.sin(ang) * L];
        line(x - ux, y - uy, x + ux, y + uy, 7 * Math.sqrt(k), '', { body: i % 3 === 1 ? c : INK, pr: 5, dry: 0.15, gr: 0.08, life: 0.4 });
      });
    },
    bloom(x, y, _ang, k, c) {
      scaled(x, y, WEAPON_FX.SIZE * Math.sqrt(Math.min(k, 1.5)), () => turnDoor(x, y - 4, 1.12, leanSide(), c, 0.44));
    },
  },
};
