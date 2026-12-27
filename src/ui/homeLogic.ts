// 홈 일감 — 순수 계산(DOM 없음). 일감 순서 · 키 얼굴 · 「착수」가 실제로 하는 일을 한 곳에서 정한다.
// 키 얼굴(touch.setFaces)과 확인 동작(scenes.confirmTitle)이 같은 jobAction 을 읽는다.

import type { Weather } from '../render/weather';
import { ACT1 } from '../config';
import { STAGES, type StageDef } from '../core/stages';
import { parseScript } from '../core/script';
import type { Act2Phase, FallingStack, Material, StageDiff, Theme } from '../core/types';
import { STAMP_KEYS, diffUnlocked, hasStamp, recordOf, type StageRecord } from '../meta/stageRecord';
import { isOpen } from '../content/open';
import type { KeyFace, KeyFaces } from '../input/touch';

export const JOBS = ['arcade', 'stage', 'ops', 'tokoton', 'event'] as const;
export type JobId = (typeof JOBS)[number];

/** 저장값 검증 — 모르는 값은 아케이드. 옛 일감 'butter'(11-24 전 버터바 챌린지) = 이벤트 스테이지 */
export function toJob(v: unknown): JobId {
  const job = v === 'butter' ? 'event' : (JOBS as readonly unknown[]).includes(v) ? (v as JobId) : 'arcade';
  return isOpen(job) ? job : 'arcade'; // 닫힌 일감에 서 있던 저장은 아케이드로
}

/** 이번 출시에 열린 일감(content/open.ts) */
export const openJobs = (): readonly JobId[] => JOBS.filter(isOpen);

/** 열린 일감을 돌아가며 넘긴다(끝에서 처음으로) */
export function stepJob(job: JobId, dir: -1 | 1): JobId {
  const jobs = openJobs();
  return jobs[(jobs.indexOf(job) + dir + jobs.length) % jobs.length];
}

export interface HomeFacts {
  act2Cleared: boolean;
  butterTierReached: number;
  stages: Readonly<Record<string, StageRecord>>;
  /** 지시서 화면에서 마지막에 고른 난이도(세션) */
  diffPick: StageDiff;
  /** 시험판 전해금 */
  allOpen: boolean;
  /** 지금까지 한 판 수 — 매단 건물 얼굴이 판마다 바뀐다 */
  runs?: number;
}

/** 저장에서 읽은 것 + 세션 난이도 + 전해금 → 판단 재료(홈 화면과 확인 동작이 같은 것을 만든다) */
export function homeFactsOf(
  s: { act2Cleared: boolean; butterTierReached: number; stages: Readonly<Record<string, StageRecord>>; stats?: { runs: number } },
  diffPick: StageDiff, allOpen: boolean,
): HomeFacts {
  return { act2Cleared: s.act2Cleared, butterTierReached: s.butterTierReached, stages: s.stages, diffPick, allOpen, runs: s.stats?.runs };
}

export type JobGo =
  | { k: 'arcade' }
  | { k: 'stage'; id: string; diff: StageDiff }
  | { k: 'stageMap' }
  | { k: 'ops' }
  | { k: 'tokoton' }
  | { k: 'events' }
  | { k: 'deny' };

/** 다음 차례 판 = 아직 못 깬 첫 판. 다 깼으면 null */
export function nextStage(recs: Readonly<Record<string, StageRecord>>): string | null {
  return STAGES.find((d) => recordOf(recs, d.id).lamp === 0)?.id ?? null;
}

/** 버터바 챌린지에서 열린 회차 수. 1회차는 처음부터 열려 있다(11-24, 판에서 안 만나니 잠가 두면 못 연다).
 *  2 · 3회차는 아케이드에서 그 구역 경계를 넘으면 열린다(옛 「판에서 만난 회차」와 같은 저장 값 butterTierReached) */
export function butterTier(f: HomeFacts): number {
  return f.allOpen ? Math.max(3, f.butterTierReached) : Math.max(1, f.butterTierReached);
}

