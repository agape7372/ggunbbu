import { GUEST, SAVE_KEY, SIGHT, TOUR, TPS, WELD } from './config';
import { validTourMarks } from './meta/tour';
import { sanitizeLayout, type ButtonLayout } from './input/layout';
import {
  DEFAULT_LOADOUT, DEFAULT_OWNED_IDS, enforceOwnedLoadout, sanitizeOwned, validateLoadout, type Loadout, SCORE_WEAPON_IDS, WEAPON_IDS,
} from './meta/loadout';
import { initAchieveProgress, mergeAchieves, type DailyState, type MissionProgress } from './meta/missions';
import { KIT_IDS, emptyItems, validateItems, type Items } from './meta/kit';
import { PAID_MAX, REGULAR_STEPS, SKU_IDS, skuById, validateRegular, type PaidLine, type Regular } from './meta/catalog';
import { emptyOffers, validateOffers, type Offers } from './meta/offers';
import { emptySeason, validateSeason, type Season } from './meta/season';
import { ROOKIE, dayKey, validateAttend, validateSalary, validateWage, type Attend, type Salary, type Wage } from './meta/progress';
import { LICENSE_EXAMS, scoreWeaponsDue, type DayCount } from './meta/economy';
import { emptyMask, isMaskArt, loadMaskBook } from './meta/mask';
import type { MaskEntry } from './meta/types';
import type { WeaponId } from './core/types';
import { isOpGrade, isOpId, type OpGrade, type OpId } from './meta/ops';
import { validateStageRecords, type StageRecord } from './meta/stageRecord';
import { RECENT_MAX } from './meta/recentRuns';
import { TODAY_EMPTY, validateToday, type TodaySave } from './meta/today';
import { toJob, type JobId } from './ui/homeLogic';

export interface SaveSettings {
  sound: boolean;
  vibration: boolean;
  leftHanded: boolean;
  shakeLevel: 0 | 1 | 2; // 0=off 1=약 2=기본
  flashLevel: 0 | 1 | 2; // 화면 번쩍임 — 0=off 1=약 2=기본
  bgm: boolean; // 음악 (sound = 전체 음소거가 우선)
  sfx: boolean; // 효과음
  /** 조작 키 배치 — 오른손 기준 무대 좌표(input/layout.ts). 없으면 기본 배치(무버전 추가 키) */
  buttonLayout?: ButtonLayout;
}

