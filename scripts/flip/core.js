// 넘김 그림 렌더러 — WebGL2로 G버퍼(법선 · 깊이 · 물체 좌표 · 재질)를 굽고 먹 셀 그림으로 칠한다.
// 좌표: 1 = 게임 화면 1px(발 자리 평면에서). x 오른쪽 · y 위 · z 보는 쪽. 발 = (0,0,0) → 칸 안 (180, 610).
export const W = 360, H = 630, OX = 180, OY = 610;

// ── 수학 ──
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 열쇠 표 [[프레임, 값, 이징?], …]에서 값을 뽑는다. 이징 = 이 열쇠로 들어올 때 */
export const EASE = {
  lin: (t) => t, in: (t) => t * t, in3: (t) => t * t * t, out: (t) => 1 - (1 - t) ** 2, out3: (t) => 1 - (1 - t) ** 3, out5: (t) => 1 - (1 - t) ** 5,
  io: (t) => t * t * (3 - 2 * t), back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, step: (t) => (t >= 1 ? 1 : 0),
};
export function key(f, ks) {
  if (f <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (f <= ks[i][0]) {
      const t = EASE[ks[i][2] ?? 'io']((f - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]));
      return ks[i - 1][1] + (ks[i][1] - ks[i - 1][1]) * t;
    }
  }
  return ks[ks.length - 1][1];
}
export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** 회전 행렬(열 = 축) — 축 각 */
export function rotAA(ax, ang) {
  const [x, y, z] = V.norm(ax), c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
  return [[t * x * x + c, t * x * y + s * z, t * x * z - s * y], [t * x * y - s * z, t * y * y + c, t * y * z + s * x], [t * x * z + s * y, t * y * z - s * x, t * z * z + c]];
}
export const mulM = (m, v) => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
export const mulMM = (a, b) => [mulM(a, b[0]), mulM(a, b[1]), mulM(a, b[2])];
// 매끄러운 흔들림(값 잡음)
const h1 = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const noise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; };
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const g = (a, b, c) => h3(i + a, j + b, k + c);
  return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v), lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v), w);
}

// ── 카메라: 발 자리가 늘 칸 안 (OX, OY)에, 발 평면에서 1 = 1px이 되게 초점 · 렌즈 이동을 맞춘다 ──
export function camera(eye, look, up = [0, 1, 0]) {
  const f = V.norm(V.sub(look, eye)), r = V.norm(V.cross(f, up)), u = V.cross(r, f);
  const view = (p) => { const d = V.sub(p, eye); return [V.dot(d, r), V.dot(d, u), V.dot(d, f)]; };
  const o = view([0, 0, 0]);
  const F = o[2]; // 발 깊이에서 1 = 1px
  const px = (p) => { const v = view(p); return [OX + (v[0] / v[2] - o[0] / o[2]) * F, OY - (v[1] / v[2] - o[1] / o[2]) * F, v[2]]; };
  return { eye, f, r, u, F, o, view, px, scaleAt: (p) => F / view(p)[2],
    /** 칸 px → z = zz 평면 위의 점 */
    at: (x, y, zz = 0) => { const a = (x - OX) / F + o[0] / o[2], b = -(y - OY) / F + o[1] / o[2]; const d = V.add(f, V.add(V.mul(r, a), V.mul(u, b))); return V.mad(eye, d, (zz - eye[2]) / d[2]); } };
}

