import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// 불변 규칙을 소스를 읽어 지키는 정적 가드. 구성은 no-center-star.test.mjs와 같다.
// 판정은 작은 함수 하나씩이고, 맨 아래에서 위반 예시는 걸리고 정상 예시는 안 걸리는지 직접 단언한다.

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// 주석(과 선택하면 문자열 속)을 공백으로 지운다. 줄 번호를 지키려고 줄바꿈은 둔다.
// 주석 속 낱말(「shadowBlur 금지」 같은 설명)에 걸려 거짓 실패가 나지 않게 하려는 것이다.
export function stripCode(src, { blankStrings = false } = {}) {
  let out = '';
  let i = 0;
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      const end = src.indexOf('\n', i);
      const stop = end < 0 ? src.length : end;
      out += blank(src.slice(i, stop));
      i = stop;
    } else if (c === '/' && n === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? src.length : end + 2;
      out += blank(src.slice(i, stop));
      i = stop;
    } else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\') j++;
        else if (src[j] === '\n' && c !== '`') break; // 닫히지 않은 따옴표는 줄 끝에서 끊는다(정규식 속 따옴표 방어)
        j++;
      }
      const stop = Math.min(j + 1, src.length);
      const chunk = src.slice(i, stop);
      out += blankStrings ? c + blank(chunk.slice(1, -1)) + (chunk.endsWith(c) ? c : '') : chunk;
      i = stop;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

const lines = (code, re) =>
  code
    .split('\n')
    .map((l, i) => (re.test(l) ? `${i + 1}: ${l.trim()}` : null))
    .filter(Boolean);

// ① core는 순수 시뮬: DOM · 시계 · 난수 · 렌더 계층 가져오기 금지(난수는 rngState 경유 mulberry32만)
const CORE_IMPURE = /\b(document|window|globalThis|navigator|localStorage)\b|Math\s*\.\s*random|Date\s*\.\s*now|new\s+Date\b|\bperformance\s*\.|\bcanvas\b|HTMLCanvas|CanvasRenderingContext|\bAudioContext\b/i;
const CORE_BAD_IMPORT = /from\s+['"][^'"]*\/(render|ui|audio|platform|input|storage)(\/|['"])|from\s+['"][^'"]*canvas[^'"]*['"]/i;
export function coreImpurities(src) {
  return [
    ...lines(stripCode(src, { blankStrings: true }), CORE_IMPURE),
    ...lines(stripCode(src), CORE_BAD_IMPORT),
  ];
}

// ② 런타임 의존성 0(devDependencies만)
export function runtimeDeps(pkgText) {
  const pkg = JSON.parse(pkgText);
  return Object.keys(pkg.dependencies ?? {});
}

// ③ shadowBlur 금지(빛은 연출로. 번짐 그림자 · 블룸 없음)
export function shadowBlurHits(src) {
  return lines(stripCode(src, { blankStrings: true }), /\bshadowBlur\b/);
}

// ④ 스테이지 경로는 기기마다 같은 판이어야 해서 엔진 구현에 따라 끝자리가 갈리는 수학 함수를 쓰지 않는다
const NONDET_MATH = /Math\s*\.\s*(pow|sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh|exp|expm1|log|log2|log10|log1p|cbrt|hypot)\b|\*\*/;
export function nondetMathHits(src) {
  return lines(stripCode(src, { blankStrings: true }), NONDET_MATH);
}

function walk(dir, ext) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p, ext) : ext.test(p) ? [p] : [];
  });
}
const read = (f) => readFileSync(f, 'utf8');
const rel = (f) => f.slice(ROOT.length).replace(/\\/g, '/');
const scanFiles = (files, fn) => files.flatMap((f) => fn(read(f)).map((h) => `${rel(f)}:${h}`));

const coreFiles = walk(join(ROOT, 'src/core'), /\.ts$/);
// 판이 도는 core 파일 전부(sim · combat · player · building · act2 · boss · items … 판 전용 넷만 보던 것을 11-14에 넓혔다).
// spawner.ts만 뺀다 — 1막 건물 · 버터바 스폰이라 판(mode 'stage')은 부르지 않는다
const stagePathFiles = coreFiles.filter((f) => basename(f) !== 'spawner.ts');
// 판이 안 지나는 줄(아케이드 분기)은 줄 내용으로 예외를 둔다. 줄을 고치면 예외가 안 맞아 다시 보게 된다
const STAGE_MATH_EXEMPT = [
  // stackPhysics 1막 낙하 곡선 — 판은 위의 `s.mode === 'stage'` 줄에서 돌아간다
  /^src\/core\/building\.ts:\d+: const vterm = STACK\.ACT1_VTERM\[0\] \+ .*Math\.pow\(p, s\.mode === ' *' && s\.gimmick === ' *' \? ACT1\.VTERM_EXP : 0\.7\);$/,
];

describe('불변 규칙 정적 가드', () => {
  it('src/core는 DOM · 시계 · Math.random · 렌더 계층에 닿지 않는다', () => {
    expect(coreFiles.length).toBeGreaterThan(5);
    expect(scanFiles(coreFiles, coreImpurities)).toEqual([]);
  });

  it('루트 package.json에 런타임 dependencies가 없다', () => {
    expect(runtimeDeps(read(join(ROOT, 'package.json')))).toEqual([]);
  });

  it('src 어디에도 shadowBlur가 없다', () => {
    const files = walk(join(ROOT, 'src'), /\.(ts|tsx|js|mjs)$/);
    expect(scanFiles(files, shadowBlurHits)).toEqual([]);
  });

  it('스테이지 경로(spawner.ts 뺀 core 전부)에 Math.pow · 삼각함수 · ** 가 없다', () => {
    const names = stagePathFiles.map((f) => basename(f));
    for (const n of ['sim.ts', 'combat.ts', 'player.ts', 'building.ts', 'act2.ts', 'boss.ts', 'items.ts', 'camera.ts', 'rng.ts', 'stage.ts', 'stages.ts', 'landmark.ts', 'script.ts']) {
      expect(names, n).toContain(n);
    }
    const hits = scanFiles(stagePathFiles, nondetMathHits);
    expect(hits.filter((h) => !STAGE_MATH_EXEMPT.some((re) => re.test(h)))).toEqual([]);
    // 예외는 저마다 꼭 한 줄에 맞는다(낡은 예외가 남지 않게)
    for (const re of STAGE_MATH_EXEMPT) expect(hits.filter((h) => re.test(h)), String(re)).toHaveLength(1);
  });
});

