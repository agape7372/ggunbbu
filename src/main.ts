// 건뿌 부트스트랩: 캔버스 스케일링 + 고정 타임스텝 루프 + 씬/입력/터치 배선.
import './style.css';
import { VIEW, TICK } from './config';
import { initTouchLayer } from './input/touch';
import { createInput } from './input/input';
import { createApp } from './ui/scenes';
import { onLateAsset, preloadAssets } from './render/assets';
import { refreshFloorSheetAssets } from './render/floorSheetCache';
import { createAdaptiveDpr } from './render/adaptiveDpr';
import { createInsetProbe, fitStageBox } from './render/stageFit';
import { fullW, setSide, SIDE_MAX, sideW } from './render/side';
import { loadSave } from './storage';
import { mountInstallPrompt } from './ui/installPrompt';
import { inkBars, notifyAppReady, onLifecycle, isNative } from './platform/native';
import { holdOta, initOta, recheckOta, updateNow } from './platform/ota';
import { mountBoot } from './ui/boot';
import { BEACON_FROM } from './platform/beacon';
import { watchErrors } from './platform/oops';
import { unlockAllSave } from './ui/debugMenu';

// 시험판은 열 때마다 상점 전부 · 재화를 채운다 — 메인 화면이 바뀌어 로고 7연타(전해금) 자리가 없어졌다(11-21 사용자
// 「메인이바뀌어서 로고가안보여」). 앱이 저장을 읽기 전이라 새로고침이 필요 없다. 릴리스 빌드엔 이 분기가 없다
if (import.meta.env.VITE_TESTER === '1') unlockAllSave();

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// 네이티브 셸: OTA 롤백 방지 신호 — ★모듈 최상단에서 즉시(08-30 검증: preloadAssets 뒤에 두면
// Wave 3 실PNG 투입 시 appReadyTimeout 10s를 잠식하고, 상류 throw에 신호가 유실돼 롤백 루프).
notifyAppReady();
watchErrors();

// dpr ≤ dprCap(처음 2) 클램프. dprCap은 적응형 해상도가 내리기만 한다.
let dprCap: number = VIEW.DPR_LADDER[0];
let curDpr = 1;
let canvasCleared = false; // 크기를 다시 잡으면 비트맵이 지워진다 — 다음 프레임은 틱이 없어도 그린다
function setupCanvas(): void {
  curDpr = Math.min(window.devicePixelRatio || 1, dprCap);
  canvas.width = fullW() * curDpr;
  canvas.height = VIEW.H * curDpr;
  ctx.setTransform(curDpr, 0, 0, curDpr, sideW() * curDpr, 0); // 논리 좌표 0은 그대로 가운데 360의 왼쪽 끝이다
  // 도트가 아니라 선 그림이다 — 꺼 두면 기운 조각의 테가 톱니가 되고 속 선이 점선으로 끊긴다(12-27). 도트가 필요한 것은 저마다 끈다(maskArt)
  ctx.imageSmoothingEnabled = true;
  canvasCleared = true;
}

// 레터박스 — 안전영역(상태바·제스처 바)을 뺀 상자 안에서 스케일하고 가운데로 앉힌다
const insetProbe = createInsetProbe();
function fitStage(): void {
  const stage = document.getElementById('stage')!;
  stage.style.setProperty('--field-h', `${VIEW.FIELD_H}px`);
  const insets = insetProbe.read();
  inkBars(insets.top);
  const { scale, dx, dy, ox } = fitStageBox(window.innerWidth, window.innerHeight, insets);
  stage.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
  stage.style.setProperty('--ov-x', `${ox}px`); // 메뉴층이 좌우 여백까지 편다(style.css #overlay-layer)
  // 틀 폭 = 360 + 2·fr-x. 판 띠 · 띠 밑 가로 게이지 · 꼬리표 · 키가 이 틀 가장자리에 붙고, 캔버스도 이 폭까지 그린다(render/side.ts)
  stage.style.setProperty('--fr-x', `${Math.min(ox, SIDE_MAX)}px`);
  if (!setSide(ox)) return;
  stage.style.setProperty('--cv-x', `${sideW()}px`);
  setupCanvas();
}

setupCanvas();
fitStage();
window.addEventListener('resize', () => { fitStage(); setupCanvas(); });
window.addEventListener('orientationchange', fitStage);
insetProbe.watch(fitStage); // 늦게 도착한 인셋·내비 모드 전환

const touch = initTouchLayer(document.getElementById('touch-layer')!);
touch.setLeftHanded(loadSave().settings.leftHanded);
const input = createInput(touch);
const app = createApp(ctx, input, touch);
mountInstallPrompt();
const boot = mountBoot(document.querySelector<HTMLElement>('[data-screen="boot"]'));
// 새 판이 있으면 여기서 받아 바로 바꾼다(다시 켜진다). 그림 부르기와 나란히 돌고, 느리거나 끊기면 지금 판으로 켠다
const fresh = Date.now() >= BEACON_FROM
  ? updateNow((got) => boot.say(0.4 + got * 0.55, `새 판 받는 중 ${Math.round(got * 100)}%`)).catch(() => undefined)
  : undefined;

