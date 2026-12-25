// 쇠사슬 완파 — 땅 네 군데서 솟은 사슬이 한가운데서 엇갈려 콱 물리고, 팽팽히 떨다가 구리 고리가 끊어지며 위로 휘날려 빠진다.
import { V, Mesh, Ribbons, Blobs, Splash, camera, createGL, clamp, lerp, ss, key, rng, rotAA, mulM, noise1 } from './core.js';
export const n = 34;
const CAM = camera([0, 190, 470], [0, 290, 0]);
const BITE = 3, SNAP = 13; // 물리는 프레임 · 끊어지는 프레임
const X0 = [0, 232, 0]; // 엇갈리는 자리

const MAT = `
uniform vec3 pt;
vec3 mat(int id,vec3 N,vec3 q,float l,vec3 P,float z,vec2 px,out float line){ line=0.; vec2 h=vec2(q.y*9.,q.x);
 if(id==1){ line=l<.0?1.:0.; return tone(l,.66,h,.22)>.5?PAPER:tone(l,.30,h,.3)>.5?G1:tone(l,.02,h,.34)>.5?G2:INK; }
 if(id==2){ line=l<-.1?1.:0.; return tone(l,.74,h,.2)>.5?PAPER:tone(l,.06,h,.34)>.5?pt:tone(l,-.22,h,.3)>.5?pt*.52:INK; }
 if(id==3){ line=l<.2?1.:0.; return tone(l,.60,h,.22)>.5?G1:tone(l,.28,h,.3)>.5?G2:tone(l,-.02,h,.34)>.5?G3:INK; } // 뒤 사슬은 한 톤 어둡게
 if(id==8) return l>.42?PAPER:l>-.05?G1:tone(l,-.4,q.xy,.5)>.5?G2:INK;
 return PAPER; }`;

/** 고리 하나 — X(점)로 놓는다. 긴 축 y. from~to = 남은 둘레(끊긴 고리) */
function link(M, X, k, m, from = 0, to = 1) {
  const a = 11 * k, R = 11.5 * k, r = 5.1 * k, C = 4 * a + 2 * Math.PI * R; // 곧은 토막 반 길이 · 굽은 반지름 · 굵기
  const at = (u) => { let s = ((u % 1) + 1) % 1 * C;
    if (s < 2 * a) return [[R, -a + s], [0, 1]]; s -= 2 * a;
    if (s < Math.PI * R) { const t = s / R; return [[Math.cos(t) * R, a + Math.sin(t) * R], [-Math.sin(t), Math.cos(t)]]; } s -= Math.PI * R;
    if (s < 2 * a) return [[-R, a - s], [0, -1]]; s -= 2 * a;
    const t = Math.PI + s / R; return [[Math.cos(t) * R, -a + Math.sin(t) * R], [-Math.sin(t), Math.cos(t)]]; };
  const full = to - from > 0.99, nu = Math.max(8, Math.round(26 * (to - from)));
  M.grid(nu, 9, (u, v) => { const [p, t] = at(lerp(from, to, u)), b = v * 6.28318, n0 = [t[1], -t[0]], cr = full ? r : r * Math.min(1, 0.25 + 6 * Math.min(u, 1 - u)); return { p: X([p[0] + n0[0] * Math.cos(b) * cr, p[1] + n0[1] * Math.cos(b) * cr, Math.sin(b) * cr]), uv: [u * C * (to - from), v, 0], m }; });
}

