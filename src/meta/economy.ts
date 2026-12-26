// 메타 재화. 먼지(dust)=플레이 적립, 궤도(orbit)=광고·미션·상점.
// DOM/core 없음. 지갑 객체는 호출측이 들고, 여기선 더하고 뺀다.

import { isOpen } from '../content/open';
import type { ScoreWeaponId } from '../core/types';

export interface Wallet {
  dust: number;
  orbit: number;
}

/** 건물 완파 1채당 먼지 */
export const DUST_PER_BUILDING = 2;

/** 필살기 1회당 먼지 */
export const DUST_PER_SPECIAL = 1;

/** 보급 상자 '먼지 자루' 1개 */
export const DUST_PER_SUPPLY = 10;

/** 무기는 먼지로 산다 — 플레이로 쌓은 재화가 손맛을 바꾸는 길. 철거칼은 기본 소유 */
export const WEAPON_DUST_COST: Readonly<Record<string, number>> = {
  hammer: 300,
  crowbar: 300,
  grinder: 400,
  // 연장(11-20). 전설이 아니라 전설 값(1200~) 밑에 둔다(값이 오를수록 등급이 안 내려간다)
  shovel: 350,
  pipe: 500,
  drill: 600,
  pickaxe: 700,
  coredrill: 800,
  auger: 1000,
  jackhammer: 1100,
  diadrill: 1500, // 연장 전설
  // 대검 — 연장 셋을 다 사고 나서의 긴 목표. 맞교환이라 비쌀수록 세지는 않다(모양 값)
  iron: 450,
  brick: 550,
  saw: 600,
  hazard: 750,
  rod: 850, // 철근 대검(칼빛 꾸미기 rebar와 owned를 같이 쓰니 id를 따로 둔다)
  beam: 900,
  glass: 1050,
  flame: 1200,
  frost: 1200,
  thunder: 1400,
  tide: 1400, // 11-21 원소 다섯(해일 · 고드름 · 고압선 · 불새 · 그림자)도 전설 값 1400~2000 안
  icicle: 1500,
  onyx: 1600,
  volt: 1600,
  crane: 1800,
  phoenix: 1800,
  shade: 1900,
  brush: 2000,
  gold: 2400,
};

/** 마스크 한 개(도트판에 직접 찍는 얼굴) — 비싸게: 대검 최고 2400 위, 1급 응시료 4000 아래. 있던 장은 다시 그려도 무료 */
export const MASK_DUST_COST = 3000;

const has = (table: Readonly<Record<string, number>>, id: string): boolean =>
  Object.prototype.hasOwnProperty.call(table, id);

export function dustCost(id: string): number | undefined {
  return has(WEAPON_DUST_COST, id) ? WEAPON_DUST_COST[id] : undefined;
}

/** 결과 카드의 다음 목표 — 아직 안 가진 무기 중 가장 싼 것. 모자란 먼지(0이면 지금 살 수 있다). 다 가졌으면 null */
export function nextDustGoal(
  owned: readonly string[],
  dust: number,
): { id: string; cost: number; short: number } | null {
  let best: { id: string; cost: number } | null = null;
  for (const [id, cost] of Object.entries(WEAPON_DUST_COST)) {
    if (owned.includes(id)) continue;
    if (!best || cost < best.cost) best = { id, cost };
  }
  return best && { ...best, short: Math.max(0, best.cost - dust) };
}

// ── 점수 무기(무기 루프 12-18) ──────────────────────────────
/** 아케이드 최고 기록이 이 점수를 넘기면 그 대검이 들어온다. 팔지 않는다(먼지 값이 없다).
 *  문턱 = 사용자 대역 실측(tmp/loop9 score-dist): p10 30만 · 중앙 44만 · 사람 봇 중앙 69만 · 최대 94만 → 30만 · 60만 · 100만 */
/** track 'tokoton' = 야근 트랙(12-18 11판) — 야근 최고 기록으로 연다. 문턱 = 야근 분포 실측(tmp/loop11 toko-dist, 15분 상한): 사용자 대역 중앙 77만 · p90 101만 · 사람 봇 중앙 116만 → 100만 */
export const SCORE_WEAPONS: readonly { id: ScoreWeaponId; score: number; track?: 'tokoton' }[] = [
  { id: 'chain', score: 300_000 },
  { id: 'safe', score: 600_000 },
  { id: 'swallow', score: 1_000_000 },
  { id: 'mixer', score: 1_500_000 },
  { id: 'lasttrain', score: 1_000_000, track: 'tokoton' },
];

