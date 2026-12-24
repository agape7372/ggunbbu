// 막차 대검(점수 무기 · 야근 최고 기록 100만) 레시피 — 막차가 떠난다.
// bladeFx RECIPES가 이어 붙이기만 한다.
// 꼴: 친 자리 옆 땅에서 레일 두 줄이 올려 베기 호처럼 위로 휘어 오른다(멀수록 가늘고 좁다 · 침목도 멀수록 짧고 좁다).
//   그 위를 객차 셋 넷이 달려 올라가며 작아지고, 마지막엔 앞등 한 점만 하늘에서 작아지며 끝난다.
//   열차 뒤로 레일을 따르는 속도선, 밑동에서 불티 · 먼지 · 뜯긴 흙이 튀어 땅에서 끝난다.
// 겹: 깊이(원근으로 작아짐) · 반복(속도선) · 땅(밑동) · 규모(열차 하나 · 속도선 중간 · 불티 다수).
// 다른 전설과 갈린다: 레미콘 = 제자리 나선 · 제비 = 가는 활 · 고압선 = 꺾인 선. 이쪽만 휜 레일 위로 사물이 떠난다.
// 문법(DECISIONS 13): 알파 지우기 금지(모양으로) · shadowBlur · 블룸 · 가운데 동그라미 별 · 아이콘 금지.
// ⚠ bladeFx와 순환 import — 최상위에서 bladeFx 값을 부르지 않는다.
import { PALETTE, WEAPON_FX } from '../../config';
import { bent, later, n01, put, sgn, type Recipe } from '../bladeFx';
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

const tilt = (): number => (sgn() > 0 ? 1 : -1) * (0.05 + 0.08 * n01());

const LAMP = PALETTE.YELLOW_DEEP;

/** 색 한 칸만 틀어 전설 그라데이션을 피한다 — 객차 면은 한 색으로 또렷해야 상자로 읽힌다 */
const flat = (c: string): string => c.slice(0, 5) + ((parseInt(c.slice(5), 16) + 1) & 255).toString(16).padStart(2, '0');

/** 사건 그림은 1.6배로 키워진다 — 수치는 화면 px로 적고 그리는 값으로 바꾼다 */
const unit = (k: number): number => Math.sqrt(Math.min(k, 1.5)) / WEAPON_FX.SIZE;

/** 떠나는 열차 한 번의 크기 · 수(길이는 화면 px, 콤보 단 1 기준) */
interface Rush {
  foot: number;   // 친 자리에서 땅까지 아래 거리(키우기 전 px)
  off: number;    // 친 자리에서 레일 밑동까지 옆 거리
  rx: number;     // 호 가로 반지름
  ry: number;     // 호 세로 반지름
  phi: number;    // 호가 도는 각(라디안, 1.57 = 1/4원)
  gap: number;    // 밑동 레일 사이
  H: number;      // 가장 가까운 객차 높이
  L: number;      // 가장 가까운 객차 길이
  cars: number;   // 객차 수
  snaps: readonly number[]; // 열차 앞이 레일 위 어디까지 갔나(0 ~ 1) 차례
  win: boolean;   // 창 줄
  ties: number;
  lines: number;  // 속도선
  sparks: number; // 불티
  dust: number;   // 먼지
  chips: number;  // 뜯긴 흙
  rails: number;  // 레일 조각 수(2 = 두 줄 · 3 = 밝은 줄 더)
  per: number;    // 원근 — 끝에서 객차가 줄어드는 몫(0 ~ 1)
  fwd: boolean;   // 영웅 왼쪽 옆에서 곧게 솟아 머리 위로 건너 오른쪽 위로 휜다(콤보 도장 자리를 비운다). 아니면 바깥 · 왼쪽으로
  bx: number;     // fwd일 때 밑동의 친 자리 기준 가로 거리(화면 px · 왼쪽이 −)
  band: number;   // 지나간 자리 먹 면 굵기(객차 높이 배수 · 0 = 없음)
  pud: number;    // 밑동 먹 웅덩이 크기(0 = 없음)
}