export interface SaveData {
  v: 1;
  bestArcade: number;
  bestTokoton: number;
  maxCombo: number;
  act2Cleared: boolean;
  buddhaMode: boolean; // 부처버전(2막 즉시 해금) 토글
  unlockedChapters: number; // 0~3
  butterTierReached: number; // 0~3 (경험한 버터바 회차)
  /** 지난주의 나(9판) — 주 번호(월요일 시작) · 이번 주 아케이드 최고 · 지난주 아케이드 최고. id −1 = 아직 안 셈 */
  week: Week;
  bookSeen: number; // 도감을 마지막에 열었을 때 찬 칸 수 — 이보다 많으면 도감 탭에 점(9판). −1 = 아직 안 셈(처음 홈에서 지금 수로)
  eventsSeen: number; // 이벤트 화면을 마지막에 열었을 때의 이벤트 수 — 그 뒤에 늘었으면 홈 「이벤트」 문에 점(12판)
  scoreSeen: string[]; // 알린 점수 무기(10판) — 결과 카드 · 엔딩 쪽지 · 홈 창(불러올 때 소급으로 들어온 것) 중 한 번
  vaultDoors: number; // 연 금고 문 구역 — 비트(ACT1.CHAPTER_THEMES 순서 1 · 2 · 4 · 8), 도감 「금고 문」(9판)
  weldTold: number; // 용접한 층 안내를 띄운 횟수(config WELD.TELL까지, 12판)
  guests: number; // 도감 「딸려 온 것」 — 비트(config GUEST.ORDER 차례, 12판)
  sights: number; // 도감 「구역 명물」 — 비트(config SIGHT.ALL 차례, 12판)
  tourMarks: number[]; // 그 최고 판에서 채마다 깬 시각(누적 틱 넷). 없으면 빈 줄
  weldBest: number; // 이벤트 「용접의 날」 — 60초 동안 가른 층 최고. 0 = 아직
  tourBest: number; // 이벤트 「명물 네 채」 — 넷을 다 부순 가장 빠른 시간(틱). 0 = 아직
  butterBest: Record<number, number>; // 회차별 최고점
  settings: SaveSettings;
  dust: number;
  orbit: number;
  owned: string[];
  loadout: Loadout;
  daily: DailyState | null;
  achieves: MissionProgress[];
  howtoSeen: boolean; // 첫 실행 조작 안내를 봤는지 (무버전 추가 키)
  guardTaught: boolean; // 평생 첫 목숨 손실 때 가드를 가르쳤는지 (무버전 추가 키)
  stats: SaveStats; // 평생 누적 — 철거 자격 조건 · 첫 판 판별 · 실적 (무버전 추가 키)
  license: number; // 철거 자격 등급 0(견습)~3(1급) (무버전 추가 키)
  opsGrade: Partial<Record<OpId, OpGrade>>; // 특별작전 최고 도장 (무버전 추가 키)
  maskArt: string; // 고른 가면의 그림(파생) — 형식은 meta/mask.ts 머리 주석 (무버전 추가 키)
  masks: MaskEntry[]; // 내 가면 목록. 옛 저장은 loadMaskBook이 maskArt에서 옮긴다 (무버전 추가 키)
  blanks: number; // 새로 그릴 수 있는 마스크 수 — 한 장 만들 때 하나 쓴다 (무버전 추가 키)
  maskId: string; // 고른 가면 id — 쓰는지는 loadout.mask (무버전 추가 키)
  stages: Record<string, StageRecord>; // 작업 지시서 판마다 기록 — meta/stageRecord.ts (무버전 추가 키)
  weaponBest: Partial<Record<WeaponId, number>>; // 무기마다 아케이드 최고 (12판 · 무버전 추가 키)
  recent: number[]; // 최근 아케이드 점수 열 판, 오래된 것부터 — meta/recentRuns.ts (무버전 추가 키)
  bestBare: number; // 시작 장비(목숨 · 필살) 없이 낸 아케이드 최고 (무버전 추가 키)
  vaultDry: number; // 통째 없이 연 금고 수 — 금고 천장(config VAULT.PITY) (무버전 추가 키)
  items: Items; // 시작 장비 보유량 — meta/kit.ts (무버전 추가 키)
  bought: string[]; // 산 적 있는 상품 id — 1회 상품 · 첫 구매 두 배 (무버전 추가 키)
  noAds: boolean; // 광고 없는 현장 (무버전 추가 키)
  salary: Salary; // 월급 봉투 남은 칸 (무버전 추가 키)
  attend: Attend; // 출근부 (무버전 추가 키)
  wage: Wage; // 일당 받은 단계 (무버전 추가 키)
  rookie: number; // 신입 과제 받은 단계 수 (무버전 추가 키)
  offers: Offers; // 시간제한 특가 — meta/offers.ts (무버전 추가 키)
  adDay: DayCount; // 상점 광고 궤도조각 하루 횟수 (무버전 추가 키)
  exchangeDay: DayCount; // 먼지 → 궤도조각 교환 하루 횟수 (무버전 추가 키)
  iapTokens: string[]; // 처리 끝낸 결제 토큰(최근 것만) — 중복 지급 방지 (무버전 추가 키)
  paid: PaidLine[]; // 결제 장부 — 환불 회수 · 문의 대조(meta/catalog.ts) (무버전 추가 키)
  season: Season; // 이달의 현장 — meta/season.ts (무버전 추가 키)
  regular: Regular; // 단골 도장 (무버전 추가 키)
  firstGift: boolean; // 첫 결제 선물을 받았나 (무버전 추가 키)
  closedTold: boolean; // 닫은 일감을 알렸나 — meta/closed.ts (무버전 추가 키)
  coffee: string; // 공짜 커피를 받은 날 (무버전 추가 키)
  today: TodaySave; // 오늘의 현장 — meta/today.ts (무버전 추가 키)
  homeJob: JobId; // 홈에서 마지막에 고른 일감 — ui/homeLogic.ts (무버전 추가 키)
}

