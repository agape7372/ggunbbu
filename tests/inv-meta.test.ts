// 시뮬 밖 순수 로직(저장 · 상점 · 결제 · 진행 · 가면 · OTA · 결과/홈 · 글 표)의 암묵 불변 — 조사 tmp/x100/invariants-meta.md(46행)를 추적 시험으로.
// 등급: 증명(전수 N) = 유한 영역을 다 돈다 · 속성(M회) = 씨앗 무작위(tests/prop.ts, 깨지면 회차 · 씨앗이 나온다) · 구성 = 구조상 성립(아래 표에 근거).
// 큰 판: FUZZ_BIG=1 이면 속성 횟수를 늘린다(기본은 이 파일 통째 8초 안).
//
// 번호 → 시험 · 등급 (이미 있는 시험과 겹치는 사례는 다시 안 쓴다)
// S1 loadSave 전체성 ............ 속성 「S1~S3 M03 임의 JSON」
// S2 읽은 저장의 모양 ............ 속성 같은 시험(유한 수 · enum · 장착은 소유물 · 가면 실재)
// S3 load(save(load(x))) 멱등 .... 속성 같은 시험(+ salary.adUntil 숫자 → '' → 빠짐도 이번에 고침, progress.ts validateSalary)
// S4 진행 count 유한 ............. 고침 · 「S4 재현」 + S1~S3 시험이 1e999를 섞는다
// S5 재화 유한 ................... 구성: storage.ts signed() 가 Number.isFinite 를 본다(위 상한 없음 · 조작 저장 전용)
// S6 날짜 키 꼴 .................. 깨진 꼴은 빈칸(tests/storage.test.ts · 2판 2) · 앞당긴 시계의 바른 미래 날짜는 안 건다(설계 맞바꿈)
// S7 모르는 enum = 기본값 ......... 속성 S1~S3 의 모양 술어 안
// C1 효율 · 품절 산식 ............ 증명 「C1」
// C2 특근 품절 ................... 증명 「C2」
// C3 상품 · 꾸미기 id ............ 증명 「C3」
// C4 환불 빚 남음 ................ 고침 · 증명 「C4 grant 바닥」 + 속성 「C7 재화 보존」
// C5 환불 뒤 단골 보상 잔존 ........ 고침 — revokePaid가 내려간 단계 보상을 거둔다(meta-monetize 「C5」 · 이 파일 속성 C7 모형)
// C6 월급 · 특근 몫 잔존 ........... 월급 고침(meta-monetize 「C6」) · 특근 칸 몫은 안 건다(catalog.ts revokePaid ponytail)
// C7 토큰당 지급 ≤ 1 · 장부 = 증감 . 속성 「C7」
// C8 줄 것이 없으면 안 판다 ........ 고침 · 증명 「C8 품절 ⇔ 지급 0」
// C9 지출 바닥 ................... 증명 「C9」
// C10 첫 선물 · 첫 두 배 1번 ....... 증명 「C10」
// C11 grantSku 는 품절도 준다 ...... 구성: 막는 곳은 화면 askBuy(scenes.ts:1104 soldOut) 하나 — 결제된 돈을 버리지 않으려는 의도
// I1 결제 전이 어디서 끊겨도 1=1 ... 증명 「I1 결제 전이 96」(IndexedDB 없는 기기 1칸은 알려진 한계로 고정)
// I2 겹침 · 여러 길로 같은 토큰 .... 속성 「P02 결제 열」(겹친 복구 · 이미 보유 길 · 표식 · Play 목록)
// I3 기억 64 밖 같은 토큰 .......... 고침 · 「I3 재현」 · 「I3 지킴」
// I4 거둔 1회 상품 다시 받기 ....... 속성 「C7」 안 · 「I3 지킴」
// P1 KST 날짜 키 ................. 증명 「P1」
// P2 출근 · 커피 하루 한 번 ........ 속성 「P2」(월급 몰아 받기는 보고만)
// P3 미션 · 일당 하루 몫 .......... 속성 「P3」
// P4 일일 네 칸 뽑기 .............. 증명 「P4 · X2」 · 같은 날 광고 칸 걷기는 다른 미션으로 채움(props-bugs M07 · 2판 4)
// P5 미션 도달 가능 .............. 증명 「P5」
// P6 시즌 칸 ..................... 증명 「P6」
// P7 하루 횟수 ................... 속성 「P7」
// P8 특가 다시 안 열림 ............ 속성 「P8」
// P9 자격 시험 · 단골 단계 ......... 증명 「P9」
// P10 실적 count 내려감 ........... 구성: progress.ts syncAchieves 가 저장 값을 따라가고 claimed 는 안 건드린다(중복 수령 없음)
// M1 팔레트 · 옛 판 왕복 .......... 증명 「M1」
// M2 그림 문자열 전체성 ........... 속성 「M2」
// M3 채우기 · 선 끝남 ............. 고침 · 「M3 재현」 + 속성 「M3」
// M4 가면 번호 · 목록 ............. 고침 · 증명 「M4 만든 번호는 다 읽힌다」 + 속성 「M4 목록」
// O1 compareVersions 전순서 ....... 구성(정수 벡터 사전식, ota.ts:87) + 속성 「O1」
// O2 서명 변조 거절 ............... 속성 「O2 · P04」
// O3 번들 주소 출처 ............... 속성 「O3 · P04」
// U1 결과 키 배정 · 얼굴 ........... 증명 「U1」
// U2 gateStep .................... 속성 「U2」
// U3 홈 일감 · rollAt ............. 증명 「U3」 · rollAt(NaN · Infinity) = 0으로 센다(3판)
// T1 글 표가 키를 덮는다 .......... 증명 「T1」 · fmtGap(NaN · Infinity) = 「0.0」(3판)
// X1 특근이 묵은 달에 안 붙음 ...... 구성: scenes.ts paid() 가 grantSku 전에 rollMonth(scenes.ts:1066)
// X2 웹엔 광고 미션 없음 .......... 증명 「P4 · X2」
// X3 이미 보유 오류의 지급 없는 성공 . 결함 아님(2판 5) — iap.ts 는 다른 상품 복구도 ok 로 돌리지만 화면 buySku 가 fresh 로 거른다
//
// 고친 버그 → 속성(이 파일 몫): 묶음 6 = M02 · M03 · M04 · M05 / 묶음 8 = P01 · P02 · P03 · P04 · C30, P05 는 속성 불가(main.ts 모듈 부작용) → 구성(소스 순서).
// @ts-ignore node 타입 패키지가 없다(layout.test.ts 와 같은 길)
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forAll, gen, type Gen } from './prop';
import { SAVE_KEY } from '../src/config';
import { DEFAULT_SAVE, loadSave, resetSave, saveSave, type SaveData } from '../src/storage';
import {
  AD_ORBIT_DAILY, EXCHANGE_DAILY, LICENSE_EXAMS, ORBIT_COSTS, WEAPON_DUST_COST,
  adOrbitLeft, exchangeDust, exchangeLeft, grant, noteAdOrbit, spendDust, spendOrbit, takeExam, type DayCount,
} from '../src/meta/economy';
import {
  EFF_MIN, FIRST_GIFT, REGULAR_STEPS, SKUS, SKU_IDS, dustOf, effPct, grantSku, orbitOf, revokeMissingOnce, revokePaid,
  skuById, soldOut, takeRegular, worthWon, type Buyer, type SkuId,
} from '../src/meta/catalog';
import { ITEM_MAX, KIT_IDS, buyKit, emptyItems } from '../src/meta/kit';
import {
  RUNGS, SEASON_THEMES, addReward, claimSeason, emptySeason, freeReward, paidReward, paidTotal, rollSeason, rungNeed, rungsOpen, rungsReach,
  seasonTheme, type Season,
} from '../src/meta/season';
import {
  ATTEND, ROOKIE, TITLES, WAGE_STEPS, claimAttend, claimSalary, claimWage, coffeeReady, factsOf, giveReward, rookieReady, syncAchieves,
  type Attend, type Salary, type Wage,
} from '../src/meta/progress';
import {
  ACHIEVES, DAILY_POOL, DAILY_SLOTS, TRACK_BY_ID, applyMissionEvent, claim, defById, ensureDaily, initAchieveProgress, kstDateKey, nextRollover,
  pickDailyIds, type DailyState,
} from '../src/meta/missions';
import { RESCUE_HOURS, ROOKIE_HOURS, armOffers, emptyOffers, liveOffers, noteOfferBought } from '../src/meta/offers';
import {
  BLADE_IDS, BODY_IDS, DEFAULT_LOADOUT, LETTERS_IDS, LOOK_EARNED, MASK_IDS, WAZA_IDS, WEAPON_IDS, isOwned, sanitizeOwned,
} from '../src/meta/loadout';
import {
  MASK_CELLS, MASK_MAX, MASK_N, MASK_PALETTE, SAMPLE_MASK, cellLine, cleanMaskName, createMask, deleteMask, edgeCell, emptyMask, encodeMask,
  floodFill, hexHsl, hslHex, isMaskArt, loadMaskBook, maskCells, updateMask, validMasks, wearMask, type MaskSave,
} from '../src/meta/mask';
import { WEAPON_TIER, TIERS, FX_SLOTS } from '../src/meta/tier';
import { STAGES } from '../src/core/stages';
import { bookCount, bookGroups, goalHtml } from '../src/ui/bookView';
import {
  KEY_QUIET_MS, REVIVE_HOLD_MS, REVIVE_QUIET_MS, gateStep, newGate, resultActs, resultFaces, reviveKey, rollAt, type ResultCtx,
} from '../src/ui/resultLogic';
import { JOBS, butterTier, confirmLabel, homeFaces, jobAction, jobBuilding, slipLabel, stepJob, toJob, type HomeFacts } from '../src/ui/homeLogic';
import { STAGE_TEXT, REGIONS as STAGE_REGIONS, fmtGap, fmtStageTime, stageOutro } from '../src/content/stages';
import { FX_SLOT_COPY, REGIONS as WORLD_REGIONS, TIER_COPY, WAZA_COPY, WEAPON_COPY, regionOf } from '../src/content/world';
import { GAMEOVER_QUIPS, QUIP_LADDER, pickQuip } from '../src/content/screens';
import { compareVersions, otaKey, otaMessage, parseManifest, signedOk } from '../src/platform/ota';
import { createIapPort, marks, type Ledger, type Mark, type Paid } from '../src/platform/iap';
import { createAdsPort, type AdResult } from '../src/platform/ads';
import { hasAsset, onLateAsset, preloadAssets } from '../src/render/assets';
import manifestJson from '../src/assets/manifest.json';
import type { TouchAction } from '../src/input/touch';

declare const process: { env: Record<string, string | undefined> };
const BIG = !!process.env.FUZZ_BIG;
if (BIG) vi.setConfig({ testTimeout: 300_000 }); // 큰 판은 시험 하나가 5초를 넘는다
const runs = (n: number, big: number): number => (BIG ? big : n);
const DAY = 864e5;
const T0 = Date.UTC(2026, 10, 29, 0, 0, 0);
const KEYS: TouchAction[] = ['attack', 'jump', 'special', 'guard'];

const buyer = (): Buyer => ({
  dust: 0, orbit: 0, owned: [], blanks: 0, items: emptyItems(), bought: [], noAds: false, salary: { left: 0, key: '' }, iapTokens: [],
  season: emptySeason(), regular: { stamps: 0, got: 0 }, firstGift: true, paid: [],
});

const store = new Map<string, string>();
function fakeStorage(): Map<string, string> {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  });
  return store;
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

/** 무한 루프 덫 — 안에서 배열 push가 cap번을 넘으면 던진다(끝나지 않는 함수가 시험을 멈춰 세우지 않게) */
function bounded<T>(fn: () => T, cap = 200_000): T {
  const orig = Array.prototype.push;
  let n = 0;
  Array.prototype.push = function (this: unknown[], ...a: unknown[]) {
    if (++n > cap) throw new Error('끝나지 않음');
    return orig.apply(this, a);
  };
  try { return fn(); } finally { Array.prototype.push = orig; }
}

