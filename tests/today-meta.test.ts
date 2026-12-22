// 오늘의 현장 기록 · 보상(src/meta/today.ts) — 시계를 오가도 같은 날 보상 두 번 없음 · 하루 안 단계 고정 · 판은 날로 정해짐.
import { describe, it, expect } from 'vitest';
import { TODAY_EMPTY, TODAY_ROTATE_FROM, claimToday, enterToday, settleToday, todayDef, todayIndex, todayName, todayTier, todayWelded, upcomingSites, validateToday, type TodaySave } from '../src/meta/today';
import { hash32 } from '../src/meta/missions';
import { hasStamp } from '../src/meta/stageRecord';
import type { StageResult } from '../src/core/stage';
import { demoSite } from '../src/meta/progress';
import { TODAY_POOL } from '../src/core/todaySites';
import { forAll } from './prop';

const day = (n: number): string => { const d = new Date(Date.UTC(2026, 11, 1 + n)); return d.toISOString().slice(0, 10); };

describe('오늘의 현장 — 판 고르기', () => {
  it('잠김(단계 0 · 빈 날)이면 판이 없다', () => {
    expect(todayDef(TODAY_EMPTY)).toBeNull();
    expect(todayDef({ ...TODAY_EMPTY, key: day(0) })).toBeNull();
  });
  it('같은 날 · 단계면 같은 판, 테마 · 이름은 미션 탭 「오늘의 철거 대상」과 같다', () => {
    for (let n = 0; n < 60; n++) for (const tier of [1, 2, 3, 4]) {
      const t = { ...TODAY_EMPTY, key: day(n), tier };
      const a = todayDef(t)!;
      expect(todayDef({ ...t })).toEqual(a);
      expect(TODAY_POOL[tier as 1].some((d) => d.id === a.id)).toBe(true);
      expect(a.theme).toBe(demoSite(day(n)).theme);
      expect(todayName(t)).toBe(demoSite(day(n)).name);
    }
  });
  it('순환(§9): 2026-12-14 ~ 2027-12-31 어느 연속 14일도 단계마다 14판이 다 다르고, 같은 날 단계끼리 순번이 다르다', () => {
    expect(TODAY_ROTATE_FROM).toBe('2026-12-14');
    const from = day(13);
    const keys: string[] = [];
    for (let n = 13; day(n) <= '2027-12-31'; n++) keys.push(day(n));
    expect(keys[0]).toBe(from);
    for (const tier of [1, 2, 3, 4] as const) {
      const ids = keys.map((key) => todayDef({ ...TODAY_EMPTY, key, tier })!.id);
      for (let i = 0; i + 14 <= ids.length; i++) expect(new Set(ids.slice(i, i + 14)).size, `${tier} ${keys[i]}`).toBe(14);
    }
    for (const key of keys) expect(new Set([1, 2, 3, 4].map((tier) => todayIndex(key, tier, 14))).size, key).toBe(4);
  });
  it('용접 현장이 붙은 뒤(§10): 새로 들어온 날은 21판이 연속 21일 다 다르고, 용접 날이 이틀 이어지지 않으며, 단계끼리 순번이 다르다', () => {
    const keys: string[] = [];
    for (let n = 21; day(n) <= '2027-12-31'; n++) keys.push(day(n));
    for (const tier of [1, 2, 3, 4] as const) {
      const ids = keys.map((key) => todayDef(enterToday(TODAY_EMPTY, key, tier))!.id);
      for (let i = 0; i + 21 <= ids.length; i++) expect(new Set(ids.slice(i, i + 21)).size, `${tier} ${keys[i]}`).toBe(21);
      const weld = keys.map((key) => todayWelded(todayDef(enterToday(TODAY_EMPTY, key, tier))!));
      for (let i = 0; i + 2 <= weld.length; i++) expect(weld[i] && weld[i + 1], `${tier} ${keys[i]}`).toBe(false);
    }
    for (const key of keys) expect(new Set([1, 2, 3, 4].map((tier) => todayIndex(key, tier, 21))).size, key).toBe(4);
  });
  it('다음 현장(이벤트 화면): 내일부터 나흘 · 그날 들어가서 받는 판과 같다', () => {
    const next = upcomingSites('2026-12-30', 3, 4);
    expect(next.map((d) => d.date.toISOString().slice(0, 10))).toEqual(['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
    const t = enterToday({ ...TODAY_EMPTY, key: '2026-12-30', tier: 3 }, '2027-01-01', 3);
    expect(next[1].def).toEqual(todayDef(t));
    expect(next[1].name).toBe(todayName(t));
  });
  it('묶음이 늘기 전에 들어온 날은 업데이트를 받아도 판이 그대로다(저장에 묶음 크기가 없으면 14)', () => {
    const old = validateToday({ key: '2026-12-22', tier: 2, done: true, stamps: 3, best: 900 });
    expect(todayDef(old)!.id).toBe(TODAY_POOL[2][todayIndex('2026-12-22', 2, 14)].id);
    expect(enterToday(old, '2026-12-22', 2)).toBe(old);
    const next = enterToday(old, '2026-12-23', 2);
    expect(validateToday(JSON.parse(JSON.stringify(next)))).toEqual(next);
    expect(todayDef(next)!.id).toBe(TODAY_POOL[2][todayIndex('2026-12-23', 2, 21)].id);
  });
  it('순환 전 날(2026-11-01 ~ 12-13)은 옛 식 그대로 — 앞 7판 · hash32(today+key) % 7', () => {
    const old = (key: string, tier: 1 | 2 | 3 | 4) => TODAY_POOL[tier][hash32(`today${key}`) % 7].id; // 순환 전 todayDef 의 식
    for (let n = -30; n <= 12; n++) for (const tier of [1, 2, 3, 4] as const) {
      expect(todayDef({ ...TODAY_EMPTY, key: day(n), tier })!.id, day(n)).toBe(old(day(n), tier));
    }
    expect(day(-30)).toBe('2026-11-01');
    expect(day(12)).toBe('2026-12-13');
  });
  it('날 키가 깨진 꼴이면 0번', () => {
    for (const key of ['bad', '2027-1-5', '2027/01/05', '9999-99-99x']) expect(todayIndex(key, 2, 14)).toBe(0);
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
    expect(validateToday({ key: '2026-12-01', tier: 3, done: true })).toEqual({ key: '2026-12-01', tier: 3, done: true, stamps: 0, best: 0 }); // 옛 저장
    expect(validateToday({ key: '2026-12-01', tier: 3, done: true, stamps: 5, best: 1800 })).toMatchObject({ stamps: 5, best: 1800 });
    for (const bad of [-1, 1.5, '3', NaN, null]) expect(validateToday({ key: '2026-12-01', tier: 1, stamps: bad, best: bad })).toMatchObject({ stamps: 0, best: 0 });
    expect(validateToday({ key: '2026-12-01', tier: 1, stamps: 32 }).stamps).toBe(0); // 도장 다섯 칸 밖
  });

  it('같은 날 다시 하면 도장 · 최고 시간이 쌓이고 소식은 지시서 셈 · 날이 바뀌면 비운다 · 지난 날 판은 안 남긴다', () => {
    const r = (ticks: number, safe: boolean, master = false, cleared = true): StageResult => ({
      id: 'today-1-1', diff: 1, cleared, ticks, score: 1, peakCombo: 1,
      stamps: { done: cleared, safe, inTime: true, secret: false, master }, splits: [], extra: false,
    });
    const t = enterToday({ ...TODAY_EMPTY }, day(0), 1);
    const a = settleToday(t, t.key, r(2000, false), day(0));
    expect(a.news).toMatchObject({ firstClear: true, newBest: true });
    expect(claimToday(t, t.key)).toBe(true);
    const b = settleToday(t, t.key, r(2200, true), day(0)); // 느리지만 무사고
    expect(b.news).toMatchObject({ firstClear: false, newBest: false });
    expect(hasStamp(b.news!.newStamps, 'safe')).toBe(true);
    expect(hasStamp(b.news!.newStamps, 'inTime')).toBe(false); // 이미 찍힌 도장은 새것이 아니다
    expect(settleToday(t, t.key, r(1500, false, true), day(0)).news).toMatchObject({ newBest: true, prevBest: 2000 });
    expect(settleToday(t, t.key, r(900, false, false, false), day(0)).news?.newBest).toBe(false); // 못 깬 판은 기록 그대로
    expect(t).toMatchObject({ best: 1500, done: true });
    expect(['done', 'safe', 'inTime', 'master'].every((k) => hasStamp(t.stamps, k as 'done'))).toBe(true);
    expect(validateToday(JSON.parse(JSON.stringify(t)))).toEqual(t); // 저장 왕복
    const old = { ...t };
    const next = enterToday(t, day(1), 1);
    expect(next).toMatchObject({ stamps: 0, best: 0, done: false });
    const late = settleToday(next, old.key, r(800, true, true), day(1)); // 어제 시작한 판이 05:00 넘어 끝남
    expect(late.news).toBeNull();
    expect(next).toMatchObject({ stamps: 0, best: 0 });
  });
});
