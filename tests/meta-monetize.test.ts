// 메타 개편 순수 로직 — 시작 장비 · 상품 지급 · 특가 · 출근부 · 일당 · 신입 과제 · 실적 · 저장
import { beforeEach, describe, expect, it } from 'vitest';
import { advance, applyStartKit, makeState } from '../src/core/sim';
import { PLAYER, WAZA_GAUGE } from '../src/config';
import { ITEM_MAX, addItems, buyKit, clampPick, emptyItems, isBare, kitSheetAgain, kitSheetUseful, pickCount, spendKit, validateItems } from '../src/meta/kit';
import { REGULAR_STEPS, SALARY_DAYS, takeRegular, dustOf, grantSku, liveTokens, orbitOf, revokeMissingOnce, revokePaid, SKUS, SKU_IDS, skuById, soldOut, TOKEN_KEEP, type Buyer } from '../src/meta/catalog';
import { armOffers, clockOf, emptyOffers, leftText, liveOffers, noteOfferBought, offerClock, offerToPop, shownOffers, validateOffers } from '../src/meta/offers';
import {
  ACHIEVES, DAILY_POOL, DAILY_PICK, TRACK_BY_ID, applyMissionEvent, ensureDaily, initAchieveProgress, kstDateKey, mergeAchieves, nextRollover, pickDailyIds,
} from '../src/meta/missions';
import {
  ATTEND, achieveLines, attendReady, claimAttend, claimSalary, claimWage, factsOf, giveReward, rewardText, ROOKIE, ROOKIE_TITLE,
  rookieReady, salaryAdFree, salaryReady, syncAchieves, titlesOf, validateSalary, wageReady, wageReward, type Facts,
  coffeeReady,
} from '../src/meta/progress';
import { emptySeason } from '../src/meta/season';
import { adOrbitLeft, noteAdOrbit, AD_ORBIT_DAILY } from '../src/meta/economy';
import { BLADE_IDS, BODY_IDS, LETTERS_IDS, LOOK_EARNED, sanitizeOwned, WEAPON_IDS } from '../src/meta/loadout';
import { COSMETIC_COLORS } from '../src/config';
import { DEFAULT_SAVE, loadSave, saveSave } from '../src/storage';
import { SAVE_KEY } from '../src/config';

const HOUR = 3600_000;
const T0 = Date.UTC(2026, 10, 10, 3); // 11월 10일 12시 KST

function buyer(): Buyer {
  return {
    dust: 0, orbit: 0, owned: [], blanks: 0, items: emptyItems(), bought: [], noAds: false, salary: { left: 0, key: '' }, iapTokens: [],
    season: emptySeason(), regular: { stamps: 0, got: 0 }, firstGift: true,
  };
}

describe('시작 장비', () => {
  it('보유와 한 판 상한으로 자르고 0은 뺀다', () => {
    const items = { life: 1, waza: 9, dust2x: 0 };
    expect(clampPick({ life: 2, waza: 9, dust2x: 1 }, items)).toEqual({ life: 1, waza: 3 });
    expect(pickCount({ life: 1, waza: 3 })).toBe(4);
    expect(clampPick({ life: -1 }, items)).toEqual({});
  });

  it('고른 만큼만 빠진다', () => {
    const items = { life: 3, waza: 2, dust2x: 1 };
    spendKit(items, clampPick({ life: 2, dust2x: 1 }, items));
    expect(items).toEqual({ life: 1, waza: 2, dust2x: 0 });
  });

  it('궤도조각으로 산다. 모자라면 지갑 불변', () => {
    const inv = { orbit: 29, items: emptyItems() };
    expect(buyKit(inv, 'life')).toBe(false);
    expect(inv.orbit).toBe(29);
    inv.orbit = 30;
    expect(buyKit(inv, 'life')).toBe(true);
    expect(inv).toEqual({ orbit: 0, items: { life: 1, waza: 0, dust2x: 0 } });
  });

  it('고를 것도 살 것도 없으면 시트를 안 띄운다', () => {
    expect(kitSheetUseful(emptyItems(), 19)).toBe(false);
    expect(kitSheetUseful(emptyItems(), 20)).toBe(true);
    expect(kitSheetUseful({ life: 1, waza: 0, dust2x: 0 }, 0)).toBe(true);
  });

  it('빈손으로 뛴 사람에게 「한 판 더」마다 시트를 다시 묻지 않는다', () => {
    expect(kitSheetAgain({})).toBe(false);
    expect(kitSheetAgain({ life: 0, waza: 0 })).toBe(false);
    expect(kitSheetAgain({ life: 1 })).toBe(true);
    expect(kitSheetAgain({ dust2x: 1 })).toBe(true); // 장비로는 안 치지만 고른 것이다
  });

  it('먼지 두 배만 들면 맨손이다', () => {
    expect(isBare({ dust2x: 1 })).toBe(true);
    expect(isBare({ life: 1 })).toBe(false);
  });

  it('core 주입 — 목숨이 늘고 필살은 쓴 만큼 다시 찬다', () => {
    const s = makeState({ seed: 1 });
    applyStartKit(s, 2, 3);
    expect(s.lives).toBe(PLAYER.LIVES + 2);
    expect(s.wazaGauge).toBe(WAZA_GAUGE.MAX);
    expect(s.wazaBank).toBe(2);
    s.wazaGauge = 0; // 필살을 쓴 자리
    const idle = { jump: false, guard: false, attack: false, special: false, left: false, right: false } as never;
    advance(s, idle);
    expect(s.wazaGauge).toBe(WAZA_GAUGE.MAX);
    expect(s.wazaBank).toBe(1);
  });

  it('장비가 없으면 게이지를 안 건드린다 — 기본 판 재생 불변', () => {
    const s = makeState({ seed: 1 });
    expect(s.wazaBank).toBe(0);
    applyStartKit(s, 0, 0);
    expect(s.wazaGauge).toBe(0);
    expect(s.lives).toBe(PLAYER.LIVES);
  });
});