/** 객체 속 첫 비유한 수의 경로 */
function badNumber(v: unknown, path = '$'): string | null {
  if (typeof v === 'number') return Number.isFinite(v) ? null : `${path}=${v}`;
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) { const b = badNumber(v[i], `${path}[${i}]`); if (b) return b; } return null; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { const b = badNumber(x, `${path}.${k}`); if (b) return b; }
  return null;
}

// ═══ 반례 고침(이번 회차) ═══════════════════════════════════════════════

describe('반례 고침', () => {
  it('C4 재현 — 사서 다 쓰고 환불받은 빚은 적립 한 번(grant 0,0)에 안 지워진다', () => {
    const b = buyer();
    grantSku(b, 'orbit_l', 'T1', '2026-11-29');
    grantSku(b, 'dust_l', 'T2', '2026-11-29');
    expect(spendOrbit(b, b.orbit)).toBe(true);
    expect(spendDust(b, b.dust)).toBe(true);
    revokePaid(b, 'T1');
    revokePaid(b, 'T2');
    expect([b.orbit, b.dust]).toEqual([-840, -8400]);
    grant(b, 0, 0); // 광고 부활(scenes.ts:1334)
    expect([b.orbit, b.dust]).toEqual([-840, -8400]);
    grant(b, 3, 8); // 판 먼지 · 상점 광고 — 빚을 그만큼만 줄인다
    expect([b.orbit, b.dust]).toEqual([-832, -8397]);
  });

  it('증명(전수 162,409) C4 grant 바닥 — 0 이상을 더하면 정확히 그만큼 · 음수를 더해도 0 밑으로 새로 안 내려간다', () => {
    let n = 0;
    const bal = [...Array.from({ length: 401 }, (_, i) => i - 200), -99_999_999, 99_999_999];
    for (const a of bal) for (const d of bal) {
      const w = { dust: a, orbit: -a };
      grant(w, d, -d);
      n++;
      for (const [was, add, now] of [[a, d, w.dust], [-a, -d, w.orbit]]) {
        const want = add >= 0 ? was + add : Math.max(Math.min(0, was), was + add);
        if (now !== want) throw new Error(`grant(${was}, ${add}) = ${now}, 기대 ${want}`);
      }
    }
    expect(n).toBe(162_409);
  });

  it('I3 재현 — 기억 64건 밖으로 밀린 토큰도 장부에 살아 있으면 다시 안 준다', () => {
    const b = buyer();
    expect(grantSku(b, 'orbit_s', 'OLD', '2026-11-01')).toBe(true);
    for (let i = 0; i < 64; i++) grantSku(b, 'dust_s', `n${i}`, '2026-11-02');
    expect(b.iapTokens).not.toContain('OLD');
    const orbit = b.orbit;
    expect(grantSku(b, 'orbit_s', 'OLD', '2026-11-03')).toBe(false);
    expect(b.orbit).toBe(orbit);
    expect(b.paid!.filter((x) => x.t === 'OLD')).toHaveLength(1);
  });

  it('I3 지킴 — 거둔 1회 상품은 기억 밖으로 밀린 뒤에도 같은 토큰이 다시 오면 다시 준다 · 거둔 반복 상품은 못 받는다', () => {
    const b = buyer();
    expect(grantSku(b, 'no_ads', 'ONCE', '2026-11-01')).toBe(true);
    expect(grantSku(b, 'orbit_s', 'REP', '2026-11-01')).toBe(true);
    revokePaid(b, 'ONCE');
    revokePaid(b, 'REP');
    for (let i = 0; i < 64; i++) grantSku(b, 'dust_s', `n${i}`, '2026-11-02');
    expect(b.iapTokens).not.toContain('REP');
    expect(grantSku(b, 'no_ads', 'ONCE', '2026-11-03')).toBe(true);
    expect(b.noAds).toBe(true);
    expect(grantSku(b, 'orbit_s', 'REP', '2026-11-03')).toBe(false);
  });

  it('C8 재현 — 장비가 다 상한이면 도구함은 품절 · 하나라도 받을 칸이 있으면 판다', () => {
    const b = buyer();
    b.items = { life: ITEM_MAX, waza: ITEM_MAX, dust2x: ITEM_MAX };
    expect(soldOut(b, 'toolbox')).toBe(true);
    expect(soldOut(b, 'toolbox_sale')).toBe(true);
    expect(soldOut(b, 'rookie_pack')).toBe(false); // 궤도조각 · 먼지 · 꾸미기도 준다
    b.items = { life: ITEM_MAX, waza: ITEM_MAX - 1, dust2x: ITEM_MAX };
    expect(soldOut(b, 'toolbox')).toBe(false);
  });

  it('증명(전수 4,913) C8 품절 ⇔ 지급 0 — 모든 상품 × 장비 보유 17³ 경계', () => {
    const levels = [0, 1, 500, 993, 994, 995, 996, 997, 998, 999, 2, 3, 4, 5, 6, 990, 991].slice(0, 17);
    let n = 0;
    for (const life of levels) for (const waza of levels) for (const dust2x of levels) {
      for (const id of ['toolbox', 'toolbox_sale'] as SkuId[]) {
        const b = buyer();
        b.items = { life, waza, dust2x };
        const so = soldOut(b, id);
        grantSku(b, id, 't');
        const line = b.paid!.at(-1)!;
        const nothing = !line.orbit && !line.dust && !line.blanks && !Object.keys(line.items).length && !line.owns.length;
        if (so !== nothing) throw new Error(`${id} ${life}/${waza}/${dust2x}: 품절 ${so} · 지급 0 ${nothing}`);
      }
      n++;
    }
    // 장비 말고도 주는 상품은 장비가 다 차도 판다(살 값이 남는다)
    const full = { ...buyer(), items: { life: ITEM_MAX, waza: ITEM_MAX, dust2x: ITEM_MAX } };
    for (const s of SKUS) if (s.items && (s.orbit || s.dust || s.owns)) expect(soldOut(full, s.id)).toBe(false);
    expect(n).toBe(4913);
  });

  it('S4 재현 — 진행 count가 1e999(Infinity)여도 받은 기록은 다시 읽어도 남는다 · 일일이 안 날아간다', () => {
    const s = fakeStorage();
    s.set(SAVE_KEY, '{"achieves":[{"id":"first_act2","count":1e999,"claimed":true}],"daily":{"dateKey":"2026-11-29","items":[{"id":"special_1","count":1e999,"claimed":true}]}}');
    const a = loadSave();
    expect(saveSave(a)).toBe(true);
    const b = loadSave();
    expect(b.achieves.find((p) => p.id === 'first_act2')?.claimed).toBe(true);
    expect(b.daily?.items[0]?.claimed).toBe(true);
    expect(b).toEqual(a);
    expect([...a.achieves, ...a.daily!.items].every((p) => Number.isFinite(p.count))).toBe(true);
  });

  it('M4 재현 — 한 장 남기고 만들기 · 지우기를 되풀이해 m1000이 나와도 다시 읽으면 남는다', () => {
    const s: MaskSave = { masks: [], maskId: '', maskArt: emptyMask(), blanks: 2000, owned: ['mask'], loadout: { ...DEFAULT_LOADOUT } };
    createMask(s, 'keep', SAMPLE_MASK);
    for (let i = 0; i < 1200 && !s.masks.some((m) => m.id === 'm1000'); i++) {
      const m = createMask(s, 'x', emptyMask())!;
      deleteMask(s, s.masks[0].id === m.id ? s.masks[1].id : s.masks[0].id);
    }
    expect(s.masks.map((m) => m.id)).toContain('m1000');
    expect(validMasks(JSON.parse(JSON.stringify(s.masks))).map((m) => m.id)).toEqual(s.masks.map((m) => m.id));
  });

  it('증명(전수 10,000) M4 만든 번호는 다 읽힌다 — 목록의 가장 큰 번호 0~9999 전부', () => {
    let n = 0;
    for (let top = 0; top <= 9999; top++) {
      const s: MaskSave = { masks: top ? [{ id: `m${top}`, name: 'a', art: emptyMask() }, { id: 'm1', name: 'b', art: emptyMask() }].slice(0, top === 1 ? 1 : 2) : [], maskId: '', maskArt: emptyMask(), blanks: 1, owned: ['mask'], loadout: { ...DEFAULT_LOADOUT } };
      const m = createMask(s, '', emptyMask());
      n++;
      if (!m) throw new Error(`top ${top}: 못 만듦`);
      const back = validMasks(JSON.parse(JSON.stringify(s.masks)));
      if (back.length !== s.masks.length || new Set(s.masks.map((x) => x.id)).size !== s.masks.length) throw new Error(`top ${top}: 만든 ${m.id} 가 다시 읽히지 않거나 겹침`);
    }
    expect(n).toBe(10_000);
  });

  it('M3 재현 — 소수 좌표로 채우기 · 선을 불러도 끝나고, 내린 정수 좌표와 같다', () => {
    const cells = new Uint32Array(MASK_CELLS);
    expect(bounded(() => floodFill(cells, 1.5, 1.2, 0x1000007))).toEqual(floodFill(cells, 1, 1, 0x1000007));
    expect(bounded(() => cellLine(0.5, 0, 3, 0.9))).toEqual(cellLine(0, 0, 3, 0));
    expect(bounded(() => cellLine(NaN, 0, 3, 0))).toEqual([]);
    expect(bounded(() => floodFill(cells, NaN, 0, 0x1000007))).toEqual(cells);
  });
});

// ═══ 저장(묶음 6: M02 · M03 · M04 · M05) ════════════════════════════════

/** 아무 JSON 값 — 깊이 제한 */
function anyJson(g: Gen, depth = 0): unknown {
  switch (g.int(depth > 2 ? 6 : 9)) {
    case 0: return null;
    case 1: return g.bool();
    case 2: return g.pick([0, -1, 1, 0.5, -0.5, 1e300, -1e300, 2 ** 53, 99_999_999_999, 3, 7, 30, 64, 100, 999, 1000]);
    case 3: return g.pick(['', 'x', 'arcade', 'stage', 'butter', '__proto__', 'constructor', '2026-11-29', '9999-12-31', 'm1', 'mask', 'sword', 'gold', 'NaN']);
    case 4: return g.int(2000) - 500;
    case 5: return g.pick(['0'.repeat(256), 'm2:' + '.'.repeat(256), 'zz']);
    case 6: return Array.from({ length: g.int(4) }, () => anyJson(g, depth + 1));
    default: {
      const o: Record<string, unknown> = {};
      for (let j = g.int(4); j > 0; j--) o[g.pick(['id', 'count', 'claimed', 'key', 'n', 'step', 'left', 'got', 'stamps', 't', 'at', 'orbit', 'dust', 'lamp', '__proto__', 'adUntil', 'pts', 'free', 'paid', 'pass'])] = anyJson(g, depth + 1);
      return o;
    }
  }
}

/** 무작위 저장 원문 — 진짜 칸 이름에 빠짐 · 옳은 값 · 아무 값 */
function randomRawText(g: Gen): string {
  const base = structuredClone(DEFAULT_SAVE) as unknown as Record<string, unknown>;
  const o: Record<string, unknown> = {};
  for (const k of Object.keys(base)) {
    const roll = g.int(10);
    if (roll < 3) continue;
    o[k] = roll < 6 ? base[k] : anyJson(g);
  }
  if (g.bool(0.2)) o.daily = { dateKey: '2026-11-29', items: [{ id: 'combo_50', count: g.pick([3, -2, 0.5, 1e300]), claimed: g.bool() }] };
  if (g.bool(0.2)) o.achieves = [{ id: 'first_act2', count: g.pick([1, 5, -3]), claimed: g.bool(), junk: 1 }];
  if (g.bool(0.1)) o.owned = ['mask', 'amber', 'gold', 'hammer', 42];
  if (g.bool(0.1)) o.masks = [{ id: 'm1', name: '  가\u0007면이름이너무길어서잘림  ', art: 'm2:' + '.'.repeat(256) }, { id: 'm1', name: 'dup', art: 'bad' }];
  if (g.bool(0.1)) o.salary = { left: 3, key: '', adUntil: g.pick([5, true, '', '2026-12-01']) };
  const j = JSON.stringify(o);
  const r = g.int(40);
  if (r === 0) return '{"dust":1e999,"orbit":';
  if (r === 1) return JSON.stringify([o]);
  return g.bool(0.5) ? j.replace(/"count":(3|1|5)\b/, '"count":1e999') : j;
}