export interface SaveStats {
  buildings: number;
  runs: number;
  specials: number;
  guards: number;
  bosses: number;
  /** 시작 장비를 들고 들어간 판 수 */
  kitRuns: number;
  /** 오늘의 현장을 끝낸 날 수(하루 한 번 · claimToday와 같은 날 키) */
  todays: number;
  /** 연 금고(아케이드 금고 층 · 9판) */
  vaults: number;
  /** 가드로 가른 용접 층 · 깬 딸려 온 것 · 고른 현장 조건(12판) */
  welds: number;
  guests: number;
  perks: number;
}

export const DEFAULT_SAVE: SaveData = {
  v: 1,
  bestArcade: 0,
  bestTokoton: 0,
  maxCombo: 0,
  act2Cleared: false,
  buddhaMode: false,
  unlockedChapters: 0,
  butterTierReached: 0,
  bookSeen: -1,
  eventsSeen: 0,
  week: { id: -1, best: 0, prev: 0 },
  vaultDoors: 0,
  weldTold: 0,
  guests: 0,
  sights: 0,
  tourMarks: [],
  weldBest: 0,
  tourBest: 0,
  scoreSeen: [],
  butterBest: {},
  settings: {
    sound: true,
    vibration: true,
    leftHanded: false,
    shakeLevel: 2,
    flashLevel: 2,
    bgm: true,
    sfx: true,
  },
  dust: 0,
  orbit: 0,
  owned: [...DEFAULT_OWNED_IDS],
  loadout: { ...DEFAULT_LOADOUT },
  daily: null,
  achieves: initAchieveProgress(),
  howtoSeen: false,
  guardTaught: false,
  stats: { buildings: 0, runs: 0, specials: 0, guards: 0, bosses: 0, kitRuns: 0, todays: 0, vaults: 0, welds: 0, guests: 0, perks: 0 },
  license: 0,
  opsGrade: {},
  maskArt: emptyMask(),
  masks: [],
  blanks: 0,
  maskId: '',
  stages: {},
  weaponBest: {},
  recent: [],
  bestBare: 0,
  vaultDry: 0,
  items: emptyItems(),
  bought: [],
  noAds: false,
  salary: { left: 0, key: '' },
  attend: { step: 0, key: '' },
  wage: { key: '', got: 0 },
  rookie: 0,
  offers: emptyOffers(),
  adDay: { key: '', n: 0 },
  exchangeDay: { key: '', n: 0 },
  iapTokens: [],
  paid: [],
  season: emptySeason(),
  regular: { stamps: 0, got: 0 },
  firstGift: false,
  closedTold: false,
  coffee: '',
  today: { ...TODAY_EMPTY },
  homeJob: 'arcade',
};

const BAK_KEY = `${SAVE_KEY}.bak`;
const BAD_KEY = `${SAVE_KEY}.bad`;

/**
 * localStorage에서 저장 데이터를 읽고 검증한다.
 * 사다리: 본 키 → .bak(저장 성공 때마다 갱신) → 기본값. 본 키 원문이 깨졌으면 .bad에 남긴다.
 */
export function loadSave(): SaveData {
  // SSR 또는 localStorage 부재 가드
  if (typeof localStorage === 'undefined') {
    return structuredClone(DEFAULT_SAVE);
  }
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const main = parseSlot(raw);
    if (main) return main;
    if (raw) {
      // 덮어쓰기 전에 깨진 원문 보존 — 덤이라, 용량이 모자라 던져도 .bak 복구는 이어간다
      try { localStorage.setItem(BAD_KEY, raw); } catch { /* .bad 생략 */ }
    }
    return parseSlot(localStorage.getItem(BAK_KEY)) ?? structuredClone(DEFAULT_SAVE);
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

/** 원문 하나를 파싱·검증한다. 비었거나 객체가 아니거나 깨졌으면 null. */
function parseSlot(raw: string | null): SaveData | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  return readSave(parsed);
}

/** 저장 객체 하나(기기 · 서버)를 검증한다. 객체가 아니면 null */
export function readSave(parsed: unknown): SaveData | null {
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null; // 배열도 객체라 통과하면 빈 저장이 .bak까지 덮는다
  return normalize(parsed as Record<string, unknown>);
}

