// 건뿌 보상형 광고 포트.
// 웹 = 광고 없음(봉인). 네이티브 셸 = @capacitor-community/admob 을 **런타임 조회**로만 사용
// (정적/동적 bare import 금지 — podoal 프로덕션 검증 패턴 이식, 08-30 Wave 4).
// 계약: 이 모듈은 어떤 환경에서도 throw 하지 않는다. 결과는 전부 반환값이다.
// 지급: gunbbu는 백엔드 0·로컬 세이브 게임 — 클라 콜백 지급(SSV 없음)은 일부러 고른 것이다.
// 서버가 생기면 podoal admobSsv.ts 이식이 다음 단계.

export type AdKind = 'revive' | 'missionBoost' | 'orbitPack';
/** left = 받는 사이 그 화면을 떠났다. 광고는 띄우지 않고 다음 누름에 쓰게 쥐고 있다 */
export type AdResult = 'ok' | 'fail' | 'skip' | 'left';

export interface AdsPort {
  ready(): boolean;
  /** still = 다 받은 뒤에도 띄워도 되나. 그새 다른 화면으로 갔으면 난데없이 전면 광고가 덮친다 */
  showRewarded(kind: AdKind, still?: () => boolean): Promise<AdResult>;
  /** 한 편을 미리 받아 둔다(홈 · 판 끝처럼 화면이 쉬는 때만 부른다). 이미 받아 뒀거나, 이번에 켠 뒤 광고를 누른 적이 없으면 아무 일도 없다 */
  warm(): void;
}

