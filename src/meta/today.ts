// 오늘의 현장(정본 docs/TODAY_SITE.md §7) — 날마다 묶음(core/todaySites)에서 한 판. 곳 이름 · 테마는 미션 탭 「오늘의 철거 대상」과 같다.
// 날짜 키는 부르는 쪽이 ensureDaily(...).dateKey 를 넘긴다(미션 카드와 같은 날). 새 날은 key 가 앞설 때만(커피와 같은 꼴 — 시계를 오가도 같은 날 두 번 없음).
// 기록은 save.today 하나뿐 — save.stages 에 안 쓴다(지시서 업적 · 신입 단계가 오늘의 현장으로 차지 않게).

import { TODAY_POOL, type TodayTier } from '../core/todaySites';
import type { StageDef } from '../core/stages';
import type { Theme } from '../core/types';
import { hash32 } from './missions';
import { demoSite, type Reward } from './progress';
import type { StageResult } from '../core/stage';
import { STAMP_KEYS, emptyRecord, mergeResult, type RecordNews, type StageRecord } from './stageRecord';

export interface TodaySave {
  /** 이 기록의 날(KST 05:00 경계). '' = 한 번도 안 옴 */
  key: string;
  /** 그날 처음 들어올 때 묶은 단계 1~4(0 = 잠김). 하루 안에 명물을 더 깨도 그날 판은 안 바뀐다 */
  tier: number;
  /** 그날 판을 깨고 보상을 받았다 */
  done: boolean;
  /** 그날 찍은 정규 도장 비트(STAMP_KEYS 순서) — 같은 날 다시 하면 쌓인다 */
  stamps: number;
  /** 그날 정규 최고 시간(틱). 0 = 아직 */
  best: number;
  /** 그날 들어올 때의 묶음 크기 — 판을 고르는 셈이 이걸 쓴다. 업데이트로 묶음이 늘어도 하던 날의 판은 그대로. 없으면 늘기 전(14) */
  pool?: number;
}

export const TODAY_EMPTY: TodaySave = { key: '', tier: 0, done: false, stamps: 0, best: 0 };
/** 그날 처음 깨면 한 번 — 커피(30) · 일당 1단계(40)와 같은 급 */
export const TODAY_REWARD: Reward = { dust: 30 };
/** 깬 명물 수 = 단계. 종탑을 깨야 열린다 */
const BOSS_IDS = ['1-B', '2-B', '3-B', '4-B'] as const;

export function todayTier(stages: Readonly<Record<string, StageRecord>>): number {
  return BOSS_IDS.filter((id) => (stages[id]?.lamp ?? 0) > 0).length;
}

/** 이벤트를 열 때. 새 날(dateKey > key)이면 단계를 묶고 done 을 비운다. 같은 날 · 시계가 뒤로 간 날은 쥔 기록 그대로 */
export function enterToday(t: TodaySave, dateKey: string, tier: number): TodaySave {
  if (dateKey > t.key) return { key: dateKey, tier, done: false, stamps: 0, best: 0, pool: TODAY_POOL[1].length };
  if (t.tier === 0 && tier > 0) return { ...t, tier }; // 오늘 잠김으로 들어왔다가 같은 날 종탑을 깼다
  return t;
}

/** 날 번호 순환이 시작되는 날(TODAY_SITE.md §9). 그 전 날은 옛 식(앞 7판 · hash32) 그대로 — TodaySave 에 판 id 가 없어
 *  식이 바뀌면 그날 기록(done · stamps · best)이 다른 판에 붙는다. 게시가 이 날을 넘기면 상수를 게시 다음 날 이후로 올린다 */
export const TODAY_ROTATE_FROM = '2026-12-14';
/** 순환 전 묶음 크기(첫 묶음) */
const OLD_N = 7;
/** 용접 현장이 붙기 전 묶음 크기 */
const ROTATE_N = 14;
/** 용접 현장(묶음 뒤 일곱)이 한 주에 몰리지 않게 건너뛰며 돈다 — 2~3일에 한 번꼴 */
const WELD_STRIDE = 8;

