// 제비 완파 — 발 위 먹 뭉치가 터지며 제비 떼가 감아 돌며 솟고, 한 마리가 눈앞까지 와 날개를 활짝 편 뒤 꼭대기로 빠진다. 깃이 남아 내린다.
import { V, Mesh, Ribbons, Blobs, Splash, camera, createGL, clamp, lerp, ss, key, rng, rotAA, mulM, noise1 } from './core.js';
export const n = 36;
const CAM = camera([0, 190, 470], [0, 290, 0]);
const SRC = [0, 118, 0], OPEN = 2, HERO = 10, GO = 15; // 터지는 자리 · 떼가 펴지는 프레임 · 앞 제비가 날개를 펴는 프레임 · 떠나는 프레임

const MAT = `
uniform vec3 pt;
// 깃 — 윤곽선 대신 깃마다의 명암과 마른 붓결로 읽힌다
vec3 mat(int id,vec3 N,vec3 q,float l,vec3 P,float z,vec2 px,out float line){ line=0.; vec3 lo=pt*.55,hi=mix(pt,PAPER,.30);
 if(id==1){ line=1.; float s=q.x,c=q.y,k=s*17.+c*1.8,g=fract(k),n=vn(vec2(k*5.,c*2.2))-.5,w=c-.40-.05*sin(k*6.2832); // 날개 등
  if(w<0.){ float r=c*9.+.5*sin(s*60.); float t=l*.55+n*.5+(.20-c)*1.1; float e=fract(s*24.+step(.5,fract(c*5.))*.5); if(fract(c*5.)>.86-.5*(e-.5)*(e-.5)) return lo; return t>.50?hi:t>.10?pt:t>-.24?lo:INK; }
  float dark=smoothstep(.45,1.,s)*.55+w*.75; if(g<.05) return INK; if(abs(g-.62)<.035&&w<.42) return hi; float t=g*.60+l*.42+n*.70-dark-.10; return t>.24?pt:t>-.08?lo:INK; }
 if(id==2){ float s=q.x,c=q.y,k=s*17.+c*1.8,g=fract(k),n=vn(vec2(k*5.,c*2.2))-.5; if(c<.42) return l*.5+n*.6-c*.3>-.14?PAPER:G1; if(g<.07) return G3; float t=g*.4+n*.5-smoothstep(.4,1.,s)*.5-(c-.42)*.9; return t>.10?G1:t>-.25?mix(G1,G2,.7):t>-.6?G2:G3; } // 날개 배
 if(id==3){ float a=q.x*6.2832,y=q.y,k=cos(a),n=vn(vec2(a*9.,y*.55))-.5; // 몸
  vec2 e=vec2((abs(sin(a))-.66)*6.4,y-17.2); if(k>-.2&&length(e)<1.15) return length(e-vec2(-.3,.45))<.36?PAPER:INK;
  if(y>20.6) return l+n>.5?G2:INK; float edge=-.18+.12*sin(y*.7)+n*.35;
  if(k>edge){ float t=l+n*.55+(vn(vec2(a*26.,y*1.3))-.5)*.45-(y>14.?.12:0.); return t>.80?hi:t>.34?pt:t>-.10?lo:INK; }
  if(y>8.5&&y<17.5) return l+n*.5>-.1?pt:lo; float t=l+n*.5; return t>.02?PAPER:t>-.4?G1:G2; }
 if(id==4){ line=1.; float n=vn(vec2(q.x*5.,q.y*3.))-.5; return abs(q.x+.15)<.12?pt:n+l*.3>.28?lo:INK; } // 꼬리깃
 if(id==5){ line=1.; if(abs(q.x)<.07) return hi; float g=fract(q.y*13.+abs(q.x)*2.6),n=vn(vec2(q.y*22.,q.x*2.))-.5; return q.y+n*.4>.74?INK:g<.14?lo:l*.5+n>.12?hi:pt; } // 떨어지는 깃
 // 떼 — 붓 한 번에 친 먹 새. 날개는 뿌리에서 끝으로 쓸린 붓결이고, 끝과 뒷전은 먹이 말라 갈라진다
 if(id==7||id==8){ float s=q.x,c=q.y,z=floor(q.z)*7.3,far=fract(q.z),n=vn(vec2(c*6.+s*3.+z,s*2.3+z*1.7))*.62+vn(vec2(c*15.+s*5.-z,s*4.1+z))*.38; if(n>1.02-.30*c-.26*s*s) discard; return n>mix(.60,.18,far)+.14*l?(n>1.05-.30*far?G2:G3):INK; } // 뒤로 간 새는 담묵, 앞의 새는 농묵
 if(id==9){ float a=q.x*6.2832,n=vn(vec2(a*2.,q.y*.22))-.5; return cos(a)<-.35&&q.y>-10.&&q.y<16.&&l+n>.05?G1:n+l*.4>.42?G3:INK; }
 return INK; }`;