export function jobAction(job: JobId, f: HomeFacts): JobGo {
  switch (job) {
    case 'arcade': return { k: 'arcade' };
    case 'stage': {
      const g = nextGoal(f.stages);
      if (!g) return { k: 'stageMap' };
      const id = g.id;
      if (g.missing.length) return { k: 'stage', id, diff: 1 }; // 도장 사냥 — 도장은 정규에서만
      const diff = f.allOpen || diffUnlocked(recordOf(f.stages, id), f.diffPick) ? f.diffPick : 1;
      return { k: 'stage', id, diff };
    }
    case 'ops': return { k: 'ops' };
    case 'tokoton': return f.act2Cleared || f.allOpen ? { k: 'tokoton' } : { k: 'deny' };
    case 'event': return { k: 'events' };
  }
}

/** 「착수」 = 바로 들어간다 · 「고르기」 = 고르는 화면이 먼저 · 「잠김」 = 못 들어간다 */
export function confirmLabel(go: JobGo): '착수' | '고르기' | '잠김' {
  if (go.k === 'deny') return '잠김';
  return go.k === 'stageMap' || go.k === 'ops' || go.k === 'events' ? '고르기' : '착수';
}

/** 홈 쪽지 맨 아래 주홍 띠 글 — 쪽지 누름(scenes onJobTap)을 따른다: 지시서는 늘 지도부터라 「고르기」. 잠김이면 띠가 없다 */
export function slipLabel(job: JobId, f: HomeFacts): '착수' | '고르기' | '' {
  const label = confirmLabel(jobAction(job, f));
  if (label === '잠김') return '';
  return job === 'stage' ? '고르기' : label;
}

/** 매달린 건물 — 판에서 쓰는 층(core makeStack · makeFloor)으로만 짓는다 */
export interface JobBuilding { variant: FallingStack['variant']; theme: Theme; floors: readonly Material[]; face?: number; /** 용접한 층 자리 */ welds?: readonly number[] }

const ARCADE_FLOORS: readonly Material[] = ['mid', 'weak', 'mid', 'mid'];
/** 구역 이야기 화면에 매다는 건물 — 그 구역 테마. face = 판마다 층 그림이 달라진다 */
export function zoneBuilding(chapter: number, face: number): JobBuilding {
  return { variant: 'building', theme: ACT1.CHAPTER_THEMES[chapter % ACT1.CHAPTER_THEMES.length], floors: ARCADE_FLOORS, face };
}

/** 이야기 화면 그림 — 건물이거나, 국면이 던지는 것 */
export type StoryArt = JobBuilding | 'executor' | 'broken' | 'bolt' | 'rock';
/** 2막 국면 배너 그림 — 그 국면이 던지는 것(core/act2 startPhase의 건물과 같은 층) */
export const PHASE_ART: Readonly<Record<Act2Phase, StoryArt>> = {
  cathedral: { variant: 'cathedral', theme: 'europe', floors: ['cathedral', 'cathedral', 'cathedral', 'cathedral'], face: 1 },
  tower: { variant: 'skyscraper', theme: 'modern', floors: ['lobby', 'office', 'office', 'office', 'office', 'penthouse'], face: 1 },
  bolt: 'bolt',
  rock: 'rock',
  moon: 'executor',
};
const OPS_FLOORS: readonly Material[] = ['weak', 'mid', 'weak'];
const TOKOTON_FLOORS: readonly Material[] = ['hard', 'mid', 'hard', 'hard', 'mid', 'hard'];
const BUTTER_FLOORS: readonly Material[] = Array<Material>(6).fill('butter');

/** 지시서 쪽지가 고르는 판 — 못 깬 첫 판 → (다 깼으면) 기본 도장(접수 · 이상 없음 · 기한 내)이 빈 첫 판
 *  → 특기 사항이 빈 첫 판 → 전임자가 빈 첫 판 → (다 찍었으면) null.
 *  어려운 도장을 뒤로 — 특기 사항은 손재주(봇이 못 받는 판이 여섯), 전임자는 봇 기록 0.5초 안쪽이라
 *  한 판에 묶여 다른 판 쉬운 도장을 못 보게 하지 않는다.
 *  missing = 아직 안 찍힌 도장(STAMP_KEYS 순서). 도장은 정규에서만 찍힌다 */
