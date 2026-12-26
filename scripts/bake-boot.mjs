// 시작 화면 그림 둘을 굽는다(public/img/boot) — 붓 한 획 속 「건뿌」(stroke)와 그 위를 덮은 종이(paper).
// 종이가 오른쪽으로 밀려나는 만큼 획이 그어진다(index.html .bt). 획 · 글자를 바꾸면 다시 굽는다. 서버는 필요 없다:
//   PLAYWRIGHT_MODULE=<playwright 폴더> node scripts/bake-boot.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const out = new URL('../public/img/boot/', import.meta.url);
mkdirSync(out, { recursive: true });
const font = readFileSync(new URL('../public/fonts/brush.woff2', import.meta.url)).toString('base64');

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${font})}</style>`);
const shots = await page.evaluate(async () => {
  await document.fonts.load('300px B', '건뿌');
  const INK = '#1A1A20';
  const PAPER = '#F4F1E8'; // index.html .bt 바탕과 같은 값 — 다르면 덮은 종이가 보인다
  const [W, H] = [960, 420]; // 화면 폭의 74%로 놓는다 — 폭 430 × 3배 폰에서 1 : 1
  const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const h1 = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const noise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; };
  const lerp = (a, b, t) => a + (b - a) * t;

  // 획 — 붓털 하나하나가 왼쪽 아래에서 솟아 오른쪽으로 빠진다. 먹은 가운데 털이 많이 물고, 갈수록 말라 끊긴다
  const s = cv(W, H);
  const c = s.getContext('2d');
  c.strokeStyle = INK;
  const r = rng(12);
  const N = 210;
  /** 붓대의 길 · 그 자리의 반폭 */
  const spine = (t) => [lerp(34, 934, t), 244 - 66 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.6) + 14 * t];
  const half = (t) => lerp(150, 116, t ** 1.4) + 8 * Math.sin(t * 7);
  for (let i = 0; i < N; i++) {
    const v = (i / (N - 1)) * 2 - 1;
    const load = 0.84 - 0.2 * v * v + (noise(i * 0.11) - 0.5) * 0.36 + (r() - 0.5) * 0.16; // 이 털이 마르는 곳
    const start = 0.012 + 0.03 * noise(i * 0.35) + 0.035 * (v + 1) * 0.5 + r() * 0.008;
    const end = Math.min(1, load + 0.12 + 0.3 * r() * (1 - Math.abs(v) * 0.6));
    const wob = (r() - 0.5) * 2.4;
    c.lineWidth = 2.6 + r() * 1.3;
    let on = false;
    for (let t = start; t <= end; t += 0.0035) {
      const [x, y] = spine(t);
      const px = x + v * 20 * (1 - t);
      const py = y + v * half(t) + wob;
      // 마른 만큼 털이 종이에서 뜬다 — 이웃 털이 같이 떠서 줄무늬가 된다
      const dry = Math.max(0, (t - load + 0.16) / 0.42);
      const lift = noise(i * 0.33 + 40) * 0.45 + noise(t * 26 + i * 5.7) * 0.55;
      const hair = Math.abs(v) > 0.3 && t > 0.1 && noise(i * 0.9 + 7) > 0.93 && noise(t * 9 + i) > 0.42; // 젖은 데도 실금 몇
      const ink = lift > dry * 1.15 && !hair;
      if (ink && !on) { c.beginPath(); c.moveTo(px, py); on = true; }
      else if (ink) c.lineTo(px, py);
      else if (on) { c.stroke(); on = false; }
    }
    if (on) c.stroke();
  }
  // 튄 먹 — 획이 빠진 쪽에 몇 점
  c.fillStyle = INK;
  for (const [x, y, a, b] of [[905, 92, 5, 3.4], [934, 118, 3, 2.2], [872, 326, 4, 2.8], [742, 352, 3.2, 2.4], [90, 62, 3.6, 3]]) {
    c.beginPath(); c.ellipse(x, y, a, b, -0.2, 0, 7); c.fill();
  }
  // 글자는 종이를 비운 자리다
  c.globalCompositeOperation = 'destination-out';
  c.translate(404, 206);
  c.rotate(-0.07);
  c.font = '272px B';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const m = c.measureText('건뿌');
  c.fillText('건뿌', 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);

  // 덮은 종이 — 왼쪽 끝이 붓털 끝이다. 획과 같은 기울기로 들쭉날쭉하다
  const F = 130;
  const p = cv((W + F) / 2, H / 2); // 색 하나라 반 크기로 충분하다
  const q = p.getContext('2d');
  q.scale(0.5, 0.5);
  q.fillStyle = PAPER;
  for (let y = 0; y < H; y += 4) {
    const reach = noise(y * 0.03 + 3) * 0.3 + h1(y * 0.37) ** 2 * 0.7; // 몇 가닥만 길게 앞서 간다
    q.fillRect(F * reach + (y / H) * 30 - 10, y, W + F, 4.5);
  }
  return { stroke: [s.toDataURL('image/webp', 0.9), W, H], paper: [p.toDataURL('image/webp', 1), p.width, p.height] };
});
for (const [name, [data, w, h]] of Object.entries(shots)) {
  const buf = Buffer.from(data.split(',')[1], 'base64');
  writeFileSync(new URL(`${name}.webp`, out), buf);
  console.log(name, `${w}x${h}`, `${(buf.length / 1024).toFixed(1)}KB`);
}
await browser.close();