const HIT: Rush = { foot: 52, off: 16, rx: 44, ry: 78, phi: 1.8, gap: 14, H: 22, L: 46, cars: 2, snaps: [0.92], win: false, ties: 0, lines: 0, sparks: 0, dust: 0, chips: 0, rails: 2, per: 0.3, fwd: false, bx: 0, band: 0, pud: 0 };
const FLOOR: Rush = { foot: 38, off: 22, rx: 100, ry: 150, phi: 1.85, gap: 20, H: 22, L: 50, cars: 3, snaps: [0.78, 1], win: true, ties: 4, lines: 3, sparks: 3, dust: 1, chips: 0, rails: 3, per: 0.55, fwd: true, bx: -48, band: 1.3, pud: 24 };
const DESTROY: Rush = { foot: 44, off: 30, rx: 150, ry: 200, phi: 1.9, gap: 26, H: 26, L: 56, cars: 4, snaps: [0.75, 1], win: true, ties: 3, lines: 5, sparks: 4, dust: 1, chips: 2, rails: 3, per: 0.55, fwd: true, bx: -48, band: 1.3, pud: 30 };
/** 필살 꽃 = 층 깨기와 같은 크기 · 같은 자리 */
const BLOOM: Rush = { ...FLOOR, foot: 0 };

