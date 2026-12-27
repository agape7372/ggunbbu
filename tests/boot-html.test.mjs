// 시작 화면의 첫 그림은 index.html에 있다(src/ui/boot.ts) — 그림 파일이 빠지면 빈 종이로 켜진다
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

describe('시작 화면 첫 그림', () => {
  it('묶음이 오기 전에 뜨는 장면이다 — 그림이 다 있고 오류 글을 적을 자리가 있다', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const imgs = [...html.matchAll(/src="\.\/(img\/boot\/[^"]+)"/g)].map((m) => m[1]);
    expect(imgs).toHaveLength(2);
    for (const f of imgs) expect(existsSync(new URL(`../public/${f}`, import.meta.url)), f).toBe(true);
    expect(html).toContain('data-boot-msg');
    // 표식은 애니메이션으로 걷힌다 — 폰에서 애니메이션을 끈 사람에게도 제목을 덮고 남지 않는다
    expect(html).toMatch(/prefers-reduced-motion: reduce\) \{ \.bt-mark \{ display: none; \} \}/);
  });

  it('낡은 웹뷰에서는 켜지 않고 업데이트하라고 알린다 — 그 글은 옛 엔진도 읽는 말로만 쓴다', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const old = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
    const run = (win) => {
      const splash = { innerHTML: '' };
      const CSS = win.CSS;
      new Function('window', 'document', 'CSS', old)(win, { getElementById: () => splash }, CSS);
      return [win.oldWeb, splash.innerHTML];
    };
    const css = (ok) => ({ supports: () => ok });
    expect(run({ structuredClone: () => 0, CSS: css(true) })).toEqual([false, '']);
    expect(run({ CSS: css(true) })[1]).toContain('브라우저를 업데이트');
    expect(run({ structuredClone: () => 0, CSS: css(false), Capacitor: {} })[1]).toContain('com.google.android.webview');
    expect(old.replace(/\/\/.*$/gm, '')).not.toMatch(/=>|`|\?\.|\?\?|\b(?:const|let|class)\b/);
    expect(html).toContain("if (!window.oldWeb) import('/src/main.ts')");
  });
});