// ── 그물(삼각형 뭉치) ── 꼭짓점 = 위치3 법선3 물체좌표3 재질1 자르기1
export class Mesh {
  constructor(cap = 60000) { this.a = new Float32Array(cap * 11); this.n = 0; }
  v(p, n, uv, m, c = 1) {
    if ((this.n + 1) * 11 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    const o = this.n * 11, a = this.a;
    a[o] = p[0]; a[o + 1] = p[1]; a[o + 2] = p[2]; a[o + 3] = n[0]; a[o + 4] = n[1]; a[o + 5] = n[2];
    a[o + 6] = uv[0]; a[o + 7] = uv[1]; a[o + 8] = uv[2]; a[o + 9] = m; a[o + 10] = c; this.n++;
  }
  tri(a, b, c, m, ua = [0, 0, 0], ub = ua, uc = ua, ka = 1, kb = ka, kc = ka) {
    const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a)));
    this.v(a, n, ua, m, ka); this.v(b, n, ub, m, kb); this.v(c, n, uc, m, kc);
  }
  quad(a, b, c, d, m, ua = [0, 0, 0], ub = [1, 0, 0], uc = [1, 1, 0], ud = [0, 1, 0]) { this.tri(a, b, c, m, ua, ub, uc); this.tri(a, c, d, m, ua, uc, ud); }
  /** 격자 면 f(i,j) → {p, uv, m, c}. 매끄러운 법선은 유한 차분 */
  grid(nu, nv, f, smooth = true) {
    const P = []; for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) P[i].push(f(i / nu, j / nv, i, j)); }
    const N = (i, j) => {
      const a = P[Math.max(0, i - 1)][j].p, b = P[Math.min(nu, i + 1)][j].p, c = P[i][Math.max(0, j - 1)].p, d = P[i][Math.min(nv, j + 1)].p;
      return V.norm(V.cross(V.sub(b, a), V.sub(d, c)));
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => ({ ...P[a][b], n: smooth ? N(a, b) : null }));
      const m = q[0].m;
      for (const t of [[0, 1, 2], [0, 2, 3]]) {
        const [A, B, C] = t.map((k) => q[k]);
        const fn = smooth ? null : V.norm(V.cross(V.sub(B.p, A.p), V.sub(C.p, A.p)));
        for (const X of [A, B, C]) this.v(X.p, fn ?? X.n, X.uv, m, X.c ?? 1);
      }
    }
  }
  /** 상자 — 가운데 c, 반 크기 h, 회전 R, 변형 x(p) */
  box(h, m, x = (p) => p, uvk = 1) {
    const F = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
    for (const [a, b, c, s] of F) {
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = [0, 0, 0]; p[a] = i * h[a] * (s > 0 ? 1 : -1); p[b] = j * h[b]; p[c] = s * h[c]; return p; });
      const w = q.map((p) => x(p));
      this.quad(w[0], w[1], w[2], w[3], m, ...q.map((p) => [p[0] * uvk, p[1] * uvk, p[2] * uvk]));
    }
  }
  /** 회전체 — prof [[r, y], …], 축 y. seg 각 칸 */
  lathe(prof, m, x = (p) => p, seg = 48, sharp = false, uv = null) {
    for (let k = 0; k + 1 < prof.length; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], dl = Math.hypot(r1 - r0, y1 - y0) || 1;
      const nr = (y1 - y0) / dl, ny = -(r1 - r0) / dl;
      const mm = Array.isArray(m) ? m[k] : m;
      for (let i = 0; i < seg; i++) {
        const A = (i / seg) * Math.PI * 2, B = ((i + 1) / seg) * Math.PI * 2;
        const P = (r, y, t) => [Math.sin(t) * r, y, Math.cos(t) * r];
        const c = [[r0, y0, A], [r0, y0, B], [r1, y1, B], [r1, y1, A]];
        const o = x([0, 0, 0]);
        const q = c.map(([r, y, t]) => ({ p: x(P(r, y, t)), n: V.norm(V.sub(x([Math.sin(t) * nr, ny, Math.cos(t) * nr]), o)), uv: uv ? uv(t / (Math.PI * 2), y, r, k) : [t / (Math.PI * 2), y, r] }));
        for (const t of [[0, 1, 2], [0, 2, 3]]) {
          if (sharp) { const [a, b, d] = t.map((j) => q[j]); this.tri(a.p, b.p, d.p, mm, a.uv, b.uv, d.uv); }
          else for (const j of t) this.v(q[j].p, q[j].n, q[j].uv, mm);
        }
      }
    }
  }
  /** 울퉁불퉁한 돌 — 이십면체를 흔든 것 */
  rock(c, r, R, seed, m, squash = [1, 1, 1]) {
    const t = (1 + Math.sqrt(5)) / 2;
    const p = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    const rd = rng(seed * 7919 + 13);
    const q = p.map((v) => { const k = (0.62 + rd() * 0.62) * r / 1.9; const u = [v[0] * k * squash[0], v[1] * k * squash[1], v[2] * k * squash[2]]; return { u, p: V.add(c, mulM(R, u)) }; });
    for (const [a, b, d] of [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]])
      this.tri(q[a].p, q[b].p, q[d].p, m, q[a].u, q[b].u, q[d].u);
  }
}

