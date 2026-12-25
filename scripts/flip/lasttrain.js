// 막차 완파 — 발밑 한가운데가 열리고 불 켠 막차가 용처럼 솟아 얼굴을 들이민 뒤 화면 꼭대기를 뚫고 나간다.
import { V, Mesh, Ribbons, Blobs, Splash, camera, createGL, clamp, lerp, ss, key, rng, rotAA, mulMM, noise1 } from './core.js';

const HW = 44, B0 = -34, B1 = 50, LOCO = 176, CAR = 190, GAP = 12, NCAR = 5;
export const n = 30;

// ── 길 ── 두 갈래: 얼굴을 들이미는 길 A → 꼭대기로 빠지는 길 B. f15 언저리에 A가 B로 휜다
const CA = [[0, -640, -70], [0, -210, -70], [0, 0, -70], [70, 100, -86], [76, 214, -92], [-28, 306, -70], [-96, 338, 20], [-64, 316, 130], [-8, 268, 236], [0, 224, 306], [0, 206, 380], [0, 194, 450], [0, 186, 520]];
const CB = [[0, -640, -70], [0, -210, -70], [0, 0, -70], [58, 92, -20], [70, 182, 70], [24, 262, 160], [-34, 332, 232], [-26, 420, 282], [0, 530, 310], [0, 650, 322], [0, 800, 330], [0, 1000, 330], [0, 1200, 330]];
let PTS, S, S0, LEN;
function setPath(k) {
  const cp = CA.map((p, i) => V.lerp(p, CB[i], k)); PTS = [];
  const cr = (a, b, c, d, t) => [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3));
  for (let i = 1; i + 2 < cp.length; i++) for (let j = 0; j < 40; j++) PTS.push(cr(cp[i - 1], cp[i], cp[i + 1], cp[i + 2], j / 40));
  S = [0]; for (let i = 1; i < PTS.length; i++) S.push(S[i - 1] + V.len(V.sub(PTS[i], PTS[i - 1])));
  S0 = S[40]; LEN = S[S.length - 1] - S0; // CP[2] = 발 자리 = 0
}
const at = (s) => { const q = s + S0; if (q < 0) return V.mad(PTS[0], [0, 1, 0], q); let a = 0, b = S.length - 1; if (q >= S[b]) return V.mad(PTS[b], V.norm(V.sub(PTS[b], PTS[b - 1])), q - S[b]); while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= q) a = m; else b = m; } return V.lerp(PTS[a], PTS[b], (q - S[a]) / (S[b] - S[a])); };
setPath(0);
const POSE = (() => { let b = 0, d = 1e9; for (let s = 0; s < LEN; s += 4) { const e = V.len(V.sub(at(s), CA[9])); if (e < d) { d = e; b = s; } } return b; })();
let morph = 0;
const roll = (s) => lerp(key(s, [[0, -1.15], [POSE * 0.45, -0.8], [POSE * 0.8, -0.18], [POSE, 0]]), key(s, [[0, -1.15], [500, -1.3], [900, -1.45]]), morph);
function frame(s, w = 16) {
  const T = V.norm(V.sub(at(s + w), at(s - w))); let U = V.norm(V.cross(T, [1, 0, 0])), R = V.cross(U, T); const a = roll(s), c = Math.cos(a), k = Math.sin(a);
  return { p: at(s), T, R: V.add(V.mul(R, c), V.mul(U, k)), U: V.add(V.mul(U, c), V.mul(R, -k)) };
}

// ── 단면 ── 둥근 상자
const SEC = []; { const r = [15, 15, 7, 7], c = [[HW - 15, B1 - 15, 0], [-HW + 15, B1 - 15, 1], [-HW + 7, B0 + 7, 2], [HW - 7, B0 + 7, 3]]; for (let q = 0; q < 4; q++) for (let i = 0; i <= 6; i++) { const t = (q + i / 6) * Math.PI / 2; SEC.push([c[q][0] + Math.cos(t) * r[q], c[q][1] + Math.sin(t) * r[q]]); } SEC.push(SEC[0]); }

