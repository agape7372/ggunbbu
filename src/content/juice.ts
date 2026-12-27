// 타격 의성어·밈 자막 — 정본 카피. 완파 「N층 철거!」 · 격파 「집행기 철거!」는 자막 판(screenfx)이 쓴다.
import type { SightId } from '../core/types';

/** HUD 밈. 렌더가 아직 안 붙인 자막. */
export const CAPTIONS = {
  pinned: '아이고',
  combo100: '실화냐',
  combo500: '그만하면 됩니다',
  combo999: '기계가 더 못 셉니다',
  record: '기록 돌파',
} as const;

/** 판 도중 점수 무기 문턱을 넘은 순간(아케이드 최고 기록이 그 문턱이 된다 — 판이 끝나면 들어온다) */
export const scoreWeaponCaption = (name: string): string => `${name} 들어옴`;
/** 다음 점수 무기 문턱 5만 점 앞(판당 한 번 · 소리 없음) — 마지막 구간을 밀어 준다 */
export const scoreWeaponNearCaption = (name: string): string => `${name}까지 5만`;
export const SCORE_WEAPON_NEAR = 50_000;

/** 완파 붓글씨 — 몇 층을 무너뜨렸는지가 정보다(판 없는 먹 붓글씨, 11-01). */
export const destroyedCaption = (floors: number): string => `${floors}층 철거!`;

/** 집행기를 부순 순간의 자막 판 — 완파와 같은 말투. 「작전성공」은 엔딩 도장이 찍는다(3초 사이에 같은 말을 두 번 하지 않는다) */
export const BOSS_CAPTION = '집행기 철거!';
/** 특별작전 명물이 쓰러진 순간 — 이 모드엔 엔딩 도장이 없다 */
export const LANDMARK_CAPTION = '작전성공';

/** 구역 명물 — 내려올 때 한 줄 · 처음 깼을 때 한 줄 · 깼을 때 자막 */
export const SIGHT_NAME: Readonly<Record<SightId, string>> = {
  bell: '종탑', wind: '바람탑', pagoda: '구층탑', crane: '타워크레인', mill: '풍차', wheel: '물레방아', drum: '큰북 누각', light: '등대',
};
export const sightNote = (id: SightId): string => `마지막 · ${SIGHT_NAME[id]}`;
export const sightFound = (id: SightId): string => `도감 · ${SIGHT_NAME[id]}`;
export const sightCaption = (id: SightId): string => `${SIGHT_NAME[id]} 철거!`;
