// 금고문 완파 — 발밑에서 문이 쿵 솟아 화면을 막고, 빗장이 철컥철컥 풀리고, 문이 젖혀지며 돈이 꼭대기까지 터진다.
import { V, Mesh, Ribbons, Blobs, Splash, camera, createGL, clamp, lerp, ss, key, rng, rotAA, mulM, mulMM, noise1, noise3 } from './core.js';
export const n = 35;
const CAM = camera([0, 210, 520], [0, 262, 0]);
const LAND = 3, OPEN = 10; // 문이 멎는 프레임 · 터지는 프레임
const R0 = 128, C = [0, 262, -30]; // 문 반지름 · 가운데

const MAT = `
uniform vec3 pt; uniform float dial; uniform sampler2D note;
vec3 steel(float l,vec2 h,vec3 a,vec3 b){ return tone(l,.50,h,.30)>.5?PAPER:tone(l,.10,h,.34)>.5?a:tone(l,-.22,h,.3)>.5?b:INK; }
vec3 mat(int id,vec3 N,vec3 q,float l,vec3 P,float z,vec2 px,out float line){ line=0.; float r=length(q.xy),a=atan(q.y,q.x);
 if(id==1){ // 문 앞면 — 층진 원판
  if(r>104.){ float s=fract(a/6.2832*24.+.5); if(length(vec2((s-.5)*r*6.2832/24.,r-116.))<4.6) return length(vec2((s-.5)*r*6.2832/24.-1.,r-117.))<2.2?PAPER:INK; return steel(l*.55+.30*sin(a*2.-.75)+.10*sin(a*5.+1.)+.06,vec2(r*2.2,a*40.),G1,G2); }
  if(r>98.) return INK;
  if(r>70.){ float s=fract(a/6.2832*60.+dial); float big=step(fract(a/6.2832*12.+dial/5.+.02),.04); if(r>86.&&s<.14) return INK; if(r>78.&&big>.5) return INK; if(abs(r-74.)<1.1) return INK; float sh=sin(a-.9); if(r>98.-10.*smoothstep(-.1,.9,-sh)*0.-9.*smoothstep(.15,.95,sin(a-.6))) return INK; if(fract(a/6.2832+.36)<.085&&r>75.) return mix(pt,PAPER,.55); return pt; }
  if(r>66.) return INK;
  float br=vn(vec2(a*26.,r*.12)); if(r>66.-15.*smoothstep(.1,.95,sin(a-.6))) return INK; float k=.5+.5*sin(a*2.-.9); return k+(br-.5)*.5>.78?PAPER:k+(br-.5)*.5>.35?G1:k+(br-.5)*.4>.12?G2:G3; }
 if(id==2) return steel(l,vec2(q.z*1.4,a*50.),G1,G2); // 옆 두께
 if(id==3) return steel(l,vec2(q.x*1.2,q.y*.6),G1,G2); // 빗장 · 손잡이
 if(id==4){ line=1.; if(r>104.) return l>.2?G2:G3; if(mod(r,17.)<1.5) return G2; float s=fract(a/6.2832*8.); if(r>40.&&abs(s-.5)<.012) return G2; return INK; } // 문 뒷면
 if(id==5){ vec2 u=vec2(q.x*.5+.5,q.y*.5+.5); float t=texture(note,u).r; float e=min(min(u.x,1.-u.x)*2.2,min(u.y,1.-u.y)); vec3 c=e<.07?PAPER:t>.5?INK:pt; if(l<-.25) c=c==PAPER?G1:c*.55; return c; } // 지폐
 if(id==6){ if(r>.80) return l>.1?PAPER:G1; if(r>.70) return INK; if(abs(q.x)<.13&&abs(q.y)<.42||(abs(q.y)<.13&&abs(q.x)<.42)) return INK; return l>.15?PAPER:G1; } // 동전
 if(id==7){ line=1.; return INK; }
 if(id==9){ line=1.; float s=fract(a/6.2832*16.); if(length(vec2((s-.5)*r*6.2832/16.,r-138.))<4.) return PAPER; if(abs(r-130.)<1.) return G1; return tone(l*.5+.4*sin(a*2.-.75),.62,vec2(r,a*40.),.3)>.5?G3:INK; }
 if(id==8) return l>.42?PAPER:l>-.05?G1:tone(l,-.4,q.xy,.5)>.5?G2:INK;
 return PAPER; }`;