/** 제비 한 마리 — 몸 좌표 x 오른쪽 · y 앞 · z 등. X(점)로 놓는다. a = 날개 뿌리 각 · b = 바깥 마디 각 · fold = 접힘 0~1 */
function bird(M, X, a, b, fold = 0, spread = 0.2, fine = false, seed = 0) {
  const ink = fine ? 0 : 6; // 떼는 먹 새 재질(7~10)
  M.lathe([[0.02, 27], [0.9, 23.6], [2, 21.6], [4.9, 19.6], [6.3, 16.2], [5.9, 12.4], [6.7, 8], [6.9, 1], [5.2, -9], [3, -18], [0.6, -25]], 3 + ink, X, fine ? 28 : 12, false, (t, y, r) => [t, y, r]);
  const lead = [[2, 9], [12, 16], [22, 16.5], [34, 9], [47, -5], [62, -26]], trail = [[2, -8], [11, -5], [20, -6], [31, -11], [44, -21], [62, -27]];
  const cv = (P, u) => { const w = u * 5, i = Math.min(4, Math.floor(w)), t = w - i, g = (k) => P[clamp(k, 0, 5)], c = (q) => 0.5 * (2 * g(i)[q] + (g(i + 1)[q] - g(i - 1)[q]) * t + (2 * g(i - 1)[q] - 5 * g(i)[q] + 4 * g(i + 1)[q] - g(i + 2)[q]) * t * t + (3 * g(i)[q] - g(i - 1)[q] - 3 * g(i + 1)[q] + g(i + 2)[q]) * t ** 3); return [c(0), c(1)]; };
  for (const s of [-1, 1]) for (const top of [1, 0]) M.grid(fine ? 34 : 12, fine ? 8 : 3, (u, v) => {
    const A = cv(lead, u), B = cv(trail, u); let x = lerp(A[0], B[0], v), y = lerp(A[1], B[1], v); if (v > 0.99 && fine) y -= 1.1 * Math.abs(Math.sin(u * 47)); // 칼깃 끝 톱니
    const cx = Math.max(0, x - 21); y -= fold * x * 0.85; x *= 1 - fold * 0.5; const xi = Math.min(x, 21 * (1 - fold * 0.5)), xo = cx * (1 - fold * 0.5);
    const zz = Math.sin(a) * xi + Math.sin(a + b * Math.min(1, cx / 22)) * xo + 1.4 * Math.sin(v * 3.14159) * (1 - u) * 1.6, xx = Math.cos(a) * xi + Math.cos(a + b * Math.min(1, cx / 22)) * xo;
    return { p: X([s * (xx + 2), y, zz + (top ? 1.8 : 1.0)]), uv: [u, v, seed], m: (top ? 1 : 2) + ink }; });
  for (const s of [-1, 1]) M.grid(fine ? 16 : 7, 2, (u, v) => { const L = fine ? 46 : 34, w = lerp(fine ? 3.1 : 2.3, 0.3, u ** 0.6), c = [s * (1.5 + spread * 46 * u * (0.55 + 0.45 * u)), -17 - L * u, 0.8 - 5 * u * u]; return { p: X([c[0] + (v * 2 - 1) * w, c[1], c[2]]), uv: [v * 2 - 1, u, 0], m: 4 + ink }; });
  for (const s of [-1, 0, 1]) M.grid(5, 2, (u, v) => { const w = lerp(2.2, 1.5, u), c = [s * (1 + spread * 17 * u), -17 - 17 * u, 0.4]; return { p: X([c[0] + (v * 2 - 1) * w, c[1], c[2]]), uv: [v * 2 - 1, u, 0], m: 4 + ink }; });
}
/** 앞 F와 등 U로 놓는 틀 */
const pose = (p, F, U, k) => { const f = V.norm(F), r = V.norm(V.cross(f, U)), u = V.cross(r, f); return (v) => V.add(p, V.add(V.mul(r, v[0] * k), V.add(V.mul(f, v[1] * k), V.mul(u, v[2] * k)))); };