function normalize(raw: Record<string, unknown>): SaveData {
  // ★08-30: 파싱 순서 = parse → migrate(raw) → validateAndClamp (levain persistence 문법).
  // 구 코드는 `v !== 1 → 전체 초기화`였다 — 스키마를 올리는 순간, 그리고 미래 버전에서
  // 롤백하는 순간 전 사용자 세이브가 전멸하는 지뢰. 이제 어떤 v라도 버리지 않고
  // 마이그레이션 후 필드 검증이 살릴 수 있는 만큼 살린다(clamp — 버리지 않는다).
  const data = migrate(raw);
  const owned = sanitizeOwned(data.owned); // BL-13: 카탈로그 교집합
  owned.push(...scoreWeaponsDue(owned, num(data.bestArcade, 0, 99_999_999), num(data.bestTokoton, 0, 99_999_999), data.act2Cleared === true)); // 점수 무기 — 이미 넘긴 기록은 불러올 때 소급
  // 깨진 그림은 빈 판으로 — 장착·소유는 그대로
  const book = loadMaskBook(data.masks, data.maskId, isMaskArt(data.maskArt) ? data.maskArt : emptyMask(), owned.includes('mask'));
  let loadout = enforceOwnedLoadout(validateLoadout(data.loadout), owned);
  if (loadout.mask === 'mask' && !book.maskId) loadout = { ...loadout, mask: 'none' }; // 쓸 가면이 없다
  return {
    v: 1,
    bestArcade: num(data.bestArcade, DEFAULT_SAVE.bestArcade, 99_999_999),
    bestTokoton: num(data.bestTokoton, DEFAULT_SAVE.bestTokoton, 99_999_999),
    maxCombo: num(data.maxCombo, DEFAULT_SAVE.maxCombo, 999),
    act2Cleared: typeof data.act2Cleared === 'boolean' ? data.act2Cleared : DEFAULT_SAVE.act2Cleared,
    buddhaMode: typeof data.buddhaMode === 'boolean' ? data.buddhaMode : DEFAULT_SAVE.buddhaMode,
    unlockedChapters: num(data.unlockedChapters, DEFAULT_SAVE.unlockedChapters, 3),
    butterTierReached: num(data.butterTierReached, DEFAULT_SAVE.butterTierReached, 3),
    week: loadWeek(data.week),
    eventsSeen: num(data.eventsSeen, 0),
    bookSeen: typeof data.bookSeen === 'number' && data.bookSeen >= 0 ? num(data.bookSeen, 0) : -1, // num은 음수를 0으로 자른다 — −1(안 셈)은 따로
    vaultDoors: num(data.vaultDoors, DEFAULT_SAVE.vaultDoors, 15),
    weldTold: num(data.weldTold, DEFAULT_SAVE.weldTold, WELD.TELL),
    guests: num(data.guests, DEFAULT_SAVE.guests, 2 ** GUEST.ORDER.length - 1),
    sights: num(data.sights, DEFAULT_SAVE.sights, 2 ** SIGHT.ALL.length - 1),
    tourMarks: validTourMarks(data.tourMarks, num(data.tourBest, 0, TOUR.LIMIT_SEC * TPS)),
    weldBest: num(data.weldBest, DEFAULT_SAVE.weldBest, 999),
    tourBest: num(data.tourBest, DEFAULT_SAVE.tourBest, TOUR.LIMIT_SEC * TPS),
    scoreSeen: Array.isArray(data.scoreSeen) ? [...new Set(data.scoreSeen.filter((x): x is string => typeof x === 'string' && (SCORE_WEAPON_IDS as readonly string[]).includes(x)))] : [],
    butterBest: clampButterBest(data.butterBest),
    settings: validateSettings(data.settings),
    dust: signed(data.dust),
    orbit: signed(data.orbit),
    owned,
    loadout,
    daily: dailyOf(data.daily),
    achieves: Array.isArray(data.achieves) ? mergeAchieves(progressList(data.achieves)) : initAchieveProgress(),
    howtoSeen: typeof data.howtoSeen === 'boolean' ? data.howtoSeen : DEFAULT_SAVE.howtoSeen,
    guardTaught: data.guardTaught === true,
    stats: validateStats(data.stats),
    license: num(data.license, 0, LICENSE_EXAMS.length),
    opsGrade: validateOpsGrade(data.opsGrade),
    ...book,
    // 옛 공방 주인은 여덟 장까지 공짜였다 — 남은 몫을 그대로 쥐여 준다
    blanks: num(data.blanks, owned.includes('mask') ? Math.max(0, 8 - book.masks.length) : 0, 9999),
    stages: validateStageRecords(data.stages),
    homeJob: toJob(data.homeJob),
    weaponBest: validateWeaponBest(data.weaponBest),
    recent: validateRecent(data.recent),
    bestBare: num(data.bestBare, 0, 99_999_999),
    vaultDry: num(data.vaultDry, 0, 99),
    items: validateItems(data.items),
    bought: strList(data.bought).filter((id) => (SKU_IDS as readonly string[]).includes(id)),
    noAds: data.noAds === true,
    salary: validateSalary(data.salary),
    attend: validateAttend(data.attend),
    wage: validateWage(data.wage),
    rookie: num(data.rookie, 0, ROOKIE.length),
    offers: validateOffers(data.offers),
    adDay: validateDayCount(data.adDay),
    exchangeDay: validateDayCount(data.exchangeDay),
    iapTokens: strList(data.iapTokens),
    paid: validatePaid(data.paid),
    season: validateSeason(data.season),
    regular: validateRegular(data.regular),
    firstGift: data.firstGift === true,
    closedTold: data.closedTold === true,
    coffee: dayKey(data.coffee),
    today: validateToday(data.today),
  };
}

