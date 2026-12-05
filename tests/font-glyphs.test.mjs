import { expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// 글꼴은 소스에 쓰인 글자만 담은 서브셋이다(scripts/subset-fonts.py). 새 문구의 글자가
// 서브셋에 없으면 그 글자만 시스템 글꼴로 튀어 한 단어 안에서 서체가 갈린다.
// 이 테스트가 깨지면: python scripts/subset-fonts.py <원본 TTF 폴더> 를 다시 돌린다.
const root = fileURLToPath(new URL('..', import.meta.url));

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|json)$/.test(name) && name !== 'font-glyphs.json') out.push(p);
  }
  return out;
}

it('every non-ASCII character in the source is inside the font subset', () => {
  const { text } = JSON.parse(readFileSync(join(root, 'src/assets/font-glyphs.json'), 'utf8'));
  const have = new Set(text);
  const pages = readdirSync(join(root, 'public')).filter((n) => n.endsWith('.html')).map((n) => join(root, 'public', n));
  // .env.production 의 VITE_SELLER_INFO(판매자 표시)는 빌드 변수로 화면에 실린다 — 소스 밖 글자도 서브셋에 있어야 한다
  const files = [...walk(join(root, 'src')), join(root, 'index.html'), join(root, '.env.production'), ...pages];
  const missing = new Map();
  for (const f of files) {
    for (const ch of readFileSync(f, 'utf8')) {
      if (ch.codePointAt(0) > 127 && !have.has(ch)) missing.set(ch, f.slice(root.length));
    }
  }
  expect([...missing.entries()],
    '서브셋 밖 글자다(주석도 센다 · CSS 주석은 안 본다). 싼 길 = 그 주석 · 문구를 서브셋 안 말로 고친다. ' +
    '새 글자가 꼭 필요하면 원본 TTF 7개(Black Han Sans · IBM Plex Sans KR 500/700 · IBM Plex Mono 700 · 동해독도 · 고운바탕 400/700, ' +
    'Google Fonts 저장소)를 tmp/fonts-src/에 받아 python scripts/subset-fonts.py tmp/fonts-src 로 다시 굽는다').toEqual([]);
});