/** 칸 순서와 undefined 칸을 무시한 JSON(저장 왕복에서 뜻이 같은지) */
const canon = (v: unknown): string | undefined =>
  JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));

/** 읽은 저장이 지켜야 할 모양 — 첫 위반 */
function badShape(s: SaveData): string | null {
  const bn = badNumber(s);
  if (bn) return `비유한 수 ${bn}`;
  const L = s.loadout;
  const own = new Set(s.owned);
  for (const slot of ['waza', 'weapon', 'body', 'blade', 'letters', 'mask'] as const) if (!isOwned(own, slot, L[slot])) return `장착 ${slot}=${L[slot]} 미소유`;
  if (L.mask === 'mask' && !s.maskId) return '가면 장착인데 maskId 없음';
  const ok: [string, boolean][] = [
    ['waza', WAZA_IDS.includes(L.waza)], ['weapon', WEAPON_IDS.includes(L.weapon)], ['body', BODY_IDS.includes(L.body)],
    ['blade', BLADE_IDS.includes(L.blade)], ['letters', LETTERS_IDS.includes(L.letters)], ['mask', MASK_IDS.includes(L.mask)],
    ['homeJob', (JOBS as readonly string[]).includes(s.homeJob)],
    ['shake', [0, 1, 2].includes(s.settings.shakeLevel)], ['flash', [0, 1, 2].includes(s.settings.flashLevel)],
    ['license', s.license >= 0 && s.license <= 3], ['chapters', s.unlockedChapters >= 0 && s.unlockedChapters <= 3],
    ['maskArt', isMaskArt(s.maskArt)], ['masks', s.masks.length <= MASK_MAX && s.masks.every((m) => isMaskArt(m.art))],
    ['bought', s.bought.every((id) => (SKU_IDS as readonly string[]).includes(id))],
    ['maskId', s.maskId === '' || s.masks.some((m) => m.id === s.maskId)],
    ['nonneg', [s.blanks, s.items.life, s.items.waza, s.items.dust2x, s.rookie, s.regular.stamps, s.salary.left, s.attend.step].every((x) => x >= 0)],
    ['owned', s.owned.every((x) => sanitizeOwned([x]).length === 1)],
    ['today', Number.isInteger(s.today.tier) && s.today.tier >= 0 && s.today.tier <= 4 && typeof s.today.done === 'boolean' && (s.today.key === '' ? s.today.tier === 0 && !s.today.done : /^\d{4}-\d{2}-\d{2}$/.test(s.today.key))],
  ];
  for (const [k, v] of ok) if (!v) return `칸 ${k}`;
  return null;
}

describe('저장', () => {
  it(`속성(${runs(1500, 20000)}회) S1~S3 M03 임의 JSON — loadSave는 안 던지고 모양을 지키며 load(save(load(x))) = load(x)`, () => {
    const s = fakeStorage();
    forAll(runs(1500, 20000), (g) => {
      s.clear();
      const text = randomRawText(g);
      s.set(SAVE_KEY, text);
      const a = loadSave();
      const bad = badShape(a);
      if (bad) return `${bad} ← ${text.slice(0, 200)}`;
      if (!saveSave(a)) return '저장 실패';
      const b = loadSave();
      if (canon(a) !== canon(b)) {
        const k = [...new Set([...Object.keys(a), ...Object.keys(b)])].find((x) => canon((a as never)[x]) !== canon((b as never)[x]));
        return `멱등 깨짐 [${k}] ${canon((a as never)[k!])?.slice(0, 120)} → ${canon((b as never)[k!])?.slice(0, 120)} ← ${text.slice(0, 160)}`;
      }
    }, 20261129);
  });

  it('증명(전수 27) M05 기록 지우기 — 본 · .bak · .bad 가 없음/옳음/깨짐 어떤 조합이어도 세 키가 다 사라지고 기본값으로 읽힌다', () => {
    const s = fakeStorage();
    const vals = [null, JSON.stringify({ ...DEFAULT_SAVE, dust: 77 }), '{"dust":'];
    let n = 0;
    for (const main of vals) for (const bak of vals) for (const bad of vals) {
      s.clear();
      s.set('other', 'keep');
      if (main) s.set(SAVE_KEY, main);
      if (bak) s.set(`${SAVE_KEY}.bak`, bak);
      if (bad) s.set(`${SAVE_KEY}.bad`, bad);
      resetSave();
      n++;
      expect([...s.keys()]).toEqual(['other']);
      expect(loadSave()).toEqual(DEFAULT_SAVE);
    }
    expect(n).toBe(27);
  });

  it(`속성(${runs(12, 60)}회) M02 저장 얼리기 — 얼린 뒤엔 어떤 저장도 저장소를 못 바꾸고, 마지막 바깥 쓰기가 남는다`, async () => {
    for (let run = 0; run < runs(12, 60); run++) {
      vi.resetModules();
      const st = await import('../src/storage'); // 얼림은 모듈 상태라 회차마다 새로 읽는다
      const s = fakeStorage();
      const g = gen(run + 7);
      let want: string | undefined;
      let frozen = false;
      for (let i = 0; i < 40; i++) {
        const op = g.int(5);
        if (op <= 1) {
          const d = { ...st.DEFAULT_SAVE, dust: g.int(1000) };
          const ok = st.saveSave(d);
          if (ok === frozen) throw new Error(`회차 ${run} · ${i}: 얼림 ${frozen}인데 저장 결과 ${ok}`);
          if (!frozen) want = JSON.stringify(d);
        } else if (op <= 3) {
          want = `{"dust":${g.int(1000)}}`;
          s.set(SAVE_KEY, want); // 다른 탭 · 손으로 고친 저장
        } else if (!frozen && g.bool(0.3)) {
          st.freezeSaves();
          frozen = true;
        }
        expect(s.get(SAVE_KEY)).toBe(want);
      }
    }
  });

  it('증명(전수) M04 도감 완성 — 모은 칸이 전부일 때만 「도감 완성」, 아니면 남은 칸 · 다음 보상', () => {
    const base = bookCount(bookGroups(new Set())).total;
    let n = 0;
    for (let total = base; total <= base + MASK_MAX; total++) for (let have = 0; have <= total; have++) {
      const h = goalHtml(have, total);
      n++;
      if (h.includes('도감 완성') !== (have === total)) throw new Error(`goalHtml(${have}, ${total})`);
    }
    expect(n).toBe(((MASK_MAX + 1) * (2 * base + MASK_MAX + 2)) / 2);
  });
});

// ═══ 상점 산식 · 지급 · 환불 ════════════════════════════════════════════

describe('상점 산식', () => {
  it('증명(전수 8,474) C1 효율 · 값 · 1회 꾸미기 품절 — 상품마다 그 상품 꾸미기 보유 부분집합 전부 × 광고 없음 × 특근 칸', () => {
    let cases = 0;
    for (const sku of SKUS) {
      const U = [...new Set([...(sku.owns ?? []), ...(sku.pass ? (paidTotal(SEASON_THEMES[0]).owns ?? []) : [])])];
      for (const rungs of sku.pass ? Array.from({ length: RUNGS + 1 }, (_, i) => i) : [RUNGS]) {
        for (let m = 0; m < 1 << U.length; m++) for (const noAds of [false, true]) {
          const owned = U.filter((_, i) => m & (1 << i));
          const w = worthWon(sku, rungs, { owned, noAds });
          const e = effPct(sku, rungs, { owned, noAds });
          cases++;
          if (!Number.isFinite(w) || w < 0 || w % 100 !== 0) throw new Error(`${sku.id} 값 ${w}`);
          if (!Number.isInteger(e) || !(e === 0 || e >= EFF_MIN)) throw new Error(`${sku.id} 효율 ${e}`);
          for (let i = 0; i < U.length; i++) if (m & (1 << i)) {
            const sub = U.filter((_, j) => (m & ~(1 << i)) & (1 << j));
            if (worthWon(sku, rungs, { owned: sub, noAds }) < w) throw new Error(`${sku.id} 가진 것이 늘었는데 값이 오름 ${U[i]}`);
          }
          if (!noAds && worthWon(sku, rungs, { owned, noAds: true }) > w) throw new Error(`${sku.id} 광고 없음 단조`);
          if (sku.once && sku.owns && rungs === RUNGS && soldOut({ bought: [], noAds, owned }, sku.id) !== (w < sku.krw)) throw new Error(`${sku.id} 품절 ≠ 값 < 가격`);
        }
      }
    }
    expect(cases).toBe(8474);
  });

  it('증명(전수 7,198) C2 특근 수당 — 품절 ⇔ 오늘 사서 달 끝까지 갈 칸 값 < 가격 · reach ∈ [0, 30]', () => {
    const pass = SKUS.find((s) => s.pass)!;
    let n = 0;
    for (const month of ['2026-02', '2026-11', '2026-12', '2028-02']) {
      const days = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
      for (let d = 1; d <= days; d++) {
        const key = `${month}-${String(d).padStart(2, '0')}`;
        for (let pts = 0; pts <= 2400; pts += 40) {
          const season = { ...emptySeason(), key: month, pts };
          const reach = rungsReach(season, key);
          n++;
          if (reach < 0 || reach > RUNGS) throw new Error(`reach ${reach}`);
          if (soldOut({ bought: [], noAds: false, season }, 'season_pass', key) !== (worthWon(pass, reach) < pass.krw)) throw new Error(`${key} ${pts}`);
        }
      }
    }
    expect(n).toBe(7198);
  });

  it('증명(전수) C3 상품 id 유일 · 꾸미기 ∩ 무기 · 필살 · 가면 = ∅ · 지급되는 꾸미기는 저장 대조를 지나고 이름표가 있다', () => {
    const ids = SKUS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const looks = [...BODY_IDS, ...BLADE_IDS, ...LETTERS_IDS];
    expect(new Set(looks).size).toBe(looks.length);
    expect(looks.filter((x) => [...WEAPON_IDS, ...WAZA_IDS, ...MASK_IDS].includes(x as never))).toEqual([]);
    const granted = [...new Set([...SKUS.flatMap((s) => s.owns ?? []), ...FIRST_GIFT.owns, ...REGULAR_STEPS.flatMap((s) => s.reward.owns ?? []), ...SEASON_THEMES.flatMap((t) => [t.body, t.blade])])];
    expect(granted.filter((x) => !sanitizeOwned([x]).length)).toEqual([]);
    expect(granted.filter((x) => !LOOK_EARNED[x] && !(x in ORBIT_COSTS))).toEqual([]);
    expect(Object.keys(WEAPON_DUST_COST).filter((x) => x in ORBIT_COSTS)).toEqual([]);
  });

  it('증명(전수 1,710) C9 지출 — 잔액 -50~120 × 가격표: 되면 잔액 ≥ 0, 안 되면 불변 · 음수 가격 거절', () => {
    let n = 0;
    for (let bal = -50; bal <= 120; bal++) for (const cost of [0, 1, 20, 25, 30, 40, 80, 120, 160, -1]) {
      const w = { dust: bal, orbit: bal };
      const ok = spendOrbit(w, cost);
      const ok2 = spendDust(w, cost);
      n++;
      expect(w.orbit).toBe(ok ? bal - cost : bal);
      expect(w.dust).toBe(ok2 ? bal - cost : bal);
      if (ok) expect(w.orbit).toBeGreaterThanOrEqual(0);
      const k = { orbit: bal, items: emptyItems() };
      for (const id of KIT_IDS) if (buyKit(k, id)) expect(k.orbit).toBeGreaterThanOrEqual(0);
    }
    expect(n).toBe(1710);
  });

  it('증명(전수 289) C10 첫 결제 선물 1번 · 재화 묶음 첫 두 배 1번 — 상품 쌍 (a, c, a 다시)', () => {
    let n = 0;
    for (const a of SKU_IDS) for (const c of SKU_IDS) {
      const b = { ...buyer(), firstGift: false };
      grantSku(b, a, 'a'); grantSku(b, c, 'c'); grantSku(b, a, 'a2');
      n++;
      expect(b.paid!.filter((x) => x.gift)).toHaveLength(1);
      const sku = skuById(a)!;
      if (sku.firstDouble) {
        const lines = b.paid!.filter((x) => x.id === a);
        const doubled = lines.filter((x) => ((sku.orbit ?? 0) > 0 && x.orbit - (x.gift ? FIRST_GIFT.orbit : 0) === sku.orbit! * 2) || (!!sku.dust && x.dust === sku.dust * 2));
        expect(doubled).toHaveLength(1);
      }
    }
    expect(n).toBe(289);
  });
});

