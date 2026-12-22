// 오늘의 현장 묶음(src/core/todaySites.ts · 정본 docs/TODAY_SITE.md) — 대본 규칙 · 등록 · 기한 · 전임자.
import { describe, it, expect } from 'vitest';
import { parseScript } from '../src/core/script';
import { STAGES } from '../src/core/stages';
import { registerStage, stageDef } from '../src/core/stage';
import { TODAY_POOL, type TodayTier } from '../src/core/todaySites';
import { runStage, expertBot } from './stageBot';

const TIERS: TodayTier[] = [1, 2, 3, 4];
const ALL = TIERS.flatMap((t) => TODAY_POOL[t].map((d) => ({ t, d })));
/** 지역 r(1~4)의 정적 대본 토큰 — 오늘의 현장은 깬 지역 것만 쓴다 */
const tokensUpTo = (t: number) => new Set(STAGES.filter((d) => d.region < t && !d.boss).flatMap((d) => d.script.split(' ')));
const gimmick = (tok: string) => /[!~>+]|^[RZ]/.test(tok);

describe('오늘의 현장 묶음 — 대본 규칙', () => {
  it('tier 마다 판이 있고 id 는 겹치지 않으며 정적 판 id 가 아니다', () => {
    for (const t of TIERS) expect(TODAY_POOL[t].length).toBeGreaterThanOrEqual(5);
    const ids = ALL.map((x) => x.d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(STAGES.some((d) => d.id === id)).toBe(false);
  });
  it('단계마다 21판(id today-<단계>-1 ~ 21) · 84판 대본이 서로 안 겹친다 · 둘째 묶음 특기 사항은 넷이 고르게(단계마다 1~2판)', () => {
    for (const t of TIERS) {
      expect(TODAY_POOL[t].map((d) => d.id)).toEqual(Array.from({ length: 21 }, (_, i) => `today-${t}-${i + 1}`));
      const sec = TODAY_POOL[t].slice(7, 14).map((d) => d.secret);
      for (const s of ['noGuard', 'noBreak', 'noJump', 'noSpecial']) expect(sec.filter((x) => x === s).length, `${t} ${s}`).toBeGreaterThanOrEqual(1);
    }
    expect(new Set(ALL.map((x) => x.d.script)).size).toBe(84);
  });
  it('용접한 층은 15~21판에만 · 판마다 건물 셋(첫 건물 · 기믹 건물 말고) · 막지 않기(noGuard)와 안 겹친다', () => {
    for (const t of TIERS) TODAY_POOL[t].forEach((d, i) => {
      const welded = d.script.split(' ').filter((x) => x.includes('k'));
      expect(welded.length, d.id).toBe(i < 14 ? 0 : 3);
      expect(welded.some(gimmick) || d.script.split(' ')[0].includes('k'), d.id).toBe(false);
      if (i >= 14) expect(d.secret).not.toBe('noGuard');
    });
  });
  for (const { t, d } of ALL) {
    it(`${d.id}: 깬 지역 토큰만 · 첫 걸음은 평범 · 기믹 셋까지 · 보스 없음`, () => {
      expect(() => parseScript(d.script)).not.toThrow();
      const toks = d.script.split(' ').filter((x) => x !== '.' && x !== '..');
      const ok = tokensUpTo(t);
      for (const x of toks.filter((y) => !y.includes('k'))) expect(ok.has(x), `${d.id} ${x}`).toBe(true);
      expect(gimmick(toks[0])).toBe(false);
      expect(toks.filter(gimmick).length).toBeLessThanOrEqual(3);
      expect(d.boss).toBeUndefined();
    });
  }
});

describe('registerStage', () => {
  it('정적 판 id 는 덮지 못한다', () => {
    expect(() => registerStage({ ...STAGES[0] })).toThrow();
    expect(stageDef('1-1')).toBe(STAGES[0]);
  });
});

describe('오늘의 현장 기한 · 전임자는 봇이 잰 값과 맞다', () => {
  for (const { d } of ALL) {
    it(d.id, () => {
      registerStage(d);
      const bot = runStage(d.id, 1);
      const pro = runStage(d.id, 1, { policy: expertBot });
      const best = Math.min(...[bot, pro].filter((r) => r.result.cleared).map((r) => r.result.ticks));
      expect(bot.result.stamps.inTime, `${d.id} 기한 ${d.par} · 봇 ${bot.result.ticks}`).toBe(true);
      expect(best <= d.master && best > d.master - 30, `${d.id} 전임자 ${d.master} · 봇 ${best}`).toBe(true);
    });
  }
});
