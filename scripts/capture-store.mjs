// 스토어 스크린샷. 실제 게임 DOM/Canvas를 그대로 찍는다. 개발 서버와 작업용 Playwright가 필요하다.
// node scripts/capture-store.mjs --url http://127.0.0.1:5174 --playwright-module <package directory>
// 번호 = 스토어에 올리는 순서(첫 장이 검색 목록에 보인다). 게임은 1080×1920 세로 셋 이상이어야 추천 자리에 들 수 있다:
// https://support.google.com/googleplay/android-developer/answer/9866151
import { mkdirSync } from 'node:fs';
import { cliOption, optionalPackage, projectPath } from './lib/workspace.mjs';
import { openTitle, startArcade, showDebugMenu } from './lib/game-browser.mjs';
const { chromium } = optionalPackage('playwright', '--playwright-module');
const url = cliOption('--url', 'http://127.0.0.1:5174');
mkdirSync(projectPath('assets/store'), { recursive: true });

// 홈이 빈 기록(0 · ???)으로 찍히지 않게 중간 진행 저장을 심는다. 집행기를 깬 사람이라 막차 대검도 있다
const SAVE = { v: 1, bestArcade: 1284500, bestTokoton: 0, maxCombo: 212, act2Cleared: true, buddhaMode: false,
  unlockedChapters: 4, butterTierReached: 0, butterBest: {}, howtoSeen: true, guardTaught: true, rookie: 7, rookieDone: true, license: 1,
  settings: { sound: false, bgm: false, sfx: false, vibration: false, leftHanded: false, shakeLevel: 0, flashLevel: 0 },
  attend: { key: '2099-01-01', step: 1 }, stats: { buildings: 420, runs: 36, specials: 60, guards: 120, bosses: 3 },
  dust: 1360, orbit: 52, owned: ['tenchi', 'basic', 'great', 'chain', 'safe', 'swallow', 'lasttrain', 'ink', 'wire'],
  loadout: { waza: 'tenchi', weapon: 'swallow' }, daily: null, achieves: [] };

