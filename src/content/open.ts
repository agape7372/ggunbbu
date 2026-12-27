// 이번 출시에 여는 일감 — 여기 한 곳. 다시 열 때는 그 줄만 true로 바꾼다.
// 닫힌 일감은 홈 · 미션 · 실적 · 경력 · 도움말에서 빠진다. 코드와 저장된 기록은 그대로 둔다(이미 채운 실적은 받을 수 있다).

export type ModeId = 'arcade' | 'stage' | 'ops' | 'tokoton' | 'event';

export const OPEN: Record<ModeId, boolean> = {
  arcade: true,
  stage: false, // 작업 지시서
  ops: false, // 구역 작전
  tokoton: false, // 야근
  event: false, // 이벤트 스테이지(오늘의 현장 · 버터바 · 타워크레인 · 용접의 날)
};

export const isOpen = (mode: ModeId | undefined): boolean => !mode || OPEN[mode];

/** 「(지시서와 2막은 빼고)」의 앞말 — 지시서가 닫혀 있으면 2막만 남는다 */
export const STAGE_TOO = isOpen('stage') ? '지시서와 ' : '';
