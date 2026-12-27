// OTA(웹 번들 무선 갱신) — platform 층에 격리. core·render·ui는 이 파일의 존재를 모른다.
//
// 계약 3줄 (levain src/platform/ota.ts 정본 이식):
//   ① 부팅 즉시 notifyAppReady() — 안 부르면 플러그인이 "깨진 번들"로 보고 이전 번들로 롤백한다.
//      ★건뿌는 이 호출을 main.ts 최상단이 이미 한다(native.notifyAppReady). 여기서 또 부르지 않는다.
//   ② 세션 중에는 절대 화면을 갈아끼우지 않는다 — 받아만 두고 next()로 예약한다.
//      ⚠ 실측(levain 에뮬 2026-08-23): 적용 시점은 "앱 종료 후 재시작"이 아니라
//      **백그라운드로 나갔다 돌아올 때**다. force-stop → 재시작만으로는 내장 번들이 계속 뜬다.
//   ③ 네트워크는 있으면 좋은 것 — 실패는 조용히 삼킨다. 오프라인에서도 게임은 완전히 동작한다.
//
// ★levain과의 차이: 여기서는 `@capgo/capacitor-updater`를 import 하지 않는다.
// 루트 런타임 의존성 0이 이 레포의 불변 규칙이라(CLAUDE.md), 플러그인은 shell/에만 있고
// 웹은 `window.Capacitor.Plugins.CapacitorUpdater` 런타임 조회로만 접근한다(native.ts와 같은 패턴).
import { isNative, nativePlugin } from './native';

/** 배포처 — manifest.json(서명) + bundles/*.zip 정적 파일과 환불 확인 함수(ota/api/refund.ts). 비어 있으면 OTA를 끈다.
 * ★2026-10-25 기본값을 비웠다. 옛 주소 gunbbu-ota.vercel.app은 한 번도 배포된 적 없는 **주인 없는 이름**이었고,
 * 체크섬도 같은 매니페스트에서 오므로 누가 그 이름을 먼저 차지하면 설치된 앱에 임의 번들을 밀어 넣을 수 있었다.
 * 우리가 소유한 호스트를 세운 뒤에만 빌드 변수 VITE_OTA_BASE로 켠다(docs/RELEASE.md OTA 절).
 * 지금(12-02~)은 그 이름을 우리 Vercel 프로젝트 gunbbu-ota가 쥐고 있고 서명 매니페스트로 켜져 있다 — 위 경고는 기본값을 비운 이유다. */
const OTA_BASE: string = ((import.meta.env.VITE_OTA_BASE as string | undefined) ?? '').replace(/\/+$/, ''); // 끝 슬래시는 //manifest.json을 만든다
const MANIFEST_URL = `${OTA_BASE}/manifest.json`;
const FETCH_TIMEOUT_MS = 6000;
/** 부팅 경로를 막지 않게 확인을 뒤로 미루는 시간 */
const CHECK_DELAY_MS = 3000;

/**
 * 매니페스트 서명(2026-11-18 어뷰징 점검): 배포처(Vercel) 계정이 털려 manifest.json · zip을 같이 바꿔도 이 공개 키의 짝(개인 키,
 * 레포 밖 D:\keys\gunbbu\ota-sign.pem)이 없으면 서명을 못 만든다 → 받지 않는다. 체크섬은 같은 매니페스트에서 오므로 그것만으로는 못 막는다.
 * 서명 = scripts/ota-sign.mjs(같은 글 형식). 시험은 spki를 갈아 끼운다. 냥수제비 src/net/ota.ts 이식
 * 공개 키는 둘이다(2026-11-23, 1.0 첫 AAB 전): 둘 중 하나로 맞으면 받는다. 앞 = 평소 서명 키, 뒤 = 평소 안 쓰는 둘째 키(개인 키는 따로 둔다).
 * 하나를 잃어도 남은 키로 OTA를 낸다. 키를 바꾸면 새 AAB가 나가야 폰이 안다 — ota-release가 산출물 안의 키로 짝을 본다.
 */