describe('지급 · 환불', () => {
  it(`속성(${runs(400, 4000)}회 × 100걸음) C7 · C4 · I3 · I4 구매 · 같은 토큰 · 환불 · 보유 맞대기 · 지출 · 적립 — 재화 보존(빚 포함) · 살아 있는 토큰당 지급 ≤ 1 · 장부 = 실제 증감`, () => {
    forAll(runs(400, 4000), (g) => {
      const b = { ...buyer(), firstGift: g.bool() };
      const skuOf = new Map<string, SkuId>();
      const model = { orbit: 0, dust: 0 };
      for (let s = 0; s < 100; s++) {
        const op = g.int(9);
        if (op <= 3) {
          const dup = op === 3 && skuOf.size > 0;
          const t = dup ? g.pick([...skuOf.keys()]) : `t${s}`;
          const id = dup ? skuOf.get(t)! : (g.pick(SKU_IDS) as SkuId);
          const sku = skuById(id)!;
          const last = b.paid!.filter((x) => x.t === t).at(-1);
          const gift = !b.firstGift;
          const want = { orbit: orbitOf(sku, b.bought) + (gift ? FIRST_GIFT.orbit : 0), dust: dustOf(sku, b.bought) };
          const mayGrant = !b.iapTokens.includes(t) && !(sku.once && b.bought.includes(id)) && (!last || (!!last.gone && !!sku.once));
          const got = b.regular.got;
          const ok = grantSku(b, id, t, '2026-11-29', undefined, 1_000_000 + s);
          for (let i = got; i < b.regular.got; i++) model.orbit += REGULAR_STEPS[i].reward.orbit ?? 0; // C5: 돌아온 1회 결제는 거둔 단골 단계를 다시 준다
          if (ok !== mayGrant) return `grantSku(${id}, ${t}) = ${ok}, 기대 ${mayGrant} (장부 ${JSON.stringify(last)?.slice(0, 80)})`;
          if (ok) {
            skuOf.set(t, id);
            const line = b.paid!.at(-1)!;
            if (line.orbit !== want.orbit || line.dust !== want.dust) return `장부 ${line.orbit}/${line.dust} 기대 ${want.orbit}/${want.dust}`;
            model.orbit += line.orbit;
            model.dust += line.dust;
          }
          if (b.paid!.filter((x) => x.t === t && !x.gone).length > 1) return `토큰 ${t} 살아 있는 지급 둘`;
        } else if (op === 4 && skuOf.size) {
          const t = g.pick([...skuOf.keys()]);
          const got = b.regular.got;
          const e = revokePaid(b, t);
          if (e) { model.orbit -= e.orbit; model.dust -= e.dust; }
          for (let i = b.regular.got; i < got; i++) model.orbit -= REGULAR_STEPS[i].reward.orbit ?? 0; // C5: 내려간 단골 단계 보상도 거둔다
          if (revokePaid(b, t)) return `같은 토큰 두 번 회수 ${t}`;
        } else if (op === 5) {
          const held = new Set([...skuOf.keys()].filter(() => g.bool(0.7)));
          const got = b.regular.got;
          for (const e of revokeMissingOnce(b, held)) { model.orbit -= e.orbit; model.dust -= e.dust; }
          for (let i = b.regular.got; i < got; i++) model.orbit -= REGULAR_STEPS[i].reward.orbit ?? 0;
        } else if (op === 6) {
          const r = takeRegular(b.regular);
          if (r) { giveReward(b, r); model.orbit += r.orbit ?? 0; }
        } else if (op === 7) {
          const c = g.pick([0, 5, 40, 120, 900]);
          if (spendOrbit(b, c)) model.orbit -= c;
          if (spendDust(b, c * 10)) model.dust -= c * 10;
        } else {
          const d = g.int(30), o = g.int(10);
          grant(b, d, o); // 판 먼지 · 광고 · 미션 — 빚을 그만큼만 줄인다
          model.dust += d;
          model.orbit += o;
        }
        if (b.orbit !== model.orbit || b.dust !== model.dust) return `걸음 ${s} 재화 ${b.orbit}/${b.dust} ≠ 모형 ${model.orbit}/${model.dust}`;
        if (b.blanks < 0 || b.regular.stamps < 0 || b.salary.left < 0 || KIT_IDS.some((k) => b.items[k] < 0 || b.items[k] > ITEM_MAX)) return `칸 음수 · 상한 ${JSON.stringify(b.items)}`;
      }
    }, 4242);
  });
});

// ═══ 결제 전이(묶음 8: P02 · P03 · I1 · I2) ════════════════════════════════

type PlayTx = { productIdentifier: string; purchaseToken: string; purchaseState: string; isAcknowledged?: boolean; consumed?: boolean; voided?: boolean };
interface World { play: PlayTx[]; ram: Buyer; ls: Buyer; disk: Buyer; box: Map<string, Mark>; bad: string[] }
interface Flags { saveOk: boolean; markOk: boolean; idbAbsent: boolean; consumeOk: boolean; listOk: boolean }
const CLEAN: Flags = { saveOk: true, markOk: true, idbAbsent: false, consumeOk: true, listOk: true };
const isOnce = (id: string): boolean => !!skuById(id)?.once;

/** 가짜 Play + 가짜 표식 저장소. 같은 상품이 안 끝났으면 Play처럼 「이미 보유」로 거절한다 */
function installPlay(w: World, f: Flags, buy?: PlayTx): void {
  vi.spyOn(marks, 'put').mockImplementation(async (m) => { if (f.idbAbsent) return true; if (f.markOk) w.box.set(m.token, m); return f.markOk; });
  vi.spyOn(marks, 'all').mockImplementation(async () => [...w.box.values()]);
  vi.spyOn(marks, 'del').mockImplementation(async (t) => { w.box.delete(t); });
  const open = (t: PlayTx): boolean => !t.consumed && !t.voided;
  const plugin = {
    configure: async () => undefined,
    isBillingSupported: async () => ({ isBillingSupported: true }),
    getProducts: async () => ({ products: [] }),
    purchaseProduct: async () => {
      if (!buy) throw Object.assign(new Error('x'), { code: 'USER_CANCELED' });
      if (w.play.some((t) => t.productIdentifier === buy.productIdentifier && open(t))) throw Object.assign(new Error('owned'), { code: 'ITEM_ALREADY_OWNED' });
      w.play.push(buy);
      return { ...buy };
    },
    getPurchases: async () => {
      if (!f.listOk) throw new Error('offline');
      return { purchases: w.play.filter(open).map((t) => ({ ...t })) };
    },
    consumePurchase: async ({ purchaseToken }: { purchaseToken: string }) => {
      if (!f.consumeOk) throw new Error('net');
      if (!f.idbAbsent && !w.box.has(purchaseToken)) w.bad.push(`표식 없이 소비 ${purchaseToken}`);
      const t = w.play.find((x) => x.purchaseToken === purchaseToken);
      if (t) t.consumed = true;
    },
    acknowledgePurchase: async ({ purchaseToken }: { purchaseToken: string }) => {
      if (!f.consumeOk) throw new Error('net');
      const t = w.play.find((x) => x.purchaseToken === purchaseToken);
      // 승인 때 저장이 그 상품을 가져야 한다 — 이 토큰 줄이 없어도(환불 전 옛 토큰으로 이미 가짐) 1회 상품은 목록에 남아 다음 복구가 맞댄다
      if (!w.ls.paid?.some((x) => x.t === purchaseToken) && !w.ls.bought.includes(t?.productIdentifier ?? '')) w.bad.push(`저장 전 승인 ${purchaseToken}`);
      if (t) t.isAcknowledged = true;
    },
  };
  vi.stubGlobal('window', { Capacitor: { Plugins: { NativePurchases: plugin } } });
}

/** 앱 쪽 지급 + 저장(scenes.ts paid · ledger 와 같은 꼴). saveOk=false = 용량 초과 */
function appHooks(w: World, saveOk: boolean, flush: boolean): { onPaid: (p: Paid) => boolean; ledger: Ledger } {
  return {
    onPaid: (p) => {
      grantSku(w.ram, p.id, p.token, '2026-11-29', p.order);
      if (!saveOk) return false;
      w.ls = structuredClone(w.ram);
      if (flush) w.disk = structuredClone(w.ls);
      return true;
    },
    ledger: {
      has: (t) => w.ram.iapTokens.includes(t) || !!w.ram.paid?.some((x) => x.t === t),
      held: (tokens) => { if (revokeMissingOnce(w.ram, tokens).length) { w.ls = structuredClone(w.ram); w.disk = structuredClone(w.ls); } }, // scenes.ts clawed: 거두면 저장
    },
  };
}
const newWorld = (): World => ({ play: [], ram: buyer(), ls: buyer(), disk: buyer(), box: new Map(), bad: [] });
/** 앱이 죽었다 = 디스크에 내려간 것만 남는다 · 살았다 = WebView가 결국 내린다 */
function boot(w: World, crash: boolean): void {
  if (crash) w.ram = structuredClone(w.disk);
  else w.disk = structuredClone(w.ls);
  w.ls = structuredClone(w.ram);
}

