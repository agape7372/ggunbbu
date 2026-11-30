// 오늘의 현장 기록 · 보상(src/meta/today.ts) — 시계를 오가도 같은 날 보상 두 번 없음 · 하루 안 단계 고정 · 판은 날로 정해짐.
import { describe, it, expect } from 'vitest';
import { TODAY_EMPTY, claimToday, enterToday, todayDef, todayName, todayTier, validateToday, type TodaySave } from '../src/meta/today';
import { demoSite } from '../src/meta/progress';
import { TODAY_POOL } from '../src/core/todaySites';
import { forAll } from './prop';

const day = (n: number): string => { const d = new Date(Date.UTC(2026, 11, 1 + n)); return d.toISOString().slice(0, 10); };

describe('오늘의 현장 — 판 고르기', () => {
  it('잠김(단계 0 · 빈 날)이면 판이 없다', () => {
    expect(todayDef(TODAY_EMPTY)).toBeNull();
    expect(todayDef({ key: day(0), tier: 0, done: false })).toBeNull();
  });
  it('같은 날 · 단계면 같은 판, 테마 · 이름은 미션 탭 「오늘의 철거 대상」과 같다', () => {
    for (let n = 0; n < 60; n++) for (const tier of [1, 2, 3, 4]) {
      const t = { key: day(n), tier, done: false };
      const a = todayDef(t)!;
      expect(todayDef({ ...t })).toEqual(a);
      expect(TODAY_POOL[tier as 1].some((d) => d.id === a.id)).toBe(true);
      expect(a.theme).toBe(demoSite(day(n)).theme);
      expect(todayName(t)).toBe(demoSite(day(n)).name);
    }
  });
  it('단계 = 깬 명물 수', () => {
    const rec = (lamp: 0 | 1 | 2 | 3) => ({ lamp, stamps: 0, best: 0, score: 0, combo: 0 }) as never;
    expect(todayTier({})).toBe(0);
    expect(todayTier({ '1-1': rec(3), '1-B': rec(1) })).toBe(1);
    expect(todayTier({ '1-B': rec(1), '2-B': rec(0), '3-B': rec(2), '4-B': rec(3) })).toBe(3);
  });
});

describe('오늘의 현장 — 기록 · 보상', () => {
  it('속성(400회 × 40걸음): 시계를 오가도 날마다 보상 ≤ 1 · 받은 판은 그 날 묶은 단계 · 하루 안 단계는 0 → n 으로만 바뀜', () => {
    forAll(400, (g) => {
      let t: TodaySave = { ...TODAY_EMPTY };
      let now = g.int(10);
      let reached = g.int(5);
      const got = new Map<string, number>();
      const tierOf = new Map<string, number>();
      let run: string | null = null;
      for (let i = 0; i < 40; i++) {
        const op = g.int(5);
        if (op === 0) now = Math.max(0, now + g.int(5) - 2); // 시계 앞뒤로
        else if (op === 1) reached = Math.min(4, reached + g.int(2)); // 명물을 더 깸
        else if (op === 2) { t = enterToday(t, day(now), reached); run = t.tier > 0 ? t.key : null; }
        else if (op === 3 && run) { if (claimToday(t, run)) got.set(run, (got.get(run) ?? 0) + 1); }
        else if (op === 4) t = validateToday(JSON.parse(JSON.stringify(t))); // 저장 왕복
        const prev = tierOf.get(t.key);
        if (prev !== undefined && prev !== t.tier && prev !== 0) return `하루 안 단계 바뀜 ${t.key} ${prev}→${t.tier}`;
        if (t.key) tierOf.set(t.key, t.tier);
      }
      for (const [k, n] of got) if (n > 1) return `${k} 보상 ${n}번`;
    });
  });
  it('판 도중 날이 바뀌면(05:00) 어제 판으로 오늘 보상을 못 받는다', () => {
    let t = enterToday({ ...TODAY_EMPTY }, day(0), 2);
    const run = t.key;
    t = enterToday(t, day(1), 2);
    expect(claimToday(t, run)).toBe(false);
    expect(claimToday(t, t.key)).toBe(true);
    expect(claimToday(t, t.key)).toBe(false);
  });
  it('validateToday: 모양이 틀리면 빈 기록 · 왕복해도 같다', () => {
    for (const x of [null, 1, 'x', [], {}, { key: 5 }, { key: '2026-12-01', tier: 9 }, { key: 'bad', tier: 2, done: true }, { key: '2026-12-01', tier: 2.5, done: 1 }]) {
      const v = validateToday(x);
      expect(validateToday(JSON.parse(JSON.stringify(v)))).toEqual(v);
    }
    expect(validateToday({ key: '2026-12-01', tier: 3, done: true })).toEqual({ key: '2026-12-01', tier: 3, done: true });
  });
});