export function create({ ss: s2, px }) {
  const gl = createGL(s2, px); gl.material(MAT);
  const c0 = CAM.px(SRC);
  const pop = new Splash({ x: c0[0], y: c0[1], n: 420, f0: OPEN - 1.6, dir: 90, spread: 84, v0: 16, v1: 118, r0: 1.4, r1: 14, g: 1.1, drag: 0.27, life: 9, seed: 21, w: 36 });
  const puff = new Splash({ x: 180, y: 262, n: 260, f0: HERO - 1.4, dir: 90, spread: 180, v0: 30, v1: 88, r0: 1.6, r1: 12, g: 0.6, drag: 0.32, life: 8, seed: 33, w: 90 });
  // 떼 — 한 방향으로 감아 돌며 솟는 회오리. 앞 제비가 떠나면 딸려 올라간다. 길을 미리 밟아 둔다(8분의 1 프레임)
  const q = rng(909), flock = []; for (let i = 0; i < 28; i++) {
    const t0 = OPEN - 1.2 + (i % 4) * 0.35 + q() * 0.3, th0 = i * 2.39996, w0 = 0.27 + 0.11 * q(), r1 = 104 + 84 * q(), vy = 2 + 46 * ((i * 0.618) % 1), P = []; let th = th0, y = SRC[1];
    for (let k = 0; k <= 8 * 34; k++) { const t = k / 8, f = t + t0, go = Math.max(0, f - GO - 1.5 + 0.12 * (i % 5)); th += (w0 * (0.5 + 0.9 * Math.exp(-t * 0.16))) / 8; y += (vy * (0.35 + 1.1 * Math.exp(-t * 0.22)) + 7.5 * go) / 8; const r = r1 * (1 - Math.exp(-t * 0.36)) * (1 - 0.35 * ss(0, 8, go)); P.push([SRC[0] + Math.sin(th) * r, y + Math.sin(th * 1.0 + i) * 16 * Math.min(1, t / 4), SRC[2] + Math.cos(th) * r * 0.82]); }
    flock.push({ t0, P, k: 0.57 + 0.3 * q(), ph: q() * 6.28, w: 1.1 + 0.45 * q(), roll: (q() - 0.5) * 0.9 }); }
  const plumes = []; for (let i = 0; i < 17; i++) plumes.push({ t0: GO + q() * 4, x: 50 + 260 * q(), y: 130 + 190 * q(), z: (q() - 0.3) * 160, k: 0.7 + 0.8 * q(), ph: q() * 6.28, v: 3.4 + 3 * q(), s: (q() - 0.5) * 2, m: q() < 0.7 ? 5 : 4 });

  function hero(f) { // 앞 제비 — 칸 px와 깊이로 길을 짠다
    const X = key(f, [[OPEN, 180], [5, 96, 'out'], [8, 150, 'io'], [HERO, 181, 'out'], [GO - 1, 179], [GO + 4, 196, 'in']]), Y = key(f, [[OPEN, c0[1]], [5, 380, 'out'], [8, 318, 'lin'], [HERO, 268, 'out'], [GO - 2, 262, 'lin'], [GO, 292, 'io'], [GO + 2, 150, 'in'], [GO + 4, -260, 'lin']]), Z = key(f, [[OPEN, -20], [5, 40, 'lin'], [8, 175, 'in'], [HERO, 262, 'out'], [GO, 268], [GO + 4, 200]]);
    const roll = key(f, [[OPEN, 2.4], [5, 1.5], [8, 0.5, 'lin'], [HERO, -0.10, 'out'], [GO - 1, 0.06, 'lin'], [GO + 2, 0]]), pitch = key(f, [[OPEN, 0.2], [8, 0.35], [HERO, -0.34, 'out'], [GO - 1, -0.26], [GO + 1, -0.42, 'io'], [GO + 4, -0.8]]); // pitch < 0 = 머리가 이쪽으로 숙는다(위로 갈수록 더 숙여야 등이 보인다)
    const F = mulM(rotAA([0, 0, 1], roll), [0, Math.cos(pitch), -Math.sin(pitch)]), U = mulM(rotAA([0, 0, 1], roll), [0, Math.sin(pitch), Math.cos(pitch)]);
    return { p: CAM.at(X, Y, Z), F, U, a: key(f, [[OPEN, 0.9], [6, 0.95], [8, 0.8], [HERO, -0.22, 'out'], [HERO + 1.5, 0.05], [GO - 2, 0.12], [GO - 0.5, 0.95, 'io'], [GO + 1, -0.75, 'in'], [GO + 3, 0.5]]), b: key(f, [[OPEN, 0.3], [8, 0.65], [HERO, -0.38, 'out'], [HERO + 1.5, 0.12], [GO - 2, 0.16], [GO - 0.5, 0.55], [GO + 1, -0.4, 'in'], [GO + 3, 0.3]]), fold: key(f, [[OPEN, 0.75], [6, 0.3], [8, 0.08], [HERO, 0, 'out'], [GO + 1, 0], [GO + 3, 0.5]]), sp: key(f, [[OPEN, 0.05], [8, 0.1], [HERO, 0.44, 'out'], [GO - 1, 0.36], [GO + 2, 0.08]]) };
  }
  const pal = [[0.102, 0.102, 0.125], [0.553, 0.533, 0.478], [0.965, 0.937, 0.878], [0.2, 0.275, 0.722]];
  return { n, gl, frame(f) {
    gl.begin(); const back = new Ribbons(), front = new Ribbons(), Mb = new Mesh(120000), Mf = new Mesh(120000);
    for (const [i, b] of flock.entries()) {
      const t = f - b.t0; if (t < 0) continue; const k = Math.min(b.P.length - 2, Math.round(t * 8)), p = b.P[k], d = V.sub(b.P[k + 1], b.P[Math.max(0, k - 1)]), far = p[2] < 0, R = far ? back : front;
      const pts = [], len = Math.round(Math.min(k * 0.5, 8 * lerp(4, 8, ss(6, 16, t)))); for (let j = 0; j <= 16; j++) { const c = CAM.px(b.P[Math.round(k - len * j / 16)]); pts.push([c[0], c[1], 3.9 * b.k * CAM.F / c[2]]); }
      if (len > 6 && pts[0][1] > -260) R.add(pts, { c: 0, dry: 0.62, seed: i + 2, taper: [0.03, 0.75] });
      const c = CAM.px(p); if (c[1] < -80 || c[0] < -80 || c[0] > 440 || p[2] > 380) continue;
      const beat = Math.sin(t * b.w + b.ph), glide = ss(5, 9, t) * 0.4, out = V.norm([p[0], 0, p[2] * 1.2]), U0 = V.norm([-out[0] * 0.75 + Math.sin(b.roll) * 0.4, 0.62, -out[2] * 0.75]); // 안쪽으로 기울여 돈다
      bird(far ? Mb : Mf, pose(p, d, U0, b.k * ss(-0.5, 2.5, t)), 0.25 + 0.75 * beat * (1 - glide), 0.5 * Math.sin(t * b.w + b.ph - 0.9), 0.3 * ss(0.2, 1, -beat) + 0.35 * (1 - ss(0, 4, t)), 0.2, false, i + 0.98 * ss(30, -110, p[2]));
    }
    { // 깃
      const M = Mf; for (const o of plumes) { const t = f - o.t0; if (t < 0) continue; const g = 1 - ss(12, 19, t); if (g < 0.05) continue; const c = CAM.at(o.x + Math.sin(t * 0.42 + o.ph) * 17 + o.s * t, o.y - 12 * (1 - Math.exp(-t * 0.5)) + o.v * t * 1.1, o.z), Q = rotAA([0, 0, 1], Math.sin(t * 0.42 + o.ph + 1.2) * 0.75 + o.s), T = rotAA([0.2, 1, 0], Math.sin(t * 0.3 + o.ph) * 0.9);
      M.grid(9, 2, (a, v) => { const w = 5.6 * Math.sin(Math.min(1, a * 1.12) ** 0.75 * 3.14159) + 0.5, y = (a - 0.5) * 34; return { p: V.add(c, mulM(Q, mulM(T, V.mul([(v * 2 - 1) * w + 0.012 * y * y, y, 1.5 * Math.sin(v * 3.14159)], o.k * g)))), uv: [v * 2 - 1, 1 - a, 0], m: o.m }; }); } }
    const u = { pt: pal[3] };
    gl.ribbons(back, [[0.263, 0.259, 0.275], pal[1], pal[2], pal[3]]); gl.mesh(Mb, CAM, { f, u, fine: 0.4 });
    const H = hero(f), on = f >= OPEN && f <= GO + 4;
    { // 앞 제비가 지나온 굵은 먹 획 · 떠난 자리의 한 획(꼬리부터 걷힌다)
      const R = new Ribbons();
      if (f > OPEN + 1 && f < HERO + 3) { const pts = []; for (let j = 0; j <= 24; j++) { const h = hero(lerp(OPEN, Math.min(f, HERO) - 0.3, j / 24)), c = CAM.px(h.p); pts.push([c[0], c[1], 7 * CAM.F / c[2]]); } R.add(pts, { c: 0, dry: 0.5, seed: 77, t0: ss(6, HERO + 3, f), taper: [0.3, 0.05] }); }
      if (f > GO) for (const [x, w, s] of [[0, 20, 5], [-74, 7, 9], [78, 6, 14]]) { const top = key(f, [[GO, 300], [GO + 2, 110, 'in'], [GO + 4, -80, 'lin']]) + Math.abs(x) * 0.4, pts = []; for (let j = 0; j <= 16; j++) { const v = j / 16; pts.push([186 + x * (1 - 0.35 * v) + 10 * v * v, lerp(330 + Math.abs(x) * 0.5, top, v), w * (0.8 + 0.4 * v)]); } R.add(pts, { c: x === 0 ? 0 : x < 0 ? 3 : 0, dry: 0.6, seed: s, t0: ss(GO + 3, GO + 13, f), taper: [0.22, 0] }); }
      { const q2 = rng(29), k = key(f, [[HERO - 1, 0], [HERO, 1], [HERO + 5, 0, 'lin']]); if (k > 0.03) for (let i = 0; i < 40; i++) { const x = (q2() - 0.5) * 2, w = 1.6 + q2() ** 2 * 8, y0 = 300 - q2() * 200, sk = q2(); if (Math.abs(x) < 0.34 || sk > k + 0.15) continue; R.add([[180 + x * 270, -30, w * 1.6], [180 + x * 215, y0 * 0.5, w], [180 + x * lerp(215, 172, k), y0 * (0.5 + 0.5 * k), 0.4]], { c: 0, dry: 0.45, seed: i + 5, taper: [0, 0.5] }); } }
      gl.ribbons(R, pal);
    }
    { const b = new Blobs(), w = key(f, [[-1, 0], [0, 26, 'out'], [1, 38], [OPEN, 30], [OPEN + 2, 0, 'in']]); if (w > 1) for (let i = 0; i < 26; i++) { const a = i * 2.4, r = w * Math.sqrt(i / 26); b.add(c0[0] + Math.cos(a) * r, c0[1] + Math.sin(a) * r * 1.1, w * (0.26 + 0.12 * noise1(i * 1.7 + f))); } pop.draw(b, f); puff.draw(b, f); gl.ink(b); }
    gl.ribbons(front, pal); gl.mesh(Mf, CAM, { f, u, fine: 0.4 });
    if (on) { const M = new Mesh(60000); bird(M, pose(H.p, H.F, H.U, 1.24 * ss(OPEN - 0.5, OPEN + 3, f)), H.a, H.b, H.fold, H.sp, true); gl.mesh(M, CAM, { f, u, fine: 0.5 }); }
    gl.end();
  } };
}
