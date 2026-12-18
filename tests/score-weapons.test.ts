// 점수 무기(무기 루프 12-18) — 아케이드 최고 기록 문턱으로 들어오는 대검 넷 + 야근 최고 기록으로 들어오는 하나(막차, 11판).
// 규칙: 쇠사슬 = 가드로 튕긴 직후 첫 베기 · 금고문 = 단단한 층과 금고 · 제비 = 공중 베기 · 레미콘 = 필살 가득 · 막차 = 머리 위까지 내려온 건물 — 그 베기만 두 번 깎는다(1막 · 토코톤).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { makeState, advance } from '../src/core/sim';
import { makeFloor, makeStack } from '../src/core/building';
import { EMPTY_INPUT, type GameState, type WeaponId } from '../src/core/types';
import { WEAPON } from '../src/config';
import { SCORE_WEAPON_IDS, WEAPON_IDS } from '../src/meta/loadout';
import { SCORE_WEAPONS, WEAPON_DUST_COST, nextScoreWeapon, scoreWeaponsDue } from '../src/meta/economy';
import { WEAPON_TIER } from '../src/meta/tier';
import { DEFAULT_SAVE, loadSave } from '../src/storage';
import { SAVE_KEY } from '../src/config';

/** 한 번 벤다 — 건물이 안 내려오게 붙잡고, prep으로 벤 틱 전 상태를 만든다 */
function chop(w: WeaponId, mat: Parameters<typeof makeFloor>[0], mode: GameState['mode'] = 'act1', prep?: (s: GameState) => void, vault = false, bottom = 30): number {
  const s = makeState({ mode });
  s.weapon = w; s.lives = 99;
  const f0 = vault ? { ...makeFloor('hard'), vault: true as const } : makeFloor(mat);
  s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [f0, makeFloor('hard')], y: bottom, vy: 0 });
  prep?.(s);
  const hp0 = s.stack.floors[0].segs[0].hp;
  for (let t = 0; t <= 8 && s.stack; t++) {
    s.stack.y = bottom; s.stack.vy = 0;
    advance(s, { ...EMPTY_INPUT, attack: t === 0 });
  }
  return hp0 - s.stack!.floors[0].segs[0].hp;
}

describe('점수 무기 규칙', () => {
  it('쇠사슬: 가드로 튕긴 뒤 counterTicks 안의 첫 베기만 두 번 · 지난 뒤엔 1 · 지시서 판은 1', () => {
    const fresh = (s: GameState): void => { s.counterAt = s.tick; };
    const stale = (s: GameState): void => { s.counterAt = s.tick - WEAPON.chain.counterTicks! - 10; };
    expect(chop('chain', 'hard', 'act1', fresh)).toBe(2);
    expect(chop('chain', 'hard', 'tokoton', fresh)).toBe(2);
    expect(chop('chain', 'hard', 'act1', stale)).toBe(1);
    expect(chop('chain', 'hard')).toBe(1);
    expect(chop('chain', 'hard', 'training', fresh)).toBe(1);
    expect(chop('sword', 'hard', 'act1', fresh)).toBe(1);
  });

  it('금고문: 단단한 층과 금고는 두 번 · 중간 층은 1 · 지시서 판은 1', () => {
    expect(chop('safe', 'hard')).toBe(2);
    expect(chop('safe', 'hard', 'act1', undefined, true)).toBe(2);
    expect(chop('safe', 'mid')).toBe(1);
    expect(chop('safe', 'hard', 'training')).toBe(1);
    expect(chop('sword', 'hard')).toBe(1);
  });

  it('제비: 몸이 뜬 채 벤 베기는 두 번 · 땅에서는 1', () => {
    // 건물 밑면 190 · 몸 머리 185(몸 높이 55) · 베기 닿는 곳 발 + 사거리 — 몸이 건물 밑에 떠 있다
    const air = (s: GameState): void => { s.player.y = 130; s.player.vy = 0; };
    expect(chop('swallow', 'hard', 'act1', air, false, 190)).toBe(2);
    expect(chop('swallow', 'hard')).toBe(1);
    expect(chop('swallow', 'hard', 'training', air, false, 190)).toBe(1);
    expect(chop('sword', 'hard', 'act1', air, false, 190)).toBe(1);
  });

  it('레미콘: 필살이 가득 찬 동안 베기는 두 번 · 덜 차면 1 · 지시서 판은 1', () => {
    const full = (s: GameState): void => { s.wazaGauge = 100; };
    const most = (s: GameState): void => { s.wazaGauge = 99; };
    expect(chop('mixer', 'hard', 'act1', full)).toBe(2);
    expect(chop('mixer', 'hard', 'tokoton', full)).toBe(2);
    expect(chop('mixer', 'hard', 'act1', most)).toBe(1);
    expect(chop('mixer', 'hard', 'training', full)).toBe(1);
    expect(chop('sword', 'hard', 'act1', full)).toBe(1);
  });

  it('막차: 밑면이 발에서 lowDouble 안이면 두 번 · 그보다 높으면 1 · 지시서 판은 1', () => {
    const low = WEAPON.lasttrain.lowDouble!;
    expect(chop('lasttrain', 'hard', 'act1', undefined, false, low)).toBe(2);
    expect(chop('lasttrain', 'hard', 'tokoton', undefined, false, low)).toBe(2);
    expect(chop('lasttrain', 'hard', 'act1', undefined, false, low + 20)).toBe(1);
    expect(chop('lasttrain', 'hard', 'training', undefined, false, low)).toBe(1);
    expect(chop('sword', 'hard', 'act1', undefined, false, low)).toBe(1);
  });

  it('맞교환 — 셋 다 철거칼보다 나은 칸과 못한 칸이 함께 있다', () => {
    for (const id of SCORE_WEAPON_IDS) {
      const d = (['reach', 'lift', 'gauge'] as const).map((k) => Math.sign(WEAPON[id][k] - WEAPON.sword[k]));
      expect(d, id).toContain(1);
      expect(d, id).toContain(-1);
    }
  });
});