function car(M, X, len, id, o = {}) {
  const nu = Math.ceil(len / 7), nose = o.nose ?? 0;
  const k = (u) => (nose && u < nose ? lerp(0.86, 1, Math.sqrt(u / nose)) : 1);
  const lean = (u, b) => (nose && u < nose ? (1 - u / nose) * Math.max(0, b) * 0.22 : 0);
  const P = (i, j) => { const u = (i / nu) * len, q = SEC[j], a = q[0] * k(u), b = q[1] * lerp(1, k(u), 0.6); const w = X(a, b, u + lean(u, b)); return { ...w, uv: [a, b, u], m: id }; };
  const cols = SEC.length - 1;
  M.grid(nu, cols, (u, v, i, j) => { const w = P(i, j); return { p: w.p, uv: w.uv, m: id, c: w.c }; });
  // 앞 · 뒤 판
  for (const e of [0, nu]) { const c = X(0, 6, e ? len : lean(0, 6)); for (let j = 0; j < cols; j++) { const A = P(e, j), B = P(e, j + 1); M.tri(c.p, e ? B.p : A.p, e ? A.p : B.p, e ? 9 : nose ? 3 : 9, [0, 6, e ? 1 : 0], e ? [B.uv[0], B.uv[1], 1] : A.uv, e ? [A.uv[0], A.uv[1], 1] : B.uv, c.c, e ? B.c : A.c, e ? A.c : B.c); } }
}
function boxAt(M, X, c, h, m, sk = null) { // 물체 자리 상자(휘어진 자리로 옮긴다)
  M.box(h, m, (p) => { const q = sk ? sk(p) : p; return X(c[0] + q[0], c[1] + q[1], c[2] - q[2]).p; });
}
function wheel(M, X, u, side, f) {
  const seg = 18, r = 13, a0 = side * (HW - 10), a1 = side * (HW + 3);
  for (let i = 0; i < seg; i++) { const A = i / seg * 6.2832, B = (i + 1) / seg * 6.2832; const p = (a, t, q) => X(a, B0 - 6 + Math.sin(t) * q, u + Math.cos(t) * q).p; const c = X(a1, B0 - 6, u).p;
    M.quad(p(a0, A, r), p(a0, B, r), p(a1, B, r), p(a1, A, r), 5); const ua = [Math.cos(A - f) * r, Math.sin(A - f) * r, 1], ub = [Math.cos(B - f) * r, Math.sin(B - f) * r, 1]; M.tri(c, p(a1, A, r), p(a1, B, r), 5, [0, 0, 1], ua, ub); }
}
function lamp(M, X, a, b, r) {
  const seg = 28; const p = (t, q, d) => X(a + Math.cos(t) * q, b + Math.sin(t) * q, d).p;
  for (let i = 0; i < seg; i++) { const A = i / seg * 6.2832, B = (i + 1) / seg * 6.2832; M.quad(p(A, r, 6), p(B, r, 6), p(B, r, -7), p(A, r, -7), 5); M.quad(p(A, r, -7), p(B, r, -7), p(B, r * 0.8, -7), p(A, r * 0.8, -7), 5); M.tri(X(a, b, -5).p, p(A, r * 0.8, -5), p(B, r * 0.8, -5), 7, [0, 0, 0], [Math.cos(A), Math.sin(A), 0], [Math.cos(B), Math.sin(B), 0]); }
}