const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => { if (r.url().includes('/img/') && !r.ok()) errors.push(r.url()); });
  // 게임은 판 그림을 2배까지만 그린다(폰 부담). 스토어 그림은 3배로 그려 글자와 같은 선명도로 찍는다
  await page.route('**/src/config.ts*', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(/DPR_LADDER:\s*\[/, 'DPR_LADDER: [3, ') });
  });
  // 철 장식(연말 트리 · 단풍)과 비 · 안개 없이, 다시 찍어도 같은 그림이 나오게 날짜와 난수를 못 박는다
  await page.clock.setFixedTime(new Date(2027, 0, 20, 13));
  await page.addInitScript(() => { let r = 7; Math.random = () => (r = (r * 16807) % 2147483647) / 2147483647; });
  await page.addInitScript((s) => { if (!localStorage.getItem('gunbbu.v1')) localStorage.setItem('gunbbu.v1', JSON.stringify(s)); }, SAVE);
  await openTitle(page, url);
  await showDebugMenu(page, false);
  const shot = async (n) => {
    const file = `assets/store/shot-0${n}-9x16.png`;
    await page.screenshot({ path: projectPath(file) });
    console.log(file);
  };
  await page.waitForTimeout(600);
  await shot(5); // 홈

  await startArcade(page);
  // 화면 고리를 세우고 틱을 손으로 넘긴다. 같은 틱이면 늘 같은 그림이다
  await page.evaluate(async () => {
    const { makeStack, makeFloor } = await import('/src/core/building.ts');
    const { enterAct2Phase } = await import('/src/core/act2.ts');
    window.requestAnimationFrame = () => 0;
    let clock = performance.now(); // 파편 · 자막 · 넘김 그림은 그릴 때 실제 시각으로 나이를 먹는다. 시계도 틱에 묶는다
    performance.now = () => clock;
    const code = { attack: 'KeyZ', special: 'KeyX' };
    const press = (k, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: code[k], bubbles: true }));
    const st = () => window.__app.getState();
    window.__shot = {
      /** 빈 판을 만들고 건물 하나를 y에 세운다 */
      set(chapter, theme, floors, y, score = 0) {
        const s = st();
        Object.assign(s, { chapter, score, combo: 0, peakCombo: 0, hitstop: 0, wazaGauge: 0, drops: 1, order: { now: null, next: 9999 }, lives: 3 });
        s.player.invulnTicks = 9999;
        s.stack = null; s.stackSpawnCd = 9999;
        this.run(150); // 앞 장면의 파편 · 자막을 걷는다
        s.stack = makeStack({ variant: 'normal', theme, floors: floors.map(makeFloor), y });
      },
      phase(id, score) { const s = st(); Object.assign(s, { score, chapter: 3, hitstop: 0, stack: null, wazaGauge: 40, lives: 3 }); s.entities.length = 0; enterAct2Phase(s, id); s.stackSpawnCd = 0; s.player.invulnTicks = 9999; },
      boss() { const s = st(); s.stack = null; s.stackSpawnCd = 0; s.entities.length = 0; s.score = 1512000; s.combo = 0; s.chapter = 'act2'; s.act2Phase = null; s.boss = null; enterAct2Phase(s, 'moon'); this.run(120); s.lives = 3; s.player.invulnTicks = 9999; },
      run(n) { for (let i = 0; i < n; i++) { clock += 1000 / 60; window.__app.update(1 / 60); window.__app.draw(); } },
      /** 실제 빠르기로 넘긴다. 넘김 그림(기록 대검 완파 · 필살)은 앞장을 그때그때 풀어 와서 몰아 넘기면 안 나온다 */
      async live(n) { for (let i = 0; i < n; i++) { this.run(1); await new Promise((r) => setTimeout(r, 16)); } },
      async hold(weapon) { st().weapon = weapon; this.run(2); await new Promise((r) => setTimeout(r, 1500)); }, // 그 대검의 그림이 실릴 때까지
      tap(k) { press(k, true); this.run(3); press(k, false); this.run(1); },
      /** 건물이 다 부서질 때까지 벤다. 부서진 뒤 after틱 */
      smash(after) { for (let i = 0; i < 200 && st().stack; i++) this.tap('attack'); return this.live(after); },
      st,
    };
  });
  const T = (fn, arg) => page.evaluate(fn, arg);
  await T(() => { const a = window.__shot; a.set(1, 'asia', ['weak'], 90); a.st().wazaGauge = 100; a.tap('special'); a.run(200); }); // 첫 필살의 미션 쪽지를 먼저 보낸다
  const only = Number(cliOption('--only', '0')); // 한 장만 다시 찍기 — 앞 장면의 난수를 건너뛰어 배경 새 · 티끌 자리는 달라진다
  for (const [n, fn] of [
    // 완파: 먹 제비 떼가 솟는 틱
    [1, async () => { const a = window.__shot; await a.hold('swallow'); a.set(0, 'europe', ['weak', 'weak', 'weak', 'weak', 'weak'], 70, 86400); a.st().combo = 23; return a.smash(18); }],
    // 2막 대성당: 정문이 깨져 나가고 장미창과 첨탑이 다 보이는 틱
    [2, async () => {
      const a = window.__shot; await a.hold('swallow');
      a.phase('cathedral', 1503400);
      const s = a.st(); s.combo = 31;
      for (let i = 0; i < 300 && !s.stack; i++) a.run(1);
      a.run(2); s.stack.floors.splice(4, 1); s.stack.floors[0].segs[0].hp = 1; s.stack.y = 70; s.stack.vy = 0;
      for (let i = 0; i < 20 && s.stack.floors.length > 4; i++) a.tap('attack');
      return a.live(10);
    }],
    // 필살: 막차가 건물로 들어온다
    [3, async () => { const a = window.__shot; await a.hold('lasttrain'); a.set(1, 'asia', ['mid', 'mid', 'mid', 'mid', 'mid'], 90, 431900); a.st().wazaGauge = 100; a.tap('special'); return a.live(11); }],
    // 2막 집행기: 굴뚝과 이가 부러진 얼굴 · 양옆 드론과 탄 · 켜진 필살. 무엇을 베고 무엇이 날아오는지가 한 장에 든다
    [4, async () => {
      const a = window.__shot; await a.hold('swallow'); a.boss();
      const b = a.st().boss;
      Object.assign(b, { st: 'attacking', pattern: 'rabbits', stTick: 0, step: 0, hittable: true, tier: 1, hp: 124 });
      a.st().combo = 77; a.st().wazaGauge = 88;
      const low = async (n) => { for (let i = 0; i < n; i++) { b.y = 130; await a.live(1); } };
      await low(30);
      for (let i = 0; i < 6; i++) { a.tap('attack'); await low(8); }
      await a.live(6); // 획이 가늘어지고 얼굴이 드러나는 틱
    }],
  ]) {
    if (only && n !== only) continue;
    await T(fn);
    await page.waitForTimeout(350); // HUD 막대 전이
    await shot(n);
  }
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
} finally { await browser.close(); }