/** 호 — 땅 (x0, g)에서 옆(side)으로 가다 위로 휘는 타원 호. at(d) = 호 길이 d에서 [x, y, 접선 x, 접선 y]. Lr = 레일 끝 길이 */
interface Arc { Lr: number; at(d: number): [number, number, number, number] }
function arc(x0: number, g: number, side: number, rx: number, ry: number, phi: number): Arc {
  const n = 75; // 60번째가 레일 끝(phi) · 나머지 15는 앞등이 하늘로 더 가는 자리
  const xs: number[] = []; const ys: number[] = []; const cum = [0];
  for (let i = 0; i <= n; i++) {
    const f = (phi * 1.25 * i) / n;
    xs.push(x0 + side * rx * Math.sin(f));
    ys.push(g - ry * (1 - Math.cos(f)));
    if (i) cum.push(cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
  }
  return {
    Lr: cum[60],
    at(d) {
      let i = 1;
      while (i < n && cum[i] < d) i++;
      const t = Math.min(1, Math.max(0, (d - cum[i - 1]) / (cum[i] - cum[i - 1])));
      const [tx, ty] = [xs[i] - xs[i - 1], ys[i] - ys[i - 1]];
      const l = Math.hypot(tx, ty) || 1;
      return [xs[i - 1] + tx * t, ys[i - 1] + ty * t, tx / l, ty / l];
    },
  };
}

/** 솟는 호 — 밑동에서 곧게 올라(머리 위 높이까지) 오른쪽 위로 꺾이는 세 마디 곡선. 도장 자리(오른쪽 아래)를 지나지 않는다. 길이 · 인터페이스는 arc와 같다 */
function arcB(x0: number, g: number, rx: number, ry: number): Arc {
  const n = 75;
  const px = [x0, x0, x0 + 0.35 * rx, x0 + rx];
  const py = [g, g - 0.55 * ry, g - 0.85 * ry, g - 1.15 * ry];
  const xs: number[] = []; const ys: number[] = []; const cum = [0];
  for (let i = 0; i <= n; i++) {
    const t = (1.15 * i) / n;
    const w = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3];
    xs.push(w.reduce((a, b, j) => a + b * px[j], 0));
    ys.push(w.reduce((a, b, j) => a + b * py[j], 0));
    if (i) cum.push(cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
  }
  return {
    Lr: cum[60],
    at(d) {
      let i = 1;
      while (i < n && cum[i] < d) i++;
      const t = Math.min(1, Math.max(0, (d - cum[i - 1]) / (cum[i] - cum[i - 1])));
      const [tx, ty] = [xs[i] - xs[i - 1], ys[i] - ys[i - 1]];
      const l = Math.hypot(tx, ty) || 1;
      return [xs[i - 1] + tx * t, ys[i - 1] + ty * t, tx / l, ty / l];
    },
  };
}

/**
 * 떠나는 열차 — 친 자리 (x, y) 옆 땅에서 휜 레일이 오르고, 객차가 그 위를 달려 올라 작아진다. 길이는 화면 px × u
 */
function rush(x: number, y: number, k: number, c: string, o: Rush): void {
  const u = unit(k);
  const fwd = o.fwd && x < 240; // 화면 오른쪽 끝에서 친 땐 안쪽(왼쪽)으로
  const side = fwd ? 1 : x > 150 ? -1 : 1;
  const x0 = fwd ? x + o.bx / WEAPON_FX.SIZE : x + side * o.off * u;
  const g = y + o.foot;
  const A = fwd ? arcB(x0, g, o.rx * u, o.ry * u) : arc(x0, g, side, o.rx * u, o.ry * u, o.phi);
  const Lr = A.Lr;
  const sc = (d: number): number => 1 - o.per * Math.min(1, Math.max(0, d / Lr)); // 원근 — 멀수록 작다
  const nrm = (tx: number, ty: number): [number, number] => [side * ty, -side * tx]; // 호 안쪽(위쪽) 법선
  const life = 0.5;
  const face = flat(c);
  const lite = flat(liteOf(c));
  // 레일 — 땅에서 위로 한 붓씩. 굵게 들어가 가늘게 빠져 원근으로 좁아진다. 사이도 멀수록 좁다
  const rail = (sd: number, w: number, body: string, d0 = 0, d1 = 1, lf = life): void => {
    const pts: number[] = [];
    for (let j = 0; j <= 12; j++) {
      const d = Lr * (d0 + (d1 - d0) * (j / 12));
      const [px, py, tx, ty] = A.at(d);
      const [nx, ny] = nrm(tx, ty);
      const h = (o.gap * u * sc(d)) / 2;
      pts.push(px + nx * h * sd, py + ny * h * sd);
    }
    bent(pts, w * u, '', { body, pr: 1, dry: 0.15, gr: 0.1, life: lf });
  };
  // 면 — 열차가 지나간 호를 따라 굵은 먹 한 붓(객차 폭보다 조금 넓다). 밑동이 굵고 멀수록 가늘며 꼬리부터 깎인다. 객차는 이 위를 달린다
  if (o.band) {
    const pts: number[] = [];
    for (let j = 0; j <= 12; j++) {
      const d = Lr * (j / 12);
      const [px, py, tx, ty] = A.at(d);
      const [nx, ny] = nrm(tx, ty);
      const b = (o.H * u * sc(d)) / 2 + 1.5 * u;
      pts.push(px + nx * b, py + ny * b);
    }
    bent(pts, o.band * o.H * u, '', { body: INK, pr: 1, dry: 0.1, gr: 0.12, fd: 0.3, life: 1.0 });
  }
  rail(-1, 5, INK);
  rail(1, 5, INK);
  if (o.rails > 2) later(1 / 60, () => rail(1, 2.2, lite, 0, 1, life * 0.9));
  // 침목 — 멀수록 짧고 좁다
  for (let i = 0, d = 0.04 * Lr; i < o.ties; i++) {
    const dd = d;
    later((1 + i) / 90, () => {
      const [px, py, tx, ty] = A.at(dd);
      const [nx, ny] = nrm(tx, ty);
      const h = ((o.gap * u * sc(dd)) / 2) * 1.2;
      bent([px - nx * h, py - ny * h, px + nx * h, py + ny * h], (1.6 + 2.4 * sc(dd)) * u, '', { body: face, pr: 1, dry: 0.15, gr: 0.08, life: life * 0.85 });
    });
    d += (Lr / o.ties) * 1.05 * sc(d);
  }
  /** 네모 한 장 — 가운데 (cx, cy) · 길이 w · 높이 h · 기울기 ang. 각진 조각(pix)이라 모서리가 둥글지 않다 */
  const box = (cx: number, cy: number, w: number, h: number, ang: number, c1: string, lf: number, sp = 0): void => {
    put('pix', cx, cy, { size: w, v: h / w, rot: ang, c1, life: lf, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp });
  };
  /** 객차 하나 — 앞 df · 길이 len(호 길이). 호 안쪽으로 선 상자(먹 테 · 청회 면 · 밝은 창 줄) */
  const car = (df: number, win: boolean, lf: number): number => {
    const len = o.L * u * sc(df);
    if (df - len < 0) return -1;
    const H = o.H * u * sc(df - len / 2);
    const [px, py, tx, ty] = A.at(df - len / 2);
    const [nx, ny] = nrm(tx, ty);
    const [cx, cy, ang] = [px + nx * (H / 2 + 1.5 * u), py + ny * (H / 2 + 1.5 * u), Math.atan2(ty, tx)];
    const sp = 230 * u * sc(df); // 레일을 따라 올라간다(앞은 호 끝쪽)
    box(cx, cy, len + 3 * u, H + 3 * u, ang, INK, lf, sp);
    box(cx, cy, len, H, ang, face, lf, sp);
    if (win) box(cx + nx * H * 0.12, cy + ny * H * 0.12, len * 0.72, H * 0.3, ang, lite, lf, sp);
    return df - len * 1.3;
  };
  /** 열차 한 컷 — 앞 d = p × 레일 길이 */
  const train = (p: number, lf: number, win: boolean, lamp: boolean): void => {
    let d = p * Lr;
    for (let i = 0; i < o.cars; i++) {
      const next = car(d, win, lf);
      if (next < 0) break;
      d = next;
    }
    if (lamp) lampAt(p * Lr, lf);
  };
  /** 앞등 — 호 위 d 자리 노랑 네모(크기는 원근) */
  const lampAt = (d: number, lf: number, s = sc(d), sp = 0): void => {
    const [px, py, tx, ty] = A.at(d);
    const [nx, ny] = nrm(tx, ty);
    const r = Math.max(3.2, 7 * s) * u;
    const b = o.H * u * s * 0.35;
    box(px + nx * b, py + ny * b, r, r * 0.8, Math.atan2(ty, tx), LAMP, lf, sp);
  };
  const ts = [0.03, 0.075, 0.12];
  o.snaps.forEach((p, i) => {
    const t = ts[ts.length - o.snaps.length + i];
    const last = i === o.snaps.length - 1;
    later(t, () => train(p, last ? 0.2 : 0.1, o.win && i > 0, last));
  });
  // 앞등 한 점이 하늘로 작아지며 간다
  const tl = ts[2] + 0.04;
  later(tl, () => lampAt(Lr * 1.08, 0.5, 0.2, 50 * u));
  if (o.cars > 3) later(tl + 0.035, () => lampAt(Lr * 1.16, 0.3, 0.1, 50 * u));
  // 속도선 — 열차 뒤로 레일을 따라(앞에서 뒤로 그어 꼬리가 뒤로 끌린다). 길이 · 굵기 · 옆 자리가 고르지 않다
  for (let i = 0; i < o.lines; i++) {
    const df = Lr * (0.5 + 0.45 * n01());
    const len = Lr * (0.16 + 0.28 * n01());
    const lat = (o.gap * u * (0.9 + 1.5 * n01())) * (n01() > 0.35 ? -1 : 1);
    const w = (1.6 + 2.6 * n01()) * u;
    later(0.07 + i * 0.012 + 0.02 * n01(), () => {
      const pts: number[] = [];
      for (let j = 0; j <= 4; j++) {
        const d = df - len * (j / 4);
        const [px, py, tx, ty] = A.at(Math.max(0, d));
        const [nx, ny] = nrm(tx, ty);
        pts.push(px + nx * lat * sc(d), py + ny * lat * sc(d));
      }
      bent(pts, w, '', { body: i % 3 === 0 ? face : i % 3 === 1 ? INK : lite, pr: 1, dry: 0.2, gr: 0.1, life: 0.16 + 0.14 * n01() });
    });
  }
  // 땅 — 밑동에서 불티(노랑은 여기와 앞등만) · 먼지 · 뜯긴 흙이 튀어 땅에서 끝난다
  if (o.sparks + o.dust + o.chips + o.pud) later(0.02, () => {
    if (o.pud) put('disc', x0 - 10 * u, g, { life: 0.9, size: o.pud * u, rot: 0, v: 0.28, a: 5, c1: INK });
    for (let i = 0; i < o.sparks; i++) {
      const a = -Math.PI / 2 + (n01() > 0.7 ? 0.2 : -0.8) * n01(); // 위 · 왼쪽으로(오른쪽 도장 자리 쪽으론 안 간다)
      const v = 150 + 170 * n01();
      put('pix', x0 + sgn() * 10 * u, g, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 900, life: 0.3 + 0.3 * n01(), size: 3.6 + 2.8 * n01(), v: 0.4, rot: n01() * 6.28, spin: sgn() * 9, c1: i % 3 ? LAMP : INK, bounce: 1 });
    }
    for (let i = 0; i < o.dust; i++) put('dust', x0 - i * 10 * u, g - 2, { life: 0.4 + 0.2 * n01(), size: (24 + 14 * n01()) * u, v: 9, c1: i % 2 ? INK : face, vx: -(14 + 30 * n01()), vy: -12 - 18 * n01(), drag: 1.2 });
    for (let i = 0; i < o.chips; i++) {
      put('leaf', x0 + sgn() * 12 * u, g - 2, { vx: -(40 * n01() + 10) + 12 * n01(), vy: -(90 + 110 * n01()), g: 700, life: 0.5 + 0.3 * n01(), size: (3.4 + 3 * n01()) * u * WEAPON_FX.SIZE, rot: n01() * 6.28, spin: sgn() * 8, c1: i % 2 ? INK : face, bounce: 1 });
    }
  });
}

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
    rush(x, y, k, c, HIT);
  },
  floor(x, y, k, c) {
    rush(x, y, k, c, FLOOR);
  },
  // 완파 — 휜 레일 위로 객차 넷이 달려 올라 하늘에서 앞등 한 점으로 끝난다
  destroy(x, y, k, c) {
    rush(x, y, k, c, DESTROY);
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
    bloom(x, y, _ang, k, c) {
      rush(x, y, k, c, BLOOM);
    },
  },
} satisfies Recipe;