// ── 붓 띠 ── 화면 좌표 꺾은선을 따라 붓 결이 있는 띠. pts [[x,y,반폭], …] (칸 px)
export class Ribbons {
  constructor() { this.a = []; }
  /** o = {c 색 번호, dry 마름 0~1, seed, head 0~1, tail 0~1(보이는 구간), taper [앞, 뒤]} */
  add(pts, o = {}) {
    const n = pts.length; if (n < 2) return;
    let L = 0; const s = [0]; for (let i = 1; i < n; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); s.push(L); }
    const { c = 0, dry = 0.4, seed = 1, t0 = 0, t1 = 1, taper = [0.15, 0.3], a = 1 } = o;
    const row = [];
    for (let i = 0; i < n; i++) {
      const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)]; let dx = q[0] - p[0], dy = q[1] - p[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const u = s[i] / (L || 1), w = pts[i][2] * ss(0, taper[0] || 1e-4, u) ** 0.6 * ss(0, taper[1] || 1e-4, 1 - u) ** 0.6 + 0.01;
      row.push([[pts[i][0] - dy * w, pts[i][1] + dx * w], [pts[i][0] + dy * w, pts[i][1] - dx * w], s[i], u, pts[i][2]]);
    }
    for (let i = 0; i + 1 < n; i++) {
      const A = row[i], B = row[i + 1];
      for (const [R, k] of [[A, 0], [A, 1], [B, 1], [A, 0], [B, 1], [B, 0]]) this.a.push(R[k][0], R[k][1], R[2], k, R[3], dry, seed, c, t0, t1, a, R[4]);
    }
  }
  get n() { return this.a.length / 12; }
}

// ── 먹물 방울(메타볼) ── 칸 px. 늘어난 방울은 여러 점으로
export class Blobs {
  constructor() { this.a = []; }
  add(x, y, r, vx = 0, vy = 0) {
    const l = Math.hypot(vx, vy); if (r < 0.25) return;
    const st = Math.min(l, r * 5), n = Math.max(1, Math.ceil(st / (r * 0.6)));
    for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0, k = r * (1 - 0.62 * t); this.a.push(x - (l ? vx / l : 0) * st * t, y - (l ? vy / l : 0) * st * t, k); }
  }
  get n() { return this.a.length / 3; }
}

// ── GL ──
const GLSL_COMMON = `
#define INK vec3(0.102,0.102,0.125)
#define PAPER vec3(0.965,0.937,0.878)
#define G1 vec3(0.835,0.808,0.741)
#define G2 vec3(0.553,0.533,0.478)
#define G3 vec3(0.263,0.259,0.275)
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .5*vn(p)+.3*vn(p*2.03+7.1)+.2*vn(p*4.1+3.7);}
float box2(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return max(d.x,d.y);}
float rbox(vec2 p,vec2 c,vec2 h,float r){vec2 d=abs(p-c)-h+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
`;
const VS_G = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 uvw; layout(location=3) in vec2 mc;
uniform vec3 eye,cr,cu,cf; uniform float F; uniform vec3 o0; uniform vec2 res; uniform vec2 zr;
out vec3 vn_; out vec3 vu; out vec3 vp; flat out float vm; out float vc; out float vz;
void main(){ vec3 d=p-eye; vec3 v=vec3(dot(d,cr),dot(d,cu),dot(d,cf)); vz=v.z; vn_=n; vu=uvw; vm=mc.x; vc=mc.y; vp=p;
 // 칸 px = (OX + (x/z - ox/oz)*F, OY - (y/z - oy/oz)*F)
 float cx=(${OX}.0-o0.x/o0.z*F)/${W}.0*2.-1., cy=1.-(${OY}.0+o0.y/o0.z*F)/${H}.0*2.;
 gl_Position=vec4(v.x*F/${W}.0*2.+cx*v.z, v.y*F/${H}.0*2.+cy*v.z, (v.z*(zr.y+zr.x)-2.*zr.x*zr.y)/(zr.y-zr.x), v.z); }`;
const FS_G = `#version 300 es
precision highp float; in vec3 vn_; in vec3 vu; in vec3 vp; flat in float vm; in float vc; in float vz; uniform vec3 eye;
layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c;
void main(){ if(vc<0.) discard; vec3 n=normalize(vn_); if(dot(n,eye-vp)<0.) n=-n; a=vec4(n,vz); b=vec4(vu,vm); c=vec4(vp,vc); }`;
const VS_Q = `#version 300 es
in vec2 q; out vec2 uv; void main(){ uv=q*.5+.5; gl_Position=vec4(q,0,1); }`;

export function createGL(ssaa = 2, px = 2) {
  const w = W * px, h = H * px, sw = w * ssaa, sh = h * ssaa;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const gl = cv.getContext('webgl2', { antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true });
  if (!gl) throw new Error('webgl2');
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + '\n' + s.split('\n').map((l, i) => (i + 1) + ': ' + l).slice(0, 400).join('\n').slice(0, 200));
      gl.attachShader(p, o);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return { p, U };
  };
  const tex = (tw, th, int, fmt, type, lin = false) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, int, tw, th, 0, fmt, type, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, lin ? gl.LINEAR : gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const fbo = (ts, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, depth[0], depth[1]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); } if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo'); return f; };
  const gt = [0, 1, 2].map(() => tex(sw, sh, gl.RGBA32F, gl.RGBA, gl.FLOAT)); const gf = fbo(gt, [sw, sh]);
  const lt = tex(sw, sh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true); const lf = fbo([lt]); // 합친 그림(미리 곱한 알파)
  const bt = tex(w, h, gl.R32F, gl.RED, gl.FLOAT, true); const bf = fbo([bt]); // 먹물 밭
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const dyn = gl.createBuffer();
  const attribs = (spec, stride) => { for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); let o = 0; spec.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4); o += n; }); };
  const full = (P) => { gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); const l = gl.getAttribLocation(P.p, 'q'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const bind = (P, name, unit, t) => { gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.U[name], unit); };

  const PG = prog(VS_G, FS_G);
  const PBlob = prog(`#version 300 es
