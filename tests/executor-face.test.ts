// 집행기 얼굴(12-27 사용자가 고른 3안) — 표정이 곧 신호다: 덮치기 전 부릅뜨고, 주저앉으면 풀리고, 부서지면 꺼진다.
import { beforeEach, describe, expect, it } from 'vitest';
import { BOSS, PALETTE, VIEW } from '../src/config';
import { initBoss } from '../src/core/boss';
import type { BossState } from '../src/core/types';
import { drawExecutor, resetBossFx, stepBossFx } from '../src/render/executor';

/** 노란 눈동자 반지름 · 밝은 쇠로 칠한 조각 수 · 모든 색 */
function look(o: Partial<BossState>): { eyes: number[]; teeth: number; colors: Set<string> } {
  const eyes: number[] = [], colors = new Set<string>();
  let teeth = 0, r = 0, arc = false;
  const ctx = new Proxy({
    beginPath: () => { arc = false; },
    arc: (_x: number, _y: number, rr: number) => { arc = true; r = rr; },
    fill(this: { fillStyle: string }) { colors.add(this.fillStyle); if (this.fillStyle === PALETTE.YELLOW) eyes.push(r); else if (!arc && this.fillStyle === '#D3D2CC') teeth++; },
  } as Record<string, unknown>, {
    get: (t, k: string) => t[k] ?? (() => undefined),
    set: (t, k: string, v) => { t[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  drawExecutor(ctx, { ...initBoss(), st: 'idle', stTick: 20, y: BOSS.HOVER_LOW, ...o }, VIEW.GROUND_Y);
  return { eyes, teeth, colors };
}

beforeEach(resetBossFx);

describe('집행기 표정', () => {
  it('덮치기 전엔 눈동자가 커지고, 주저앉으면 작아진다', () => {
    const [idle] = look({}).eyes, [glare] = look({ st: 'telegraph' }).eyes, [dizzy] = look({ st: 'stagger' }).eyes;
    expect(glare).toBeGreaterThan(idle);
    expect(dizzy).toBeLessThan(idle);
  });
  it('마지막 단계엔 한 눈만 남고, 부서지면 노랑이 하나도 없다', () => {
    expect(look({ tier: 1 }).eyes).toHaveLength(2);
    expect(look({ tier: 2 }).eyes).toHaveLength(1);
    for (const stTick of [0, 40, 120]) expect(look({ st: 'defeated', tier: 2, stTick }).colors).not.toContain(PALETTE.YELLOW);
  });
  it('단계가 오를 때마다 이가 빠진다', () => {
    const n = ([0, 1, 2] as const).map((tier) => look({ tier }).teeth);
    expect(n[1]).toBeLessThan(n[0]);
    expect(n[2]).toBeLessThan(n[1]);
  });
  it('콧김은 덮치기 전에만 나오고 새 판엔 남지 않는다', () => {
    const smoke = (o: Partial<BossState>): boolean => { resetBossFx(); for (let i = 0; i < 9; i++) { look(o); stepBossFx(); } return look(o).colors.has('#DCD8CD'); };
    expect(smoke({ st: 'telegraph', stTick: 4 })).toBe(true);
    expect(smoke({})).toBe(false);
  });
});