export const otaKey = {
  spki: [
    'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAElJ7TSLndVxRIxXg3AWMXO+3dtQy93vwPIhleGOXrjNoSHZTlDNuZIDqzM4trB/mXDFSy/XoIGQGRjrD+Dv+H0A==',
    'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEiMe5xLcj7SWeAnqpT723iS+GqpGNHWcbTBrxC9tK/QF4xsXA0qGLRPAKcqXEnlChlYZMj952K/4NJzmUt4Rfqw==',
  ],
};
type Signable = { version: string; url: string; checksum: string; sig?: unknown };
export const otaMessage = (m: Signable): string => `gunbbu-ota\n${m.version}\n${m.url}\n${m.checksum}`;
const bytes = (b64: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** 서명이 앱 공개 키 둘 중 하나와 맞나. 없음 · 둘 다 틀림 · 웹 crypto 없음 = false(받지 않는다) */
export async function signedOk(m: Signable): Promise<boolean> {
  if (typeof m.sig !== 'string') return false;
  for (const spki of otaKey.spki) {
    try {
      const key = await crypto.subtle.importKey('spki', bytes(spki), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      if (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, bytes(m.sig), new TextEncoder().encode(otaMessage(m)))) return true;
    } catch {
      // 이 키로는 못 본다 — 다음 키
    }
  }
  return false;
}

interface OtaManifest {
  version: string;
  url: string;
  checksum: string;
  sig?: string;
  size?: number;
  releasedAt?: string;
  /** 이 번들이 요구하는 최소 네이티브 버전 — 낮은 셸이면 건너뛴다 */
  minNative?: string;
}

interface BundleInfo {
  id: string;
  version: string;
}

/** CapacitorUpdater 중 우리가 쓰는 메서드만. 없으면 null(웹·플러그인 부재) */
function updater(): {
  current: () => Promise<{ bundle: BundleInfo; native: string }>;
  list: () => Promise<{ bundles: BundleInfo[] }>;
  download: (o: { url: string; version: string; checksum: string }) => Promise<BundleInfo>;
  next: (o: { id: string }) => Promise<unknown>;
  /** 예약한 판을 언제까지 미루나. kill = 앱이 죽었다 다시 켜질 때까지 */
  setMultiDelay?: (o: { delayConditions: { kind: 'kill' }[] }) => Promise<unknown>;
  cancelDelay?: () => Promise<unknown>;
  /** 지금 바로 이 번들로 바꾼다 — 페이지를 다시 싣는다 */
  set?: (o: { id: string }) => Promise<unknown>;
  /** 네이티브 다리는 약속이 아니라 손잡이를 바로 돌려줄 수 있다(12-26 냥수제비: .catch를 붙였다가 새 판을 못 받았다) */
  addListener?: (ev: 'download', fn: (e: { percent: number }) => void) => unknown;
  delete: (o: { id: string }) => Promise<unknown>;
  /** 부팅 실패로 되돌린 번들(한 번 읽으면 지워진다) */
  getFailedUpdate?: () => Promise<{ bundle?: BundleInfo } | null>;
} | null {
  const p = nativePlugin('CapacitorUpdater');
  if (!p || typeof p.current !== 'function' || typeof p.download !== 'function') return null;
  return p as unknown as ReturnType<typeof updater>;
}

/** "1.2.3" 비교 — a>b면 1, 같으면 0, a<b면 -1. 숫자 아닌 조각은 0으로 본다 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((x) => Number.parseInt(x, 10) || 0);
  const pb = b.split('.').map((x) => Number.parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

/** 번들 주소가 https이고 배포처(base) 아래에 있는가. 매니페스트가 남의 호스트·평문 http로 보내는 걸 막는다. */
function isTrustedBundleUrl(url: string, base: string): boolean {
  if (!base.startsWith('https://') || !url.startsWith(`${base}/`)) return false;
  try {
    // 문자열 접두사만으로는 `\`·`@` 같은 표기 장난을 못 거른다 — 파싱한 출처까지 같아야 한다.
    return new URL(url).origin === new URL(base).origin;
  } catch {
    return false;
  }
}

/** 매니페스트 형식 검사 — 필드가 하나라도 어긋나거나 번들 주소가 배포처 밖이면 "업데이트 없음"으로 본다 */
export function parseManifest(json: unknown, base: string = OTA_BASE): OtaManifest | null {
  if (typeof json !== 'object' || json === null) return null;
  const m = json as Record<string, unknown>;
  if (typeof m.version !== 'string' || typeof m.url !== 'string' || typeof m.checksum !== 'string') return null;
  if (!isTrustedBundleUrl(m.url, base)) return null;
  return {
    version: m.version,
    url: m.url,
    checksum: m.checksum,
    sig: typeof m.sig === 'string' ? m.sig : undefined,
    size: typeof m.size === 'number' ? m.size : undefined,
    releasedAt: typeof m.releasedAt === 'string' ? m.releasedAt : undefined,
    minNative: typeof m.minNative === 'string' ? m.minNative : undefined,
  };
}

async function fetchManifest(): Promise<OtaManifest | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${MANIFEST_URL}?t=${Date.now()}`, { signal: ctl.signal, cache: 'no-store' });
    if (!res.ok) return null;
    return parseManifest(await res.json());
  } catch {
    return null; // 오프라인·타임아웃·형식 오류 — 전부 "업데이트 없음"과 같게 취급
  } finally {
    clearTimeout(timer);
  }
}

const canOta = (): boolean => OTA_BASE.startsWith('https://') // 배포처 미설정 = OTA 꺼짐. 평문 http 배포처도 켜지 않는다
  && isNative() // 웹(브라우저·PWA)에선 OTA 개념 자체가 없다 — 새로고침이 곧 갱신
  && !!updater(); // 플러그인 미탑재 셸

/** 시작 화면이 걸어 둔 받기 — 시간이 넘어 게임을 켰어도 이어서 받고 initOta가 이것을 이어 쓴다(두 번 받지 않게) */
let going: Promise<BundleInfo | null> | null = null;
const TRIED = 'gunbbu.ota.tried'; // 바로 바꿔 본 번들. 바꿨는데도 옛 판으로 켜지면 다시 안 바꾼다(켜기와 바꾸기가 끝없이 돌지 않게)
const FAILED = 'gunbbu.ota.failed'; // 켜지다 죽어 되돌려진 번들. 배포처에 그 판이 남아 있는 동안 받기 → 깨짐 → 되돌림이 돌지 않게
/** 새 판이 있는지 기다리는 시간 · 있으면 받는 시간(ms). 넘으면 지금 판으로 켠다 */
export const OTA_WAIT = { LOOK: 2000, GET: 15_000 } as const;

/**
 * 시작 화면에서, 저장을 바꾸기 전에: 새 판이 있으면 받아 바로 바꾼다(냥수제비가 12-26에 겪었다 — 늘 뒤에서만 받으면 게시 뒤 첫 실행이 옛 판이다).
 * 돌아오면 = 지금 판으로 켜면 된다. step = 받은 만큼(0~1). 계약 ②는 그대로다: 게임을 연 뒤에는 화면을 갈아끼우지 않는다.
 */
export async function updateNow(step: (got: number) => void): Promise<void> {
  const up = canOta() ? updater() : null;
  if (!up?.set) return;
  let hit = false;
  let on = true;
  const wait = (ms: number): Promise<null> => new Promise((ok) => setTimeout(() => ok(null), ms));
  try {
    void Promise.resolve(up.addListener?.('download', (e) => { if (on && hit) step(Math.min(1, Math.max(0, e.percent / 100))); })).catch(() => undefined);
  } catch { /* 막대만을 위한 듣기 — 못 걸어도 받기는 그대로 간다 */ }
  going = fetchBundle(() => { hit = true; if (on) step(0); });
  const b = await Promise.race([going, wait(OTA_WAIT.LOOK).then(() => (hit ? wait(OTA_WAIT.GET - OTA_WAIT.LOOK) : null))]);
  on = false;
  if (!b) return;
  try {
    if (readKey(TRIED) === b.version) return;
    localStorage.setItem(TRIED, b.version); // 못 적으면(공간 부족) 던져서 바로 바꾸지 않는다 — 되풀이를 막을 길이 없다
    await Promise.race([up.set({ id: b.id }), wait(5000)]);
  } catch { /* 못 바꿈 — initOta가 다음 복귀 때로 예약한다 */ }
}

/**
 * 부팅 시 1회 호출. 조용히 새 번들을 확인해 다음 실행분으로 예약만 한다.
 * 반환값 없음 — UI는 OTA를 기다리지 않는다.
 */
export function initOta(): void {
  if (!canOta()) return;
  checkedAt = Date.now();
  setTimeout(() => void checkAndStage(), CHECK_DELAY_MS);
}

const RECHECK_MS = 3 * 3_600_000;
let checkedAt = 0;
/** 앱이 앞으로 돌아올 때 — 폰은 앱을 며칠씩 살려 둔다. 켤 때만 보면 그동안 나간 새 판을 모른다. 마지막으로 본 지 세 시간이 넘었으면 다시 본다 */
export function recheckOta(): void {
  if (!checkedAt || Date.now() - checkedAt < RECHECK_MS || !canOta()) return;
  checkedAt = Date.now();
  void checkAndStage();
}

let held: boolean | null = null;
/**
 * 판 · 결제 · 광고 중에는 예약한 판을 끼우지 않는다. 플러그인은 앱이 뒤로 가는 순간 갈아 끼우고 다시 켠다(Android installNext) —
 * 그대로 두면 전화 한 통에 판이 날아가고, 결제 창이 뜬 채 앱이 새로 켜진다. 홈 쪽으로 돌아오면 푼다. 매 프레임 불러도 바뀔 때만 보낸다
 */
export function holdOta(busy: boolean): void {
  if (busy === held || !canOta()) return;
  held = busy;
  const up = updater()!;
  void Promise.resolve(busy ? up.setMultiDelay?.({ delayConditions: [{ kind: 'kill' }] }) : up.cancelDelay?.()).catch(() => undefined); // 다리가 약속을 안 줘도 프레임을 넘어뜨리지 않는다
}

/** 매니페스트 → 서명 · 버전 확인 → 받은 번들. 새 판이 아니거나 못 받으면 null. found = 받을 새 판이 있음을 안 때 */
async function fetchBundle(found?: () => void): Promise<BundleInfo | null> {
  const up = updater();
  if (!up) return null;
  try {
    try {
      const bad = (await up.getFailedUpdate?.())?.bundle?.version;
      if (bad) localStorage.setItem(FAILED, bad);
    } catch { /* 못 읽거나 못 적어도 확인은 계속한다 */ }
    const manifest = await fetchManifest();
    if (!manifest || !(await signedOk(manifest))) return null; // 서명 없음 · 틀림 = 남이 만든 판일 수 있다 → 받지도 예약하지도 않는다

    const cur = await up.current();
    // 네이티브가 요구 버전보다 낮으면 이 번들은 못 쓴다 (플러그인 추가 등 — APK 재배포 몫)
    if (manifest.minNative && compareVersions(cur.native, manifest.minNative) < 0) return null;
    // builtin은 버전 비교 대상이 아니다 — 매니페스트가 네이티브보다 새로우면 받는다
    const base = cur.bundle.version === 'builtin' ? cur.native : cur.bundle.version;
    if (compareVersions(manifest.version, base) <= 0) return null;

    if (manifest.version === readKey(FAILED)) return null; // 고친 판 · 되돌림 판은 새 번호라 받는다
    found?.();
    // 이미 받아 둔 같은 버전이 있으면 다시 받지 않는다
    const staged = (await up.list()).bundles.find((b) => b.version === manifest.version);
    return staged ?? (await up.download({ url: manifest.url, version: manifest.version, checksum: manifest.checksum }));
  } catch {
    return null; // 다운로드 실패·체크섬 불일치·디스크 부족 — 전부 조용히 넘어간다. 다음 실행에 다시 시도.
  }
}

const readKey = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };

async function checkAndStage(): Promise<void> {
  const up = updater();
  if (!up) return;
  try {
    const mine = going ?? fetchBundle();
    going = null;
    const bundle = await mine;
    if (!bundle) return;
    // 다음 앱 시작(백그라운드 복귀)에 적용 — 세션 중 화면을 갈아끼우지 않는다
    await up.next({ id: bundle.id });

    // 오래된 번들 정리 — 현재/다음 것만 남긴다
    const now = (await up.current()).bundle.version;
    for (const b of (await up.list()).bundles) {
      if (b.id !== bundle.id && b.version !== now) {
        await up.delete({ id: b.id }).catch(() => undefined);
      }
    }
  } catch {
    // 예약 실패 — 다음 실행에 다시 시도.
  }
}
