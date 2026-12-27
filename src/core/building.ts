// FallingStack 생성·물리·타격·붕괴 규칙.
// 층은 세그먼트 1개다(레인 분할 폐기) — HP 0이면 층 전체 붕괴.
// ★09-05 정정: 근거는 "원작에 좌우 이동이 없다"가 아니었다. 단일 레인은 세로 360폭에서
// 모바일 조작성을 위해 고른 것이다(사용자 확정, 불변). 원작은 3레인 + 좌우 대시가 있다 —
// docs/ORIGINAL_BENCHMARK_2026-08-30.md §5-B.

import type { FallingStack, Floor, GameState, Lane, Material, Theme } from './types';
import { ACT1, MAT_HP, SIGHT, STACK, STAGE, VIEW, WEAPON, WELD } from '../config';

// M11 단일 레인 전환 후 "층 공유 HP 풀" 특례는 세그먼트 1개로 자동 성립 —
// sharedHp 파라미터는 무효 사문이라 08-30 제거했다 (audit ③-8).
export function makeFloor(mat: Material): Floor {
  const hp = MAT_HP[mat];
  return {
    segs: [{ hp, maxHp: hp }],
    mat,
    h: VIEW.FLOOR_H,
  };
}

/** 용접한 층 — 베면 여덟 대, 가드로 받으면 갈라진다(12판) */
export function makeWeldFloor(): Floor {
  return { ...makeFloor('hard'), segs: [{ hp: WELD.HP, maxHp: WELD.HP }], weld: 1 };
}

export interface StackOpts {
  variant: FallingStack['variant'];
  theme: Theme;
  floors: Floor[];
  specialImmune?: boolean;
  y?: number;
  vy?: number;
}

export function makeStack(o: StackOpts): FallingStack {
  return {
    kind: 'stack',
    variant: o.variant,
    theme: o.theme,
    floors: o.floors,
    y: o.y ?? STACK.SPAWN_Y,
    vy: o.vy ?? 0,
    specialImmune: o.specialImmune ?? false,
    resting: false,
    totalFloors: o.floors.length,
  };
}

/** 1막 · 토코톤(구역 작전 포함) — 대미지 · 낙하를 바꾸는 무기 칸(서리 fallMul · 원소 대검 넷)이 먹는 판. 2막 · 지시서 · 튜토리얼 · 버터바는 아니다 */
export const arcadeRule = (s: GameState): boolean => s.mode === 'act1' || s.mode === 'tokoton';

/** 구역 명물이 끝났고 다음 구역(2막)으로 넘어가기를 기다리는 틈 — 새 건물도 위험물도 안 낸다 */
export const sightOver = (s: GameState): boolean => s.mode === 'act1' && s.sights !== null && s.sights > s.chapter && !s.stack;

/** 숨 고르기 — 목숨을 잃은 직후엔 천천히 떨어지다 제 빠르기로 돌아온다(0~1, 진행 p에 곱한다) */
export function breath(s: GameState): number {
  const t = (s.tick - s.lostAt) / ACT1.BREATH.TICKS;
  return t < 1 ? ACT1.BREATH.FROM + (1 - ACT1.BREATH.FROM) * Math.max(0, t) : 1;
}