describe('가드 판정 함수가 실제로 문다', () => {
  it('core 순수: 위반 예시는 걸리고 정상 예시 · 주석 · 문자열은 안 걸린다', () => {
    const bad = [
      'const r = Math.random();',
      'const t = Date.now();',
      'const t = performance.now();',
      'const w = window.innerWidth;',
      'document.title = "x";',
      'const c = new Date();',
      "import { draw } from '../render/renderer';",
      "import { sfx } from '../audio/sfx';",
      "import { c } from './canvas';",
      'let ctx: CanvasRenderingContext2D;',
    ];
    for (const s of bad) expect(coreImpurities(s), s).not.toEqual([]);
    const ok = [
      "import { STACK } from '../config';",
      'const x = nextRand(s.rngState);',
      '// Math.random 금지 · window 도 금지',
      '/* document · Date.now · performance.now */',
      'const msg = "window document Math.random";',
      '/**\n * canvas 는 렌더 몫\n */\nconst a = 1;',
    ];
    for (const s of ok) expect(coreImpurities(s), s).toEqual([]);
  });

  it('런타임 의존성: dependencies 키가 있으면 걸리고 devDependencies만이면 안 걸린다', () => {
    expect(runtimeDeps('{"dependencies":{"left-pad":"1.0.0"}}')).toEqual(['left-pad']);
    expect(runtimeDeps('{"devDependencies":{"vite":"1"}}')).toEqual([]);
    expect(runtimeDeps('{"dependencies":{},"devDependencies":{"vite":"1"}}')).toEqual([]);
  });

  it('shadowBlur: 대입 · 호출은 걸리고 주석 · 문자열 속 낱말은 안 걸린다', () => {
    expect(shadowBlurHits('ctx.shadowBlur = 12;')).not.toEqual([]);
    expect(shadowBlurHits('ctx["shadowBlur"] = 1; ctx.shadowBlur=2')).not.toEqual([]);
    expect(shadowBlurHits('// shadowBlur 금지')).toEqual([]);
    expect(shadowBlurHits('/* shadowBlur · 블룸 금지 */ ctx.fill();')).toEqual([]);
    expect(shadowBlurHits("const why = 'shadowBlur 금지';")).toEqual([]);
  });

  it('스테이지 수학: pow · 삼각함수 · ** 는 걸리고 sqrt · 곱셈 · 주석은 안 걸린다', () => {
    const bad = ['const a = Math.pow(p, 0.7);', 'const a = Math.sin(t);', 'const a = Math.cos(t)', 'const a = Math.tan(t);', 'const a = p ** 2;', 'x **= 2;', 'const a = Math.atan2(y, x);'];
    for (const s of bad) expect(nondetMathHits(s), s).not.toEqual([]);
    const ok = ['const a = Math.sqrt(dx * dx + dy * dy);', 'const a = p * p * 2;', '/** 제곱은 ** 로 쓰지 않는다 Math.pow 도 */', '// Math.sin 금지', 'const a = Math.floor(x) + Math.max(1, 2);'];
    for (const s of ok) expect(nondetMathHits(s), s).toEqual([]);
  });

  it('주석 제거는 줄 번호를 지키고 문자열 속 // 를 주석으로 오인하지 않는다', () => {
    const src = "const u = 'https://x.y'; // Math.random\nconst v = 1;";
    const out = stripCode(src);
    expect(out.split('\n')).toHaveLength(2);
    expect(out).toContain('https://x.y');
    expect(out).not.toContain('Math.random');
  });
});

// ── 고친 버그 → 정적 속성(2026-11-29 · tests/props-bugs.test.ts 머리 표의 정적 묶음) ─────────────
// B01(글꼴 서브셋) = tests/font-glyphs.test.mjs · B04 중 「매니페스트 ↔ 실물」 = tests/image-assets.test.mjs 가 이미 전수로 본다.
// 여기선 그 밖: U06 data-el 하나 · U11 글 크기 하한 · U12 금칙어 · 이름 겹침 · M06 그림 경로 · B04 소비처.

const srcTs = walk(join(ROOT, 'src'), /\.(ts|html)$/);
const cssFiles = walk(join(ROOT, 'src'), /\.css$/);

// U06: data-el 이름 정의는 소스 전체에서 하나 — `$()`가 첫 일치를 잡아 엉뚱한 자리에 그렸다
export function dataElDupes(files) {
  const seen = new Map();
  for (const f of files) for (const m of read(f).matchAll(/data-el="([^"$]+)"/g)) seen.set(m[1], [...(seen.get(m[1]) ?? []), rel(f)]);
  return [...seen].filter(([, at]) => at.length > 1).map(([k, at]) => `${k}: ${at.join(' · ')}`);
}

// U11: font-size · font 줄임 선언의 px 값 — 13.5 밑을 찾는다(「작은 글 13.5px 밑 금지」)
export function smallFonts(css, min = 13.5) {
  return stripCode(css).split('\n').flatMap((l, i) => {
    const m = /(?:font(?:-size)?|--t-[\w-]+)\s*:[^;}]*?(\d+(?:\.\d+)?)px/.exec(l);
    return m && Number(m[1]) < (/--t-.*var\(--brush\)/.test(l) ? 25 : min) ? [`${i + 1}: ${l.trim()}`] : [];
  });
}
// 판 위 HUD(집행기 체력 띠 · 무대 배율 밖 규칙)는 메타 화면 규칙(15) 밖이다
const HUD_SMALL = /^\s*\.boss-(mk|end)\b/;

// U12: 사용자 글의 금칙어(학생 전제 · 환불 문구) — 주석은 걷고 문자열만 본다
// 12-24: 실제 기관 이름(풍자가 사실 주장으로 읽힌다) · 특근 수당과 월급 봉투를 정기 결제로 읽히게 하는 말(둘 다 자동 결제가 아니다)
const BANNED = /학생|교복|등교|학점|졸업|수업|숙제|성적|환불 불가|고용노동부|국토교통부|산업안전보건공단|산업인력공단|근로복지공단|금융감독원|공정거래위원회|경찰청|소방청|국세청|구독|이달 한정/;
export function bannedWords(src) {
  return lines(stripCode(src), BANNED);
}

// U12b: 같은 것은 같은 이름(DECISIONS 18) — 무기(연장 아님) · 안전모(모자 아님) · 게이지(막대 아님). 「모자라다」는 뺀다
const GLOSSARY = /막대|연장|(?<![가-힣])모자(?![라란랄람랐])/;
export function glossaryHits(src) {
  return lines(stripCode(src), GLOSSARY);
}

