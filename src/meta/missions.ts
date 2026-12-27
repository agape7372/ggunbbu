// 일일 미션·실적. 씬이 이벤트 요약을 넣고, 이 모듈은 날짜·카운트·수령만 담당.
// 일일 리셋 = KST 05:00. Math.random 금지 — dateKey 해시로 쉬움 1 · 보통 2 · 도전 1을 고른다.
// 실적은 부문(line)마다 단계 줄이다. 기존 id는 저장에 남아 있으니 바꾸지 않는다.

import { isOpen } from '../content/open';
import type { DailyState, MissionDef, MissionProgress } from './types';
import { ORBIT_MISSION_BASE, ORBIT_PER_AD, applyAdBoost } from './economy';

export type { DailyState, MissionDef, MissionProgress };

/** 진행 트랙. applyMissionEvent가 id 대신 이 키로 묶는다. */
export type MissionTrack =
  | 'destroy'
  | 'combo'
  | 'special'
  | 'survive'
  | 'ad'
  | 'act2'
  | 'moon'
  | 'butter'
  | 'pin'
  | 'revive'
  | 'crate'
  | 'guard'
  | 'play'
  | 'stageClear'
  | 'bareAct2'
  | 'bareMoon'
  | 'vault'
  | 'vaultBig'
  | 'vaultRun'
  | 'weld'
  | 'order'
  | 'guest'
  | 'sight'
  | 'perk';

export interface MissionEvent {
  kind: string;
  n?: number;
  combo?: number;
  zone?: string;
}

/** 오늘 일일 칸 — 칸마다 난이도. 쉬운 칸이 첫 판 안에 끝나 「오늘 하나는 했다」가 먼저 온다 */
export const DAILY_SLOTS: readonly (0 | 1 | 2)[] = [0, 1, 1, 2];
export const DAILY_PICK = DAILY_SLOTS.length;

export const DAILY_POOL: readonly MissionDef[] = [
  {
    id: 'destroy_15',
    kind: 'daily',
    title: '건물 열다섯 채',
    desc: '오늘 할당량. 완파만 센다.',
    goal: 15,
    rewardDust: 30,
    rewardOrbit: ORBIT_MISSION_BASE,
    tier: 1,
  },
  {
    id: 'combo_50',
    kind: 'daily',
    title: '콤보 50',
    desc: '한 판에서 끊지 않고 50.',
    goal: 50,
    rewardDust: 20,
    rewardOrbit: ORBIT_MISSION_BASE,
    tier: 1,
  },
  {
    id: 'special_1',
    kind: 'daily',
    title: '필살 한 번',
    desc: '게이지가 가득 차면 누른다.',
    goal: 1,
    rewardDust: 10,
    rewardOrbit: ORBIT_MISSION_BASE,
    tier: 0,
  },
  {
    id: 'survive_giwa',
    kind: 'daily',
    title: '기와능선에 닿기',
    desc: '제3구역에 닿는 순간 센다.',
    goal: 1,
    rewardDust: 60,
    rewardOrbit: 20,
    minChapter: 2,
    tier: 2,
  },
  {
    id: 'watch_ad',
    kind: 'daily',
    title: '광고 한 편',
    desc: '광고 보고 궤도조각 받기.',
    goal: 1,
    rewardDust: 0,
    rewardOrbit: ORBIT_PER_AD,
    tier: 1,
  },
  {
    id: 'destroy_8',
    kind: 'daily',
    title: '건물 여덟 채',
    desc: '짧은 할당. 완파만 센다.',
    goal: 8,
    rewardDust: 16,
    rewardOrbit: 8,
    tier: 0,
  },
  {
    id: 'combo_30',
    kind: 'daily',
    title: '콤보 30',
    desc: '한 판에서 끊지 않고 30.',
    goal: 30,
    rewardDust: 12,
    rewardOrbit: 8,
    tier: 0,
  },
  {
    id: 'crate_3',
    kind: 'daily',
    title: '보급 상자 셋',
    desc: '한 판이 아니어도 된다. 오늘 셋.',
    goal: 3,
    rewardDust: 15,
    rewardOrbit: 8,
    tier: 1,
  },
  { id: 'crate_1', kind: 'daily', title: '보급 상자 하나', desc: '떨어지면 줍는다.', goal: 1, rewardDust: 10, rewardOrbit: 8, tier: 0 },
  { id: 'vault_1', kind: 'daily', title: '금고 하나', desc: '문 달린 강철 층을 깬다.', goal: 1, rewardDust: 20, rewardOrbit: 12, tier: 1 },
  { id: 'weld_1', kind: 'daily', title: '용접한 층 가드로 깨기', desc: '용접한 층을 가드로 깬다.', goal: 1, rewardDust: 20, rewardOrbit: 12, tier: 1 },
  { id: 'order_2', kind: 'daily', title: '담당자 주문 둘', desc: '아케이드 중간에 무전으로 온다.', goal: 2, rewardDust: 20, rewardOrbit: 12, tier: 1 },
  { id: 'perk_2', kind: 'daily', title: '현장 조건 두 장', desc: '아케이드 도중에 오는 쪽지에서 고른다.', goal: 2, rewardDust: 20, rewardOrbit: 12, tier: 1 },
  { id: 'sight_1', kind: 'daily', title: '구역 명물 하나', desc: '구역 끝에 내려오는 명물을 깬다.', goal: 1, rewardDust: 60, rewardOrbit: 20, minChapter: 1, tier: 2 },
  { id: 'guest_3', kind: 'daily', title: '딸려 온 것 셋', desc: '간판이든 고양이든 붙은 층을 깬다.', goal: 3, rewardDust: 12, rewardOrbit: 8, tier: 0 },
  { id: 'play_2', kind: 'daily', title: '두 판 출근', desc: '어느 판이든 두 번 시작한다.', goal: 2, rewardDust: 12, rewardOrbit: 8, tier: 0 },
  { id: 'guard_5', kind: 'daily', title: '가드 다섯 번', desc: '건물을 튕겨 올린다.', goal: 5, rewardDust: 20, rewardOrbit: 12, tier: 1 },
  { id: 'special_3', kind: 'daily', title: '필살 세 번', desc: '오늘 합쳐서 셋.', goal: 3, rewardDust: 20, rewardOrbit: 12, tier: 1 },
  { id: 'destroy_40', kind: 'daily', title: '건물 마흔 채', desc: '오늘 합쳐서 마흔.', goal: 40, rewardDust: 60, rewardOrbit: 20, tier: 2 },
  { id: 'combo_100d', kind: 'daily', title: '콤보 100', desc: '한 판에서 끊지 않고 100.', goal: 100, rewardDust: 50, rewardOrbit: 20, tier: 2 },
  { id: 'guard_20', kind: 'daily', title: '가드 스무 번', desc: '오늘 합쳐서 스물.', goal: 20, rewardDust: 50, rewardOrbit: 20, tier: 2 },
  { id: 'stage_clear', kind: 'daily', title: '지시서 한 장', desc: '작업 지시서를 끝낸다. 난이도는 상관없다.', goal: 1, rewardDust: 60, rewardOrbit: 20, tier: 2, mode: 'stage' },
];

