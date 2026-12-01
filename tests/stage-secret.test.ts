// 특기 사항 도장은 실제로 닿는다 — 홈 지시서 쪽지가 도장 빈 판을 가리키므로(homeLogic nextGoal) 못 찍는 판이 있으면 쪽지가 거기 멈춘다.
// 봇 길이 있는 열을 박는다. 2-B 일곱 번(장치 시험만 landmark.test) · 3-1 셋 쌓기 · 3-B 기와 0 은 노린 봇이 아직 없다(docs/LOOP1.md §5).
import { describe, expect, it } from 'vitest';
import { EMPTY_INPUT, type GameState, type InputFrame } from '../src/core/types';
import { WAZA_GAUGE } from '../src/config';
import { runStage, stageBot } from './stageBot';

type P = (s: GameState) => InputFrame;
const base: P = (s) => stageBot(s);
const noGuard: P = (s) => ({ ...base(s), guard: false });
// 필살은 보스 체력이 문턱 아래일 때만 — 마지막 한 타를 필살로
const finisher: P = (s) => ((s.boss?.hp ?? 999) > 3 ? { ...base(s), special: false } : { ...base(s), attack: false, special: true });

// 3-2 넷 한 박 — 기와가 넷 모일 때까지 필살을 아꼈다가 한 번에
const quad: P = (s) => (s.entities.filter((e) => e.kind === 'rock' && !e.remnant).length >= 4 && s.wazaGauge >= WAZA_GAUGE.COST
  ? { ...EMPTY_INPUT, special: true } : { ...base(s), special: false });
// 4-1 공중 번개 — 번개가 300 아래로 오면 뛰어 공중에서 연타. 좁은 길이다(문턱 250 · 400 은 못 받음) — 번개 수치를 바꾸면 다시 잰다
const airBolt: P = (s) => {
  const bo = s.entities.find((e) => e.kind === 'bolt');
  if (bo && s.player.y <= 0 && bo.y < 300) return { ...EMPTY_INPUT, jump: true };
  if (bo && s.player.y > 0) return { ...EMPTY_INPUT, attack: true };
  return base(s);
};

const CASES: [string, P][] = [
  ['1-1', noGuard], ['1-2', noGuard], ['1-B', base], ['2-1', base], ['2-2', base], ['3-2', quad], ['4-1', airBolt], ['4-2', base], ['4-B', base], ['HQ', finisher],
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
