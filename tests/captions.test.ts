// 판 도중 자막(C11): 콤보 100·500 첫 도달 · 판 중 기록 돌파 · 구역 도달 — 전부 판당 한 번.
import { describe, it, expect } from 'vitest';
import { createRunCaps, pinTeller } from '../src/ui/runCaps';
import { makeState } from '../src/core/sim';
import { CAPTIONS } from '../src/content';
import { REGIONS } from '../src/content/world';

const texts = (c: ReturnType<ReturnType<typeof createRunCaps>['observe']>): string[] => c.map((x) => x.text);

describe('콤보 이정표 자막', () => {
  it('100을 처음 넘는 틱에 「실화냐」, 500에 「그만하면 됩니다」', () => {
    const caps = createRunCaps({ prevBest: 0, countsRecord: false });
    expect(texts(caps.observe({ combo: 99, score: 0 }))).toEqual([]);
    expect(texts(caps.observe({ combo: 100, score: 0 }))).toEqual([CAPTIONS.combo100]);
    for (let c = 101; c < 500; c++) expect(caps.observe({ combo: c, score: 0 })).toEqual([]);
    expect(texts(caps.observe({ combo: 500, score: 0 }))).toEqual([CAPTIONS.combo500]);
  });

  it('판당 한 번 — 끊겼다 다시 올라도 또 안 뜬다', () => {
    const caps = createRunCaps({ prevBest: 0, countsRecord: false });
    caps.observe({ combo: 99, score: 0 });
    expect(texts(caps.observe({ combo: 100, score: 0 }))).toEqual([CAPTIONS.combo100]);
    caps.observe({ combo: 0, score: 0 });
    caps.observe({ combo: 99, score: 0 }); // 실제론 한 칸씩 올라온다 — 점프 검사는 건너뛰어도 100 도달만 본다
    expect(texts(caps.observe({ combo: 100, score: 0 }))).toEqual([]);
  });

  it('한 번에 크게 뛴 콤보(이어하기)는 타격이 아니라 세지 않는다', () => {
    const caps = createRunCaps({ prevBest: 0, countsRecord: false });
    expect(texts(caps.observe({ combo: 168, score: 0 }))).toEqual([]);
    expect(texts(caps.observe({ combo: 169, score: 0 }))).toEqual([]);
  });

  it('50·200 이정표는 소리만 있고 자막은 없다 (자막 소음 방지)', () => {
    const caps = createRunCaps({ prevBest: 0, countsRecord: false });
    expect(texts(caps.observe({ combo: 49, score: 0 }))).toEqual([]);
    expect(texts(caps.observe({ combo: 50, score: 0 }))).toEqual([]);
    for (let c = 51; c < 200; c++) caps.observe({ combo: c, score: 0 });
    expect(texts(caps.observe({ combo: 200, score: 0 }))).toEqual([]);
  });
});

describe('기록 돌파 자막', () => {
  it('이전 최고를 처음 넘는 틱에 한 번, 효과음 표시와 함께', () => {
    const caps = createRunCaps({ prevBest: 5000, countsRecord: true });
    expect(caps.observe({ combo: 0, score: 5000 })).toEqual([]);
    const hit = caps.observe({ combo: 0, score: 5001 });
    expect(texts(hit)).toEqual([CAPTIONS.record]);
    expect(hit[0].blip).toBe(true);
    expect(caps.observe({ combo: 0, score: 99999 })).toEqual([]);
  });

  it('0점 기록이면 돌파가 아니다 — 첫 판의 첫 점수에 뜨지 않는다', () => {
    const caps = createRunCaps({ prevBest: 0, countsRecord: true });
    expect(caps.observe({ combo: 0, score: 3000 })).toEqual([]);
  });

  it('기록에 안 들어가는 판(작전·디버그)은 뜨지 않는다', () => {
    const caps = createRunCaps({ prevBest: 100, countsRecord: false });
    expect(caps.observe({ combo: 0, score: 99999 })).toEqual([]);
  });

  it('시작 때 든 최고 기록 기준 — 판 도중 저장이 최고를 올려도 흔들리지 않는다', () => {
    const caps = createRunCaps({ prevBest: 1000, countsRecord: true });
    expect(texts(caps.observe({ combo: 0, score: 1500 }))).toEqual([CAPTIONS.record]);
    expect(caps.observe({ combo: 0, score: 1600 })).toEqual([]);
  });
});

describe('구역 도달 자막', () => {
  it('구역 이름을 한 번만 띄운다', () => {
    const caps = createRunCaps({ prevBest: 0, countsRecord: false });
    expect(texts(caps.observe({ combo: 0, score: 0, zone: 1 }))).toEqual([REGIONS[1].name]);
    expect(caps.observe({ combo: 0, score: 0, zone: 1 })).toEqual([]);
    expect(texts(caps.observe({ combo: 0, score: 0, zone: 2 }))).toEqual([REGIONS[2].name]);
  });

  it('한 틱에 여럿이 겹쳐도 자막은 하나 — 마지막에 읽혀야 할 것 하나', () => {
    const caps = createRunCaps({ prevBest: 10, countsRecord: true });
    caps.observe({ combo: 99, score: 5 });
    const out = caps.observe({ combo: 100, score: 50, zone: 1 });
    expect(out.length).toBeLessThanOrEqual(1);
    expect(texts(out)).toEqual([CAPTIONS.record]);
  });
});

