// 작업 지시서 화면의 순수 셈 — 사유 고르기 · HUD 줄 · 진척 · 보고서 한 장 · 일지 합계. 그리기는 화면 검수.
import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/core/stages';
import { stageDef, startStage, type StageResult } from '../src/core/stage';
import { advance, makeState } from '../src/core/sim';
import { EMPTY_INPUT, type GameState } from '../src/core/types';
import { ACT1, LANDMARK, STAGE } from '../src/config';
import { BOSS_NAME } from '../src/content';
import { enterAct2Phase } from '../src/core/act2';
import { fmtStageTime } from '../src/content/stages';
import { runStage } from './stageBot';
import { emptyRecord, mergeResult, stampBits } from '../src/meta/stageRecord';
import {
  arcadeBar, bossName, endView, masterLine, nextZone, pickReason, progressText, stageBar, stageHudLine, stampTotals, workTotal,
} from '../src/ui/stageLogic';

const ALL = { done: true, safe: true, inTime: true, secret: true, master: true };

function result(o: Partial<StageResult>): StageResult {
  return { id: '1-1', diff: 1, cleared: true, ticks: 3000, score: 100, peakCombo: 10, stamps: { ...ALL }, splits: [], extra: false, ...o };
}

describe('반려 사유', () => {
  const def = stageDef('1-1');
  it('못 찍은 첫 자리 하나: 접수 > 이상 없음 > 기한 내 > 전임자 확인', () => {
    expect(pickReason(result({ cleared: false, stamps: { ...ALL, done: false } }), 0)).toBe('사유: 미완료.');
    expect(pickReason(result({ stamps: { ...ALL, safe: false, inTime: false } }), 2)).toBe('사유: 목숨 2 잃음.');
    expect(pickReason(result({ stamps: { ...ALL, safe: false } }), 0)).toBe('사유: 안전모 파손.');
    expect(pickReason(result({ ticks: def.par + 90, stamps: { ...ALL, inTime: false, master: false } }), 0)).toBe('사유: 1.5초 늦음.');
  });

  it('전임자 확인은 차이를 「미처리 N건」으로 말한다 — 전임자 걸음 기록보다 늦은 걸음 수', () => {
    const splits = [300, 700, def.master - 10, def.master + 50, def.master + 90];
    const line = pickReason(result({ ticks: def.master + 108, splits, stamps: { ...ALL, master: false } }), 0);
    expect(line).toBe('사유: 1.8초 늦음. 미처리 2건.');
  });

  it('특기 사항만 비면 사유가 없다(수수께끼가 그 자리 밑에 늘 보인다)', () => {
    expect(pickReason(result({ stamps: { ...ALL, secret: false } }), 0)).toBe('');
  });
});

