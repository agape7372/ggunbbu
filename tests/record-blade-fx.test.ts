// 기록 대검 이펙트의 약속 — 기우는 쪽 번갈기 · 필살 넘김 그림이 있으면 코드 소품을 겹치지 않기 · 반 세기 타격은 가볍게
import { beforeEach, describe, expect, it, vi } from 'vitest';

const flip = vi.hoisted(() => ({ ready: new Set<string>() }));
vi.mock('../src/render/flipFx', async (load) => ({ ...(await load<object>()), flipReady: (k: string) => flip.ready.has(k) }));

import { bladeReact, leanSide, pool, resetBladeFx, updateBladeFx, weaponAlong, weaponBloom } from '../src/render/bladeFx';
import { makeState } from '../src/core/sim';
import type { GameState, JuiceEvent, WeaponId } from '../src/core/types';
import { achieveList, goalHtml } from '../src/ui/html';

const RECORD: WeaponId[] = ['chain', 'safe', 'swallow', 'mixer', 'lasttrain'];
const alive = (): number => pool.filter((p) => p.alive).length;
const state = (w: WeaponId): GameState => {
  const s = makeState();
  s.weapon = w;
  s.player.pose = 'attack';
  return s;
};

beforeEach(() => { flip.ready.clear(); resetBladeFx(); });

describe('기록 대검 타격', () => {
  it('타격과 층 깨기마다 기우는 쪽이 바뀌고, 두 번 깎은 겹은 같은 쪽이다', () => {
    const s = state('chain');
    const seen: number[] = [];
    for (const kind of ['hit', 'floorCollapse', 'hit'] as const) {
      bladeReact(s, { kind, combo: 1, cut2: kind === 'hit' } as JuiceEvent);
      seen.push(leanSide());
      for (let i = 0; i < 4; i++) updateBladeFx(1 / 60); // 겹은 2틱 뒤에 나온다
      expect(leanSide()).toBe(seen[seen.length - 1]);
    }
    expect(seen[1]).toBe(-seen[0]);
    expect(seen[2]).toBe(seen[0]);
  });
});

describe('필살 넘김 그림', () => {
  it('그림이 실렸으면 번짐 · 마무리 조각이 0, 못 불러왔으면 대신 그린다', () => {
    for (const w of RECORD) {
      const fire = (): number => {
        resetBladeFx();
        weaponAlong(w, [100, 500, 200, 100], 1, 0.2);
        weaponBloom(w, 180, 400, -Math.PI / 2, 1);
        updateBladeFx(1 / 60);
        return alive();
      };
      expect(fire(), w).toBeGreaterThan(0);
      flip.ready.add(`${w}-special`);
      expect(fire(), w).toBe(0);
    }
  });
});

it('목표 줄의 가운뎃점은 앞말에 붙고 글은 그대로 이스케이프된다', () => {
  expect(goalHtml('신입 과제 받기 · 무기 <한> 자루')).toBe('신입 과제 받기&nbsp;· 무기 &lt;한&gt; 자루');
});

it('실적 이름은 이름 안에서 줄이 끊기지 않고, 셋부터는 수만 적는다', () => {
  expect(goalHtml(achieveList(['금고 10개', '꽉 찬 금고']))).toBe('금고\u00a010개&nbsp;· 꽉\u00a0찬\u00a0금고');
  expect(achieveList(['가', '나', '다', '라'])).toBe('가 · 나 외 2개');
});