/** 그날 · 그 단계의 묶음 순번. 순환 뒤 = (날 번호 + 단계 × 4) % 판 수 — 어느 연속 판 수 날도 다 다르고, 단계끼리 같은 날 순번이 엇갈린다 */
export function todayIndex(key: string, tier: number, n: number): number {
  if (key < TODAY_ROTATE_FROM) return hash32(`today${key}`) % OLD_N;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return 0;
  const day = Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86_400_000);
  const stride = n > ROTATE_N ? WELD_STRIDE : 1;
  return (((day * stride + tier * 4) % n) + n) % n;
}

/** 쥔 날의 판 — 잠김(단계 0)이면 null. id 는 묶음 id 그대로, 테마만 그날 곳의 것(그림 전용) */
export function todayDef(t: TodaySave): StageDef | null {
  if (t.tier < 1 || !t.key) return null;
  const tier = Math.min(4, t.tier) as TodayTier;
  const pool = TODAY_POOL[tier];
  const def = pool[todayIndex(t.key, tier, t.pool ?? ROTATE_N)];
  return { ...def, theme: demoSite(t.key).theme as Theme };
}

/** 그날 판에 용접한 층이 섞였나 — 이벤트 칸 · 지시서 머리말이 미리 알린다 */
export const todayWelded = (def: StageDef): boolean => def.script.includes('k');

export const todayName = (t: TodaySave): string => demoSite(t.key).name;

const DAY_MS = 86_400_000;

/** key 다음 날부터 n일 — 이벤트 화면 「다음 현장」. 단계는 지금 것(그날 들어올 때 다시 묶인다) */
export function upcomingSites(key: string, tier: number, n: number): { date: Date; name: string; def: StageDef }[] {
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(Date.parse(key) + (i + 1) * DAY_MS);
    const t = enterToday(TODAY_EMPTY, date.toISOString().slice(0, 10), tier);
    return { date, name: todayName(t), def: todayDef(t)! };
  });
}

/** 판을 깼을 때. 시작 때 쥔 날(runKey)이 지금 기록의 날이고 아직 안 받았으면 true(부르는 쪽이 보상을 준다) */
export function claimToday(t: TodaySave, runKey: string): boolean {
  if (runKey !== t.key || t.done || t.tier < 1) return false;
  t.done = true;
  return true;
}

/** 판이 끝났을 때 — 지시서와 같은 셈(mergeResult)으로 보고서 기록 · 소식을 낸다.
 *  시작 때 쥔 날(runKey)이 지금 기록의 날일 때만 그날 도장 · 최고 시간을 남기고 소식(첫 철거 · 새 도장 · 새 기록)을 준다.
 *  claimToday 보다 먼저 부른다(받기 전이어야 첫 철거로 센다) */
export function settleToday(t: TodaySave, runKey: string, r: StageResult, date: string): { rec: StageRecord; news: RecordNews | null } {
  if (runKey !== t.key) return { rec: mergeResult(emptyRecord(), r, date).rec, news: null };
  const m = mergeResult({ ...emptyRecord(), stamps: t.stamps, best: t.best, first: t.done ? t.key : '' }, r, date);
  t.stamps = m.rec.stamps;
  t.best = m.rec.best;
  return m;
}

/** 저장 칸 검증 — 모양이 틀리면 빈 기록 */
export function validateToday(x: unknown): TodaySave {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return { ...TODAY_EMPTY };
  const o = x as Record<string, unknown>;
  const key = typeof o.key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.key) ? o.key : '';
  const tier = typeof o.tier === 'number' && Number.isInteger(o.tier) && o.tier >= 0 && o.tier <= 4 ? o.tier : 0;
  const int = (v: unknown, max: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : 0);
  if (!key) return { ...TODAY_EMPTY };
  const t: TodaySave = { key, tier, done: o.done === true, stamps: int(o.stamps, (1 << STAMP_KEYS.length) - 1), best: int(o.best, Number.MAX_SAFE_INTEGER) };
  const pool = int(o.pool, TODAY_POOL[1].length);
  if (pool > ROTATE_N) t.pool = pool;
  return t;
}