describe('결제 전이', () => {
  it('증명(전수 96) I1 결제 하나 × 끊기는 자리 전부 → 복구 두 번 뒤 「낸 돈 1 = 받은 것 1」 · IndexedDB 없는 기기 1칸은 알려진 한계', async () => {
    const rows: string[] = [];
    let n = 0;
    for (const id of ['orbit_s', 'no_ads'] as SkuId[]) for (const saveOk of [true, false]) for (const [markOk, idbAbsent] of [[true, false], [false, false], [true, true]])
      for (const consumeOk of [true, false]) for (const flush of [true, false]) for (const crash of [true, false]) {
        n++;
        const w = newWorld();
        installPlay(w, { ...CLEAN, saveOk, markOk, idbAbsent, consumeOk }, { productIdentifier: id, purchaseToken: 'T', purchaseState: '1', isAcknowledged: false });
        const h = appHooks(w, saveOk, flush);
        await createIapPort().purchase(id, h.onPaid, h.ledger);
        boot(w, crash);
        for (let k = 0; k < 2; k++) {
          installPlay(w, { ...CLEAN, idbAbsent });
          const h2 = appHooks(w, true, true);
          await createIapPort().restore(h2.onPaid, h2.ledger);
        }
        const finished = w.play.every((t) => t.consumed || t.isAcknowledged);
        const got = w.disk.paid!.filter((x) => x.t === 'T' && !x.gone).length;
        if (!(w.play.length === 1 && finished && got === 1 && w.disk.iapTokens.filter((x) => x === 'T').length === 1)) {
          rows.push(`${id} save=${saveOk} mark=${markOk} idb없음=${idbAbsent} 소비=${consumeOk} 내림=${flush} 죽음=${crash} → 끝냄 ${finished} · 받은 줄 ${got}`);
        }
      }
    expect(n).toBe(96);
    // iap.ts marks.put: IndexedDB 자체가 없으면 표식 없이 소비한다(주석 「더 나은 길이 없다」) — 고치면 이 줄을 지운다
    expect(rows).toEqual(['orbit_s save=true mark=true idb없음=true 소비=true 내림=false 죽음=true → 끝냄 true · 받은 줄 0']);
  });

  it(`속성(${runs(150, 1500)}회) P02 · I2 결제 열 — 구매 · 끊김 · 저장 실패 · 겹친 복구 · 이미 보유 · 환불 · 목록 못 읽음을 섞어도 토큰마다 지급 정확히 1 · 소비는 표식 뒤 · 승인은 저장 뒤`, async () => {
    for (let run = 0; run < runs(150, 1500); run++) {
      const g = gen(9000 + run);
      const w = newWorld();
      let port = createIapPort();
      for (let s = 0; s < 6; s++) {
        const f: Flags = { saveOk: g.bool(0.8), markOk: g.bool(0.85), idbAbsent: false, consumeOk: g.bool(0.7), listOk: g.bool(0.8) };
        const flush = g.bool(0.6);
        const op = g.int(5);
        if (op <= 2) {
          const id = g.pick(['orbit_s', 'dust_m', 'no_ads', 'mask_1', 'rookie_pack'] as SkuId[]);
          installPlay(w, f, { productIdentifier: id, purchaseToken: `T${run}_${s}`, purchaseState: g.bool(0.9) ? '1' : '2' });
          const h = appHooks(w, f.saveOk, flush);
          if (op === 2) await Promise.all([port.purchase(id, h.onPaid, h.ledger), port.restore(h.onPaid, h.ledger)]); // 겹침
          else await port.purchase(id, h.onPaid, h.ledger);
        } else if (op === 3) {
          installPlay(w, f);
          const h = appHooks(w, f.saveOk, flush);
          await port.restore(h.onPaid, h.ledger);
        } else {
          const live = w.play.filter((t) => isOnce(t.productIdentifier) && !t.voided);
          if (live.length) g.pick(live).voided = true; // Play 환불 — 1회 상품은 목록에서 빠진다
        }
        if (g.bool(0.4)) { boot(w, g.bool(0.5)); port = createIapPort(); }
      }
      boot(w, false);
      for (let k = 0; k < 2; k++) {
        installPlay(w, CLEAN);
        const h = appHooks(w, true, true);
        await createIapPort().restore(h.onPaid, h.ledger);
      }
      const why = w.bad[0]
        ?? w.play.filter((t) => t.purchaseState === '1').map((t) => {
          const lines = w.disk.paid!.filter((x) => x.t === t.purchaseToken && !x.gone).length;
          const want = t.voided ? 0 : 1;
          return lines !== want ? `토큰 ${t.purchaseToken}(${t.productIdentifier}${t.voided ? ' 환불' : ''}) 살아 있는 지급 ${lines}, 기대 ${want}` : !t.voided && !t.consumed && !t.isAcknowledged ? `안 끝냄 ${t.purchaseToken}` : '';
        }).find(Boolean)
        ?? w.play.filter((t) => t.purchaseState !== '1').map((t) => (w.disk.paid!.some((x) => x.t === t.purchaseToken) ? `대기 결제 지급 ${t.purchaseToken}` : '')).find(Boolean);
      if (why) throw new Error(`회차 ${run}: ${why}`);
    }
  });

  it(`속성(${runs(200, 2000)}회) P03 결제 준비 — 실패 · 지원 안 함 · 겹친 준비 · 복구 중 준비 어떤 열에도 열림은 마지막으로 돈 준비의 결과이고 busy는 새지 않는다`, async () => {
    for (let run = 0; run < runs(200, 2000); run++) {
      const g = gen(31_000 + run);
      let outcome: 'ok' | 'none' | 'throw' | 'nobill' = 'ok';
      let gate: (() => void) | null = null;
      let products = 0;
      const plugin = {
        configure: async () => undefined,
        isBillingSupported: async () => ({ isBillingSupported: outcome !== 'nobill' }),
        getProducts: async () => {
          products++;
          if (outcome === 'throw') throw new Error('offline');
          return { products: outcome === 'ok' ? [{ identifier: 'orbit_s', priceString: '₩900' }] : [] };
        },
        purchaseProduct: async () => { throw Object.assign(new Error('x'), { code: 'USER_CANCELED' }); },
        getPurchases: () => new Promise<{ purchases: [] }>((r) => { gate = () => r({ purchases: [] }); }),
        consumePurchase: async () => undefined,
        acknowledgePurchase: async () => undefined,
      };
      vi.stubGlobal('window', { Capacitor: { Plugins: { NativePurchases: plugin } } });
      const iap = createIapPort();
      let want = false;
      for (let s = 0; s < 6; s++) {
        outcome = g.pick(['ok', 'none', 'throw', 'nobill'] as const);
        const before = products;
        const op = g.int(3);
        if (op === 0) await iap.init();
        else if (op === 1) await Promise.all([iap.init(), iap.init()]);
        else {
          const restoring = iap.restore(() => true);
          await iap.init(); // 복구 중이면 끼어들지 않는다
          if (products !== before) throw new Error(`회차 ${run}: 복구 중에 준비가 돌았다`);
          (gate as (() => void) | null)?.();
          if ((await restoring) === null) throw new Error(`회차 ${run}: 복구가 busy로 막혔다`);
          continue;
        }
        if (products - before > 1) throw new Error(`회차 ${run}: 겹친 준비가 ${products - before}번 돌았다`);
        if (outcome !== 'nobill') want = outcome === 'ok';
        if (iap.available() !== want) throw new Error(`회차 ${run} · ${s}: ${outcome} 뒤 열림 ${iap.available()}, 기대 ${want}`);
      }
      const last = iap.restore(() => true);
      (gate as (() => void) | null)?.();
      if ((await last) === null) throw new Error(`회차 ${run}: busy가 샜다`);
    }
  });
});

// ═══ 광고 · 그림 로딩(묶음 8: P01 · C30 · P05) ═════════════════════════════

const AD = { reward: 'onRewardedVideoAdReward', dismiss: 'onRewardedVideoAdDismissed', loadFail: 'onRewardedVideoAdFailedToLoad', showFail: 'onRewardedVideoAdFailedToShow' } as const;

describe('광고 · 로딩', () => {
  it(`속성(${runs(150, 1500)}회) P01 광고 — 이벤트 순서 · 지연 · 무응답 · 동시 호출 어떤 열에도 결과는 모형과 같고, 모두 유한 시간에 끝나며 리스너가 안 샌다`, async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const ls = new Map<string, ((i?: unknown) => void)[]>();
    let plan = { prepare: 'ok' as 'ok' | 'reject' | 'never', show: 'never' as 'reward' | 'noReward' | 'never' | 'reject', showAt: 0, ev: [] as [string, number][] };
    const plugin = {
      initialize: async () => undefined,
      prepareRewardVideoAd: () => (plan.prepare === 'ok' ? Promise.resolve({}) : plan.prepare === 'reject' ? Promise.reject(new Error('no fill')) : new Promise(() => undefined)),
      showRewardVideoAd: () => {
        for (const [ev, at] of plan.ev) setTimeout(() => { for (const h of [...(ls.get(ev) ?? [])]) h(ev === AD.reward ? { amount: 1 } : {}); }, at);
        if (plan.show === 'never') return new Promise(() => undefined);
        return new Promise((res, rej) => setTimeout(() => (plan.show === 'reject' ? rej(new Error('x')) : res(plan.show === 'reward' ? { amount: 1 } : {})), plan.showAt));
      },
      addListener: async (ev: string, h: (i?: unknown) => void) => {
        ls.set(ev, [...(ls.get(ev) ?? []), h]);
        return { remove: () => ls.set(ev, (ls.get(ev) ?? []).filter((x) => x !== h)) };
      },
    };
    vi.stubGlobal('window', { Capacitor: { Plugins: { AdMob: plugin } } });
    const ads = createAdsPort();
    for (let run = 0; run < runs(150, 1500); run++) {
      const g = gen(55_000 + run);
      const times = [100, 900, 2000, 5000, 60_000, 170_000, 200_000].sort(() => g() - 0.5);
      plan = {
        prepare: g.pick(['ok', 'ok', 'ok', 'reject', 'never'] as const),
        show: g.pick(['reward', 'noReward', 'never', 'reject'] as const),
        showAt: times[0],
        ev: ([AD.reward, AD.dismiss, AD.showFail, AD.loadFail] as string[]).filter(() => g.bool(0.6)).map((ev, i) => [ev, times[i + 1]] as [string, number]),
      };
      // 모형: 닫힘 · 보여주기 실패 · show 거절 · 180초 중 먼저 온 것. 보상은 그 전에 온 보상 이벤트 · 보상 든 show
      let want: AdResult = 'fail';
      if (plan.prepare === 'ok') {
        const at = (ev: string): number => plan.ev.find((e) => e[0] === ev)?.[1] ?? Infinity;
        const earnAt = Math.min(at(AD.reward), plan.show === 'reward' ? plan.showAt : Infinity);
        const ends: [number, AdResult | 'byEarn'][] = [[at(AD.dismiss), 'byEarn'], [at(AD.showFail), 'fail'], [plan.show === 'reject' ? plan.showAt : Infinity, 'fail'], [180_000, 'byEarn']];
        const [t, r] = ends.sort((a, b) => a[0] - b[0])[0];
        want = r === 'byEarn' ? (earnAt < t ? 'ok' : 'skip') : r;
      }
      const k = 1 + g.int(3);
      const got: (AdResult | null)[] = Array(k).fill(null);
      const calls = Array.from({ length: k }, (_, i) => ads.showRewarded('revive').then((r) => { got[i] = r; }));
      await vi.advanceTimersByTimeAsync(30_000 + 200_000 + 1);
      await Promise.all(calls);
      if (got.some((x) => x === null)) throw new Error(`회차 ${run}: 안 끝난 호출`);
      if (got[0] !== want) throw new Error(`회차 ${run}: ${JSON.stringify(plan)} → ${got[0]}, 기대 ${want}`);
      if (got.slice(1).some((x) => x !== 'fail')) throw new Error(`회차 ${run}: 동시 호출이 통과 ${got}`);
      if ([...ls.values()].some((a) => a.length)) throw new Error(`회차 ${run}: 리스너가 남았다`);
    }
  });

  it(`속성(${runs(25, 250)}회) C30 그림 미리 읽기 — 성공 · 실패 · 무응답 · 늦은 도착을 섞어도 부팅은 8초 안에 풀리고, 늦은 성공은 쓰고 한 번 알리며, 다시 읽기는 옛 그림을 안 남긴다`, async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const keys = Object.keys(manifestJson.images);
    const srcOf = (k: string): string => manifestJson.basePath + (manifestJson.images as Record<string, { src: string }>)[k].src;
    let bySrc = new Map<string, { kind: 'ok' | 'err' | 'never'; at: number }>(); // 한 그림을 여러 키가 같이 쓴다(bg/modern.png)
    const plan = { get: (k: string) => bySrc.get(srcOf(k)) };
    vi.stubGlobal('Image', class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      naturalWidth = 1;
      naturalHeight = 1;
      set src(v: string) {
        const p = bySrc.get(v)!;
        if (p.kind !== 'never') setTimeout(() => (p.kind === 'ok' ? this.onload?.() : this.onerror?.()), p.at);
      }
    });
    const late: string[] = [];
    onLateAsset((k) => late.push(k));
    try {
      for (let run = 0; run < runs(25, 250); run++) {
        const g = gen(77_000 + run);
        bySrc = new Map([...new Set(keys.map(srcOf))].map((src) => [src, { kind: g.pick(['ok', 'ok', 'err', 'never'] as const), at: g.bool(0.7) ? g.int(7990) : 8010 + g.int(7000) }]));
        late.length = 0;
        let done = false;
        const boot = preloadAssets().then(() => { done = true; });
        await vi.advanceTimersByTimeAsync(8001);
        if (!done) throw new Error(`회차 ${run}: 부팅이 8초 안에 안 풀렸다`);
        await boot;
        for (const k of keys) { const p = plan.get(k)!; if (hasAsset(k) !== (p.kind === 'ok' && p.at < 8000)) throw new Error(`회차 ${run}: 부팅 뒤 ${k} ${JSON.stringify(p)}`); }
        await vi.advanceTimersByTimeAsync(16_000);
        for (const k of keys) if (hasAsset(k) !== (plan.get(k)!.kind === 'ok')) throw new Error(`회차 ${run}: 늦은 뒤 ${k}`);
        const wantLate = keys.filter((k) => plan.get(k)!.kind === 'ok' && plan.get(k)!.at > 8000).sort();
        if (JSON.stringify([...late].sort()) !== JSON.stringify(wantLate)) throw new Error(`회차 ${run}: 늦은 알림 ${late.length} ≠ ${wantLate.length}`);
      }
    } finally {
      onLateAsset(null);
    }
  });

  it('구성 P05 OTA 롤백 신호 — main.ts는 그림 미리 읽기 · 첫 await 보다 앞에서 notifyAppReady()를 부른다(속성 불가: 모듈 부작용 · DOM)', () => {
    const src: string = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
    const ready = src.indexOf('\nnotifyAppReady();');
    expect(ready).toBeGreaterThan(0);
    expect(ready).toBeLessThan(src.indexOf('await preloadAssets'));
    expect(ready).toBeLessThan(src.search(/\n[^/\n]*\bawait\b/));
  });
});

