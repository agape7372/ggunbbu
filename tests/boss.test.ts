// 보스 FSM: 티어 전이 50/150, 격파, 드론/대포는 본체 HP 미산입 [정본].
import { describe, it, expect } from 'vitest';
import { makeState, advance } from '../src/core/sim';
import { enterAct2Phase } from '../src/core/act2';
import { EMPTY_INPUT, type GameState } from '../src/core/types';
import { BOSS, SPECIAL, VIEW } from '../src/config';
import { initBoss, stepBoss, tryHitBoss, specialHitBoss } from '../src/core/boss';

function bossState(): GameState {
  const s = makeState({ seed: 777 });
  enterAct2Phase(s, 'moon');
  return s;
}

describe('집행기 보스', () => {
  it('등장은 타격/점수 없이 진행되고 빈손으로 저공 딜 창에 도착한다', () => {
    const s = bossState(); const b = s.boss!;
    for (let i = 0; i < BOSS.INTRO.TICKS; i++) {
      expect(tryHitBoss(s, -1000, 2000)).toBe(false);
      stepBoss(s);
    }
    expect(b.hp).toBe(230);
    expect(s.combo).toBe(0);
    expect(s.score).toBe(0);
    expect(s.entities).toHaveLength(0);
    expect(b.st).toBe('idle');
    expect(b.y).toBe(BOSS.HOVER_LOW);
    expect(b.hittable).toBe(true);
  });

  it('커진 그림이 기존 공격 거리까지 늘리지 않으며 밑면에 타격 이벤트를 낸다', () => {
    const s = bossState(); const b = s.boss!;
    b.st = 'idle'; b.hittable = true; b.y = 140;
    expect(tryHitBoss(s, 0, 75)).toBe(false);
    expect(tryHitBoss(s, 0, 76)).toBe(true);
    expect(b.hp).toBe(229);
    expect(s.events.filter(e => e.kind === 'bossHit')).toEqual([
      { kind: 'bossHit', y: 140 - BOSS.BODY_BOTTOM, n: 229 },
    ]);
  });
  it('진입 시 콤보 리셋 + HP 230', () => {
    const s = makeState();
    s.combo = 228;
    enterAct2Phase(s, 'moon');
    expect(s.combo).toBe(0);
    expect(s.boss!.hp).toBe(BOSS.HP);
  });

  it('누적 대미지 50/150에서 티어 전이 + 포효 무적', () => {
    const s = bossState();
    const b = s.boss!;
    b.st = 'idle'; // 단계는 다 내려온 뒤에만 넘어간다
    b.dmg = 50;
    advance(s, EMPTY_INPUT);
    expect(b.tier).toBe(1);
    expect(b.st).toBe('roar');
    expect(b.hittable).toBe(false);
    b.dmg = 150;
    // roar 종료까지 진행
    for (let i = 0; i < BOSS.ROAR_TICKS + 5; i++) advance(s, EMPTY_INPUT);
    expect(b.tier).toBe(2);
  });

  it('드론 격파는 본체 HP 미산입, 콤보/점수는 정상 [정본]', () => {
    const s = bossState();
    const b = s.boss!;
    const hp0 = b.hp;
    s.entities.push({ kind: 'rabbit', x: 180, y: 60, side: -1, hp: 1, fireTicks: 999, leaveTicks: -1 });
    // 플레이어 지상 공격으로 드론 타격
    for (let i = 0; i < 12 && s.entities.length > 0; i++) {
      advance(s, { ...EMPTY_INPUT, attack: i === 0 });
    }
    expect(s.entities.some((e) => e.kind === 'rabbit')).toBe(false);
    expect(s.combo).toBe(1);
    expect(b.hp).toBe(hp0); // 미산입
  });

  it('HP 0 → 격파 → 클리어', () => {
    const s = bossState();
    const b = s.boss!;
    b.hp = 1;
    b.dmg = 229;
    b.tier = 2; // 티어 자동전이 간섭 방지
    b.st = 'idle';
    b.hittable = true;
    b.y = BOSS.HOVER_LOW;
    const st = () => s.boss!.st;
    for (let i = 0; i < 15 && st() !== 'defeated'; i++) {
      advance(s, { ...EMPTY_INPUT, attack: i === 0 });
    }
    expect(st()).toBe('defeated');
    for (let i = 0; i < 250 && !s.over; i++) advance(s, EMPTY_INPUT);
    expect(s.over).toBe('cleared');
  });

  // ── 단일 레인 재해석 가드 ([정본] 수치는 유지, 레인 차원만 붕괴) ──
  function tier2(): GameState {
    const s = bossState();
    s.lives = 9999;              // 패턴 도달만 보는 구조 검증
    const b = s.boss!;
    b.dmg = 150; b.tier = 2; b.st = 'idle';
    return s;
  }

  it('대포 3문이 좌/중/우로 벌려 설치된다 (가운데만 직격)', () => {
    const s = tier2();
    const xs = new Set<number>();
    for (let i = 0; i < 60 * 300 && xs.size < 3; i++) {
      advance(s, { ...EMPTY_INPUT, attack: i % 6 === 0 });
      for (const e of s.entities) if (e.kind === 'cannon') xs.add(e.x);
      s.events.length = 0;
      if (s.over) break;
    }
    expect([...xs].sort((a, b) => a - b)).toEqual([...BOSS.CANNON.X]);
  }, 60_000);

  it('강화번개 9발 = 단일 레인 3연발 × 3웨이브 (큐 시차 0/+12/+24)', () => {
    const s = tier2();
    const cues = new Set<number>();
    for (let i = 0; i < 60 * 300 && cues.size < 3; i++) {
      advance(s, { ...EMPTY_INPUT, attack: i % 6 === 0 });
      const bolts = s.entities.filter((e) => e.kind === 'bolt');
      if (bolts.length >= 3) for (const b of bolts) if (b.kind === 'bolt') cues.add(b.cueTicks);
      s.events.length = 0;
      if (s.over) break;
    }
    const sorted = [...cues].sort((a, b) => a - b);
    expect(sorted.length).toBe(3);
    expect(sorted[2] - sorted[0]).toBe(24);
  }, 60_000);

  it('영거리 돌진은 점프로 회피 불가 [정본]', () => {
    const s = bossState();
    const b = s.boss!;
    b.pattern = 'pbCharge';
    b.st = 'charging';
    b.stTick = Math.floor(BOSS.PB_CHARGE.DASH / 2) - 1;
    b.hittable = true;
    b.y = 64;
    s.player.y = 140;
    s.player.vy = 0;
    s.player.pose = 'jump';
    const lives = s.lives;
    advance(s, EMPTY_INPUT);
    expect(s.lives).toBe(lives - 1);
  });

  it('영거리 돌진 예고 중 순간이동한다', () => {
    const s = bossState();
    const b = s.boss!;
    b.pattern = 'pbCharge';
    b.st = 'telegraph';
    b.stTick = 0;
    b.y = BOSS.HOVER_HIGH;
    advance(s, EMPTY_INPUT);
    expect(b.y).toBe(64);
  });

  it('대포 타격: HP가 줄고 콤보만 오르며 본체 HP는 그대로, 마지막 한 방이면 사라지고 격파 이벤트가 하나 난다', () => {
    const s = bossState(); const b = s.boss!;
    s.entities.push({ kind: 'cannon', lane: 0, x: 180, hp: BOSS.CANNON.HP, fireTicks: 999 });
    const lo = BOSS.CANNON.MUZZLE_Y - 10;
    const hi = BOSS.CANNON.MUZZLE_Y + 10;
    expect(tryHitBoss(s, lo, hi)).toBe(true);
    const cannon = s.entities[0];
    expect(cannon.kind === 'cannon' && cannon.hp).toBe(BOSS.CANNON.HP - 1);
    expect(s.combo).toBe(1);
    expect(b.hp).toBe(BOSS.HP);                       // 대포는 본체 HP 미산입 [정본]
    expect(s.events.filter((e) => e.kind === 'bossHit')).toEqual([{ kind: 'bossHit', y: BOSS.CANNON.MUZZLE_Y }]);

    s.events.length = 0;
    expect(tryHitBoss(s, lo, hi)).toBe(true);          // HP 1 → 0
    expect(s.entities.some((e) => e.kind === 'cannon')).toBe(false);
    expect(s.combo).toBe(2);
    expect(s.events.filter((e) => e.kind === 'bossHit')).toHaveLength(1);
    expect(b.hp).toBe(BOSS.HP);
  });

  it('포구 높이를 벗어난 타격은 대포에 안 닿는다', () => {
    const s = bossState();
    s.entities.push({ kind: 'cannon', lane: 0, x: 180, hp: BOSS.CANNON.HP, fireTicks: 999 });
    expect(tryHitBoss(s, 0, BOSS.CANNON.MUZZLE_Y - 11)).toBe(false);
    const cannon = s.entities[0];
    expect(cannon.kind === 'cannon' && cannon.hp).toBe(BOSS.CANNON.HP);
  });

  it('시드 결정론: 같은 시드 → 같은 패턴 선택', () => {
    const a = bossState();
    const b = bossState();
    for (let i = 0; i < 600; i++) { advance(a, EMPTY_INPUT); advance(b, EMPTY_INPUT); }
    expect(a.boss!.pattern).toBe(b.boss!.pattern);
    expect(a.rngState).toBe(b.rngState);
  });

  it('패턴 풀: 티어0엔 영거리 돌진이 직접 안 뽑히고, 티어1부터 시드 1~40 안에서 뽑힌다', () => {
    const picked = (tier: 0 | 1): Set<string> => {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const s = makeState({ seed });
        enterAct2Phase(s, 'moon');
        const b = s.boss!;
        b.tier = tier; b.dmg = tier === 1 ? BOSS.TIER1_DMG : 0;
        b.st = 'idle'; b.stTick = BOSS.RECOVER_TICKS; b.lastPattern = null;
        stepBoss(s);
        seen.add(b.pattern!);
      }
      return seen;
    };
    expect(picked(0).has('pbCharge')).toBe(false);
    expect(picked(1).has('pbCharge')).toBe(true);
  });

  it('등장하는 동안 쓴 필살도 헛되지 않다 — 체력은 바로 깎이고, 단계는 다 내려온 뒤에 넘어간다', () => {
    const s = bossState(); const b = s.boss!;
    stepBoss(s);
    specialHitBoss(s, BOSS.TIER1_DMG);
    expect(b.hp).toBe(BOSS.HP - BOSS.TIER1_DMG);
    while (b.st === 'enter') { expect(b.tier).toBe(0); stepBoss(s); }
    expect(b.st).toBe('idle');
    stepBoss(s);
    expect([b.st, b.tier]).toEqual(['roar', 1]);
  });

  it('필살기 대미지는 SPECIAL.MOON_DMG 한 곳에서 나온다', () => {
    const s = bossState(); const b = s.boss!;
    b.st = 'idle'; b.hittable = true;
    specialHitBoss(s);
    expect(b.hp).toBe(BOSS.HP - SPECIAL.MOON_DMG);
    expect(b.dmg).toBe(SPECIAL.MOON_DMG);
  });
});

