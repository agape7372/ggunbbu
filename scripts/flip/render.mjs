// 넘김 그림 굽기: node scripts/flip/render.mjs <이름> <나갈 폴더> [--px 2] [--ss 2] [--only 0,5,9] [--jobs 4]
// 칸 360×630의 px배 PNG를 프레임마다 떨군다. 묶기 = scripts/flip/pack.py
import http from 'node:http'; import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const [fx, out] = a, px = opt('px', '2'), ssaa = opt('ss', '2'), jobs = +opt('jobs', '4');
mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname; const p = u.startsWith('/fonts/') ? path.join(root, 'public', u) : path.join(here, u); try { const b = readFileSync(p); r.setHeader('content-type', { '.js': 'text/javascript', '.html': 'text/html' }[path.extname(p)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(0);
const port = srv.address().port, br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async () => { const p = await br.newPage(); p.on('pageerror', (e) => console.error('ERR', e.message)); p.on('console', (m) => m.text().includes('ReadPixels') || console.log('·', m.text())); await p.goto(`http://localhost:${port}/page.html?fx=${fx}&px=${px}&ss=${ssaa}`); await p.waitForFunction('window.ready', null, { timeout: 30000 }); return p; };
const first = await open(), n = await first.evaluate('N');
const list = opt('only', null)?.split(',').map(Number) ?? [...Array(n).keys()]; const t0 = Date.now(); let i = 0;
const work = async (p) => { while (i < list.length) { const f = list[i++]; const d = await p.evaluate((k) => window.shot(k), f); writeFileSync(path.join(out, `${String(f).padStart(3, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')); } };
const pages = [first, ...(await Promise.all(Array.from({ length: Math.min(jobs, list.length) - 1 }, open)))];
await Promise.all(pages.map(work)); console.log(`${fx}: ${list.length}/${n}장 ${((Date.now() - t0) / 1000).toFixed(1)}초`); await br.close(); srv.close();
