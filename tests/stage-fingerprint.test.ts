// 작업 지시서(스테이지) 판 지문. 판은 결정적이라 core · config 를 건드려도 결과가 같아야 한다.
// 일부러 바꾼 것이면 아래 실패 메시지의 순서대로 확인하고 `-u`로 갱신한다.
import { expect, it } from 'vitest';
import { STAGES } from '../src/core/stages';
import { runStage, userBot } from './stageBot';

const WHY = '지시서 판 결과가 달라졌다. 리팩터였다면 코드를 고친다. 대본 · 속도 · 보스 값을 일부러 바꿨다면 ' +
  'USER_BOT=1 DIFFS=0,1,2 npx vitest run --no-cache tests/stage-measure.test.ts -t 사용자 로 목표 띠(docs/OVERHAUL_2026-11-14.md §3)를 ' +
  '확인한 뒤 npx vitest run tests/stage-fingerprint.test.ts -u. 기한 · 전임자는 봇이 잰 값이다(docs/STAGES_2026-10-31.md §7). 봇이 깬다고 사람이 깨는 게 아니다.';

const row = (id: string, diff: 0 | 1 | 2, who: string, r: ReturnType<typeof runStage>) =>
  `${id} ${diff} ${who} cleared=${r.result.cleared} ticks=${r.result.ticks} lives=${r.s.lives} score=${r.s.score} rng=${r.s.rngState}`;

it('지시서 판 지문이 그대로다', () => {
  const out: string[] = [];
  for (const d of STAGES) {
    for (const diff of [0, 1, 2] as const) out.push(row(d.id, diff, 'bot', runStage(d.id, diff)));
    out.push(row(d.id, 1, 'user', runStage(d.id, 1, { policy: userBot(11, 7, { J: 5, seed: 1 }) })));
  }
  try {
    expect(out).toMatchInlineSnapshot(`
    [
      "1-1 0 bot cleared=true ticks=2160 lives=3 score=114750 rng=-221636449",
      "1-1 1 bot cleared=true ticks=1740 lives=3 score=114750 rng=-221636449",
      "1-1 2 bot cleared=true ticks=1642 lives=3 score=114750 rng=-221636449",
      "1-1 1 user cleared=true ticks=1740 lives=3 score=114750 rng=-221636449",
      "1-2 0 bot cleared=true ticks=2673 lives=3 score=125500 rng=1465269351",
      "1-2 1 bot cleared=true ticks=2127 lives=3 score=125500 rng=1465269351",
      "1-2 2 bot cleared=true ticks=1987 lives=3 score=134410 rng=1465269351",
      "1-2 1 user cleared=true ticks=2127 lives=3 score=126250 rng=1465269351",
      "1-B 0 bot cleared=true ticks=3550 lives=3 score=1010380 rng=859852467",
      "1-B 1 bot cleared=true ticks=2815 lives=3 score=1010380 rng=859852467",
      "1-B 2 bot cleared=true ticks=2542 lives=3 score=1010380 rng=859852467",
      "1-B 1 user cleared=true ticks=3124 lives=3 score=1010380 rng=859852467",
      "2-1 0 bot cleared=true ticks=2419 lives=3 score=130840 rng=724372671",
      "2-1 1 bot cleared=true ticks=1971 lives=3 score=130840 rng=724372671",
      "2-1 2 bot cleared=true ticks=1922 lives=3 score=116800 rng=724372671",
      "2-1 1 user cleared=true ticks=2559 lives=2 score=101110 rng=724372671",
      "2-2 0 bot cleared=true ticks=2862 lives=3 score=135340 rng=741150290",
      "2-2 1 bot cleared=true ticks=2316 lives=3 score=135340 rng=741150290",
      "2-2 2 bot cleared=true ticks=2253 lives=3 score=125500 rng=741150290",
      "2-2 1 user cleared=true ticks=3067 lives=1 score=104380 rng=741150290",
      "2-B 0 bot cleared=true ticks=1931 lives=3 score=1026800 rng=2283165470",
      "2-B 1 bot cleared=true ticks=3016 lives=3 score=1046900 rng=2283165470",
      "2-B 2 bot cleared=true ticks=1897 lives=3 score=1026800 rng=2283165470",
      "2-B 1 user cleared=true ticks=3019 lives=1 score=1046900 rng=2283165470",
      "3-1 0 bot cleared=true ticks=2859 lives=3 score=109450 rng=-2083705916",
      "3-1 1 bot cleared=true ticks=2446 lives=3 score=109450 rng=-2083705916",
      "3-1 2 bot cleared=true ticks=2334 lives=3 score=131530 rng=-2083705916",
      "3-1 1 user cleared=true ticks=2572 lives=3 score=88780 rng=-2083705916",
      "3-2 0 bot cleared=true ticks=2587 lives=3 score=107830 rng=-2033373059",
      "3-2 1 bot cleared=true ticks=2175 lives=3 score=107830 rng=-2033373059",
      "3-2 2 bot cleared=true ticks=2159 lives=3 score=99910 rng=-2033373059",
      "3-2 1 user cleared=true ticks=2745 lives=2 score=81280 rng=-2033373059",
      "3-B 0 bot cleared=true ticks=3175 lives=3 score=1358280 rng=1906991173",
      "3-B 1 bot cleared=true ticks=2992 lives=3 score=1334910 rng=1978508670",
      "3-B 2 bot cleared=true ticks=2848 lives=3 score=1410090 rng=-684292704",
      "3-B 1 user cleared=true ticks=3294 lives=3 score=1338380 rng=-1500375665",
      "4-1 0 bot cleared=true ticks=2857 lives=3 score=138900 rng=1888880308",
      "4-1 1 bot cleared=true ticks=2360 lives=3 score=138900 rng=1888880308",
      "4-1 2 bot cleared=true ticks=2290 lives=3 score=132870 rng=1888880308",
      "4-1 1 user cleared=true ticks=2955 lives=2 score=110280 rng=1888880308",
      "4-2 0 bot cleared=true ticks=2682 lives=3 score=148340 rng=1910064948",
      "4-2 1 bot cleared=true ticks=2496 lives=3 score=119630 rng=1910064948",
      "4-2 2 bot cleared=true ticks=2307 lives=3 score=138710 rng=1910064948",
      "4-2 1 user cleared=true ticks=3057 lives=3 score=97250 rng=1910064948",
      "4-B 0 bot cleared=true ticks=2923 lives=3 score=1058400 rng=3122877976",
      "4-B 1 bot cleared=true ticks=3206 lives=3 score=1063500 rng=-356006359",
      "4-B 2 bot cleared=true ticks=3164 lives=3 score=1058400 rng=3122877976",
      "4-B 1 user cleared=false ticks=1078 lives=0 score=14600 rng=3122877976",
      "HQ 0 bot cleared=true ticks=4705 lives=3 score=1469380 rng=1512528969",
      "HQ 1 bot cleared=true ticks=6198 lives=2 score=1708930 rng=248857629",
      "HQ 2 bot cleared=true ticks=6263 lives=2 score=2031800 rng=-382978041",
      "HQ 1 user cleared=false ticks=4480 lives=0 score=212080 rng=2144364639",
    ]
  `);
  } catch (e) {
    (e as Error).message = `${WHY}\n${(e as Error).message}`; // 스냅샷 비교엔 expect 설명이 안 나온다
    throw e;
  }
}, 120_000);