// 사슬 네 줄 — g 땅, t 꼭대기 칸 px와 깊이, c 엇갈리는 자리에서 비킨 만큼, k 고리 크기
const LINES = [
  { g: [-50, 0, -60], t: [246, -90, -70], c: [6, 20, -34], k: 0.86, m: 3, d: 0.5, ph: 3 },
  { g: [58, 0, -66], t: [112, -90, -60], c: [-6, 6, -40], k: 0.86, m: 3, d: 0.7, ph: 7 },
  { g: [-124, 0, 16], t: [334, -120, 150], c: [2, -6, 10], k: 1.12, m: 1, d: 0, ph: 1 },
  { g: [116, 0, 24], t: [22, -120, 165], c: [-2, 8, 34], k: 1.12, m: 1, d: 0.25, ph: 5 },
].map((o) => {
  const G = o.g, C = V.add(X0, o.c), T = CAM.at(...o.t), N = 90, up = [], tight = [];
  const mid = [lerp(C[0], T[0], 0.86), lerp(C[1], T[1], 0.36), lerp(C[2], T[2], 0.4)], K = [V.sub(G, V.mul(V.sub(C, G), 0.8)), G, C, mid, T, V.add(T, V.sub(T, mid))];
  for (let i = 0; i <= N; i++) { // 느슨한 길 = 네 점을 지나는 곡선, 팽팽한 길 = 꺾은 직선. 앞 40%가 땅에서 엇갈림까지
    const u = i / N, w = u < 0.36 ? u / 0.36 : u < 0.6 ? 1 + (u - 0.36) / 0.24 : 2 + (u - 0.6) / 0.4, j = Math.min(2, Math.floor(w)), t = w - j, [a, b, c, d] = K.slice(j, j + 4);
    up.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)));
    tight.push(u < 0.36 ? V.lerp(G, C, u / 0.36) : V.lerp(C, T, (u - 0.36) / 0.64));
  }
  return { ...o, up, tight, C, G };
});