describe('판 도중 점수 무기 자막', () => {
  const W = [{ score: 300_000, name: '쇠사슬 대검' }, { score: 600_000, name: '금고문 대검' }];
  it('문턱을 넘는 틱에 한 번 · 기록 돌파 자막을 겸한다 · 다음 문턱은 따로', () => {
    const caps = createRunCaps({ prevBest: 250_000, countsRecord: true, weapons: W });
    expect(texts(caps.observe({ combo: 1, score: 299_000 }))).toEqual(['기록 돌파']);
    const c2 = createRunCaps({ prevBest: 250_000, countsRecord: true, weapons: W });
    expect(texts(c2.observe({ combo: 1, score: 310_000 }))).toEqual(['쇠사슬 대검 들어옴']);
    expect(texts(c2.observe({ combo: 1, score: 320_000 }))).toEqual([]);
    expect(texts(c2.observe({ combo: 1, score: 610_000 }))).toEqual(['금고문 대검 들어옴']);
  });
  it('다음 문턱 5만 앞에서 한 번(소리 없음) · 기록 돌파가 먼저 · 문턱을 넘으면 그 무기 자막', () => {
    const caps = createRunCaps({ prevBest: 100_000, countsRecord: true, weapons: W });
    expect(texts(caps.observe({ combo: 1, score: 240_000 }))).toEqual(['기록 돌파']);
    const near = caps.observe({ combo: 1, score: 255_000 });
    expect(texts(near)).toEqual(['쇠사슬 대검까지 5만']);
    expect(near[0].blip).toBeFalsy();
    expect(texts(caps.observe({ combo: 1, score: 280_000 }))).toEqual([]);
    expect(texts(caps.observe({ combo: 1, score: 301_000 }))).toEqual(['쇠사슬 대검 들어옴']);
    expect(texts(caps.observe({ combo: 1, score: 560_000 }))).toEqual(['금고문 대검까지 5만']);
  });
  it('근접과 콤보 100이 한 틱에 겹치면 콤보가 먼저 · 근접은 다음 틱', () => {
    const caps = createRunCaps({ prevBest: 260_000, countsRecord: true, weapons: W });
    expect(texts(caps.observe({ combo: 99, score: 200_000 }))).toEqual([]);
    expect(texts(caps.observe({ combo: 100, score: 255_000 }))).toEqual([CAPTIONS.combo100]);
    expect(texts(caps.observe({ combo: 101, score: 256_000 }))).toEqual(['쇠사슬 대검까지 5만']);
  });
  it('기록에 안 들어가는 판은 없다', () => {
    const caps = createRunCaps({ prevBest: 0, countsRecord: false, weapons: W });
    expect(texts(caps.observe({ combo: 1, score: 900_000 }))).toEqual([]);
  });
});

describe('쪽지를 고르는 동안(자막 줄이 쪽지 뒤에 깔린다)', () => {
  it('그동안 안 물어도 고른 뒤 첫 물음에 기록 돌파 · 콤보 고비가 나온다', () => {
    const rec = createRunCaps({ prevBest: 1000, countsRecord: true });
    rec.observe({ combo: 10, score: 900 });
    // 열 채째 완파로 1,200점 · 쪽지가 떠 있는 동안은 부르지 않는다
    expect(rec.observe({ combo: 11, score: 1200 }).map((c) => c.text)).toEqual([CAPTIONS.record]);
    const combo = createRunCaps({ prevBest: 0, countsRecord: true });
    combo.observe({ combo: 98, score: 1 });
    expect(combo.observe({ combo: 101, score: 1 }).map((c) => c.text)).toEqual([CAPTIONS.combo100]);
  });
});

describe('깔렸을 때 할 일 쪽지', () => {
  it('판마다 앞 세 번만 · 밑에서 한 대 치면 바로 걷힌다 — 건물 한가운데와 이펙트를 내내 덮었다', () => {
    const tell = pinTeller();
    const s = makeState({ seed: 1 });
    const at = (tick: number, pose: 'idle' | 'pinned', score = 0): boolean => {
      s.tick = tick; s.player.pose = pose; s.score = score;
      return tell(s);
    };
    expect(at(1, 'idle')).toBe(false);
    expect([at(2, 'pinned'), at(3, 'pinned')]).toEqual([true, true]);
    expect(at(4, 'pinned', 30)).toBe(false); // 쳤다
    expect(at(5, 'pinned', 30)).toBe(false);
    at(6, 'idle', 30);
    expect(at(7, 'pinned', 30)).toBe(true);
    at(8, 'idle', 30);
    expect(at(9, 'pinned', 30)).toBe(true);
    at(10, 'idle', 30);
    expect(at(11, 'pinned', 30)).toBe(false); // 네 번째
    expect(at(1, 'pinned')).toBe(true); // 새 판
  });
});