describe('상품 지급', () => {
  it('가격은 900원부터 단계로 오른다', () => {
    const prices = [...new Set(SKUS.map((s) => s.krw))].sort((a, b) => a - b);
    expect(prices).toEqual([900, 1900, 2900, 4900, 9900, 14900]);
  });

  it('같은 토큰은 두 번 안 준다', () => {
    const b = buyer();
    expect(grantSku(b, 'toolbox', 't1')).toBe(true);
    expect(grantSku(b, 'toolbox', 't1')).toBe(false);
    expect(b.items).toEqual({ life: 5, waza: 5, dust2x: 5 });
  });

  it('궤도조각 묶음은 그 상품 첫 구매만 두 배다', () => {
    const b = buyer();
    expect(orbitOf(skuById('orbit_s')!, b.bought)).toBe(120);
    grantSku(b, 'orbit_s', 't1');
    grantSku(b, 'orbit_s', 't2');
    expect(b.orbit).toBe(180);
    grantSku(b, 'orbit_m', 't3');
    expect(b.orbit).toBe(180 + 440);
  });

  it('먼지 묶음도 그 상품 첫 구매만 두 배다', () => {
    const b = buyer();
    expect(dustOf(skuById('dust_s')!, b.bought)).toBe(1200);
    grantSku(b, 'dust_s', 't1');
    expect(b.dust).toBe(1200);
    expect(dustOf(skuById('dust_s')!, b.bought)).toBe(600);
    grantSku(b, 'dust_s', 't2');
    grantSku(b, 'dust_m', 't3');
    expect(b.dust).toBe(1800 + 4400);
    expect(soldOut(b, 'dust_s')).toBe(false);
  });

  it('신입 특가를 사면 정가 꾸러미도 품절이다', () => {
    const b = buyer();
    expect(soldOut(b, 'rookie_pack')).toBe(false);
    grantSku(b, 'rookie_sale', 't1');
    expect(b.owned).toContain('coverall');
    expect(soldOut(b, 'rookie_pack')).toBe(true);
    expect(soldOut(b, 'rookie_sale')).toBe(true);
  });

  it('상품은 열일곱 — 기사 세트는 표에 없다', () => {
    expect(SKUS.length).toBe(17);
    expect(new Set(SKU_IDS).size).toBe(17);
    expect(SKU_IDS).not.toContain('knight_set');
    expect(skuById('knight_set')).toBeUndefined();
  });

  it('철거왕 세트는 꾸미기 열둘 · 궤도조각 500 · 마스크 10 · 광고 없음. 무기는 없고 실적 전용 꾸미기는 안 판다', () => {
    const k = skuById('king_set')!;
    expect(k).toMatchObject({ krw: 9900, orbit: 500, masks: 10, noAds: true, once: true });
    expect(k.owns).toHaveLength(12);
    const b = buyer();
    grantSku(b, 'king_set', 't1');
    expect(b.noAds).toBe(true);
    expect(b.orbit).toBe(500); // buyer()는 첫 결제 선물을 이미 받은 사람
    expect(soldOut(b, 'no_ads')).toBe(true);
    for (const id of WEAPON_IDS.filter((w) => w !== 'sword')) expect(b.owned).not.toContain(id);
    for (const id of ['crown', 'royal', 'gilt', 'arc', 'rivet', 'coverall']) expect(b.owned).toContain(id);
    for (const id of ['ash', 'ember', 'sprout']) expect(b.owned).not.toContain(id);
    expect(b.blanks).toBe(10);
  });

  it('없어진 기사 세트는 지급도 복구도 아무 일 없이 거절한다', () => {
    const b = buyer();
    expect(grantSku(b, 'knight_set' as never, 't1')).toBe(false);
    expect(soldOut(b, 'knight_set' as never)).toBe(true);
    expect(b).toEqual(buyer());
  });

  it('마스크 묶음은 살 때마다 수량만큼 쌓인다', () => {
    const b = buyer();
    grantSku(b, 'mask_1', 't1');
    grantSku(b, 'mask_3', 't2');
    grantSku(b, 'mask_3', 't3');
    grantSku(b, 'mask_10', 't4');
    expect(b.blanks).toBe(17);
    expect(soldOut(b, 'mask_3')).toBe(false);
  });

  it('가면이 상한(가진 장 + 남은 칸)에 닿으면 마스크 묶음은 품절이다', () => {
    const b = { ...buyer(), masks: Array.from({ length: 90 }, () => ({})), blanks: 9 };
    expect(soldOut(b, 'mask_1')).toBe(false);
    b.blanks = 10;
    expect(soldOut(b, 'mask_1')).toBe(true);
    expect(soldOut(b, 'mask_10')).toBe(true);
    expect(soldOut(b, 'orbit_s')).toBe(false);
    expect(soldOut(b, 'king_set')).toBe(false); // 꾸미기 · 궤도조각이 함께라 마스크 상한으로 막지 않는다
  });

  it('월급 봉투는 칸을 더한다', () => {
    const b = buyer();
    grantSku(b, 'salary', 't1');
    grantSku(b, 'salary', 't2');
    expect(b.salary.left).toBe(60);
    expect(b.orbit).toBe(400);
  });

  it('월급의 광고 없음은 달력으로 끝나고, 더 사면 남은 날 뒤에 붙는다', () => {
    const b = buyer();
    grantSku(b, 'salary', 't1', '2026-11-02');
    expect(b.salary.adUntil).toBe('2026-12-02');
    expect(salaryAdFree(b.salary, '2026-12-01')).toBe(true);
    expect(salaryAdFree(b.salary, '2026-12-02')).toBe(false);
    grantSku(b, 'salary', 't2', '2026-11-10');
    expect(b.salary.adUntil).toBe('2027-01-01');
    grantSku(b, 'salary', 't3', '2027-03-01'); // 끝난 뒤에 사면 오늘부터
    expect(b.salary.adUntil).toBe('2027-03-31');
  });

  it('안 받은 칸이 남아도 30일이 지나면 광고가 돌아온다', () => {
    const b = buyer();
    grantSku(b, 'salary', 't1', '2026-11-02');
    expect(b.salary.left).toBe(30);
    expect(salaryAdFree(b.salary, '2027-05-01')).toBe(false);
    expect(salaryReady(b.salary, '2027-05-01')).toBe(true); // 칸은 그대로 받는다
  });

  it('광고 없음 날짜는 저장을 지나도 남고, 옛 저장엔 없다', () => {
    expect(validateSalary({ left: 3, key: '2026-11-30', adUntil: '2026-12-02' })).toEqual({ left: 3, key: '2026-11-30', adUntil: '2026-12-02' });
    expect(validateSalary({ left: 3, key: '2026-11-30' })).toEqual({ left: 3, key: '2026-11-30' });
    expect(salaryAdFree({ left: 3, key: 'a' }, '2026-11-02')).toBe(false);
  });

  it('남은 시간은 다음 05:00 KST까지', () => {
    expect(nextRollover(T0)).toBe(Date.UTC(2026, 10, 10, 20)); // 12시 KST → 이튿날 05시 KST
    const at = Date.UTC(2026, 10, 10, 20);
    expect(nextRollover(at)).toBe(at + 24 * HOUR); // 막 바뀐 순간은 하루 뒤
    expect(kstDateKey(nextRollover(T0) - 1)).not.toBe(kstDateKey(nextRollover(T0)));
  });

  it('토큰 목록은 상한을 넘지 않는다', () => {
    const b = buyer();
    for (let i = 0; i < TOKEN_KEEP + 5; i++) grantSku(b, 'toolbox', `t${i}`);
    expect(b.iapTokens.length).toBe(TOKEN_KEEP);
  });

  it('상품이 주는 꾸미기는 전부 저장을 지나간다 — 빠지면 산 것이 다음 불러오기에서 지워진다', () => {
    const all = SKUS.flatMap((s) => [...(s.owns ?? [])]);
    expect(sanitizeOwned(all).sort()).toEqual([...new Set(all)].sort());
  });
});