/** 궤도조각 · 먼지 — 환불을 거두면 음수로 남을 수 있다 */
function signed(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(-99_999_999, Math.floor(v)) : 0;
}

/** 장부 — 모양이 맞는 줄만 살린다 */
function validatePaid(v: unknown): PaidLine[] {
  if (!Array.isArray(v)) return [];
  const n = (y: unknown): number => (typeof y === 'number' && Number.isFinite(y) ? Math.floor(y) : 0);
  const out: PaidLine[] = [];
  for (const x of v) {
    if (typeof x !== 'object' || x === null) continue;
    const o = x as Record<string, unknown>;
    const id = typeof o.id === 'string' ? skuById(o.id)?.id : undefined;
    if (typeof o.t !== 'string' || !o.t || !id) continue;
    const it = typeof o.items === 'object' && o.items !== null ? (o.items as Record<string, unknown>) : {};
    const items: PaidLine['items'] = {};
    for (const k of KIT_IDS) if (n(it[k]) > 0) items[k] = n(it[k]);
    out.push({
      t: o.t, id, at: n(o.at), day: typeof o.day === 'string' ? o.day : '', ...(typeof o.order === 'string' ? { order: o.order } : {}),
      orbit: n(o.orbit), dust: n(o.dust), blanks: n(o.blanks), items, owns: strList(o.owns), stamps: n(o.stamps),
      ...(o.gift === true ? { gift: true } : {}), ...(o.gone === true ? { gone: true } : {}),
      ...(typeof o.steps === 'number' && Number.isFinite(o.steps) && o.steps >= 1 ? { steps: Math.min(REGULAR_STEPS.length, Math.floor(o.steps)) } : {}),
    });
  }
  return out.slice(-PAID_MAX);
}

function strList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

function validateDayCount(v: unknown): DayCount {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
  return { key: dayKey(o.key), n: num(o.n, 0, 99) };
}

function validateStats(v: unknown): SaveData['stats'] {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
  const n = (x: unknown): number => num(x, 0, 99_999_999);
  return { buildings: n(o.buildings), runs: n(o.runs), specials: n(o.specials), guards: n(o.guards), bosses: n(o.bosses), kitRuns: n(o.kitRuns), todays: n(o.todays), vaults: n(o.vaults), welds: n(o.welds), guests: n(o.guests), perks: n(o.perks) };
}

/** 알려진 작전 id × 알려진 도장만 살린다 — 나머지는 버린다 */
function validateOpsGrade(v: unknown): SaveData['opsGrade'] {
  const out: SaveData['opsGrade'] = {};
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return out;
  for (const [id, g] of Object.entries(v as Record<string, unknown>)) {
    if (isOpId(id) && isOpGrade(g)) out[id] = g;
  }
  return out;
}

/**
 * 버전 마이그레이션 사다리 — v1이 현행. 미래에 v2를 만들면 여기서 v1→v2 변환을 단계로 쌓는다.
 * ★규칙(levain ARCHITECTURE §3 이식): 새 누적값·카운터는 버전을 올리지 말고 "무버전 추가 키"로
 * 얹는다(필드 가드가 기본값으로 채움). 버전 상향은 "기존 필드의 의미·구조가 바뀌어 구버전이
 * 오독하는 경우"로 한정 — 올리는 순간 그 버전을 모르는 과거 번들로의 OTA 롤백이 영구 금지된다.
 * 알 수 없는 v(부재·미래)는 절대 초기화하지 않는다 — 그대로 통과시켜 필드 검증에 맡긴다.
 */
