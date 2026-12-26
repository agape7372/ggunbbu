// 시작 화면 그림 넷을 굽는다(public/img/boot) — 새로 그리지 않는다: 판의 층 · 판의 졸라맨 · 붓 글꼴 그대로.
// 층 그림이나 주인공 선이 바뀌면 다시 굽는다. 먼저 개발 서버(npx vite)를 띄우고:
//   PLAYWRIGHT_MODULE=<playwright 폴더> node scripts/bake-boot.mjs [http://localhost:5173]
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const base = process.argv[2] ?? 'http://localhost:5173';
const out = new URL('../public/img/boot/', import.meta.url);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 416, height: 900 } });
await page.goto(`${base}/?probe`);
await page.waitForFunction(() => !!window.__app && document.querySelector('[data-screen="boot"]')?.inert !== true);
const shots = await page.evaluate(async () => {
  const { makeStack, makeFloor } = await import('/src/core/building.ts');
  const { dressStack } = await import('/src/render/floorLooks.ts');
  const { drawStack } = await import('/src/render/sprites.ts');
  const { paintHero } = await import('/src/ui/heroArt.ts');
  const { VIEW } = await import('/src/config.ts');
  const { DEFAULT_SAVE } = await import('/src/storage.ts');
  const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  /** 빈 둘레를 잘라 낸다 */
  const trim = (c) => {
    const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    let [x0, y0, x1, y1] = [c.width, c.height, 0, 0];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const o = cv(x1 - x0 + 1, y1 - y0 + 1);
    o.getContext('2d').drawImage(c, -x0, -y0);
    return o;
  };
  const url = (c) => [c.toDataURL('image/webp', 0.86), c.width, c.height];
  const res = {};

  const st = makeStack({ variant: 'building', theme: 'europe', floors: ['mid', 'weak', 'mid', 'mid', 'mid'].map((f) => makeFloor(f)), y: 0 });
  dressStack(st, 3 * 7919 + 5, undefined, false);
  const h = st.floors.reduce((a, f) => a + f.h, 0);
  const b = cv(VIEW.LANE_W * 2 + 8, h * 2 + 8);
  const c = b.getContext('2d');
  c.scale(2, 2);
  c.translate(VIEW.LANE_W / 2 + 2 - VIEW.LANE_X[0], 2);
  drawStack(c, st, h, 'none');
  res.building = url(trim(b));

  for (const pose of ['idle', 'attack']) {
    const p = cv(1, 1);
    p.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:420px';
    document.body.append(p);
    paintHero(p, { loadout: DEFAULT_SAVE.loadout, maskArt: '' }, pose);
    res[`hero-${pose}`] = url(trim(p));
    p.remove();
  }

  const t = cv(700, 360);
  const g = t.getContext('2d');
  await document.fonts.load('260px "East Sea Dokdo"', '건뿌');
  g.font = '260px "East Sea Dokdo"';
  g.fillStyle = '#1A1A20';
  g.textAlign = 'center';
  g.fillText('건뿌', 350, 250);
  res.title = url(trim(t));
  return res;
});
for (const [name, [data, w, h]] of Object.entries(shots)) {
  const buf = Buffer.from(data.split(',')[1], 'base64');
  writeFileSync(new URL(`${name}.webp`, out), buf);
  console.log(name, `${w}x${h}`, `${(buf.length / 1024).toFixed(1)}KB`);
}
await browser.close();
