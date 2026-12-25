// 쇠사슬 대검(점수 무기) 레시피 — 팽팽하게 당겨진 사슬이 땅 쪽에서 사선 위로 한 마디씩 선다. 완파 넘김 그림의 X 사슬과 같은 물건.
// 정면 고리와 옆면 고리가 번갈아 — 이 어긋남이 있어야 사슬로 읽힌다. 고리 둘만 구리색, 나머지는 먹.
// 완파 · 필살은 블렌더 넘김 그림(render/flipFx)이 맡는다. 여기 destroy · waza는 그림을 못 불러온 판의 대신이라 층 깨기 꼴을 키우기만 한다.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, WEAPON_FX } from '../../config';
import { bent, later, line, n01, put, scaled, sgn, leanSide, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPoint, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;

/** 고리 하나 — face = 정면(타원) · 아니면 옆면(토막). s = 크기(1 = 긴 반지름 10) */
function link(x: number, y: number, ang: number, s: number, face: boolean, c: string, o: { life: number; vx?: number; vy?: number }): void {
  const [ux, uy] = [Math.cos(ang), Math.sin(ang)];
  const how = { ...o, gr: 0.08, fd: 0.6, fe: 1.6, pr: 2, dry: 0.02 };
  if (!face) { line(x - ux * 8 * s, y - uy * 8 * s, x + ux * 8 * s, y + uy * 8 * s, 5.4 * s, '', how); return; }
  const p: number[] = [];
  for (let j = 0; j <= 14; j++) {
    const t = 0.6 + (j / 14) * 6.6;
    const [lx, ly] = [Math.cos(t) * 10 * s, Math.sin(t) * 5.6 * s];
    p.push(x + lx * ux - ly * uy, y + lx * uy + ly * ux);
  }
  bent(p, 3.8 * s, '', { ...how, body: c });
}

/** 사슬 한 줄 — 가는 먹 획이 길을 긋고, 그 위로 고리 n개가 아래부터 차례로 선 뒤 끊겨 셋이 튄다. d = 기우는 쪽 */
function chainLine(x: number, y: number, z: number, d: number, c: string, life: number, n: number): void {
  const [ux, uy] = [d * Math.cos(-0.9), Math.sin(-0.9)];
  const ang = Math.atan2(uy, ux);
  const step = 13.5 * z;
  const from = -0.4 * n;
  const at = (q: number): [number, number] => [x + ux * step * q, y + uy * step * q];
  line(...at(from - 0.6), ...at(from + n + 1.2), 4 * z, '', { pr: 0, dry: 0.5, gr: 0.1, fd: 0.1, fe: 0.8, life: life * 0.35 });
  for (let i = 0; i < n; i++) {
    later((i * 0.45) / 60, () => link(...at(from + i), ang, z, i % 2 === 0, i === n - 2 ? liteOf(c) : i === n - 4 ? c : INK, {
      life: life * (0.8 + 0.25 * n01()), vx: ux * 16, vy: uy * 16,
    }));
  }
  if (n > 5) later(0.09, () => {
    for (let i = 0; i < 3; i++) {
      const [px, py] = at(from + n * (0.45 + 0.25 * i));
      put('pix', px, py, {
        vx: d * (60 + 100 * n01()) * (i === 1 ? -1 : 1), vy: -80 - 90 * n01(), g: 1000, life: 0.5 + 0.2 * n01(),
        size: 9 * z, v: 0.6, a: 5, rot: n01() * 6, spin: sgn() * 9, c1: i === 1 ? liteOf(c) : INK, bounce: 1,
      });
    }
  });
}

/** 두 줄이 X로 엇갈린다 — 뒤 줄은 세 틱 늦고 조금 작다 */
function cross(x: number, y: number, z: number, c: string): void {
  const d = leanSide();
  chainLine(x, y, 1.2 * z, d, c, 0.46, 9);
  later(0.05, () => chainLine(x, y, 1.05 * z, -d, c, 0.4, 9));
}

export const chain: Recipe = {
  trail: { w: 11, dry: 0.35 },
  own: true,
  // 칼길 — 지나간 호를 고리 여덟이 이어진 채 훑는다
  swing(fx, fy, w, life, c, turn, grow) {
    const m = swingMoon(fx, fy, turn, grow);
    for (let i = 0; i < 8; i++) {
      const u = 0.22 + 0.105 * i;
      later(u * 0.04, () => {
        const [x, y, a] = moonPoint(m, u);
        link(x, y, a, (0.7 + 0.35 * u) * Math.max(0.8, w / 11), i % 2 === 0, i === 6 ? c : INK, { life: life * (0.5 + 0.2 * u) });
      });
    }
  },
  // 반 세기(필살 기본 판 표본)는 고리 다섯만
  hit(x, y, k, c) {
    chainLine(x, y, 0.8 + 0.1 * Math.min(k, 1.8), leanSide(), c, 0.34, k < 0.7 ? 5 : 7);
  },
  floor(x, y, _k, c) {
    cross(x, y - 4, 1, c);
  },
  destroy(x, y, _k, c) {
    cross(x, y, 1.5, c);
  },
  waza: {
    along(pts, k, c, dur) {
      follow(pts, 0, dur, Math.min(12, Math.max(2, Math.round(pathLen(pts) / 40))), (x, y, ang, _u, i) => link(x, y, ang, 1.5 * Math.sqrt(k), i % 2 === 0, i % 4 === 2 ? c : INK, { life: 0.4 }));
    },
    bloom(x, y, _ang, k, c) {
      scaled(x, y, WEAPON_FX.SIZE * Math.sqrt(Math.min(k, 1.5)), () => cross(x, y - 4, 1, c));
    },
  },
};