// probe = 기록 판 그대로 훅만(디버그 판은 기록 제외라 기록 · 지급 흐름을 못 본다) — 개발 빌드만
if (import.meta.env.DEV && (new URLSearchParams(location.search).has('debug') || new URLSearchParams(location.search).has('probe'))) {
  (window as unknown as { __app: typeof app }).__app = app; // 브라우저 검증용
}

// PNG 에셋 프리로드 — 개별 실패는 assets.ts가 삼키므로 여기선 폴백만 방어적으로 감싼다.
// 로딩 실패/미존재 파일이어도 게임은 그대로 시작된다.
// 캔버스 글자는 글꼴이 늦으면 조용히 대체 글꼴로 그려진다 — 최대 1.5초만 기다린다.
await Promise.race([
  document.fonts?.load('16px "Black Han Sans"'),
  new Promise((r) => setTimeout(r, 1500)),
]).catch(() => {});
await preloadAssets((n, all) => boot.say((n / all) * 0.9)).catch(() => {});
refreshFloorSheetAssets();
// 느린 망에서 타임아웃 뒤에 온 층 시트를 그때 자른다. 첫 자르기 뒤에 걸어야 조각을 지우지 않는다
onLateAsset(() => refreshFloorSheetAssets(true));
await fresh;
boot.ready();

// ── 고정 타임스텝 루프 ──
let acc = 0;
let last = performance.now();
let paused = false;
const adaptiveDpr = createAdaptiveDpr();
const stageEl = document.getElementById('stage')!; // scenes setChrome이 판 중에만 .playing을 단다

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (paused) { last = now; return; }
  const dtMs = now - last;
  acc += Math.min(dtMs / 1000, 0.25);
  last = now;
  let ticked = false;
  // 뺀 다음 돈다 — 한 틱이 넘어져도 밀린 틱이 쌓여 나중에 몰아 돌지 않는다
  while (acc >= TICK) { acc -= TICK; app.update(TICK); ticked = true; }
  holdOta(app.busy());
  // 판이 도는 동안 프레임이 계속 늦으면 캔버스 배율을 한 단계 낮춘다(상점 같은 DOM 화면의 느림은 안 센다).
  if (curDpr > VIEW.DPR_LADDER[VIEW.DPR_LADDER.length - 1]) {
    const lower = adaptiveDpr.sample(dtMs, curDpr, stageEl.classList.contains('playing'));
    if (lower !== null) { dprCap = lower; setupCanvas(); }
  }
  // 시뮬 틱이 한 번이라도 돈 프레임에만 그린다 — 고주사율 폰에서도 draw당 줄어드는 값(흔들림·번쩍·타이머)이
  // 프레임 수가 아니라 틱마다 줄어든다. 캔버스는 안 지우면 마지막 그림이 그대로 남는다(크기를 다시 잡은 때만 예외).
  if (ticked || canvasCleared) { app.draw(canvasCleared); canvasCleared = false; }
}
requestAnimationFrame(frame);

// 전경/배경 — 웹 visibilitychange + 네이티브 appStateChange 통합 (이중 발화 1회 dedupe)
onLifecycle((fg) => {
  paused = !fg;
  if (fg) recheckOta();
});

// OTA 확인 — 네이티브 셸에서만, 부팅 3초 뒤 조용히. 받아 두기만 하고 적용은 다음 복귀 때.
// 처리방침에 업데이트 확인을 넣은 판(2026-12-07 시행) 전에는 묻지 않는다.
if (Date.now() >= BEACON_FROM) initOta();

// SW 등록 (웹 프로덕션만)
// ★네이티브 셸에서는 등록하지 않는다: 셸도 http://localhost 오리진이라 SW가 그대로 살아
// OTA로 갈아끼운 새 번들 위에 **옛 캐시를 계속 서빙**한다(무선 갱신이 조용히 무효가 되는 경로).
// 이미 등록된 기기를 위해 해제도 같이 건다 — 앱 자산은 어차피 기기 안에 있어 오프라인은 무손실.
if ('serviceWorker' in navigator) {
  if (isNative()) {
    void navigator.serviceWorker.getRegistrations()
      .then((rs) => Promise.all(rs.map((r) => r.unregister())))
      .catch(() => undefined);
  } else if (import.meta.env.PROD) {
    // 이미지 preload의 await 동안 load 이벤트가 먼저 끝날 수 있다.
    const register = (): void => { void navigator.serviceWorker.register('./sw.js').catch(() => {}); };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }
}
