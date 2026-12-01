// 오늘의 현장 같은 날 다시 하기 — 실제 오늘 판을 봇으로 두 번 깨고 결과 보고서 모델(endView)까지(4판 3 통합 확인).
import { describe, expect, it } from 'vitest';
import { registerStage } from '../src/core/stage';
import { EMPTY_INPUT, type GameState } from '../src/core/types';
import { TODAY_EMPTY, claimToday, enterToday, settleToday, todayDef } from '../src/meta/today';
import { hasStamp, stampBits } from '../src/meta/stageRecord';
import { endView } from '../src/ui/stageLogic';
import { runStage, stageBot } from './stageBot';

const KEY = '2026-12-02';

describe('오늘의 현장 — 같은 날 다시 하기(봇 두 판 · 보고서 모델)', () => {
  it('첫 판은 첫 철거 · 둘째 판은 새로 찍힌 도장만 new · 느리면 새 기록 아님', () => {
    const t = enterToday({ ...TODAY_EMPTY }, KEY, 1);
    const def = todayDef(t)!;
    registerStage(def);
    const view = (r: ReturnType<typeof runStage>, news: ReturnType<typeof settleToday>['news'], rec: ReturnType<typeof settleToday>['rec']) => endView({
      kind: 'real', result: r.result, lifeLost: r.s.stage!.tally.lifeLost, finishSpecial: r.s.stage!.tally.finishSpecial,
      step: 0, total: 0, phase: r.s.stage!.phase, news, rec, nextId: null,
    });

    const a = runStage(def.id, 1);
    expect(a.result.cleared).toBe(true);
    const sa = settleToday(t, t.key, a.result, KEY);
    const va = view(a, sa.news, sa.rec);
    expect(va.firstClear).toBe(true);
    expect(va.newStamps).toBe(stampBits(a.result.stamps));
    expect(claimToday(t, t.key)).toBe(true);

    // 둘째 판: 처음 3초 손 놓고 시작 — 더 느리게 깬다
    const late = (s: GameState) => (s.tick < 180 ? EMPTY_INPUT : stageBot(s));
    const b = runStage(def.id, 1, { policy: late });
    expect(b.result.cleared).toBe(true);
    expect(b.result.ticks).toBeGreaterThan(a.result.ticks);
    const sb = settleToday(t, t.key, b.result, KEY);
    const vb = view(b, sb.news, sb.rec);
    expect(vb.firstClear).toBe(false);
    expect(vb.newBest).toBe(false);
    expect(vb.newStamps).toBe(stampBits(b.result.stamps) & ~stampBits(a.result.stamps)); // 앞 판에 찍힌 건 new 아님
    expect(t.best).toBe(a.result.ticks);
    expect(t.stamps).toBe(stampBits(a.result.stamps) | stampBits(b.result.stamps));
    expect(hasStamp(t.stamps, 'done')).toBe(true);
  });
});