describe('점수 무기 지급', () => {
  it('팔지 않는다 — 먼지 값이 없고, 장착 목록 · 등급에는 있다', () => {
    for (const id of SCORE_WEAPON_IDS) {
      expect(WEAPON_DUST_COST[id], id).toBeUndefined();
      expect(WEAPON_IDS).toContain(id);
      expect(WEAPON_TIER[id], id).toBeDefined();
    }
    expect(SCORE_WEAPONS.map((w) => w.id)).toEqual([...SCORE_WEAPON_IDS]);
  });

  it('문턱 = 최고 기록이 그 점수 이상이면 들어온다 · 가진 것은 다시 안 준다', () => {
    const [a, b, c] = SCORE_WEAPONS;
    expect(scoreWeaponsDue([], a.score - 1)).toEqual([]);
    expect(scoreWeaponsDue([], a.score)).toEqual([a.id]);
    expect(scoreWeaponsDue([a.id], b.score)).toEqual([b.id]);
    expect(scoreWeaponsDue([], c.score)).toEqual([a.id, b.id, c.id]);
    expect(SCORE_WEAPONS.filter((w) => !w.track).map((w) => w.score)).toEqual([300_000, 600_000, 1_000_000, 1_500_000]);
    expect(scoreWeaponsDue([a.id, b.id, c.id], 1_500_000)).toEqual(['mixer']);
    expect(nextScoreWeapon([a.id])).toEqual(b);
    expect(nextScoreWeapon(SCORE_WEAPON_IDS)).toBeNull();
  });

  it('야근 트랙: 막차는 야근 최고 기록으로만 · 아케이드 기록은 야근 칼을 안 열고 야근 기록은 아케이드 칼을 안 연다', () => {
    const toko = SCORE_WEAPONS.filter((w) => w.track === 'tokoton');
    expect(toko).toEqual([{ id: 'lasttrain', score: 1_000_000, track: 'tokoton' }]);
    expect(scoreWeaponsDue([], 99_000_000, 0)).not.toContain('lasttrain');
    expect(scoreWeaponsDue([], 0, 1_000_000)).toEqual(['lasttrain']);
    expect(scoreWeaponsDue([], 0, 999_999)).toEqual([]);
    expect(nextScoreWeapon([], 'tokoton')?.id).toBe('lasttrain');
    expect(nextScoreWeapon([], undefined)?.id).toBe('chain');
  });
});

