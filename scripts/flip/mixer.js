// 레미콘 완파 — 드럼이 발밑 한가운데서 튀어나와 웅크렸다가 반죽을 꼭대기까지 쏜다. 반죽은 아래부터 굳고, 금 가고, 터진다.
import { V, Mesh, Ribbons, Blobs, Splash, camera, createGL, clamp, lerp, ss, key, rng, rotAA, mulM, noise1, noise3 } from './core.js';
export const n = 34;
const CAM = camera([0, 170, 430], [0, 300, 0]);
const BLAST = 5, SET0 = 15, CRACK = 21; // 쏘는 프레임 · 굳기 시작 · 깨지는 프레임

const MAT = `
uniform float spin; uniform vec3 pt;
vec3 mat(int id,vec3 N,vec3 q,float l,vec3 P,float z,vec2 px,out float line){ line=0.;
 if(id==1){ // 드럼 살 — 감아 도는 줄무늬
  float a=q.x,y=q.y; float s=fract(a*2.+y*.0125-spin); bool on=s<.42; float e=min(abs(s-.42),min(s,1.-s))/.0125; 
  vec3 c=on?pt:PAPER; if(e<1.15) c=INK;
  float w=fract(a*12.); if(!on&&w<.02) c=G2; // 철판 이음
  if(mod(y,34.)<1.1) c=INK; 
  float t=tone(l,.12,vec2(y*.9,a*300.),.5); if(t<.5) c=on?pt*.52:G2; float t2=tone(l,-.22,vec2(y*1.1,a*300.),.45); if(t2<.5) c=INK; 
  float g=step(.915,l)*step(l,.94); if(g>.5) c=PAPER; return c; }
 if(id==2){ line=0.; return l>.5?PAPER:l>.05?G1:l>-.2?G2:INK; } // 테
 if(id==3){ float s=fract(q.x*2.+q.y*.02-spin); return s<.18?G2:INK; } // 입 안
 if(id==6) return l>.42?PAPER:l>-.05?G1:tone(l,-.4,q.xy,.5)>.5?G2:INK; // 돌
 return PAPER; }`;

const PROF = [[0, 0], [40, 0], [52, 6], [70, 52], [76, 74], [74, 96], [44, 164], [40, 176]];
function drum(M, st) { // st = {y, sy, r, tilt, wob, bulge}
  const R = rotAA([1, 0, 0], st.tilt), R2 = rotAA([0, 0, 1], st.wob);
  const rad = (y) => 1 + st.bulge * Math.exp(-(((y - st.by) / 34) ** 2));
  const X = (p) => { const k = st.r * rad(p[1]) / Math.sqrt(st.sy); const q = mulM(R2, mulM(R, [p[0] * k, p[1] * st.sy * st.r, p[2] * k])); return [q[0], q[1] + st.y, q[2] - 62]; };
  const fine = []; for (let i = 0; i + 1 < PROF.length; i++) for (let j = 0; j < 4; j++) fine.push([lerp(PROF[i][0], PROF[i + 1][0], j / 4), lerp(PROF[i][1], PROF[i + 1][1], j / 4)]); fine.push(PROF[PROF.length - 1]);
  M.lathe(fine, 1, X, 56);
  for (const [y, r, h, w] of [[62, 76, 9, 7], [104, 72, 7, 6], [172, 41, 12, 8]]) M.lathe([[r - 2, y - h / 2], [r + w, y - h / 2], [r + w, y + h / 2], [r - 2, y + h / 2]], 2, X, 56, true);
  M.lathe([[41, 178], [36, 178], [30, 150], [22, 120], [0, 118]], 3, X, 40);
  return X;
}