/** 아케이드 최고 best · 야근 최고 bestToko로 열렸는데 아직 없는 점수 무기 — 표 순서 */
export function scoreWeaponsDue(owned: readonly string[], best: number, bestToko = 0, cleared = false): ScoreWeaponId[] {
  return SCORE_WEAPONS.filter((w) => ((w.track ? bestToko : best) >= w.score || (byClear(w) && cleared)) && !owned.includes(w.id)).map((w) => w.id);
}

/** 야근이 닫혀 있는 동안 야근 대검은 집행기를 부수면 들어온다 — 얻을 길이 없는 칸을 안 남긴다. 먼저 얻은 것은 야근을 열어도 그대로다 */
export const byClear = (w: { track?: 'tokoton' }): boolean => !!w.track && !isOpen('tokoton');

/** 그 트랙(없으면 아케이드)에서 아직 못 연 다음 점수 무기 */
export function nextScoreWeapon(owned: readonly string[], track?: 'tokoton'): { id: ScoreWeaponId; score: number } | null {
  return SCORE_WEAPONS.find((w) => w.track === track && !owned.includes(w.id)) ?? null;
}

// ── 철거 자격 (C4) ─────────────────────────────────────────────
// 먼지의 영구 소비처. 누적 철거 건물 수(stats.buildings)가 조건, 먼지가 응시료다.
// 수치는 여기 한 곳에서만 만진다. 실측 수입(가드 봇, 먼지 ≈ 건물당 2.5)으로 맞췄다:
//   3급 = 첫날 한 시간 안(500 먼지 ≈ 구역1 20분) · 1급 = 하루 20~30분 플레이로 열흘 안팎.
export const LICENSE_TITLES = ['견습', '3급', '2급', '1급'] as const;

export interface LicenseExam {
  /** 응시 조건 — 누적 철거 건물 수 */
  buildings: number;
  /** 응시료(먼지) */
  fee: number;
}

/** index i = 등급 i 에서 i+1 로 가는 시험 */
export const LICENSE_EXAMS: readonly LicenseExam[] = [
  { buildings: 100, fee: 500 },
  { buildings: 500, fee: 1500 },
  { buildings: 2000, fee: 4000 },
];

const clampRank = (rank: number): number => Math.max(0, Math.min(LICENSE_EXAMS.length, Math.trunc(rank) || 0));

export function licenseTitle(rank: number): string {
  return LICENSE_TITLES[clampRank(rank)];
}

/** 다음 시험. 1급이면 null */
export function nextExam(rank: number): LicenseExam | null {
  return LICENSE_EXAMS[clampRank(rank)] ?? null;
}

export type ExamStatus = 'ok' | 'buildings' | 'dust' | 'max';

/** 지금 응시할 수 있나. 건물 조건이 먼저, 돈은 그다음 */
export function examStatus(rank: number, buildings: number, dust: number): ExamStatus {
  const exam = nextExam(rank);
  if (!exam) return 'max';
  if (buildings < exam.buildings) return 'buildings';
  return dust < exam.fee ? 'dust' : 'ok';
}

/** 응시. 되면 응시료를 빼고 한 단계 올린다. 안 되면 false, 지갑 불변 */
export function takeExam(inv: { license: number; dust: number; stats: { buildings: number } }): boolean {
  if (examStatus(inv.license, inv.stats.buildings, inv.dust) !== 'ok') return false;
  inv.dust -= nextExam(inv.license)!.fee;
  inv.license = clampRank(inv.license) + 1;
  return true;
}

/** 광고 1편당 궤도 */
export const ORBIT_PER_AD = 8;

/** 상점 광고 궤도조각 하루 횟수 — 광고 공장을 막는다 */
export const AD_ORBIT_DAILY = 5;

/** 하루 횟수 칸 — 날짜 키 + 횟수. 날짜가 바뀌면 0부터 센다 */
export interface DayCount {
  key: string;
  n: number;
}

// 되돌린 날(key가 오늘보다 앞섬)도 앞선 날의 횟수를 센다 — 키를 내리면 쓴 횟수가 다시 찬다
const dayLeft = (cap: number, day: DayCount, dateKey: string): number => Math.max(0, cap - (day.key >= dateKey ? day.n : 0));