const MAT = `
uniform sampler2D sign,tail; uniform float smear; uniform vec3 pt;
vec3 side(vec3 q,float l,vec2 px,bool loco,out float line){ line=1.; float b=q.y,u=q.z; vec3 c=INK; float dr=dry(vec2(b*1.5,u*1.3));
 float hb=step(.5,vn(vec2(u*.03+b*.0,b*1.7)))*smear;
 c=ramp(l*.62-.50+dr*1.2);
 float ax=abs(q.x);
 if(b>43.) { c=ramp(l*.8+.02+dr); if(mod(u,13.)<1.2) c=G3; return c; }
 if(ax<38.) { c=G3; if(mod(u,9.)<3.) c=INK; return c; }
 // 허리띠 — 종이색 두 줄
 if(abs(b+3.)<1.4||abs(b-39.)<.7) return ramp(l*.6+.42+dr);
 float per=loco?1e3:27.; float uu=loco?u-86.:mod(u-14.,per)-per*.5; vec2 w=loco?vec2(34.,8.):vec2(10.2,11.); vec2 wc=loco?vec2(0.,20.):vec2(0.,20.);
 float d=rbox(vec2(uu,b),wc,w,3.);
 if(smear>.01&&!loco){ float st=vn(vec2(u*.02,b*.9)); if(abs(b-20.)<10.5) return st>.34?pt:INK; }
 if(d<0.){ // 불 켠 창 — 밝은 띠 하나, 사람 그림자 가끔
  if(loco){ if(mod(uu+90.,17.)<2.) return INK; }
  float id=floor((u-14.)/per); float man=h21(vec2(id,3.7)); vec2 h=vec2(uu-(man-.5)*7.,b-16.);
  if(!loco&&man>.45){ if(length(h-vec2(0,2.))<3.6||(abs(h.x)<5.4&&h.y<-2.4)) return INK; }
  float gk=fract((uu+b)*.045+.2); return tint(pt,.46+dr*.9+(gk<.18?.34:0.)-smoothstep(-2.2,0.,d)*.5); }
 if(d<1.1) return ramp(l*.5+.10+dr);
 if(b<-6.&&b>-30.){ if(mod(u,24.)<1.1) return G2; if(length(vec2(mod(u,8.)-4.,b+10.))<.8) return G1; }
 return c; }
vec3 face(vec3 q,float l,out float line){ line=0.; vec2 p=q.xy; vec2 m=vec2(abs(p.x),p.y);
 float dr=dry(vec2(p.x*1.1,p.y*2.6)); vec3 c=ramp(.50+l*.42+dr*1.25-smoothstep(26.,44.,m.x)*.30); if(p.y<-4.) c=INK;
 // 노란 빗금 — 아래쪽 이마
 if(p.y<-4.&&p.y>-22.) c=mod(m.x+p.y*1.0+60.,15.)<7.5?tint(pt,.40+dr*1.3-smoothstep(28.,44.,m.x)*.3):INK;
 if(abs(p.y+4.)<1.1||abs(p.y+22.)<1.1) return INK;
 // 성난 앞창 — 안쪽이 내려간 두 눈
 float top=30.-(1.-smoothstep(2.,34.,m.x))*9., bot=8.+ (1.-smoothstep(2.,34.,m.x))*1.5; float inx=smoothstep(0.,1.,step(3.2,m.x)*step(m.x,34.5));
 if(inx>.5&&p.y<top&&p.y>bot){ float e=min(min(top-p.y,p.y-bot),min(m.x-3.2,34.5-m.x)); if(e<1.) return INK; float g=fract((p.x*.9+p.y*1.0)*.035+.18); return tint(pt,.42+dr*.8+((g<.14||(g>.2&&g<.24))?.32:0.)-smoothstep(5.,0.,top-p.y)*.55); }
 if(m.x<36.&&p.y<top+1.5&&p.y>bot-1.2&&m.x>1.8) return G3;
 // 가운데 금 · 나사
 if(abs(p.x)<.7&&p.y<8.) return INK; if(length(vec2(m.x-39.,mod(p.y,9.)-4.5))<.9) return INK;
 return c; }
vec3 mat(int id,vec3 N,vec3 q,float l,vec3 P,float z,vec2 px,out float line){ line=0.;
 if(id==1) return side(q,l,px,true,line);
 if(id==2) return side(q,l,px,false,line);
 if(id==3) return face(q,l,line);
 if(id==4) return ramp(l*1.0+.16+dry(vec2(P.x*1.6,P.y*2.)));
 if(id==5){ line=1.; float r=length(q.xy); if(q.z>.5){ float k=l*.6+.05+dry(vec2(r*2.,atan(q.y,q.x)*20.)); if(r<3.) return ramp(k+.4); if(r>10.) return ramp(k+.1); return fract(atan(q.y,q.x)*.9549)<.26?ramp(k):INK; } return ramp(l*.8-.25); }
 if(id==6) return stone(l,q);
 if(id==7){ float r=length(q.xy); return r<.42?PAPER:r<.72?mix(pt,PAPER,.4):pt; }
 if(id==8){ vec2 u=vec2(q.x/52.+.5,q.y/17.+.5); float t=texture(sign,u).r; return t>.5?pt:INK; }
 if(id==9){ line=1.; if(q.z>.5){ vec2 u=vec2(q.x/60.+.5,(q.y-8.)/60.+.5); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.&&texture(tail,u).r>.5) return pt; float bx=abs(rbox(q.xy,vec2(0,8),vec2(33,32),6.)); return bx<1.2?PAPER:INK; } return length(q.xy-vec2(0,6))<9.&&q.z>.5?G2:INK; }
 if(id==10){ line=1.; return INK; }
 return PAPER; }`;

