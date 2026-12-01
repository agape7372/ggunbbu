// 특기 사항 도장은 실제로 닿는다 — 홈 지시서 쪽지가 도장 빈 판을 가리키므로(homeLogic nextGoal) 못 찍는 판이 있으면 쪽지가 거기 멈춘다.
// 열셋 모두 봇 길이 있다.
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

// 3-1 셋 쌓기 — 기와를 가드로 받아 더미 셋을 쌓고(땅에서 친 공격은 더미가 먼저 받는다 · sim.ts 우선순위), 더미는 필살로 치운다
const pile3: P = (() => {
  let got = false;
  return (s: GameState) => {
    if (s.tick === 0) got = false;
    if (s.groundRocks >= 3) got = true;
    if (!got && s.entities.some((e) => e.kind === 'rock' && !e.remnant) && s.player.pose !== 'pinned') return { ...EMPTY_INPUT, guard: true };
    if (s.groundRocks > 0 && s.wazaGauge >= WAZA_GAUGE.COST && s.player.pose !== 'special') return { ...EMPTY_INPUT, special: true };
    return base(s);
  };
})();

// 2-B 일곱 번 — 좌판을 공중에서 가드로 받는다(땅 가드는 날숨에 역풍이 탑으로 날려 셈이 끊긴다). 일곱을 넘기면 기본 봇
const stall7: P = (s) => {
  const lm = s.lm;
  const st = s.stack;
  if (lm?.id !== 'wind' || lm.st !== 'play' || !st || lm.k >= 7) return base(s);
  if (s.player.y <= 0 && st.vy < 0 && st.y < 200 && s.player.pose !== 'pinned') return { ...EMPTY_INPUT, jump: true };
  if (s.player.y > 0 && st.y - s.player.y < 90) return { ...EMPTY_INPUT, guard: true };
  return EMPTY_INPUT;
};

// 3-B 기와 0 — 기와가 발 위 100 안으로 내려오면 땅에서 벤다(128에서 휘두르면 놓친다 · 12-01 잼). 기와가 없을 때만 탑을 친다
const tileZero: P = (s) => {
  if (s.entities.some((e) => e.kind === 'rock' && !e.remnant)) {
    const near = s.entities.some((e) => e.kind === 'rock' && !e.remnant && e.y <= s.player.y + 100);
    return near && s.tick % 2 === 0 ? { ...EMPTY_INPUT, attack: true } : EMPTY_INPUT;
  }
  return base(s);
};

const CASES: [string, P][] = [
  ['1-1', noGuard], ['1-2', noGuard], ['1-B', base], ['2-1', base], ['2-2', base], ['2-B', stall7], ['3-1', pile3], ['3-2', quad], ['3-B', tileZero], ['4-1', airBolt], ['4-2', base], ['4-B', base], ['HQ', finisher],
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