// ═══ 날짜 · 진행 · 하루 몫 ═════════════════════════════════════════════

describe('날짜 · 진행', () => {
  it('증명(전수 35,136) P1 kstDateKey — 4년(윤년 포함) 날마다 경계 앞뒤 1ms · 05:00 KST · 정시 격자: 단조 · 바뀌는 순간 = 05:00 KST · nextRollover(t) ∈ (t, t+1일]', () => {
    let n = 0;
    const B0 = Date.UTC(2026, 0, 1, 20, 0, 0); // 05:00 KST = 전날 20:00 UTC
    let prev = '';
    for (let d = 0; d < 1464; d++) for (const off of [-3600e3, -1, 0, 1, 3600e3, 6 * 3600e3, 12 * 3600e3, 18 * 3600e3, 23 * 3600e3, 24 * 3600e3 - 2, 24 * 3600e3 - 1, 7 * 3600e3, 9 * 3600e3, 15 * 3600e3, 20 * 3600e3, 21 * 3600e3, 22 * 3600e3, 2 * 3600e3, 3 * 3600e3, 4 * 3600e3, 5 * 3600e3, 8 * 3600e3, 10 * 3600e3, 11 * 3600e3].sort((a, b) => a - b)) {
      const t = B0 + d * DAY + off;
      const k = kstDateKey(t);
      n++;
      if (off >= 0 && k < prev) throw new Error(`역행 ${t}`);
      if (off >= 0) prev = k;
      if (kstDateKey(t - 1) !== k && new Date(t + 9 * 3600e3).toISOString().slice(11, 23) !== '05:00:00.000') throw new Error(`05:00 KST 밖에서 바뀜 ${new Date(t).toISOString()}`);
      const nr = nextRollover(t);
      if (!(nr > t) || nr - t > DAY || kstDateKey(nr) <= k || kstDateKey(nr - 1) !== k) throw new Error(`nextRollover ${new Date(t).toISOString()}`);
    }
    expect(n).toBe(35_136);
  });

  it(`속성(${runs(300, 2000)}회 × 60) P2 출근 · 커피 — 시계를 오가도 같은 날 키로 두 번 없음 · 월급 칸 소모 = 받은 횟수`, () => {
    forAll(runs(300, 2000), (g) => {
      const a: Attend = { step: 0, key: '' };
      const s: Salary = { left: 40, key: '' };
      let coffee = '';
      const gotA = new Set<string>(), gotC = new Set<string>();
      let salary = 0;
      let t = T0;
      for (let i = 0; i < 60; i++) {
        t += g.pick([DAY, DAY, 3600e3, -DAY, -30 * DAY, 400 * DAY, DAY / 2]);
        const k = kstDateKey(t);
        if (claimAttend(a, k)) { if (gotA.has(k)) return `출근 ${k} 두 번`; gotA.add(k); }
        if (a.step < 0 || a.step >= ATTEND.length) return `step ${a.step}`;
        if (claimSalary(s, k)) salary++;
        if (coffeeReady(coffee, k)) { if (gotC.has(k)) return `커피 ${k} 두 번`; gotC.add(k); coffee = k; }
      }
      if (40 - s.left !== salary) return '월급 칸 소모 ≠ 받은 횟수';
    }, 9);
  });

  it(`속성(${runs(200, 1500)}회 × 80) P3 일일 미션 · 일당 — 시계 · 광고 켬끔 · 이벤트 수(음수 · 0.5 · Infinity · NaN): 진행 ∈ [0, 목표] 유한 · 날짜 키마다 미션 수령 ≤ 1 · 일당 ≤ 2단계`, () => {
    forAll(runs(200, 1500), (g) => {
      let daily: DailyState | null = null;
      const w: Wage = { key: '', got: 0 };
      const ach = initAchieveProgress();
      const claims = new Set<string>();
      const wages = new Map<string, number>();
      let t = T0;
      for (let i = 0; i < 80; i++) {
        t += g.pick([DAY, 3 * 3600e3, -DAY, 5 * DAY, -2 * DAY, 3600e3]);
        daily = ensureDaily(daily, t, g.bool(0.8), g.int(4));
        applyMissionEvent(daily, ach, { kind: g.pick(['stackDestroy', 'special', 'hit', 'supply', 'adWatched', 'zoneSurvive', 'runStart', 'guardBounce', 'stageClear', 'revive', 'moonClear'] as const), n: g.pick([1, 5, 50, 100, -3, 0.5, Infinity, NaN]), combo: g.pick([10, 60, 120, 1000, NaN]), zone: g.pick(['eastasia', 'europe', undefined]) } as never);
        for (const p of [...daily.items, ...ach]) {
          const def = defById(p.id)!;
          if (!Number.isFinite(p.count) || p.count < 0 || p.count > def.goal) return `count ${p.id}=${p.count}`;
        }
        for (const p of daily.items) {
          const c = claim(p, defById(p.id)!, g.bool(0.3));
          if (c.dust || c.orbit) { const key = `${daily.dateKey}:${p.id}`; if (claims.has(key)) return `두 번 수령 ${key}`; claims.add(key); }
        }
        if (claimWage(w, daily)) { const n = (wages.get(daily.dateKey) ?? 0) + 1; wages.set(daily.dateKey, n); if (n > WAGE_STEPS.length) return `일당 ${daily.dateKey} ${n}`; }
      }
    }, 31337);
  });

  it('증명(전수 8,784) P4 · X2 일일 네 칸 뽑기 — 3년 × 광고 2 × 닿은 구역 0~3: 늘 네 칸 · 난이도 순서 · 안 겹침 · 광고 길 없으면 광고 미션 없음', () => {
    let n = 0;
    for (let d = 0; d < 3 * 366; d++) {
      const key = kstDateKey(T0 + d * DAY);
      for (const allow of [true, false]) for (let reached = 0; reached <= 3; reached++) {
        const ids = pickDailyIds(key, allow, reached);
        n++;
        if (ids.length !== DAILY_SLOTS.length || ids.map((id) => defById(id)!.tier).join() !== DAILY_SLOTS.join() || new Set(ids).size !== ids.length) throw new Error(`${key} ${allow} ${reached}: ${ids}`);
        if (!allow && ids.some((id) => TRACK_BY_ID[id] === 'ad')) throw new Error(`광고 길 없는데 광고 미션 ${key}`);
      }
    }
    expect(n).toBe(8784);
  });

  it('증명(전수) P5 미션 · 실적 도달 가능 — id 유일 · 이벤트 미션은 올리는 트랙이 있고 · 저장 값 목표 ≤ 최댓값 · 칭호 id 실재 · 신입 일곱 칸 도달', () => {
    const fed = new Set(['play', 'guard', 'stageClear', 'bareAct2', 'bareMoon', 'destroy', 'special', 'combo', 'crate', 'ad', 'survive', 'moon', 'act2', 'butter', 'pin', 'revive', 'vault', 'vaultBig', 'vaultRun', 'weld', 'guest', 'order', 'sight', 'perk']);
    const book = bookCount(bookGroups(new Set([...WEAPON_IDS, ...BODY_IDS, ...BLADE_IDS, ...LETTERS_IDS, ...WAZA_IDS, 'mask']))).total;
    const max: Record<string, number> = { weapons: WEAPON_IDS.length, license: LICENSE_EXAMS.length, stageClears: STAGES.length, stageStamps: STAGES.length * 5, book, combo: 999 };
    const defs = [...DAILY_POOL, ...ACHIEVES];
    expect(new Set(defs.map((d) => d.id)).size).toBe(defs.length);
    for (const d of defs) {
      if (d.stat) { if (max[d.stat] !== undefined) expect(d.goal, d.id).toBeLessThanOrEqual(max[d.stat]); continue; }
      expect(fed.has(TRACK_BY_ID[d.id]), `${d.id} 트랙 ${TRACK_BY_ID[d.id]}`).toBe(true);
    }
    for (const k of Object.keys(TRACK_BY_ID)) expect(defById(k), k).toBeDefined();
    for (const t of TITLES) expect(defById(t.id), t.id).toBeDefined();
    const list = initAchieveProgress();
    syncAchieves(list, factsOf({ stats: { buildings: 1, runs: 1, specials: 1, guards: 1, bosses: 1, kitRuns: 1, todays: 1, vaults: 1, welds: 0, guests: 0, perks: 0 }, stages: {}, owned: [], license: 0, unlockedChapters: 0, bestArcade: 0 }, 0));
    expect(list.every((p) => Number.isFinite(p.count))).toBe(true);
    const big = factsOf({ stats: { buildings: 1e6, runs: 1e6, specials: 1e6, guards: 1e6, bosses: 1e6, kitRuns: 1e6, todays: 1e6, vaults: 1e6, welds: 1e6, guests: 1e6, perks: 1e6 }, stages: Object.fromEntries(STAGES.map((s) => [s.id, { lamp: 3, stamps: 31 }])) as never, owned: [...WEAPON_IDS], license: 3, unlockedChapters: 3, bestArcade: 99_999_999 }, book);
    ROOKIE.forEach((_, i) => expect(rookieReady(i, big), `신입 ${i}`).toBe(true));
  });

  it('증명(전수) P6 시즌 칸 — rungNeed/rungsOpen 역함수 · 단조 · 한 번에 받든 나눠 받든 같은 몫 · 두 번 못 받음 · 달 넘김 한 번', () => {
    for (let k = 0; k <= RUNGS; k++) { expect(rungsOpen(rungNeed(k))).toBe(k); if (k) expect(rungsOpen(rungNeed(k) - 1)).toBe(k - 1); }
    let prev = 0;
    for (let pts = 0; pts <= rungNeed(RUNGS) + 200; pts++) { const o = rungsOpen(pts); expect(o >= prev && o <= RUNGS).toBe(true); prev = o; }
    const norm = (x: ReturnType<typeof claimSeason>): string => {
      if (!x) return '{}';
      const o: Record<string, unknown> = { ...x, owns: [...(x.owns ?? [])].sort() };
      if (!(o.owns as string[]).length) delete o.owns;
      return JSON.stringify(Object.fromEntries(Object.entries(o).sort()));
    };
    for (let pts = 0; pts <= rungNeed(RUNGS) + 50; pts += 7) for (const pass of [false, true]) {
      const a: Season = { ...emptySeason(), key: '2026-11', pts, pass };
      const all = claimSeason(a);
      expect(claimSeason(a)).toBeNull();
      const b: Season = { ...emptySeason(), key: '2026-11', pass };
      let acc = null as ReturnType<typeof claimSeason>;
      for (let p = 0; p <= pts; p += 13) { b.pts = p; const r = claimSeason(b); if (r) acc = addReward(acc, r); }
      b.pts = pts;
      const r = claimSeason(b);
      if (r) acc = addReward(acc, r);
      if (norm(all) !== norm(acc)) throw new Error(`나눠 받기 ≠ 한 번에 ${pts} ${pass}`);
      if (!pass && a.paid) throw new Error('특근 없이 특근 칸');
    }
    const s: Season = { ...emptySeason(), key: '2026-11', pts: 500, pass: true };
    expect(!!rollSeason(s, '2026-12-01')).toBe(true);
    expect(rollSeason(s, '2026-12-02')).toBeFalsy();
    expect(rollSeason(s, '2026-11-30')).toBeFalsy();
    expect([s.pass, s.pts]).toEqual([false, 0]);
    for (let i = 0; i < RUNGS; i++) for (const t of ['2026-11', '2026-12', '2027-01']) for (const x of [paidReward(i, seasonTheme(t)), freeReward(i)]) {
      for (const v of Object.values(x)) if (typeof v === 'number') expect(v).toBeGreaterThan(0);
    }
  });

  it(`속성(${runs(300, 2000)}회 × 60) P7 하루 횟수 — 시계를 오가도 저장 키별 교환 ≤ 10 · 상점 광고 ≤ 5 · 먼지 ≥ 0`, () => {
    forAll(runs(300, 2000), (g) => {
      const ex: DayCount = { key: '', n: 0 }, ad: DayCount = { key: '', n: 0 };
      const w = { dust: 2000, orbit: 0 };
      const byKey = new Map<string, number>(), adByKey = new Map<string, number>();
      let t = T0;
      for (let i = 0; i < 60; i++) {
        t += g.pick([DAY, -DAY, 3600e3, 3 * DAY, -10 * DAY]);
        const k = kstDateKey(t);
        if (exchangeDust(w, ex, k)) byKey.set(ex.key, (byKey.get(ex.key) ?? 0) + 1);
        if (adOrbitLeft(ad, k) > 0) { noteAdOrbit(ad, k); adByKey.set(ad.key, (adByKey.get(ad.key) ?? 0) + 1); }
        if (w.dust < 0 || exchangeLeft(ex, k) < 0) return `먼지 ${w.dust} · 남은 ${exchangeLeft(ex, k)}`;
      }
      for (const [k, v] of byKey) if (v > EXCHANGE_DAILY) return `교환 ${k} ${v}`;
      for (const [k, v] of adByKey) if (v > AD_ORBIT_DAILY) return `광고 ${k} ${v}`;
    }, 77);
  });

  it(`속성(${runs(400, 3000)}회 × 40) P8 특가 — 한 번 닫히면 시계를 어떻게 돌려도 안 열린다 · 남은 시간 ≤ 처음 길이 · 산 특가는 안 보인다`, () => {
    forAll(runs(400, 3000), (g) => {
      const o = emptyOffers();
      let t = T0, rookieEnd = -1, rescueBought = false;
      const bought: string[] = [];
      for (let i = 0; i < 40; i++) {
        t += g.pick([3600e3, 20 * 3600e3, -50 * 3600e3, DAY * 3, -DAY * 300, 60e3]);
        armOffers(o, { runs: g.int(4), reachedAct2: g.bool(0.3) }, t);
        const live = liveOffers(o, bought, t);
        for (const x of live) {
          if (x.id === 'rookie' && rookieEnd >= 0 && Math.max(o.lastSeen, t) >= rookieEnd) return '신입 특가 부활';
          if (x.id === 'rescue' && rescueBought) return '고비 특가 부활';
          if (x.until - Math.max(o.lastSeen, t) > (x.id === 'rookie' ? ROOKIE_HOURS : RESCUE_HOURS) * 3600e3) return '남은 시간 > 처음 길이';
        }
        if (o.rookieUntil && rookieEnd < 0) rookieEnd = o.rookieUntil;
        if (rookieEnd >= 0 && o.rookieUntil !== rookieEnd) return '신입 특가 끝이 바뀜';
        if (live.some((x) => x.id === 'rescue') && g.bool(0.3)) { noteOfferBought(o, 'toolbox_sale', t); rescueBought = true; }
        if (live.some((x) => x.id === 'rookie') && g.bool(0.2)) bought.push('rookie_sale');
        if (bought.includes('rookie_sale') && liveOffers(o, bought, t).some((x) => x.id === 'rookie')) return '산 신입 특가가 보임';
      }
    }, 555);
  });

  it('증명(전수 356) P9 자격 시험 · 단골 도장 — 되면 정확히 응시료만 · 한 단계, 안 되면 불변 / 받을 단계를 한 번씩만', () => {
    let n = 0;
    for (let lic = -1; lic <= 4; lic++) for (const b of [0, 99, 100, 500, 2000, 9999]) for (const dust of [-100, 0, 499, 500, 1500, 4000, 10000]) {
      const inv = { license: lic, dust, stats: { buildings: b } };
      const ok = takeExam(inv);
      n++;
      const fee = LICENSE_EXAMS[Math.max(0, Math.min(3, lic))]?.fee ?? 0;
      expect(inv).toEqual(ok ? { license: Math.max(0, lic) + 1, dust: dust - fee, stats: { buildings: b } } : { license: lic, dust, stats: { buildings: b } });
      if (ok) expect(inv.dust).toBeGreaterThanOrEqual(0);
    }
    for (let stamps = 0; stamps <= 25; stamps++) for (let got = 0; got <= REGULAR_STEPS.length; got++) {
      const reg = { stamps, got };
      let k = 0;
      while (takeRegular(reg)) k++;
      n++;
      let want = 0;
      for (const s of REGULAR_STEPS.slice(got)) { if (stamps < s.at) break; want++; }
      expect(k).toBe(want);
    }
    expect(n).toBe(356);
  });
});

