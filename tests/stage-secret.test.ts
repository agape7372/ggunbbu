// 특기 사항 도장은 실제로 닿는다 — 홈 지시서 쪽지가 도장 빈 판을 가리키므로(homeLogic nextGoal) 못 찍는 판이 있으면 쪽지가 거기 멈춘다.
// 봇 길이 있는 여덟만 박는다. 2-B 일곱 번 · 3-1 셋 쌓기 · 3-2 넷 한 박 · 3-B 기와 0 · 4-1 공중 번개는 노린 봇이 아직 없다(docs/LOOP1.md §5).
import { describe, expect, it } from 'vitest';
import type { GameState, InputFrame } from '../src/core/types';
import { runStage, stageBot } from './stageBot';

type P = (s: GameState) => InputFrame;
const base: P = (s) => stageBot(s);
const noGuard: P = (s) => ({ ...base(s), guard: false });
// 필살은 보스 체력이 문턱 아래일 때만 — 마지막 한 타를 필살로
const finisher: P = (s) => ((s.boss?.hp ?? 999) > 3 ? { ...base(s), special: false } : { ...base(s), attack: false, special: true });

const CASES: [string, P][] = [
  ['1-1', noGuard], ['1-2', noGuard], ['1-B', base], ['2-1', base], ['2-2', base], ['4-2', base], ['4-B', base], ['HQ', finisher],
];

describe('특기 사항 도장은 정규로 닿는다', () => {
  for (const [id, p] of CASES) {
    it(id, () => {
      const r = runStage(id, 1, { policy: p });
      expect(r.result.cleared, `${id} 깸`).toBe(true);
      expect(r.result.stamps.secret, `${id} 특기 사항`).toBe(true);
    });
  }
});
