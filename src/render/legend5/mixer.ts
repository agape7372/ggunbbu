// 레미콘 대검(점수 무기 · 아케이드 최고 기록 150만) 레시피 — 돌아가는 드럼.
// bladeFx RECIPES가 이어 붙이기만 한다.
// 꼴(v3): 친 자리 옆에서 사선 위로 기운 원통 드럼 하나. 축을 따라 기운 타원 고리가 늘어서고(앞 반쪽 굵게)
// 굵은 먹 띠와 종이색 띠 두 줄이 축을 감아 밀려 가며 돈다. 드럼 입은 크게 열리고, 반죽이 큰 호를 그리며 쏟아져 땅에 웅덩이로 퍼진다.
// 다른 전설과 갈린다: 불새 = 위로 큰 면 · 해일 = 옆 큰 면 · 고압선 = 꺾인 선 · 고드름 = 덩이 · 그림자 = 땅 촉수 · 제비 = 가는 활 + V.
// 쓰는 겹: 깊이(고리 원근 · 나선 띠) · 면(반죽 호) · 땅(웅덩이 · 방울) · 규모(드럼 1 · 덩이 3 · 방울 다수).
// 문법(DECISIONS 13): 알파 지우기 금지(모양으로) · shadowBlur · 블룸 · 가운데 동그라미 별 · 아이콘 금지.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, VIEW, WEAPON_FX } from '../../config';
import { bent, drops, later, n01, put, sgn, type Recipe } from '../bladeFx';
import { follow, liteOf, moonPts, pathLen, swingMoon } from './geom';

const INK = PALETTE.INK;
const TAU = Math.PI * 2;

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

/** 쏟아지는 반죽 호 하나 — [안쪽으로 날아가는 거리(− = 바깥), 입 위로 솟는 높이, 굵기, 늦는 초] (키우기 전 px) */
type Lump = readonly [number, number, number, number];

/** 드럼 한 벌의 크기(키우기 전 px) — L 길이 · R 입 반지름 · rings 고리 자리(0 밑 → 1 입) · pulse 띠 마디 수 · arms 띠 가닥 */
interface Size {
  L: number; R: number; rings: readonly number[]; pulse: number; arms: number; life: number;
  mouth: number; // 입 속 반죽 획 수(−1 = 입 테도 없음)
  lumps: readonly Lump[];
  pud: readonly (readonly [number, number])[]; // 웅덩이 [반폭, 두께] — 호 순서대로(가로 : 세로 3~4 : 1)
  splash: number;
}

const BIG: Size = {
  L: 100, R: 23, rings: [0.14, 0.55, 0.97], pulse: 4, arms: 2, life: 0.5, mouth: 2,
  lumps: [[36, 40, 22, 0], [-12, 28, 15, 0.04], [56, 18, 10, 0.08]],
  pud: [[24, 13], [17, 9], [11, 6]], splash: 2,
};
const MID: Size = {
  L: 80, R: 17, rings: [0.35, 0.97], pulse: 3, arms: 2, life: 0.42, mouth: 1,
  lumps: [[16, 26, 12, 0], [-6, 16, 8, 0.03]], pud: [[14, 8], [9, 5]], splash: 2,
};
const SMALL: Size = {
  L: 50, R: 11, rings: [0.42, 0.96], pulse: 2, arms: 1, life: 0.32, mouth: -1, lumps: [], pud: [], splash: 2,
};

/**
 * 드럼 — 친 자리 (x, y) 옆에서 s쪽(+1 오른쪽 · −1 왼쪽) 사선 위로. z = 크기 배율 · wk = 월드 → 화면 배율(키운 그림 1.6 · 아니면 1) ·
 * G = 땅 높이(없으면 반죽이 공중에서 끝난다). 밑동은 몸 반지름만큼 옆으로 비켜 주인공 머리 위를 안 덮고, 입 자리는 화면 안(x 36~324)에 둔다
 */