export const ACHIEVES: readonly MissionDef[] = [
  {
    id: 'first_act2',
    kind: 'achieve',
    title: '2막 입성',
    desc: '2막에 들어간다. 집행기가 기다린다.',
    goal: 1,
    rewardDust: 50,
    rewardOrbit: ORBIT_MISSION_BASE * 2,
    line: '2막',
  },
  {
    id: 'moon_clear',
    kind: 'achieve',
    title: '집행기 격파',
    desc: '집행기를 부수고 집행을 멈춘다.',
    goal: 1,
    rewardDust: 80,
    rewardOrbit: ORBIT_MISSION_BASE * 3,
    line: '2막',
  },
  {
    id: 'combo_100',
    kind: 'achieve',
    title: '콤보 100',
    desc: '실화냐.',
    goal: 100,
    rewardDust: 40,
    rewardOrbit: ORBIT_MISSION_BASE,
    line: '콤보',
  },
  { id: 'combo_300', kind: 'achieve', title: '콤보 300', desc: '손목은 괜찮습니까.', goal: 300, rewardDust: 60, rewardOrbit: ORBIT_MISSION_BASE, rewardItems: { waza: 1 }, line: '콤보' },
  {
    id: 'combo_500',
    kind: 'achieve',
    title: '콤보 500',
    desc: '그만하면 됩니다.',
    goal: 500,
    rewardDust: 80,
    rewardOrbit: ORBIT_MISSION_BASE * 2,
    line: '콤보',
  },
  {
    id: 'combo_999',
    kind: 'achieve',
    title: '콤보 999',
    desc: '기계가 더 못 셉니다.',
    goal: 999,
    rewardDust: 120,
    rewardOrbit: ORBIT_MISSION_BASE * 4,
    line: '콤보',
  },
  {
    id: 'butter_perfect',
    kind: 'achieve',
    title: '버터바 완벽',
    desc: '시간 안에 다 부순다.',
    goal: 1,
    rewardDust: 40,
    rewardOrbit: ORBIT_MISSION_BASE * 2,
    line: '버터',
    mode: 'event',
  },
  {
    id: 'pin_escape',
    kind: 'achieve',
    title: '깔림 탈출',
    desc: '깔린 데서 한 번 빠져나온다.',
    goal: 1,
    rewardDust: 20,
    rewardOrbit: ORBIT_MISSION_BASE,
    line: '깔림',
  },
  {
    id: 'revive_3',
    kind: 'achieve',
    title: '한 판 부활 셋',
    desc: '한 판에서 세 번 되살아난다.',
    goal: 3,
    rewardDust: 40,
    rewardOrbit: ORBIT_MISSION_BASE,
    line: '부활',
  },
  { id: 'ach_b100', kind: 'achieve', title: '철거 100채', desc: '평생 누적.', goal: 100, rewardDust: 40, rewardOrbit: 12, line: '철거', stat: 'buildings' },
  { id: 'ach_b500', kind: 'achieve', title: '철거 500채', desc: '평생 누적.', goal: 500, rewardDust: 80, rewardOrbit: 20, rewardItems: { life: 1 }, line: '철거', stat: 'buildings' },
  { id: 'ach_b2000', kind: 'achieve', title: '철거 2,000채', desc: '평생 누적.', goal: 2000, rewardDust: 150, rewardOrbit: 40, rewardItems: { life: 2 }, line: '철거', stat: 'buildings' },
  { id: 'ach_b5000', kind: 'achieve', title: '철거 5,000채', desc: '평생 누적.', goal: 5000, rewardDust: 250, rewardOrbit: 60, rewardItems: { waza: 3 }, line: '철거', stat: 'buildings' },
  { id: 'ach_b10000', kind: 'achieve', title: '철거 10,000채', desc: '동네가 비었습니다.', goal: 10000, rewardDust: 400, rewardOrbit: 100, line: '철거', stat: 'buildings' },
  { id: 'ach_s10', kind: 'achieve', title: '필살 10번', desc: '평생 누적.', goal: 10, rewardDust: 30, rewardOrbit: 12, line: '필살', stat: 'specials' },
  { id: 'ach_s50', kind: 'achieve', title: '필살 50번', desc: '평생 누적.', goal: 50, rewardDust: 60, rewardOrbit: 20, rewardItems: { waza: 2 }, line: '필살', stat: 'specials' },
  { id: 'ach_s200', kind: 'achieve', title: '필살 200번', desc: '평생 누적.', goal: 200, rewardDust: 120, rewardOrbit: 40, rewardItems: { waza: 3 }, line: '필살', stat: 'specials' },
  { id: 'ach_s1000', kind: 'achieve', title: '필살 1,000번', desc: '평생 누적.', goal: 1000, rewardDust: 300, rewardOrbit: 80, line: '필살', stat: 'specials' },
  { id: 'ach_g20', kind: 'achieve', title: '가드 20번', desc: '평생 누적.', goal: 20, rewardDust: 30, rewardOrbit: 12, line: '가드', stat: 'guards' },
  { id: 'ach_g100', kind: 'achieve', title: '가드 100번', desc: '평생 누적.', goal: 100, rewardDust: 60, rewardOrbit: 20, rewardItems: { life: 1 }, line: '가드', stat: 'guards' },
  { id: 'ach_g500', kind: 'achieve', title: '가드 500번', desc: '평생 누적.', goal: 500, rewardDust: 150, rewardOrbit: 50, rewardItems: { life: 2 }, line: '가드', stat: 'guards' },
  { id: 'ach_st1', kind: 'achieve', title: '지시서 1장', desc: '서로 다른 지시서를 끝낸다.', goal: 1, rewardDust: 40, rewardOrbit: 12, rewardItems: { waza: 1 }, line: '지시서', stat: 'stageClears', mode: 'stage' },
  { id: 'ach_st5', kind: 'achieve', title: '지시서 5장', desc: '서로 다른 지시서를 끝낸다.', goal: 5, rewardDust: 100, rewardOrbit: 30, rewardItems: { dust2x: 2 }, line: '지시서', stat: 'stageClears', mode: 'stage' },
  { id: 'ach_st13', kind: 'achieve', title: '지시서 전부', desc: '열세 장을 다 끝낸다.', goal: 13, rewardDust: 300, rewardOrbit: 80, line: '지시서', stat: 'stageClears', mode: 'stage' },
  { id: 'ach_sp10', kind: 'achieve', title: '정규 도장 10개', desc: '작업 지시서 도장을 모은다.', goal: 10, rewardDust: 60, rewardOrbit: 20, line: '도장', stat: 'stageStamps', mode: 'stage' },
  { id: 'ach_sp25', kind: 'achieve', title: '정규 도장 25개', desc: '작업 지시서 도장을 모은다.', goal: 25, rewardDust: 150, rewardOrbit: 40, line: '도장', stat: 'stageStamps', mode: 'stage' },
  { id: 'ach_sp40', kind: 'achieve', title: '정규 도장 40개', desc: '작업 지시서 도장을 모은다.', goal: 40, rewardDust: 300, rewardOrbit: 80, line: '도장', stat: 'stageStamps', mode: 'stage' },
  { id: 'ach_bo1', kind: 'achieve', title: '명물 첫 격파', desc: '명물이나 집행기를 쓰러뜨린다.', goal: 1, rewardDust: 40, rewardOrbit: 12, line: '명물', stat: 'bosses' },
  { id: 'ach_bo5', kind: 'achieve', title: '명물 5번', desc: '평생 누적.', goal: 5, rewardDust: 80, rewardOrbit: 25, rewardItems: { life: 1 }, line: '명물', stat: 'bosses' },
  { id: 'ach_bo20', kind: 'achieve', title: '명물 20번', desc: '평생 누적.', goal: 20, rewardDust: 200, rewardOrbit: 60, line: '명물', stat: 'bosses' },
  { id: 'ach_bk15', kind: 'achieve', title: '도감 15칸', desc: '열다섯 칸을 채운다.', goal: 15, rewardDust: 60, rewardOrbit: 20, line: '도감', stat: 'book' },
  { id: 'ach_bk20', kind: 'achieve', title: '도감 20칸', desc: '전용 칼빛 불씨.', goal: 20, rewardDust: 100, rewardOrbit: 30, owns: ['ember'], line: '도감', stat: 'book' },
  { id: 'ach_bk25', kind: 'achieve', title: '도감 25칸', desc: '전용 졸라맨 잿빛.', goal: 25, rewardDust: 150, rewardOrbit: 40, owns: ['ash'], line: '도감', stat: 'book' },
  { id: 'ach_bk30', kind: 'achieve', title: '도감 30칸', desc: '수집가입니다.', goal: 30, rewardDust: 300, rewardOrbit: 80, line: '도감', stat: 'book' },
  { id: 'ach_bk40', kind: 'achieve', title: '도감 40칸', desc: '창고가 모자란다.', goal: 40, rewardDust: 500, rewardOrbit: 120, line: '도감', stat: 'book' },
  { id: 'ach_bk46', kind: 'achieve', title: '도감 46칸', desc: '마흔여섯 칸을 채웠다.', goal: 46, rewardDust: 0, rewardOrbit: 300, line: '도감', stat: 'book' },
  { id: 'ach_bk60', kind: 'achieve', title: '도감 60칸', desc: '선반을 하나 더 놓았다.', goal: 60, rewardDust: 0, rewardOrbit: 150, line: '도감', stat: 'book' },
  { id: 'ach_bk80', kind: 'achieve', title: '도감 80칸', desc: '빈칸이 더 눈에 띈다.', goal: 80, rewardDust: 0, rewardOrbit: 200, line: '도감', stat: 'book' },
  { id: 'ach_bk95', kind: 'achieve', title: '도감 95칸', desc: '박물관을 차려도 된다.', goal: 95, rewardDust: 0, rewardOrbit: 300, line: '도감', stat: 'book' },
  { id: 'ach_w3', kind: 'achieve', title: '무기 셋', desc: '무기 세 자루를 갖는다.', goal: 3, rewardDust: 50, rewardOrbit: 15, line: '무기', stat: 'weapons' },
  { id: 'ach_w6', kind: 'achieve', title: '무기 여섯', desc: '무기 여섯 자루를 갖는다.', goal: 6, rewardDust: 120, rewardOrbit: 30, line: '무기', stat: 'weapons' },
  { id: 'ach_w12', kind: 'achieve', title: '무기 열둘', desc: '무기 열두 자루를 갖는다.', goal: 12, rewardDust: 300, rewardOrbit: 80, line: '무기', stat: 'weapons' },
  { id: 'ach_r10', kind: 'achieve', title: '10판 출근', desc: '평생 누적.', goal: 10, rewardDust: 30, rewardOrbit: 12, line: '근속', stat: 'runs' },
  { id: 'ach_r50', kind: 'achieve', title: '50판 출근', desc: '평생 누적.', goal: 50, rewardDust: 80, rewardOrbit: 25, rewardItems: { dust2x: 2 }, line: '근속', stat: 'runs' },
  { id: 'ach_r200', kind: 'achieve', title: '200판 출근', desc: '평생 누적.', goal: 200, rewardDust: 200, rewardOrbit: 60, line: '근속', stat: 'runs' },
  { id: 'ach_l1', kind: 'achieve', title: '3급 자격', desc: '철거 자격을 딴다.', goal: 1, rewardDust: 60, rewardOrbit: 20, line: '자격', stat: 'license' },
  { id: 'ach_l2', kind: 'achieve', title: '2급 자격', desc: '철거 자격을 딴다.', goal: 2, rewardDust: 150, rewardOrbit: 40, line: '자격', stat: 'license' },
  { id: 'ach_l3', kind: 'achieve', title: '1급 자격', desc: '철거 자격을 딴다.', goal: 3, rewardDust: 300, rewardOrbit: 80, line: '자격', stat: 'license' },
  { id: 'bare_act2', kind: 'achieve', title: '맨손 2막', desc: '예비 목숨 · 필살 충전 없이 2막에 들어간다.', goal: 1, rewardDust: 80, rewardOrbit: 25, line: '맨손' },
  { id: 'bare_moon', kind: 'achieve', title: '맨손 격파', desc: '예비 목숨 · 필살 충전 없이 집행기를 쓰러뜨린다.', goal: 1, rewardDust: 200, rewardOrbit: 60, line: '맨손' },
  // 3판 4 — 끝에 붙인다(기존 도장 자리가 안 밀리게). 실적 도장 격자 3열 × 6줄 = 18줄
  { id: 'ach_t7', kind: 'achieve', title: '출장 7일', desc: '오늘의 현장을 7일 끝낸다.', goal: 7, rewardDust: 60, rewardOrbit: 15, rewardItems: { waza: 1 }, line: '출장', stat: 'todays', mode: 'event' },
  { id: 'ach_t30', kind: 'achieve', title: '출장 30일', desc: '오늘의 현장을 30일 끝낸다.', goal: 30, rewardDust: 150, rewardOrbit: 40, rewardItems: { dust2x: 2 }, line: '출장', stat: 'todays', mode: 'event' },
  { id: 'ach_t100', kind: 'achieve', title: '출장 100일', desc: '오늘의 현장을 100일 끝낸다.', goal: 100, rewardDust: 300, rewardOrbit: 80, line: '출장', stat: 'todays', mode: 'event' },
  { id: 'ach_k10', kind: 'achieve', title: '장비 10판', desc: '평생 누적.', goal: 10, rewardDust: 40, rewardOrbit: 12, rewardItems: { life: 1 }, line: '장비', stat: 'kitRuns' },
  { id: 'ach_k50', kind: 'achieve', title: '장비 50판', desc: '평생 누적.', goal: 50, rewardDust: 80, rewardOrbit: 20, rewardItems: { waza: 2 }, line: '장비', stat: 'kitRuns' },
  { id: 'ach_k200', kind: 'achieve', title: '장비 200판', desc: '평생 누적.', goal: 200, rewardDust: 150, rewardOrbit: 40, rewardItems: { life: 2, waza: 2 }, line: '장비', stat: 'kitRuns' },
  // 9판 금고 — 누적 · 노다지(꽉 찬 금고) · 한 판 셋(금맥과 같은 광산 말)(세 부문이라 도장 격자 3열이 그대로 맞는다)
  { id: 'ach_v10', kind: 'achieve', title: '금고 10개', desc: '평생 누적.', goal: 10, rewardDust: 40, rewardOrbit: 12, line: '금고', stat: 'vaults' },
  { id: 'ach_v50', kind: 'achieve', title: '금고 50개', desc: '평생 누적.', goal: 50, rewardDust: 80, rewardOrbit: 20, rewardItems: { dust2x: 1 }, line: '금고', stat: 'vaults' },
  { id: 'ach_v200', kind: 'achieve', title: '금고 200개', desc: '평생 누적.', goal: 200, rewardDust: 150, rewardOrbit: 40, rewardItems: { dust2x: 2 }, line: '금고', stat: 'vaults' },
  { id: 'vault_big', kind: 'achieve', title: '꽉 찬 금고', desc: '먼지가 꽉 찬 금고를 연다. 전용 칼빛 놋쇠.', goal: 1, rewardDust: 30, rewardOrbit: ORBIT_MISSION_BASE, owns: ['brass'], line: '노다지' },
  { id: 'vault_run3', kind: 'achieve', title: '한 판 금고 셋', desc: '한 판에서 금고 셋을 연다.', goal: 3, rewardDust: 40, rewardOrbit: ORBIT_MISSION_BASE, line: '금맥' },
  // 12판 — 용접한 층 · 딸려 온 것 · 현장 조건(세 부문이라 격자 3열이 그대로 맞는다)
  { id: 'ach_x10', kind: 'achieve', title: '용접한 층 10번', desc: '가드로 깬다.', goal: 10, rewardDust: 40, rewardOrbit: 12, line: '용접', stat: 'welds' },
  { id: 'ach_x50', kind: 'achieve', title: '용접한 층 50번', desc: '가드로 깬다.', goal: 50, rewardDust: 80, rewardOrbit: 20, rewardItems: { life: 1 }, line: '용접', stat: 'welds' },
  { id: 'ach_x200', kind: 'achieve', title: '용접한 층 200번', desc: '가드로 깬다.', goal: 200, rewardDust: 150, rewardOrbit: 40, rewardItems: { life: 2 }, line: '용접', stat: 'welds' },
  { id: 'ach_q30', kind: 'achieve', title: '딸려 온 것 30번', desc: '딸려 온 것이 붙은 층을 깬다.', goal: 30, rewardDust: 40, rewardOrbit: 12, line: '딸림', stat: 'guests' },
  { id: 'ach_q150', kind: 'achieve', title: '딸려 온 것 150번', desc: '딸려 온 것이 붙은 층을 깬다.', goal: 150, rewardDust: 80, rewardOrbit: 20, rewardItems: { dust2x: 1 }, line: '딸림', stat: 'guests' },
  { id: 'ach_q500', kind: 'achieve', title: '딸려 온 것 500번', desc: '딸려 온 것이 붙은 층을 깬다.', goal: 500, rewardDust: 150, rewardOrbit: 40, rewardItems: { dust2x: 2 }, line: '딸림', stat: 'guests' },
  { id: 'ach_p5', kind: 'achieve', title: '현장 조건 5번', desc: '판 중간에 조건을 고른다.', goal: 5, rewardDust: 40, rewardOrbit: 12, line: '조건', stat: 'perks' },
  { id: 'ach_p25', kind: 'achieve', title: '현장 조건 25번', desc: '판 중간에 조건을 고른다.', goal: 25, rewardDust: 80, rewardOrbit: 20, rewardItems: { waza: 1 }, line: '조건', stat: 'perks' },
  { id: 'ach_p100', kind: 'achieve', title: '현장 조건 100번', desc: '판 중간에 조건을 고른다.', goal: 100, rewardDust: 150, rewardOrbit: 40, rewardItems: { waza: 2 }, line: '조건', stat: 'perks' },
  // 12-26 아케이드만 여는 출시 — 기록 대검 문턱(30 · 60 · 100 · 150만) 사이를 메운다
  { id: 'ach_sc20', kind: 'achieve', title: '20만 점', desc: '아케이드 한 판에서 넘긴다.', goal: 200_000, rewardDust: 40, rewardOrbit: 12, line: '점수', stat: 'best' },
  { id: 'ach_sc50', kind: 'achieve', title: '50만 점', desc: '아케이드 한 판에서 넘긴다.', goal: 500_000, rewardDust: 100, rewardOrbit: 25, rewardItems: { waza: 1 }, line: '점수', stat: 'best' },
  { id: 'ach_sc80', kind: 'achieve', title: '80만 점', desc: '아케이드 한 판에서 넘긴다.', goal: 800_000, rewardDust: 180, rewardOrbit: 45, rewardItems: { life: 1 }, line: '점수', stat: 'best' },
  { id: 'ach_sc120', kind: 'achieve', title: '120만 점', desc: '아케이드 한 판에서 넘긴다.', goal: 1_200_000, rewardDust: 300, rewardOrbit: 80, line: '점수', stat: 'best' },
];