/** AdMob 공식 테스트 리워드 단위 — 실 단위 ID로 교체 전까지 항상 이 값. */
const TEST_REWARDED_AD_UNIT_ID = 'ca-app-pub-3940256099942544/5224354917';
// 실 ID는 빌드 변수(VITE_ADMOB_REWARDED_ID)로 주입 — 없으면 테스트 단위.
const REWARDED_AD_UNIT_ID = (import.meta.env.VITE_ADMOB_REWARDED_ID as string | undefined) || TEST_REWARDED_AD_UNIT_ID;
// 실 단위는 실 앱 ID로 구운 AAB(versionCode가 LIVE_MIN_BUILD 이상)에서만 쓴다. 앱 ID는 네이티브라 OTA로 안 바뀌는데
// .env.production의 실 단위는 OTA 묶음에도 실리므로, 시험 앱 ID 앱(시험 AAB code<10 · 비공개 테스트 기기)은 런타임에 시험 단위로 돌린다.
// shell/android/app/build.gradle 이 같은 값으로 두 방향(시험 앱 ID + code 10 이상 · 실 앱 ID + code 10 미만)을 막는다.
const LIVE_MIN_BUILD = 10;
async function rewardedUnitId(): Promise<string> {
  try {
    const app = (window as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor?.Plugins?.App as
      { getInfo?: () => Promise<{ build?: string }> } | undefined;
    return Number((await app?.getInfo?.())?.build) >= LIVE_MIN_BUILD ? REWARDED_AD_UNIT_ID : TEST_REWARDED_AD_UNIT_ID;
  } catch {
    return TEST_REWARDED_AD_UNIT_ID; // 빌드 번호를 못 읽으면 시험 단위(무효 트래픽이 없는 쪽)
  }
}

// 플러그인 이벤트 — @capacitor-community/admob RewardAdPluginEvents와 짝
const REWARD_EVENT = 'onRewardedVideoAdReward';
const DISMISS_EVENT = 'onRewardedVideoAdDismissed';
const LOAD_FAILED_EVENT = 'onRewardedVideoAdFailedToLoad';
// show 실패는 Dismissed가 안 오고 show() 콜도 영구 미결(플러그인 소스 실측) — 이 이벤트가 유일 공지
const SHOW_FAILED_EVENT = 'onRewardedVideoAdFailedToShow';
// prepare가 reject도 resolve도 없이 림보에 빠지는 경우의 상한 — settle 경주는 prepare 후에야 시작되므로 별도.
// 사람이 글 한 줄을 보며 기다리는 시간이라 30초에서 줄였다(12-27). 늦게 온 광고는 버려진다
const PREPARE_TIMEOUT_MS = 15_000;
// 미리 받은 광고의 수명 — AdMob 보상형은 한 시간 뒤 못 쓴다. 그 앞에서 버린다
const WARM_MS = 50 * 60_000;
// 닫힘 이벤트 미도달 상한 — 버튼이 영구히 물리는 것을 막는다 (podoal 실측 처방)
const SETTLE_TIMEOUT_MS = 180_000;

interface ListenerHandle { remove?: () => unknown }
interface AdMobPlugin {
  initialize?: (options?: unknown) => Promise<unknown>;
  prepareRewardVideoAd?: (options: unknown) => Promise<unknown>;
  showRewardVideoAd?: (options?: unknown) => Promise<unknown>;
  addListener?: (event: string, handler: (info?: unknown) => void) => Promise<ListenerHandle> | ListenerHandle;
}

function getAdMobPlugin(): AdMobPlugin | null {
  if (typeof window === 'undefined') return null;
  const plugins = (window as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor?.Plugins;
  return (plugins?.AdMob as AdMobPlugin | undefined) ?? null;
}

/** 플러그인 존재만이 아니라 쓸 메서드가 함수인지까지 본다 — 모양 다른 빌드에서 죽은 버튼 방지 */
function nativeAdSupported(): boolean {
  const admob = getAdMobPlugin();
  return admob !== null
    && typeof admob.prepareRewardVideoAd === 'function'
    && typeof admob.showRewardVideoAd === 'function';
}

function urlHasDebug1(): boolean {
  if (!import.meta.env.DEV) return false; // 디버그 경로는 개발 빌드에서만
  try {
    if (typeof location === 'undefined') return false;
    return new URLSearchParams(location.search).get('debug') === '1';
  } catch {
    return false;
  }
}

let initPromise: Promise<void> | null = null;
function ensureInitialized(admob: AdMobPlugin): Promise<void> {
  if (typeof admob.initialize !== 'function') return Promise.resolve();
  if (initPromise) return initPromise;
  // 아동 대상 아님·동의 연령 미만 아님·최대 등급 Teen (MaxAdContentRating.Teen = 'Teen' — enum import 금지라 문자열)
  const p = Promise.resolve(admob.initialize({
    tagForChildDirectedTreatment: false,
    tagForUnderAgeOfConsent: false,
    maxAdContentRating: 'Teen',
  }))
    .then(() => undefined)
    .catch(() => { initPromise = null; }); // 실패는 기억하지 않는다 — 다음 시도에서 재시도
  initPromise = p;
  return p;
}

async function addListenerSafe(
  admob: AdMobPlugin,
  event: string,
  handler: (info?: unknown) => void,
): Promise<ListenerHandle | null> {
  if (typeof admob.addListener !== 'function') return null;
  try {
    return (await admob.addListener(event, handler)) ?? null;
  } catch {
    return null;
  }
}

function hasRewardAmount(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const amount = (value as { amount?: unknown }).amount;
  return typeof amount === 'number' && Number.isFinite(amount) && amount > 0;
}

// ★동시 호출 가드(08-30 검증 P1): 리스너가 전역이라 더블탭 시 광고 1개의 보상 이벤트가
// 두 호출 모두에 전달돼 N배 지급이 됐다. 진행 중이면 즉시 'fail' — 세 호출부를 한 번에 막는다.
let adInFlight = false;

/** 광고 하나 불러오기. 실패는 throw */
async function prepare(admob: AdMobPlugin): Promise<void> {
  await ensureInitialized(admob);
  const adId = await rewardedUnitId();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // ★prepare 림보 상한(08-30 검증): settle 경주는 prepare 이후에야 시작되므로 여기가 사각.
    await Promise.race([
      admob.prepareRewardVideoAd!({ adId }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('prepare timeout')), PREPARE_TIMEOUT_MS); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// 미리 받기(12-26) — 부활은 죽은 직후에 누른다. 그때부터 불러오면 몇 초를 빈 화면으로 기다린다.
// ★이번에 켠 뒤 광고 단추를 한 번은 누른 사람만: 처리방침이 「광고 보기 버튼을 누르지 않으면 전송되지 않습니다」라고 약속한다
// (public/privacy.html 국외 이전). 처음부터 받으려면 그 문장부터 고쳐 시행한다.
// 한 편만 쥐고, 실패하면 비워 다음 쉬는 때 다시 받는다. 플러그인은 단위마다 마지막으로 받은 한 편을 보여 준다.
let pressed = false;
let warmed: { at: number; got: Promise<boolean> } | null = null;
function warmNative(): void {
  const admob = getAdMobPlugin();
  if (!admob || !pressed || adInFlight || (warmed && Date.now() - warmed.at < WARM_MS)) return;
  const w = { at: Date.now(), got: prepare(admob).then(() => true, () => false) };
  warmed = w;
  void w.got.then((ok) => { if (!ok && warmed === w) warmed = null; });
}

/** 받아 둔 것이 있으면 그걸로, 보여 주지 못했으면 새로 받아 한 번 더 */
async function showNativeRewarded(still: () => boolean): Promise<AdResult> {
  if (adInFlight) return 'fail';
  adInFlight = true;
  pressed = true;
  try {
    const w = warmed;
    warmed = null;
    if (w && Date.now() - w.at < WARM_MS && (await w.got)) {
      if (!still()) { warmed = w; return 'left'; }
      const r = await showOnce(true, still);
      if (r !== 'fail') return r;
    }
    return await showOnce(false, still);
  } finally {
    adInFlight = false;
  }
}

/** 네이티브 리워드 광고 1회 — earned/dismissed/failed 를 AdResult로 접는다 */
async function showOnce(prepared: boolean, still: () => boolean): Promise<AdResult> {
  const admob = getAdMobPlugin();
  if (!admob) return 'fail';
  const handles: ListenerHandle[] = [];
  let earned = false;
  let settle: ((o: AdResult) => void) | null = null;
  const closed = new Promise<AdResult>((resolve) => { settle = resolve; });
  try {
    await ensureInitialized(admob);
    const rewardHandle = await addListenerSafe(admob, REWARD_EVENT, () => { earned = true; });
    const dismissHandle = await addListenerSafe(admob, DISMISS_EVENT, () => {
      settle?.(earned ? 'ok' : 'skip');
      settle = null;
    });
    const failHandle = await addListenerSafe(admob, LOAD_FAILED_EVENT, (info) => {
      // 에러 코드(1=잘못된 요청·3=no fill)가 실패 원인 특정의 유일한 창구 — 로그로만
      console.warn('[ads] load failed', info);
    });
    // ★show 실패(액티비티 전환 등)는 Dismissed도 show() resolve도 없다 — 이걸 안 들으면
    // 경주 전 팔이 침묵해 180초를 꽉 채운다 (08-30 검증)
    const showFailHandle = await addListenerSafe(admob, SHOW_FAILED_EVENT, (info) => {
      console.warn('[ads] show failed', info);
      settle?.('fail');
      settle = null;
    });
    for (const h of [rewardHandle, dismissHandle, failHandle, showFailHandle]) if (h) handles.push(h);

    if (!prepared) {
      await prepare(admob);
      if (!still()) { warmed = { at: Date.now(), got: Promise.resolve(true) }; return 'left'; }
    }

    // ★show()를 그대로 await 금지: 플러그인은 보상 획득 시에만 resolve한다 —
    // 중간에 닫으면 영영 대기라 닫힘·타임아웃과 경주시킨다 (podoal 실측).
    const shownRace: Promise<AdResult> = Promise.resolve(admob.showRewardVideoAd!()).then(
      (shown) => {
        if (hasRewardAmount(shown)) earned = true;
        return dismissHandle ? new Promise<never>(() => { /* 닫힘 이벤트에 판정 위임 */ }) : 'ok';
      },
      () => 'fail' as const,
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<AdResult>((resolve) => {
      timer = setTimeout(() => resolve(earned ? 'ok' : 'skip'), SETTLE_TIMEOUT_MS);
    });
    try {
      return await Promise.race(dismissHandle ? [closed, timeout, shownRace] : [timeout, shownRace]);
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    console.warn('[ads] rewarded failed', { err, adId: REWARDED_AD_UNIT_ID });
    return 'fail';
  } finally {
    for (const h of handles) {
      try { h.remove?.(); } catch { /* 해제 실패 무해 */ }
    }
  }
}

/**
 * AdsPort.
 * - 네이티브 셸 + AdMob 플러그인 → 실제 리워드 광고.
 * - 웹(?debug=1 제외) → ready()=false, showRewarded='skip' — 광고를 위장하지 않는다 (P0-2).
 * - 헤드리스 테스트(window 없음) → 결정론 'ok'.
 */
export function createAdsPort(opts?: { debugAutoOk?: boolean }): AdsPort {
  const debugAutoOk = opts?.debugAutoOk ?? urlHasDebug1();

  return {
    ready(): boolean {
      if (typeof window === 'undefined') return true;
      if (nativeAdSupported()) return true;
      return debugAutoOk;
    },

    async showRewarded(_kind: AdKind, still: () => boolean = () => true): Promise<AdResult> {
      try {
        if (typeof window === 'undefined') return 'ok';
        if (nativeAdSupported()) return await showNativeRewarded(still);
        if (debugAutoOk) return 'ok';
        return 'skip';
      } catch {
        return 'fail';
      }
    },

    warm(): void {
      try {
        if (typeof window !== 'undefined' && nativeAdSupported()) warmNative();
      } catch { /* 미리 받기는 없어도 된다 */ }
    },
  };
}
