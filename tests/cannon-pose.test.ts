// 대포 몸 박자(loop6 가4) — 렌더가 엔티티 칸(fireTicks)만 읽고 솟음 · 반동 · 접힘을 낸다
import { describe, expect, it } from 'vitest';
import { BOSS } from '../src/config';
import { CANNON_POSE, cannonPose } from '../src/render/sprites';

// core 한 생애: 생긴 틱에 바로 한 번 줄어 AIM_TELE − 1로 처음 보이고, 0에 쏘고, GONE(−30)에 지워진다(boss.ts stepCannons)
const life = Array.from({ length: BOSS.CANNON.AIM_TELE - CANNON_POSE.GONE - 1 }, (_, i) => BOSS.CANNON.AIM_TELE - 1 - i);
const first = life[0];
const pose = (ft: number, fired = ft <= 0) => cannonPose(first - ft, ft, fired);

describe('대포 몸 박자', () => {
  it('처음 보인 프레임부터 그려지고 반동이 없다 — 포구는 판정 높이 그대로', () => {
    const p = pose(first);
    expect(p.open).toBeGreaterThan(0);
    expect(p.kick).toBe(0);
  });

  it('솟음 6틱 안에 다 피고 쏘기 전까지 줄지 않는다', () => {
    const opens = life.filter((t) => t > 0).map((t) => pose(t).open);
    expect(opens[CANNON_POSE.RISE - 1]).toBe(1);
    for (let i = 1; i < opens.length; i++) expect(opens[i]).toBeGreaterThanOrEqual(opens[i - 1]);
  });

  it('쏘는 틱(0)에 8px 물러나고 slow-out으로 되돌아온다', () => {
    expect(pose(0).kick).toBe(CANNON_POSE.KICK);
    const ks = life.filter((t) => t <= 0).map((t) => pose(t).kick);
    for (let i = 1; i < ks.length; i++) expect(ks[i]).toBeLessThanOrEqual(ks[i - 1]);
    expect(ks[0] - ks[1]).toBeGreaterThan(ks[5] - ks[6]); // 처음이 빠르다
    expect(pose(-CANNON_POSE.KICK_T).kick).toBe(0);
  });

  it('포효로 쏘지 않고 −1로 건너뛴 대포는 물러나지 않는다', () => {
    expect(cannonPose(10, -1, false).kick).toBe(0);
  });

  it('마지막으로 보이는 틱(−29)에 다 접혀 core가 지울 때 튀지 않는다', () => {
    expect(pose(CANNON_POSE.GONE + 1).open).toBe(0);
    expect(pose(CANNON_POSE.GONE + CANNON_POSE.FOLD + 1).open).toBe(1);
    const fold = life.filter((t) => t <= CANNON_POSE.GONE + CANNON_POSE.FOLD + 1).map((t) => pose(t).open);
    for (let i = 1; i < fold.length; i++) expect(fold[i]).toBeLessThan(fold[i - 1]);
  });
});
