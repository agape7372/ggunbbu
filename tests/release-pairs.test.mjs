import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SKUS, skuById } from '../src/meta/catalog.ts';
import { liveOffers, emptyOffers } from '../src/meta/offers.ts';
import { BLADE_IDS, BODY_IDS } from '../src/meta/loadout.ts';
import { RUNGS, SEASON_THEMES, freeReward, paidReward } from '../src/meta/season.ts';
import { APP_VERSION } from '../src/version.ts';

// 두 곳에 적힌 값과 상점의 약속(2026-12-24 지침 감사에서 문서의 짝값 표 · 규칙을 옮겼다).
// 한쪽만 고치면 조용히 깨지는 것들이라 어긋나는 순간 여기서 떨어진다.

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

describe('출시 짝값', () => {
  it('웹 번들 버전 = OTA 매니페스트 버전', () => {
    expect(APP_VERSION, 'src/version.ts는 손으로 고치지 않는다. npm run ota:release가 매니페스트와 함께 올린다').toBe(JSON.parse(read('ota/manifest.json')).version);
  });

  it('앱 ID와 바탕색이 셸 · 웹에서 같다', () => {
    const cap = read('shell/capacitor.config.ts');
    expect(/applicationId "([^"]+)"/.exec(read('shell/android/app/build.gradle'))?.[1]).toBe(/appId: '([^']+)'/.exec(cap)?.[1]);
    const paper = /--paper:\s*(#\w{6})/.exec(read('src/style.css'))?.[1];
    expect(paper).toBeTruthy();
    expect(/backgroundColor: '([^']+)'/.exec(cap)?.[1], '다르면 상태바 뒤에 흰 띠가 선다').toBe(paper);
    expect(/theme-color" content="([^"]+)"/.exec(read('index.html'))?.[1]).toBe(paper);
    expect(/"ic_launcher_background">([^<]+)</.exec(read('shell/android/app/src/main/res/values/ic_launcher_background.xml'))?.[1]).toBe(paper);
  });

  it('안드로이드 셸 설정이 제자리다', () => {
    const paths = [...read('shell/android/capacitor.settings.gradle').matchAll(/new File\('([^']+)'\)/g)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((p) => !p.startsWith('../node_modules/')), '정션 폴더에서 cap sync를 돌리면 다른 작업 폴더를 가리키게 된다').toEqual([]);
    expect(read('shell/android/app/src/main/AndroidManifest.xml'), '빠지면 처리방침의 「광고를 보기 전에는 보내지 않는다」가 거짓이 된다')
      .toMatch(/DELAY_APP_MEASUREMENT_INIT"\s*android:value="true"/);
    expect(read('shell/android/gradle.properties'), '한글 경로에서 굽는 데 필요하다').toContain('android.overridePathCheck=true');
  });

  it('계정 — 돌아오는 주소가 앱에 있고, 켜는 값 셋은 다 있거나 다 없다', () => {
    const [, scheme, host] = /REDIRECT = '(\w+):\/\/(\w+)\//.exec(read('src/platform/account.ts'));
    expect(read('shell/android/app/src/main/AndroidManifest.xml'), '로그인하고 앱으로 못 돌아온다(네이티브라 OTA로 못 고친다)').toContain(`android:scheme="${scheme}" android:host="${host}"`);
    const env = read('.env.production');
    const on = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON', 'VITE_ACCOUNT_FROM'].filter((k) => new RegExp(`^${k}=\\S`, 'm').test(env));
    expect([0, 3], '하나라도 빠지면 계정 줄이 조용히 사라진다(docs/RELEASE.md §9)').toContain(on.length);
    if (on.length) expect(read('public/privacy.html'), '처리방침에 계정이 없는데 켰다').toContain('Supabase');
  });

  it('구글 자동 백업에서 받은 판을 뺀다 — 25MB를 넘으면 기록까지 통째로 안 담긴다', () => {
    const outs = (f) => [...read(`shell/android/app/src/main/res/xml/${f}`).matchAll(/<exclude domain="(\w+)" path="([^"]+)"/g)].map((m) => `${m[1]}:${m[2]}`);
    const want = ['file:versions', 'sharedpref:CapWebViewSettings.xml'];
    expect(outs('backup_rules.xml')).toEqual(want);
    expect(outs('data_extraction_rules.xml')).toEqual([...want, ...want]);
    const m = read('shell/android/app/src/main/AndroidManifest.xml');
    for (const a of ['fullBackupContent="@xml/backup_rules"', 'dataExtractionRules="@xml/data_extraction_rules"']) expect(m).toContain(a);
  });

  it('출시 굽기 가드 셋이 조건문으로 살아 있다', () => {
    const code = read('shell/android/app/build.gradle').replace(/^\s*\/\/.*$/gm, '');
    for (const k of ['allowTestAds', 'allowServerUrl', 'allowDevWeb']) {
      expect(code, `${k}: 시험 광고 · 개발 서버 · 시험 웹 번들이 출시본에 실린다`).toMatch(new RegExp(`if \\(wantsRelease && !project\\.hasProperty\\('${k}'\\)`));
    }
  });

  it('스토어 등록 원고가 카탈로그 · 글자 수 한도와 맞는다', () => {
    const md = read('docs/STORE_LISTING.md');
    const rows = [...md.matchAll(/^\| `(\w+)` \| ([^|]+) \| ₩([\d,]+) \| (소비성|비소비)/gm)].map((m) => [m[1], m[2].trim(), Number(m[3].replace(/,/g, '')), m[4] === '비소비']);
    const want = SKUS.map((s) => [s.id, s.title, s.krw, !!s.once]);
    const by = (a, b) => (a[0] < b[0] ? -1 : 1);
    expect(rows.sort(by), 'Play 콘솔에 넣는 표다. 상품을 고치면 표와 콘솔도 고친다').toEqual(want.sort(by));
    for (const [head, max] of [['이름', 30], ['짧은 설명', 80], ['자세한 설명', 4000]]) {
      const text = new RegExp(`^## [^\\n]*${head}[^\\n]*\\n+\`\`\`\\n([\\s\\S]*?)\\n\`\`\``, 'm').exec(md)?.[1];
      expect(text, head).toBeTruthy();
      expect([...text].length, head).toBeLessThanOrEqual(max);
    }
  });

  it('글꼴마다 라이선스 전문이 있다', () => {
    const md = read('assets/CREDITS.md');
    const ofl = [...md.matchAll(/OFL-[\w-]+\.txt/g)].map((m) => m[0]);
    expect(ofl.length).toBeGreaterThan(0);
    expect(ofl.filter((f) => !existsSync(join(ROOT, 'public/fonts', f)))).toEqual([]);
    expect(readdirSync(join(ROOT, 'public/fonts')).filter((f) => f.endsWith('.woff2') && !md.includes(`\`${f}\``)), '출처 표에 없는 글꼴').toEqual([]);
  });
});

describe('그림 짝값', () => {
  it('스토어 그림이 Play 규격이다', () => {
    const png = (f) => { const b = readFileSync(join(ROOT, 'assets/store', f)); return [b.readUInt32BE(16), b.readUInt32BE(20), b[25]]; };
    expect(png('icon-512.png').slice(0, 2)).toEqual([512, 512]);
    expect(png('feature-graphic.png').slice(0, 2)).toEqual([1024, 500]);
    expect([2, 0, 3], '투명 칸이 있으면 반려된다').toContain(png('feature-graphic.png')[2]);
    const shots = readdirSync(join(ROOT, 'assets/store')).filter((f) => /^shot-\d+-9x16\.png$/.test(f));
    expect(shots.length).toBeGreaterThanOrEqual(2);
    for (const f of shots) { const [w, h] = png(f); expect([f, w * 16, w >= 320], f).toEqual([f, h * 9, true]); }
  });

  it('넘김 그림은 표의 칸 수 · 장수와 크기가 맞는다', () => {
    const rows = [...read('src/render/flipFx.ts').matchAll(/src: '([^']+)', cols: (\d+), n: (\d+), fw: (\d+), fh: (\d+)/g)];
    expect(rows.length).toBeGreaterThan(0);
    for (const [, src, ...n] of rows) {
      const [cols, count, fw, fh] = n.map(Number);
      const b = readFileSync(join(ROOT, 'public', src));
      expect(b.toString('latin1', 12, 16), `${src}: 알파 있는 webp`).toBe('VP8X');
      expect([b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1], src).toEqual([cols * fw, Math.ceil(count / cols) * fh]);
    }
  });
});

describe('낱장 넘김 그림(.flip)', () => {
  it('표의 프레임 수 · 그림 크기와 맞고, 바이트가 남거나 모자라지 않는다', () => {
    const rows = [...read('src/render/flipFx.ts').matchAll(/src: '([^']+\.flip)', n: (\d+), fw: (\d+), fh: (\d+)/g)];
    expect(rows.length).toBeGreaterThan(0);
    for (const [, src, ...v] of rows) {
      const [n, fw, fh] = v.map(Number);
      const b = readFileSync(join(ROOT, 'public', src));
      expect(b.toString('latin1', 0, 4), src).toBe('FLP1');
      const m = b.readUInt16LE(4);
      expect(b.readUInt16LE(6), src).toBe(n);
      expect(Math.max(...b.subarray(8, 8 + n)), src).toBe(m - 1);
      let at = 8 + n + m * 4;
      for (let i = 0; i < m; i++) {
        expect(b.toString('latin1', at + 12, at + 16), `${src} ${i}: 알파 있는 무손실 webp`).toMatch(/VP8[XL]/);
        if (b.toString('latin1', at + 12, at + 16) === 'VP8L') { const bits = b.readUInt32LE(at + 21); expect([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1], src).toEqual([fw, fh]); }
        at += b.readUInt32LE(8 + n + i * 4);
      }
      expect(at, src).toBe(b.length);
    }
  });
});

describe('상점은 속이지 않는다', () => {
  it('특가는 실제로 더 비싸게 파는 같은 물건이 있을 때만 있다', () => {
    const now = Date.UTC(2026, 11, 24);
    const open = liveOffers({ ...emptyOffers(), rookieUntil: now + 1, rescueUntil: now + 1 }, [], now);
    expect(open.map((o) => o.sku).sort(), '특가 상품은 모두 이 길로만 열린다').toEqual(SKUS.filter((s) => s.sale).map((s) => s.id).sort());
    const goods = ({ id, krw, title, sale, once, ...rest }) => rest;
    for (const o of open) {
      const [sale, regular] = [skuById(o.sku), skuById(o.regular)];
      expect(regular.sale, o.regular).toBeFalsy();
      expect(goods(sale), `${o.sku}: 구성이 다르면 취소선 정가가 거짓이다`).toEqual(goods(regular));
      expect(sale.krw, o.sku).toBeLessThan(regular.krw);
    }
    expect(read('src/ui/scenes.ts'), '취소선 값은 정가 상품의 지금 가격에서만 온다').toMatch(/\n\s+regular: priceOf\(o\.regular\),/);
  });

  it('특근 줄은 판 능력치를 팔지 않는다', () => {
    const looks = new Set([...BODY_IDS, ...BLADE_IDS]);
    for (const t of SEASON_THEMES) {
      for (let i = 0; i < RUNGS; i++) {
        for (const r of [freeReward(i), paidReward(i, t)]) {
          expect((r.owns ?? []).filter((id) => !looks.has(id)), `${i + 1}번째 칸: 무기 · 필살은 먼지로만 연다`).toEqual([]);
          expect(Object.keys(r).filter((k) => !['dust', 'orbit', 'items', 'owns', 'masks'].includes(k))).toEqual([]);
        }
      }
    }
  });
});
