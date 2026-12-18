import { describe, it, expect } from 'vitest';
import { makeState, advance } from '../src/core/sim';
import { EMPTY_INPUT, type InputFrame } from '../src/core/types';
import { PLAYER } from '../src/config';

// 9판(12-18) 입력 버퍼링 — 공중에서 누른 점프는 착지까지 PLAYER.LAND_JUMP_BUFFER 틱 기다린다.
// 전엔 3틱 버퍼가 착지 전에 감쇠해 실효 2틱(33ms) 안에 눌러야 다시 뛰었다.
const inp = (o: Partial<InputFrame> = {}): InputFrame => ({ ...EMPTY_INPUT, ...o });

/** 한 번 뛰고, 착지 k틱 전에 점프를 한 틱 누른다. 착지 뒤 3틱 안에 다시 떴나 */
function rejumpsWhenPressed(k: number): boolean {
  const s = makeState();
  s.stackSpawnCd = 100000;
  advance(s, inp({ jump: true }));
  // 체공 틱을 먼저 잰다(같은 궤적)
  const probe = makeState();
  probe.stackSpawnCd = 100000;
  advance(probe, inp({ jump: true }));
  let air = 0;
  while (probe.player.y > 0 && air < 600) { advance(probe, inp()); air += 1; }
  for (let i = 0; i < air - k; i++) advance(s, inp());
  expect(s.player.y).toBeGreaterThan(0); // 아직 공중
  advance(s, inp({ jump: true }));
  for (let i = 0; i < k + 3; i++) {
    advance(s, inp());
    if (s.player.vy > 0 && s.player.y > 0 && i >= k - 1) return true;
  }
  return false;
}

describe('착지 직전 점프 선입력', () => {
  it('착지 1 ~ 8틱(133ms) 전에 누른 점프는 착지하자마자 나간다', () => {
    for (let k = 1; k <= 8; k++) expect(rejumpsWhenPressed(k), `k=${k}`).toBe(true);
  });
  it('너무 일찍(버퍼보다 앞) 누른 점프는 사라진다 — 공중에서 아무 때나 누른 게 나중에 튀어나오지 않는다', () => {
    expect(rejumpsWhenPressed(PLAYER.LAND_JUMP_BUFFER + 4)).toBe(false);
  });
  it('땅에서 누른 점프는 옛 버퍼 그대로(3틱)', () => {
    const s = makeState();
    s.stackSpawnCd = 100000;
    advance(s, inp({ jump: true }));
    expect(s.player.y).toBeGreaterThan(0);
  });
});
