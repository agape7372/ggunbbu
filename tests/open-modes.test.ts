// 이번 출시에 여는 일감(content/open.ts) — 닫힌 일감에서만 되는 것이 할 일로 남지 않는다
import { afterEach, describe, expect, it } from 'vitest';
import { OPEN } from '../src/content/open';
import { homeFaces, homeFactsOf, openJobs, stepJob, toJob } from '../src/ui/homeLogic';
import { ACHIEVES, DAILY_POOL, defById, ensureDaily, initAchieveProgress, kstDateKey, pickDailyIds, shownAchieves } from '../src/meta/missions';
import { ROOKIE, TITLES, achieveLines, titleTotal } from '../src/meta/progress';
import { scoreWeaponsDue } from '../src/meta/economy';
import { LORE } from '../src/content/lore';
import { WEAPON_COPY } from '../src/content/world';
import { bookGroups } from '../src/ui/bookView';

const shut = { ...OPEN };
afterEach(() => { Object.assign(OPEN, shut); });
const now = Date.parse('2026-12-26T12:00:00Z');

describe('아케이드만 여는 출시', () => {
  it('홈: 일감은 아케이드 하나, 넘길 곳이 없고 닫힌 일감 저장은 아케이드로 온다', () => {
    expect(openJobs()).toEqual(['arcade']);
    expect([stepJob('arcade', 1), stepJob('arcade', -1)]).toEqual(['arcade', 'arcade']);
    for (const v of ['stage', 'ops', 'tokoton', 'event', 'butter']) expect(toJob(v)).toBe('arcade');
    const f = homeFaces('arcade', homeFactsOf({ act2Cleared: false, butterTierReached: 0, stages: {} }, 1, false));
    expect([f.jump?.label, f.guard?.label, f.attack?.label]).toEqual(['', '', '착수']);
  });

  it('일일 미션: 일 년을 뽑아도 닫힌 일감이 안 나오고 네 칸이 찬다', () => {
    for (let d = 0; d < 365; d++) {
      const ids = pickDailyIds(kstDateKey(now + d * 86_400_000), false);
      expect(ids).toHaveLength(4);
      expect(ids.filter((id) => DAILY_POOL.find((x) => x.id === id)?.mode)).toEqual([]);
    }
  });

  it('오늘 이미 뽑힌 닫힌 미션: 못 채웠으면 바꾸고, 채웠으면 받게 둔다', () => {
    const day = (count: number) => ({ dateKey: kstDateKey(now), items: [{ id: 'crate_1', count: 0, claimed: false }, { id: 'stage_clear', count, claimed: false }] });
    const swapped = ensureDaily(day(0), now);
    expect(swapped.items).toHaveLength(2);
    expect(swapped.items.some((p) => p.id === 'stage_clear')).toBe(false);
    const done = day(1);
    expect(ensureDaily(done, now)).toBe(done);
  });

  it('실적 · 칭호 · 신입 과제: 닫힌 것은 빠지고 이미 채운 것만 남는다', () => {
    const list = initAchieveProgress();
    expect(shownAchieves(list).some((d) => d.mode)).toBe(false);
    expect(achieveLines(list).map((l) => l.line)).not.toContain('지시서');
    expect(titleTotal(list)).toBe(TITLES.length); // 지시서 완수가 빠지고 신입 수료가 든다
    list.find((p) => p.id === 'ach_st1')!.count = 1;
    expect(achieveLines(list).find((l) => l.line === '지시서')).toMatchObject({ def: { id: 'ach_st1' }, total: 1 });
    expect(ROOKIE).toHaveLength(7);
    expect(ROOKIE.map((r) => r.title + r.desc).join()).not.toMatch(/지시서|야근|구역 작전/);
    for (const d of ACHIEVES) if (/지시서|오늘의 현장|야근|버터/.test(d.title + d.desc)) expect(d.mode, d.id).toBeTruthy();
    expect(defById('stage_clear')?.mode).toBe('stage');
  });

  it('막차 대검: 야근이 닫힌 동안은 집행기를 부수면 들어오고, 열리면 야근 기록으로만', () => {
    expect(scoreWeaponsDue([], 0, 0, false)).toEqual([]);
    expect(scoreWeaponsDue([], 0, 0, true)).toEqual(['lasttrain']);
    const how = () => bookGroups(new Set()).flatMap((g) => g.entries).find((e) => e.id === 'lasttrain')!.how;
    expect(how()).toBe('집행기 격파');
    OPEN.tokoton = true;
    expect(scoreWeaponsDue([], 0, 0, true)).toEqual([]);
    expect(how()).toBe('야근 100만 점');
  });

  it('무기 설명 · 도감 글에 닫힌 지시서가 안 나온다', () => {
    for (const c of Object.values(WEAPON_COPY)) expect(c.desc).not.toContain('지시서');
    for (const l of Object.values(LORE)) expect(l.use ?? '').not.toContain('지시서');
  });
});
