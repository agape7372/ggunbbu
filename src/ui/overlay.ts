// 표지 / 홈 / 이야기 / 일시정지 / 설정 / 버터바 / 결과 셋(철거 실패 · 작전 결과 · 엔딩) / 미션·상점·작전 겉 틀 + 확인 창 + 알림.
// 콘셉트 「먹 한 획」(style.css 머리말) — 화면은 붓으로 그은 만화 컷이고, 넘어갈 때 칼이 지금 화면을 사선으로 가른다(ui/cut.ts).
// 새 화면은 .anim(처음 들어옴) · .anim2(홈으로 돌아옴)로 차례 등장한다. 같은 화면을 다시 그릴 땐 안무를 떼고 그린다.
// 원작 UI 카피 미사용 — 건뿌 병맛 한국어만.

import type { SaveData, SaveSettings } from '../storage';
import { HAT, SUPPLY, TICK } from '../config';
import { SCREENS } from '../content';
import { EVENT_STAGES, type EventId } from '../content';
import { playSfx } from '../audio/audio';
import { ITEM_COPY, regionOf } from '../content/world';
import type { PlayerPose } from '../core/types';
import { isDefaultLayout } from '../input/layout';
import type { KeyFaces, TouchAction } from '../input/touch';
import { ROLL, rollAt } from './resultLogic';
import { FLASH_LABEL, SHAKE_LABEL } from './settings';
import { isDevUnlocked } from '../platform/devUnlock';
import { nativeAppVersion } from '../platform/native';
import { paintOps, type OpsOpts } from './opsView';
import { bindFlip, createStageUi, lastDiffPick, stageReport, type StageListOpts, type StageUi } from './stageView';
import { stampTotals, type StageEndView } from './stageLogic';
import { STAGE_MODE, STAGE_TEXT, fmtStageTime } from '../content/stages';
import { STAGES } from '../core/stages';
import type { Theme } from '../core/types';
import { STAMP_KEYS, recordOf } from '../meta/stageRecord';
import { heroIdleLine, homeFactsOf, jobBuilding, nextGoal, openJobs, slipLabel, stepJob, type HomeFacts, type JobBuilding, type JobId, type StoryArt } from './homeLogic';
import { paintHang, paintStoryArt } from './homeArt';
import type { StageDiff } from '../core/types';
import { paintMissions, type MissionView, type TakeKind } from './missionView';
import { setRewardHost, syncBehind } from './rewardFx';
import { paintShop, type ShopInv, type ShopPaths, type ShopTab } from './shopView';
import { bookPopup, paintBook, type BookGo, type BookMask, type RecordView } from './bookView';
import { kitHtml, type KitView } from './kitView';
import { goods } from './goodsArt';
import type { PackView } from './packView';
import { kitDef, type KitId, type KitPick } from '../meta/kit';
import type { OpGrade } from '../meta/ops';
import { tourGrade } from '../meta/tour';
import { weldGrade } from '../meta/weldDay';
import { licenseTitle } from '../meta/economy';
import { dailyDone } from '../meta/missions';
import { APP_VERSION } from '../version';
import type { Loadout } from '../meta/types';
import { brushNum, escapeHtml, infoHtml, goalHtml } from './html';
import { todaySky } from '../render/weather';
import { fmt, frameSvg, glyph, installInkVars, reduceMotion, replay, swordSvg } from './ink';
import { CUT, cutFrom, type CutDir } from './cut';
import { paintHero } from './heroArt';
import { paintAccount, type AccountView } from './accountUi';
import { CONTACT_HTML, CONTACT_MAIL } from './contact';

export type OverlayScreen =
  | 'none'
  | 'boot'
  | 'title'
  | 'story'
  | 'pause'
  | 'settings'
  | 'butter'
  | 'events'
  | 'gameover'
  | 'opsend'
  | 'ending'
  | 'ops'
  | 'stages'
  | 'stageend'
  | 'missions'
  | 'shop'
  | 'book';

export interface HomeAfter { line: string; down: boolean }

/** 이벤트 화면 「다음 현장」 한 칸 */
export interface NextSite { day: string; name: string; weld: boolean; building: JobBuilding }

export interface TitleView {
  /** 크레인에 매단 일감 */
  job: JobId;
  /** 일감 판단 재료(ui/homeLogic.ts) — 키 얼굴 · 확인 동작과 같은 것 */
  facts: HomeFacts;
  bestArcade: number;
  /** 야근 최고 — 야근 쪽지에 아케이드처럼 최고를 보인다(쌓는 목표 · 11판) */
  bestTokoton: number;
  buddhaMode: boolean;
  /** 지갑 */
  dust: number;
  orbit: number;
  /** 오늘 일일 미션 — total 0이면 미션 도장의 작은 수를 숨긴다 */
  todayDone: number;
  todayTotal: number;
  /** 회차별 최고 점수 (회차 고르기 단추) */
  butterBest: Readonly<Record<number, number>>;
  /** 이벤트 「명물 네 채」 가장 빠른 시간(틱) · 0 = 아직 */
  tourBest: number;
  weldBest: number;
  /** 이벤트 「오늘의 현장」 단추 — 열림 · 밑줄 글(그날 곳 · 완수 · 잠김) */
  todaySite?: { open: boolean; sub: string; next: readonly NextSite[] };
  /** 철거 자격 칭호 — 홈 머리 쪽지 */
  rank: string;
  /** 홈 뿌뿌 그림(장착 그대로) */
  loadout: Loadout;
  maskArt: string;
  /** 홈 테마 = 가장 멀리 연 구역 — 캔버스 원경 · 매단 건물 */
  theme: Theme;
  /** 그 구역 번호(0~3) — 홈 캔버스 원경 */
  chapter: number;
  /** 홈 한 줄 — 받을 것 · 살아 있는 특가 · 다음 과제 중 하나 */
  note: { text: string; to: 'shop' | 'missions' } | null;
}

export interface GameOverView {
  score: number;
  combo: number;
  /** 이번 판에 벤 건물 수 · 쌓은 먼지 · 도달 구역 이름 */
  buildings: number;
  /** 「도달 구역」 대신 쓸 이름표 — 야근은 「퇴근 시각」 */
  zoneTag?: string;
  dustGained: number;
  /** 그중 금고 몫 — 0이면 안 쓴다 */
  vaultDust?: number;
  zone: string;
  /** 다음 목표 한 줄 — 없으면 '' */
  goal: string;
  /** 다음 목표가 무기·마스크면 그 id(칼 그림) */
  goalId?: string;
  /** 목표 줄 라벨 — 없으면 「다음 목표」(이미 얻은 소식이면 「새 대검」) */
  goalTag?: string;
  /** 다음 목표가 미션 탭에 있다 — 옆 도장이 미션으로 간다 */
  goalMissions?: boolean;
  line: string;
  /** 이번 판이 그 모드 최고 기록을 넘었나 */
  best: boolean;
  /** 판 전 최고 기록 — 굴러 오르는 점수가 이 값을 넘는 순간 인장이 찍힌다 */
  prevBest: number;
  /** 최고 기록까지 모자란 점수 — 기록에 드는 판이 신기록을 못 냈을 때만(0이면 안 쓴다) */
  toBest: number;
  /** 지난주 최고까지 남은 점수(9판) — −1 = 이번 주 처음 넘었다 · 0 = 안 쓴다. 최고 기록보다 가까울 때만 그 자리에 */
  toWeek?: number;
  /** 최고 기록은 못 넘었어도 이 무기로 세운 옛 기록은 넘었다(12판) */
  weaponBeat?: boolean;
  /** 최고 기록이 멀 때 — 최근 판들 중 몇 등인가(셋째 안만). 없으면 안 쓴다 */
  recent?: { of: number; rank: number };
  /** 띠 오른쪽 모드 이름(아케이드 · 야근 · 작전 이름 …) */
  mode: string;
  /** 고른 현장 조건 이름 한 줄 — 없으면 '' */
  perks: string;
  /** 기록 대검 규칙으로 두 번 깎은 베기 수 — 0이면 줄 없음(규칙이 먹혔다는 확인) */
  cut2?: number;
}

/** 특별작전 결과 카드 — 한도에 닿았거나 도장을 딴 채 끝난 판 */
export interface OpsEndView {
  /** 작전 이름 */
  name: string;
  /** 맨 위 띠 — 구역 작전 · 이벤트 */
  mode: string;
  /** 판정 글 — 작전 완료 · 시간 종료 … */
  title: string;
  /** 이번 판 도장. 없으면 null */
  grade: OpGrade | null;
  /** 맨 아래 한 줄 — 최고 도장 · 최고 기록 */
  foot: string;
  /** 목표 한 줄 */
  goal: string;
  /** 표 — [이름, 값, 크게?]. 첫 줄이 큰 값 */
  rows: readonly [string, string, boolean?][];
  /** 도장 없을 때 다음 도장까지 한 줄 */
  progress: string;
}

export interface EndingView {
  score: number;
  maxCombo: number;
  fullCombo: boolean;
  /** 이번 판이 최고 기록을 넘었나 */
  best: boolean;
  /** 판 전 최고 기록(인장 찍는 순간) */
  prevBest: number;
  mode: string;
}

/** 이야기 판 진입 연출 — 먹 획 와이프 길이(틱)와 도장 */
export interface StoryOpts {
  wipeTicks?: number;
  stamps?: readonly string[];
  /** 위에서 내려오는 그림 */
  hang?: StoryArt;
  /** 엔딩 — 문단이 하나씩 서고, 연타로 못 넘긴다 */
  ending?: boolean;
  /** 연타를 막는 틱(기본 UI_FLOW.STORY_HOLD) */
  hold?: number;
}

export interface PauseView {
  score: number;
  combo: number;
  /** 고른 현장 조건 이름 한 줄 — 없으면 '' */
  perks: string;
}