export function create({ ss: s2, px }) {
  const gl = createGL(s2, px); gl.material(MAT);
  const pop = new Splash({ x: 180, y: 600, n: 300, f0: -0.6, dir: 90, spread: 80, v0: 8, v1: 60, r0: 1.4, r1: 10, g: 2.1, drag: 0.17, life: 12, seed: 5, w: 70 });
  const pop2 = new Splash({ x: 180, y: 604, n: 150, f0: 0.2, dir: 90, spread: 62, v0: 8, v1: 44, r0: 1, r1: 6, g: 1.9, drag: 0.15, life: 12, seed: 15, w: 90 });
  const boom = new Splash({ x: 180, y: 250, n: 460, f0: CRACK - 0.7, dir: 90, spread: 180, v0: 20, v1: 84, r0: 1.6, r1: 15, g: 1.3, drag: 0.24, life: 11, seed: 44, w: 80 });
  const end = new Splash({ x: 180, y: 596, n: 160, f0: 28.4, dir: 90, spread: 70, v0: 6, v1: 34, r0: 1, r1: 6, g: 1.9, drag: 0.15, life: 9, seed: 52, w: 60 });
  // 반죽 — 통 입에서 쏜 방울 뭉치(칸 px). 쏘는 방향이 좌우로 휘둘려 줄기가 채찍처럼 굽는다. SET0에서 시간이 멎는다
  const MX = 180, MY = 420, grains = []; { const q = rng(88); for (let i = 0; i < 2600; i++) {
    const first = i < 700, te = first ? q() * 0.5 : q() ** 0.9 * 11.4, u = (q() + q() + q()) / 1.5 - 1; // 가운데로 몰린 벌어짐
    const sway = 9 * Math.sin(te * 1.35 + 0.6) * ss(0.3, 2, te), wide = first ? 40 : 21; const a = 90 + sway + u * wide, k = noise3(a * 0.13, te * 0.8, 3.3), k2 = noise3(a * 0.31, te * 1.9, 8.1);
    const fast = 1 - Math.abs(u) ** 1.5 * 0.62, v = (first ? 60 + 150 * q() ** 0.7 : 95 + 85 * k) * fast * (0.65 + 0.6 * k2), th = (a + (q() - 0.5) * 2.4) * Math.PI / 180;
    grains.push({ te, x: MX + (q() - 0.5) * 34, vx: Math.cos(th) * v, vy: -Math.sin(th) * v, r: lerp(3, 17, q() ** 2.2) * (0.45 + 0.8 * k) * (first ? 0.9 : 1), dr: 0.10 + 0.05 * q() }); } }
  const T = (f) => (f < SET0 ? f : SET0 + (f - SET0) * 0.06) - BLAST + 0.95;
  const mud = (b, f, out, my = MY) => { const t0 = T(f); for (const g of grains) { const t = t0 - g.te; if (t < 0) continue; const k = (1 - Math.exp(-g.dr * t)) / g.dr, e = Math.exp(-g.dr * t), G = 3.1; const x = g.x + g.vx * k, y = MY + (my - MY) * Math.exp(-t * 0.8) + g.vy * k + 0.5 * G * t * t, vx = g.vx * e, vy = g.vy * e + G * t; if (y > 640 || y < -60 || x < -40 || x > 400) continue;
    const grow = 0.75 + 0.75 * ss(0, 5, t), die = 1 - ss(9, 15, t); const r = g.r * grow * die; if (r < 0.6) continue; if (out) out.push([x, y, r]); else b.add(x, y, r, vx * 0.55, vy * 0.55); } };
  const rocks = []; { const q = rng(61), o = []; mud(null, CRACK - 1, o); const put = []; for (const p of o.sort((a, b) => b[2] - a[2])) { if (p[2] < 5 || put.length > 150) continue; if (put.some((e) => Math.hypot(e[0] - p[0], e[1] - p[1]) < (e[2] + p[2]) * 0.8)) continue; put.push(p); const z = (q() - 0.4) * 60, w = CAM.at(p[0], p[1], z), d = V.norm([(p[0] - 180) + (q() - 0.5) * 70, (240 - p[1]) * 0.5 + (q() - 0.1) * 90, 30 + (q() - 0.3) * 90]), v = 8 + q() ** 1.6 * 34;
    rocks.push({ p: w, v: V.mul(d, v), r: p[2] * (1.35 + q() * 0.9), sq: [0.75 + q() * 0.6, 0.55 + q() * 0.6, 0.35 + q() * 0.4], ax: [q() - 0.5, q() - 0.5, q() - 0.5], w: (q() - 0.5) * 1.1, s: rocks.length }); } }

  return { n, gl, frame(f) {
    gl.begin();
    // 드럼 몸짓: 튀어나옴 → 웅크림(예비) → 쏘며 쭉 → 떨림 → 터질 때 움찔 → 쏙
    const st = { y: key(f, [[-1, -60], [1, 22, 'out'], [2.5, 0], [30, 0]]), r: key(f, [[-1, 0.3], [1, 1.08, 'out'], [2, 1], [26, 1], [28, 1.12, 'out'], [30, 0.05, 'in']]), sy: key(f, [[-1, 1.3], [1, 1.22], [2.6, 0.86], [4, 0.66, 'out'], [5, 1.34, 'out5'], [7, 0.98], [8.5, 1.05], [20, 1.02], [21, 0.8, 'out'], [23, 1.1], [25, 1], [27, 0.7], [30, 1.3]]),
      tilt: key(f, [[0, 0.1], [4, 0.24], [5, 0.38, 'out'], [8, 0.3], [21, 0.3], [30, 0.1]]), wob: 0, bulge: 0, by: 80 };
    if (f > 4 && f < SET0) { st.wob = Math.sin(f * 2.5) * 0.022; const c = ((f - 5) % 5.5) / 5.5; st.bulge = 0.2 * (1 - c * 0.4); st.by = lerp(20, 165, c); }
    if (f >= 2 && f <= 4.5) { st.bulge = 0.16; st.by = 60; }
    const spin = key(f, [[0, 0], [4, 0.5, 'in'], [SET0, 3.9, 'lin'], [CRACK, 4.6, 'out'], [30, 5]]);
    // 뒤: 집중선(쏘는 순간만) + 먹 튐
    const R = new Ribbons(); { const q = rng(19); const k = key(f, [[BLAST - 1, 0], [BLAST, 1], [BLAST + 4, 0, 'lin']]) + key(f, [[CRACK - 1, 0], [CRACK, 1], [CRACK + 4, 0, 'lin']]);
      if (k > 0.02 && k <= 1.01) for (let i = 0; i < 40; i++) { const x = (q() - 0.5) * 2, w = 1.5 + q() ** 2 * 8, y0 = 330 - q() * 210, sk = q(); if (Math.abs(x) < 0.3 || sk > k + 0.15) continue; R.add([[180 + x * 260, -30, w * 1.6], [180 + x * 205, y0 * 0.5, w], [180 + x * 165, y0 * (0.5 + 0.5 * k), 0.4]], { c: 0, dry: 0.45, seed: i + 5, taper: [0, 0.5] }); } }
    gl.ribbons(R);
    const b = new Blobs(); pop.draw(b, f); if (f < 30) for (let i = -8; i <= 8; i++) b.add(180 + i / 8 * key(f, [[-1, 0], [0, 46, 'out'], [2, 66, 'back'], [26, 60], [31, 0, 'in']]), 602 + noise1(i * 3.1 + f * 0.6) * 4, 11 * (1 - 0.65 * Math.abs(i / 8)));
    gl.ink(b, { gloss: 1 });
    { const c = new Blobs(); boom.draw(c, f); gl.ink(c, { gloss: 1 }); }
    // 3D
    const M = new Mesh(160000), u = { spin, pt: [0.76, 0.094, 0.357] }; let X = null;
    if (st.r > 0.08) X = drum(M, st);
    gl.mesh(M, CAM, { f, u }); M.n = 0;
    if (f >= BLAST && f < CRACK) { // 입 안에서 솟게 — 통 위에 반죽을 얹고 앞테를 다시 덮는다
      const c = new Blobs(), m = CAM.px(X([0, 168, 0])); mud(c, f, null, m[1] + 6); gl.liquid(c, { setY: key(f, [[SET0 - 0.5, -200], [SET0, 230], [CRACK - 2, 760, 'in']]), crack: key(f, [[SET0 + 1, 0], [CRACK - 1, 0.17, 'in']]) });
      M.lathe([[39, 164], [49, 166], [49, 178], [39, 178]], 2, X, 56, true); const h = new Mesh(9000); for (let i = 0; i < M.n; i += 3) { const a = (M.a[i * 11 + 6] + M.a[i * 11 + 17] + M.a[i * 11 + 28]) / 3; if (Math.cos(a * 6.2832) < 0.02) continue; h.a.set(M.a.subarray(i * 11, (i + 3) * 11), h.n * 11); h.n += 3; } M.n = 0; gl.mesh(h, CAM, { f, u, halo: 0 });
    }
    if (f >= CRACK) for (const r of rocks) { const t = f - CRACK + 0.35, k = (1 - Math.exp(-0.1 * t)) / 0.1; const p = [r.p[0] + r.v[0] * k, r.p[1] + r.v[1] * k - 2.0 * t * t, r.p[2] + r.v[2] * k * 0.7]; if (p[2] > 385) continue; M.rock(p, r.r * (1 - ss(10, 14, t)), rotAA(r.ax, r.w * t + r.s), r.s + 1, 6, r.sq); }
    gl.mesh(M, CAM, { f, u });
    const b2 = new Blobs(); pop2.draw(b2, f); end.draw(b2, f); gl.ink(b2, { gloss: 1 }); gl.end();
  } };
}
