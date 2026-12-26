// 두 기기 저장 합치기(meta/cloud.ts). 계약: 돈 낸 것과 최고 기록은 어느 쪽에서도 사라지지 않고, 두 번 들어오지도 않는다.
import { describe, expect, it } from 'vitest';
import { accountGate, ACCOUNT_BUILD, cloudOf, decide, hashOf, joinSaves, pullSave, readRemote, type CloudSave } from '../src/meta/cloud';
import { grantSku, revokePaid } from '../src/meta/catalog';
import { DEFAULT_SAVE, type SaveData } from '../src/storage';

const NOW = Date.UTC(2026, 11, 26);
const make = (f: (s: SaveData) => void = () => undefined): CloudSave => {
  const s = structuredClone(DEFAULT_SAVE);
  f(s);
  return cloudOf(s);
};
const played = (runs: number, f: (s: SaveData) => void = () => undefined): CloudSave => make((s) => { s.stats.runs = runs; s.bestArcade = 1000 * runs; f(s); });
const at = (rev: number, data: CloudSave) => ({ rev, v: 1, data: JSON.parse(JSON.stringify(data)) as unknown });

describe('맞대기', () => {
  it('서버가 비었으면 올리고, 같으면 그대로', () => {
    const a = played(3);
    expect(decide(a, null, null)).toBe('push');
    expect(decide(a, at(1, a), null)).toBe('same');
  });

  it('새로 깐 기기는 받는다. 되살린 결제만 있어도 새 기기다', () => {
    const fresh = make((s) => { grantSku(s, 'no_ads', 'tok', '2026-12-26', 'o', NOW); });
    expect(decide(fresh, at(4, played(9)), null)).toBe('pull');
  });

  it('한쪽만 바뀌었으면 그쪽이 이기고, 둘 다면 합친다', () => {
    const was = played(3), here = played(4), there = played(5);
    const base = { uid: 'u', rev: 7, hash: hashOf(was) };
    expect(decide(here, at(7, was), base)).toBe('push');
    expect(decide(was, at(8, there), base)).toBe('pull');
    expect(decide(here, at(8, there), base)).toBe('join');
    expect(decide(here, at(8, there), null)).toBe('join');
  });

  it('기록 지우기를 했으면 빈 저장을 올린다. 저장이 그냥 사라진 것이면 받는다', () => {
    const was = played(3);
    const base = { uid: 'u', rev: 7, hash: hashOf(was) };
    expect(decide(make(), at(7, was), { ...base, wiped: true })).toBe('push');
    expect(decide(make(), at(7, was), base)).toBe('pull');
  });

  it('서버가 이 앱보다 새 판이거나 못 읽으면 손대지 않는다', () => {
    expect(decide(played(3), { rev: 2, v: 2, data: {} }, null)).toBe('hold');
    expect(decide(played(3), { rev: 2, v: 1, data: 'x' }, null)).toBe('hold');
  });

  it('본 시각만 바뀐 것은 바뀐 것이 아니다 · 설정은 안 올린다', () => {
    const a = played(3), b = played(3, (s) => { s.offers.lastSeen = 5; });
    expect(hashOf(a)).toBe(hashOf(b));
    expect('settings' in a).toBe(false);
  });
});