function migrate(data: Record<string, unknown>): Record<string, unknown> {
  // 무버전 추가 키(guardTaught·stats)가 없는 옛 저장에 플레이 흔적이 있으면 이미 해 본 사람이다 —
  // 신입용 가드 가르치기·평생 첫 판 줄을 다시 띄우지 않는다(누적 건물 수는 되살릴 길이 없어 0부터).
  // howtoSeen 은 흔적이 아니다 — 안내만 닫고 한 판도 안 한 사람도 true 다
  const veteran = num(data.bestArcade, 0) > 0 || num(data.dust, 0) > 0 || data.act2Cleared === true;
  if (veteran && data.guardTaught === undefined) data.guardTaught = true;
  if (veteran && data.stats === undefined) data.stats = { buildings: 0, runs: 1 };
  // 해 본 사람은 수습 교육판(첫 실행, howtoSeen false면 뜬다)을 안 본다 — 설정 「수습 교육」으로만
  if (veteran && data.howtoSeen !== true) data.howtoSeen = true;
  return data;
}

/** 지난주의 나(9판) — 이번 주 번호 · 이번 주 최고 · 지난주 최고 */
export interface Week { id: number; best: number; prev: number }

function loadWeek(v: unknown): Week {
  const w = (v && typeof v === 'object' ? v : {}) as Partial<Week>;
  return { id: typeof w.id === 'number' && w.id >= 0 ? num(w.id, 0) : -1, best: num(w.best, 0), prev: num(w.prev, 0) };
}

/** 로컬 날짜의 주 번호 — 월요일에 바뀐다(1970-01-01은 목요일) */
export function weekOf(now: number): number {
  const d = new Date(now);
  return Math.floor((Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + 3) / 7);
}

/** 주가 넘어갔으면 이번 주 최고를 지난주로 넘긴다(한 주 넘게 비었으면 지난주는 0). 시계를 되돌리면 그대로 */
export function rollWeek(w: Week, now: number): Week {
  const id = weekOf(now);
  if (id <= w.id) return w;
  return { id, best: 0, prev: w.id >= 0 && id === w.id + 1 ? w.best : 0 };
}

/** 유한 숫자면 [0, max]로 clamp, 아니면 기본값 — NaN·음수·문자열 오염에도 기록을 버리지 않는다 */
function num(v: unknown, def: number, max = Number.MAX_SAFE_INTEGER): number {
  return typeof v === 'number' && Number.isFinite(v)
    ? Math.min(Math.max(0, Math.floor(v)), max)
    : def;
}

/** 진행 한 칸. 모양이 틀리면 null. count가 유한 수가 아니면(1e999) 0 — 받은 기록은 그대로 둔다(안 그러면 다시 저장한 null에 칸이 빠져 다시 받는다) */
function progressOf(v: unknown): MissionProgress | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== 'string' || typeof o.count !== 'number' || typeof o.claimed !== 'boolean') return null;
  return { id: o.id, count: Number.isFinite(o.count) ? o.count : 0, claimed: o.claimed };
}

const progressList = (v: unknown[]): MissionProgress[] => v.map(progressOf).filter((p) => p !== null);

/** 일일 — 칸 하나라도 모양이 틀리면 통째로 null(새로 뽑는다) */
function dailyOf(v: unknown): DailyState | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (!dayKey(o.dateKey) || !Array.isArray(o.items)) return null;
  const items = progressList(o.items);
  return items.length === o.items.length ? { dateKey: dayKey(o.dateKey), items } : null;
}

/**
 * SaveSettings을 검증하고 부분 손상을 복구한다.
 */