export type StageGoal = { id: string; missing: (typeof STAMP_KEYS)[number][] } | null;
export function nextGoal(recs: Readonly<Record<string, StageRecord>>): StageGoal {
  const id = nextStage(recs);
  if (id) return { id, missing: [] };
  const gaps = STAGES.map((d) => ({ id: d.id, missing: STAMP_KEYS.filter((k) => !hasStamp(recordOf(recs, d.id).stamps, k)) }));
  const tier = (k: string): number => (k === 'master' ? 2 : k === 'secret' ? 1 : 0);
  for (let i = 0; i <= 2; i++) {
    const g = gaps.find((x) => x.missing.some((k) => tier(k) === i));
    if (g) return g;
  }
  return null;
}

/** 쪽지가 가리키는 판 정의(다 찍었으면 마지막 판) */
export function nextStageDef(recs: Readonly<Record<string, StageRecord>>) {
  const id = nextGoal(recs)?.id;
  return STAGES.find((d) => d.id === id) ?? STAGES[STAGES.length - 1];
}

/** 그 판 대본의 첫 건물(용접한 층이 있는 판은 그 층이 있는 첫 건물). 보스판(대본 없음)은 그 지역 건물 */
export function siteBuilding(def: StageDef, face?: number): JobBuilding {
  const builds = parseScript(def.script).flatMap((st) => st.items).filter((it) => it.k === 'build');
  const b = builds.find((it) => it.welds) ?? builds[0];
  return { variant: 'building', theme: def.theme, floors: b?.floors ?? ARCADE_FLOORS, face, welds: b?.welds };
}

export function jobBuilding(job: JobId, f: HomeFacts, homeTheme: Theme): JobBuilding {
  switch (job) {
    case 'event': return { variant: 'butterbar', theme: homeTheme, floors: BUTTER_FLOORS };
    case 'tokoton': return { variant: 'building', theme: 'modern', floors: TOKOTON_FLOORS, face: f.runs };
    case 'ops': return { variant: 'building', theme: homeTheme, floors: OPS_FLOORS, face: f.runs };
    case 'arcade': return { variant: 'building', theme: homeTheme, floors: ARCADE_FLOORS, face: f.runs };
    case 'stage': return siteBuilding(nextStageDef(f.stages));
  }
}

/** 홈에서 조작 키 넷이 보일 얼굴 */
export function homeFaces(job: JobId, f: HomeFacts): KeyFaces {
  const label = confirmLabel(jobAction(job, f));
  const attack: KeyFace = { label, tone: label === '잠김' ? 'faint' : 'seal' };
  const turn = (text: string): KeyFace => (openJobs().length > 1 ? { label: text, tone: 'ink' } : { label: '', tone: 'rest' });
  return {
    jump: turn('이전'),
    guard: turn('다음'),
    attack,
    special: { label: '', tone: 'rest' },
  };
}

const SKY_LINE: Partial<Record<Weather, string>> = { rain: '비 오네', snow: '눈 온다', wind: '바람 세네', fog: '안 보여' };

/** 맑은 날 — 분마다 다른 말 */
const CLEAR_LINES = ['하암', '칼이 무디네', '다음은 어디지', '허리 펴고', '한 채만 더', '도면 어디 뒀지'] as const;

/** 홈 주인공을 가만두면 하는 말 — 날짜 → 새벽 → 날씨 순, 맑으면 아무 말 */
export function heroIdleLine(now: Date, sky: Weather): string {
  const day = `${now.getMonth() + 1}-${now.getDate()}`;
  if (day === '1-1') return '새해다';
  if (day === '12-25') return '성탄절인데';
  if (now.getHours() < 5) return '안 자?';
  return SKY_LINE[sky] ?? CLEAR_LINES[now.getMinutes() % CLEAR_LINES.length];
}

/**
 * 앱을 켜 둔 채 날이 바뀌었을 때(새벽 5시) 다시 그릴 화면. 폰은 앱을 밤새 살려 둔다 — 안 그리면 아침에 어제 미션과 「00:00:00」이 그대로 서 있고 출근 창이 안 뜬다.
 * 창 · 보상 연출 · 광고 · 결제 중이거나 날과 상관없는 화면(도감 · 설정)이면 null — 부르는 쪽이 본 날을 안 바꾸고 다음에 다시 묻는다
 */
export function dayTurn(seen: string, today: string, screen: string | null, busy: boolean): 'title' | 'missions' | 'shop' | null {
  if (seen === today || busy) return null;
  return screen === 'title' || screen === 'missions' || screen === 'shop' ? screen : null;
}