export const TRACK_BY_ID: Readonly<Record<string, MissionTrack>> = {
  destroy_15: 'destroy',
  destroy_8: 'destroy',
  combo_50: 'combo',
  combo_30: 'combo',
  special_1: 'special',
  survive_giwa: 'survive',
  watch_ad: 'ad',
  first_act2: 'act2',
  moon_clear: 'moon',
  combo_100: 'combo',
  combo_500: 'combo',
  combo_999: 'combo',
  butter_perfect: 'butter',
  pin_escape: 'pin',
  revive_3: 'revive',
  crate_3: 'crate',
  crate_1: 'crate',
  vault_1: 'vault',
  vault_big: 'vaultBig',
  vault_run3: 'vaultRun',
  weld_1: 'weld',
  order_2: 'order',
  guest_3: 'guest',
  sight_1: 'sight',
  perk_2: 'perk',
  play_2: 'play',
  guard_5: 'guard',
  guard_20: 'guard',
  special_3: 'special',
  destroy_40: 'destroy',
  combo_100d: 'combo',
  stage_clear: 'stageClear',
  combo_300: 'combo',
  bare_act2: 'bareAct2',
  bare_moon: 'bareMoon',
};

/** 생존 미션이 인정하는 구역 키(scenes가 보내는 zoneSurvive.zone). */
export const SURVIVE_ZONES: Readonly<Record<string, readonly string[]>> = {
  survive_giwa: ['eastasia'],
};

