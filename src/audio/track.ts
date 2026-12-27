// 지금 판에 깔 곡. null = 일부러 비운 정적.
import type { GameState } from '../core/types';
import type { BgmTrack } from './sfx';
import { BOSS } from '../config';

/** 1막 구역별 곡 — 순서는 ACT1.CHAPTER_THEMES와 같다 */
const ACT1_BGM: readonly BgmTrack[] = ['act1', 'market', 'ridge', 'coast'];

export function bgmFor(s: GameState): BgmTrack | null {
  const zone = ACT1_BGM[s.chapter] ?? 'act1';
  if (s.mode === 'stage') return s.lm || s.boss ? 'boss' : zone;
  if (s.mode === 'bonus') return 'butter';
  if (s.act2Phase === 'moon') return bossHush(s) ? null : 'boss';
  if (s.act2Phase === 'bolt' || s.act2Phase === 'rock') return 'bolt';
  if (s.mode === 'act2') return 'act2a';
  return zone;
}

/** 집행기 앞뒤의 정적(12-27) — 물고 온 층이 부서지는 틱에 곡이 첫 박부터 터지고, 부순 뒤엔 잔해 소리만 남긴다 */
function bossHush(s: GameState): boolean {
  const b = s.boss;
  return !b || b.st === 'defeated' || (b.st === 'enter' && b.stTick < BOSS.INTRO.BREAK);
}