describe('합치기', () => {
  const phone = played(20, (s) => {
    s.dust = 500; s.orbit = 10; s.owned.push('s_night'); s.stats.vaults = 2; s.guests = 0b01;
    s.achieves[0] = { ...s.achieves[0], count: 5, claimed: true };
  });
  const tablet = played(4, (s) => {
    s.bestArcade = 99_000; s.dust = 9000; s.orbit = 70; s.owned.push('s_moon'); s.stats.vaults = 6; s.guests = 0b10;
    s.masks = [{ id: 'm1', name: '새', art: '1'.repeat(256) }];
  });

  it('기록은 좋은 쪽, 가진 것은 둘 다, 재화는 더 많이 한 기기 것', () => {
    for (const j of [joinSaves(phone, tablet, NOW), joinSaves(tablet, phone, NOW)]) {
      expect(j.bestArcade).toBe(99_000);
      expect(j.owned).toEqual(expect.arrayContaining(['s_night', 's_moon']));
      expect([j.dust, j.orbit]).toEqual([500, 10]);
      expect([j.stats.runs, j.stats.vaults, j.guests]).toEqual([20, 6, 0b11]);
      expect(j.achieves[0]).toMatchObject({ count: 5, claimed: true });
    }
  });

  it('다시 합쳐도 늘지 않는다(끊겨서 한 번 더 돌아도 같다)', () => {
    const paidTablet = structuredClone(tablet);
    grantSku(paidTablet, 'orbit_s', 'T1', '2026-12-26', 'o', NOW);
    const once = joinSaves(phone, paidTablet, NOW);
    const twice = joinSaves(once, paidTablet, NOW);
    expect(hashOf(twice)).toBe(hashOf(once));
    expect(readRemote(at(1, once))).toEqual(JSON.parse(JSON.stringify(once))); // 불러오기 검증을 지나도 그대로
  });
});

describe('결제', () => {
  it('진 쪽에서 산 것은 산 만큼 따라오고, 환불하면 그만큼 거둔다', () => {
    const win = played(20, (s) => { s.orbit = 10; });
    const lose = played(4, (s) => { s.orbit = 1000; });
    grantSku(lose, 'orbit_s', 'T1', '2026-12-26', 'o', NOW);
    const line = lose.paid[0];
    const j = joinSaves(win, lose, NOW);
    expect(line.orbit).toBeGreaterThan(0);
    expect(j.orbit).toBe(10 + line.orbit);
    expect(j.iapTokens).toContain('T1');
    expect(grantSku(j, 'orbit_s', 'T1', '2026-12-26', 'o', NOW)).toBe(false); // Play가 같은 결제를 또 줘도
    revokePaid(j, 'T1');
    expect(j.orbit).toBe(10);
  });

  it('두 기기가 다 아는 결제 · 거둔 결제 · 시험 결제는 옮기지 않는다', () => {
    const win = played(20);
    grantSku(win, 'orbit_s', 'T1', '2026-12-26', 'o', NOW);
    const lose = structuredClone(win);
    lose.stats.runs = 4;
    grantSku(lose, 'orbit_s', 'T2', '2026-12-26', 'o', NOW);
    revokePaid(lose, 'T2');
    grantSku(lose, 'orbit_s', 'test-1', '2026-12-26', 'o', NOW);
    expect(joinSaves(win, lose, NOW).orbit).toBe(win.orbit);
  });

  it('받을 때도 이 기기에만 있는 결제는 얹는다 — 광고 없는 현장', () => {
    const fresh = make((s) => { grantSku(s, 'no_ads', 'N1', '2026-12-26', 'o', NOW); });
    const out = pullSave(played(9), fresh, NOW);
    expect([out.noAds, out.bestArcade]).toEqual([true, 9000]);
  });

  it('월급 봉투의 남은 날과 광고 없는 날이 따라온다', () => {
    const lose = played(4);
    grantSku(lose, 'salary', 'S1', '2026-12-26', 'o', NOW);
    const out = joinSaves(played(20), lose, NOW);
    expect([out.salary.left, out.salary.adUntil]).toEqual([lose.salary.left, lose.salary.adUntil]);
  });
});

it('문 — 앱 · 새 AAB · 시행일 · 서버 주소가 다 있어야 계정 줄이 선다', () => {
  const ok = { native: true, env: true, build: ACCOUNT_BUILD, now: 10, from: 10 };
  expect(accountGate(ok)).toBe(true);
  for (const bad of [{ native: false }, { env: false }, { build: ACCOUNT_BUILD - 1 }, { build: NaN }, { from: Infinity }]) expect(accountGate({ ...ok, ...bad })).toBe(false);
});