describe('점수 무기 소급', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    };
  });
  afterEach(() => { delete (globalThis as Record<string, unknown>).localStorage; });

  it('이미 문턱을 넘긴 저장은 불러올 때 받는다 · 못 넘긴 건 안 받는다 · 겹치지 않는다', () => {
    store.set(SAVE_KEY, JSON.stringify({ ...DEFAULT_SAVE, bestArcade: SCORE_WEAPONS[1].score, owned: [...DEFAULT_SAVE.owned, 'chain'] }));
    const s = loadSave();
    expect(s.owned.filter((x) => x === 'chain')).toHaveLength(1);
    expect(s.owned).toContain('safe');
    expect(s.owned).not.toContain('swallow');
    expect(s.scoreSeen).toEqual([]); // 홈 창이 한 번 알린다
  });

  it('야근 최고 기록이 문턱을 넘긴 저장은 막차를 받는다', () => {
    store.set(SAVE_KEY, JSON.stringify({ ...DEFAULT_SAVE, bestTokoton: 1_000_000 }));
    expect(loadSave().owned).toContain('lasttrain');
    store.set(SAVE_KEY, JSON.stringify({ ...DEFAULT_SAVE, bestArcade: 9_000_000, bestTokoton: 10 }));
    expect(loadSave().owned).not.toContain('lasttrain');
  });

  it('알린 점수 무기 칸은 점수 무기 id만 · 겹치지 않게 남는다', () => {
    store.set(SAVE_KEY, JSON.stringify({ ...DEFAULT_SAVE, scoreSeen: ['chain', 'chain', 'sword', 3, 'safe'] }));
    expect(loadSave().scoreSeen).toEqual(['chain', 'safe']);
  });
});

describe('두 번 깎기 히트 확인', () => {
  it('두 번 깎은 베기는 이벤트에 cut2가 붙고 히트스톱이 CUT2_HITSTOP만큼 길다 · 한 번 깎은 건 그대로', async () => {
    const { JUICE, JUICE_SYS } = await import('../src/config');
    const hitOnce = (w: WeaponId): { cut2?: boolean; stop: number } => {
      const s = makeState({ mode: 'act1' });
      s.weapon = w; s.lives = 99;
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('hard'), makeFloor('hard')], y: 30, vy: 0 });
      for (let t = 0; t <= 8; t++) {
        s.stack!.y = 30; s.stack!.vy = 0;
        advance(s, { ...EMPTY_INPUT, attack: t === 0 });
        const e = s.events.find((x) => x.kind === 'hit');
        if (e) return { cut2: e.cut2, stop: s.hitstop };
      }
      throw new Error('no hit');
    };
    expect(hitOnce('safe')).toEqual({ cut2: true, stop: JUICE.hit.hitstop + JUICE_SYS.CUT2_HITSTOP });
    expect(hitOnce('sword')).toEqual({ cut2: undefined, stop: JUICE.hit.hitstop });
  });

  it('체력 1 층은 두 번 깎아도 한 번과 같다 — 쇠사슬 반격이 안 닳는다', () => {
    const s = makeState({ mode: 'act1' });
    s.weapon = 'chain'; s.lives = 99; s.counterAt = 0;
    s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('weak'), makeFloor('hard'), makeFloor('hard')], y: 30, vy: 0 });
    for (let t = 0; t <= 8; t++) { s.stack!.y = 30; s.stack!.vy = 0; advance(s, { ...EMPTY_INPUT, attack: t === 0 }); }
    expect(s.stack!.floors).toHaveLength(2);
    expect(s.counterAt).toBe(0);
  });
});

describe('쇠사슬 반격 창 소리', () => {
  it('규칙이 켜진 판에서 쇠사슬로 튕기면 쇠 울림이 한 겹 · 2막 · 다른 무기는 그대로', async () => {
    const { mapEvent } = await import('../src/audio/consume');
    const at = (mode: 'act1' | 'act2', w: WeaponId) => {
      const s = makeState({ mode }); s.weapon = w;
      return mapEvent({ kind: 'guardBounce', lane: 0, y: 0 } as never, s, new Set(['guardBounce']));
    };
    expect(at('act1', 'chain')).toEqual(['guardGround', 'hitBar']);
    expect(at('act2', 'chain')).toEqual(['guardGround']);
    expect(at('act1', 'sword')).toEqual(['guardGround']);
  });
});

describe('두 번 깎기 흔들림', () => {
  it('cut2 타격은 흔들림 · 킥이 CUT2_SHAKE배', async () => {
    const { shakePx, kickPx } = await import('../src/render/feel');
    const { JUICE_SYS } = await import('../src/config');
    const e = { kind: 'hit', lane: 0, y: 0, mat: 'hard', combo: 3 } as const;
    expect(shakePx({ ...e, cut2: true })).toBeCloseTo(shakePx(e) * JUICE_SYS.CUT2_SHAKE);
    expect(kickPx({ ...e, cut2: true })).toBeCloseTo(kickPx(e) * JUICE_SYS.CUT2_SHAKE);
  });
});
