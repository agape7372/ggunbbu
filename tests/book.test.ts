// 도감 칸 목록 — 묶음 · 가짐 · 번호 · 모은 수 (순수 함수만; 그리기는 화면 검수)
import { describe, expect, it } from 'vitest';
import { WEAPON_IDS } from '../src/meta/loadout';
import { bookCount, bookGroups, goalHtml, indexHtml } from '../src/ui/bookView';
import { FIRST_GIFT, REGULAR_STEPS, SKUS } from '../src/meta/catalog';
import { LOOK_EARNED } from '../src/meta/loadout';
import { ACHIEVES } from '../src/meta/missions';
import { SEASON_THEMES } from '../src/meta/season';
import { TITLES } from '../src/meta/progress';

const flat = (owned: ReadonlySet<string>) => bookGroups(owned).flatMap((g) => g.entries);

describe('도감', () => {
  it('기본 계정: 기본 소유와 보급품만 가진다', () => {
    const have = flat(new Set()).filter((e) => e.has).map((e) => e.key).sort();
    expect(have).toEqual([
      'blade:wire', 'body:ink', 'item:coffee', 'item:dust', 'item:gloves', 'item:hat',
      'letters:flyer', 'waza:tenchi', 'weapon:sword',
    ]);
  });

  it('모은 수 = 가진 칸 / 전체 칸, 산 것이 늘린다', () => {
    const base = bookCount(bookGroups(new Set()));
    expect(base.have).toBe(9);
    expect(base.total).toBe(110); // 12-18 레미콘 · 막차 한 칸씩 · 11-01 시간차 필살 넷 · (5) 철벽 뺌 · 11-02 메타 2차 칸 · 11-20 무기 다섯 → 맨홀 빼고 여섯 → 전설 넷 → 11-21 원소 대검 다섯 → 12-18 금고 문 넷 → 놋쇠 칼빛 → 점수 무기 셋(대검 칸 맨 뒤) → 12-22 딸려 온 것 열여섯
    const more = bookCount(bookGroups(new Set(['iron', 'ageba', 'mask'])));
    expect(more.have).toBe(12);
    expect(more.total).toBe(110);
  });

  it('금고 문 넷은 딸려 온 것 · 구역 명물 바로 앞 묶음이고, 그 구역 금고를 열어야 찍힌다(12-18 · 놋쇠 칼빛 한 칸 · 점수 무기 다섯 칸 밀림)', () => {
    const g = bookGroups(new Set(['vault:asia']));
    const v = g[g.length - 3];
    expect(v.id).toBe('vault');
    expect(v.entries.map((e) => e.id)).toEqual(['europe', 'asia', 'eastasia', 'modern']);
    expect(v.entries.map((e) => e.has)).toEqual([false, true, false, false]);
    expect(v.entries[0].no).toBe(75);
    expect(g[g.length - 4].entries.at(-1)!.no).toBe(74);
  });

  it('딸려 온 것 스물넷은 금고 문 다음, 구역 명물 여덟은 맨 뒤다 — 앞 칸 번호가 안 밀린다(12-22)', () => {
    const g = bookGroups(new Set(['guest:cat', 'sight:wind']));
    const last = g[g.length - 1];
    expect([last.id, last.entries[0].no, last.entries.filter((e) => e.has).map((e) => e.id)]).toEqual(['sight', 103, ['wind']]);
    const v = g[g.length - 2];
    expect(v.id).toBe('guest');
    expect(v.entries[0].no).toBe(79);
    expect(v.entries.filter((e) => e.has).map((e) => e.id)).toEqual(['cat']);
  });

  it('모든 무기 id가 한 번씩, 상점 순서대로', () => {
    const ids = flat(new Set()).filter((e) => e.slot === 'weapon').map((e) => e.id);
    expect(ids).toEqual([...WEAPON_IDS]);
  });

  it('번호는 1부터 묶음을 넘어 이어지고 키는 겹치지 않는다', () => {
    const all = flat(new Set());
    expect(all.map((e) => e.no)).toEqual(all.map((_, i) => i + 1));
    expect(new Set(all.map((e) => e.key)).size).toBe(all.length);
  });

  it('가면 목록이 오면 가면마다 칸 하나, 모두 가진 것', () => {
    const g = bookGroups(new Set(), [{ id: 'a', name: '가', art: 'x' }, { id: 'b', name: '나', art: 'y' }]);
    const masks = g.find((x) => x.id === 'mask')!.entries;
    expect(masks.map((e) => e.key)).toEqual(['mask:a', 'mask:b']);
    expect(masks.every((e) => e.has)).toBe(true);
  });

  it('보상 눈금 숫자는 서로 안 붙고, 다음 보상 숫자는 늘 보인다', () => {
    for (const total of [68, 106, 200]) {
      for (const have of [0, 9, 15, 24, 39, 45, 46]) {
        const shown = [...goalHtml(have, total).matchAll(/left:([\d.]+)%"><b>(\d+)</g)].map((m) => [+m[1], +m[2]]);
        shown.slice(1).forEach(([x], i) => expect(x - shown[i][0]).toBeGreaterThanOrEqual(7));
        const next = ACHIEVES.filter((d) => d.stat === 'book').find((d) => d.goal > have);
        if (next) expect(shown.map(([, g]) => g)).toContain(next.goal);
      }
    }
  });

  it('묶음 바로 가기는 겹치지 않고, 칸 수를 더하면 도감 전체다', () => {
    const groups = bookGroups(new Set());
    const chips = [...indexHtml(groups).matchAll(/data-bk-go="([^"]+)">[^<]+<small>(\d+)\/(\d+)</g)];
    const names = chips.map((m) => m[1]);
    expect(new Set(names).size).toBe(names.length);
    const sum = (i: number): number => chips.reduce((n, m) => n + Number(m[i]), 0);
    expect({ have: sum(2), total: sum(3) }).toEqual(bookCount(groups));
  });

  it('46칸 뒤에도 보상이 이어지고, 마지막 문턱은 결제 없이 채울 수 있다', () => {
    const after = ACHIEVES.filter((d) => d.stat === 'book' && d.goal > 46);
    expect(after.map((d) => d.goal)).toEqual([60, 80, 95]);
    expect(after.every((d) => d.rewardDust === 0 && d.rewardOrbit <= 300), '먼지는 유료 상품이라 더 뿌리지 않는다').toBe(true);
    const paidOnly = new Set([...SKUS.flatMap((s) => s.owns ?? []), ...FIRST_GIFT.owns, ...REGULAR_STEPS.flatMap((r) => r.reward.owns ?? []), ...SEASON_THEMES.flatMap((t) => [t.body, t.blade])].filter((id) => LOOK_EARNED[id]));
    expect(paidOnly.size).toBeGreaterThan(0);
    expect(Math.max(...after.map((d) => d.goal))).toBeLessThanOrEqual(bookCount(bookGroups(new Set())).total - paidOnly.size);
  });

  it('46칸 · 전체 68면 완성 표시가 아니다', () => {
    const bk = ACHIEVES.find((d) => d.id === 'ach_bk46')!;
    expect(bk.goal).toBe(46);
    expect(bk.desc).toBe('마흔여섯 칸을 채웠다.');
    expect(TITLES.find((t) => t.id === 'ach_bk46')!.name).toBe('대수집가');
    expect(goalHtml(46, 68)).toContain('다음 보상 · 60칸');
    const short = goalHtml(95, 117); // 보상은 다 받았고 칸은 남았다
    expect(short).not.toContain('도감 완성');
    expect(short).toContain('남은 칸');
    expect(short).toMatch(/<b>22</);
    expect(goalHtml(132, 132)).toContain('도감 완성');
  });
});
