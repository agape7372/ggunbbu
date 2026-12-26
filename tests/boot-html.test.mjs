// 시작 화면의 첫 그림은 index.html에 있다(src/ui/boot.ts) — 그림 파일이 빠지면 빈 종이로 켜진다
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

describe('시작 화면 첫 그림', () => {
  it('묶음이 오기 전에 뜨는 장면이다 — 그림이 다 있고 오류 글을 적을 자리가 있다', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const imgs = [...html.matchAll(/src="\.\/(img\/boot\/[^"]+)"/g)].map((m) => m[1]);
    expect(imgs).toHaveLength(4);
    for (const f of imgs) expect(existsSync(new URL(`../public/${f}`, import.meta.url)), f).toBe(true);
    expect(html).toContain('data-boot-msg');
  });
});
