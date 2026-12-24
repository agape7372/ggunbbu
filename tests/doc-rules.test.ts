// 문서에만 있던 규칙들(2026-12-24 지침 감사). 정적 가드는 invariants-static, 두 곳에 적힌 값은 release-pairs가 본다
import { afterEach, describe, expect, it } from 'vitest';
import { PERK, SAVE_KEY, WEAPON } from '../src/config';
import { STAGES } from '../src/core/stages';
import { ACHIEVES } from '../src/meta/missions';
import { syncAchieves, type Facts } from '../src/meta/progress';
import { drawScreenOverlay, inkFrame, resetScreenFx, startImpact, stepScreenFx } from '../src/render/screenfx';
import { makeState } from '../src/core/sim';
import { WEAPON_IDS } from '../src/meta/loadout';
import { moveBody, slashOf } from '../src/render/moveBody';
import { loadSave } from '../src/storage';

afterEach(() => { delete (globalThis as Record<string, unknown>).localStorage; });

describe('문서 → 시험', () => {
  it('전화면 반전은 1초에 3번을 넘지 않는다(광과민)', () => {
    let inverted = false;
    // 반전은 'difference'로 필드를 덮는 순간에만 보인다. 나머지 그리기는 버린다
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => undefined),
      set: (_t, k, v) => { if (k === 'globalCompositeOperation' && v === 'difference') inverted = true; return true; },
    }) as unknown as CanvasRenderingContext2D;
    // 필살 · 완파(보스 격파) 두 길을 매 틱 청해도
    for (const ask of [() => inkFrame(2), () => startImpact(180, 200, true)]) {
      resetScreenFx();
      let seen = 0;
      let was = false;
      for (let t = 0; t < 60; t++) {
        ask();
        inverted = false;
        drawScreenOverlay(ctx);
        if (inverted && !was) seen += 1;
        was = inverted;
        stepScreenFx();
      }
      expect(seen).toBeGreaterThan(0);
      expect(seen).toBeLessThanOrEqual(3);
    }
    resetScreenFx();
  });

  it('칼이 닿는 틱엔 모든 무기의 칼끝이 머리 위에 있다', () => {
    const low: string[] = [];
    for (const w of WEAPON_IDS) {
      const s = makeState();
      s.weapon = w;
      moveBody(s);
      for (const swing of ['a', 'b']) {
        s.player.pose = 'attack';
        s.player.poseTick = 0;
        s.tick += 1;
        moveBody(s);
        s.player.poseTick = 1;
        s.tick += 1;
        const head = moveBody(s)!.head[1];
        if (!(slashOf(w)[1] < head)) low.push(`${w} ${swing}`);
      }
    }
    expect(low, '건물은 위에서 떨어진다. 앞을 찌르는 베기는 반려된 판이다').toEqual([]);
  });

  it('현장 조건은 점수 · 목숨을 주지 않고, 무기는 안전모를 되풀이해 주지 않는다', () => {
    expect(Object.values(PERK).flatMap((p) => Object.keys(p)).filter((k) => /score|life|lives/i.test(k))).toEqual([]);
    expect(Object.values(WEAPON).flatMap((w) => Object.keys(w)).filter((k) => k !== 'lastLifeGauge' && /hat|life|lives|score/i.test(k)), '「콤보 30마다는 너무 무한목숨인데」').toEqual([]);
    for (const w of Object.values(WEAPON)) if (w.pinSaveEvery) expect(w.pinSaveEvery).toBeGreaterThanOrEqual(25);
  });

  it('현장 대본: 첫 걸음은 기믹 없는 건물, 약층만 4층 이상인 건물엔 기와(+R)가 같이 안 온다', () => {
    for (const d of STAGES.filter((s) => s.script)) {
      expect(d.script.split(/\s+/)[0], d.id).toMatch(/^[a-z]+$/);
      expect(d.script.split(/\s+/).filter((t) => /^>?w{4,}[!~]*\+R/.test(t)), `${d.id}: 띄운 채 공중에서 끝없이 이어 쳐 시간이 다 간다`).toEqual([]);
    }
  });

  it('저장에 끝없는 수가 적혀 있어도 재화는 유한하다', () => {
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => (k === SAVE_KEY ? '{"v":1,"dust":1e999,"orbit":1e999}' : null), setItem: () => {}, removeItem: () => {},
    };
    const s = loadSave();
    expect([s.dust, s.orbit].every((n) => Number.isFinite(n) && n >= 0)).toBe(true);
  });

  it('받은 실적은 기록이 줄어도 다시 열리지 않는다', () => {
    const d = ACHIEVES.find((a) => a.stat)!;
    const list = [{ id: d.id, count: d.goal, claimed: true }];
    const zero = new Proxy({}, { get: () => 0 }) as Facts;
    const full = new Proxy({}, { get: () => 1e9 }) as Facts;
    expect(syncAchieves(list, zero)).toHaveLength(0);
    expect(syncAchieves(list, full)).toHaveLength(0);
    expect(list[0].claimed).toBe(true);
  });
});