describe('꾸미기 표', () => {
  it('새 꾸미기는 색과 이름이 다 있다', () => {
    for (const id of Object.keys(LOOK_EARNED)) {
      const slot = BODY_IDS.includes(id as never) ? 'body' : BLADE_IDS.includes(id as never) ? 'blade' : LETTERS_IDS.includes(id as never) ? 'letters' : null;
      expect(slot).not.toBeNull();
      expect(COSMETIC_COLORS[slot!][id]).toMatch(/^#/);
    }
  });
});

describe('특가', () => {
  it('둘째 판 뒤에 열리고 48시간 뒤 닫힌다', () => {
    const o = emptyOffers();
    armOffers(o, { runs: 1, reachedAct2: false }, T0);
    expect(liveOffers(o, [], T0)).toEqual([]);
    armOffers(o, { runs: 2, reachedAct2: false }, T0);
    expect(liveOffers(o, [], T0).map((x) => x.id)).toEqual(['rookie']);
    expect(liveOffers(o, [], T0 + 47 * HOUR).length).toBe(1);
    expect(liveOffers(o, [], T0 + 48 * HOUR)).toEqual([]);
  });

  it('끝난 특가는 다시 안 열린다', () => {
    const o = emptyOffers();
    armOffers(o, { runs: 2, reachedAct2: false }, T0);
    const until = o.rookieUntil;
    armOffers(o, { runs: 9, reachedAct2: false }, T0 + 100 * HOUR);
    expect(o.rookieUntil).toBe(until);
    expect(liveOffers(o, [], T0 + 100 * HOUR)).toEqual([]);
  });

  it('시계를 되돌려도 살아나지 않는다', () => {
    const o = emptyOffers();
    armOffers(o, { runs: 2, reachedAct2: false }, T0);
    clockOf(o, T0 + 50 * HOUR);
    expect(liveOffers(o, [], T0)).toEqual([]);
  });

  it('샀으면 사라진다', () => {
    const o = emptyOffers();
    armOffers(o, { runs: 2, reachedAct2: false }, T0);
    expect(liveOffers(o, ['rookie_pack'], T0)).toEqual([]);
  });

  it('월초 특가는 없다 — 1~3일에도 특가가 안 뜬다', () => {
    const o = emptyOffers();
    for (const d of [1, 2, 3, 4]) expect(liveOffers(o, [], Date.UTC(2026, 10, d, 3))).toEqual([]);
    expect('monthBought' in o).toBe(false);
    const old = validateOffers({ monthBought: '2026-11', rookieUntil: 5 }); // 옛 칸이 있어도 깨지지 않는다
    expect('monthBought' in old).toBe(false);
    expect(old.rookieUntil).toBe(5);
  });

  it('시계를 되돌린 동안은 특가를 숨기고, 남은 시간은 본 시각 기준이다', () => {
    const o = emptyOffers();
    armOffers(o, { runs: 2, reachedAct2: false }, T0);
    clockOf(o, T0 + 30 * HOUR);
    expect(liveOffers(o, [], T0 + 30 * HOUR).length).toBe(1);
    expect(liveOffers(o, [], T0)).toEqual([]); // 30시간 되돌림
    expect(liveOffers(o, [], T0 + 30 * HOUR - 60_000).length).toBe(1); // 몇 분 보정은 봐준다
    expect(offerClock(o, T0)).toBe(T0 + 30 * HOUR);
    expect(leftText(o.rookieUntil, offerClock(o, T0))).toBe('18시간 0분 남음');
    expect(liveOffers(o, [], T0 + 48 * HOUR)).toEqual([]); // 타이머는 실제로 끝난다
  });

  it('끝난 뒤 늦게 복구된 고비 특가는 아무것도 닫지 않는다', () => {
    const o = emptyOffers();
    o.rescueUntil = T0 - HOUR; // 이미 끝남
    noteOfferBought(o, 'toolbox_sale', T0);
    expect(o.rescueUsed).toBe(false);
  });

  it('고비 특가를 사면 고비 특가가 닫힌다', () => {
    const o = emptyOffers();
    armOffers(o, { runs: 1, reachedAct2: true }, T0);
    expect(liveOffers(o, [], T0).map((x) => x.id)).toEqual(['rescue']);
    noteOfferBought(o, 'toolbox_sale', T0);
    expect(liveOffers(o, [], T0)).toEqual([]);
  });

  it('오퍼 창은 하루 한 번이다', () => {
    const o = emptyOffers();
    armOffers(o, { runs: 2, reachedAct2: false }, T0);
    const shown = liveOffers(o, [], T0);
    expect(offerToPop(o, shown, '2026-11-10', 2)?.id).toBe('rookie');
    expect(offerToPop(o, [], '2026-11-10', 2)).toBeNull();
    expect(offerToPop(o, shown, '2026-11-10', 1)).toBeNull(); // 한 판도 덜 한 사람에게는 안 내민다
    o.popDay = '2026-11-10';
    expect(offerToPop(o, shown, '2026-11-10', 2)).toBeNull();
  });

  describe('화면에 낼 특가', () => {
    const DAY = '2026-11-10';
    const all = (): boolean => true;
    const buyer = (over: object = {}) => ({ bought: [] as string[], noAds: false, items: { life: 0, waza: 0, dust2x: 0 }, offers: emptyOffers(), ...over });

    it('보여 줄 때마다 본 시각을 적는다: 상점에서만 끝난 것을 봐도 되돌린 시계로 안 살아난다', () => {
      const b = buyer();
      armOffers(b.offers, { runs: 2, reachedAct2: false }, T0);
      expect(shownOffers(b, T0, DAY, all).map((o) => o.id)).toEqual(['rookie']);
      expect(shownOffers(b, T0 + 48 * HOUR, DAY, all)).toEqual([]);
      expect(shownOffers(b, T0, DAY, all)).toEqual([]);
      expect(b.offers.lastSeen).toBe(T0 + 48 * HOUR);
    });

    it('소모품이 가득 차 품절인 도구함 특가는 진열하지 않고, 쓰면 다시 보인다', () => {
      const b = buyer({ items: { life: ITEM_MAX, waza: ITEM_MAX, dust2x: ITEM_MAX } });
      armOffers(b.offers, { runs: 1, reachedAct2: true }, T0);
      expect(shownOffers(b, T0, DAY, all)).toEqual([]);
      b.items = { life: 0, waza: 0, dust2x: 0 };
      expect(shownOffers(b, T0, DAY, all).map((o) => o.id)).toEqual(['rescue']);
    });

    it('특가나 정가 상품을 스토어가 안 팔면 내지 않는다', () => {
      const b = buyer();
      armOffers(b.offers, { runs: 2, reachedAct2: false }, T0);
      for (const gone of ['rookie_sale', 'rookie_pack']) expect(shownOffers(b, T0, DAY, (id) => id !== gone), gone).toEqual([]);
    });
  });

  it('남은 시간 표기', () => {
    expect(leftText(T0 + 2 * HOUR + 60_000, T0)).toBe('2시간 1분 남음');
    expect(leftText(T0 + 59 * 60_000, T0)).toBe('59분 남음');
  });
});

describe('일일 네 칸', () => {
  const keys = Array.from({ length: 60 }, (_, i) => `2026-09-${String((i % 28) + 1).padStart(2, '0')}#${i}`);
  const tierOf = (id: string): number | undefined => DAILY_POOL.find((d) => d.id === id)?.tier;

  it('쉬움 1 · 보통 2 · 도전 1', () => {
    for (const k of keys) {
      for (const [ad, reached] of [[true, 3], [false, 0]] as const) {
        const ids = pickDailyIds(k, ad, reached);
        expect(ids.length).toBe(DAILY_PICK);
        expect(new Set(ids).size).toBe(DAILY_PICK);
        expect(ids.map(tierOf)).toEqual([0, 1, 1, 2]);
      }
    }
  });

  it('용접한 층은 가드로 갈랐을 때만, 딸려 온 것은 종류를 안 가리고 센다(12판)', () => {
    const daily = { dateKey: '2026-12-22', items: ['weld_1', 'guest_3', 'order_2'].map((id) => ({ id, count: 0, claimed: false })) };
    const send = (kind: string, n?: number) => applyMissionEvent(daily, initAchieveProgress(), { kind, n });
    expect([send('weld', 0), send('weld', 1), send('weld', -1)]).toEqual([[], [], []]);
    expect(send('weld', 2)).toEqual(['weld_1']);
    expect([send('guest'), send('guest'), send('guest')]).toEqual([[], [], ['guest_3']]);
    expect([send('order', 0), send('order', 1), send('order', 2), send('order', 3)]).toEqual([[], [], [], []]); // 해낸 주문(1)만 센다
    expect(send('order', 1)).toEqual(['order_2']);
  });

  it('구역 명물은 깼을 때만, 현장 조건은 고를 때마다 센다', () => {
    const daily = { dateKey: '2026-12-22', items: ['sight_1', 'perk_2'].map((id) => ({ id, count: 0, claimed: false })) };
    const send = (kind: string, n?: number) => applyMissionEvent(daily, initAchieveProgress(), { kind, n });
    expect([send('sight', 0), send('perkOffer'), send('perkPick', 0)]).toEqual([[], [], []]);
    expect(send('sight', 1)).toEqual(['sight_1']);
    expect(send('perkPick', 1)).toEqual(['perk_2']);
  });

  it('어제 나온 미션은 오늘 안 나온다', () => {
    for (const ad of [true, false]) {
      for (const reached of [0, 3]) {
        let prev = ensureDaily(null, Date.UTC(2027, 0, 1, 3), ad, reached);
        for (let i = 1; i < 200; i++) {
          const next = ensureDaily(prev, Date.UTC(2027, 0, 1 + i, 3), ad, reached);
          expect(next.items.filter((p) => prev.items.some((q) => q.id === p.id))).toEqual([]);
          prev = next;
        }
      }
    }
  });

  it('모든 일일 미션이 트랙과 난이도를 가진다', () => {
    for (const d of DAILY_POOL) {
      expect(TRACK_BY_ID[d.id]).toBeTruthy();
      expect(d.tier).toBeDefined();
    }
  });

  it('시계를 되돌려도 새로 안 뽑는다', () => {
    const today = ensureDaily(null, Date.UTC(2026, 10, 10, 3));
    expect(ensureDaily(today, Date.UTC(2026, 10, 9, 3))).toBe(today);
    expect(ensureDaily(today, Date.UTC(2026, 10, 11, 3)).dateKey).toBe('2026-11-11');
  });

  it('새 트랙이 이벤트를 받는다', () => {
    const daily = { dateKey: 'x', items: [{ id: 'guard_5', count: 0, claimed: false }, { id: 'play_2', count: 0, claimed: false }, { id: 'stage_clear', count: 0, claimed: false }] };
    const ach = initAchieveProgress();
    applyMissionEvent(daily, ach, { kind: 'guardBounce' });
    applyMissionEvent(daily, ach, { kind: 'guardAirBounce' });
    applyMissionEvent(daily, ach, { kind: 'runStart' });
    applyMissionEvent(daily, ach, { kind: 'stageClear' });
    applyMissionEvent(daily, ach, { kind: 'bareMoon' });
    expect(daily.items.map((p) => p.count)).toEqual([2, 1, 1]);
    expect(ach.find((p) => p.id === 'bare_moon')?.count).toBe(1);
  });
});

describe('출근부 · 일당 · 월급', () => {
  it('하루 한 칸, 끊겨도 이어서, 일곱째가 가장 크다', () => {
    const a = { step: 0, key: '' };
    expect(claimAttend(a, '2026-11-01')).toEqual(ATTEND[0]);
    expect(claimAttend(a, '2026-11-01')).toBeNull();
    expect(claimAttend(a, '2026-11-09')).toEqual(ATTEND[1]); // 여드레를 빠져도 다음 칸
    expect(attendReady(a, '2026-11-08')).toBe(false); // 시계를 되돌려도 못 받는다
    a.step = 6;
    expect(claimAttend(a, '2026-11-10')).toEqual(ATTEND[6]);
    expect(a.step).toBe(0);
  });

  it('일당은 2개 · 4개 받으면 단계로 준다', () => {
    const w = { key: '', got: 0 };
    const d = { dateKey: '2026-11-10', items: [0, 1, 2, 3].map((i) => ({ id: `m${i}`, count: 1, claimed: i < 1 })) };
    expect(wageReady(w, d)).toBe(-1);
    d.items[1].claimed = true;
    expect(claimWage(w, d)).toEqual({ dust: 40 });
    expect(wageReady(w, d)).toBe(-1);
    d.items[2].claimed = d.items[3].claimed = true;
    expect(claimWage(w, d)).toEqual(wageReward(1, '2026-11-10'));
    expect(claimWage(w, d)).toBeNull();
    // 다음 날은 다시 0단계부터
    expect(wageReady(w, { dateKey: '2026-11-11', items: d.items })).toBe(0);
  });

  it('월급은 칸이 있는 동안 하루 한 번', () => {
    const s = { left: 2, key: '' };
    expect(claimSalary(s, '2026-11-01')).not.toBeNull();
    expect(salaryReady(s, '2026-11-01')).toBe(false);
    expect(claimSalary(s, '2026-11-05')).not.toBeNull();
    expect(claimSalary(s, '2026-11-06')).toBeNull();
    expect(s.left).toBe(0);
  });

  it('시계가 앞섰다 돌아와도 낸 돈의 월급이 잠기지 않는다', () => {
    const s = { left: 5, key: '2026-12-25' }; // 앞선 시계에서 받은 흔적
    expect(salaryReady(s, '2026-11-01')).toBe(false); // 오늘 몫은 받은 것으로 친다
    expect(s.key).toBe('2026-11-01');
    expect(claimSalary(s, '2026-11-02')).not.toBeNull(); // 다음 날부터 다시 받는다
    expect(s.left).toBe(4);
  });

  describe('시계를 오가도 하루 몫은 한 번 — 앞선 날짜 key는 내리지 않는다', () => {
    const D0 = '2026-11-13';
    const D1 = '2026-11-14';
    const t0 = Date.UTC(2026, 10, 13, 3); // 11-13 KST 12시
    const t1 = t0 + 86_400_000;

    it('출근부: 오늘 ↔ 내일 열 번 오가도 두 칸뿐', () => {
      const a = { step: 0, key: '' };
      let got = 0;
      if (claimAttend(a, D0)) got++;
      for (let i = 0; i < 10; i++) {
        if (claimAttend(a, D1)) got++;
        if (claimAttend(a, D0)) got++;
        attendReady(a, D0); // 홈 배지가 그리며 부른다 — key를 건드리면 안 된다
      }
      expect(got).toBe(2);
      expect(a.key).toBe(D1);
    });

    it('오늘 작업 · 일당: 되돌린 날로는 새로 안 뽑고 일당도 다시 안 준다', () => {
      const w = { key: '', got: 0 };
      let wages = 0;
      let d = ensureDaily(null, t0);
      for (let i = 0; i < 5; i++) {
        d = ensureDaily(d, t1);
        d.items.forEach((q) => { q.claimed = true; });
        while (claimWage(w, d)) wages++;
        expect(ensureDaily(d, t0)).toBe(d); // 앞선 날의 판 그대로
        wageReady(w, d); // 홈 배지가 그리며 부른다
      }
      expect(d.dateKey).toBe(D1);
      expect(wages).toBe(2);
    });

    it('공짜 커피: 앞선 날에 받았으면 그 날이 지나야 다시', () => {
      expect(coffeeReady(D1, D0)).toBe(false);
      expect(coffeeReady(D1, D1)).toBe(false);
      expect(coffeeReady(D1, '2026-11-15')).toBe(true);
    });
  });

  it('광고 궤도조각 하루 상한', () => {
    const day = { key: '', n: 0 };
    expect(adOrbitLeft(day, 'a')).toBe(AD_ORBIT_DAILY);
    noteAdOrbit(day, 'a');
    noteAdOrbit(day, 'a');
    expect(adOrbitLeft(day, 'a')).toBe(AD_ORBIT_DAILY - 2);
    expect(adOrbitLeft(day, 'b')).toBe(AD_ORBIT_DAILY);
    noteAdOrbit(day, 'b');
    expect(day).toEqual({ key: 'b', n: 1 });
    noteAdOrbit(day, 'a'); // 되돌린 날 — 앞선 날의 횟수에 더한다
    expect(day).toEqual({ key: 'b', n: 2 });
    expect(adOrbitLeft(day, 'a')).toBe(AD_ORBIT_DAILY - 2);
  });
});

function facts(over: Partial<Facts> = {}): Facts {
  return { buildings: 0, runs: 0, specials: 0, guards: 0, bosses: 0, kitRuns: 0, todays: 0, vaults: 0, welds: 0, guests: 0, perks: 0, best: 0, stageClears: 0, stageStamps: 0, weapons: 1, book: 9, license: 0, chapters: 0, ...over };
}

describe('신입 과제', () => {
  it('일곱 단계이고 첫 칸 보상으로 망치를 산다', () => {
    expect(ROOKIE.length).toBe(7);
    expect(ROOKIE[0].reward.dust).toBeGreaterThanOrEqual(300);
    expect(rookieReady(0, facts())).toBe(false);
    expect(rookieReady(0, facts({ runs: 1 }))).toBe(true);
    expect(rookieReady(7, facts())).toBe(false);
  });

  it('출근부 일곱째 칸은 마스크 한 개를 준다', () => {
    const inv = { dust: 0, orbit: 0, items: emptyItems(), owned: [], blanks: 0 };
    giveReward(inv, ATTEND[6]);
    expect(inv.blanks).toBe(1);
    expect(rewardText(ATTEND[6])).toContain('마스크 1개');
  });

  it('마지막 칸이 전용 꾸미기를 준다', () => {
    expect(ROOKIE[6].reward.owns).toContain('sprout');
    const inv = { dust: 0, orbit: 0, items: emptyItems(), owned: ['sprout'], blanks: 0 };
    giveReward(inv, ROOKIE[6].reward);
    expect(inv.owned).toEqual(['sprout']);
    expect(rewardText(ROOKIE[0].reward)).toBe('먼지 300 · 예비 목숨 3 · 필살 충전 3 · 먼지 두 배 2');
  });
});

describe('실적', () => {
  it('마흔 개를 넘고 id가 안 겹치며 기존 id가 남아 있다', () => {
    expect(ACHIEVES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(ACHIEVES.map((d) => d.id)).size).toBe(ACHIEVES.length);
    expect(achieveLines([]).length % 3, '실적 도장 격자 3열(meta.css .ms-seals) — 끝 줄이 짧지 않게').toBe(0);
    for (const id of ['first_act2', 'moon_clear', 'combo_100', 'combo_500', 'combo_999', 'butter_perfect', 'pin_escape', 'revive_3']) {
      expect(ACHIEVES.some((d) => d.id === id)).toBe(true);
    }
  });

  it('이벤트로 세는 실적은 트랙이 있다', () => {
    for (const d of ACHIEVES) if (!d.stat) expect(TRACK_BY_ID[d.id]).toBeTruthy();
  });

  it('저장 값으로 맞추고 이번에 처음 채운 것을 돌려준다', () => {
    const list = initAchieveProgress();
    expect(syncAchieves(list, facts({ buildings: 99 }))).toEqual([]);
    expect(list.find((p) => p.id === 'ach_b100')?.count).toBe(99);
    expect(syncAchieves(list, facts({ buildings: 100 })).map((d) => d.id)).toEqual(['ach_b100']);
    expect(syncAchieves(list, facts({ buildings: 100 }))).toEqual([]);
  });

  it('부문마다 지금 단계 하나만 보인다', () => {
    const list = initAchieveProgress();
    list.find((p) => p.id === 'ach_b100')!.claimed = true;
    const row = achieveLines(list).find((l) => l.line === '철거')!;
    expect(row.def?.id).toBe('ach_b500');
    expect([row.done, row.total]).toEqual([1, 5]);
  });

  it('칭호는 받은 실적에서 나온다', () => {
    const list = initAchieveProgress();
    expect(titlesOf(list, 0)).toEqual([]);
    list.find((p) => p.id === 'ach_b500')!.claimed = true;
    expect(titlesOf(list, ROOKIE.length)).toEqual([ROOKIE_TITLE, '철거 반장']);
  });

  it('옛 저장의 실적은 받은 기록을 살리고 새 실적을 채운다', () => {
    const merged = mergeAchieves([{ id: 'combo_100', count: 100, claimed: true }, { id: 'gone', count: 1, claimed: false }]);
    expect(merged.length).toBe(ACHIEVES.length);
    expect(merged.find((p) => p.id === 'combo_100')?.claimed).toBe(true);
    expect(merged.some((p) => p.id === 'gone')).toBe(false);
  });
});

describe('평생 값', () => {
  it('저장에서 지시서 · 무기 · 도감 수를 읽는다', () => {
    const f = factsOf({
      stats: { buildings: 1, runs: 2, specials: 3, guards: 4, bosses: 5, kitRuns: 6, todays: 7, vaults: 8, welds: 0, guests: 0, perks: 0 },
      stages: { '1-1': { lamp: 1, stamps: 5 }, '1-2': { lamp: 0, stamps: 31 } },
      owned: ['hammer', 'amber'],
      license: 1,
      unlockedChapters: 2,
      bestArcade: 0,
    }, 12);
    expect(f.stageClears).toBe(1);
    expect(f.stageStamps).toBe(7); // 0b00101 = 둘 · 0b11111 = 다섯
    expect(f.weapons).toBe(2);
    expect(f.book).toBe(12);
    expect(f.chapters).toBe(2);
  });
});

describe('저장', () => {
  const mem = new Map<string, string>();
  beforeEach(() => {
    mem.clear();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => { mem.set(k, v); },
      removeItem: (k: string) => { mem.delete(k); },
    };
  });

  it('옛 저장은 새 칸이 기본값으로 채워지고 잃는 것이 없다', () => {
    mem.set(SAVE_KEY, JSON.stringify({ v: 1, dust: 500, orbit: 50, stats: { buildings: 7, runs: 3 }, achieves: [{ id: 'combo_100', count: 100, claimed: true }] }));
    const s = loadSave();
    expect(s.dust).toBe(500);
    expect(s.stats).toEqual({ buildings: 7, runs: 3, specials: 0, guards: 0, bosses: 0, kitRuns: 0, todays: 0, vaults: 0, welds: 0, guests: 0, perks: 0 });
    expect(s.items).toEqual(emptyItems());
    expect(s.achieves.find((p) => p.id === 'combo_100')?.claimed).toBe(true);
    expect(s.achieves.length).toBe(ACHIEVES.length);
  });

  it('새 칸이 왕복한다', () => {
    const d = structuredClone(DEFAULT_SAVE);
    addItems(d.items, { life: 2 });
    d.owned = [...d.owned, 'coverall'];
    d.loadout = { ...d.loadout, body: 'coverall' };
    d.bought = ['rookie_sale', 'unknown', 'knight_set'];
    d.noAds = true;
    d.salary = { left: 12, key: '2026-11-01' };
    d.attend = { step: 3, key: '2026-11-01' };
    d.wage = { key: '2026-11-01', got: 1 };
    d.rookie = 2;
    d.offers.rookieUntil = 123;
    d.adDay = { key: 'k', n: 2 };
    d.exchangeDay = { key: '2026-11-10', n: 7 };
    d.iapTokens = ['t'];
    d.bestBare = 42;
    saveSave(d);
    const s = loadSave();
    expect(s.items.life).toBe(2);
    expect(s.loadout.body).toBe('coverall');
    expect(s.bought).toEqual(['rookie_sale']);
    expect(s.noAds).toBe(true);
    expect(s.salary.left).toBe(12);
    expect(s.attend.step).toBe(3);
    expect(s.wage.got).toBe(1);
    expect(s.rookie).toBe(2);
    expect(s.offers.rookieUntil).toBe(123);
    expect(s.adDay.n).toBe(2);
    expect(s.exchangeDay).toEqual({ key: '2026-11-10', n: 7 });
    expect(s.iapTokens).toEqual(['t']);
    expect(s.bestBare).toBe(42);
  });

  it('옛 저장 — 교환 칸이 없거나 깨졌으면 0번, 월초 특가 칸 · 기사 세트가 남아 있어도 깨지지 않는다', () => {
    mem.set(SAVE_KEY, JSON.stringify({ v: 1, bought: ['knight_set', 'rookie_pack'], offers: { monthBought: '2026-11', rookieUntil: 9 } }));
    let s = loadSave();
    expect(s.exchangeDay).toEqual({ key: '', n: 0 });
    expect(s.bought).toEqual(['rookie_pack']);
    expect(s.offers.rookieUntil).toBe(9);
    expect('monthBought' in s.offers).toBe(false);
    mem.set(SAVE_KEY, JSON.stringify({ v: 1, exchangeDay: { key: 5, n: 'x' } }));
    s = loadSave();
    expect(s.exchangeDay).toEqual({ key: '', n: 0 });
    mem.set(SAVE_KEY, JSON.stringify({ v: 1, exchangeDay: 'broken' }));
    expect(loadSave().exchangeDay).toEqual({ key: '', n: 0 });
  });

  it('깨진 값은 잘라서 살린다', () => {
    mem.set(SAVE_KEY, JSON.stringify({ v: 1, items: { life: 1e9, waza: 'x', dust2x: -3 }, rookie: 99, attend: { step: 99 } }));
    const s = loadSave();
    expect(s.items).toEqual(validateItems({ life: 999 }));
    expect(s.rookie).toBe(ROOKIE.length);
    expect(s.attend.step).toBe(ATTEND.length - 1);
  });

  it('kstDateKey 형식이 그대로라 문자열 비교가 날짜 순서다', () => {
    expect(kstDateKey(T0) < kstDateKey(T0 + 24 * HOUR)).toBe(true);
  });
});