layout(location=0) in vec3 b; uniform float px; out float r; void main(){ r=b.z; gl_Position=vec4(b.x/${W}.0*2.-1.,1.-b.y/${H}.0*2.,0,1); gl_PointSize=max(2.,b.z*2.*2.2*px);} `, `#version 300 es
precision highp float; in float r; out vec4 o; void main(){ vec2 d=(gl_PointCoord-.5)*2.*2.2; float q=dot(d,d); float k=max(0.,1.-q/4.84); o=vec4(k*k*k*1.95,0,0,1); }`);
  const PInk = prog(VS_Q, `#version 300 es
precision highp float; ${GLSL_COMMON} in vec2 uv; out vec4 o; uniform sampler2D f; uniform vec2 res; uniform vec3 col; uniform float gloss; uniform float halo;
float s(vec2 d){return texture(f,uv+d/res).r;}
void main(){ float v=s(vec2(0)); float e=.9; float w=fwidth(v)*.75+1e-4; float a=smoothstep(e-w,e+w,v);
 vec2 g=vec2(s(vec2(3,0))-s(vec2(-3,0)),s(vec2(0,3))-s(vec2(0,-3)));
 // 젖은 윤 — 왼쪽 위를 보는 비탈의 좁은 띠만 종이색으로 남긴다
 float hl=0.; if(gloss>0.){ vec2 n=-g/(length(g)+1e-4); float lit=dot(n,normalize(vec2(-.6,.8))); float band=smoothstep(1.35,1.5,v)*smoothstep(2.5,2.2,v); hl=step(.72,lit)*band*gloss; }
 vec3 c=mix(col,PAPER,hl); float ha=halo>0.?smoothstep(e*.42-w,e*.42+w,v)*halo:0.;
 vec4 r=vec4(c*a,a); r=r+vec4(PAPER,1.)*ha*(1.-a); o=r; }`);
  // 걸쭉한 반죽 — 밭의 기울기로 입체를 읽는다. setY 아래는 굳어 돌빛 + 금
  const PLiq = prog(VS_Q, `#version 300 es