function drum(x: number, y: number, s: number, S: Size, z: number, wk: number, c: string, G: number | null): void {
  const L = S.L * z;
  const R = S.R * z;
  const bx = x + s * (R * 1.15 + 4 * z); // 밑동 — 친 자리에서 옆으로 비킨다
  const room = Math.max(10, (s > 0 ? 324 - bx : bx - 36) / wk); // 입이 갈 수 있는 옆 거리
  const th = Math.min(1.3, Math.max(1.12 + 0.08 * n01(), Math.acos(Math.min(1, room / L)))); // 수평에서 위로 몇 라디안
  const [ux, uy] = [s * Math.cos(th), -Math.sin(th)];
  const [nx, ny] = [-uy, ux]; // 축에 수직(고리 긴 지름 방향)
  const K = 0.5; // 고리가 납작한 정도
  const rad = (t: number): number => R * (0.8 + 0.4 * t); // 입 쪽이 크게 열린다
  const at = (t: number, phi: number): [number, number] => {
    const r = rad(t);
    const [cx, cy] = [bx + ux * L * t, y + uy * L * t];
    return [cx + nx * r * Math.cos(phi) + ux * r * K * Math.sin(phi), cy + ny * r * Math.cos(phi) + uy * r * K * Math.sin(phi)];
  };
  const arc = (t: number, a0: number, a1: number, n = 9): number[] => {
    const p: number[] = [];
    for (let i = 0; i < n; i++) p.push(...at(t, a0 + ((a1 - a0) * i) / (n - 1)));
    return p;
  };
  const LF = S.life;
  const w0 = Math.max(2.6, R * 0.24);
  // 몸통 — 굵은 붓 한 획이 밑에서 입 쪽으로 그어진다
  bent([bx + ux * L * 0.03, y + uy * L * 0.03, bx + ux * L, y + uy * L], R * 1.74, '', { body: liteOf(c), pr: 2, dry: 0, gr: 0.12, fd: 0.45, fe: 1.5, life: LF * 1.0 });
  // 그늘 쪽 — 한쪽 옆을 자홍으로 눌러 원통 부피를 낸다
  const sh = (Math.sign(nx) || 1) * R * 0.4;
  if (S.lumps.length) {
    bent([bx + ux * L * 0.12 + nx * sh, y + uy * L * 0.12 + ny * sh, bx + ux * L * 0.98 + nx * sh, y + uy * L * 0.98 + ny * sh], R * 0.9, '', { body: c, pr: 2, dry: 0, gr: 0.12, fd: 0.45, fe: 1.5, life: LF * 0.95 });
  }
  // 고리 — 밑에서 입 쪽으로 차례로. 앞 반쪽(아래로 볼록)은 굵은 먹
  S.rings.forEach((t, i) => {
    later(0.01 + t * 0.075, () => {
      bent(arc(t, Math.PI, TAU), w0 * (0.8 + 0.4 * t), '', { pr: 2, dry: 0.08, gr: 0.22, life: LF * (0.6 + 0.08 * i) });
    });
  });
  // 입 — 속에 찬 반죽(타원 안을 가로지르는 굵은 획) 위에 먹 타원 테
  if (S.mouth >= 0) {
    const r = rad(1);
    for (let q = 0; q < S.mouth; q++) {
      const off = q ? -0.45 : 0.35;
      const hl = r * Math.sqrt(1 - off * off) * 0.9;
      const [mx, my] = [bx + ux * L + ux * r * K * off, y + uy * L + uy * r * K * off];
      later(0.065, () => bent([mx - nx * hl, my - ny * hl, mx + nx * hl, my + ny * hl], r * K * 0.85, '', { body: q ? c : liteOf(c), pr: 2, dry: 0.05, gr: 0.25, life: LF * 0.9 }));
    }
    later(0.075, () => bent(arc(1, 0, TAU, 16), w0 * 1.0, '', { pr: 2, dry: 0.12, gr: 0.25, life: LF * 0.9 }));
  }
  // 나선 띠 — 먹 띠와 종이색 띠가 축을 감는다. 0.05초마다 위상을 밀어 새로 긋는다(앞 마디가 꼬리부터 깎이는 동안 다음 마디가 머리부터 그어져 이어진다)
  const phase0 = n01() * TAU;
  const bw = Math.max(3, R * 0.42);
  for (let k = 0; k < S.pulse; k++) {
    later(0.05 + k * 0.05, () => {
      for (let a = 0; a < S.arms; a++) {
        const ph = phase0 + k * 0.8 + a * Math.PI;
        let best: number[] = [];
        let cur: number[] = [];
        const N = 28;
        for (let i = 0; i <= N; i++) {
          const t = 0.06 + 0.88 * (i / N);
          const phi = ph + t * TAU * 1.15;
          if (Math.sin(phi) < -0.1) {
            cur.push(...at(t, phi));
          } else {
            if (cur.length > best.length) best = cur;
            cur = [];
          }
        }
        if (cur.length > best.length) best = cur;
        if (best.length >= 6) bent(best, bw, '', a % 2 ? { body: PALETTE.WHITE, pr: 2, dry: 0.08, gr: 0.5, fd: 0.3, life: 0.17 } : { pr: 2, dry: 0.08, gr: 0.5, fd: 0.3, life: 0.17 });
      }
    });
  }
  // 반죽 호 — 입에서 굵은 덩이가 솟았다 포물선으로 땅까지 떨어진다. 덩이는 크기 세 단 · 호마다 가는 흔적 한 줄 · 닿는 자리마다 원근 웅덩이
  const [mx, my] = [bx + ux * L, y + uy * L];
  const tk = wk > 1 ? 1 / WEAPON_FX.LIFE : 1; // 키운 그림은 later가 늘어난다 — 물리 시간은 그대로라 맞춰 준다
  S.lumps.forEach(([dx, h, w, dl], i) => {
    const t0 = 0.09 + dl;
    const ex = mx - s * dx * z; // 안쪽(드럼 밑 쪽)으로 날아가 닿는다
    const gy = (G ?? my + 90 * z) - 2 * z;
    const hh = h * z;
    const g = 9000 * z; // 무겁게 빨리 떨어진다(키우기 전 px/s²)
    const vy0 = Math.sqrt(2 * g * hh);
    const T = vy0 / g + Math.sqrt((2 * (hh + gy - my)) / g); // 솟는 때 + 떨어지는 때
    const vx = (ex - mx) / T;
    const trail: number[] = [];
    for (let j = 0; j <= 10; j++) {
      const t = (T * j) / 10;
      trail.push(mx + vx * t, my - vy0 * t + 0.5 * g * t * t);
    }
    later(t0, () => {
      put('drop', mx, my, { vx, vy: -vy0, g, life: 1.0, size: w * 0.5 * z, c1: c, hold: 1 });
      bent(trail, Math.max(2.5, w * z * 0.5), '', { body: liteOf(c), pr: 2, dry: 0, gr: 0.5, fd: 0.15, life: 0.32 });
    });
    const pd = S.pud[i];
    if (G !== null && pd) {
      later(t0 + T * tk, () => {
        const [pl, pt] = [pd[0] * z, pd[1] * z];
        const p = [ex - pl, G - pt * 0.8, ex, G - pt * 0.85, ex + pl, G - pt * 0.8];
        bent(p, pt * 1.15, '', { pr: 3, dry: 0, gr: 0.2, fd: 0.7, life: 0.62 - 0.04 * i });
        later(1 / 60, () => bent(p, pt * 0.8, '', { body: c, pr: 3, dry: 0.05, gr: 0.2, fd: 0.7, life: 0.58 - 0.04 * i }));
        if (i === 0) later(3 / 60, () => bent([ex - pl * 0.5, G - pt * 0.75, ex + pl * 0.4, G - pt * 0.8], Math.max(1.5, pt * 0.2), '', { body: liteOf(c), pr: 1, dry: 0.2, gr: 0.3, life: 0.45 }));
        if (i === 0) put('spat', ex, G - 3 * z, { life: 0.5, size: 9 * z, rot: -Math.PI / 2, v: 5, c1: c, gr: 1, hold: 1 });
        if (i < 2 && S.splash) drops(ex, G - 5 * z, S.splash, -Math.PI * 0.88, -Math.PI * 0.12, 120, 230, 2.8 * z, c, 1000, true);
      });
    }
  });
  // 작은 드럼은 호 대신 입에서 방울만 튄다
  if (!S.lumps.length) {
    put('spat', mx, my, { life: 0.32, size: 6 * z, rot: Math.atan2(uy, ux), v: 4, c1: c, gr: 1, hold: 1 });
    drops(mx, my, S.splash, Math.atan2(uy, ux) - 0.8, Math.atan2(uy, ux) + 0.5, 110, 200, 2.4 * z, c, 1000, true);
  }
}

/** 드럼이 기울 쪽 — 왼쪽(오른쪽 아래 콤보 도장을 피한다) · 왼쪽 끝에 붙은 친 자리만 오른쪽 */
const lean = (x: number): number => (x >= 110 ? -1 : 1);
/** 친 자리 → 발 높이(키우기 전) */
const FOOT = { hit: 52, floor: 38, destroy: 44 } as const;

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
  hit(x, y, _k, c) {
    drum(x, y, lean(x), SMALL, 1, 1.6, c, y + FOOT.hit);
  },
  floor(x, y, _k, c) {
    drum(x, y, lean(x), MID, 1, 1.6, c, y + FOOT.floor);
  },
  destroy(x, y, _k, c) {
    drum(x, y, lean(x), BIG, 1, 1.6, c, y + FOOT.destroy);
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
    // 마무리 — 완파 꼴을 작게(화면 px 그대로 · 땅이 가까울 때만 웅덩이)
    bloom(x, y, _ang, k, c) {
      const q = Math.sqrt(Math.min(k, 1.5));
      const gnd = VIEW.GROUND_Y - 4;
      drum(x, y, lean(x), BIG, 0.95 * q, 1, c, gnd - y < 300 ? gnd : null);
    },
  },
} as Recipe;
