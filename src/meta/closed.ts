// 이번 출시에 닫은 일감(content/open.ts)을 해 본 사람인가 — 말없이 사라지면 고장으로 읽힌다. 홈에서 한 번만 알린다(scenes homeNudge).
import { isOpen, type ModeId } from '../content/open';
import { SCREENS } from '../content/screens';
import type { SaveData } from '../storage';

type Trace = Pick<SaveData, 'stages' | 'opsGrade' | 'bestTokoton' | 'weldBest' | 'tourBest' | 'butterBest' | 'stats'>;

const TRACES: readonly [mode: ModeId, name: string, played: (s: Trace) => boolean][] = [
  ['stage', '작업 지시서', (s) => Object.keys(s.stages).length > 0],
  ['ops', SCREENS.menu.ops, (s) => Object.keys(s.opsGrade).length > 0],
  ['tokoton', SCREENS.menu.tokoton, (s) => s.bestTokoton > 0],
  ['event', SCREENS.menu.event, (s) => s.stats.todays > 0 || s.weldBest > 0 || s.tourBest > 0 || Object.keys(s.butterBest).length > 0],
];

/** 해 본 적이 있는데 지금 닫혀 있는 일감 이름 */
export const closedPlayed = (s: Trace, open: (m: ModeId) => boolean = isOpen): string[] =>
  TRACES.filter(([mode, , played]) => !open(mode) && played(s)).map(([, name]) => name);