export interface OverlayHandlers {
  onBoot(): void;
  /** 홈 이웃 일감(크레인 양옆)을 눌렀다 */
  onJob(dir: -1 | 1): void;
  /** 이벤트 스테이지 목록에서 하나를 골랐다 */
  onEvent(id: EventId): void;
  onButterRound(round: number): void;
  onButterBack(): void;
  onOpenSettings(): void;
  onStorySkip(): void;
  onPauseResume(): void;
  onPauseQuit(): void;
  onSettingsBack(): void;
  onSettingsPatch(p: Partial<SaveSettings>): void;
  /** 설정 「버튼 배치 · 바꾸기」 — 배치 편집 화면은 씬이 연다 */
  onLayoutEdit(): void;
  /** 결과 보고서 다음 목표 줄의 상점 · 미션 단추 — 다음 목표를 사러 */
  onGameOverShop(): void;
  /** 결과 단추(키 자리 이름 = 그 동작) — scenes가 키 누름처럼 결과 게이트에 넣는다 */
  onResultKey(k: TouchAction): void;
  onGameOverMissions(): void;
  /** 철거 자격 응시 */
  onExam(): void;
  /** 결과 보고서 머리의 작은 글 — 「뿌뿌 · 자격」 */
  resultWho(): string;
  /** 지금 받을 수 있는 미션 수 — 미션 도장의 먹 점 */
  missionBadge(): number;
  /** 상점 칸 점 — 오늘 공짜 커피가 남았나 */
  shopBadge(): boolean;
  /** 도감을 마지막에 본 뒤 새로 찬 칸이 있나(9판 · 금고 문처럼 몰래 차는 칸을 알린다) */
  bookBadge(): boolean;
  /** 아직 안 본 이벤트가 있나 — 홈 「이벤트」 문의 점 */
  eventBadge(): boolean;
  /** 이벤트 화면이 열렸다 */
  onEventsSeen(): void;
  onLogoTap(): void;
  onOpsPick(id: string): void;
  /** 쪽지 · 매단 건물 — 작업 지시서는 지도, 나머지는 공격 키와 같은 확인 */
  onJobTap(): void;
  onStageStart(id: string, diff: StageDiff, fromBoss: boolean): void;
  onOpenMissions(): void;
  onOpenShop(): void;
  /** 상점 꾸러미 탭으로 바로 */
  onOpenPack(): void;
  onOpenBook(): void;
  onMetaBack(): void;
  onClaimMission(id: string, boost: boolean): void;
  /** 출근부 · 일당 · 월급 · 신입 과제 받기 */
  onTake(kind: TakeKind): void;
  /** 실적 낙관 칸 */
  onAchieve(line: string): void;
  onCoffee(): void;
  onRegular(): void;
  /** 도감에서 얻는 곳으로 간다 */
  onBookGo(go: BookGo): void;
  onBuySku(id: string): void;
  onAdOrbit(): void;
  onUnlockOrbit(id: string): void;
  onUnlockDust(id: string): void;
  onExchangeDust(): void;
  onEquip(slot: string, id: string): void;
  onKitBuy(id: string): void;
  onRestore(): void;
  /** start = 첫 실행 안내의 「시작」을 눌렀다(뒤로 · Esc로 닫으면 false) */
  onHowtoDone(start: boolean): void;
  onResetData(): void;
  /** 계정 줄 · 창의 단추(ui/accountView.ts) */
  onAccount(act: string): void;
  /** 설정 「문의」 — 판 번호 · 기기 · 주문 번호를 적은 메일 주소 */
  contactHref(): string;
  /** 설정 「수습 교육」 — 교육판을 다시 한다 */
  onTraining(): void;
}

/** 창 머리 색 — navy 출근 · green 보상 · seal 특가 · brown 시작 장비 · gold 구매 확인 · ink 나머지 */
export type ModalTone = 'navy' | 'green' | 'seal' | 'brown' | 'gold' | 'ink';

export interface OverlayApi {
  getScreen(): OverlayScreen;
  showBoot(): void;
  /** after = 방금 판을 기억하는 주인공 한마디 — 졌으면 누웠다 일어나고, 잘했으면 폴짝 */
  showTitle(v: TitleView, after?: HomeAfter): void;
  /** 매단 일감을 바꾼다. dir = 넘긴 쪽(짐이 크레인을 따라 그쪽으로 빠지고 반대쪽에서 들어온다) */
  setTitleJob(job: JobId, facts: HomeFacts, dir: -1 | 1): void;
  showStory(lines: readonly string[], opts?: StoryOpts): void;
  showPause(v: PauseView): void;
  showSettings(s: SaveSettings, fromPause: boolean, account?: AccountView | null): void;
  /** v = 새 보기 값(판에서 돌아올 때 — 오늘의 현장 완수 글) */
  showEvents(v?: TitleView): void;
  showButterPick(tier: number): void;
  showGameOver(v: GameOverView): void;
  showOpsEnd(v: OpsEndView): void;
  showEnding(v: EndingView): void;
  showOps(opts: OpsOpts): void;
  /** 작업 지시서 목록. detail = 지시서 한 장으로 바로 */
  showStages(opts: StageListOpts, detail?: string): void;
  /** 지시서 화면 안에서 한 칸 물러난다. 이미 목록이면 false */
  stagesBack(): boolean;
  showStageEnd(v: StageEndView): void;
  /** 결과 화면 단추 — 얼굴은 resultFaces 그대로(닫힌 키 = 옅게). 같으면 다시 그리지 않는다 */
  setResultKeys(f: KeyFaces | null): void;
  showMissions(v: MissionView): void;
  /** tab을 주면 그 칸으로 연다. 없으면 보던 칸 그대로 */
  showShop(inv: ShopInv, owned: ReadonlySet<string>, paths: ShopPaths, pack: PackView, tab?: ShopTab): void;
  /** 도감. masks = 가진 가면들(없으면 저장된 가면 그림 하나) */
  showBook(inv: { loadout: Loadout; maskArt: string }, owned: ReadonlySet<string>, masks: readonly BookMask[] | undefined, record: RecordView): void;
  /** 시작 장비 시트. buy는 산 뒤의 지갑을 돌려준다(못 사면 null) */
  showKit(v: KitView, start: (pick: KitPick) => void, buy: (id: KitId) => KitView | null): void;
  /** 예 · 아니오 창 */
  ask(o: {
    meta: string; title: string; lines?: readonly string[]; fine?: readonly string[]; html?: string; yes: string; no?: string;
    /** 창 머리 색 — 창 종류마다 다르다 */
    tone?: ModalTone;
    /** 창 머리 그림(goods) */
    art?: string;
    /** 돈을 내는 단추 */
    pay?: boolean;
  }, ok: () => void): void;
  /** 조작 안내 창. first = 첫 실행(닫으면 onHowtoDone) */
  showHowto(first: boolean): void;
  /** 결과 숫자 굴림을 끝 값으로(누름) */
  skipRoll(): void;
  /** 확인 창이 떠 있나 — 뒤로가기가 창부터 닫는다 */
  modalOpen(): boolean;
  closeModal(): void;
  /** hold = 스스로 안 사라진다(기다리는 중). 다음 toast가 바꾸거나 빈 글로 내린다 */
  toast(text: string, hold?: boolean): void;
  hide(): void;
}

const TOAST_MS = 2400;
const QUIT_CONFIRM_MS = 3000;
const SHAKE_MS = 900;
/** 결과 점수는 보고서가 내려앉고 도장이 찍힌 뒤 굴러 올라간다(style.css .ov-rp 안무 0.3초) */
const SCORE_ROLL_AT = 320; // 쌓이는 박자는 resultLogic ROLL

/** 홈 뿌뿌 — 가만히 · 두 번째 누름(벤다) · 네 번째부터(뻗는다, 더는 안 받아 준다) */
const HERO_IDLE: PlayerPose = 'idle';
const HERO_SLASH: PlayerPose = 'attack';
const HERO_DOWN: PlayerPose = 'dead';
const HERO_IDLE_MS = 6000;
const HERO_RISE_MS = 1000; // 홈이 깔린 뒤 주인공이 일어나 한마디 하기까지

const RESULTS: ReadonlySet<OverlayScreen> = new Set(['gameover', 'opsend', 'ending', 'stageend']);
/** 화면을 통째로 덮는 메뉴 */
export const METAS: ReadonlySet<OverlayScreen> = new Set(['shop', 'missions', 'settings', 'book', 'stages']);

/** 어느 화면에서 어느 화면으로 가면 어느 쪽으로 베나. null = 베지 않고 바로(일시정지 · 판 ↔ 이야기) */
function cutDir(from: OverlayScreen, to: OverlayScreen): CutDir | null {
  if (from === to || to === 'boot' || to === 'pause') return null;
  if (from === 'pause' && to !== 'title') return null;
  if ((from === 'none' && to === 'story') || (from === 'story' && to === 'none')) return null;
  // 판 → 결과: 같은 판 위로 사진이 떨어지면 겹상이다 — 베지 않고 보고서가 찍히듯 들어온다(style.css .ov-rp.anim)
  if (RESULTS.has(to)) return from === 'none' ? null : CUT.DOWN;
  if (to === 'title') {
    if (from === 'boot') return CUT.UP;
    return RESULTS.has(from) || from === 'pause' || from === 'none' || from === 'story' ? CUT.DOWN : CUT.HOME;
  }
  if (METAS.has(to)) return CUT.META;
  return CUT.UP;
}

export function ensureOverlayLayer(): HTMLElement {
  let el = document.getElementById('overlay-layer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'overlay-layer';
    el.className = 'ui-layer';
    document.getElementById('stage')?.appendChild(el);
  }
  return el;
}

/* ── 그림 조각(시안 f1-ink 그대로) ───────────────────────── */

/** 현장 화면(홈 · 결과 넷) = 투명한 화면(밑에 판 캔버스 · 조작 키가 보인다). 누르는 것만 누른다(style.css .ov-field) */
const FIELD_SCREENS: ReadonlySet<OverlayScreen> = new Set(['title', ...RESULTS]);

/** 홈 크레인 양옆 이웃 일감 이름 — 짧게 */
const JOB_SHORT: Record<JobId, string> = {
  arcade: '아케이드', stage: STAGE_MODE.title, ops: SCREENS.menu.ops, tokoton: SCREENS.menu.tokoton, event: SCREENS.events.short,
};

/** 크레인 팔 — 위 · 아래 현 + X자 격자 */
/** 크레인 팔 — 위아래 레일 2.5 · 사이는 1.5 먹 선 지그재그 살, 속은 비어 한지가 비친다 */
/** 크레인 팔 — 무늬 id 는 화면마다 따로(숨은 화면의 무늬는 안 그려진다) */
const jibSvg = (id: string): string => `<svg class="hf-jib" aria-hidden="true"><defs><pattern id="${id}" y="2.5" width="18" height="15" patternUnits="userSpaceOnUse">`
  + `<path d="M0 15 L9 0 L18 15" fill="none" stroke="#1A1A20" stroke-width="1.5"/></pattern></defs>`
  + `<rect x="0" y="2.5" width="100%" height="15" fill="url(#${id})"/><rect x="0" y="0" width="100%" height="2.5"/><rect x="0" y="17.5" width="100%" height="2.5"/></svg>`;

/** 띠 밑 먹 획 — 홈 · 결과 현장 화면이 같이 쓴다 */
const BAND_LINE = '<svg class="hud-line" viewBox="0 0 360 12" preserveAspectRatio="none" aria-hidden="true"><path d="M0 1 Q150 -1 296 3.5 L306 6 L294 8.5 Q150 11 0 11 Z"/></svg>';

const CLOSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4 L20 20 M20 4 L4 20"/></svg>';

/** 켬·끔 = 도장을 찍고 뗀다 */
const tog = (act: string, label: string): string =>
  `<button type="button" class="set-tog" data-act="${act}" aria-pressed="false"><span>${label}</span><i class="tog" data-el="${act}">끔</i></button>`;

/** 세 단계 고르기 — 원하는 칸을 바로 누른다. 고른 칸은 paintLevel이 칠한다 */
function levelRow(act: string, name: string, labels: readonly string[]): string {
  const segs = labels.map((l, i) => `<button type="button" data-act="${act}" data-v="${i}">${l}</button>`).join('');
  return `<div class="set-level"><span>${name}</span><span class="seg" role="group" aria-label="${name}" data-el="${act}">${segs}</span></div>`;
}

function paintLevel(seg: HTMLElement, level: number): void {
  seg.querySelectorAll('button').forEach((b, i) => {
    b.classList.toggle('on', i === level);
    b.setAttribute('aria-pressed', String(i === level));
  });
}

function levelOf(el: HTMLElement): 0 | 1 | 2 {
  const v = Number(el.getAttribute('data-v'));
  return v === 0 || v === 1 ? v : 2;
}

