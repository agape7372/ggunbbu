// 동작을 고쳤으면 시험도 남긴다. 글로 적어 둬도 안 지켜져서(2026-12-24 평가 18판 중 9판이 시험 0) 관문으로 만들었다.
// origin/main과 견줘 src 코드가 바뀌었는데 tests/가 그대로면 떨어진다. 그림 · 글 · 소리 폴더, 버전 파일, 주석만 바뀐 것은 안 본다.
// push 전 로컬 npm test에서만 문다. CI(main push)에서는 origin/main이 곧 HEAD라 늘 통과한다.
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const LOOK = /^src\/((render|content|audio|assets)\/|version\.ts$)/;
const code = (l) => l.slice(1).replace(/(?<!:)\/\/.*$/, '').trim();

/** `git diff -U0` 글에서 코드가 바뀐 src 파일. ponytail: 줄 단위라 여러 줄 문자열 속 `*` 줄은 주석으로 본다 */
export function changedCode(diff) {
  return diff.split(/^diff --git /m).slice(1).flatMap((part) => {
    const file = /^a\/\S+ b\/(\S+)/.exec(part)?.[1] ?? '';
    if (!/^src\/.*\.ts$/.test(file) || LOOK.test(file)) return [];
    const body = part.split('\n').filter((l) => /^[+-](?![+-]{2} )/.test(l));
    const side = (c) => body.filter((l) => l[0] === c).map(code).filter((l) => l && !/^(\*|\/\*)/.test(l)).join('\n');
    return side('+') === side('-') ? [] : [file];
  });
}
export const touchesTests = (diff) => /^diff --git a\/tests\//m.test(diff);

const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };

describe('동작을 고쳤으면 시험도 남긴다', () => {
  it('origin/main 뒤로 바뀐 코드에 시험이 따라왔다', (ctx) => {
    const base = git('merge-base', 'HEAD', 'origin/main').trim();
    if (!base) return ctx.skip(); // git이 없거나 origin/main을 모른다
    const diff = git('diff', '-U0', '--no-ext-diff', base);
    const files = changedCode(diff);
    const ok = touchesTests(diff) || git('ls-files', '-o', '--exclude-standard', 'tests').trim() !== '' || /^시험 없음: \S/m.test(git('log', '--format=%B', `${base}..HEAD`));
    expect(ok ? [] : files, 'scenes.ts · hud.ts에 판단을 바로 쓰면 시험할 수 없다. 판단은 순수 함수로 빼서(stageLogic · resultLogic처럼) 시험을 붙인다. 동작이 정말 안 바뀌면 커밋 글에 「시험 없음: 까닭」 한 줄을 쓴다').toEqual([]);
  });

  it('판정 함수가 문다', () => {
    const d = (f, ...l) => `diff --git a/${f} b/${f}\n--- a/${f}\n+++ b/${f}\n@@ -1 +1 @@\n${l.join('\n')}\n`;
    expect(changedCode(d('src/ui/hud.ts', '-  const a = 1;', '+  const a = 2;'))).toEqual(['src/ui/hud.ts']);
    expect(changedCode(d('src/ui/hud.ts', '-  const a = 1; // 옛 글', '+  const a = 1; // 새 글', '+  // 덧붙인 글', '+ * 글'))).toEqual([]);
    expect(changedCode(d('src/core/sim.ts', '-hurt(s);', '-heal(s);', '+heal(s);', '+hurt(s);')), '순서만 바꿔도 동작이다').toEqual(['src/core/sim.ts']);
    expect(changedCode(d('src/render/ink.ts', '+const a = 2;'))).toEqual([]);
    expect([touchesTests(d('tests/a.test.ts', '+1')), touchesTests(d('src/a.ts', '+1'))]).toEqual([true, false]);
  });
});