// ═══ 가면 ════════════════════════════════════════════════════════════

describe('가면', () => {
  it('증명(전수 3,328) M1 옛 판 칸 256 × 값 13 — 옛 팔레트 색으로 읽고 새 판으로 옮겨도 같다 · 팔레트 값 · 순서 고정', () => {
    expect(MASK_PALETTE).toEqual(['', '#1A1A20', '#FFFFFF', '#9A958C', '#E5302E', '#F08A1C', '#FFD200', '#2E9E4F', '#1E62D0', '#7A44B8', '#F07AA0', '#E8B48A', '#8A5A34']);
    let n = 0;
    for (let i = 0; i < MASK_CELLS; i++) for (const c of '0123456789abc') {
      const cells = maskCells('0'.repeat(i) + c + '0'.repeat(MASK_CELLS - i - 1));
      const enc = encodeMask(cells);
      n++;
      if (cells[i] !== (c === '0' ? 0 : 0x1000000 | parseInt(MASK_PALETTE[parseInt(c, 16)].slice(1), 16))) throw new Error(`옛 칸 색 ${i}:${c}`);
      if (!isMaskArt(enc) || encodeMask(maskCells(enc)) !== enc || maskCells(enc).join() !== cells.join()) throw new Error(`옛 ${i}:${c} 왕복`);
    }
    expect(n).toBe(3328);
  });

  it(`속성(${runs(3000, 20000)}회) M1 · M2 새 판 왕복 encode(cells(s)) = s · 아무 문자열에도 예외 없음 · 깨진 값 = 빈 판`, () => {
    const HEX = '0123456789abcdef';
    forAll(runs(3000, 20000), (g) => {
      let s = 'm2:';
      for (let i = 0; i < MASK_CELLS; i++) s += g.bool(0.3) ? '.' : Array.from({ length: 6 }, () => HEX[g.int(16)]).join('');
      if (!isMaskArt(s) || encodeMask(maskCells(s)) !== s) return `새 판 왕복 ${s.slice(0, 30)}`;
      const junk = Array.from({ length: g.pick([0, 1, 255, 256, 257, 259, 1539]) }, () => String.fromCharCode(g.pick([46, 48, 57, 97, 99, 100, 102, 103, 58, 109, 50, 0xf600]))).join('');
      const c = maskCells(junk);
      if (c.length !== MASK_CELLS || (!isMaskArt(junk) && c.some((x) => x !== 0))) return `깨진 값이 칠해짐 ${junk.slice(0, 20)}`;
      if (c.some((x) => x !== 0 && (x & 0x1000000) === 0)) return '칸 값 표지 없음';
    }, 2);
  });

  it(`속성(${runs(3000, 20000)}회) M3 채우기 · 선 · 가장자리 — 정수든 소수든 판 안팎 좌표에서 끝나고 판 밖을 안 쓴다 · HSL 왕복 오차 ≤ 4/255`, () => {
    for (let v = 0; v < 1 << 24; v += 4099) {
      const hex = '#' + v.toString(16).padStart(6, '0');
      const back = hslHex(...hexHsl(hex));
      for (let k = 0; k < 3; k++) expect(Math.abs(parseInt(back.slice(1 + 2 * k, 3 + 2 * k), 16) - parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16))).toBeLessThanOrEqual(4);
    }
    forAll(runs(3000, 20000), (g) => {
      const cells = new Uint32Array(MASK_CELLS).map(() => (g.bool() ? 0 : 0x1000000 | g.int(3)));
      const frac = (): number => (g.bool(0.5) ? g.int(20) - 2 : g() * 20 - 2);
      const out = bounded(() => floodFill(cells, frac(), frac(), 0x1000007), 5000);
      if (out.length !== MASK_CELLS) return 'fill 길이';
      const a: [number, number] = [g.int(16), g.int(16)];
      const e = edgeCell(a, [g.int(40) - 12, g.int(40) - 12]);
      if (e.some((q) => q < 0 || q > MASK_N - 1)) return `가장자리 칸이 판 밖 ${e}`;
      const line = bounded(() => cellLine(a[0] + g(), a[1], e[0], e[1] + g() * 0.99), 5000);
      if (line.length > 2 * MASK_N + 2 || line.some(([x, y]) => !Number.isInteger(x) || !Number.isInteger(y))) return `선 ${line.length}`;
    }, 3);
  });

  it(`속성(${runs(60, 400)}회 × 200) M4 가면 목록 — 만들기 · 지우기 · 쓰기 · 고치기 무작위 열: 상한 100 · id 유일 · 쓰는 가면 실재 · 이름 정리 멱등 · 저장 왕복 장수 유지`, () => {
    forAll(runs(60, 400), (g) => {
      const s: MaskSave = { masks: [], maskId: '', maskArt: emptyMask(), blanks: 5000, owned: [], loadout: { ...DEFAULT_LOADOUT } };
      for (let i = 0; i < 200; i++) {
        const op = g.int(5);
        const art = g.bool() ? SAMPLE_MASK : emptyMask();
        if (op <= 1) createMask(s, g.pick(['', '  a  ', '가'.repeat(30), '\u0007x', '😀'.repeat(12)]), art);
        else if (op === 2 && s.masks.length) deleteMask(s, g.bool(0.7) ? s.masks[0].id : g.pick(s.masks).id);
        else if (op === 3 && s.masks.length) wearMask(s, g.bool(0.2) ? 'none' : g.pick(s.masks).id);
        else if (s.masks.length) updateMask(s, g.pick(s.masks).id, '이름', art);
        if (s.masks.length > MASK_MAX) return '상한 넘음';
        if (s.loadout.mask === 'mask' && !s.masks.some((m) => m.id === s.maskId)) return '쓰는 가면 없음';
        if (new Set(s.masks.map((m) => m.id)).size !== s.masks.length) return 'id 겹침';
        for (const m of s.masks) if (cleanMaskName(m.name, +m.id.slice(1)) !== m.name) return `이름 비멱등 ${JSON.stringify(m.name)}`;
        if (i % 20 === 0 && loadMaskBook(JSON.parse(JSON.stringify(s.masks)), s.maskId, s.maskArt, true).masks.length !== s.masks.length) return '다시 읽으면 장수가 줄었다';
      }
    }, 4);
  });
});

// ═══ OTA(묶음 8: P04) ════════════════════════════════════════════════