/** 페이즈별 낙하 물리 파라미터 */
export function stackPhysics(s: GameState): { g: number; vterm: number } {
  if (s.mode === 'bonus') return { g: STACK.BUTTER_G, vterm: STACK.BUTTER_VTERM };
  if (s.mode === 'stage' && s.stage) return { g: s.stage.fallG, vterm: s.stage.fallV };
  if (s.mode === 'act2') {
    if (s.act2Phase === 'cathedral') {
      const k = 0.4 + 0.6 * breath(s); // 여기도 숨을 고른다 — 한 번 깔리면 셋을 내리 잃었다
      return { g: STACK.CATHEDRAL_G * k, vterm: STACK.CATHEDRAL_VTERM * k };
    }
    if (s.act2Phase === 'tower') return { g: STACK.TOWER_G, vterm: STACK.TOWER_VTERM };
  }
  // act1 / tokoton: p로 보간 (tokoton은 p∈[1,2] 구간 연장).
  // 아케이드 변종(stack.vary): 빠른 낙하 = 한 단계(STAGE.FAST_SPEED_ADD) 앞의 p · 성급 급락 = fall 배율(지시서 stage.ts와 같은 셈)
  const v = s.stack?.vary;
  const p0 = s.mode === 'act1' && s.gimmick === 'none' ? Math.min(s.p, ACT1.FALL_CAP_P) * breath(s) : s.p;
  const p = v?.fast ? p0 + STAGE.FAST_SPEED_ADD : p0;
  // 서리 대검 fallMul: 1막 · 토코톤(구역 작전은 1막)만. 튜토리얼 · 2막 · 지시서 · 버터바는 위에서 갈렸거나 여기서 뺀다
  const fm = arcadeRule(s) ? WEAPON[s.weapon].fallMul ?? 1 : 1;
  const m = (v ? v.fall : 1) * (s.stack?.sight ? SIGHT.FALL : 1) * fm;
  if (p <= 1) {
    const g = STACK.ACT1_G[0] + (STACK.ACT1_G[1] - STACK.ACT1_G[0]) * p;
    // arcade (no gimmick) = ACT1.VTERM_EXP; ops (gimmick) and tokoton keep the p^0.7 curve (op grades, tokoton measures)
    const vterm = STACK.ACT1_VTERM[0] + (STACK.ACT1_VTERM[1] - STACK.ACT1_VTERM[0]) * Math.pow(p, s.mode === 'act1' && s.gimmick === 'none' ? ACT1.VTERM_EXP : 0.7);
    return { g: g * m, vterm: vterm * m };
  }
  const q = Math.min(p - 1, 1);
  const g = STACK.ACT1_G[1] + (STACK.TOKOTON_G_MAX - STACK.ACT1_G[1]) * q;
  const vterm = STACK.ACT1_VTERM[1] + (STACK.TOKOTON_VTERM_MAX - STACK.ACT1_VTERM[1]) * q;
  return { g: g * m, vterm: vterm * m };
}

/** 스택 1틱 물리. 접지 여부 반환(이번 틱에 지면 도달) */
export function stepStack(stack: FallingStack, g: number, vterm: number, dt: number): boolean {
  if (stack.resting) return false;
  stack.vy -= g * dt;
  if (stack.vy < -vterm) stack.vy = -vterm;
  stack.y += stack.vy * dt;
  if (stack.y <= 0 && stack.vy < 0) {
    stack.y = 0;
    return true;
  }
  return false;
}

/** 층 i의 수직 범위 [bottom, top] (물리 좌표) */
export function floorSpan(stack: FallingStack, i: number): [number, number] {
  let bottom = stack.y;
  for (let k = 0; k < i; k++) bottom += stack.floors[k].h;
  return [bottom, bottom + stack.floors[i].h];
}

/** 층 가운데 고도(물리 좌표) */
export function floorMidY(stack: FallingStack, floor: Floor): number {
  const [bottom, top] = floorSpan(stack, stack.floors.indexOf(floor));
  return (bottom + top) / 2;
}

/**
 * 히트박스 [lo, hi]와 겹치는 가장 낮은 층에 dmg.
 * 반환: 'miss' | 'hit' | 'collapse'
 */
export function damageStack(
  stack: FallingStack, lane: Lane, lo: number, hi: number, dmg: number,
): 'miss' | 'hit' | 'collapse' {
  for (let i = 0; i < stack.floors.length; i++) {
    const [b, t] = floorSpan(stack, i);
    if (t < lo) continue;
    if (b > hi) return 'miss';
    const f = stack.floors[i];
    void lane; // 단일 레인 — 세그먼트는 항상 1개
    if (f.mat === 'bell') return 'hit'; // 종은 안 베인다 — 맞은 것(깡)이지 깎인 게 아니다
    f.segs[0].hp -= dmg;
    if (f.segs[0].hp <= 0) {
      stack.floors.splice(i, 1);
      return 'collapse';
    }
    return 'hit';
  }
  return 'miss';
}
