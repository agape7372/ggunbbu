// 금고 층(12-18 9판) — 아케이드 1막 · CALM 뒤에만 나오고, 깨지면 등급이 갈리고(변동 비율), 천장이 있다(VAULT.PITY).
// 본 난수 줄은 읽기만 한다: 금고는 건물 · 변종 줄을 안 바꾼다(위험물과 같은 꼴).
import { describe, expect, it } from 'vitest';
import { ACT1, ARCADE_VARY, MAT_HP, VAULT } from '../src/config';
import { advance, makeState } from '../src/core/sim';
import { spawnAct1Building } from '../src/core/spawner';
import { openVault } from '../src/core/items';
import { EMPTY_INPUT, type GameState } from '../src/core/types';
import { humanBot } from './stageBot';

function spawnMany(setup: (s: GameState) => void, n = 4000): { vaults: number[]; total: number } {
  const vaults: number[] = [];
  const s = makeState({ seed: 11 });
  setup(s);
  for (let i = 0; i < n; i++) {
    s.drops = ARCADE_VARY.CALM + i; // 해시 소금이 drops라 건물마다 달라진다
    s.p = (i % 100) / 100;
    spawnAct1Building(s);
    s.stack!.floors.forEach((f, k) => {
      if (!f.vault) return;
      vaults.push(k);
      expect(f.mat).toBe('hard');
      expect(f.segs[0]).toEqual({ hp: MAT_HP.hard + VAULT.HP_ADD, maxHp: MAT_HP.hard + VAULT.HP_ADD });
    });
    s.stack = null;
  }
  return { vaults, total: n };
}

describe('금고 층이 나오는 판', () => {
  it('아케이드 1막 · CALM 뒤: 건물당 RATE 안팎 · 한 건물에 하나 · 맨 아래는 아니다', () => {
    const { vaults, total } = spawnMany(() => {});
    const rate = vaults.length / total;
    expect(rate).toBeGreaterThan(VAULT.RATE * 0.7);
    expect(rate).toBeLessThan(VAULT.RATE * 1.3);
    expect(vaults.every((k) => k >= 1)).toBe(true);
  });

  it('CALM 전 · 기믹 구역 · 지시서 · 토코톤엔 없다', () => {
    const none = (setup: (s: GameState) => void) => {
      const s = makeState({ seed: 11 });
      setup(s);
      let n = 0;
      for (let i = 0; i < 2000; i++) {
        spawnAct1Building(s);
        n += s.stack!.floors.filter((f) => f.vault).length;
        s.stack = null;
        s.rngState = (s.rngState + 0x9e3779b9) | 0; // 해시 입력을 바꿔 가며 본다
      }
      return n;
    };
    expect(none((s) => { s.drops = ARCADE_VARY.CALM - 1; })).toBe(0);
    expect(none((s) => { s.drops = 50; s.gimmick = 'night'; })).toBe(0);
    expect(none((s) => { s.drops = 50; s.mode = 'tokoton'; })).toBe(0);
    expect(none((s) => { s.drops = 50; s.mode = 'stage'; })).toBe(0);
  });

  it('금고는 본 난수 줄을 안 돌린다 — 건물을 만든 뒤 rngState가 금고 유무와 상관없이 같은 수만큼 나간다', () => {
    // 같은 시드 · 같은 p에서 drops만 CALM 앞뒤로 바꾸면 금고 판단만 달라진다(변종 추첨도 CALM 뒤에만 돈다 — 변종이 안 나오는 1구역 처음으로 맞춘다)
    let withVault = 0;
    for (const seed of [1, 2, 3]) {
      const a = makeState({ seed }); a.drops = ARCADE_VARY.CALM;
      spawnAct1Building(a);
      for (let k = 1; k <= 200; k++) {
        const b = makeState({ seed }); b.drops = ARCADE_VARY.CALM + k;
        spawnAct1Building(b);
        expect(b.rngState).toBe(a.rngState);
        expect(b.stack!.floors.length).toBe(a.stack!.floors.length);
        if (b.stack!.floors.some((f) => f.vault)) withVault += 1;
      }
    }
    expect(withVault).toBeGreaterThan(10); // 금고가 낀 건물도 실제로 섞였다
  });
});