export function create({ ss: s2, px }) {
  const gl = createGL(s2, px); gl.material(MAT);
  { // 지폐 무늬 — 지어낸 돈(건뿌 은행)
    const c = document.createElement('canvas'); c.width = 512; c.height = 232; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 232); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(256, 116, 66, 0, 7); g.stroke(); g.font = '92px disp'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('건', 256, 122); g.lineWidth = 8; for (const x of [70, 104, 408, 442]) { g.beginPath(); g.moveTo(x, 56); g.lineTo(x, 176); g.stroke(); } gl.texture('note', c); }
  const slam = new Splash({ x: 180, y: 596, n: 380, f0: -0.6, dir: 90, spread: 78, v0: 8, v1: 74, r0: 1.4, r1: 12, g: 2.1, drag: 0.17, life: 12, seed: 6, w: 110 });
  const slam2 = new Splash({ x: 180, y: 604, n: 160, f0: 1.2, dir: 90, spread: 74, v0: 10, v1: 52, r0: 1, r1: 6, g: 1.9, drag: 0.15, life: 12, seed: 16, w: 160 });
  const burst = new Splash({ x: 180, y: 330, n: 760, f0: OPEN - 0.9, dir: 90, spread: 104, v0: 40, v1: 190, r0: 2, r1: 21, g: 1.4, drag: 0.27, life: 11, seed: 27, w: 110 });
  // 돈 — 문 안에서 위로 뿜는다. 첫 뭉치는 두 프레임에 꼭대기까지, 몇 장은 보는 쪽으로 날아와 커진다
  const q = rng(303), cash = []; for (let i = 0; i < 330; i++) {
    const hit = i < 170, t0 = hit ? q() * 0.5 : 0.6 + q() * 7.5, u = (q() + q()) - 1, near = q() < 0.17, v = hit ? 50 + 175 * q() ** 0.8 : 80 + 130 * q();
    cash.push({ t0: OPEN - 0.25 + t0, p: [u * 58, 214 + q() * 84, -44 + q() * 30], v: [(u * 34 + (q() - 0.5) * 20) * (0.55 + v / 190), v * (1 - Math.abs(u) * 0.35), near ? 22 + q() * 34 : 2 + q() * 9], k: i % 5 === 4 ? 6 : 5, ax: V.norm([q() - 0.5, q() - 0.5, q() - 0.5]), w: (q() - 0.5) * 1.3, ph: q() * 9, s: 17 + q() * 6 }); }
  const bolts = []; for (let i = 0; i < 12; i++) bolts.push({ a: i / 12 * 6.2832 + 0.26, out: LAND + 2.2 + [0, 2, 1][i % 3] * 1.35 }); // 셋씩 철컥 · 철컥 · 철컥

  const puffs = bolts.map((b, i) => new Splash({ x: 180 + Math.cos(b.a) * 138, y: 610 - 262 - Math.sin(b.a) * 138 + 8, n: 26, f0: b.out + 0.2, dir: b.a * 57.2958, spread: 26, v0: 4, v1: 22, r0: 1, r1: 5, g: 0.5, drag: 0.25, life: 6, seed: 70 + i, w: 8 }));
  function door(M, f) {
    const y = key(f, [[-1, -330], [LAND - 0.6, 16, 'out'], [LAND + 0.6, 0], [LAND + 1.6, 3], [LAND + 2.4, 0]]), sc = key(f, [[-1, 0.42], [LAND - 0.6, 1.07, 'out'], [LAND + 0.8, 0.985], [LAND + 2, 1]]);
    const spinIn = key(f, [[-1, -2.6], [LAND, 0, 'out3']]); const kick = bolts.reduce((s, b) => s + (f >= b.out && f < b.out + 1 ? 0.33 : 0), 0);
    // 웅크렸다가(예비) 돈에 밀려 정중앙 위로 뒤집히며 날아간다
    const t = Math.max(0, f - OPEN + 0.45), suck = key(f, [[OPEN - 2.4, 1], [OPEN - 0.8, 0.93, 'out'], [OPEN, 1.04, 'in']]);
    const RT = rotAA([1, 0.12, 0.05], -0.2 - t * 0.52 + (f < LAND ? (LAND - f) * 0.12 : 0)), base = rotAA([0, 0, 1], spinIn);
    const X = (p) => { const v = mulM(RT, mulM(base, V.mul(p, sc * suck))); return [v[0] + C[0] + (kick ? Math.sin(f * 9) * 2.6 : 0), v[1] + C[1] + y + t * 34 + 5.2 * t * t, v[2] + C[2] + t * 34 + kick * 6]; };
    const Rz = (p) => X([p[0], p[1], p[2]]); const L = (pf, m, seg = 72, sharp = false, z0 = 0) => M.lathe(pf, m, (p) => Rz([p[0], -p[2], p[1] + z0]), seg, sharp, (t, yy, r) => { const a = t * 6.28318; return [Math.sin(a) * r, -Math.cos(a) * r, yy]; });
    L([[0, 14], [66, 14]].reverse(), 1); L([[70, 10], [66, 14]], 2); L([[98, 10], [70, 10]], 1); L([[104, 20], [98, 10]], 2); L([[R0 - 4, 20], [104, 20]], 1); L([[R0, 16], [R0 - 4, 20]], 2); L([[R0, -8], [R0, 16]], 2); L([[R0 - 12, -8], [R0, -8]], 4); L([[R0 - 12, -30], [R0 - 12, -8]], 2); L([[0, -30], [R0 - 12, -30]], 4);
    // 빗장 — 풀리면 안으로 쑥
    for (const b of bolts) { const o = key(f, [[b.out - 0.4, 30], [b.out, 36, 'out'], [b.out + 0.7, 2, 'in']]); const ca = Math.cos(b.a), sa = Math.sin(b.a), seg = 12; if (o < 3) continue; const P = (rr, t, r) => X([ca * rr - sa * Math.cos(t) * r, sa * rr + ca * Math.cos(t) * r, -19 + Math.sin(t) * r]);
      for (let i = 0; i < seg; i++) { const A = i / seg * 6.2832, B = (i + 1) / seg * 6.2832; M.quad(P(R0 - 16, A, 9), P(R0 - 16, B, 9), P(R0 - 8 + o, B, 9), P(R0 - 8 + o, A, 9), 3, [0, i * 5, 0], [0, i * 5 + 5, 0], [o, i * 5 + 5, 0], [o, i * 5, 0]); M.tri(X([ca * (R0 - 6 + o), sa * (R0 - 6 + o), -19]), P(R0 - 8 + o, A, 9), P(R0 - 8 + o, B, 9), 3); } }
    // 손잡이 바퀴 — 빗장이 풀릴 때마다 돈다
    const wa = key(f, [[LAND, 0], [LAND + 1.4, -0.35, 'io'], [LAND + 2.6, 1.6, 'out'], [LAND + 4, 3.2, 'out'], [LAND + 5.6, 5.4, 'out'], [30, 5.4]]); const RW = rotAA([0, 0, 1], wa), W = (p) => X(mulM(RW, p));
    const tor = (Rr, r, z) => M.grid(56, 10, (u, v) => { const A = u * 6.28318, B = v * 6.28318, k = Rr + Math.cos(B) * r; return { p: W([Math.cos(A) * k, Math.sin(A) * k, z + Math.sin(B) * r]), uv: [u * 200, v * 20, 0], m: 3 }; }); tor(46, 6.5, 44);
    for (let i = 0; i < 5; i++) { const A = i / 5 * 6.2832 + 0.3, R = rotAA([0, 0, 1], A); M.box([5, 26, 4.5], 3, (p) => W(mulM(R, [p[0] * (1 - p[1] * 0.006), p[1] + 26, p[2] + 40]))); M.grid(12, 8, (u, v) => { const a = u * 6.28318, b = v * 3.14159, r = 9; return { p: W(V.add(mulM(R, [0, 58, 44]), [Math.sin(b) * Math.cos(a) * r, Math.sin(b) * Math.sin(a) * r, Math.cos(b) * r])), uv: [u * 40, v * 20, 0], m: 3 }; }); }
    M.lathe([[17, 14], [17, 48], [11, 54], [0, 55]], 3, (p) => W([p[0], -p[2], p[1]]), 28);
    return X;
  }
  function frameRing(M, f) { // 문틀 — 문이 젖혀진 뒤에도 잠깐 남아 돈이 나오는 구멍이 된다
    const k = key(f, [[OPEN - 1, 1], [OPEN, 1.06, 'out'], [OPEN + 2, 1], [OPEN + 11, 1], [OPEN + 15, 0.02, 'in']]); if (k < 0.05) return;
    const X = (p) => [p[0] * k + C[0], p[1] * k + C[1], p[2] + C[2] - 14]; const L = (pf, m) => M.lathe(pf, m, (p) => X([p[0], -p[2], p[1]]), 72, false, (t, yy, r) => { const a = t * 6.28318; return [Math.sin(a) * r, -Math.cos(a) * r, yy]; });
    L([[R0 + 22, 6], [R0 - 3, 6]], 9); L([[R0 + 22, -22], [R0 + 22, 6]], 2); L([[R0 - 3, 6], [R0 - 3, -40]], 2); L([[R0 - 2, -40], [0, -40]], 7);
  }
  function money(M, f) {
    for (const c of cash) { const t = f - c.t0; if (t < 0) continue; const e = c.k === 6 ? 0.17 : 0.24, k = (1 - Math.exp(-e * t)) / e, g = c.k === 6 ? 3.2 : 2.1 + 0.7 * Math.sin(c.ph); const fl = c.k === 5 ? Math.sin(t * 0.55 + c.ph) * Math.min(t, 7) * 2.4 : 0;
      const p = [c.p[0] + c.v[0] * k + fl, c.p[1] + c.v[1] * k - 0.5 * g * t * t, c.p[2] + c.v[2] * k]; if (p[2] > 440 || p[1] < -30) continue; const gone = 1 - ss(20, 26, t); if (gone < 0.05) continue; const R = rotAA(c.ax, c.ph + c.w * t);
      if (c.k === 6) { const r = 9.5 * gone, X = (v) => V.add(p, mulM(R, v)); M.lathe([[r, -1.6], [r, 1.6]], 3, X, 16); for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const A = i / 16 * 6.2832, B = (i + 1) / 16 * 6.2832; M.tri(X([0, s * 1.6, 0]), X([Math.cos(A) * r, s * 1.6, Math.sin(A) * r]), X([Math.cos(B) * r, s * 1.6, Math.sin(B) * r]), 6, [0, 0, 0], [Math.cos(A), Math.sin(A), 0], [Math.cos(B), Math.sin(B), 0]); } }
      else { const w = c.s * gone, h = w * 0.46, bend = Math.sin(t * 0.7 + c.ph) * 0.9; M.grid(6, 1, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1; return { p: V.add(p, mulM(R, [a * w * (1 - 0.12 * bend * bend * a * a), b * h, bend * w * 0.42 * (a * a - 0.4) + a * a * a * w * 0.18])), uv: [a, b, 0], m: 5 }; }); } }
  }
  return { n, gl, frame(f) {
    gl.begin(); const R = new Ribbons();
    // 솟는 기세 — 문 아래로 끌려 올라오는 먹 획
    { const a = key(f, [[-1, 0], [1, 1, 'out'], [LAND + 1, 1], [LAND + 7, 0]]); const q2 = rng(7); if (a > 0.02) for (let i = 0; i < 15; i++) { const u = i / 14 * 2 - 1 + (q2() - 0.5) * 0.08, w = 5 + q2() * 13, top = 470 - q2() * 120, L = q2() * 0.4; R.add([[180 + u * 52, 612, w * 0.5], [180 + u * 80, (612 + top) / 2, w], [180 + u * 104, top, w * 0.9]], { c: i % 4 === 1 ? 1 : 0, dry: 0.55, seed: i + 2, t0: ss(LAND, LAND + 6 + L * 3, f), taper: [0.1, 0.05] }); } }
    { const q2 = rng(29), k = key(f, [[OPEN - 1, 0], [OPEN, 1], [OPEN + 5, 0, 'lin']]); if (k > 0.03) for (let i = 0; i < 46; i++) { const x = (q2() - 0.5) * 2, w = 1.6 + q2() ** 2 * 9, y0 = 380 - q2() * 230, sk = q2(); if (Math.abs(x) < 0.34 || sk > k + 0.15) continue; R.add([[180 + x * 270, -30, w * 1.6], [180 + x * 215, y0 * 0.5, w], [180 + x * 172, y0 * (0.5 + 0.5 * k), 0.4]], { c: 0, dry: 0.45, seed: i + 5, taper: [0, 0.5] }); } }
    gl.ribbons(R);
    const b = new Blobs(); slam.draw(b, f); gl.ink(b, { gloss: 1 });
    const u = { pt: [0.184, 0.55, 0.365], dial: key(f, [[LAND, 0], [LAND + 1.4, -0.6], [LAND + 5.6, 7, 'io'], [30, 7]]) };
    if (f >= OPEN - 1) { const M = new Mesh(30000); frameRing(M, f); gl.mesh(M, CAM, { f, u }); }
    if (f >= OPEN) { const c = new Blobs(); burst.draw(c, f); gl.ink(c, { gloss: 1 }); }
    const M = new Mesh(160000); if (f >= OPEN - 0.5) money(M, f); if (f < OPEN + 9) door(M, f); gl.mesh(M, CAM, { f, u });
    const b2 = new Blobs(); slam2.draw(b2, f); if (f < OPEN + 4) for (const p of puffs) p.draw(b2, f); gl.ink(b2, { gloss: 1 }); gl.end();
  } };
}