precision highp float; ${GLSL_COMMON} in vec2 uv; out vec4 o; uniform sampler2D f; uniform vec2 res; uniform float setY,crack,seed;
float s(vec2 d){return texture(f,uv+d/res).r;}
vec2 vor(vec2 p){ vec2 i=floor(p),q=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=vec2(h21(i+g),h21(i+g+17.3)); float d=length(g+c-q); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b-a); }
void main(){ float v=s(vec2(0)); float w=fwidth(v)*.75+1e-4; float a=smoothstep(.9-w,.9+w,v); vec2 p=vec2(uv.x*${W}.0,uv.y*${H}.0);
 float halo=0.; for(int i=0;i<12;i++){ float t=float(i)*.5236; halo=max(halo,step(.9,s(vec2(cos(t),sin(t))*2.6*res.x/${W}.0))); }
 if(a<=0.){ o=vec4(PAPER,1.)*halo; return; }
 float R=res.x/${W}.0; vec2 g=vec2(s(vec2(2.,0)*R)-s(vec2(-2.,0)*R),s(vec2(0,2.)*R)-s(vec2(0,-2.)*R))/(v+.2); // 상대 기울기
 vec2 g2=vec2(s(vec2(6.,0)*R)-s(vec2(-6.,0)*R),s(vec2(0,6.)*R)-s(vec2(0,-6.)*R))/(v+.6);
 vec2 n=-(g*.55+g2*.45); float m=length(n); float l=dot(n,normalize(vec2(-.62,.78))); float br=(vn(vec2(p.x*.9+p.y*.35,p.y*.16-p.x*.05))-.5);
 float edge=setY+(vn(p*.05+seed)-.5)*70.+(vn(p*.21)-.5)*18.; vec3 c;
 if(p.y>edge){ c=INK; if(l+br*.10>.16) c=G3; if(l+br*.14>.34) c=G2; if(l>.52&&l<.80&&v>1.15) c=PAPER; if(v<1.02) c=INK; }
 else { c=PAPER; if(l+br*.2<-.05) c=G1; if(l+br*.22<-.26) c=G2; if(l+br*.2<-.62) c=INK; if(edge-p.y<5.) c=INK; else { vec2 q=vor(p*.030+seed); float cw=crack*(.2+1.7*vn(p*.022+4.)); if(q.y<cw) c=INK; vec2 q2=vor(p*.075+9.); if(crack>.05&&q2.y<cw*.45) c=INK; if(h21(floor(p*.8))>.985) c=G2; } if(v<1.25) c=INK; }
 vec4 r=vec4(c*a,a); o=r+vec4(PAPER,1.)*halo*(1.-a); }`);
  const PRib = prog(`#version 300 es
layout(location=0) in vec2 p; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec2 c2; out vec4 va; out vec4 vb; out vec2 vc;
void main(){ va=a; vb=b; vc=c2; gl_Position=vec4(p.x/${W}.0*2.-1.,1.-p.y/${H}.0*2.,0,1);} `, `#version 300 es
precision highp float; ${GLSL_COMMON} in vec4 va; in vec4 vb; in vec2 vc; out vec4 o; uniform vec3 pal[4]; uniform float px;
// va = 길이s · 옆v · u · dry / vb = seed, c, t0, t1 / vc = a, 반폭
void main(){ float u=va.z,v=va.y,s=va.x,dry=va.w,seed=vb.x; float hw=max(vc.y,.5);
 float edge=abs(v-.5)*2.;
 float br=vn(vec2(v*hw*1.1+seed*17.3,s*.018+seed*3.1)); // 붓털 줄
 float br2=vn(vec2(v*hw*2.6+seed*5.7,s*.05+seed));
 float wet=1.-dry*(.35+.95*smoothstep(.1,1.,u));
 float k=wet*1.25-(br*.75+br2*.35)*(1.15-wet*.55)-smoothstep(.72,1.,edge)*(.15+.5*br2);
 float cut0=u-(vb.z+ (br-.5)*.10), cut1=(vb.w+(br-.5)*.10)-u; // 앞 · 꼬리는 붓털마다 들쭉날쭉
 k=min(k,min(vb.z<=0.?1.:cut0*14.,vb.w>=1.?1.:cut1*14.));
 float w=fwidth(k)*.7+.004; float a=smoothstep(-w,w,k)*vc.x; int ci=int(vb.y+.5); o=vec4(pal[ci]*a,a); }`);
  const PDown = prog(VS_Q, `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 sres; uniform int n;
void main(){ vec4 c=vec4(0); vec2 b=floor(uv*sres/float(n))*float(n); for(int y=0;y<n;y++)for(int x=0;x<n;x++) c+=texelFetch(t,ivec2(b)+ivec2(x,y),0); o=c/float(n*n); }`);

  const over = () => { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
  let toon = null, texs = {};
  const api = {
    cv, gl, w, h,
    /** 재질 칠하기 GLSL: vec3 mat(int id, vec3 N, vec3 q, float l, vec3 P, float z, out float line) 를 넣는다 */
    material(src, uniforms = '') {
      toon = prog(VS_Q, `#version 300 es
