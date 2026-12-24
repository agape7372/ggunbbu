// 오늘의 현장 측정 — 판마다 기한 · 전임자(정적 판과 같은 셈)와 사용자 대역 55(stage-measure 「사용자」 기본 격자)를 잰다. 평소엔 건너뛴다:
//   TODAY_MEASURE=1 npx vitest run tests/today-measure.test.ts                 (묶음 TODAY_POOL 그대로 · ONLY=today-3-1,… 로 좁힌다)
//   node scripts/today-gen.mjs > tmp/p.json && TODAY_MEASURE=tmp/p.json …    (생성기 후보 — par · master 를 여기서 정한다)
//   OUT=파일 에 한 줄씩.
import { describe, expect, it } from 'vitest';
// @ts-ignore — node 타입 없이 돈다(의존성 0). 측정 도구 전용
import { appendFileSync, readFileSync } from 'node:fs';
declare const process: { env: Record<string, string | undefined> };
import { registerStage } from '../src/core/stage';
import type { StageDef } from '../src/core/stages';
import { TODAY_POOL, type TodayTier } from '../src/core/todaySites';
import { expertBot, fmtTicks, runStage, userBot } from './stageBot';

// 사용자 대역 통과율 띠 — 새 판은 이 안과 평균 60초 안에 든다. 밖이면 생성기 REJECT에 적고 다음 후보를 뽑는다. 띠는 넓히지 않는다
const BAND = { 1: [100, 100], 2: [89, 100], 3: [64, 91], 4: [55, 75] } as const;
const THEME = { 1: 'europe', 2: 'asia', 3: 'eastasia', 4: 'modern' } as const;

describe.skipIf(!process.env.TODAY_MEASURE)('오늘의 현장 측정', () => {
  it('기한 · 전임자 · 사용자 대역', { timeout: 3_600_000 }, async () => {
    const src = process.env.TODAY_MEASURE!;
    const pool = (src === '1' ? TODAY_POOL : JSON.parse(readFileSync(src, 'utf8'))) as Record<TodayTier, StageDef[]>;
    const only = process.env.ONLY?.split(',');
    const off: string[] = [];
    const up = (t: number) => Math.ceil(t / 30) * 30;
    for (const tier of [1, 2, 3, 4] as const) for (const d0 of pool[tier]) {
      if (only && !only.includes(d0.id)) continue;
      await new Promise((r) => setTimeout(r)); // 1분 넘게 막으면 vitest가 onTaskUpdate 시간 초과로 1을 낸다
      const d = { region: tier - 1, theme: THEME[tier], par: 99999, master: 0, ...(d0 as Partial<StageDef>) } as StageDef;
      registerStage(d);
      const bot = runStage(d.id, 1);
      const pro = runStage(d.id, 1, { policy: expertBot });
      const best = Math.min(...[bot, pro].filter((r) => r.result.cleared).map((r) => r.result.ticks));
      let ok = 0;
      let ticks = 0;
      for (let delay = 6; delay <= 16; delay++) for (let tap = 5; tap <= 9; tap++) {
        const r = runStage(d.id, 1, { policy: userBot(delay, tap, { J: 5, b: 0, q: 0.5, seed: 0 }) });
        if (r.result.cleared) { ok += 1; ticks += r.result.ticks; }
      }
      const line = `${d.id} 기본${fmtTicks(bot.result.ticks)} 숙련${pro.result.cleared ? fmtTicks(pro.result.ticks) : '실패'}`
        + ` par ${up(bot.result.ticks * 1.3)} master ${up(best)}`
        + ` | 사용자 ${ok}/55 ${Math.round((ok * 100) / 55)}% 평균 ${ok ? fmtTicks(Math.round(ticks / ok)) : '-'} | ${d.script}`;
      console.log(line);
      if (process.env.OUT) appendFileSync(process.env.OUT, line + '\n');
      const pct = Math.round((ok * 100) / 55);
      if (pct < BAND[tier][0] || pct > BAND[tier][1] || ticks / Math.max(1, ok) > 3600) off.push(line);
    }
    if (src === '1') expect(off).toEqual([]);
  });
});
