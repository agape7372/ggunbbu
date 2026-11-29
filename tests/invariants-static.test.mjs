import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// 불변 규칙(CLAUDE.md 1 · 6 · 13 · 14)을 소스를 읽어 지키는 정적 가드. 구성은 no-center-star.test.mjs와 같다.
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

// U11: font-size · font 줄임 선언의 px 값 — 13.5 밑을 찾는다(CLAUDE.md 15 「작은 글 13.5px 밑 금지」)
export function smallFonts(css, min = 13.5) {
  return stripCode(css).split('\n').flatMap((l, i) => {
    const m = /font(?:-size)?\s*:[^;}]*?(\d+(?:\.\d+)?)px/.exec(l);
    return m && Number(m[1]) < min ? [`${i + 1}: ${l.trim()}`] : [];
  });
}
// 판 위 HUD(집행기 체력 띠 · 무대 배율 밖 규칙)는 메타 화면 규칙(15) 밖이다
const HUD_SMALL = /^\s*\.boss-(mk|end)\b/;

// U12: 사용자 글의 금칙어(학생 전제 · 환불 문구) — 주석은 걷고 문자열만 본다
const BANNED = /학점|졸업|수업|숙제|성적|환불 불가/;
export function bannedWords(src) {
  return lines(stripCode(src), BANNED);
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

  it.fails('새 반례 U11-n6: 상점(shop.css)과 그 위 도트판(maskEditor.css)도 13.5px 밑 글이 없다', () => {
    // 지금: shop.css:134 `.sh-stampw .seal small` 13px(673e452가 넣고 0ed9e60 정리가 놓침) ·
    //       maskEditor.css:56 · 127 · 147 · 200 12.5px · :151 11px. 둘 다 메타 화면(상점)에서 여는 화면이다(CLAUDE.md 15)
    const hits = cssFiles.filter((f) => /(shop|maskEditor)\.css$/.test(f)).flatMap((f) => smallFonts(read(f)).map((h) => `${rel(f)}:${h}`));
    expect(hits).toEqual([]);
  });

  it('U12: 사용자 글(주석 밖 문자열)에 금칙어가 없고, 장비 이름과 아이템 이름이 서로 겹치지 않는다', async () => {
    expect(srcTs.flatMap((f) => bannedWords(read(f)).map((h) => `${rel(f)}:${h}`))).toEqual([]);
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
  });
});