function dayNote(day: DayCount, dateKey: string): void {
  if (day.key >= dateKey) { day.n += 1; return; }
  day.n = 1;
  day.key = dateKey;
}

/** 오늘 남은 상점 광고 횟수 */
export const adOrbitLeft = (day: DayCount, dateKey: string): number => dayLeft(AD_ORBIT_DAILY, day, dateKey);

/** 상점 광고 한 번을 센다 */
export const noteAdOrbit = dayNote;

/** 일일/업적 미션 궤도 기본치 */
export const ORBIT_MISSION_BASE = 12;

/** 한 판 광고 부활 상한 */
export const MAX_REVIVES_PER_RUN = 3;

/** 올려베기 · 용오름 해금 */
export const WAZA_ORBIT_COST = 80;

/** 코스메틱 1종 */
export const COSMETIC_ORBIT_COST = 40;

/**
 * 궤도 가격표.
 * 기본 소유(tenchi / ink / wire / flyer)는 0.
 */
export const ORBIT_COSTS: Readonly<Record<string, number>> = {
  ageba: WAZA_ORBIT_COST,
  baram: WAZA_ORBIT_COST,
  mukjul: 120,
  nakgwan: 120,
  dalmuri: 160,
  tenchi: 0,
  ink: 0,
  amber: COSMETIC_ORBIT_COST,
  slate: COSMETIC_ORBIT_COST,
  wire: 0,
  rebar: COSMETIC_ORBIT_COST,
  crescent: COSMETIC_ORBIT_COST,
  flyer: 0,
  stamp: COSMETIC_ORBIT_COST,
  orbit: COSMETIC_ORBIT_COST,
};

/** 광고 시청 시 보상 2배, 아니면 1배. */
export function applyAdBoost(base: number, watched: boolean): number {
  return watched ? base * 2 : base;
}

export function orbitCost(id: string): number | undefined {
  return Object.prototype.hasOwnProperty.call(ORBIT_COSTS, id) ? ORBIT_COSTS[id] : undefined;
}

/** 먼지·궤도를 지갑에 더한다. 환불로 남은 음수는 지우지 않는다(더한 만큼만 0에 다가간다). 음수를 더해도 0 밑으로 새로 내려가지 않는다. */
export function grant(inv: Wallet, d: number, o: number): void {
  inv.dust = Math.max(Math.min(0, inv.dust), inv.dust + d);
  inv.orbit = Math.max(Math.min(0, inv.orbit), inv.orbit + o);
}

/** 궤도 n을 쓴다. 모자라면 false, 잔액 불변. */
export function spendOrbit(inv: Wallet, n: number): boolean {
  if (n < 0) return false;
  if (inv.orbit < n) return false;
  inv.orbit -= n;
  return true;
}

/** 먼지 n을 쓴다. 모자라면 false, 잔액 불변. */
export function spendDust(inv: Wallet, n: number): boolean {
  if (n < 0) return false;
  if (inv.dust < n) return false;
  inv.dust -= n;
  return true;
}

/** 먼지 → 궤도조각 교환 단위 */
export const DUST_EXCHANGE = { dust: 50, orbit: 5 } as const;

/** 하루 교환 횟수 — 궤도조각은 영구 사용처가 좁아 무료 공급을 하루 한도로 묶는다. 날짜 키는 오늘 미션과 같은 05:00 KST 경계(kstDateKey) */
export const EXCHANGE_DAILY = 10;

/** 오늘 남은 교환 횟수 */
export const exchangeLeft = (day: DayCount, dateKey: string): number => dayLeft(EXCHANGE_DAILY, day, dateKey);

/** 먼지 50을 궤도조각 5로 바꾼다. 하루 횟수를 넘겼거나 모자라면 false, 지갑 · 횟수 불변. */
export function exchangeDust(inv: Wallet, day: DayCount, dateKey: string): boolean {
  if (exchangeLeft(day, dateKey) <= 0 || inv.dust < DUST_EXCHANGE.dust) return false;
  inv.dust -= DUST_EXCHANGE.dust;
  inv.orbit += DUST_EXCHANGE.orbit;
  dayNote(day, dateKey);
  return true;
}

export function grantOrbit(inv: Wallet, n: number): void {
  grant(inv, 0, n);
}