describe('OTA', () => {
  it(`속성(${runs(20000, 200000)}회) O1 compareVersions 전순서 — 반사 · 반대칭 · 전이 · 동치 전이`, () => {
    const parts = ['0', '1', '2', '10', '01', 'x', '', '-1', '1e3', '9007199254740993', 'builtin', ' 3', '2b'];
    const vs = Array.from({ length: 120 }, (_, i) => { const g = gen(i + 1); return Array.from({ length: 1 + g.int(4) }, () => g.pick(parts)).join('.'); });
    for (const a of vs) { expect(compareVersions(a, a)).toBe(0); for (const b of vs) if (compareVersions(a, b) !== -compareVersions(b, a)) throw new Error(`반대칭 ${a} ${b}`); }
    forAll(runs(20000, 200000), (g) => {
      const [a, b, c] = [g.pick(vs), g.pick(vs), g.pick(vs)];
      if (compareVersions(a, b) <= 0 && compareVersions(b, c) <= 0 && compareVersions(a, c) > 0) return `전이 ${a} ${b} ${c}`;
      if (compareVersions(a, b) === 0 && compareVersions(b, c) === 0 && compareVersions(a, c) !== 0) return `동치 전이 ${a} ${b} ${c}`;
    }, 11);
  });

  it(`속성(${runs(200, 2000)}회) O2 · P04 서명 — 1글자 바꿈 · 덧붙임 · 비움 · 타입 바꿈은 어떤 칸이든 거절, 맞는 서명만 받는다`, async () => {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const saved = otaKey.spki;
    const b64 = (b: ArrayBuffer): string => btoa(String.fromCharCode(...new Uint8Array(b)));
    otaKey.spki = [b64(await crypto.subtle.exportKey('spki', kp.publicKey))];
    try {
      const m = { version: '1.0.7', url: 'https://ota.example.com/bundles/1.0.7.zip', checksum: 'abc123' };
      const sig = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, new TextEncoder().encode(otaMessage(m))));
      expect(await signedOk({ ...m, sig })).toBe(true);
      for (let i = 0; i < runs(200, 2000); i++) {
        const g = gen(12_000 + i);
        const k = g.pick(['version', 'url', 'checksum', 'sig'] as const);
        const mm: Record<string, unknown> = { ...m, sig };
        const s = String(mm[k]);
        const at = g.int(Math.max(1, s.length));
        mm[k] = g.pick([s.slice(0, at) + String.fromCharCode(s.charCodeAt(at) ^ (1 + g.int(7))) + s.slice(at + 1), s + 'x', '', s.slice(1), 42, null]);
        if (mm[k] === s) continue;
        if (await signedOk(mm as never)) throw new Error(`회차 ${i}: 바뀐 ${k}=${String(mm[k]).slice(0, 20)} 통과`);
      }
    } finally {
      otaKey.spki = saved;
    }
  });

  it(`속성(${runs(3000, 30000)}회) O3 · P04 번들 주소 — 표기 장난 · 꼬리를 붙여도 통과한 주소의 출처는 늘 배포처 https`, () => {
    const BASE = 'https://ota.example.com';
    const urls = [`${BASE}/a.zip`, `${BASE}@evil.com/a.zip`, `${BASE}.evil.com/a.zip`, 'http://ota.example.com/a.zip', `${BASE}\\@evil.com`, `${BASE}/../../x`, 'https://OTA.example.com/a.zip', `${BASE}:443/a.zip`, `${BASE}%2f@evil/x`, `${BASE}/a.zip#@evil.com`, 'https://ota.example.com.evil/x', 'javascript:alert(1)'];
    forAll(runs(3000, 30000), (g) => {
      const u = g.pick(urls) + (g.bool() ? g.pick(['', '?q=1', '/../b', '\t', '@x.com']) : '');
      const p = parseManifest({ version: '1', url: u, checksum: 'c' }, BASE);
      if (p && new URL(p.url).origin !== BASE) return `남의 출처 통과 ${u}`;
      if (parseManifest({ version: '1', url: u, checksum: 'c' }, 'http://ota.example.com')) return '평문 배포처가 받음';
    }, 13);
  });
});

// ═══ 결과 · 홈 · 글 표 ══════════════════════════════════════════════════

describe('결과 · 홈 · 글', () => {
  const ctxs: ResultCtx[] = [];
  for (const canRevive of [false, true]) for (const canContinue of [false, true]) for (const adRevive of [false, true]) for (const reviveLeft of [0, 1, 3]) ctxs.push({ kind: 'gameover', canRevive, canContinue, adRevive, reviveLeft });
  ctxs.push({ kind: 'opsend' }, { kind: 'ending' }, { kind: 'stageend', next: true }, { kind: 'stageend', next: false });

  it('증명(전수 448) U1 결과 키 — 문맥 28 × 닫힘 16: 공격 키 늘 동작 · 동작 겹침 없음 · 옅음 ⇔ 닫힘 · 주홍은 열린 공격 키 · 일어나기 키 ⇔ canRevive', () => {
    let n = 0;
    for (const c of ctxs) for (let m = 0; m < 16; m++) {
      const shut = Object.fromEntries(KEYS.map((k, i) => [k, !!(m & (1 << i))])) as Record<TouchAction, boolean>;
      const acts = resultActs(c), faces = resultFaces(c, shut);
      n++;
      expect(acts.attack).toBeTruthy();
      const used = KEYS.map((k) => acts[k]).filter(Boolean);
      expect(new Set(used).size).toBe(used.length);
      for (const k of KEYS) {
        const f = faces[k];
        if (acts[k]) {
          expect(f.label && !f.label.includes('undefined')).toBeTruthy();
          expect(f.tone === 'faint').toBe(shut[k]);
          if (!shut[k]) expect(f.tone === 'seal').toBe(k === 'attack');
        } else expect(f.tone).toBe('rest');
      }
      const rk = reviveKey(c);
      if (c.kind === 'gameover') { expect(rk !== null).toBe(c.canRevive); expect(acts.guard).toBe('home'); }
      if (rk) expect(acts[rk]).toBe('revive');
    }
    expect(n).toBe(448);
  });

  it(`속성(${runs(300, 3000)}회 × 120) U2 gateStep — 받은 키는 지난 표본에 열린 키의 누름 · 잠긴 표본은 0 · 가드는 뗀 뒤 · 일어나기는 풀린 지 350ms 뒤 · 다음 shut = 잠금 ∨ 조용 미달 ∨ 보류`, () => {
    forAll(runs(300, 3000), (g) => {
      const slow = g.pick(['attack', 'jump', null] as (TouchAction | null)[]);
      let now = g.int(1000);
      const gate = newGate(g.bool(0.3), now);
      const lastPress: Record<TouchAction, number> = { attack: -Infinity, jump: -Infinity, special: -Infinity, guard: gate.last.guard };
      let unlockedAt: number | null = null;
      let guardHeld = gate.guardWas;
      for (let i = 0; i < 120; i++) {
        now += g.pick([16, 16, 17, 33, 100, 300, 700]);
        const locked = g.bool(0.15);
        const f = Object.fromEntries(KEYS.map((k) => [k, g.bool(k === 'attack' ? 0.4 : 0.15)])) as Record<TouchAction, boolean>;
        const pre = { ...gate.shut };
        const wasGuard = guardHeld;
        if (locked) unlockedAt = null; else if (unlockedAt === null) unlockedAt = now;
        const hit = gateStep(gate, f, now, locked, slow);
        if (hit) {
          if (locked) return '잠긴 표본이 받음';
          if (pre[hit]) return `닫힌 키가 받음 ${hit}`;
          if (!f[hit]) return '안 누른 키';
          if (hit === 'guard' && wasGuard) return '가드 떼지 않고 받음';
          if (hit === slow && (unlockedAt === null || now - unlockedAt < REVIVE_HOLD_MS)) return '일어나기가 너무 일찍';
        }
        for (const k of KEYS) if (f[k]) lastPress[k] = now;
        guardHeld = f.guard;
        for (const k of KEYS) {
          const quiet = now - lastPress[k] >= (k === slow ? REVIVE_QUIET_MS : KEY_QUIET_MS);
          const hold = k === slow && (unlockedAt === null || now - unlockedAt < REVIVE_HOLD_MS);
          if (gate.shut[k] !== (locked || !quiet || hold)) return `shut 식 ${k}`;
        }
      }
    }, 14);
  });

  it('증명(전수) U3 홈 일감 · rollAt — 일감(모르는 값 포함) × 기록 × 2막 × 전해금 × 난이도 × 버터: toJob 닫힘 · 잠김 ⇔ 옅은 공격 키 ⇔ 쪽지 띠 없음 · 잠긴 외주로 착수 없음 · stepJob 왕복', () => {
    for (const e of [-1, 0, 1, 300, 599, 600, 1119, 1120, 5000, Infinity, -Infinity]) for (const to of [0, 1, 99_999_999]) for (const dust of [0, 7, 1e6]) {
      const f = rollAt(e, to, 50, dust);
      expect(Number.isFinite(f.score) && Number.isFinite(f.dust) && f.score <= to && f.dust <= dust).toBe(true);
    }
    const recs = [{}, Object.fromEntries(STAGES.map((s) => [s.id, { lamp: 3, stamps: 31, best: 1, score: 0, combo: 0, tries: 1, clears: 1, first: '2026-11-01' }]))];
    let n = 0;
    for (const job of [...JOBS, 'butter', 'zz', undefined, 5] as unknown[]) for (const stages of recs) for (const a2 of [false, true]) for (const allOpen of [false, true]) for (const diffPick of [0, 1, 2] as const) for (const bt of [0, 1, 3]) {
      const j = toJob(job);
      const f: HomeFacts = { act2Cleared: a2, butterTierReached: bt, stages: stages as never, diffPick, allOpen };
      const go = jobAction(j, f);
      const locked = confirmLabel(go) === '잠김';
      n++;
      expect((JOBS as readonly string[]).includes(j)).toBe(true);
      expect(homeFaces(j, f).attack.tone === 'faint').toBe(locked);
      expect(slipLabel(j, f) === '').toBe(locked);
      if (go.k === 'stage' && !allOpen && go.diff === 2) expect((stages as Record<string, { lamp: number }>)[go.id]?.lamp ?? 0).toBeGreaterThanOrEqual(2);
      expect(jobBuilding(j, f, 'modern').floors.length).toBeGreaterThan(0);
      expect(stepJob(stepJob(j, 1), -1)).toBe(j);
      expect(butterTier(f) >= 1 && butterTier(f) <= 3).toBe(true);
    }
    expect(n).toBe((JOBS.length + 4) * 2 * 2 * 2 * 3 * 3);
  });

  it('증명(전수) T1 글 표가 코드가 찾는 키를 덮는다 — 지시서 · 지역 · 보스 퇴장 · 무기 · 필살 · 등급 · 칸 · regionOf -2~6 · 꾸미기 출처 · 만담 24자 · 시간 표기', () => {
    for (const s of STAGES) {
      expect(STAGE_TEXT[s.id]?.name, s.id).toBeTruthy();
      expect(STAGE_REGIONS[s.region], String(s.region)).toBeTruthy();
      if (s.boss) expect(stageOutro(s.id, { secret: false, finishSpecial: false }).length, s.id).toBeGreaterThan(0);
    }
    for (const id of Object.keys(STAGE_TEXT)) expect(STAGES.some((s) => s.id === id), id).toBe(true);
    for (const w of WEAPON_IDS) { expect(WEAPON_COPY[w]?.name, w).toBeTruthy(); expect(WEAPON_TIER[w], w).toBeTruthy(); }
    for (const w of WAZA_IDS) expect(WAZA_COPY[w], w).toBeTruthy();
    for (const t of TIERS) expect(TIER_COPY[t], t).toBeTruthy();
    for (const s of FX_SLOTS) expect(FX_SLOT_COPY[s.id], s.id).toBeTruthy();
    for (let c = -2; c <= 6; c++) expect(regionOf(c)?.name).toBeTruthy();
    expect(WORLD_REGIONS.length).toBeGreaterThanOrEqual(4);
    for (const id of [...BODY_IDS, ...BLADE_IDS, ...LETTERS_IDS]) expect(!!LOOK_EARNED[id] || id in ORBIT_COSTS, id).toBe(true);
    const g = gen(15);
    for (let t = 0; t < 2000; t++) {
      const q = pickQuip({ score: g.pick([0, 5, 1e6]), hatBroke: g.bool(), chapter: g.int(4), mode: g.pick(['act1', 'act2', 'tokoton', 'bonus', 'stage']), boss: g.bool(0.2), streak: g.int(8), seed: g.pick([0, -7, 2 ** 31, NaN, 1e300, 123]) } as never, g.pick(['', ...GAMEOVER_QUIPS, ...QUIP_LADDER]));
      if (!q || q.length > 24) throw new Error(`만담 ${q}`);
    }
    for (const tk of [0, 1, 59, 60, 3599, 360000, -5, 1e9]) expect(fmtStageTime(tk)).not.toMatch(/NaN|undefined/);
    for (const tk of [0, 1, 2, 3, -10, 1e9]) expect(fmtGap(tk)).not.toMatch(/NaN|undefined/);
  });
});