const CAM = camera([0, 150, 430], [0, 300, 0]);
export function create({ ss: s2, px }) {
  const gl = createGL(s2, px); gl.material(MAT);
  const sg = document.createElement('canvas'); sg.width = 416; sg.height = 136; const g = sg.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 416, 136); g.fillStyle = '#fff'; g.font = '118px disp'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(208, 74); g.scale(1.35, 1); g.fillText('막차', 0, 0); g.restore(); gl.texture('sign', sg);
  const tg = document.createElement('canvas'); tg.width = tg.height = 256; const h = tg.getContext('2d'); h.fillStyle = '#000'; h.fillRect(0, 0, 256, 256); h.fillStyle = '#fff'; h.font = '230px disp'; h.textAlign = 'center'; h.textBaseline = 'middle'; h.fillText('끝', 128, 138); gl.texture('tail', tg);
  const foot = CAM.px([0, 4, -70]);
  const crown = [
    new Splash({ x: 180, y: 602, n: 260, f0: -0.6, dir: 90, spread: 74, v0: 6, v1: 58, r0: 1.2, r1: 9, g: 2.0, drag: 0.16, life: 13, seed: 3, w: 40 }),
    new Splash({ x: 180, y: 604, n: 120, f0: 1.4, dir: 90, spread: 40, v0: 14, v1: 64, r0: 1, r1: 6, g: 1.7, drag: 0.13, life: 14, seed: 8, w: 50 }),
  ];
  const smack = new Splash({ x: 180, y: 200, n: 420, f0: 4.4, dir: 90, spread: 180, v0: 26, v1: 78, r0: 2, r1: 17, g: 0.9, drag: 0.3, life: 9, seed: 23, w: 60 });
  // 뚫고 나가며 튀는 덩이
  const rd = rng(77), rocks = []; for (let i = 0; i < 26; i++) { const a = (rd() - 0.5) * 2.4, v = 10 + rd() * 20; rocks.push({ f0: 2 + Math.floor(rd() * 5), p: [(rd() - 0.5) * 90, 150 + rd() * 170, -40 + rd() * 90], v: [Math.sin(a) * v, 6 + rd() * 16, 4 + rd() * 14], r: 5 + rd() ** 2 * 17, ax: [rd() - 0.5, rd() - 0.5, rd() - 0.5], w: (rd() - 0.5) * 0.9, s: i }); }
  const headAt = (f) => key(f, [[1, -20], [2, 100, 'lin'], [5, POSE * 0.9, 'out'], [6, POSE + 8, 'out'], [7.5, POSE - 6], [12, POSE + 10, 'lin'], [14, POSE - 34, 'io'], [16, POSE + 120, 'in'], [40, POSE + 120 + 24 * 108, 'lin']]);

  return { n, gl, frame(f) {
    gl.begin(); morph = key(f, [[13, 0], [16.5, 1]]); setPath(morph); const hs = headAt(f), fast = clamp((f - 15) / 3), jig = f > 6 && f < 15 ? 1.6 : 0;
    // 1. 뒤쪽 먹 — 앞등 두 줄기(예비) · 솟은 길을 따라 남는 붓 자국
    const R = new Ribbons();
    const beam = key(f, [[-1, 0], [0, 0.62, 'out'], [1, 1, 'out'], [3, 1], [5, 0, 'in']]);
    if (f <= 4) for (const s of [-1, 1]) { const w = key(f, [[0, 9], [1, 15], [3, 11], [5, 1]]); const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([180 + s * lerp(13, 58, t * beam), 606 - 720 * beam * t, w * lerp(0.35, 1.5, t)]); } R.add(pts, { c: 3, dry: 0.05, seed: 4 + s, taper: [0.01, f < 1 ? 0.12 : 0] }); }
    const tail = clamp((f - 21) / 11), n0 = 60;
    if (f >= 3) for (const [off, w, dry, sd, c] of [[-66, 13, 0.62, 2, 0], [64, 11, 0.7, 5, 0], [-84, 5, 0.85, 9, 0], [86, 4, 0.9, 12, 0], [0, 15, 0.8, 21, 0]]) {
      if (off === 0 && f < 17) continue; // 차 밑 자국은 지나간 뒤에
      const top = clamp((hs + 30) / LEN), pts = [], Lm = Math.min(LEN, 1150);
      for (let i = 0; i <= n0; i++) { const s = (i / n0) * Lm, F = frame(s, 40); if (s > hs - 20 || (morph < 0.5 && s > POSE * 0.75)) break; const p = CAM.px(V.add(F.p, V.add(V.mul(F.R, off), V.mul(F.U, -18)))); pts.push([p[0], p[1], w * CAM.F / p[2]]); }
      for (let k = 0; k < 40; k++) for (let i = 1; i + 1 < pts.length; i++) for (let q = 0; q < 3; q++) pts[i][q] = (pts[i - 1][q] + 2 * pts[i][q] + pts[i + 1][q]) / 4;
      if (pts.length > 3) R.add(pts, { c, dry, seed: sd, t0: tail ** 1.4, t1: 1, taper: [0.05, 0.12] });
    }
    if (f >= 5 && f <= 12) { const q = rng(41), k = key(f, [[4, 0], [5, 1, 'out'], [7, 0.86], [12, 0.1, 'in']]); for (let i = 0; i < 44; i++) { // 집중선 — 가장자리에서만, 들쭉날쭉
      const a = q() * 6.2832, ca = Math.cos(a), sa = Math.sin(a), rr = 1 / Math.hypot(ca / 128, sa / 215), L0 = rr * (1 + q() * 0.5 + (1 - k) * 0.9), L1 = 520, w = 1.4 + q() ** 2 * 8, sk = q(); if (sk > 0.2 + k) continue; if (sa > 0.55 || L0 > L1 - 20) continue;
      R.add([[180 + ca * L1, 215 + sa * L1, w * 1.7], [180 + ca * (L0 + L1) / 2, 215 + sa * (L0 + L1) / 2, w], [180 + ca * L0, 215 + sa * L0, 0.4]], { c: 0, dry: 0.45, seed: i + 60, taper: [0, 0.5] }); } }
    gl.ribbons(R);
    if (f >= 5 && f < 12) { const q = new Blobs(); smack.draw(q, f); gl.ink(q); }
    // 2. 발밑 구멍 + 먹 왕관(뒤 겹)
    const b = new Blobs(); const hole = key(f, [[-1, 0], [0, 26, 'out'], [2, 44, 'back'], [16, 40], [24, 0, 'in']]);
    if (hole > 1) for (let i = -8; i <= 8; i++) b.add(180 + i / 8 * hole * (1 + 0.1 * noise1(i + f)), 603 + noise1(i * 3.1 + f * 0.7) * 3, hole * 0.2 * (1 - 0.7 * Math.abs(i / 8)));
    crown[0].draw(b, f); gl.ink(b);
    // 3. 막차
    const M = new Mesh(120000);
    const X = (off) => (a, b2, u) => { const s = hs - off - u, q = Math.min(s, hs - 46), F = frame(q, off ? 16 : 40); const j = jig ? [Math.sin(f * 2.4) * jig, Math.cos(f * 3.1) * jig, 0] : [0, 0, 0]; return { p: V.add(V.add(V.mad(F.p, F.T, s - q), j), V.add(V.mul(F.R, a), V.mul(F.U, b2))), c: s }; };
    if (hs > 0) {
      const L = X(0);
      if (hs - LOCO < LEN) {
        car(M, L, LOCO, 1, { nose: 26 });
        // 차양 · 행선판 · 등 · 쟁기
        boxAt(M, L, [0, 41, 8], [28, 9.5, 9], 10); { const c = [[-26, 33], [26, 33], [26, 50], [-26, 50]].map(([a, b2]) => L(a, b2, -1.6)); M.quad(c[0].p, c[1].p, c[2].p, c[3].p, 8, [-26, -8.5, 0], [26, -8.5, 0], [26, 8.5, 0], [-26, 8.5, 0]); }
        lamp(M, L, -28, -13, 10.5); lamp(M, L, 28, -13, 10.5); lamp(M, L, 0, 60, 7);
        { // 쟁기 — 가운데가 앞으로 나온 쐐기. 아래로 갈수록 앞으로 뻗는다
          const w = HW - 1, T = B0 + 7, Bt = B0 - 21; const P = (a, b2, u) => L(a, b2, u).p, m = 8;
          for (const s of [-1, 1]) for (let i = 0; i < m; i++) { // 살 하나씩 — 사이로 그늘이 보인다
            const e = (k) => { const t = k / m; return { a: s * w * t, ut: lerp(-9, 4, t), ub: lerp(-30, -4, t), bb: lerp(Bt, Bt + 5, t) }; }; const A = e(i + 0.12), B = e(i + 0.86), D = 3.5;
            const f0 = P(A.a, T, A.ut), f1 = P(B.a, T, B.ut), f2 = P(B.a, B.bb, B.ub), f3 = P(A.a, A.bb, A.ub), g2 = P(B.a, B.bb - 2, B.ub + D), g3 = P(A.a, A.bb - 2, A.ub + D);
            if (s > 0) { M.quad(f3, f2, f1, f0, 4); M.quad(g3, g2, f2, f3, 4); } else { M.quad(f2, f3, f0, f1, 4); M.quad(g2, g3, f3, f2, 4); }
          }
          boxAt(M, L, [0, T + 1, 2], [w, 3.2, 9], 5); for (const s of [-1, 1]) M.quad(P(0, T, -4), P(s * w, T, 7), P(s * w, Bt + 7, 0), P(0, Bt + 3, -22), 10);
        }
        for (const u of [38, 66, 112, 140]) for (const s of [-1, 1]) wheel(M, L, u, s, hs * 0.07);
      }
      for (let i = 0; i < NCAR; i++) { const off = LOCO + GAP + i * (CAR + GAP); if (hs - off < 0 || hs - off - CAR > LEN) continue; const C = X(off); car(M, C, CAR, 2); boxAt(M, C, [0, 8, -GAP / 2], [30, 32, GAP / 2 + 2], 10); for (const u of [30, 58, CAR - 58, CAR - 30]) for (const s of [-1, 1]) wheel(M, C, u, s, hs * 0.07); }
    }
    for (const r of rocks) { const t = f - r.f0; if (t < 0 || t > 20) continue; const k = (1 - Math.exp(-0.09 * t)) / 0.09; const p = [r.p[0] + r.v[0] * k, r.p[1] + r.v[1] * k - 0.95 * t * t, r.p[2] + r.v[2] * k]; if (p[2] > 390) continue; M.rock(p, r.r * (1 - ss(13, 20, t)), rotAA(r.ax, r.w * t + r.s), r.s + 1, 6); }
    gl.mesh(M, CAM, { f, u: { smear: fast, pt: [1, 0.824, 0] } });
    // 4. 앞 겹 먹
    const b2 = new Blobs(); crown[1].draw(b2, f);
    if (hole > 1 && f < 20) for (let i = -6; i <= 6; i++) b2.add(180 + i / 6 * hole * 0.95, 609 + noise1(i * 2.3 + f) * 3, hole * 0.16 * (1 - 0.6 * Math.abs(i / 6)));
    gl.ink(b2); gl.end();
  } };
}