describe('판 위 한 줄과 진척', () => {
  it('「id 이름 · 시간」 — 걸음 수는 진행 막대가 보인다', () => {
    expect(stageHudLine({ id: '1-1', ticks: 12 * 60 })).toEqual({ head: '1-1 회랑 3번지', line: '0:12.00' });
    expect(stageHudLine({ id: '1-B', ticks: 90 })).toEqual({ head: '1-B 종탑', line: '0:01.50' });
  });

  it('진행 막대: 대본 중엔 치운 걸음 칸이 차고 끝 이름표가 다음을 알린다, 보스 중엔 남은 몸이 준다', () => {
    const at = (id: string, fromBoss = false, ticks = 0): GameState => {
      const s = makeState({ seed: 1 });
      startStage(s, { id, diff: 1, weapon: 'sword', waza: 'tenchi', fromBoss });
      for (let i = 0; i < ticks; i++) advance(s, EMPTY_INPUT);
      return s;
    };
    const total = workTotal('2-1');
    expect(stageBar(at('2-1'))).toEqual({ label: `남은 ${total}`, fill: 0, n: total, end: '끝' });
    const first = at('2-1', false, STAGE.FIRST_WAIT + 2);
    expect(first.stack).not.toBeNull();
    expect(stageBar(first)?.label).toBe(`남은 ${total}`); // 서 있는 건물은 아직 남은 셈
    first.stage!.tally.splits.push(first.tick);
    expect(stageBar(first)).toMatchObject({ label: `남은 ${total - 1}`, fill: 1 / total }); // 치우면 한 칸
    expect(stageBar(at('HQ'))?.end).toBe(bossName('HQ')); // 본사는 끝에 집행기가 있다
    const bell = stageBar(at('1-B', false, 2))!;
    expect(bell).toMatchObject({ label: '종탑', fill: 1, n: LANDMARK.BELL.FLOORS, end: '' });
    expect(stageBar(at('HQ', true, 2))).toMatchObject({ label: `${bossName('HQ')} ${STAGE.EXEC_HP[1]}`, fill: 1, n: 0 });
  });

  it('아케이드 막대: 1막은 장 네 칸 끝 「2막」, 2막은 남은 단계 끝 집행기, 특별작전 · 버터바엔 없다', () => {
    const s = makeState({ seed: 1 });
    expect(arcadeBar(s)).toEqual({ label: '남은 100%', fill: 0, n: ACT1.CHAPTER_BOUNDS.length + 1, cuts: ACT1.CHAPTER_BOUNDS, end: '2막' });
    s.p = 0.375;
    expect(arcadeBar(s)?.label).toBe('남은 63%');
    expect(arcadeBar(s, ACT1.UNLOCK_SCORE * 0.5)?.mark).toBe(0.5); // 내 최고 지점 — 넘기 전까지만
    expect(arcadeBar(s, ACT1.UNLOCK_SCORE * 0.375)?.mark).toBeUndefined();
    expect(arcadeBar(s, ACT1.UNLOCK_SCORE)?.mark).toBeUndefined(); // 2막까지 간 기록은 1막 막대에 자리가 없다
    enterAct2Phase(s, 'cathedral');
    expect(arcadeBar(s)).toEqual({ label: '남은 4', fill: 0, n: 4, end: BOSS_NAME });
    enterAct2Phase(s, 'rock');
    expect(arcadeBar(s)).toMatchObject({ label: '남은 1', fill: 0.75 });
    s.gimmick = 'glass';
    s.mode = 'act1';
    expect(arcadeBar(s)).toBeNull(); // 특별작전엔 2막이 없다
    s.gimmick = 'none';
    s.mode = 'bonus';
    expect(arcadeBar(s)).toBeNull();
  });

  it('다음 구역 목표 — 문턱 6할부터, 마지막 구역은 2막, 특별작전엔 없다', () => {
    const s = makeState({ seed: 1 });
    const first = ACT1.CHAPTER_BOUNDS[0];
    s.p = first * 0.58;
    expect(nextZone(s)).toBeNull();
    s.p = first * 0.62;
    s.score = Math.round(ACT1.UNLOCK_SCORE * first * 0.62);
    expect(nextZone(s)?.left).toBe(Math.round(ACT1.UNLOCK_SCORE * first) - s.score);
    s.p = 0.8;
    s.score = ACT1.UNLOCK_SCORE * 0.8;
    expect(nextZone(s)).toEqual({ name: '2막', left: ACT1.UNLOCK_SCORE * 0.2 });
    s.gimmick = 'glass';
    expect(nextZone(s)).toBeNull();
  });

  it('걸음 셈은 쉼을 뺀다 — 보스 아닌 판은 총 걸음 = 봇이 깬 판의 splits 수, 1-2는 건물 7채', () => {
    for (const d of STAGES.filter((x) => !x.boss)) {
      const run = runStage(d.id, 1);
      expect(run.result.cleared, d.id).toBe(true);
      expect(workTotal(d.id), d.id).toBe(run.result.splits.length);
    }
    expect(workTotal('1-2')).toBe(7);
  });

  it('못 깬 진척: 대본 중이면 걸음, 명물 앞이면 명물 이름(집행기는 자기 이름)', () => {
    expect(progressText({ id: '2-1', step: 4, total: 9, phase: 'script' })).toBe('4/9');
    expect(progressText({ id: '1-B', step: 0, total: 0, phase: 'boss' })).toBe('종탑');
    expect(progressText({ id: 'HQ', step: 9, total: 9, phase: 'boss' })).toBe(bossName('HQ'));
    expect(bossName('HQ')).not.toBe('본사');
  });

  it('전임자 줄: 같은 시간이면 동률', () => {
    expect(masterLine(1700, 1680)).toBe('전임자 0:28.00');
    expect(masterLine(1608, 1680)).toBe('전임자 0:28.00 · 1.2초 앞');
    expect(masterLine(1680, 1680)).toBe('전임자 0:28.00 · 동률');
  });
});

