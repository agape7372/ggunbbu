// 건뿌 flavor 카피 단일 출구. 전투 수치 없음.

import type { Act2Phase, Mode } from '../core/types';
import { ACT2_INTRO, CHAPTER_LINES, ENDING_FULL_COMBO, ENDING_LINES } from './story';
import { ACT2_PHASES, BOSS_NAME, guestFound, ITEM_COPY, regionOf, TAGLINE, VAULT_AGAIN, VAULT_NAME, VAULT_PITY, WAZA_COPY, WELD_TELL } from './world';
import { butterEnd, EVENT_STAGES, isBanterRun, pickQuip, SCREENS, type EventId } from './screens';
import { BOSS_CAPTION, LANDMARK_CAPTION, CAPTIONS, destroyedCaption, sightCaption, sightFound, sightNote, scoreWeaponCaption, scoreWeaponNearCaption, SCORE_WEAPON_NEAR } from './juice';

export type { EventId };
export {
  ACT2_PHASES,
  BOSS_NAME,
  butterEnd,
  EVENT_STAGES,
  CAPTIONS, scoreWeaponCaption, scoreWeaponNearCaption, SCORE_WEAPON_NEAR,
  BOSS_CAPTION, LANDMARK_CAPTION, destroyedCaption, sightCaption, sightFound, sightNote,
  ENDING_FULL_COMBO,
  guestFound,
  ITEM_COPY,
  VAULT_NAME,
  WELD_TELL,
  VAULT_AGAIN,
  VAULT_PITY,
  isBanterRun,
  pickQuip,
  regionOf,
  SCREENS,
  TAGLINE,
  WAZA_COPY,
};

/** scenes.ts 가 쓰던 형태. 줄만 교체되고 키는 동일. */
export const STORY = {
  chapters: CHAPTER_LINES,
  intro: ACT2_INTRO,
  ending: ENDING_LINES,
} as const;

export function phaseBanner(phase: Act2Phase): readonly string[] {
  return ACT2_PHASES[phase].banner;
}

export function phaseName(phase: Act2Phase): string {
  return ACT2_PHASES[phase].name;
}

/** 야근의 시각 — 밤 9시에 시작해 30초가 한 시간(판이 2~3분에 끝나서, 더 느리면 다들 같은 시각에 퇴근한다). 버틴 만큼 시각이 늦어진다 */
export function overtimeClock(tick: number): string {
  const hour = (21 + Math.floor(tick / 1800)) % 24;
  const shown = `${hour % 12 || 12}시`;
  if (hour === 0 || hour >= 18) return `밤 ${shown}`;
  if (hour < 6) return `새벽 ${shown}`;
  if (hour < 12) return `아침 ${shown}`;
  return `낮 ${shown}`;
}

/** HUD 모드 한 줄. GameState.mode / chapter / act2Phase / tick 훅. */
export function hudModeLabel(
  mode: Mode,
  chapter: number,
  phase: Act2Phase | null,
  tick = 0,
): string {
  if (mode === 'bonus') return SCREENS.butter.short;
  if (mode === 'tokoton') return overtimeClock(tick);
  if (mode === 'act2' && phase) return ACT2_PHASES[phase].name;
  return regionOf(chapter).name;
}