const DEFS_BY_ID: ReadonlyMap<string, MissionDef> = new Map(
  [...DAILY_POOL, ...ACHIEVES].map((d) => [d.id, d]),
);

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
/** 일일 미션이 바뀌는 KST 시각 */
const ROLLOVER_HOUR = 5;

/** FNV-1a 32비트. 일일 추첨 시드. */
export function hash32(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/** KST 05:00 경계의 YYYY-MM-DD. UTC+9에서 5시간을 뺀 뒤 날짜. */
export function kstDateKey(nowMs: number): string {
  const shifted = nowMs + KST_OFFSET_MS - ROLLOVER_HOUR * 60 * 60 * 1000;
  const d = new Date(shifted);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 다음에 일일 미션이 바뀌는 시각(ms) — 미션 탭의 남은 시간 */
export function nextRollover(nowMs: number): number {
  const dayMs = 86_400_000;
  return nowMs + dayMs - ((nowMs + KST_OFFSET_MS - ROLLOVER_HOUR * 3_600_000) % dayMs);
}

export function defById(id: string): MissionDef | undefined {
  return DEFS_BY_ID.get(id);
}

/** dateKey 해시로 칸마다(DAILY_SLOTS) 그 난이도 풀에서 중복 없이 고른다. avoid(어제 것)는 뒤로 미룬다. */
export function pickDailyIds(dateKey: string, allowAd = true, reached = 3, avoid: readonly string[] = []): string[] {
  // 08-30: 광고 경로가 없는 환경(웹)에선 'ad' 트랙 미션이 영구 미달성이 된다 — 풀에서 제외
  // C6: 구역 조건 미션은 그 구역에 닿은 사람에게만 — 신규 플레이어가 못 깨는 항목을 안 낸다
  const pool = DAILY_POOL.filter((d) => isOpen(d.mode) && (allowAd || TRACK_BY_ID[d.id] !== 'ad') && (d.minChapter ?? 0) <= reached);
  const ids = pool.map((d) => d.id);
  let seed = hash32(dateKey);
  for (let i = ids.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = (seed >>> 8) % (i + 1); // 이 난수는 아래 자리가 약하다 — 그대로 쓰면 어떤 미션은 세 배 자주 나온다
    const tmp = ids[i];
    ids[i] = ids[j];
    ids[j] = tmp;
  }
  // 섞은 순서에서 칸마다 그 난이도의 첫 것을 집는다
  const out: string[] = [];
  for (const tier of DAILY_SLOTS) {
    const left = ids.filter((id) => !out.includes(id) && DEFS_BY_ID.get(id)?.tier === tier);
    const hit = left.find((id) => !avoid.includes(id)) ?? left[0];
    if (hit) out.push(hit);
  }
  return out;
}

/** 날짜가 같으면 동일 참조. 다음 날이거나 null이면 해시로 새로 뽑는다. 시계를 되돌린 날짜로는 다시 안 뽑는다. */
export function ensureDaily(state: DailyState | null, nowMs: number, allowAd = true, reached = 3): DailyState {
  const dateKey = kstDateKey(nowMs);
  if (state && state.dateKey >= dateKey) {
    // 광고 경로가 사라진 환경에서 이미 뽑힌 광고 미션은 그날 안에 영구 미달성 — 그 항목만 걷어낸다
    // 걷은 자리는 광고 없는 같은 날 뽑기에서 아직 없는 것으로 채운다 — 칸이 줄면 일당 둘째 단계에 못 닿는다
    // 닫힌 일감의 미션(content/open.ts)도 같다 — 이미 채운 것은 남겨 받게 한다
    const dead = (p: MissionProgress): boolean => (!allowAd && TRACK_BY_ID[p.id] === 'ad') || (!isOpen(DEFS_BY_ID.get(p.id)?.mode) && !p.claimed && p.count < goalOf(p.id));
    if (state.items.some(dead)) {
      const spare = pickDailyIds(state.dateKey, allowAd, reached).filter((id) => !state.items.some((p) => p.id === id));
      const items = state.items.flatMap((p) => {
        if (!dead(p)) return [p];
        const id = spare.shift();
        return id ? [blankProgress(id)] : [];
      });
      return { dateKey: state.dateKey, items };
    }
    return state;
  }
  return {
    dateKey,
    items: pickDailyIds(dateKey, allowAd, reached, state?.items.map((p) => p.id)).map(blankProgress),
  };
}

const isReady = (p: MissionProgress): boolean => p.count >= goalOf(p.id);

/** 지금 받을 수 있는 미션 수(일일 + 업적) — 미션 탭의 점 배지 */
export function claimableCount(daily: DailyState | null, achieves: readonly MissionProgress[]): number {
  const all = [...(daily?.items ?? []), ...achieves];
  return all.filter((p) => !p.claimed && isReady(p)).length;
}

/** 오늘 일일 미션 중 채운 수 / 전체 — 타이틀의 「오늘 N/4」. 받은 것도 채운 것이다. */
export function dailyDone(daily: DailyState | null): { done: number; total: number } {
  const items = daily?.items ?? [];
  return { done: items.filter(isReady).length, total: items.length };
}

export function initAchieveProgress(): MissionProgress[] {
  return ACHIEVES.map((d) => blankProgress(d.id));
}

/** 보여 줄 실적 — 열린 일감의 것 + 닫혔어도 이미 채운 것(받은 기록 · 받을 보상을 안 숨긴다) */
export function shownAchieves(list: readonly MissionProgress[]): MissionDef[] {
  return ACHIEVES.filter((d) => {
    if (isOpen(d.mode)) return true;
    const p = list.find((x) => x.id === d.id);
    return !!p && (p.claimed || p.count >= d.goal);
  });
}

/** 저장의 실적을 지금 목록에 맞춘다 — 받은 기록은 살리고, 새 실적은 빈 칸으로, 없어진 id는 버린다 */
export function mergeAchieves(saved: readonly MissionProgress[]): MissionProgress[] {
  return ACHIEVES.map((d) => saved.find((p) => p.id === d.id) ?? blankProgress(d.id));
}

/**
 * 이벤트 종류 → 카운트 갱신(제자리 변이).
 * stackDestroy / special / hit·floorCollapse(combo) / adWatched
 * + moonClear / act2Enter / butterPerfect / pinEscape / revive
 * + zoneSurvive / runStart(부활 런 리셋) / supply(보급 상자)  (clingSlash는 08-30 cling 삭제와 함께 제거)
 * + guardBounce·guardAirBounce / stageClear / bareAct2 / bareMoon
 * Returns the daily ids this event just filled (not ready before, ready now). Claimed ones never come back.
 */
export function applyMissionEvent(
  daily: DailyState,
  achieves: MissionProgress[],
  event: MissionEvent,
): string[] {
  const was = new Set(daily.items.filter(isReady).map((p) => p.id));
  applyOne(daily, achieves, event);
  return daily.items.filter((p) => isReady(p) && !was.has(p.id)).map((p) => p.id);
}

function applyOne(daily: DailyState, achieves: MissionProgress[], event: MissionEvent): void {
  const kind = event.kind;
  if (kind === 'runStart') {
    resetUnclaimedTrack(achieves, 'revive');
    resetUnclaimedTrack(achieves, 'vaultRun');
    addOnTrack(daily.items, 'play', 1);
    return;
  }
  if (kind === 'guardBounce' || kind === 'guardAirBounce') {
    addOnTrack(daily.items, 'guard', 1);
    return;
  }
  if (kind === 'stageClear') {
    addOnTrack(daily.items, 'stageClear', 1);
    return;
  }
  if (kind === 'bareAct2' || kind === 'bareMoon') {
    addOnTrack(achieves, kind, 1);
    return;
  }
  if (kind === 'stackDestroy') {
    addOnTrack(daily.items, 'destroy', 1);
    return;
  }
  if (kind === 'special') {
    addOnTrack(daily.items, 'special', amt(event, 1));
    return;
  }
  if (kind === 'hit' || kind === 'floorCollapse') {
    const combo = event.combo ?? event.n;
    if (combo != null && combo > 0) {
      maxOnTrack(daily.items, 'combo', combo);
      maxOnTrack(achieves, 'combo', combo);
    }
    return;
  }
  if (kind === 'supply') {
    addOnTrack(daily.items, 'crate', 1);
    return;
  }
  if (kind === 'vault') {
    addOnTrack(daily.items, 'vault', 1);
    addOnTrack(achieves, 'vaultRun', 1);
    if (event.n === 2) addOnTrack(achieves, 'vaultBig', 1);
    return;
  }
  if (kind === 'order') {
    if (event.n === 1) addOnTrack(daily.items, 'order', 1); // 1 = 해냈다
    return;
  }
  if (kind === 'weld') {
    if (event.n === 2) addOnTrack(daily.items, 'weld', 1); // 2 = 가드로 갈랐다
    return;
  }
  if (kind === 'guest') {
    addOnTrack(daily.items, 'guest', 1);
    return;
  }
  if (kind === 'sight') {
    if (event.n === 1) addOnTrack(daily.items, 'sight', 1); // 0 = 내려온다 · 1 = 깼다
    return;
  }
  if (kind === 'perkPick') {
    addOnTrack(daily.items, 'perk', 1);
    return;
  }
  if (kind === 'adWatched') {
    addOnTrack(daily.items, 'ad', amt(event, 1));
    return;
  }
  if (kind === 'zoneSurvive') {
    addSurvive(daily.items, event.zone);
    return;
  }
  if (kind === 'moonClear') {
    addOnTrack(achieves, 'moon', amt(event, 1));
    return;
  }
  if (kind === 'act2Enter') {
    addOnTrack(achieves, 'act2', amt(event, 1));
    return;
  }
  if (kind === 'butterPerfect') {
    addOnTrack(achieves, 'butter', amt(event, 1));
    return;
  }
  if (kind === 'pinEscape') {
    addOnTrack(achieves, 'pin', amt(event, 1));
    return;
  }
  if (kind === 'revive') {
    addOnTrack(achieves, 'revive', amt(event, 1));
  }
}

/**
 * 수령. 이미 수령했거나 미달이면 throw하지 않고 0을 돌려준다.
 * boost면 먼지·궤도 2배.
 */
export function claim(
  progress: MissionProgress,
  def: MissionDef,
  boost: boolean,
): { dust: number; orbit: number } {
  if (progress.claimed || progress.count < def.goal) {
    return { dust: 0, orbit: 0 };
  }
  progress.claimed = true;
  return {
    dust: applyAdBoost(def.rewardDust, boost),
    orbit: applyAdBoost(def.rewardOrbit, boost),
  };
}





/** id에 n을 더한다. 목표는 넘지 않는다. 새 객체. */


function blankProgress(id: string): MissionProgress {
  return { id, count: 0, claimed: false };
}

function amt(event: MissionEvent, fallback: number): number {
  const n = event.n;
  if (n == null) return fallback;
  const t = Math.trunc(n);
  return t > 0 ? t : fallback;
}

function goalOf(id: string): number {
  return DEFS_BY_ID.get(id)?.goal ?? Number.POSITIVE_INFINITY;
}

function addOnTrack(list: MissionProgress[], track: MissionTrack, n: number): void {
  if (n <= 0) return;
  for (const p of list) {
    if (p.claimed) continue;
    if (TRACK_BY_ID[p.id] !== track) continue;
    p.count = Math.min(goalOf(p.id), p.count + n);
  }
}

function maxOnTrack(list: MissionProgress[], track: MissionTrack, v: number): void {
  if (v <= 0) return;
  for (const p of list) {
    if (p.claimed) continue;
    if (TRACK_BY_ID[p.id] !== track) continue;
    p.count = Math.min(goalOf(p.id), Math.max(p.count, v));
  }
}

function addSurvive(list: MissionProgress[], zone: string | undefined): void {
  for (const p of list) {
    if (p.claimed) continue;
    if (TRACK_BY_ID[p.id] !== 'survive') continue;
    if (zone) {
      const ok = SURVIVE_ZONES[p.id];
      if (ok && !ok.includes(zone)) continue;
    }
    p.count = Math.min(goalOf(p.id), p.count + 1);
  }
}

function resetUnclaimedTrack(list: MissionProgress[], track: MissionTrack): void {
  for (const p of list) {
    if (p.claimed) continue;
    if (TRACK_BY_ID[p.id] !== track) continue;
    if (p.count < goalOf(p.id)) p.count = 0;
  }
}