describe('철거 보고서 한 장', () => {
  const rec = emptyRecord();
  const base = {
    lifeLost: 0, finishSpecial: false, step: 7, total: 7, phase: 'done' as const, nextId: null as string | null,
  };

  it('정규를 깨면 시간 · 도장 비트 · 전임자 줄이 서고, 뒷면은 착수 · 철거 · 첫 철거', () => {
    const r = result({ stamps: { ...ALL, secret: false } });
    const m = mergeResult(rec, r, '2026-10-31');
    const v = endView({ ...base, kind: 'real', result: r, news: m.news, rec: m.rec });
    expect(v.time).toBe(fmtStageTime(3000));
    expect(v.stamps).toBe(stampBits(r.stamps));
    expect(v.newStamps).toBe(stampBits(r.stamps));
    expect(v.master).toBe(masterLine(3000, stageDef('1-1').master));
    expect(v.firstClear).toBe(true);
    expect(v.newBest).toBe(true);
    expect(v.prevBest).toBe(''); // 전 기록 없음
    expect(v.flip).toBe('착수 0 · 철거 1 · 첫 철거 2026-10-31');
    expect(v.riddle).toBe('막지 않아도 되는 날이 있다.');
  });

  it('견습 · 외주는 도장 · 전임자 줄이 없다', () => {
    for (const diff of [0, 2] as const) {
      const r = result({ diff });
      const v = endView({ ...base, kind: 'real', result: r, news: mergeResult(rec, r, 'd').news, rec: null });
      expect(v.stamps).toBe(0);
      expect(v.master).toBe('');
      expect(v.reason).toBe('');
    }
  });

  it('못 깬 판: 시간 자리에 진척, 사유는 미완료', () => {
    const r = result({ cleared: false, ticks: 900, stamps: { done: false, safe: false, inTime: false, secret: false, master: false } });
    const v = endView({ ...base, kind: 'real', result: r, step: 3, phase: 'script', news: mergeResult(rec, r, 'd').news, rec: null });
    expect(v.time).toBe('3/7');
    expect(v.reason).toBe('사유: 미완료.');
  });

  it('최고 콤보 한 줄: 진짜 판엔 차고(못 깬 판도) 연습엔 빈다', () => {
    const r = result({ score: 12340, peakCombo: 87 });
    const real = endView({ ...base, kind: 'real', result: r, news: mergeResult(rec, r, 'd').news, rec: null });
    expect(real.tally).toBe('최고 콤보 87');
    const miss = result({ cleared: false, score: 5, peakCombo: 2 });
    expect(endView({ ...base, kind: 'real', result: miss, news: mergeResult(rec, miss, 'd').news, rec: null }).tally).toBe('최고 콤보 2');
    expect(endView({ ...base, kind: 'practice', result: r, news: null, rec: null }).tally).toBe('');
  });

  it('보스 연습은 기록 없이 시간 · 깼나만, 퇴장 대사 없음. 보스 판을 진짜로 깼으면 대사가 선다', () => {
    const id = '1-B';
    const r = result({ id, ticks: 2800 });
    const pr = endView({ ...base, kind: 'practice', result: r, news: null, rec: null });
    expect(pr.stamps).toBe(0);
    expect(pr.outro).toEqual([]);
    const real = endView({ ...base, kind: 'real', result: r, news: mergeResult(rec, r, 'd').news, rec: null });
    expect(real.outro.length).toBeGreaterThan(0);
    // 2판 기믹(result.extra)을 채우면 퇴장 대사가 그 줄로 바뀐다 — 연습에선 여전히 없다
    const xr = result({ id, ticks: 2800, extra: true });
    const x = endView({ ...base, kind: 'real', result: xr, news: mergeResult(rec, xr, 'd').news, rec: null });
    expect(x.outro).toEqual(['13시였다.']);
    expect(endView({ ...base, kind: 'practice', result: xr, news: null, rec: null }).outro).toEqual([]);
  });
});

describe('현장 일지 합계', () => {
  it('정규 도장 수 / 65, 전임자 확인 수 / 13', () => {
    expect(STAGES.length).toBe(13);
    const t = stampTotals({ '1-1': { ...emptyRecord(), stamps: 0b11111 }, '1-2': { ...emptyRecord(), stamps: 0b10001 } });
    expect(t).toEqual({ stamps: 7, stampMax: 65, masters: 2, masterMax: 13 });
  });
});