describe('드론 총 · 대포', () => {
  const fight = (pattern: 'rabbits' | 'cannons', ticks: number) => {
    const s = makeState();
    enterAct2Phase(s, 'moon');
    s.boss = Object.assign(initBoss(), { st: 'attacking', pattern, stTick: 0, step: 0 });
    s.lives = 99;
    const out: { kind: string; x?: number; lane?: number }[] = [];
    for (let i = 0; i < ticks; i++) { advance(s, EMPTY_INPUT); out.push(...s.events); s.events = []; }
    return out;
  };
  it('쏘는 것은 총구에서 난다 — 쏜 틱에 졸라맨 발밑이 맞은 것처럼 튀지 않는다', () => {
    const ev = fight('rabbits', 40);
    const fire = ev.filter((e) => e.kind === 'shotFire');
    expect(fire.length).toBeGreaterThan(0);
    for (const e of fire) expect(Math.abs((e.x ?? VIEW.LANE_X[0]) - VIEW.LANE_X[0])).toBeGreaterThan(60);
    expect(ev.some((e) => e.kind === 'boltStrike')).toBe(false);
  });
  it('옆에 떨어진 대포탄은 떨어진 자리에서 튄다', () => {
    const hit = fight('cannons', 90).filter((e) => e.kind === 'boltStrike');
    expect(hit.length).toBeGreaterThan(0);
    expect(hit[0].x).toBe(BOSS.CANNON.X[0]);
  });
});