/** 미션·상점·도감·작전 겉 틀 — 안(.ov-body)은 각 화면 그리기가 채운다. 맨 아래 = 가는 길 도장 줄:
 *  왼쪽부터 홈 · 미션 · 상점 · 도감 자리, 그 화면 자신의 자리(own)엔 장식 도장. own이 없으면(작전) 홈 · 도장 */
function metaScreen(name: string, frame: string, stamp: string, own?: keyof typeof NAV_TO): string {
  const mark = `<span class="nav-stamp">${stamp}</span>`;
  // 자기 칸 도장은 누르면 맨 위로(8판 — 상점 장비 탭이 다섯 화면 넘게 길다). 모양은 도장 그대로
  const top = `<button type="button" class="nav-stamp nav-top" data-act="meta-top" aria-label="${stamp}, 맨 위로">${stamp}</button>`;
  const slots = (Object.keys(NAV_TO) as (keyof typeof NAV_TO)[]).map((k) => (k === own ? top : NAV_TO[k]));
  const rest = own ? slots.join('') : `${mark}<span></span>`;
  return `<div class="ov-screen ov-meta" data-screen="${name}" hidden>
      ${frame}
      <div class="ov-body" data-el="body-${name}"></div>
      <nav class="ov-nav" aria-label="이동"><button type="button" class="inkseal" data-act="meta-back">홈</button>${rest}</nav>
    </div>`;
}

const toMissions = '<button type="button" class="inkseal" data-act="tab-missions" data-badge-host>미션<b class="dot" data-badge hidden></b></button>';
const toShop = '<button type="button" class="inkseal" data-act="tab-shop">상점<b class="dot" data-shop-dot hidden></b></button>';
const toBook = '<button type="button" class="inkseal" data-act="tab-book">도감<b class="dot" data-book-dot hidden></b></button>';
const NAV_TO = { missions: toMissions, shop: toShop, book: toBook } as const;

const HOWTO_ROWS: readonly { key: string; name: string; desc: string }[] = [
  { key: 'k-atk', name: '공격', desc: '닿은 층을 벤다. 이어 베면 콤보.' },
  { key: 'k-jmp', name: '점프', desc: '한 번 누르면 한 번 뛴다.' },
  { key: 'k-grd', name: '가드', desc: '떨어지는 건물을 튕겨 올린다. 게이지가 남은 만큼.' },
  { key: 'k-sp', name: '필살', desc: '마름모 게이지가 다 차면 쓴다.' },
];