describe('금고를 연다', () => {
  it('등급 빈도가 표를 따르고(변동 비율), 통째 없이 PITY-1번 열면 다음은 통째다(천장)', () => {
    const s = makeState({ seed: 3 });
    const got = [0, 0, 0];
    let dry = 0;
    let maxDry = 0;
    for (let i = 0; i < 20000; i++) {
      s.rngState = (Math.imul(i + 1, 0x2545f491) ^ 0x5bd1e995) | 0;
      s.events.length = 0;
      openVault(s, 100);
      const g = s.events[0].n!;
      got[g] += 1;
      dry = g === 2 ? 0 : dry + 1;
      maxDry = Math.max(maxDry, dry);
      expect(s.vaultDry).toBe(dry);
    }
    expect(maxDry).toBe(VAULT.PITY - 1);
    const f = got.map((x) => x / 20000);
    expect(f[0]).toBeGreaterThan(0.45); // 천장이 통째를 당겨 온 몫만큼 한 줌 · 자루가 준다
    expect(f[1]).toBeGreaterThan(0.24);
    expect(f[2]).toBeGreaterThan(1 - VAULT.W[0] - VAULT.W[1]); // 천장 몫이 얹힌다
    expect(f[2]).toBeLessThan(0.2);
  });

  it('실제 판: 사람 대역 봇이 깨면 금고 하나에 vault 하나 · 저장 칸과 셈이 맞는다', () => {
    let opened = 0;
    let seen = 0;
    for (const seed of [1, 2, 3, 4]) {
      const s = makeState({ seed });
      s.lives = 99;
      const bot = humanBot(11, 10);
      let last: object | null = null;
      for (let t = 0; t < 60 * 60 * 6 && !s.over; t++) {
        if (s.stack && s.stack !== last) {
          last = s.stack;
          seen += s.stack.floors.filter((f) => f.vault).length;
        }
        advance(s, bot(s));
        for (const e of s.events) if (e.kind === 'vault') {
          opened += 1;
          expect([0, 1, 2]).toContain(e.n);
          expect(e.y).toBeGreaterThan(0);
        }
        s.events.length = 0;
      }
    }
    expect(seen).toBeGreaterThan(3);
    // 봇이 못 깨고 깔린 채 판이 끝난 건물이 있을 수 있다 — 연 수는 본 수를 넘지 않고 대부분이다
    expect(opened).toBeLessThanOrEqual(seen);
    expect(opened).toBeGreaterThanOrEqual(seen - 4);
  });

  it('필살로 건물째 날려도 금고가 열린다', () => {
    const s = makeState({ seed: 5 });
    s.drops = 50;
    let found = false;
    for (let i = 0; i < 400 && !found; i++) {
      s.drops += 1;
      spawnAct1Building(s);
      found = s.stack!.floors.some((f) => f.vault);
      if (!found) s.stack = null;
    }
    expect(found).toBe(true);
    s.stack!.y = 60; // 머리 위 가까이
    s.wazaGauge = 100;
    let n = 0;
    for (let t = 0; t < 600 && s.stack; t++) {
      advance(s, t === 0 ? { ...EMPTY_INPUT, special: true } : EMPTY_INPUT);
      n += s.events.filter((e) => e.kind === 'vault').length;
      s.events.length = 0;
    }
    expect(s.stack).toBe(null);
    expect(n).toBe(1);
  });
});

describe('금고 층 히트 확인', () => {
  it('맨 아래가 금고 층이면 타격음 위에 쇠 울림(hitBar)을 얹는다 · 열 때는 철컥 + 등급 소리', async () => {
    const { mapEvent } = await import('../src/audio/consume');
    const s = makeState({ seed: 1 });
    s.drops = 50;
    for (let i = 0; i < 400; i++) {
      s.drops += 1;
      spawnAct1Building(s);
      if (s.stack!.floors.some((f) => f.vault)) break;
    }
    const kinds = new Set<never>();
    expect(mapEvent({ kind: 'hit', mat: 'weak' }, s, kinds)).not.toContain('hitBar');
    s.stack!.floors = s.stack!.floors.filter((f) => f.vault);
    expect(mapEvent({ kind: 'hit', mat: 'hard' }, s, kinds)).toContain('hitBar');
    expect(mapEvent({ kind: 'vault', n: 0 }, s, kinds)).toEqual(['craneClunk', 'coin']);
    expect(mapEvent({ kind: 'vault', n: 2 }, s, kinds)).toEqual(['craneClunk', 'milestone']);
  });
});

