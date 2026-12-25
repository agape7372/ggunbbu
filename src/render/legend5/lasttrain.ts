// 막차 대검(점수 무기 · 야근 최고 기록 100만) 레시피 — 막차가 지나간 바람. 사선 위로 나란한 속도 획 네댓 줄이 스치고 종잇조각이 끌려간다.
// 기관차는 완파 넘김 그림에만 나온다 — 타격마다 객차 소품을 그리면 파란 상자(전화기)로 읽힌다.
// 완파(원본 = scripts/flip) · 필살(블렌더)은 넘김 그림(render/flipFx)이 맡는다. 여기 destroy · waza는 그림을 못 불러온 판의 대신이라 층 깨기 꼴을 키우기만 한다.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, WEAPON_FX } from '../../config';
import { bent, later, line, n01, put, scaled, sgn, leanSide, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPts, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;

/** 속도 획 — [옆 자리, 굵기, 시작, 끝, 늦음(틱), 색(0 먹 · 1 그 색 · 2 밝은 짝)]. 굵은 몸 하나에 가는 줄이 앞뒤로 어긋난다 */
const STREAKS: readonly (readonly [number, number, number, number, number, 0 | 1 | 2])[] = [
  [0, 13, 0, 1, 0, 0], [-13, 4, 0.1, 0.9, 1, 1], [12, 5.5, 0.2, 1.12, 2, 0], [20, 2.4, 0.35, 1.2, 3, 2], [-21, 2, 0.3, 0.75, 4, 0],
];

/** 한 번 스쳐 지나간다 — d = 가는 쪽, n = 줄 수 */
function pass(x: number, y: number, z: number, d: number, c: string, life: number, n: number): void {
  const at = (u: number, o: number): [number, number] => {
    const [px, py] = [-52 + 112 * u, 30 - 104 * u ** 1.25];
    return [x + d * z * (px + o * 0.68), y + z * (py + o * 0.68)];
  };
  for (const [o, w, a, b, t, tone] of STREAKS.slice(0, n)) {
    later(t / 60, () => {
      const p: number[] = [];
      for (let i = 0; i <= 10; i++) p.push(...at(a + ((b - a) * i) / 10, o));
      bent(p, w * z, '', { body: [INK, c, liteOf(c)][tone], pr: tone ? 0 : 3, dry: 0.32, gr: 0.24, ge: 0.8, fd: 0.24, fe: 0.9, life: life * (1 - 0.06 * t), vx: d * 40, vy: -36 });
    });
  }
  later(0.07, () => {
    for (let i = 0; i < 4; i++) {
      const [px, py] = at(0.2 + 0.2 * i, sgn() * 26);
      put('leaf', px, py, {
        vx: d * (150 + 90 * n01()), vy: -140 - 80 * n01(), drag: 2.4, g: 160, life: 0.45 + 0.25 * n01(),
        size: (3 + 2 * n01()) * z, rot: n01() * 6, spin: sgn() * 9, c1: i === 1 ? c : INK, st: 4,
      });
    }
  });
}

export const lasttrain: Recipe = {
  trail: { w: 12, dry: 0.3 },
  own: true,
  // 칼길 — 나란한 세 줄(가운데 굵게, 양옆 가늘게)
  swing(fx, fy, w, life, c, turn, grow) {
    const m = swingMoon(fx, fy, turn, grow);
    const lane = (off: number, wide: number, body: string, from: number): void => bent(moonPts({ ...m, r: m.r + off }, 8).slice(from), wide, '', { body, pr: 3, dry: 0.35, gr: 0.12, life });
    lane(0, w, INK, 0);
    later(1 / 60, () => { lane(w * 0.9, w * 0.3, c, 4); lane(-w * 0.85, w * 0.22, INK, 6); });
  },
  hit(x, y, k, c) {
    pass(x, y, 0.8 + 0.1 * Math.min(k, 1.8), leanSide(), c, 0.32, 4);
  },
  floor(x, y, _k, c) {
    pass(x, y, 1.35, leanSide(), c, 0.42, 5);
  },
  destroy(x, y, _k, c) {
    pass(x, y, 2, leanSide(), c, 0.5, 5);
  },
  // 칼 기운 — 둘에 하나, 칼끝에서 짧은 바람 한 줄
  aura(b, n, c) {
    if (n % 2) return;
    const [, , tx, ty] = b;
    const t = 5 + 2 * n01();
    bent([tx - t, ty, tx + t, ty], 2, '', { body: n % 4 ? c : INK, pr: 1, dry: 0.25, gr: 0.12, life: 0.4 });
  },
  every: 0.12,
  tint: true,
  waza: {
    along(pts, k, c, dur) {
      const L = 22 * Math.sqrt(k);
      follow(pts, 0, dur, Math.min(8, Math.max(2, Math.round(pathLen(pts) / 60))), (x, y, ang, _u, i) => {
        const [ux, uy] = [Math.cos(ang), Math.sin(ang)];
        const o = (i % 2 ? 9 : -9) * Math.sqrt(k);
        line(x - uy * o - ux * L, y + ux * o - uy * L, x - uy * o + ux * L, y + ux * o + uy * L, 4.5 * Math.sqrt(k), '', { body: i % 3 === 1 ? c : INK, pr: 0, dry: 0.35, gr: 0.12, life: 0.36 });
      });
    },
    bloom(x, y, _ang, k, c) {
      scaled(x, y, WEAPON_FX.SIZE * Math.sqrt(Math.min(k, 1.5)), () => pass(x, y, 1.35, leanSide(), c, 0.42, 5));
    },
  },
};