precision highp float; ${GLSL_COMMON} in vec2 uv; out vec4 o; uniform sampler2D ga,gb,gc; uniform vec2 res; uniform float K; uniform vec3 L; uniform float F; uniform float fr; uniform float haloW; ${uniforms}
// 붓 결 있는 두 톤 가름 — l이 경계 근처면 빗금 결로 흩어진다
float tone(float l,float at,vec2 h,float amt){ float n=vn(vec2(h.x*.9,h.y*.12)); return step(at,l+(n-.5)*amt); }
${src}
vec4 A(vec2 d){return texelFetch(ga,clamp(ivec2(gl_FragCoord.xy+d),ivec2(0),ivec2(res)-1),0);} vec4 B(vec2 d){return texelFetch(gb,clamp(ivec2(gl_FragCoord.xy+d),ivec2(0),ivec2(res)-1),0);}
void main(){ vec4 a=A(vec2(0)),b=B(vec2(0)); vec4 c=texelFetch(gc,ivec2(gl_FragCoord.xy),0); bool bg=b.w<.5; vec2 px=gl_FragCoord.xy/K;
 float wob=.72+.65*vn(px*.045+fr*.0); // 선 굵기의 붓 흔들림
 float zn=bg?1e9:a.w; float sil=0.,cre=0.; float zmin=zn; 
 for(int i=0;i<16;i++){ float t=float(i)*.3927; vec2 d=vec2(cos(t),sin(t));
  { vec4 q=B(d*K*1.35*wob),n=A(d*K*1.35*wob); float z=q.w<.5?1e9:n.w; 
    if((q.w<.5)!=bg) sil=1.; else if(!bg){ float zd=abs(z-a.w)/min(z,a.w); float slope=1.+6.*(1.-abs(dot(a.xyz,normalize(vec3(0,0,1))))); if(zd>.05) sil=1.; } }
  if(!bg){ vec4 q=B(d*K*.62*wob),n=A(d*K*.62*wob); if(q.w>.5&&abs(n.w-a.w)/a.w<.05&&(floor(q.w+.5)!=floor(b.w+.5)||dot(n.xyz,a.xyz)<.72)) cre=1.; }
  if(bg&&haloW>0.){ vec4 q=B(d*K*(1.35*wob+haloW)); if(q.w>.5) zmin=0.; vec4 q2=B(d*K*(1.35*wob+haloW*.5)); if(q2.w>.5) zmin=0.; }
 }
 if(bg){ if(sil>0.){o=vec4(INK,1);return;} if(zmin<1.){o=vec4(PAPER,1);return;} o=vec4(0);return; }
 float line=0.; float l=dot(a.xyz,L); vec3 col=mat(int(b.w+.5),a.xyz,b.xyz,l,c.xyz,a.w,px,line);
 if(sil>0.) col=INK; else if(cre>0.) col=line>.5?PAPER:line<-.5?col:INK;
 o=vec4(col,1); }`);
    },
    texture(name, source) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 7); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); texs[name] = t; },
    begin() { gl.bindFramebuffer(gl.FRAMEBUFFER, lf); gl.viewport(0, 0, sw, sh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
    mesh(m, cam, o = {}) {
      if (!m.n) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, gf); gl.viewport(0, 0, sw, sh); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(PG.p); const U = PG.U; gl.uniform3fv(U.eye, cam.eye); gl.uniform3fv(U.cr, cam.r); gl.uniform3fv(U.cu, cam.u); gl.uniform3fv(U.cf, cam.f); gl.uniform1f(U.F, cam.F); gl.uniform3fv(U.o0, cam.o); gl.uniform2f(U.zr, o.near ?? 25, o.far ?? 3000);
      gl.bindBuffer(gl.ARRAY_BUFFER, dyn); gl.bufferData(gl.ARRAY_BUFFER, m.a.subarray(0, m.n * 11), gl.DYNAMIC_DRAW); attribs([3, 3, 3, 2], 11); gl.drawArrays(gl.TRIANGLES, 0, m.n); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, lf); gl.viewport(0, 0, sw, sh); over(); const T = toon;
      bind(T, 'ga', 0, gt[0]); bind(T, 'gb', 1, gt[1]); bind(T, 'gc', 2, gt[2]); let u = 3; for (const k in texs) if (T.U[k] !== undefined) bind(T, k, u++, texs[k]);
      gl.uniform2f(T.U.res, sw, sh); gl.uniform1f(T.U.K, px * ssaa); gl.uniform3fv(T.U.L, V.norm(o.light ?? [-0.45, 0.65, 0.62])); gl.uniform1f(T.U.F, cam.F); gl.uniform1f(T.U.fr, o.f ?? 0); gl.uniform1f(T.U.haloW, o.halo ?? 1.4);
      for (const k in o.u ?? {}) { const v = o.u[k]; if (T.U[k] === undefined) continue; if (typeof v === 'number') gl.uniform1f(T.U[k], v); else gl['uniform' + v.length + 'fv'](T.U[k], v); }
      full(T);
    },
    ink(b, o = {}) {
      if (!b.n) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, bf); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(PBlob.p); gl.uniform1f(PBlob.U.px, px); gl.bindBuffer(gl.ARRAY_BUFFER, dyn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.a), gl.DYNAMIC_DRAW); attribs([3], 3); gl.drawArrays(gl.POINTS, 0, b.n);
      gl.bindFramebuffer(gl.FRAMEBUFFER, lf); gl.viewport(0, 0, sw, sh); over(); bind(PInk, 'f', 0, bt); gl.uniform2f(PInk.U.res, w, h); gl.uniform3fv(PInk.U.col, o.col ?? [0.102, 0.102, 0.125]); gl.uniform1f(PInk.U.gloss, o.gloss ?? 1); gl.uniform1f(PInk.U.halo, o.halo ?? 0); full(PInk);
    },
    liquid(b, o = {}) {
      if (!b.n) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, bf); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(PBlob.p); gl.uniform1f(PBlob.U.px, px); gl.bindBuffer(gl.ARRAY_BUFFER, dyn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.a), gl.DYNAMIC_DRAW); attribs([3], 3); gl.drawArrays(gl.POINTS, 0, b.n);
      gl.bindFramebuffer(gl.FRAMEBUFFER, lf); gl.viewport(0, 0, sw, sh); over(); bind(PLiq, 'f', 0, bt); gl.uniform2f(PLiq.U.res, w, h); gl.uniform1f(PLiq.U.setY, o.setY ?? -999); gl.uniform1f(PLiq.U.crack, o.crack ?? 0); gl.uniform1f(PLiq.U.seed, o.seed ?? 3); full(PLiq);
    },
    ribbons(r, pal = [[0.102, 0.102, 0.125], [0.553, 0.533, 0.478], [0.965, 0.937, 0.878], [1, 0.824, 0]]) {
      if (!r.n) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, lf); gl.viewport(0, 0, sw, sh); over(); gl.useProgram(PRib.p); gl.uniform3fv(PRib.U.pal, new Float32Array(pal.flat())); gl.uniform1f(PRib.U.px, px);
      gl.bindBuffer(gl.ARRAY_BUFFER, dyn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(r.a), gl.DYNAMIC_DRAW); attribs([2, 4, 4, 2], 12); gl.drawArrays(gl.TRIANGLES, 0, r.n);
    },
    end() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); bind(PDown, 't', 0, lt); gl.uniform2f(PDown.U.sres, sw, sh); gl.uniform1i(PDown.U.n, ssaa); full(PDown); },
  };
  return api;
}

/** 먹물 터짐 — 결이 이어진 속도장으로 쏜 방울들. 왕관 꼴로 솟고 끈이 생겨 끊긴다 */
export class Splash {
  /** o = {x, y, n, f0(시작 프레임), dir(도, 90 = 위), spread(도), v0, v1, r0, r1, g, life, seed} */
  constructor(o) {
    const rd = rng(o.seed ?? 1); this.o = o; this.p = [];
    for (let i = 0; i < o.n; i++) {
      const u = rd() * 2 - 1, a = o.dir + u * o.spread, k = noise1(a * 0.11 + (o.seed ?? 1) * 9.7) ** 1.6; // 각도마다 센 줄기 · 약한 줄기
      const q = rd(), v = lerp(o.v0, o.v1, k * (0.25 + 0.75 * q)), th = (a + (rd() - 0.5) * 3) * Math.PI / 180;
      this.p.push({ x: o.x + (rd() - 0.5) * (o.w ?? 6), y: o.y + (rd() - 0.5) * 4, vx: Math.cos(th) * v, vy: -Math.sin(th) * v, r: lerp(o.r0, o.r1, (1 - q) ** 1.5 * (0.5 + 0.5 * k)), t: (o.jit ?? 0) * rd(), life: (o.life ?? 14) * (0.55 + 0.6 * rd()) });
    }
  }
  draw(b, f) {
    const o = this.o, drag = o.drag ?? 0.12, g = o.g ?? 1.1;
    for (const p of this.p) {
      const t = f - (o.f0 ?? 0) - p.t; if (t < 0 || t > p.life) continue;
      const k = (1 - Math.exp(-drag * t)) / drag, x = p.x + p.vx * k, y = p.y + p.vy * k + 0.5 * g * t * t;
      const vx = p.vx * Math.exp(-drag * t), vy = p.vy * Math.exp(-drag * t) + g * t;
      const s = Math.min(1, t * 0.8 + 0.45) * (1 - ss(p.life * 0.45, p.life, t)) ** 0.8;
      b.add(x, y, p.r * s, vx * 1.3, vy * 1.3);
    }
  }
}

/** 등치면(마칭 큐브 대신 표면 그물) — 3D 액체. pts [[x,y,z,r], …] → 그물에 매끄러운 면으로 넣는다 */
export function isoMesh(mesh, pts, cell, m, uvOf = (p) => p, pad = 2.2, iso = 0.5) {
  if (!pts.length) return;
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of pts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k] - p[3] * pad); hi[k] = Math.max(hi[k], p[k] + p[3] * pad); }
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 2), nx = n[0], ny = n[1], nz = n[2];
  const D = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (const p of pts) {
    const R = p[3] * pad, R2 = R * R, w = p[4] ?? 1;
    const a = [0, 1, 2].map((k) => Math.max(0, Math.floor((p[k] - R - lo[k]) / cell))), b = [0, 1, 2].map((k) => Math.min(n[k] - 1, Math.ceil((p[k] + R - lo[k]) / cell)));
    for (let k = a[2]; k <= b[2]; k++) { const dz = lo[2] + k * cell - p[2]; for (let j = a[1]; j <= b[1]; j++) { const dy = lo[1] + j * cell - p[1], q = dz * dz + dy * dy; if (q > R2) continue; for (let i = a[0]; i <= b[0]; i++) { const dx = lo[0] + i * cell - p[0], d = q + dx * dx; if (d < R2) { const t = 1 - d / R2; D[at(i, j, k)] += w * t * t * t; } } } }
  }
  // 표면 그물(surface nets): 칸마다 점 하나, 모서리마다 네모 하나
  const idx = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [D[at(i, j, k)], D[at(i + 1, j, k)], D[at(i, j + 1, k)], D[at(i + 1, j + 1, k)], D[at(i, j, k + 1)], D[at(i + 1, j, k + 1)], D[at(i, j + 1, k + 1)], D[at(i + 1, j + 1, k + 1)]];
    let mask = 0; for (let q = 0; q < 8; q++) if (c[q] > iso) mask |= 1 << q; if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, cnt = 0;
    for (const [a, b] of E) { const A = c[a] > iso, B = c[b] > iso; if (A === B) continue; const t = (iso - c[a]) / (c[b] - c[a]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; cnt++; }
    idx[at(i, j, k)] = P.length; P.push([lo[0] + (i + x / cnt) * cell, lo[1] + (j + y / cnt) * cell, lo[2] + (k + z / cnt) * cell]);
    N.push(V.norm([-(c[1] + c[3] + c[5] + c[7] - c[0] - c[2] - c[4] - c[6]), -(c[2] + c[3] + c[6] + c[7] - c[0] - c[1] - c[4] - c[5]), -(c[4] + c[5] + c[6] + c[7] - c[0] - c[1] - c[2] - c[3])]));
  }
  const q4 = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; for (const t of [a, b, c, a, c, d]) mesh.v(P[t], N[t], uvOf(P[t]), m); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[at(i, j, k)] > iso;
    if ((D[at(i + 1, j, k)] > iso) !== s) q4(idx[at(i, j - 1, k - 1)], idx[at(i, j, k - 1)], idx[at(i, j, k)], idx[at(i, j - 1, k)]);
    if ((D[at(i, j + 1, k)] > iso) !== s) q4(idx[at(i - 1, j, k - 1)], idx[at(i, j, k - 1)], idx[at(i, j, k)], idx[at(i - 1, j, k)]);
    if ((D[at(i, j, k + 1)] > iso) !== s) q4(idx[at(i - 1, j - 1, k)], idx[at(i, j - 1, k)], idx[at(i, j, k)], idx[at(i - 1, j, k)]);
  }
}