// 2026-11-18 어뷰징 점검 — 결제 장부와 환불 회수
describe('결제 장부 · 환불 회수', () => {
  const ledgered = (): Buyer => ({ ...buyer(), firstGift: false, paid: [] });

  it('장부는 그 결제로 들어온 만큼(첫 구매 두 배 · 첫 결제 선물 포함)과 주문 번호를 적는다', () => {
    const b = ledgered();
    grantSku(b, 'orbit_l', 't1', '2026-11-18', 'GPA.1', T0);
    expect(b.paid).toEqual([expect.objectContaining({ t: 't1', id: 'orbit_l', order: 'GPA.1', at: T0, orbit: b.orbit })]);
    expect(b.paid![0]!.orbit).toBe(840 + 100);
    expect(liveTokens(b)).toEqual(['t1']);
  });

  it('C5 환불로 도장이 단골 단계 밑으로 내려가면 받은 단계 보상도 거둔다 · 다시 차면 다시 받는다', () => {
    const b = ledgered();
    grantSku(b, 'king_set', 'K1', '2026-11-18', undefined, T0);
    for (let r = takeRegular(b.regular); r; r = takeRegular(b.regular)) giveReward(b, r);
    expect(b.regular.got).toBe(2);
    expect(b.owned).toContain('apron');
    const orbit = b.orbit;
    revokePaid(b, 'K1');
    expect(b.regular).toEqual({ stamps: 0, got: 0 });
    expect(b.owned).not.toContain('apron');
    expect(orbit - b.orbit).toBe(b.paid![0]!.orbit + REGULAR_STEPS[0].reward.orbit! + REGULAR_STEPS[1].reward.orbit!);
  });

  it('C5 보유 목록에서 잠깐 빠졌다 돌아온 1회 상품은 거둔 단골 단계를 다시 준다(계정 바꿈 · 환불 아님)', () => {
    const b = ledgered();
    grantSku(b, 'king_set', 'K1', '2026-11-18', undefined, T0);
    for (let r = takeRegular(b.regular); r; r = takeRegular(b.regular)) giveReward(b, r);
    const was = { orbit: b.orbit, owned: [...b.owned].sort(), regular: { ...b.regular } };
    expect(revokeMissingOnce(b, new Set())).toHaveLength(1);
    expect(b.regular.got).toBe(0);
    expect(grantSku(b, 'king_set', 'K1', '2026-11-18', undefined, T0)).toBe(true);
    expect(b.regular).toEqual(was.regular);
    expect([...b.owned].sort()).toEqual(was.owned);
    expect(b.orbit).toBe(was.orbit);
    expect(b.paid!.find((x) => x.t === 'K1' && x.gone)?.steps).toBeUndefined();
  });

  it('C6 월급 봉투 환불 — 받은 날 몫을 거둔다 · 봉투가 둘이면 남은 봉투가 받은 날을 덮는다', () => {
    const day = (i: number): string => new Date(Date.UTC(2026, 10, 18 + i)).toISOString().slice(0, 10);
    const claimAll = (b: Buyer, from: number): void => {
      for (let i = 0; i < SALARY_DAYS; i++) { const r = claimSalary(b.salary, day(from + i)); if (r) giveReward(b, r); }
    };
    const one = ledgered();
    grantSku(one, 'salary', 'S1', day(0), undefined, T0);
    claimAll(one, 0);
    expect(one.items).toEqual({ life: 30, waza: 30, dust2x: 30 });
    revokePaid(one, 'S1');
    expect(one.orbit).toBe(0);
    expect(one.items).toEqual({ life: 0, waza: 0, dust2x: 0 });

    const two = ledgered();
    grantSku(two, 'salary', 'S1', day(0), undefined, T0);
    claimAll(two, 0);
    grantSku(two, 'salary', 'S2', day(SALARY_DAYS), undefined, T0);
    const before = { orbit: two.orbit, items: { ...two.items } };
    revokePaid(two, 'S1');
    expect(two.salary.left).toBe(0);
    expect(two.items).toEqual(before.items);
    expect(before.orbit - two.orbit).toBe(two.paid![0]!.orbit);
  });

  it('반복 상품 환불 — 써 버린 궤도조각은 음수로 남고, 첫 구매 두 배는 다시 안 열린다', () => {
    const b = ledgered();
    grantSku(b, 'orbit_l', 't1', '2026-11-18', undefined, T0);
    b.orbit -= 900; // 이미 썼다
    expect(revokePaid(b, 't1')).not.toBeNull();
    expect(b.orbit).toBe(40 - 940);
    expect(b.bought).toContain('orbit_l');
    expect(revokePaid(b, 't1')).toBeNull(); // 두 번 안 거둔다
    expect(liveTokens(b)).toEqual([]);
  });

  it('철거왕 세트 환불 — 꾸미기 · 광고 없음 · 마스크 칸을 거두고 다시 살 수 있게 된다', () => {
    const b = ledgered();
    b.owned = ['amber'];
    grantSku(b, 'king_set', 'k1', '2026-11-18', undefined, T0);
    expect(b.noAds).toBe(true);
    revokeMissingOnce(b, new Set(['other']));
    expect(b.noAds).toBe(false);
    expect(b.blanks).toBe(0);
    expect(b.owned).toEqual(['amber']); // 원래 가진 것은 남는다
    expect(b.bought).not.toContain('king_set');
    expect(soldOut(b, 'king_set')).toBe(false);
  });

  it('보유 목록에 있으면 · 시험 결제면 1회 상품을 거두지 않는다. 광고 없음은 다른 상품이 남아 있으면 켜 둔다', () => {
    const b = ledgered();
    grantSku(b, 'no_ads', 'n1', '2026-11-18', undefined, T0);
    grantSku(b, 'king_set', 'test-1', '2026-11-18', undefined, T0);
    expect(revokeMissingOnce(b, new Set(['n1']))).toEqual([]);
    revokePaid(b, 'test-1');
    expect(b.noAds).toBe(true);
  });

  it('목록에서 잠깐 빠져 거둔 1회 상품은 같은 토큰이 다시 오면 다시 준다 — 첫 결제 선물은 한 번 · 장부는 다음 대조에도 맞는다', () => {
    const b = ledgered();
    grantSku(b, 'king_set', 'k1', '2026-11-18', 'GPA.1', T0);
    const full = structuredClone(b);
    revokeMissingOnce(b, new Set()); // 기기 계정 바꿈 · 목록 일시 누락
    expect([b.noAds, b.firstGift, b.orbit]).toEqual([false, false, 0]);
    expect(grantSku(b, 'king_set', 'k1', '2026-11-18', 'GPA.1', T0 + 1)).toBe(true); // 같은 계정으로 돌아옴
    expect([b.noAds, b.firstGift, b.orbit, b.blanks]).toEqual([true, true, full.orbit, full.blanks]); // 선물 100이 한 번만
    expect([...b.owned].sort()).toEqual([...full.owned].sort());
    expect(grantSku(b, 'king_set', 'k1')).toBe(false); // 세 번째는 없다
    expect(liveTokens(b)).toEqual(['k1']);
    expect(revokeMissingOnce(b, new Set(['k1']))).toEqual([]);
    expect(revokeMissingOnce(b, new Set())).toHaveLength(1); // 살아난 줄이 다음 대조에도 걸린다
    expect(b.noAds).toBe(false);
  });

  it('반복 상품은 거둔 뒤에도 같은 토큰으로 다시 받지 못한다', () => {
    const b = ledgered();
    grantSku(b, 'orbit_l', 't1', '2026-11-18', undefined, T0);
    revokePaid(b, 't1');
    expect(grantSku(b, 'orbit_l', 't1')).toBe(false);
  });

  it('월급 봉투 환불 — 남은 날 · 광고 없음 날짜를 30일 되돌린다', () => {
    const b = ledgered();
    grantSku(b, 'salary', 's1', '2026-11-18', undefined, T0);
    revokePaid(b, 's1');
    expect(b.salary.left).toBe(0);
    expect(b.salary.adUntil).toBe('2026-11-18');
  });

  it('장부는 저장을 오가도 남고, 거둔 궤도조각의 음수도 남는다', () => {
    const b = ledgered();
    grantSku(b, 'orbit_s', 't1', '2026-11-18', 'GPA.9', T0);
    const s = { ...DEFAULT_SAVE, ...b, orbit: -50 };
    const mem = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); },
    };
    try {
      expect(saveSave(s as never)).toBe(true);
      const back = loadSave();
      expect(back.orbit).toBe(-50);
      expect(back.paid).toEqual(b.paid);
    } finally {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });
});