export function create({ ss: s2, px }) {
  const gl = createGL(s2, px); gl.material(MAT);
  const x0 = CAM.px(X0);
  const roots = LINES.map((L, i) => { const p = CAM.px(L.G); return [
    new Splash({ x: p[0], y: p[1] - 2, n: 110, f0: L.d - 0.7, dir: 90, spread: 62, v0: 6, v1: 44, r0: 1, r1: 7, g: 2, drag: 0.16, life: 11, seed: 11 + i, w: 22 }),
    new Splash({ x: p[0], y: p[1] - 2, n: 90, f0: SNAP + 2.2 + L.d, dir: 90, spread: 58, v0: 6, v1: 46, r0: 1, r1: 7, g: 2, drag: 0.15, life: 12, seed: 41 + i, w: 26 })]; });
  const bite = new Splash({ x: x0[0], y: x0[1], n: 300, f0: BITE - 0.9, dir: 90, spread: 180, v0: 16, v1: 74, r0: 1.6, r1: 12, g: 0.8, drag: 0.32, life: 8, seed: 27, w: 34 });
  const snap = new Splash({ x: x0[0], y: x0[1], n: 520, f0: SNAP - 0.9, dir: 90, spread: 52, v0: 22, v1: 205, r0: 1.6, r1: 14, g: 1.2, drag: 0.27, life: 9, seed: 35, w: 84 });
  const drip = new Splash({ x: x0[0], y: x0[1], n: 70, f0: BITE - 0.6, dir: 90, spread: 180, v0: 14, v1: 60, r0: 1, r1: 5, g: 1.4, drag: 0.2, life: 10, seed: 63, w: 40 });
  const q = rng(515), bits = []; for (let i = 0; i < 46; i++) { // 튀는 고리 — 성한 것 · 끊긴 것. 몇 개는 보는 쪽으로
    const a = (q() - 0.5) * 2.7, v = 26 + 62 * q(), near = i % 6 === 2; bits.push({ p: [(q() - 0.5) * 50, X0[1] + (q() - 0.5) * 60, (q() - 0.5) * 30], v: [Math.sin(a) * v * 0.55, 20 + Math.max(0.1, Math.cos(a)) * v * 1.25, near ? 24 + q() * 16 : (q() - 0.35) * 12], ax: V.norm([q() - 0.5, q() - 0.5, q() - 0.5]), w: (q() - 0.5) * 1.5, ph: q() * 6, k: 0.62 + 0.55 * q(), m: i % 5 === 0 ? 2 : 1, cut: q() < 0.5 ? [q(), 0.45 + q() * 0.25] : null }); }
  const rocks = []; for (let i = 0; i < 40; i++) { const L = LINES[i % 4], late = i >= 20, a = (q() - 0.5) * 2, v = 6 + q() * 14; rocks.push({ f0: (late ? SNAP + 2.2 : 0) + L.d, p: V.add(L.G, [(q() - 0.5) * 24, 4, (q() - 0.5) * 16]), v: [Math.sin(a) * v, 12 + q() * 22, (q() - 0.2) * 9], r: 4 + q() ** 2 * 11, ax: [q() - 0.5, q() - 0.5, q() - 0.5], w: (q() - 0.5) * 0.9, s: i }); }

  /** 이 프레임의 길 — 느슨함과 팽팽함을 섞고 떤다 */
  function path(L, f) {
    const t = key(f, [[BITE - 1, 0], [BITE + 1, 0.72, 'out'], [BITE + 2, 1.06], [BITE + 3, 0.96], [BITE + 4, 1], [SNAP, 1.02]]);
    const shake = f >= BITE && f < SNAP ? key(f, [[BITE, 4.5], [BITE + 3, 1.2], [SNAP - 3, 1.6], [SNAP - 1, 4.2, 'in']]) : 0;
    const P = L.up.map((p, i) => { const r = V.lerp(p, L.tight[i], t), u = i / 90, w = Math.sin(u * 3.14159 * 5 + L.ph) * Math.sin(f * 2.7 + L.ph) * shake * Math.min(1, Math.abs(u - 0.36) * 6); return [r[0] + w, r[1], r[2]]; });
    const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + V.len(V.sub(P[i], P[i - 1])));
    const at = (s) => { if (s >= S[90]) { const d = V.norm(V.sub(P[90], P[89])); return { p: V.mad(P[90], d, s - S[90]), t: d }; } let i = 1; while (i < 90 && S[i] < s) i++; const k = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = P[Math.max(0, i - 2)], b = P[Math.min(90, i + 1)]; return { p: V.lerp(P[i - 1], P[i], k), t: V.norm(V.sub(b, a)) }; };
    return { at, L: S[90], sx: S[Math.round(0.36 * 90)] };
  }
  const turn = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];
  function chain(M, L, f) {
    const A = path(L, f), pitch = 33 * L.k, br = f - SNAP + 0.5;
    const head = key(f, [[L.d - 0.8, 0], [L.d + 0.4, A.sx * 0.72, 'out'], [L.d + 1.4, A.sx * 1.35, 'lin'], [L.d + 2.6, A.L + 60, 'in']]);
    const put = (j, p, T) => {
      const tw = (j % 2 ? 1.5708 : 0) + 0.5 + 0.28 * Math.sin(j * 0.9 + L.ph), S = V.norm(V.cross(T, [0, 0, 1])), U = V.cross(S, T), c = Math.cos(tw), sn = Math.sin(tw), ex = V.add(V.mul(S, c), V.mul(U, sn)), ez = V.add(V.mul(S, -sn), V.mul(U, c));
      const hot = L.m === 1 && j === hotJ, st = hot ? key(f, [[SNAP - 6, 1], [SNAP - 1, 1.3, 'in']]) : 1; // 구리 고리는 끊어지기 전에 늘어난다
      if (hot && br > 0) return;
      link(M, (v) => V.add(p, V.add(V.add(V.mul(ex, v[0] / st), V.mul(T, v[1] * st)), V.mul(ez, v[2]))), L.k * (hot ? 1.22 : 1), hot ? 2 : L.m);
    };
    const hotJ = Math.round(A.sx / pitch - 0.3), total = Math.ceil((A.L + 80) / pitch);
    if (br <= 0) { for (let j = 0; j < total; j++) { const s = (j + 0.3) * pitch; if (s > head) break; const F = A.at(s); put(j, F.p, F.t); } return; }
    // 끊어진 뒤 — 붙잡힌 끝(꼭대기 · 땅)에서 고리를 하나씩 이어 가며 끝으로 갈수록 크게 휘날린다
    const bend = (d) => Math.sin(d * 0.62 - br * 1.5 + L.ph) * 1.25 * Math.exp(-d / 5.5) * Math.min(1, br * 0.55);
    const up = 20 * br + 13 * br * br, dn = 9 * br + 6.5 * br * br;
    { let s = (total - 0.7) * pitch + up, F = A.at(s), p = F.p; for (let j = total - 1; j > hotJ; j--) { const T = turn(A.at(s).t, bend(j - hotJ)); put(j, p, T); p = V.mad(p, T, -pitch); s -= pitch; } }
    { let s = 0.3 * pitch - dn, p = V.mad(A.at(0).p, A.at(0).t, s); for (let j = 0; j < hotJ; j++) { const T = turn(A.at(Math.max(0, s)).t, -bend(hotJ - j) * 1.2); if (p[1] > -16) put(j, p, T); p = V.mad(p, T, pitch); s += pitch; } }
  }
  return { n, gl, frame(f) {
    gl.begin(); const R = new Ribbons();
    // 뒤: 솟을 때와 끊어질 때만 위로 긋는 결 · 빠진 자리에 남는 붓 자국(꼬리부터 걷힌다)
    { const q2 = rng(29), k = key(f, [[SNAP - 1, 0], [SNAP, 1], [SNAP + 5, 0, 'lin']]); if (k > 0.03) for (let i = 0; i < 40; i++) { const x = (q2() - 0.5) * 2, w = 1.6 + q2() ** 2 * 9, y0 = 330 - q2() * 210, sk = q2(); if (Math.abs(x) < 0.3 || sk > k + 0.15) continue; R.add([[180 + x * 270, -30, w * 1.6], [180 + x * 215, y0 * 0.5, w], [180 + x * lerp(215, 172, k), y0 * (0.5 + 0.5 * k), 0.4]], { c: 0, dry: 0.45, seed: i + 5, taper: [0, 0.5] }); } }
    for (const [i, L] of LINES.entries()) {
      const rise = f < BITE + 2, k = rise ? key(f, [[L.d - 0.8, 0], [L.d + 1.6, 1, 'out']]) : key(f, [[SNAP, 0], [SNAP + 2, 1, 'out']]); if (k < 0.03 || (!rise && f < SNAP)) continue;
      const off = rise ? key(f, [[L.d + 1.4, 0], [BITE + 2, 1, 'lin']]) : key(f, [[SNAP + 3 + L.d * 2, 0], [SNAP + 13 + L.d * 3, 1.05, 'io']]), P = rise ? L.up : L.tight, pts = [];
      for (let j = 0; j <= 45; j++) { const p = P[j * 2], c = CAM.px(p); pts.push([c[0], c[1], (rise ? 9 : 14) * L.k * CAM.F / c[2]]); }
      R.add(pts, { c: 0, dry: rise ? 0.75 : 0.6, seed: 3 + i * 4, t0: off, t1: k >= 1 ? 1 : k, taper: [0.04, 0.02] });
    }
    gl.ribbons(R);
    const b = new Blobs(); for (const r of roots) { r[0].draw(b, f); r[1].draw(b, f); }
    for (const L of LINES) { const p = CAM.px(L.G), w = key(f, [[L.d - 1, 0], [L.d, 20, 'out'], [L.d + 2, 26], [SNAP + 6, 25], [SNAP + 13, 0, 'in']]) * L.k; if (w > 1) for (let i = -5; i <= 5; i++) b.add(p[0] + i / 5 * w, p[1] - 2 + noise1(i * 3.1 + L.ph) * 3, w * 0.24 * (1 - 0.7 * Math.abs(i / 5))); }
    gl.ink(b, { gloss: 1 });
    if (f < SNAP) { const c = new Blobs(); bite.draw(c, f); gl.ink(c, { gloss: 1 }); }
    if (f >= SNAP - 1) { const c = new Blobs(); snap.draw(c, f); gl.ink(c, { gloss: 1 }); }
    const u = { pt: [0.827, 0.604, 0.384] }, M = new Mesh(400000);
    if (f < SNAP + 9) for (const L of LINES) chain(M, L, f);
    if (f >= SNAP) for (const c of bits) { const t = f - SNAP + 0.5, k = (1 - Math.exp(-0.1 * t)) / 0.1, p = [c.p[0] + c.v[0] * k, c.p[1] + c.v[1] * k - 1.9 * t * t, c.p[2] + c.v[2] * k], g = 1 - ss(14, 19, t); if (p[2] > 390 || p[1] < -30 || g < 0.05) continue; const Q = rotAA(c.ax, c.ph + c.w * t); link(M, (v) => V.add(p, mulM(Q, v)), c.k * g, c.m, ...(c.cut ? [c.cut[0], c.cut[0] + c.cut[1]] : [])); }
    for (const r of rocks) { const t = f - r.f0; if (t < 0 || t > 16) continue; const p = [r.p[0] + r.v[0] * t * 0.8, r.p[1] + r.v[1] * t - 1.75 * t * t, r.p[2] + r.v[2] * t]; if (p[1] < -14) continue; M.rock(p, r.r * (1 - ss(10, 16, t)), rotAA(r.ax, r.w * t + r.s), r.s + 1, 8); }
    gl.mesh(M, CAM, { f, u });
    { const c = new Blobs(); drip.draw(c, f); gl.ink(c, { gloss: 1 }); }
    gl.end();
  } };
}