describe('천장 표시', () => {
  it('pity는 천장 칸(vaultDry = PITY − 1)에서 굴림이 꽉 찬 금고가 아닐 때만 붙는다', () => {
    let forced = 0;
    for (let d = 0; d < 400; d++) for (const dry of [0, 5, VAULT.PITY - 1]) {
      const s = makeState({ seed: 3 });
      s.drops = d;
      s.vaultDry = dry;
      openVault(s, 100);
      const e = s.events.find((x) => x.kind === 'vault')!;
      if (e.pity) { expect(dry).toBe(VAULT.PITY - 1); expect(e.n).toBe(2); forced += 1; }
      if (dry === VAULT.PITY - 1) expect(e.n).toBe(2);
    }
    expect(forced).toBeGreaterThan(300); // 굴림 대박 8% — 400번 중 대부분은 천장이 낸다
    expect(forced).toBeLessThan(400);
  });
});

describe('구역 전환은 금고를 기다린다', () => {
  it('금고 낀 건물이 살아 있으면 점수가 구역 경계를 넘어도 전환하지 않고, 건물이 사라지면 전환한다', () => {
    const s = makeState({ seed: 5 });
    s.drops = ARCADE_VARY.CALM + 1;
    let found = false;
    for (let i = 0; i < 600 && !found; i++) { s.drops += 1; spawnAct1Building(s); found = s.stack!.floors.some((f) => f.vault); if (!found) s.stack = null; }
    expect(found).toBe(true);
    s.stack!.y = 900;
    s.score = Math.ceil(ACT1.UNLOCK_SCORE * ACT1.CHAPTER_BOUNDS[0]) + 1;
    s.events.length = 0;
    advance(s, EMPTY_INPUT);
    expect(s.events.map((e) => e.kind)).not.toContain('chapterUnlock');
    expect(s.stack?.floors.some((f) => f.vault)).toBe(true);
    s.stack = null; // 깨졌다 치고
    s.events.length = 0;
    advance(s, EMPTY_INPUT);
    expect(s.events.map((e) => e.kind)).toContain('chapterUnlock');
  });
});

describe('금고 이벤트는 그 건물의 구역을 싣는다(9판 검토)', () => {
  it('금고를 깨는 타격이 구역 경계를 넘겨 같은 틱에 구역이 바뀌어도 이벤트 구역은 옛 구역', async () => {
    const { makeStack, makeFloor } = await import('../src/core/building');
    const s = makeState({ seed: 5 });
    s.drops = ARCADE_VARY.CALM + 1;
    const hp = 1;
    s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('hard')], y: 20 });
    s.stack.floors[0] = { ...s.stack.floors[0], segs: [{ hp, maxHp: hp }], vault: true };
    s.score = Math.ceil(ACT1.UNLOCK_SCORE * ACT1.CHAPTER_BOUNDS[0]) - 1;
    let v: { theme?: string } | undefined;
    let ch = -1;
    for (let t = 0; t < 30 && !v; t++) {
      s.events.length = 0;
      advance(s, { ...EMPTY_INPUT, attack: t % 2 === 0 });
      v = s.events.find((e) => e.kind === 'vault');
      if (v) ch = s.chapter;
    }
    expect(v).toBeDefined();
    expect(ch).toBe(1); // 같은 틱에 서쪽 회랑 → 강턱 시장
    expect(v!.theme).toBe('europe');
  });
});

describe('금고 실적(9판)', () => {
  it('꽉 찬 금고 · 한 판 셋은 이벤트로 오르고, 한 판 셋은 판 시작에 0으로 돌아간다', async () => {
    const { applyMissionEvent, initAchieveProgress } = await import('../src/meta/missions');
    const daily = { key: 'x', items: [] } as never;
    const list = initAchieveProgress();
    const cnt = (id: string) => list.find((p) => p.id === id)!.count;
    applyMissionEvent(daily, list, { kind: 'vault', n: 0 });
    applyMissionEvent(daily, list, { kind: 'vault', n: 1 });
    expect(cnt('vault_big')).toBe(0);
    expect(cnt('vault_run3')).toBe(2);
    applyMissionEvent(daily, list, { kind: 'runStart' });
    expect(cnt('vault_run3')).toBe(0);
    applyMissionEvent(daily, list, { kind: 'vault', n: 2 });
    expect(cnt('vault_big')).toBe(1);
  });
});