// M06: 인라인 style의 CSS 변수에 상대 경로 url — 변수를 쓰는 스타일시트(assets/) 기준으로 풀려 404가 난다
export function relVarUrls(src) {
  return lines(src, /--[\w-]+\s*:\s*url\(\s*(&quot;|['"])?\.{0,2}\/(?!\/)/);
}

describe('고친 버그 → 정적 속성', () => {
  it('U06: data-el 이름은 소스 전체에서 정의가 하나뿐이다', () => {
    expect(dataElDupes(srcTs)).toEqual([]);
  });

  it('U11: CSS 글 크기는 13.5px 이상(판 위 HUD .boss-* · 아래 새 반례 두 파일 빼고 전수)', () => {
    const hits = cssFiles.filter((f) => !/(shop|maskEditor)\.css$/.test(f))
      .flatMap((f) => smallFonts(read(f)).filter((h) => !HUD_SMALL.test(h.replace(/^\d+: /, ''))).map((h) => `${rel(f)}:${h}`));
    expect(hits).toEqual([]);
  });

  it('U11: ts에 박은 글 크기도 13.5px 이상이다(시험판 메뉴 debugMenu.ts 빼고)', () => {
    const hits = srcTs.filter((f) => !/debugMenu\.ts$/.test(f)).flatMap((f) => smallFonts(read(f)).map(() => rel(f)));
    // 설치 안내(웹 전용) 여섯 줄은 12-24에 이미 있던 위반이다. 고치면 이 수를 줄이고, 늘리지 않는다
    expect(hits.filter((f) => f !== 'src/ui/installPrompt.ts')).toEqual([]);
    expect(hits.length).toBeLessThanOrEqual(6);
  });

  it('새 반례 U11-n6: 상점(shop.css)과 그 위 도트판(maskEditor.css)도 13.5px 밑 글이 없다', () => {
    // 지금: shop.css:134 `.sh-stampw .seal small` 13px(673e452가 넣고 0ed9e60 정리가 놓침) ·
    //       maskEditor.css:56 · 127 · 147 · 200 12.5px · :151 11px. 둘 다 메타 화면(상점)에서 여는 화면이다(DECISIONS 15)
    const hits = cssFiles.filter((f) => /(shop|maskEditor)\.css$/.test(f)).flatMap((f) => smallFonts(read(f)).map((h) => `${rel(f)}:${h}`));
    expect(hits).toEqual([]);
  });

  it('U12: 사용자 글(주석 밖 문자열)에 금칙어가 없고, 장비 이름과 아이템 이름이 서로 겹치지 않는다', async () => {
    expect(srcTs.flatMap((f) => bannedWords(read(f)).map((h) => `${rel(f)}:${h}`))).toEqual([]);
    // 처리방침 두 장은 신고 기관 이름을 적어야 해서 뺀다
    expect(lines(read(join(ROOT, 'index.html')), BANNED)).toEqual([]);
    expect(srcTs.flatMap((f) => glossaryHits(read(f)).map((h) => `${rel(f)}:${h}`)),
      '같은 것은 같은 이름: 무기(연장 아님) · 안전모(모자 아님) · 게이지(막대 아님). 글을 바꾸면 quips · stage-ui · font-glyphs 시험도 본다').toEqual([]);
    const { KITS } = await import('../src/meta/kit.ts');
    const { ITEM_COPY } = await import('../src/content/world.ts');
    const names = [...KITS.map((k) => k.name), ...Object.values(ITEM_COPY).map((c) => c.name)];
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('M06: 인라인 CSS 변수에 상대 경로 url이 없고, 「오늘의 철거 대상」 현장 테마마다 층 그림이 있다', async () => {
    expect(srcTs.flatMap((f) => relVarUrls(read(f)).map((h) => `${rel(f)}:${h}`))).toEqual([]);
    const { DEMO_SITES } = await import('../src/meta/progress.ts');
    expect(DEMO_SITES.length).toBeGreaterThan(0);
    for (const s of DEMO_SITES) expect(statSync(join(ROOT, 'public/img/floors', `${s.theme}.png`)).isFile(), s.theme).toBe(true);
  });

  it('B04: 매니페스트 그림 키마다 소비처가 있다(글자 그대로 또는 `접두-${…}` 꼴 + 꼬리 낱말이 소스에 있다)', () => {
    const manifest = JSON.parse(read(join(ROOT, 'src/assets/manifest.json')));
    const code = walk(join(ROOT, 'src'), /\.ts$/).map(read).join('\n');
    const lost = Object.keys(manifest.images).filter((k) => {
      if (new RegExp(`['"\`]${k}['"\`]`).test(code)) return false;
      const cut = k.indexOf('-');
      if (cut < 0) return true;
      const [head, tail] = [k.slice(0, cut + 1), k.slice(cut + 1)];
      return !(code.includes(`\`${head}\${`) && new RegExp(`['"]${tail}['"]`).test(code));
    });
    expect(lost).toEqual([]);
  });

  it('판정 함수가 문다: 중복 · 작은 글 · 금칙어 · 상대 경로 변수 예시는 걸리고 정상 예시는 안 걸린다', () => {
    expect(smallFonts('.a { font: 700 12.5px/1 x; }\n.b { font-size: 13.5px; }\n/* font-size: 9px */')).toEqual(['1: .a { font: 700 12.5px/1 x; }']);
    expect(bannedWords("const a = '수업 시작'; // 졸업")).toHaveLength(1);
    expect(bannedWords('// 졸업 금지')).toEqual([]);
    expect(relVarUrls(`style="--src:url('./img/a.png')"`)).toHaveLength(1);
    expect(relVarUrls(`style="background-image:url('./img/a.png')"`)).toEqual([]);
    expect(relVarUrls('style="--art:url(&quot;${url}&quot;)"')).toEqual([]);
    expect(glossaryHits("const a = '나무 막대';")).toHaveLength(1);
    expect(glossaryHits("const a = '창고가 모자란다';")).toEqual([]);
  });
});

// ── 루트 지침 산문 → 가드(2026-12-05 지침 감사) ─────────────────────────────────────────
// CLAUDE.md에 산문으로만 있던 규칙 중 기계로 잴 수 있는 것을 옮겼다. 실패 메시지가 곧 규칙 설명이다 —
// 매 세션 컨텍스트에 싣지 않고 어긴 순간에만 보인다.

// devDeps 셋 고정. fast-check도 이 규칙 때문에 tests/prop.ts로 직접 짰다
export function extraDevDeps(pkgText, allowed = ['typescript', 'vite', 'vitest']) {
  return Object.keys(JSON.parse(pkgText).devDependencies ?? {}).filter((k) => !allowed.includes(k));
}

// 네이티브는 src/platform/에서만 · window.Capacitor 런타임 조회만(bare import = 웹 번들 오염 · WebView 무음 null)
export function capacitorLeaks(relPath, src) {
  const hits = lines(stripCode(src), /from\s+['"]@capacitor|import\(\s*['"]@capacitor|require\(\s*['"]@capacitor/);
  if (!relPath.startsWith('src/platform/')) hits.push(...lines(stripCode(src, { blankStrings: true }), /\bCapacitor\b/));
  return hits;
}

// 화면 「먹 한 획」(DECISIONS 10): 그라데이션 · 흐림 · 그림자 칸 없음. 지금 있는 기능용 넷만 줄 내용으로 묶어 둔다
const CSS_SOFT = /gradient\(|box-shadow|blur\(|backdrop-filter|text-stroke/;
const CSS_SOFT_OK = [
  /var\(--fr-field, transparent\), transparent\)/, // style.css 무대 가장자리 페이드(창 밖 칠)
  /^background: repeating-linear-gradient\(90deg/, // 보스 게이지 칸 금
  /^--track: linear-gradient\(to right, hsl\(0/, // 도트판 색상 슬라이더 길(색 고르기)
  /^\.mk-sw\[aria-pressed="true"\] \{.*box-shadow: inset/, // 도트판 고른 색 안쪽 테
];
const WEAPON_BRANCH = /\bweapon(Id)?\s*[!=]==?\s*['"]|switch\s*\(\s*(\w+\.)?weapon(Id)?\s*\)/;
export function weaponIdBranches(src) {
  return lines(stripCode(src), WEAPON_BRANCH);
}

export function softCss(css) {
  return lines(stripCode(css), CSS_SOFT).filter((h) => !CSS_SOFT_OK.some((re) => re.test(h.replace(/^\d+: /, ''))));
}

// 블록 단위(선택자 · 본문)로 CSS를 훑는다. @media 속 블록은 마지막 { 를 본다
function cssBlocks(css) {
  return stripCode(css).split('}').flatMap((b) => {
    const i = b.lastIndexOf('{');
    return i < 0 ? [] : [{ sel: b.slice(0, i).split(/[{;\n]/).pop().trim(), body: b.slice(i + 1) }];
  });
}
// 테두리 칸(.inkseal · .seg · .tog)엔 거친 필터 금지(DECISIONS 10, 11-14 사용자 반려 두 번)
export function roughBorders(css) {
  return cssBlocks(css).filter((b) => /\.(inkseal|seg|tog)\b/.test(b.sel) && /url\(#rough/.test(b.body)).map((b) => b.sel);
}
// 붓글씨(--brush)는 25px 이상(작으면 2가 Z로 · S가 5로 읽힌다)
export function smallBrush(css, min = 25) {
  return cssBlocks(css).flatMap((b) => {
    if (!/var\(--brush\)/.test(b.body)) return [];
    const m = /font(?:-size)?\s*:[^;]*?(\d+(?:\.\d+)?)px/.exec(b.body);
    return m && Number(m[1]) < min ? [`${b.sel} ${m[0]}`] : [];
  });
}

// CLAUDE.md가 가리키는 레포 경로는 있어야 한다. git 밖 tmp/는 워크트리마다 없으니 가리키지 않는다
export function deadRefs(md, exists) {
  const out = [];
  for (const [, t] of md.matchAll(/`([^`\n]+)`/g)) {
    const p = t.split(/[\s(:]/)[0];
    if (!/^[\w.-]+(\/[\w.-]+)+\.(ts|mjs|js|css|md|json|svg|html)$/.test(p)) continue;
    if (p.startsWith('tmp/')) out.push(`${p} (git 밖)`);
    else if (!exists(p)) out.push(p);
  }
  return out;
}

// 깜빡임 금지(사용자 11-22 두 번 「깜빡임은 다 빼 눈아파」): 한 @keyframes 안에서 꺼졌다 다시 켜지는 골짜기를 찾는다.
// 한 봉우리(오름 → 버팀 → 내림)는 안 걸린다. infinite · 되풀이로 0과 1을 오가는 것도 골짜기로 친다
export function blinkFrames(css) {
  const code = stripCode(css);
  return [...code.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].flatMap(([, name, body]) => {
    const pts = [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, at, decl]) => {
      const o = /(?:^|[;\s])opacity:\s*([\d.]+)/.exec(decl);
      const v = /visibility:\s*(\w+)/.exec(decl);
      if (!o && !v) return [];
      return at.split(',').map((k) => [{ from: 0, to: 100 }[k.trim()] ?? parseFloat(k), v?.[1] === 'hidden' ? 0 : o ? Number(o[1]) : 1]);
    }).sort((a, b) => a[0] - b[0]);
    if (!pts.length) return [];
    // 안 적은 끝은 켜진 채다
    if (pts[0][0] > 0) pts.unshift([0, 1]);
    if (pts.at(-1)[0] < 100) pts.push([100, 1]);
    const v = pts.map((x) => x[1]);
    const dip = Math.max(0, ...v.slice(1, -1).map((x, i) => Math.min(Math.max(...v.slice(0, i + 1)), Math.max(...v.slice(i + 2))) - x));
    // animation 선언을 쉼표로 갈라 이 이름이 든 조각에 infinite나 2 이상의 횟수가 있는지 본다
    const again = [...code.matchAll(/(?<![\w-])animation:([^;}]+)/g)]
      .flatMap((m) => m[1].replace(/\([^()]*\)/g, '').replace(/\([^()]*\)/g, '').split(','))
      .some((a) => a.split(/\s+/).includes(name) && /(?<!\S)(infinite|[2-9]|\d{2,})(?!\S)/.test(a));
    const loops = again && Math.max(...v) - Math.min(...v) > 0.3;
    return dip > 0.3 || loops ? [name] : [];
  });
}

// 번진 빛 금지(사용자 11-03 「빛은 연출로」): 캔버스에서 빛을 번지게 까는 길을 막는다. shadowBlur는 위 가드가 본다
const GLOW = /createRadialGradient|\.filter\s*=|globalCompositeOperation\s*=\s*['"](lighter|screen|color-dodge|soft-light|hard-light|overlay)['"]/;
export function glowUses(src) {
  return lines(stripCode(src), GLOW);
}

// 먼저 물어야 하는 시험(머리 주석의 ★ · 「계약」 · 「사용자가 고른 판」)의 it 수. 줄이거나 지우거나 skip으로 끄면 여기서 떨어진다.
// 단언을 느슨하게 고치는 것까지는 못 잡는다. 늘었으면 이 수도 올린다
const GUARDED = {
  'camera.test.ts': 10, 'contact-contract.test.ts': 1, 'fx-approved.test.ts': 1, 'jump.test.ts': 8, 'mask-shop.test.ts': 13, 'ops.test.ts': 12,
  'ota.test.ts': 16, 'peakcombo.test.ts': 5, 'pin.test.ts': 14, 'storage.test.ts': 32, 'wave0.test.ts': 19,
};

const LOOSE_FONTS = 98;
const CANON_MAX = 68; // 12-05 실측(src · tests의 「[정본」 줄 수, 이 파일 뺌). 딱지를 걷으면 이 수도 내린다
const CLAUDE_MD_MAX = 3200; // 바이트. 12-05 감사 · 제거 평가에서 38.6KB → 3.0KB. 늘리려면 무엇을 시험으로 못 옮기는지부터 적는다

describe('루트 지침 → 가드', () => {
  it('devDependencies는 vite · typescript · vitest 셋뿐이다', () => {
    expect(extraDevDeps(read(join(ROOT, 'package.json'))), '새 도구를 들이지 말고 직접 짠다(속성 시험 = tests/prop.ts)').toEqual([]);
  });

  it('Capacitor는 src/platform/에서만, bare import 없이 만난다', () => {
    const hits = walk(join(ROOT, 'src'), /\.(ts|mjs|js)$/).flatMap((f) => capacitorLeaks(rel(f), read(f)).map((h) => `${rel(f)}:${h}`));
    expect(hits, '네이티브 접근은 src/platform/의 window.Capacitor.Plugins 런타임 조회뿐. 플러그인 패키지는 shell/에만 둔다').toEqual([]);
  });

  it('src/core에 무기 id 분기가 없다', () => {
    expect(scanFiles(coreFiles, weaponIdBranches), '무기 고유 규칙은 core에서 무기 id로 가르지 말고 WeaponSpec의 선택 칸(src/config.ts)으로 넣는다').toEqual([]);
  });

  it('[정본] 딱지는 늘지 않는다', () => {
    const files = [...walk(join(ROOT, 'src'), /\.ts$/), ...walk(join(ROOT, 'tests'), /\.(ts|mjs)$/)].filter((f) => basename(f) !== 'invariants-static.test.mjs');
    const n = files.reduce((a, f) => a + read(f).split('\n').filter((l) => l.includes('[정본')).length, 0);
    expect(n, '[정본] 딱지는 원작 명시 수치가 아니다(계획서 유래 · 원작 exe 대조 없음). 새로 붙이지 말고 [튜닝] · [검증요]로 쓴다. 원작 대조 정본 = docs/ORIGINAL_BENCHMARK_2026-08-30.md §3').toBeLessThanOrEqual(CANON_MAX);
  });

  it('화면 CSS에 그라데이션 · 흐림 · 그림자가 새로 없고, 거친 가장자리 변수는 none이다', () => {
    const hits = cssFiles.flatMap((f) => softCss(read(f)).map((h) => `${rel(f)}:${h}`));
    expect(hits, '화면은 「먹 한 획」(정본 = src/style.css 머리말): 그라데이션 · 흐림 · 그림자 칸 없음(사용자 11-01 「그림자지는칸 컨셉좀 버려」)').toEqual([]);
    for (const re of CSS_SOFT_OK) expect(cssFiles.some((f) => lines(stripCode(read(f)), CSS_SOFT).some((h) => re.test(h.replace(/^\d+: /, '')))), `낡은 예외 ${re}`).toBe(true);
    const css = stripCode(read(join(ROOT, 'src/style.css')));
    for (const v of ['--sealclip', '--sealclip2', '--cutclip']) {
      expect(new RegExp(`${v}\\s*:\\s*([^;]+);`).exec(css)?.[1].trim(), `${v} — 잘라 낸 거친 가장자리는 사용자가 반려(11-14 「버튼 울퉁불퉁프레임이별로임」 · 「흐린테두리도쓰지마」)`).toBe('none');
    }
  });

  it('테두리 칸엔 거친 필터가 없고, 붓글씨는 25px 이상이다', () => {
    const rough = cssFiles.flatMap((f) => roughBorders(read(f)).map((s) => `${rel(f)}: ${s}`));
    expect(rough, '.inkseal · .seg · .tog엔 filter: url(#rough*)를 걸지 않는다. 먹 맛은 채운 인장 · 컷 틀 · 붓 획 · 도장에만').toEqual([]);
    const brush = cssFiles.flatMap((f) => smallBrush(read(f)).map((s) => `${rel(f)}: ${s}`));
    expect(brush, '붓글씨(동해독도)는 25px 이상만 — 작으면 2가 Z로, S가 5로 읽힌다. 등급 글자는 본문 굵게').toEqual([]);
  });

  it('화면 CSS에 깜빡이는 애니메이션이 없다', () => {
    // g-wave = 담당자 무전기의 작은 전파 획(말하는 동안만). 12-24 감사 때 이미 있던 하나뿐이고 새로 더하지 않는다
    const hits = cssFiles.flatMap((f) => blinkFrames(read(f)).map((k) => `${rel(f)}: ${k}`));
    expect(hits, '꺼졌다 켜지는 연출 금지(사용자 「깜빡임은 다 빼 눈아파」). 급함 · 경고도 같다. 크기 · 높이 · 색을 한 번 바꿔 버티거나 숨 쉬듯 크기만 움직인다').toEqual(['src/style.css: g-wave']);
  });

  it('캔버스에 번진 빛이 없다', () => {
    const files = walk(join(ROOT, 'src'), /\.ts$/);
    expect(scanFiles(files, glowUses), '블룸 · 번진 빛 금지. 「발광」은 획의 모양과 타이밍으로 낸다(ink.hotCore)').toEqual([]);
    const grad = files.filter((f) => /createLinearGradient/.test(stripCode(read(f)))).map(rel);
    expect(grad, '선형 그라데이션은 칼 기운 획 하나(bladeFx.ts)에만 있다').toEqual(['src/render/bladeFx.ts']);
  });

  it('획은 알파로 지우지 않고, 메타 화면 글자는 --t-* 값을 쓴다(래칫)', () => {
    const ink = walk(join(ROOT, 'src/render'), /(bladeFx|weaponFx|wazaShow|ink)\.ts$|legend5[\\/][^\\/]+\.ts$/);
    expect(ink.length).toBeGreaterThan(8);
    expect(scanFiles(ink, (src) => lines(stripCode(src), /globalAlpha\s*=(?!=|\s*1;)/)), '먹 획은 옅어지며 사라지지 않는다. 꼬리부터 깎고 가늘게 줄인다').toEqual([]);
    const loose = ['meta', 'reward', 'shop', 'book'].flatMap((f) => stripCode(read(join(ROOT, `src/ui/${f}.css`))).match(/(?<![\w-])font(-size)?\s*:(?![^;}]*var\(--t-)[^;}]*/g) ?? []);
    expect(loose.length, '새 글자 크기를 만들지 말고 meta.css의 --t-title … --t-num을 쓴다. 줄었으면 이 수도 내린다').toBeLessThanOrEqual(LOOSE_FONTS);
  });

  it('사용자가 고른 자리: 보스 게이지는 위 가로 한 줄, 지도 쪽지의 긴 글은 펼친 뒤에만', () => {
    const boss = cssBlocks(read(join(ROOT, 'src/style.css'))).filter((b) => b.sel.trim() === '.hud-boss').map((b) => b.body).join();
    expect(boss, '왼쪽 세로 눈금으로 되돌리지 않는다').toMatch(/left: 0; right: 0;/);
    expect(Number(/height: (\d+)px/.exec(boss)?.[1])).toBeLessThanOrEqual(16);
    const view = read(join(ROOT, 'src/ui/stageView.ts'));
    const more = /<div class="mp-more-in">[\s\S]*?<\/div><\/div>`/.exec(view)?.[0] ?? '';
    expect(more).toContain('class="mp-note"');
    expect(more).toContain('${practice}');
    expect([view.split('class="mp-note"').length, view.split('${practice}').length], '난이도 글 · 보스 연습은 접힌 쪽지에 안 보인다').toEqual([2, 2]);
  });

  it('번개로 잃은 목숨은 가드 교육을 걸지 않는다', () => {
    expect(stripCode(read(join(ROOT, 'src/ui/scenes.ts'))), '번개는 가드로 못 막는다').toMatch(/e\.kind === 'lifeLost' && e\.why !== 'bolt' &&[^\n]*guardTaught\)/);
  });

  it('캔버스 표지를 틱 나머지로 껐다 켜지 않는다(깜빡임 금지)', () => {
    const files = walk(join(ROOT, 'src/render'), /\.ts$/);
    expect(scanFiles(files, (src) => lines(stripCode(src), /ticks\s*%\s*\d+\s*<\s*\d+\s*\)?\s*\?|(?:fillStyle|strokeStyle|alpha)\b.*Math\.floor\([^)]*tick[^)]*\)\s*%/i)), '예고는 오름 → 버팀으로 짓는다. 예외는 무적 점멸(renderer invulnLook) 하나').toEqual([]);
  });

  it('기록을 지워도 특가 기록은 남는다', () => {
    expect(stripCode(read(join(ROOT, 'src/ui/scenes.ts'))), '끝난 신입 특가가 다시 열린다').toMatch(/const \{ offers \} = save;\s*resetSave\(\);\s*save = loadSave\(\);\s*save\.offers = offers;/);
  });

  it('그리기 · 소리 층은 판의 난수를 건드리지 않는다', () => {
    const files = [...walk(join(ROOT, 'src/render'), /\.ts$/), ...walk(join(ROOT, 'src/audio'), /\.ts$/)];
    expect(scanFiles(files, (src) => lines(stripCode(src), /rngState\s*(=[^=]|\+=|\+\+)|\brand(Int)?\b.*core\/rng/)), '날씨 · 지나가는 것 · 철 그림이 rngState를 쓰면 같은 씨앗이 다른 판이 된다').toEqual([]);
  });

  it('동작 줄이기를 켜면 CSS 움직임이 전부 멎는다', () => {
    expect(stripCode(read(join(ROOT, 'src/style.css')))).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\*, \*::before, \*::after \{ animation: none !important; transition: none !important; \}/);
  });

  it('결제: 플러그인은 iap.ts만 만나고, 지급은 달을 넘긴 뒤 · 저장 결과를 돌려준다', () => {
    const files = walk(join(ROOT, 'src'), /\.ts$/);
    expect(files.filter((f) => /NativePurchases|native-purchases/.test(stripCode(read(f)))).map(rel)).toEqual(['src/platform/iap.ts']);
    const paid = /function paid\(p: Paid[\s\S]*?\n {2}\}/.exec(stripCode(read(join(ROOT, 'src/ui/scenes.ts'))))?.[0] ?? '';
    expect(paid.indexOf('rollMonth('), '늦게 복구된 특근 수당이 지난달에 붙는다').toBeGreaterThan(-1);
    expect(paid.indexOf('rollMonth(')).toBeLessThan(paid.indexOf('grantSku('));
    expect(paid, 'iap.ts는 이 값이 참일 때만 소비한다. 저장이 안 써졌는데 참을 돌려주면 산 것이 사라진다').toMatch(/return saveSave\(save\);\s*\}$/);
  });

  it('못 사는 상품은 결제 창에 안 가고, 특가 창은 하루 한 번만 뜬다', () => {
    const code = stripCode(read(join(ROOT, 'src/ui/scenes.ts')));
    const ask = /function askBuy\([\s\S]*?\n {2}\}/.exec(code)?.[0] ?? '';
    const blocked = /const blocked = [\s\S]*?\n {4}\};/.exec(ask)?.[0] ?? '';
    for (const need of [/const closed = !!sku\?\.sale && !offersNow\(/, /\|\| soldOut\(/, /\|\| closed\b/, /\|\| !iap\.sellable\(/]) {
      expect(blocked, '끝난 특가 · 품절 · 안 파는 상품이 결제 창까지 간다').toMatch(need);
    }
    expect(ask, '창을 열 때와 결제 단추를 누를 때 두 번 본다').toMatch(/if \(!sku \|\| blocked\(\)\)[\s\S]*\}, \(\) => \{ if \(blocked\(\)\) \{[^}]*return; \} void buySku\(sku\.id\); \}\);/);
    expect(code.match(/\bbuySku\(/g), 'buySku로 가는 길은 askBuy 하나다(선언 + 부름)').toHaveLength(2);
    expect(code, '띄운 날을 안 적으면 특가 창이 되풀이해 뜬다').toMatch(/save\.offers\.popDay = key;\s*saveSave\(save\);/);
  });

  it('사람 · 에이전트가 읽는 글은 모두 합쳐 예산 안이다', () => {
    const md = ['docs', 'assets', 'shell', 'scripts', '.claude'].flatMap((d) => (existsSync(join(ROOT, d)) ? walk(join(ROOT, d), /\.md$/) : [])).concat(join(ROOT, 'CLAUDE.md'), join(ROOT, 'README.md'))
      .filter((f) => !/node_modules|\.claude\/(handoffs|worktrees)/.test(rel(f)));
    const sum = md.reduce((a, f) => a + Buffer.byteLength(read(f).replace(/\r\n/g, '\n')), 0);
    expect(sum, `글이 ${sum}바이트다. 늘리기 전에 시험으로 못 옮기는지 보고, DEVLOG의 가장 오래된 절부터 지운다(12-24 평가: 옛 기록 1MB는 점수를 올리지 못했다)`).toBeLessThanOrEqual(68_000);
  });

  it('레포의 그림(png)은 모두 매니페스트에 있다', () => {
    const src = JSON.stringify(JSON.parse(read(join(ROOT, 'src/assets/manifest.json'))).images);
    expect(walk(join(ROOT, 'public/img'), /\.png$/).map(rel).filter((f) => !src.includes(`"${f.replace('public/img/', '')}"`))).toEqual([]);
  });

  it('코드 주석이 없는 문서를 가리키지 않는다', () => { // git show <커밋>:docs/… 꼴은 옛 글 안내라 뺀다
    const files = ['src', 'tests', 'scripts'].flatMap((d) => walk(join(ROOT, d), /\.(ts|mjs|css|tmpl)$/)).concat(join(ROOT, 'shell/capacitor.config.ts'), join(ROOT, 'shell/android/app/build.gradle'));
    const hits = files.flatMap((f) => [...read(f).matchAll(/(?<![\w/.:-])((?:[\w-]+\/)*[A-Z][\w-]*\.md)\b/g)].map((m) => m[1])
      .filter((p) => !['', 'docs/', 'assets/'].some((d) => existsSync(join(ROOT, d + p)))).map((p) => `${rel(f)}: ${p}`));
    expect([...new Set(hits)], '문서를 지웠으면 부르는 주석도 고친다. 까닭은 그 주석에 바로 적는다').toEqual([]);
  });

  it('결과 키는 게이트를 거쳐서만 움직인다', () => {
    const code = stripCode(read(join(ROOT, 'src/ui/scenes.ts')));
    const why = '결과 단추가 바로 동작하면 연타하던 손가락이 광고를 누른다. 누름은 domKey에 담고 gateStep을 지난 것만 resultDo로 간다';
    expect(code, why).toMatch(/onResultKey: \(k\) => \{ domKey = k; \},/);
    expect(code.match(/(?<!function )\bresultDo\(/g), why).toHaveLength(1);
    expect(code.match(/(?<!function )\btryRevive\(/g), why).toHaveLength(1);
    expect(code.indexOf('gateStep(resultGate, dk'), why).toBeGreaterThan(-1);
    expect(code.indexOf('gateStep(resultGate, dk')).toBeLessThan(code.search(/(?<!function )\bresultDo\(act\)/));
  });

  it('먼저 물어야 하는 시험이 줄지 않았다', () => {
    const less = Object.entries(GUARDED).filter(([f, n]) => {
      const at = join(ROOT, 'tests', f);
      return !existsSync(at) || (read(at).match(/^\s*(it|test)(\.each)?\(/gm) ?? []).length < n || /\b(describe|it|test)\.(skip|todo|only)\b/.test(read(at));
    }).map(([f]) => f);
    expect(less, '사용자가 고른 판이나 저장 · 결제 · OTA 계약을 묶은 시험이다. 지우거나 느슨하게 하기 전에 사용자에게 묻는다(스냅샷 -u 포함)').toEqual([]);
  });

  it('CLAUDE.md는 있는 파일만 가리키고 크기 예산 안이다', () => {
    const md = read(join(ROOT, 'CLAUDE.md'));
    expect(deadRefs(md, (p) => existsSync(join(ROOT, p))), 'CLAUDE.md가 없는 파일을 가리킨다 — 문장을 고치거나 지운다').toEqual([]);
    expect(Buffer.byteLength(md), 'CLAUDE.md는 매 세션 통째로 실린다. 기계가 못 잡는 판단만 두고, 사례 · 이력 · 수치는 DEVLOG · 해당 문서 · 시험 메시지로 옮긴다').toBeLessThanOrEqual(CLAUDE_MD_MAX);
  });

  it('판정 함수가 문다', () => {
    expect(blinkFrames('@keyframes a { 50% { opacity: 0; } }')).toEqual(['a']);
    expect(blinkFrames('@keyframes a { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }')).toEqual(['a']);
    expect(blinkFrames('@keyframes a { from { opacity: 0; } to { opacity: 1; } }\n.x { animation: a 0.3s steps(2) infinite; }')).toEqual(['a']);
    for (const use of ['a 0.12s 8 alternate', '0.2s infinite a', 'b 1s, a 0.2s cubic-bezier(0.2, 0.8, 0.3, 1) 3']) {
      expect(blinkFrames(`@keyframes a { from { opacity: 0; } to { opacity: 1; } }\n.x { animation: ${use}; }`), use).toEqual(['a']);
    }
    expect(blinkFrames('@keyframes a { from { opacity: 0; } to { opacity: 1; } }\n.x { animation: a 0.2s 12ms both, b 1s infinite; }'), '한 번만 켜진다').toEqual([]);
    expect(blinkFrames('@keyframes a { 0% { opacity: 0; } 20%, 70% { opacity: 1; } 100% { opacity: 0; } }\n.x { animation: a 1s; }'), '한 봉우리').toEqual([]);
    expect(blinkFrames('@keyframes a { 0%, 100% { scale: 1; } 50% { scale: 1.14; } }\n.x { animation: a 1s infinite; }'), '숨 쉬는 크기').toEqual([]);
    expect(glowUses("c.globalCompositeOperation = 'lighter';\nc.filter = 'blur(3px)'; // screen")).toHaveLength(2);
    expect(glowUses("c.globalCompositeOperation = 'multiply'; xs.filter((x) => x);")).toEqual([]);
    expect(bannedWords("const a = '고용노동부 인증';")).toHaveLength(1);
    expect(smallFonts('  --t-small: 500 9px/1.4 var(--sans);\n  --t-sec: 400 22px/1.1 var(--brush);\n  --t-name: 700 16px/1.3 var(--sans);')).toHaveLength(2);
    expect(extraDevDeps('{"devDependencies":{"vite":"1","fast-check":"3"}}')).toEqual(['fast-check']);
    expect(capacitorLeaks('src/ui/a.ts', "import { App } from '@capacitor/app';")).toHaveLength(1);
    expect(capacitorLeaks('src/ui/a.ts', 'const p = window.Capacitor?.Plugins;')).toHaveLength(1);
    expect(capacitorLeaks('src/platform/a.ts', 'const p = window.Capacitor?.Plugins;')).toEqual([]);
    expect(capacitorLeaks('src/ui/a.ts', "const why = 'Capacitor 없음'; // Capacitor")).toEqual([]);
    expect(softCss('.a { box-shadow: 0 2px 4px #000; }\n.b { background: linear-gradient(red, blue); }')).toHaveLength(2);
    expect(softCss('/* gradient( 금지 */ .a { color: red; }')).toEqual([]);
    expect(roughBorders('.x .inkseal { filter: url(#rough2); }\n.seal { filter: url(#rough); }')).toEqual(['.x .inkseal']);
    expect(roughBorders('@media (x) { .tog { filter: url(#rough); } }')).toEqual(['.tog']);
    expect(smallBrush('.a { font: 400 22px/1 var(--brush); }\n.b { font: 400 25px/1 var(--brush); }')).toEqual(['.a font: 400 22px']);
    expect(deadRefs('`src/x.ts` · `tmp/cap/a.mjs` · `npm test` · `tests/y.test.ts`', (p) => p === 'tests/y.test.ts')).toEqual(['src/x.ts', 'tmp/cap/a.mjs (git 밖)']);
    expect(weaponIdBranches("if (s.weapon === 'sword') {}\nswitch (s.weapon) {}\n// s.weapon === 'x'\nif (w.weapon === other) {}")).toHaveLength(2);
  });
});

describe('졸라맨이 이펙트에 묻히지 않는다(12-27)', () => {
  it('렌더러는 묵은 이펙트를 졸라맨보다 먼저, 갓 난 이펙트를 나중에 그린다', () => {
    const src = stripCode(read(join(ROOT, 'src/render/renderer.ts')));
    const at = (t) => { const i = src.indexOf(t); expect(i, t).toBeGreaterThan(0); return i; };
    for (const f of ['drawEffects', 'drawBladeFx']) {
      expect(at(`${f}(ctx, cam, 'old')`)).toBeLessThan(at('drawPlayer(ctx, s.player.pose'));
      expect(at('drawPlayer(ctx, s.player.pose')).toBeLessThan(at(`${f}(ctx, cam, part)`));
    }
  });
  it('날아오는 것은 집행기 앞에 그린다 — 뒤로 그리면 드론 탄이 몸통에 가렸다가 맞는 순간 나타난다', () => {
    const src = stripCode(read(join(ROOT, 'src/render/renderer.ts')));
    const boss = src.indexOf('drawBoss(ctx, s.boss, g)');
    expect(src.lastIndexOf('drawEntity(ctx, e, g)', boss)).toBeGreaterThan(src.indexOf("e.kind === 'cannon'")); // 앞에는 포탑만
    expect(src.indexOf('drawEntity(ctx, e, g)', boss)).toBeGreaterThan(boss);
  });
  it('게임 캔버스는 그림을 부드럽게 줄인다 — 끄면 기운 조각의 선이 톱니 · 점선이 된다', () => {
    expect(stripCode(read(join(ROOT, 'src/main.ts')))).toMatch(/ctx\.imageSmoothingEnabled = true;/);
  });
  it('쪽지를 고르는 동안 판 위 글씨 · 자막이 쪽지 뒤에 깔려 얼지 않는다', () => {
    const r = readFileSync('src/render/renderer.ts', 'utf8');
    expect(r).toMatch(/function drawPopups[^]*?if \(s\.perk\?\.offer\) \{ popups\.length = 0; return; \}/);
    const u = readFileSync('src/ui/scenes.ts', 'utf8');
    expect(readFileSync('src/ui/hud.ts', 'utf8')).toMatch(/offerEl\.hidden = !o;\s*if \(o\) noteEl\.hidden = true;/);
    // 고른 쪽지가 날아가는 동안(style.css perk-took)도 비운다 — 「미션 · 기와능선에 닿기」가 날아가는 쪽지 밑에서 떴다
    expect(u).toMatch(/if \(s\.perk\?\.offer\) offerHold = OFFER_HOLD;/);
    const hold = Number(u.match(/OFFER_HOLD = (\d+)/)?.[1]) * (1000 / 60);
    expect(hold).toBeGreaterThanOrEqual(Number(readFileSync('src/style.css', 'utf8').match(/perk-took (\d+)ms/)?.[1]));
    // 기록 대검 완파 그림의 얼굴이 자막 자리에 있는 동안(facing)도 비운다 — 「도감 · 바람탑」이 푸른 제비 위에 적혔다
    expect(u).toMatch(/const quiet = offerHold > 0 \|\| faceWait > 0 \|\| s\.boss\?\.st === 'defeated' \|\| facing;\s*const caps = quiet \? \[\] : runCaps\.observe/);
    expect(u).toMatch(/if \(facing && !wasFacing\) \{\s*const cut = hud\.yieldNote\(\);/);
  });
  it('고른 쪽지가 날아가는 시간은 hud.ts와 style.css가 같고, 날아가는 동안 손을 막지 않는다', () => {
    const ms = readFileSync('src/ui/hud.ts', 'utf8').match(/const TAKEN_MS = (\d+);/)?.[1];
    const css = readFileSync('src/style.css', 'utf8');
    expect(css).toContain(`animation: perk-took ${ms}ms both`);
    expect(css).toMatch(/\.hud-taken \.hud-perk \{ pointer-events: none; \}/);
  });
  it('안 보이거나 얼어 있는 판은 그리지 않는다 — 멈춤 · 메뉴 · 결과에서 같은 그림을 초당 60번 그려 폰이 뜨거워졌다. 크기를 다시 잡으면 쉬는 중에도 그린다', () => {
    const u = stripCode(readFileSync('src/ui/scenes.ts', 'utf8'));
    expect(u).toMatch(/function draw\(force = false\): void \{\s*if \(resting\(\) && !force\) return;/);
    expect(u).toMatch(/const still = done \|\| scene === 'pause' \|\| \(scene === 'title' && METAS\.has\(overlay\.getScreen\(\)\)\);/);
    expect(u).toMatch(/if \(homeT > UI_FLOW\.DRAW_REST\) return homeT % 2 === 1;/); // 홈은 한 장 걸러
    expect(stripCode(read(join(ROOT, 'src/main.ts')))).toMatch(/app\.draw\(canvasCleared\); canvasCleared = false;/);
  });
  it('마지막 목숨을 잃고 결과 종이가 뜰 때까지 점수판과 키가 남는다 — 한순간에 걷어 화면이 비고 꺼진 목숨도 안 보였다', () => {
    const u = stripCode(readFileSync('src/ui/scenes.ts', 'utf8'));
    expect(u).toMatch(/stage\.classList\.toggle\('last', name === 'gameover'\);/);
    expect(u).toMatch(/gameoverDelay -= 1;\s*if \(gameoverDelay === 0\) endLast\(\);/); // 결과 종이가 뜨는 틱에 걷는다
    expect(u).toMatch(/\(scene === 'gameover' && gameoverDelay > 0\)\) hud\.sync\(/); // 꺼진 목숨을 점수판에 긋는다
    expect(u).toMatch(/setPinned\(s\.player\.pose === 'pinned' && !s\.over\);/);
    expect(readFileSync('src/style.css', 'utf8')).toMatch(/#stage\.last > #touch-layer,\s*#stage\.last > #hud-layer \{ visibility: visible; \}/);
  });
  it('죽는 순간에 누른 뒤로 가기는 결과를 건너뛰지 않는다 — 멈추려던 손이 결과와 이어 하기를 못 보고 홈으로 나갔다', () => {
    expect(stripCode(readFileSync('src/ui/scenes.ts', 'utf8'))).toMatch(/case 'gameover':\s*if \(gameoverDelay > 0 \|\| overlayTicks > 0\) return;/);
  });
  it('판이 가려지면 멈춘다 — 앱이 뒤로 갈 때만이 아니라 알림창이 덮을 때(창 초점만 잃는다)와 눕혔을 때도', () => {
    const u = stripCode(readFileSync('src/ui/scenes.ts', 'utf8'));
    expect(u).toMatch(/window\.addEventListener\('blur', enterPause\);/);
    expect(u).toMatch(/onLifecycle\(\(fg\) => \{[^]*?enterPause\(\);\s*suspendAudio\(\);/);
    expect(u).toMatch(/sideways\?\.addEventListener\?\.\('change', \(e\) => \{ if \(e\.matches\) enterPause\(\); \}\);/);
  });
  it('튜토리얼에선 필살 이름과 완파 자막을 담당자 말풍선 아래로 내린다 — 처음 쓴 필살이 「지개벽」으로 읽혔다', () => {
    const r = stripCode(readFileSync('src/render/renderer.ts', 'utf8'));
    expect(r).toMatch(/drawWazaTitle\(ctx, s\.mode === 'training' \? 54 : 0\)/);
    expect(r).toMatch(/s\.mode === 'training' \? 74 : 0, flipSay\(\)/);
  });
  it('집행기 격파는 자막 판이 말한다 — 먹 글씨는 먹 튐과 몸통에 묻히고, 엔딩 도장과 같은 말을 두 번 했다', () => {
    const r = readFileSync('src/render/renderer.ts', 'utf8');
    expect(r).toMatch(/case 'bossDefeat':\s*fx\.startImpact[^]*?fx\.startCaption\(s\.boss \? BOSS_CAPTION/);
  });
});