export function mountOverlay(root: HTMLElement, h: OverlayHandlers): OverlayApi {
  setRewardHost(root);
  installInkVars();
  const m = SCREENS.menu;
  root.innerHTML = `
    <div class="ov-screen ov-boot" data-screen="boot" data-act="boot" role="button" aria-label="눌러서 들어가기"></div>

    <div class="ov-screen ov-field" data-screen="title" hidden>
      <div class="hf-band">
        <span class="tag hf-rank" data-el="title-rank"></span>
        <span class="hf-buddha" data-el="buddha" hidden>${SCREENS.title.buddha}</span>
        <span class="hf-wal" data-el="stats"></span>
      </div>
      ${BAND_LINE}
      <button type="button" class="hf-note" data-act="home-note" data-el="home-note" hidden><span class="tag ink" data-el="note-tag"></span><span class="hf-note-t" data-el="note-line"></span></button>
      ${jibSvg('hf-lat')}
      <button type="button" class="hf-peek hf-pl" data-act="job-prev"><canvas data-el="peek-prev-cv" aria-hidden="true"></canvas><span data-el="peek-prev"></span><b class="dot" data-el="peek-prev-dot" hidden></b></button>
      <button type="button" class="hf-peek hf-pr" data-act="job-next"><canvas data-el="peek-next-cv" aria-hidden="true"></canvas><span data-el="peek-next"></span><b class="dot" data-el="peek-next-dot" hidden></b></button>
      <button type="button" class="hf-trolley" data-act="logo" aria-label="건뿌"><span aria-hidden="true">건뿌</span></button>
      <button type="button" class="hf-hang" data-act="hang" data-el="hang" tabindex="-1" aria-hidden="true"><canvas data-el="hang-cv"></canvas></button>
      <button type="button" class="hf-slip" data-act="stage" data-el="slip">
        <span class="s-top" data-el="slip-top"></span>
        <span class="s-nm" data-el="slip-nm"></span>
        <span class="s-st" data-el="slip-st"></span>
        <span class="seal hf-go" data-el="slip-go" aria-hidden="true"></span>
      </button>
      <span class="hf-dots" data-el="dots" aria-hidden="true">${openJobs().map(() => '<i></i>').join('')}</span>
      <button type="button" class="hf-tab tl t1" data-act="tab-missions" data-badge-host><b>미션</b><i data-el="nav-today"></i><b class="dot" data-badge hidden></b></button>
      <button type="button" class="hf-tab tl t2" data-act="tab-shop"><b>상점</b><b class="dot" data-shop-dot hidden></b></button>
      <button type="button" class="hf-tab tr t1" data-act="tab-book"><b>도감</b><b class="dot" data-book-dot hidden></b></button>
      <button type="button" class="hf-tab tr t2" data-act="tab-more"><b>설정</b></button>
      <div class="h-ppu" data-el="ppu"><canvas data-el="ppu-cv" aria-hidden="true"></canvas></div>
      <div class="h-bub" data-el="bub" aria-hidden="true"></div>
      <button type="button" class="h-ppu-hit" data-act="ppu" aria-label="나"></button>
    </div>

    <div class="ov-screen ov-story" data-screen="story" data-act="story-skip" hidden>
      ${frameSvg(8, 3, 5, 9)}
      <canvas class="story-hang" data-el="story-hang" aria-hidden="true"></canvas>
      <div class="story-body">
        <div class="story-stamps" data-el="story-stamps"></div>
        <div class="story-lines" data-el="story"></div>
      </div>
      <p class="tap-hint">누르면 넘김</p>
    </div>

    <div class="ov-screen ov-pause" data-screen="pause" hidden>
      <div class="p-card" role="dialog" aria-modal="true" aria-label="잠깐">
        ${frameSvg(7, 3, 4.5, 8)}
        <h2 class="p-title">잠깐</h2>
        <div class="p-stats" data-el="pause-stats"></div>
        <button type="button" class="seal p-resume" data-act="resume"><b>계속 부수기</b></button>
        <button type="button" class="rk p-set" data-act="pause-settings">설정</button>
        <button type="button" class="p-quit" data-act="quit" data-el="quit"><b>그만두기</b><span>한 번 더</span></button>
      </div>
    </div>

    <div class="ov-screen ov-meta" data-screen="settings" hidden>
      ${frameSvg(8, 4.5, 6, 10)}
      <div class="ov-body">
        <header class="meta-band"><h2 class="meta-title">설정</h2><p class="meta-side" data-el="ver">v${APP_VERSION}</p></header>
        <div class="set-body">
          <h3 class="set-h">소리 · 진동</h3>
          <div class="set-grid">
            ${tog('set-sound', '소리 전체')}
            ${tog('set-bgm', '음악')}
            ${tog('set-sfx', '효과음')}
            ${tog('set-vib', '진동')}
          </div>
          <h3 class="set-h">화면</h3>
          ${levelRow('set-shake', '화면 흔들림', SHAKE_LABEL)}
          ${levelRow('set-flash', '번쩍임', FLASH_LABEL)}
          <h3 class="set-h">조작</h3>
          ${tog('set-hand', '왼손 조작')}
          <div class="set-layout">
            <span class="set-layout-name">버튼 배치<small data-el="set-layout-state"></small></span>
            <button type="button" class="inkseal" data-act="set-layout" data-el="set-layout">바꾸기</button>
          </div>
          <button type="button" class="set-link" data-act="howto">조작 안내</button>
          <button type="button" class="set-link" data-act="training" data-el="training-row">${SCREENS.training.setting}</button>
          <div data-el="acc-row" hidden></div>
          <h3 class="set-h">정보</h3>
          <div class="set-links">
            <button type="button" class="set-link" data-act="privacy">개인정보 처리방침</button>
            <button type="button" class="set-link" data-act="contact">문의</button>
            <button type="button" class="set-link" data-act="credits">글꼴 저작권</button>
            <button type="button" class="set-link danger" data-act="reset" data-el="reset-row">기록 지우기</button>
          </div>
          <p class="set-foot kbd-hint">키보드: 점프 ↑ · 가드 ↓ · 공격 Z · 필살 X · 멈춤 Esc</p>
        </div>
      </div>
      <nav class="ov-nav" aria-label="이동"><button type="button" class="inkseal" data-act="set-back" data-el="set-back">홈</button><span class="nav-stamp">설정</span><span></span></nav>
    </div>

    <div class="ov-screen ov-meta" data-screen="butter" hidden>
      ${frameSvg(9, 4, 5, 9)}
      <div class="ov-body">
        <header class="meta-band"><h2 class="meta-title">버터바 챌린지</h2></header>
        <p class="meta-lead">아케이드에서 구역을 넘으면 다음 회차가 열린다.</p>
        <div class="bt-rounds" data-el="butter-rounds"></div>
      </div>
      <nav class="ov-nav" aria-label="이동"><button type="button" class="inkseal" data-act="butter-back">뒤로</button><span class="nav-stamp">버터바</span><span></span></nav>
    </div>

    <div class="ov-screen ov-meta" data-screen="events" hidden>
      ${frameSvg(9, 4, 5, 9)}
      <div class="ov-body">
        <header class="meta-band"><h2 class="meta-title">${SCREENS.events.title}</h2></header>
        <div class="bt-rounds" data-el="event-list"></div>
        <section class="ev-next" data-el="event-next" hidden>
          <h3>${SCREENS.events.next}</h3>
          ${jibSvg('ev-lat')}
          <ol data-el="event-days"></ol>
        </section>
      </div>
      <nav class="ov-nav" aria-label="이동"><button type="button" class="inkseal" data-act="events-back">홈</button><span class="nav-stamp">${SCREENS.events.short}</span><span></span></nav>
    </div>

    <div class="ov-screen ov-field ov-rp" data-screen="gameover" hidden></div>
    <div class="ov-screen ov-field ov-rp" data-screen="opsend" hidden></div>
    <div class="ov-screen ov-field ov-rp" data-screen="ending" hidden></div>

    ${metaScreen('ops', frameSvg(8, 4, 5.5, 10), '구역 작전')}

    <div class="ov-screen ov-map" data-screen="stages" hidden>
      <div class="mp"><div class="mp-in" data-el="body-stages"></div>${BAND_LINE}</div>
    </div>

    <div class="ov-screen ov-field ov-rp" data-screen="stageend" hidden></div>
    ${metaScreen('missions', frameSvg(9, 4.5, 5, 9), '미션', 'missions')}
    ${metaScreen('shop', frameSvg(8, 4.5, 6, 10), '상점', 'shop')}
    ${metaScreen('book', frameSvg(9, 4, 5.5, 10), '도감', 'book')}

    <div class="ov-modal" data-el="modal" hidden>
      <div class="m-card" role="dialog" aria-modal="true" aria-labelledby="modal-title-text" tabindex="-1" data-el="modal-card">
        <div class="m-band">
          <span class="m-art" data-el="modal-art"></span>
          <div class="m-hd"><p class="m-meta" data-el="modal-meta"></p><h2 class="m-title" id="modal-title-text" data-el="modal-title"></h2></div>
          <button type="button" class="m-x" data-act="modal-close" data-el="modal-x" aria-label="닫기">${CLOSE_SVG}</button>
        </div>
        <div class="m-body" data-el="modal-body"></div>
        <div class="m-actions" data-el="modal-actions"></div>
      </div>
    </div>
  `;

  // 토스트는 오버레이가 닫힌 플레이 중에도 보이게 스테이지에 직접 붙인다
  const toastEl = document.createElement('p');
  toastEl.className = 'toast';
  toastEl.setAttribute('role', 'status');
  (root.parentElement ?? root).appendChild(toastEl);
  root.querySelectorAll<HTMLElement>('[data-screen]').forEach((el) => { el.tabIndex = -1; }); // 화면 뿌리는 포커스만 받는다(show)
  let toastTimer = 0;

  let screen: OverlayScreen = 'none';
  let settings: SaveSettings | null = null;
  let titleView: TitleView | null = null;
  let quitArmed = 0;
  let resetArmed = false;
  /** 창을 열 때 초점이 있던 요소 — 닫으면 거기로 돌려준다(안 하면 BODY로 떨어진다) */
  let modalFrom: HTMLElement | null = null;
  let howtoFirst = false;
  let scoreToken = 0;
  // 지금 떠 있는 시작 장비 시트 · 예 · 아니오 창의 할 일
  let kit: { view: KitView; sel: KitPick; start: (pick: KitPick) => void; buy: (id: KitId) => KitView | null } | null = null;
  let askOk: (() => void) | null = null;
  // 홈 뿌뿌 누르기 사다리(1 껑충 · 2 벤다 · 3 「그만」 · 4~ 뻗음) + 6초 가만두면 하품
  let heroTaps = 0;
  let heroCur: PlayerPose = HERO_IDLE;
  let heroIdleT = 0;
  let heroBubT = 0;
  let heroPoseT = 0;

  const $ = (name: string): HTMLElement => root.querySelector(`[data-el="${name}"]`) as HTMLElement;
  const screenEl = (name: OverlayScreen): HTMLElement | null =>
    name === 'none' ? null : root.querySelector<HTMLElement>(`[data-screen="${name}"]`);

  const stageUi: StageUi = createStageUi($('body-stages'), {
    onStart: (id, diff, fromBoss) => h.onStageStart(id, diff, fromBoss),
  });

  // 설치된 앱이면 스토어 버전(versionName)을 보여 준다 — 웹 번들 버전은 OTA용이라 다를 수 있다
  void nativeAppVersion().then((v) => { if (v) $('ver').textContent = `v${v}`; });

  function paintBadges(): void {
    const coffee = h.shopBadge();
    root.querySelectorAll<HTMLElement>('[data-shop-dot]').forEach((d) => { d.hidden = !coffee; });
    const book = h.bookBadge();
    root.querySelectorAll<HTMLElement>('[data-book-dot]').forEach((d) => {
      d.hidden = !book;
      const host = d.parentElement;
      if (book) host?.setAttribute('aria-label', '도감, 새 칸 있음');
      else host?.removeAttribute('aria-label');
    });
    const n = h.missionBadge();
    root.querySelectorAll<HTMLElement>('[data-badge]').forEach((d) => { d.hidden = n <= 0; });
    root.querySelectorAll<HTMLElement>('[data-badge-host]').forEach((b) => {
      if (n > 0) b.setAttribute('aria-label', `${SCREENS.tabs.missions}, 받을 것 ${n}`);
      else b.removeAttribute('aria-label');
    });
  }

  function stopHero(): void {
    window.clearTimeout(heroIdleT);
    window.clearTimeout(heroPoseT);
    window.clearTimeout(heroBubT);
  }

  function show(name: OverlayScreen): void {
    const moved = name !== screen;
    // 다른 화면으로 옮기면 앞 화면의 알림은 거둔다 — 탭을 바꿔도 2.4초 남아 새 목록을 가렸다(10-28)
    if (moved) { window.clearTimeout(toastTimer); toastEl.classList.remove('on'); }
    if (name !== 'title') stopHero();
    screen = name;
    closeModal();
    root.classList.toggle('is-open', name !== 'none');
    // 현장 화면 — 메뉴층은 누르기를 흘리고(누르는 DOM만 받는다) 무대엔 조작 키를 띄운다
    const field = FIELD_SCREENS.has(name);
    root.classList.toggle('field', field);
    root.parentElement?.classList.toggle('field', field);
    // 조작 키를 메뉴로 쓰는 건 홈뿐 — 결과는 제 단추(.rp-acts)를 쓴다(11-14 배치 시안)
    root.parentElement?.classList.toggle('keys', name === 'title');
    root.querySelectorAll<HTMLElement>('[data-screen]').forEach((el) => {
      el.hidden = el.getAttribute('data-screen') !== name;
    });
    // 화면이 바뀌면 낭독 · 키보드가 새 화면에서 시작하게 — 뿌리에만 준다(단추에 주면 결과 키 연타 게이트를 건너뛴다)
    if (moved) screenEl(name)?.focus({ preventScroll: true });
    if (name === 'title' || name === 'shop' || name === 'missions' || name === 'book') paintBadges();
  }

  /** 화면 들어가기 — 다른 화면에서 오면 지금 화면을 베고(복제는 그리기 전에) 새 화면에 안무를 단다.
   *  같은 화면을 다시 그리면 안무를 떼고 그린다(산 뒤 · 받은 뒤 목록 전체가 다시 서지 않게) */
  function enter(name: OverlayScreen, paint?: () => void): void {
    const prev = screen;
    const el = screenEl(name);
    if (prev === name) {
      el?.classList.remove('anim', 'anim2');
      paint?.();
      show(name);
      return;
    }
    const dir = cutDir(prev, name);
    const game = document.getElementById('game') as HTMLCanvasElement | null;
    const src = prev === 'none' || prev === 'pause' ? game : screenEl(prev);
    const scene = prev === 'boot' ? root.querySelector('.bt') : null;
    scene?.querySelector('.bt-mark')?.remove(); // 걷히는 움직임이 복제에서 처음부터 다시 돈다
    // 현장 화면은 투명하다 — 밑의 판 캔버스를 같이 찍어야 조각에 하늘 · 원경이 남는다
    const cut = dir ? cutFrom(src, dir, FIELD_SCREENS.has(prev) ? game : null) : false;
    scene?.remove();
    paint?.();
    show(name);
    if (!el) return;
    el.classList.remove('anim', 'anim2', 'shake');
    if (reduceMotion()) return;
    void el.offsetWidth; // 같은 안무를 처음부터(화면이 바뀔 때 한 번)
    el.classList.add(name === 'title' && prev !== 'boot' ? 'anim2' : 'anim');
    if (cut) {
      el.classList.add('shake');
      window.setTimeout(() => el.classList.remove('shake'), SHAKE_MS);
    }
  }

  /* ── 홈 뿌뿌 ── */
  function heroPose(p: PlayerPose, backMs = 0): void {
    if (!titleView) return;
    heroCur = p;
    paintHero($('ppu-cv') as HTMLCanvasElement, { loadout: titleView.loadout, maskArt: titleView.maskArt }, p);
    window.clearTimeout(heroPoseT);
    if (backMs) heroPoseT = window.setTimeout(() => { if (heroTaps < 4 && screen === 'title') heroPose(HERO_IDLE); }, backMs);
  }

  function bubble(text: string, ms = 1100): void {
    const b = $('bub');
    b.textContent = text;
    replay(b, 'show');
    window.clearTimeout(heroBubT);
    heroBubT = window.setTimeout(() => b.classList.remove('show'), ms);
  }

  function idleArm(): void {
    window.clearTimeout(heroIdleT);
    if (heroTaps >= 4 || reduceMotion()) return;
    heroIdleT = window.setTimeout(() => { if (screen === 'title' && $('modal').hidden) bubble(heroIdleLine(new Date(), todaySky()), 1400); }, HERO_IDLE_MS);
  }

  function heroTap(): void {
    heroTaps += 1;
    window.clearTimeout(heroIdleT);
    $('bub').classList.remove('show');
    if (heroTaps === 1) replay($('ppu'), 'hop');
    else if (heroTaps === 2) heroPose(HERO_SLASH, 380);
    else if (heroTaps === 3) bubble('그만', 1000);
    else heroPose(HERO_DOWN);
    idleArm();
  }

  function heroReset(): void {
    stopHero();
    heroTaps = 0;
    $('bub').classList.remove('show');
    $('ppu').classList.remove('hop');
    heroPose(HERO_IDLE);
    idleArm();
  }

  /** 판에서 막 돌아왔다 — 누워 있다 일어나거나(짐) 폴짝 뛰고(잘함) 한마디. 창이 덮었거나 먼저 건드렸으면 말은 접는다 */
  function heroAfter(after: HomeAfter): void {
    if (after.down) heroPose(HERO_DOWN, HERO_RISE_MS);
    window.clearTimeout(heroIdleT);
    heroIdleT = window.setTimeout(() => {
      idleArm();
      if (screen !== 'title' || !$('modal').hidden || heroTaps > 0) return;
      if (!reduceMotion()) replay($('ppu'), 'hop');
      bubble(after.line, 2200);
    }, HERO_RISE_MS);
  }

  /* ── 홈 현장 — 띠 · 쪽지 · 크레인에 매단 일감 · 지시서 쪽지 · 꼬리표 넷. 조작은 진짜 키 넷(scenes · touch.setFaces) ── */
  let artKey = '';
  let slideT = 0;

  /** 지시서 쪽지 — 화면 글은 원래 홈 글 · 값만 */
  function paintSlip(v: TitleView): void {
    const f = v.facts;
    let top = '';
    let nm = `<b>${JOB_SHORT[v.job]}</b>`;
    let st = '';
    switch (v.job) {
      case 'arcade':
        st = `<span class="ln">${m.arcadeSub}</span><span class="ln">최고 <b class="n">${fmt(v.bestArcade)}</b></span>`;
        break;
      case 'stage': {
        const done = STAGES.filter((d) => recordOf(f.stages, d.id).lamp > 0).length;
        const goal = nextGoal(f.stages);
        // 13판을 다 깨면 머리 셈이 도장 수로 넘어간다 — 쪽지는 도장이 빈 첫 판을 가리킨다
        const hunt = done === STAGES.length;
        const tot = stampTotals(f.stages);
        top = hunt
          ? `<span>${STAGE_MODE.stampTotal}</span> <b class="n">${tot.stamps}/${tot.stampMax}</b>`
          : `<span>${STAGE_MODE.title}</span> <b class="n">${done}/${STAGES.length}</b>`;
        const def = STAGES.find((d) => d.id === goal?.id);
        if (!def) { nm = ''; break; }
        const rec = recordOf(f.stages, def.id);
        nm = `<b class="n">${def.id}</b> <b>${escapeHtml(STAGE_TEXT[def.id].name)}</b>${def.boss ? ` <span class="tag ink">${STAGE_MODE.bossTag}</span>` : ''}`;
        st = goal && goal.missing.length
          ? `${STAGE_MODE.stampsLeft} · ${goal.missing.length > 1 ? `<b class="n">${goal.missing.length}</b>` : goal.missing.map((k) => STAGE_MODE.stamps[STAMP_KEYS.indexOf(k)]).join(' · ')}`
          : `다음 차례 · ${rec.best > 0 ? `${STAGE_MODE.myBest} <b class="n">${fmtStageTime(rec.best)}</b>` : '기록 없음'}`;
        break;
      }
      case 'ops':
        st = `<span class="ln">${m.opsSub}</span><span class="ln">${m.opsExtra}</span>`;
        break;
      case 'tokoton':
        st = f.act2Cleared || f.allOpen ? `<span class="ln">${m.tokotonSub}</span><span class="ln">최고 <b class="n">${fmt(v.bestTokoton)}</b></span>` : m.tokotonLocked;
        break;
      case 'event':
        nm = `<b>${m.event}</b>`;
        st = EVENT_STAGES.map((e) => `<span class="ln">${e.name}</span>`).join('');
        break;
    }
    const parts: [string, string][] = [['slip-top', top], ['slip-nm', nm], ['slip-st', st]];
    for (const [k, html] of parts) {
      const el = $(k);
      el.innerHTML = html;
      el.hidden = !html;
    }
    $('slip').classList.toggle('long', v.job === 'event');
    const go = slipLabel(v.job, f);
    $('slip-go').textContent = go;
    $('slip-go').hidden = !go;
    // 줄(.ln)마다 끊어 읽는다 — 붙여 읽으면 「집행기최고」처럼 붙는다
    const read = (el: HTMLElement): string => {
      const lines = [...el.querySelectorAll('.ln')].map((ln) => ln.textContent);
      return lines.length ? lines.join(', ') : el.textContent ?? '';
    };
    $('slip').setAttribute('aria-label', parts.map(([k]) => read($(k))).filter(Boolean).join(', '));
    const jobs = openJobs();
    const many = jobs.length > 1; // 열린 일감이 하나면 넘길 것이 없다 — 꼬리표와 점을 뺀다
    for (const k of ['dots', 'peek-prev', 'peek-next']) ($(k).closest('button') ?? $(k)).hidden = !many;
    if (!many) return;
    $('dots').querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', jobs[i] === v.job));
    const prev = stepJob(v.job, -1);
    const next = stepJob(v.job, 1);
    $('peek-prev').textContent = `‹\u00a0${JOB_SHORT[prev]}`;
    $('peek-next').textContent = `${JOB_SHORT[next]}\u00a0›`;
    const fresh = h.eventBadge();
    $('peek-prev-dot').hidden = !fresh || prev !== 'event';
    $('peek-next-dot').hidden = !fresh || next !== 'event';
  }

  /** 매단 건물 · 이웃 둘 — 일감이 바뀔 때만 다시 그린다. 화면이 보일 때만 그릴 수 있다(캔버스 크기) */
  function paintJobArt(v: TitleView, force = false): void {
    const hang = $('hang-cv') as HTMLCanvasElement;
    if (!hang.clientWidth) return;
    const b = (j: JobId) => jobBuilding(j, v.facts, v.theme);
    const prev = stepJob(v.job, -1);
    const next = stepJob(v.job, 1);
    const key = JSON.stringify([b(v.job), b(prev), b(next)]);
    if (!force && key === artKey) return;
    artKey = key;
    paintHang(hang, b(v.job), 30, false, true); // 건물 바닥을 한 높이에 — 남는 자리는 줄이 받는다
    if (openJobs().length < 2) return;
    paintHang($('peek-prev-cv') as HTMLCanvasElement, b(prev), 20, true);
    paintHang($('peek-next-cv') as HTMLCanvasElement, b(next), 20, true);
  }

  function paintTitle(v: TitleView): void {
    titleView = v;
    $('title-rank').textContent = `${SCREENS.license.heading} ${v.rank}`;
    const wal = $('stats');
    wal.innerHTML = `${glyph('dust')}<b class="n">${fmt(v.dust)}</b>${glyph('orb')}<b class="n">${fmt(v.orbit)}</b>`;
    wal.setAttribute('role', 'img');
    wal.setAttribute('aria-label', `${SCREENS.title.dust} ${fmt(v.dust)} · ${SCREENS.title.orbit} ${fmt(v.orbit)}`);
    const today = $('nav-today');
    today.textContent = v.todayTotal > 0 ? `${v.todayDone}/${v.todayTotal}` : '';
    today.hidden = v.todayTotal <= 0;
    // 한 줄 쪽지 = 「머리 · 나머지」 — 머리는 먹 꼬리표, 나머지는 한 줄
    const note = $('home-note');
    note.hidden = !v.note;
    const [head, ...rest] = (v.note?.text ?? '').split(' · ');
    $('note-tag').textContent = head;
    $('note-line').textContent = rest.join(' · ');
    $('buddha').hidden = !v.buddhaMode;
    paintSlip(v);
  }

  /** 일감 바꾸기 — 짐이 크레인을 따라 넘긴 쪽 반대로 빠지고, 넘긴 쪽에서 들어온다(합쳐 약 160ms) */
  function setTitleJob(job: JobId, facts: HomeFacts, dir: -1 | 1): void {
    const v = titleView;
    if (!v) return;
    v.job = job;
    v.facts = facts;
    const hang = $('hang');
    const swap = (): void => { paintSlip(v); paintJobArt(v); };
    window.clearTimeout(slideT);
    if (reduceMotion() || screen !== 'title') {
      hang.style.removeProperty('translate');
      swap();
      return;
    }
    hang.style.removeProperty('transition'); // 빠지는 쪽 = style.css .hf-hang 의 ease-in(가속해 나감)
    hang.style.translate = `${-dir * 260}px 0`;
    slideT = window.setTimeout(() => {
      swap();
      hang.style.transition = 'none';
      hang.style.translate = `${dir * 260}px 0`;
      void hang.offsetWidth;
      hang.style.transition = 'translate 80ms ease-out'; // 들어오는 쪽은 감속해 선다(ease-in이면 제자리에서 툭 멈춘다)
      hang.style.translate = '0px 0px';
    }, 80);
  }

  /* ── 설정 ── */
  function paintSettings(s: SaveSettings): void {
    const first = !settings;
    settings = s;
    for (const [act, on] of [['set-sound', s.sound], ['set-bgm', s.bgm], ['set-sfx', s.sfx], ['set-vib', s.vibration], ['set-hand', s.leftHanded]] as const) {
      const t = $(act);
      // 도장은 방금 누른 토글에만 — 다시 그릴 때마다 켜진 칸이 다 찍혔다(7판 가7). 설정은 제자리에서 바뀌니 이전 값은 칸에서 읽는다
      t.classList.toggle('just', !first && t.classList.contains('on') !== on);
      t.classList.toggle('on', on);
      t.textContent = on ? '켬' : '끔';
      root.querySelector(`[data-act="${act}"]`)?.setAttribute('aria-pressed', String(on));
    }
    paintLevel($('set-shake'), s.shakeLevel);
    paintLevel($('set-flash'), s.flashLevel);
    $('set-layout-state').textContent = isDefaultLayout(s.buttonLayout) ? '기본 배치' : '바꾼 배치';
  }

  /** 이벤트 칸 아랫줄 — 내 최고 기록. 기록이 없는 이벤트는 null */
  function eventBest(id: EventId): string | null {
    const tour = titleView?.tourBest ?? 0;
    const weld = titleView?.weldBest ?? 0;
    if (id === 'tour' && tour > 0) return SCREENS.tour.best(fmtStageTime(tour), tourGrade(tour) ?? 'B');
    if (id === 'weld' && weld > 0) return SCREENS.weldDay.best(weld, weldGrade(weld));
    return null;
  }

  function paintEvents(): void {
    $('event-list').innerHTML = EVENT_STAGES.map((e, i) => {
      const t = e.id === 'today' ? titleView?.todaySite : undefined; // 오늘의 현장 — 잠김이면 버터바 회차처럼 옅은 칸
      const open = !t || t.open;
      const sub = eventBest(e.id) ?? t?.sub ?? e.sub;
      return `<button type="button" class="stroke s${i + 1}" style="--i:${i}"${open ? ` data-act="event" data-event="${e.id}"` : ' disabled'}>`
        + `<b>${escapeHtml(e.name)}</b><span>${escapeHtml(sub)}</span></button>`;
    }).join('');
    const next = titleView?.todaySite?.next ?? [];
    $('event-next').hidden = !next.length;
    $('event-days').innerHTML = next.map((d, i) => `<li style="--i:${i}"><canvas aria-hidden="true"></canvas><b>${d.day}</b>`
      + `<span>${escapeHtml(d.name).replace(/ (?=\S*$)/, '<br>')}</span>${d.weld ? `<i class="tag ink">${SCREENS.events.weld}</i>` : ''}</li>`).join('');
  }

  /** 「다음 현장」 건물 — 캔버스 크기를 재야 해서 화면이 선 뒤에 그린다 */
  function hangNext(): void {
    const next = titleView?.todaySite?.next ?? [];
    $('event-days').querySelectorAll('canvas').forEach((cv, i) => paintHang(cv, next[i].building, 26));
  }

  function paintButter(tier: number): void {
    $('butter-rounds').innerHTML = SCREENS.butter.rounds.map((label, i) => {
      const r = i + 1;
      const [name, part] = label.split(' · ');
      const best = titleView?.butterBest[r] ?? 0;
      const open = r <= tier;
      const sub = open && best > 0 ? `${part} · ${SCREENS.butter.best(best)}` : part;
      return `<button type="button" class="stroke s${r}" style="--i:${i}"${open ? ` data-act="butter-${r}"` : ' disabled'}>`
        + `<b>${brushNum(name)}</b><span>${escapeHtml(sub ?? '')}</span></button>`;
    }).join('');
  }

  function disarmQuit(): void {
    window.clearTimeout(quitArmed);
    quitArmed = 0;
    $('quit').classList.remove('confirm');
  }

  /* ── 확인 창 ── */
  interface ModalAction { label: string; act: string; kind?: 'cta' | 'btn' | 'quiet' | 'danger' | 'pay' }
  function openModal(o: { meta: string; title: string; html: string; actions: readonly ModalAction[]; closable?: boolean; tone?: ModalTone; art?: string }): void {
    $('modal-card').dataset.tone = o.tone ?? 'ink';
    $('modal-art').innerHTML = o.art ?? '';
    $('modal-meta').textContent = o.meta;
    // 제목은 붓글씨 — 숫자만 --black(.bn). 구매 확인(금) 창은 상점 흐름이라 그대로 둔다
    if (o.tone === 'gold') $('modal-title').textContent = o.title;
    else $('modal-title').innerHTML = brushNum(o.title);
    $('modal-body').innerHTML = o.html;
    $('modal-x').hidden = o.closable === false;
    // 누를 것(시작 · 지우기)은 주홍, 돈을 내는 것은 금, 나머지는 테두리. 닫는 길도 같은 크기다
    const cls = (k: ModalAction['kind']): string => (k === 'cta' || k === 'danger' ? ' cta' : k === 'pay' ? ' pay' : '');
    $('modal-actions').innerHTML = o.actions.map((a) => `<button type="button" class="btn${cls(a.kind)}" data-act="${a.act}"${a.kind === 'cta' ? ' data-key-ok' : ''}>${a.label}</button>`).join('');
    if ($('modal').hidden) {
      const a = document.activeElement;
      modalFrom = a instanceof HTMLElement && a !== document.body ? a : null;
    }
    $('modal').hidden = false;
    syncBehind();
    root.classList.add('is-open'); // 플레이 중(오버레이 닫힘)에도 뜰 수 있게
    $('modal-card').focus({ preventScroll: true }); // 화면 낭독·키보드가 창 안에서 시작하게
  }

  function closeModal(start = false): void {
    const md = $('modal');
    if (md.hidden) return;
    md.hidden = true;
    syncBehind();
    $('modal-card').classList.remove('bk-card', 'kit');
    $('modal-body').innerHTML = ''; // iframe 정리
    resetArmed = false;
    kit = null;
    askOk = null;
    if (screen === 'none') root.classList.remove('is-open');
    if (howtoFirst) { howtoFirst = false; h.onHowtoDone(start); }
    const from = modalFrom;
    modalFrom = null;
    if (from?.isConnected && !from.closest('[inert],[hidden]')) from.focus({ preventScroll: true });
  }

  function openDoc(title: string, src: string): void {
    openModal({
      meta: '문서',
      title,
      html: `<iframe class="doc-frame" src="${src}" title="${escapeHtml(title)}"></iframe>`,
      actions: [],
    });
  }

  /** 도감 팝업 — 도감 한 쪽. 이전 · 다음 단추가 번호순으로 칸을 넘긴다 */
  const bookNav: { prev: string | null; next: string | null } = { prev: null, next: null };
  let bookGo: BookGo | null = null;
  function openBookPage(key: string): void {
    const p = bookPopup(key);
    if (!p) return;
    bookNav.prev = p.prev;
    bookNav.next = p.next;
    openModal({ meta: p.meta, title: p.title, html: p.html, actions: [] });
    $('modal-card').classList.add('bk-card');
    $('modal-actions').innerHTML =
      `<button type="button" class="btn" data-act="book-prev"${p.prev ? '' : ' disabled'}>이전</button>`
      + `<button type="button" class="btn" data-act="book-next"${p.next ? '' : ' disabled'}>다음</button>`
      + '<button type="button" class="btn" data-act="modal-close">닫기</button>';
    bookGo = p.go ?? null;
    if (p.go) $('modal-actions').insertAdjacentHTML('afterbegin', `<button type="button" class="btn cta sm" data-act="book-go">${p.go === 'season' ? '현장 보기' : '상점 보기'}</button>`);
  }

  /** 시트 안 누름 — 보유와 한 판 상한 안에서만 움직이고, 궤도조각으로 산 것은 바로 체크한다 */
  function kitAct(act: string, id: KitId): void {
    const def = kitDef(id);
    if (!kit || !def) return;
    const n = kit.sel[id] ?? 0;
    const max = Math.min(def.max, kit.view.items[id]);
    if (act === 'kit-buy') {
      const v = kit.buy(id);
      if (!v) return;
      kit.view = v;
      kit.sel = { ...kit.sel, [id]: 1 };
    } else if (act === 'kit-toggle') kit.sel = { ...kit.sel, [id]: n > 0 ? 0 : 1 };
    else kit.sel = { ...kit.sel, [id]: Math.min(max, Math.max(0, n + (act === 'kit-plus' ? 1 : -1))) };
    $('modal-body').innerHTML = kitHtml(kit.view, kit.sel);
    // 다시 그리면 초점이 날아간다 — 같은 자리로 돌려놓는다(사라진 단추면 시작으로)
    const back = $('modal-body').querySelector<HTMLButtonElement>(`[data-act="${act}"][data-kit="${id}"]:not(:disabled)`)
      ?? root.querySelector<HTMLButtonElement>('[data-act="kit-start"]');
    back?.focus({ preventScroll: true });
  }

  function showHowto(first: boolean): void {
    howtoFirst = first;
    const rows = HOWTO_ROWS.map((r) =>
      `<div class="howto-row"><span class="howto-key ${r.key}">${r.key === 'k-sp' ? '<svg viewBox="0 0 88 88" aria-hidden="true"><path d="M44 3 L85 44 L44 85 L3 44 Z"/></svg>' : ''}</span>`
      + `<p><b>${r.name}</b><span>${r.desc}</span></p></div>`,
    ).join('');
    const supply = SUPPLY.ROTATION.map((id) =>
      `<li><b>${escapeHtml(ITEM_COPY[id].name)}</b>${escapeHtml(ITEM_COPY[id].desc)}</li>`).join('');
    openModal({
      meta: '조작 안내',
      title: '이렇게 부순다',
      html: `<p class="muted">하늘에서 건물이 떨어진다. 바닥에 닿기 전에 벤다. 깔리면 가드 키가 「탈출」로 바뀐다. 한 번 누르면 빠져나온다.</p><div class="howto">${rows}</div>`
        + `<p><b>보급 상자</b> <span class="muted">${SUPPLY.FIRST}번째 건물부터 ${SUPPLY.EVERY}채마다 하나.</span></p><ul class="supply">${supply}</ul>`
        + `<p><b>${escapeHtml(ITEM_COPY.hat.name)}</b> <span class="muted">콤보 ${HAT.COMBO_AT.join(' · ')}에서 하나씩. ${escapeHtml(ITEM_COPY.hat.desc)}</span></p>`,
      actions: [{ label: first ? '시작' : '닫기', act: 'modal-close', kind: first ? 'cta' : 'btn' }],
      closable: !first,
    });
  }

  function showCredits(): void {
    openModal({
      meta: '저작권',
      title: '글꼴',
      html: `<p><b>동해독도 East Sea Dokdo</b><br><span class="muted">붓글씨. Copyright (c) YoonDesign Inc. · SIL Open Font License 1.1</span></p>
        <p><b>고운바탕 Gowun Batang</b><br><span class="muted">본문. Copyright 2021 The Gowun Batang Project Authors · SIL Open Font License 1.1</span></p>
        <p><b>Black Han Sans</b><br><span class="muted">판 속 글자. The Black Han Sans Project Authors · SIL Open Font License 1.1</span></p>
        <p><b>Gunbbu Sans · Gunbbu Mono</b><br><span class="muted">IBM Plex Sans KR · IBM Plex Mono(IBM Corp.)에서 쓰는 글자만 남긴 판. SIL Open Font License 1.1</span></p>
        <p class="muted">모든 글꼴은 쓰는 글자만 남겨 담았어요. 그림·소리·문구는 건뿌가 직접 만들었어요.</p>
        <div class="set-links">
          <button type="button" class="set-link" data-act="doc-ofl-dokdo">동해독도 라이선스</button>
          <button type="button" class="set-link" data-act="doc-ofl-gowun">고운바탕 라이선스</button>
          <button type="button" class="set-link" data-act="doc-ofl-bhs">Black Han Sans 라이선스</button>
          <button type="button" class="set-link" data-act="doc-ofl-plex">IBM Plex 라이선스</button>
        </div>`,
      actions: [],
    });
  }

  function confirmReset(): void {
    resetArmed = true;
    openModal({
      meta: '확인',
      title: '기록을 지울까요?',
      html: '<p>최고 점수 · 해금 · 먼지 · 궤도조각 · 장비가 모두 지워져요. 되돌릴 수 없어요.</p>',
      actions: [
        { label: '닫기', act: 'modal-close', kind: 'quiet' },
        { label: '지우기', act: 'reset-yes', kind: 'danger' },
      ],
    });
  }

  // 구입 안내를 펴면 글이 화면 밖으로 숨지 않게
  root.addEventListener('toggle', (e) => {
    const d = e.target as HTMLDetailsElement;
    if (d.open) d.scrollIntoView({ block: 'nearest' });
  }, true);

  // 홈 좌우 밀기 = 일감 넘기기(조작 키는 홈에서 숨는다). 단추 위에서 시작해도 되고, 밀었으면 그 단추 눌림은 버린다
  let swipeX = 0;
  let swipeY = 0;
  let swipeOn = false;
  let swipedAt = -1e9;
  window.addEventListener('pointerdown', (e) => {
    // 시작 자리 = 홈 화면이나 그 밑 게임 캔버스뿐(안내 창 · 보상 축하 창 위에서 밀면 뒤 일감이 넘어가지 않게)
    const t = e.target as Element;
    swipeOn = e.isPrimary && screen === 'title' && (t.id === 'game' || !!t.closest?.('[data-screen="title"]'));
    swipeX = e.clientX;
    swipeY = e.clientY;
  }, { passive: true });
  window.addEventListener('pointercancel', () => { swipeOn = false; }, { passive: true });
  window.addEventListener('pointerup', (e) => {
    if (!swipeOn) return;
    swipeOn = false;
    const dx = e.clientX - swipeX;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(e.clientY - swipeY) * 1.5) return;
    swipedAt = performance.now();
    h.onJob(dx < 0 ? 1 : -1);
  }, { passive: true });
  root.addEventListener('click', (e) => {
    if (performance.now() - swipedAt < 400) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
    if (!t || (t as HTMLButtonElement).disabled) return;
    const act = t.getAttribute('data-act');
    if (!act) return;
    e.preventDefault();
    switch (act) {
      case 'boot': h.onBoot(); break;
      case 'logo': h.onLogoTap(); break;
      case 'ppu': heroTap(); break;
      case 'job-prev': h.onJob(-1); break;
      case 'job-next': h.onJob(1); break;
      case 'story-skip': h.onStorySkip(); break;
      case 'resume': h.onPauseResume(); break;
      case 'pause-settings': h.onOpenSettings(); break;
      case 'quit': {
        // 판을 버리는 단추 — 한 번 더 눌러야 한다(3초 안)
        if (!quitArmed) {
          $('quit').classList.add('confirm');
          quitArmed = window.setTimeout(disarmQuit, QUIT_CONFIRM_MS);
        } else {
          disarmQuit();
          h.onPauseQuit();
        }
        break;
      }
      case 'set-back': h.onSettingsBack(); break;
      case 'set-sound': if (settings) h.onSettingsPatch({ sound: !settings.sound }); break;
      case 'set-bgm': if (settings) h.onSettingsPatch({ bgm: !settings.bgm }); break;
      case 'set-sfx': if (settings) h.onSettingsPatch({ sfx: !settings.sfx }); break;
      case 'set-vib': if (settings) h.onSettingsPatch({ vibration: !settings.vibration }); break;
      case 'set-hand': if (settings) h.onSettingsPatch({ leftHanded: !settings.leftHanded }); break;
      case 'set-shake': if (settings) h.onSettingsPatch({ shakeLevel: levelOf(t) }); break;
      case 'set-flash': if (settings) h.onSettingsPatch({ flashLevel: levelOf(t) }); break;
      case 'set-layout': h.onLayoutEdit(); break;
      case 'howto': showHowto(false); break;
      case 'training': h.onTraining(); break;
      case 'privacy': openDoc('개인정보 처리방침', './privacy.html'); break;
      case 'contact':
        openModal({ meta: '설정', title: '문의', html: CONTACT_HTML, actions: [{ act: 'contact-mail', label: '메일 쓰기', kind: 'cta' }, { act: 'contact-copy', label: '주소 복사' }] });
        break;
      case 'contact-mail': location.href = h.contactHref(); break;
      case 'contact-copy':
        (navigator.clipboard?.writeText(CONTACT_MAIL) ?? Promise.reject()).then(() => api.toast('주소를 복사했어요.'), () => api.toast(CONTACT_MAIL));
        break;
      case 'credits': showCredits(); break;
      case 'doc-ofl-dokdo': openDoc('동해독도', './fonts/OFL-EastSeaDokdo.txt'); break;
      case 'doc-ofl-gowun': openDoc('고운바탕', './fonts/OFL-GowunBatang.txt'); break;
      case 'doc-ofl-bhs': openDoc('Black Han Sans', './fonts/OFL-BlackHanSans.txt'); break;
      case 'doc-ofl-plex': openDoc('IBM Plex', './fonts/OFL-IBMPlex.txt'); break;
      case 'reset': confirmReset(); break;
      case 'account': h.onAccount(t.getAttribute('data-acc') ?? ''); break;
      case 'reset-yes':
        if (resetArmed) { closeModal(); h.onResetData(); }
        break;
      case 'modal-close': closeModal(true); break;
      case 'book-go': closeModal(); if (bookGo) h.onBookGo(bookGo); break;
      case 'kit-toggle':
      case 'kit-plus':
      case 'kit-minus':
      case 'kit-buy': kitAct(act, t.getAttribute('data-kit') as KitId); break;
      case 'kit-start': {
        const k = kit;
        closeModal();
        k?.start(k.sel);
        break;
      }
      case 'ask-yes': {
        const ok = askOk;
        closeModal();
        ok?.();
        break;
      }
      case 'home-note':
        if (titleView?.note?.to === 'shop') h.onOpenPack();
        else h.onOpenMissions();
        break;
      case 'butter-1': h.onButterRound(1); break;
      case 'butter-2': h.onButterRound(2); break;
      case 'butter-3': h.onButterRound(3); break;
      case 'butter-back': h.onButterBack(); break;
      case 'events-back': h.onMetaBack(); break;
      case 'event': h.onEvent(t.getAttribute('data-event') as EventId); break;
      case 'stage':
      case 'hang': h.onJobTap(); break;
      case 'stage-back': if (!stageUi.back()) h.onMetaBack(); break;
      case 'meta-back': h.onMetaBack(); break;
      case 'meta-top': t.closest('.ov-meta')?.querySelector('.ov-body')?.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }); break;
      case 'go-shop': h.onGameOverShop(); break;
      case 'go-missions': h.onGameOverMissions(); break;
      case 'rk': h.onResultKey(t.getAttribute('data-k') as TouchAction); break;
      case 'tab-missions': h.onOpenMissions(); break;
      case 'tab-shop': h.onOpenShop(); break;
      case 'tab-book': h.onOpenBook(); break;
      case 'book-prev': if (bookNav.prev) openBookPage(bookNav.prev); break;
      case 'book-next': if (bookNav.next) openBookPage(bookNav.next); break;
      case 'tab-more': h.onOpenSettings(); break;
      default:
        break;
    }
  });

  // 창 바깥을 누르면 닫는다 — 첫 실행 안내는 단추로만
  $('modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget && !howtoFirst) closeModal();
  });

  // 창 키보드: Enter · Z = 창의 주홍 단추(출근부 받기 · 시작 장비 시작 …). Esc = 닫기(scenes handleBack).
  // 돈 내기(pay) · 지우기(danger)는 손으로만 — data-key-ok는 cta에만 붙는다. 초점이 다른 단추에 있으면 Enter는 그 단추(브라우저 기본).
  // 문서 capture에서 받아 멈춘다 — window의 게임 입력(input.ts Z = 공격)이 창이 닫힌 뒤 홈 공격 키로 새지 않게
  document.addEventListener('keydown', (e) => {
    const md = $('modal');
    if (md.hidden || md.inert || (e.code !== 'KeyZ' && e.code !== 'Enter' && e.code !== 'NumpadEnter')) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t?.closest('input, textarea, [contenteditable="true"]')) return;
    if (e.code !== 'KeyZ' && t?.closest('button, a, summary')) return;
    const ok = $('modal-actions').querySelector<HTMLButtonElement>('[data-key-ok]');
    if (!ok) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) ok.click();
  }, true);

  /** 굴리는 중인 결과 숫자를 끝 값으로 — 누름 · 화면 떠남. 게이트(키 잠금)는 건드리지 않는다 */
  let rollEnd: (() => void) | null = null;

  /**
   * 결과 숫자가 쌓인다 — 점수가 0에서 틱 소리와 올라가고(SCORE_ROLL_MS), 최고 기록을 넘는 그 순간 「신기록」 인장이 찍힌다.
   * 이어 번 먼지가 +0에서 쌓인다. 동작 줄이기면 처음부터 끝 값(인장도 그 자리에 그대로).
   */
  function rollScore(o: { el: HTMLElement; to: number; on: OverlayScreen; prevBest: number; mark?: HTMLElement | null; dust?: HTMLElement | null; dustTo?: number }): void {
    rollEnd?.();
    const tk = ++scoreToken;
    const dustTo = o.dustTo ?? 0;
    const finish = (): void => {
      if (rollEnd === finish) rollEnd = null;
      o.el.textContent = fmt(o.to);
      if (o.dust) o.dust.textContent = `+${fmt(dustTo)}`;
      if (o.mark) o.mark.hidden = false;
    };
    if (reduceMotion() || (o.to <= 0 && dustTo <= 0)) { finish(); return; }
    rollEnd = finish;
    o.el.textContent = '0';
    if (o.dust) o.dust.textContent = '+0';
    if (o.mark) o.mark.hidden = true;
    const t0 = performance.now() + SCORE_ROLL_AT;
    let tickAt = 0;
    let coined = false;
    const frame = (now: number): void => {
      if (rollEnd !== finish) return; // 건너뛰었다 · 새 결과가 떴다
      if (tk !== scoreToken || screen !== o.on) { finish(); return; }
      const e = now - t0;
      if (e >= 0) {
        const r = rollAt(e, o.to, o.prevBest, dustTo);
        o.el.textContent = fmt(r.score);
        if (r.score < o.to && now - tickAt >= ROLL.TICK_MS) { tickAt = now; playSfx('uiBlip', { pitchSemitones: Math.round((7 * r.score) / o.to) }); }
        if (o.mark?.hidden && r.mark) { o.mark.hidden = false; playSfx('stamp'); } // 넘는 그 순간 한 번
        if (o.dust && dustTo > 0 && r.score >= o.to && e >= ROLL.SCORE_MS + ROLL.DUST_GAP) {
          if (!coined) { coined = true; playSfx('coin'); }
          o.dust.textContent = `+${fmt(r.dust)}`;
        }
        if (r.done) { finish(); return; }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /* ── 결과 넷 = 현장 화면 + 보고서 한 장(style.css .ov-rp). 띠(모드) · 보고서(끝 줄 = 다음 목표 + 상점 · 미션 단추) · 귀퉁이 먹 도장.
     누를 것은 조작 구역의 결과 단추(.rp-acts, setResultKeys — 동작은 scenes resultDo · ui/resultLogic.ts). 조작 키는 숨는다.
     화면 글은 원래 결과 화면의 말 · 값만 ── */
  interface RpOpts {
    goal?: string;
    goalId?: string;
    goalTag?: string;
    mode: string;
    /** 귀퉁이 먹 도장 글. grade = 등급 글자(S · A · B — 본문 굵게) */
    stamp?: string;
    grade?: boolean;
    body: string;
    /** 다음 목표 줄 끝 단추 — 결과의 상점 · 미션 지름길 */
    tab?: { act: string; label: string };
  }
  /** 마지막으로 그린 결과 단추 얼굴(JSON). 보고서를 새로 그리면 비운다 */
  let rkFaces = '';
  function paintRp(name: OverlayScreen, o: RpOpts): HTMLElement {
    const el = screenEl(name) as HTMLElement;
    const goal = o.goal
      ? `<span class="rp-goal">${lb(o.goalTag ?? SCREENS.gameover.nextTag)}${o.goalId ? swordSvg(o.goalId) : ''}<span class="t">${goalHtml(o.goal)}</span></span>`
      : '';
    const tab = o.tab ? `<button type="button" class="rk rp-go" data-act="${o.tab.act}">${o.tab.label}</button>` : '';
    const next = goal || tab ? `<div class="rp-next">${goal}${tab}</div>` : '';
    const stamp = o.stamp ? `<span class="rp-stamp${o.grade ? ' grade' : ''}" role="img" aria-label="${escapeHtml(o.stamp)}">${escapeHtml(o.stamp)}</span>` : '';
    el.innerHTML = `<div class="hf-band"><span class="tag rp-mode">${escapeHtml(o.mode)}</span></div>${BAND_LINE}`
      + `<article class="rp" aria-label="${STAGE_MODE.report}"><header class="rp-h"><b>${STAGE_MODE.report}</b><span>${escapeHtml(h.resultWho())}</span></header>${o.body}${next}</article>${stamp}`
      + '<div class="rp-acts"></div>';
    rkFaces = '';
    return el;
  }
  /** 결과 단추 — 공격 자리 = 주홍 폭 단추, 나머지(점프 · 필살 · 가드 자리)는 그 밑 한 줄. 동작 없는 자리는 안 그린다 */
  function setResultKeys(f: KeyFaces | null): void {
    const key = f ? JSON.stringify(f) : '';
    if (key === rkFaces) return;
    const box = RESULTS.has(screen) ? screenEl(screen)?.querySelector<HTMLElement>('.rp-acts') : null;
    if (!box) return;
    rkFaces = key;
    const had = document.activeElement instanceof HTMLElement && box.contains(document.activeElement)
      ? document.activeElement.getAttribute('data-k') : null;
    const btn = (k: TouchAction): string => {
      const c = f?.[k];
      if (!c || c.tone === 'rest') return '';
      const shut = c.tone === 'faint';
      const sub = c.sub ? `<small>${escapeHtml(c.sub.replace('\n', ' · '))}</small>` : '';
      return `<button type="button" class="${k === 'attack' ? 'seal rk-main' : 'rk'}${shut ? ' shut' : ''}" data-act="rk" data-k="${k}" aria-disabled="${shut}"><b>${escapeHtml(c.label)}</b>${sub}</button>`;
    };
    const row = (['jump', 'special', 'guard'] as const).map(btn).join('');
    box.innerHTML = btn('attack') + (row ? `<div class="rk-row">${row}</div>` : '');
    if (had) box.querySelector<HTMLElement>(`[data-k="${had}"]`)?.focus({ preventScroll: true });
  }
  const lb = (t: string): string => `<span class="lb">${t}</span>`;
  const verdict = (t: string): string => `<div class="rp-j">${lb('판정')}<b>${escapeHtml(t)}</b></div>`;
  /** 점수 옆 한 줄 — 넘은 것(지난주 · 이 무기)이 먼저, 없으면 모자란 몫 */
  const gapText = ({ toBest, toWeek = 0, weaponBeat, recent }: GameOverView): string => {
    if (toWeek === -1) return SCREENS.gameover.weekBeat;
    if (weaponBeat) return SCREENS.gameover.weaponBeat;
    if (recent) return SCREENS.gameover.recentRank(recent.of, recent.rank);
    if (toWeek > 0 && (toBest <= 0 || toWeek < toBest)) return SCREENS.gameover.toWeek(toWeek);
    return toBest > 0 ? SCREENS.gameover.toBest(toBest) : '';
  };
  const scoreRow = (el: string, best: boolean, gap = '', won = false): string =>
    `<div class="rp-sc">${lb('점수')}<b class="n" data-el="${el}"></b>${best ? `<i class="rp-best" data-el="${el}-best">${SCREENS.stamps.best}</i>` : ''}`
    + `${gap ? `<i class="rp-gap${won ? ' won' : ''}">${gap}</i>` : ''}</div>`;
  const cell = (dt: string, dd: string, cls = 'n'): string => `<div><dt>${dt}</dt><dd class="${cls}">${dd}</dd></div>`;

  const api: OverlayApi = {
    getScreen: () => screen,
    showBoot(): void { enter('boot'); },
    showTitle(v: TitleView, after?: HomeAfter): void {
      const same = screen === 'title';
      enter('title', () => paintTitle(v));
      if (same) heroPose(heroCur, heroCur === HERO_IDLE ? 0 : HERO_RISE_MS); // 누워 있었으면 일어날 시계를 다시 건다
      else heroReset();
      if (after) heroAfter(after);
      paintJobArt(v, true);
    },
    setTitleJob,
    showStory(lines: readonly string[], opts: StoryOpts = {}): void {
      enter('story', () => {
        $('story').innerHTML = lines.map((ln) => (ln ? `<p>${escapeHtml(ln)}</p>` : '<p class="ov-gap"></p>')).join('');
        $('story-stamps').innerHTML = (opts.stamps ?? []).map((t) => `<span class="seal ink">${brushNum(t)}</span>`).join('');
        const scr = screenEl('story') as HTMLElement;
        const wipe = opts.wipeTicks ?? 0;
        scr.classList.toggle('has-wipe', wipe > 0);
        scr.style.setProperty('--wipe', `${Math.round(wipe * TICK * 1000)}ms`);
        scr.classList.toggle('has-hang', opts.hang !== undefined);
        scr.classList.toggle('wide', opts.hang === 'executor' || opts.hang === 'broken');
        scr.classList.toggle('low', lines.length > 5); // 긴 2막 도입 글에 자리를 준다
        scr.classList.toggle('is-end', opts.ending === true);
        let para = 0;
        for (const el of $('story').children as HTMLCollectionOf<HTMLElement>) { el.style.setProperty('--p', String(para)); if (el.classList.contains('ov-gap')) para += 1; }
      });
      if (opts.hang) paintStoryArt($('story-hang') as HTMLCanvasElement, opts.hang); // 화면이 선 뒤라야 크기가 잡힌다
    },
    showPause(v: PauseView): void {
      disarmQuit();
      enter('pause', () => {
        $('pause-stats').innerHTML = `<span>점수</span><b>${fmt(v.score)}</b><span>콤보 <i>${fmt(v.combo)}</i></span>`
          + (v.perks ? `<span class="p-perk">${escapeHtml(v.perks)}</span>` : '');
      });
    },
    showSettings(s: SaveSettings, fromPause: boolean, account?: AccountView | null): void {
      enter('settings', () => {
        paintSettings(s);
        paintAccount($('acc-row'), fromPause ? null : account ?? null); // 판 도중엔 저장을 갈아 끼우지 않는다
        $('set-back').textContent = fromPause ? '뒤로' : '홈';
        // 판 도중엔 기록 지우기를 숨긴다 — 진행 중인 판과 저장이 엇갈리는 길을 막는다
        $('reset-row').hidden = fromPause;
        $('training-row').hidden = fromPause; // 수습 교육도 홈에서만 — 판 도중에 새 판을 열지 않는다
      });
    },
    showEvents(v?: TitleView): void { if (v) titleView = v; enter('events', paintEvents); hangNext(); h.onEventsSeen(); },
    showButterPick(tier: number): void { enter('butter', () => paintButter(tier)); },
    showGameOver(v: GameOverView): void {
      enter('gameover', () => {
        const g = SCREENS.gameover;
        paintRp('gameover', {
          goal: v.goal,
          goalId: v.goalId,
          goalTag: v.goalTag,
          mode: v.mode,
          stamp: v.best ? g.stampBest : g.stamp,
          tab: v.goalMissions ? { act: 'go-missions', label: SCREENS.tabs.missions } : { act: 'go-shop', label: SCREENS.tabs.shop },
          body: verdict(g.title) + scoreRow('go-score', v.best, gapText(v), v.toWeek === -1 || v.weaponBeat === true || !!v.recent)
            + `<dl class="rp-tb">${cell(g.buildings, `${fmt(v.buildings)}<small>채</small>`)}${cell('최고 콤보', fmt(v.combo))}`
            + `${cell(g.dust, `<span data-el="go-dust">+${fmt(v.dustGained)}</span>${v.vaultDust ? `<i class="rp-gap rp-vd">${g.vaultDust(v.vaultDust)}</i>` : ''}`)}${cell(v.zoneTag ?? g.zone, escapeHtml(v.zone), 't')}</dl>`
            + `<p class="rp-bg">${lb('비고')}<span>${escapeHtml(v.line)}</span></p>`
            + (v.perks ? `<p class="rp-ln rp-perk">${lb('조건')}<span>${escapeHtml(v.perks)}</span></p>` : '')
            + (v.cut2 ? `<p class="rp-ln rp-perk">${lb(g.cut2Tag)}<span>${g.cut2Line(v.cut2)}</span></p>` : ''),
        });
      });
      rollScore({ el: $('go-score'), to: v.score, on: 'gameover', prevBest: v.prevBest, mark: v.best ? $('go-score-best') : null, dust: $('go-dust'), dustTo: v.dustGained });
    },
    showOpsEnd(v: OpsEndView): void {
      enter('opsend', () => {
        const [label, value] = v.rows[0] ?? ['', ''];
        const rest = v.rows.slice(1).map(([k, val]) => cell(escapeHtml(k), escapeHtml(val))).join('');
        paintRp('opsend', {
          goal: v.progress,
          mode: v.mode,
          stamp: v.grade ?? undefined,
          grade: true,
          body: verdict(v.title)
            + `<div class="rp-sc">${lb(escapeHtml(label ? `${v.name} · ${label}` : v.name))}<b class="n">${escapeHtml(value)}</b></div>`
            + (rest ? `<dl class="rp-tb">${rest}</dl>` : '')
            + `<p class="rp-ln">목표 · ${escapeHtml(v.goal)}</p>`
            + `<p class="rp-ln muted">${escapeHtml(v.foot)}</p>`,
        });
      });
    },
    showOps(opts): void {
      enter('ops', () => paintOps($('body-ops'), opts, (id) => h.onOpsPick(id)));
    },
    showStages(opts, detail): void {
      enter('stages', () => stageUi.show(opts, detail));
    },
    stagesBack: () => screen === 'stages' && stageUi.back(),
    setResultKeys,
    skipRoll: () => { rollEnd?.(); },
    showStageEnd(v): void {
      enter('stageend', () => {
        const r = stageReport(v);
        bindFlip(paintRp('stageend', { mode: v.mode ?? STAGE_MODE.title, stamp: r.stamp || undefined, body: r.html }));
      });
    },
    showMissions(v): void {
      enter('missions', () => paintMissions($('body-missions'), v, (id, boost) => h.onClaimMission(id, boost), (kind) => h.onTake(kind), (line) => h.onAchieve(line)));
    },
    showShop(inv, owned, paths, pack, tab): void {
      enter('shop', () => paintShop($('body-shop'), inv, owned, paths, pack, {
        onBuy: (id) => h.onBuySku(id),
        onAdPack: () => h.onAdOrbit(),
        onOrbit: (id) => h.onUnlockOrbit(id),
        onDust: (id) => h.onUnlockDust(id),
        onExchange: () => h.onExchangeDust(),
        onExam: () => h.onExam(),
        onEquip: (slot, id) => h.onEquip(slot, id),
        onKitBuy: (id) => h.onKitBuy(id),
        onRestore: () => h.onRestore(),
        onCoffee: () => h.onCoffee(),
        onRegular: () => h.onRegular(),
      }, tab));
    },
    showBook(inv, owned, masks, record): void {
      enter('book', () => paintBook($('body-book'), inv, owned, openBookPage, masks, record));
    },
    showKit(v, start, buy): void {
      openModal({
        tone: 'brown',
        art: goods('toolbox'),
        meta: '시작 장비',
        title: '들고 갈 것',
        html: kitHtml(v, {}),
        actions: [{ label: '닫기', act: 'modal-close', kind: 'quiet' }, { label: '시작', act: 'kit-start', kind: 'cta' }],
      });
      kit = { view: v, sel: {}, start, buy };
      $('modal-card').classList.add('kit');
      toastEl.classList.remove('on'); // 방금 받은 보상 알림이 시작 단추를 가리지 않게
      root.querySelector<HTMLButtonElement>('[data-act="kit-start"]')?.focus({ preventScroll: true });
    },
    ask(o, ok): void {
      openModal({
        tone: o.tone,
        art: o.art,
        meta: o.meta,
        title: o.title,
        html: (o.html ?? '') + (o.lines ?? []).map((ln) => `<p>${escapeHtml(ln)}</p>`).join('') + (o.fine?.length ? infoHtml(o.fine) : ''),
        actions: [
          ...(o.no ? [{ label: o.no, act: 'modal-close', kind: 'quiet' as const }] : []),
          { label: o.yes, act: 'ask-yes', kind: o.pay ? 'pay' as const : 'cta' as const },
        ],
      });
      askOk = ok;
    },
    showEnding(v: EndingView): void {
      enter('ending', () => {
        const r = SCREENS.result;
        paintRp('ending', {
          mode: v.mode,
          stamp: '완료',
          body: verdict(r.success) + scoreRow('end-score', v.best)
            + `<dl class="rp-tb">${cell('최고 콤보', fmt(v.maxCombo))}</dl>`
            + `<p class="rp-ln">${v.fullCombo ? r.fullComboNote : r.tokotonUnlock}</p>`
            + `<p class="rp-bg">${lb('비고')}<span>${r.petals}</span></p>`,
        });
      });
      rollScore({ el: $('end-score'), to: v.score, on: 'ending', prevBest: v.prevBest, mark: v.best ? $('end-score-best') : null });
    },
    showHowto,
    modalOpen: () => !$('modal').hidden,
    closeModal: () => closeModal(),
    toast(text: string, hold = false): void {
      window.clearTimeout(toastTimer);
      if (!text) { toastEl.classList.remove('on'); return; }
      toastEl.textContent = text;
      replay(toastEl, 'on');
      if (!hold) toastTimer = window.setTimeout(() => toastEl.classList.remove('on'), TOAST_MS);
    },
    hide(): void { enter('none'); },
  };

  return api;
}

/** 홈 일감 판단 재료 — 화면(titleViewFromSave)과 확인 동작(scenes)이 같은 식으로 만든다 */
export function homeFactsFromSave(save: SaveData, debugOpen = false): HomeFacts {
  return homeFactsOf(save, lastDiffPick(), debugOpen || isDevUnlocked());
}

export function titleViewFromSave(save: SaveData, job: JobId, debugOpen = false): TitleView {
  const unlocked = debugOpen || isDevUnlocked();
  const today = dailyDone(save.daily);
  const chapter = Math.min(3, unlocked ? 3 : save.unlockedChapters);
  return {
    job,
    facts: homeFactsFromSave(save, debugOpen),
    bestArcade: save.bestArcade,
    bestTokoton: save.bestTokoton,
    buddhaMode: save.buddhaMode && import.meta.env.DEV,
    dust: save.dust,
    orbit: save.orbit,
    todayDone: today.done,
    todayTotal: today.total,
    butterBest: save.butterBest,
    tourBest: save.tourBest,
    weldBest: save.weldBest,
    rank: licenseTitle(save.license),
    loadout: save.loadout,
    maskArt: save.maskArt,
    theme: regionOf(chapter).theme,
    chapter,
    note: null,
  };
}
