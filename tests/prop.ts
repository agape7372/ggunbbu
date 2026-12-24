// 속성 시험 도우미 — 씨앗 난수로 입력을 지어 술어를 여러 번 돌린다. 떨어지면 회차와 씨앗을 메시지에 박아 그대로 재현한다.
// fast-check를 안 들이는 까닭: devDeps는 vite · typescript · vitest 셋뿐이다(invariants-static 이 센다).
// ponytail: 줄이기(shrink) 없음. 씨앗으로 재현되니 반례가 커서 못 읽을 때 더한다.
import { rngNext } from '../src/core/rng';

export interface Gen {
  /** [0,1) */
  (): number;
  /** 0..n-1 정수 */
  int(n: number): number;
  pick<T>(a: readonly T[]): T;
  bool(p?: number): boolean;
}

export function gen(seed: number): Gen {
  let st = seed | 0;
  const g = (() => { const r = rngNext(st); st = r.state; return r.value; }) as Gen;
  g.int = (n) => Math.floor(g() * n);
  g.pick = (a) => a[g.int(a.length)]!;
  g.bool = (p = 0.5) => g() < p;
  return g;
}

/** 술어를 runs번 돌린다. 술어는 어긋난 점을 글로 돌려주면 실패, 아무것도 안 돌려주면 통과다. 예외도 실패로 센다. */
export function forAll(runs: number, body: (g: Gen, i: number) => string | void, seed = 1): void {
  for (let i = 0; i < runs; i++) {
    const s = (Math.imul(seed, 0x9e3779b1) + i) | 0;
    let why: string | void;
    try { why = body(gen(s), i); } catch (e) { why = `예외 ${(e as Error).stack ?? e}`; }
    if (why) throw new Error(`속성 깨짐 — 회차 ${i} · 씨앗 ${s}: ${why}`);
  }
}