function validateSettings(settings: unknown): SaveSettings {
  if (typeof settings !== 'object' || settings === null) {
    return structuredClone(DEFAULT_SAVE.settings);
  }

  const s = settings as Record<string, unknown>;
  const buttonLayout = sanitizeLayout(s.buttonLayout);

  return {
    ...(buttonLayout ? { buttonLayout } : {}),
    sound:
      typeof s.sound === 'boolean' ? s.sound : DEFAULT_SAVE.settings.sound,
    vibration:
      typeof s.vibration === 'boolean'
        ? s.vibration
        : DEFAULT_SAVE.settings.vibration,
    leftHanded:
      typeof s.leftHanded === 'boolean'
        ? s.leftHanded
        : DEFAULT_SAVE.settings.leftHanded,
    shakeLevel: isValidShakeLevel(s.shakeLevel)
      ? s.shakeLevel
      : DEFAULT_SAVE.settings.shakeLevel,
    flashLevel: isValidShakeLevel(s.flashLevel)
      ? s.flashLevel
      : DEFAULT_SAVE.settings.flashLevel,
    bgm: typeof s.bgm === 'boolean' ? s.bgm : DEFAULT_SAVE.settings.bgm,
    sfx: typeof s.sfx === 'boolean' ? s.sfx : DEFAULT_SAVE.settings.sfx,
  };
}

/**
 * shakeLevel·flashLevel이 0 | 1 | 2 중 하나인지 검증한다.
 */
function isValidShakeLevel(value: unknown): value is 0 | 1 | 2 {
  return typeof value === 'number' && (value === 0 || value === 1 || value === 2);
}

/**
 * butterBest 항목별 구제 (08-30 검증: all-or-nothing 검증은 항목 하나 손상에 회차 전체
 * 기록을 날렸고, 값 clamp도 없어 1e300·음수가 영구 보존됐다). 키는 회차 1~3만.
 */
function validateWeaponBest(v: unknown): Partial<Record<WeaponId, number>> {
  const raw = typeof v === 'object' && v !== null ? v as Record<string, unknown> : {};
  const out: Partial<Record<WeaponId, number>> = {};
  for (const id of WEAPON_IDS) {
    const best = num(raw[id], 0, 99_999_999);
    if (best > 0) out[id] = best;
  }
  return out;
}

function validateRecent(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  return v.map((n) => num(n, 0, 99_999_999)).filter((n) => n > 0).slice(-RECENT_MAX);
}

function clampButterBest(v: unknown): Record<number, number> {
  if (typeof v !== 'object' || v === null) return {};
  const out: Record<number, number> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    const round = Number(k);
    if (!Number.isInteger(round) || round < 1 || round > 3) continue;
    if (typeof val !== 'number' || !Number.isFinite(val)) continue;
    out[round] = Math.min(Math.max(0, Math.floor(val)), 99_999_999);
  }
  return out;
}


/** 다른 탭이 저장을 바꿨나 — storage 이벤트의 key. null = 전부 지움 */
export const isSaveChange = (key: string | null): boolean => key === null || key === SAVE_KEY;

let frozen = false;

/** 이 페이지에선 더 저장하지 않는다 — 새로고침 직전(디버그 전해금)에 부른다. 숨김 저장(onLifecycle)이 앱이 든 옛 저장으로 덮지 않게 */
export function freezeSaves(): void {
  frozen = true;
}

/**
 * 저장 데이터를 localStorage에 저장한다. 본 키가 써진 뒤에만 .bak을 같은 내용으로 갱신한다.
 * 실패 시(QuotaExceededError 포함) 조용히 false. freezeSaves() 뒤엔 아무것도 쓰지 않는다(false).
 * 결제는 false를 보고 소비 · 승인을 미룬다(platform/iap.ts).
 */
export function saveSave(d: SaveData): boolean {
  if (frozen || typeof localStorage === 'undefined') {
    return false;
  }

  try {
    const json = JSON.stringify(d);
    localStorage.setItem(SAVE_KEY, json);
    localStorage.setItem(BAK_KEY, json);
    return true;
  } catch {
    // QuotaExceededError 포함 모든 예외를 무시한다.
    // 게임은 저장 실패에도 계속 동작한다.
    return false;
  }
}

/**
 * 저장 데이터를 초기화한다 (localStorage에서 삭제).
 */
export function resetSave(): void {
  if (typeof localStorage === 'undefined') {
    return;
  }

  try {
    // 백업까지 지운다 — 남기면 다음 로드가 지운 기록을 되살린다
    for (const k of [SAVE_KEY, BAK_KEY, BAD_KEY]) localStorage.removeItem(k);
  } catch {
    // 삭제 실패도 무시한다.
  }
}
