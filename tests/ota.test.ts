// ★08-30 Wave 4: OTA 포트 가드 — 웹에서 조용해야 하고, 매니페스트는 형식이 어긋나면 무시한다.
// 다운로드 경로 자체는 네이티브 플러그인 몫이라 여기서 테스트하지 않는다(계약만 가드).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { compareVersions, parseManifest, initOta, otaKey, signedOk } from '../src/platform/ota';
import { publicKeyOf, signManifest } from '../scripts/ota-sign.mjs';

describe('OTA 버전 비교', () => {
  it('자리별로 숫자 비교한다 (문자열 비교가 아니다)', () => {
    expect(compareVersions('1.0.10', '1.0.9')).toBe(1); // 문자열이면 '1'<'9'로 뒤집힌다
    expect(compareVersions('1.2.0', '1.10.0')).toBe(-1);
    expect(compareVersions('1.0.1', '1.0.1')).toBe(0);
  });

  it('길이가 달라도 빠진 자리는 0으로 본다 — 셸 versionName "1.0"과 비교 가능해야 한다', () => {
    expect(compareVersions('1.0.1', '1.0')).toBe(1);
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
  });

  it('숫자 아닌 조각은 0 — "builtin" 같은 값이 들어와도 throw 하지 않는다', () => {
    expect(compareVersions('builtin', '0.0.0')).toBe(0);
  });
});

describe('매니페스트 파싱', () => {
  const BASE = 'https://ota.example.com';
  const ok = { version: '1.0.1', url: `${BASE}/bundles/1.0.1.zip`, checksum: 'abc' };

  it('필수 3필드가 있고 번들 주소가 배포처 https 아래면 통과', () => {
    expect(parseManifest(ok, BASE)?.version).toBe('1.0.1');
  });

  it('필수 필드가 하나라도 없거나 타입이 다르면 null — 조용히 "업데이트 없음"이 된다', () => {
    expect(parseManifest({ ...ok, checksum: undefined }, BASE)).toBeNull();
    expect(parseManifest({ ...ok, version: 1 }, BASE)).toBeNull();
    expect(parseManifest(null, BASE)).toBeNull();
    expect(parseManifest('nope', BASE)).toBeNull();
  });

  it('번들 주소가 평문 http·남의 호스트·표기 장난이면 null (T9: 매니페스트가 임의 번들을 끌어오지 못한다)', () => {
    const withUrl = (url: string) => parseManifest({ ...ok, url }, BASE);
    expect(withUrl('http://ota.example.com/bundles/1.zip')).toBeNull();            // 평문
    expect(withUrl('https://evil.example.net/bundles/1.zip')).toBeNull();          // 다른 호스트
    expect(withUrl('https://ota.example.com.evil.net/bundles/1.zip')).toBeNull();  // 접두사만 같은 호스트
    expect(withUrl('https://ota.example.com@evil.net/bundles/1.zip')).toBeNull();  // userinfo 장난
    expect(withUrl('https://ota.example.com\\@evil.net/x.zip')).toBeNull();        // 역슬래시
    expect(withUrl('/bundles/1.zip')).toBeNull();                                  // 상대 주소
    expect(withUrl(`${BASE}/bundles/1.zip`)?.url).toBe(`${BASE}/bundles/1.zip`);
  });

  it('배포처가 비었거나 http면 어떤 주소도 받지 않는다 (OTA 꺼짐 = 기본값)', () => {
    expect(parseManifest(ok, '')).toBeNull();
    expect(parseManifest({ ...ok, url: 'http://ota.example.com/b.zip' }, 'http://ota.example.com')).toBeNull();
    expect(parseManifest(ok)).toBeNull(); // 테스트 환경은 VITE_OTA_BASE 없음
  });

  it('VITE_OTA_BASE 끝의 슬래시는 떼어 쓴다 — 안 떼면 //manifest.json·//bundles가 된다', async () => {
    vi.stubEnv('VITE_OTA_BASE', 'https://ota.example.com//');
    vi.resetModules();
    const fresh = await import('../src/platform/ota');
    expect(fresh.parseManifest(ok)?.url).toBe(ok.url); // 기본 base = 환경값(슬래시 제거본)
    vi.unstubAllEnvs();
  });

  it('선택 필드는 타입이 어긋나면 버리되 파싱은 성공', () => {
    const m = parseManifest({ ...ok, size: 'big', minNative: '1.0' }, BASE);
    expect(m?.size).toBeUndefined();
    expect(m?.minNative).toBe('1.0');
  });
});

describe('웹에서의 침묵', () => {
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).Capacitor;
    delete (globalThis as Record<string, unknown>).window;
    vi.restoreAllMocks();
  });

  it('네이티브가 아니면 매니페스트를 아예 받아오지 않는다 (브라우저는 새로고침이 곧 갱신)', () => {
    const f = vi.fn();
    (globalThis as Record<string, unknown>).fetch = f;
    (globalThis as Record<string, unknown>).window = globalThis; // Capacitor 전역 없음 = 웹
    initOta();
    expect(f).not.toHaveBeenCalled();
  });

  it('네이티브라도 플러그인이 없으면 no-op — 옛 셸에서 throw 하지 않는다', () => {
    (globalThis as Record<string, unknown>).window = globalThis;
    (globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, Plugins: {} };
    const f = vi.fn();
    (globalThis as Record<string, unknown>).fetch = f;
    expect(() => initOta()).not.toThrow();
    expect(f).not.toHaveBeenCalled(); // 플러그인 부재면 확인 자체를 예약하지 않는다
  });
});

// 2026-11-18 어뷰징 점검: 배포처가 털려 manifest.json · zip을 같이 바꿔도 개인 키(레포 밖)가 없으면 앱이 안 받는다
describe('매니페스트 서명', () => {
  // 시험용 키 쌍(웹 crypto → PEM): 게시 쪽(scripts/ota-sign.mjs)으로 서명하고 앱 쪽(signedOk)이 확인 = 두 쪽 글 형식이 맞는지도 본다
  const b64 = (b: ArrayBuffer): string => btoa(String.fromCharCode(...new Uint8Array(b)));
  const pair = async (): Promise<{ pem: string; spki: string }> => {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const body = b64(await crypto.subtle.exportKey('pkcs8', k.privateKey)).match(/.{1,64}/g)!.join('\n');
    return { pem: `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`, spki: b64(await crypto.subtle.exportKey('spki', k.publicKey)) };
  };
  const BASE = 'https://ota.example.com';
  const plain = { version: '1.0.5', url: `${BASE}/bundles/1.0.5.zip`, checksum: 'abc' };
  const shipped = otaKey.spki;
  afterEach(() => {
    otaKey.spki = shipped;
    vi.useRealTimers();
    vi.unstubAllEnvs();
    delete (globalThis as Record<string, unknown>).Capacitor;
    delete (globalThis as Record<string, unknown>).window;
  });

  // 11-23 공개 키 둘: 하나를 잃어도 남은 키로 낸 판을 받는다
  it('키1 짝 서명도 키2 짝 서명도 받는다 — 모르는 키 · 서명 없음 · 깨진 서명은 틀림', async () => {
    const k1 = await pair();
    const k2 = await pair();
    const stranger = await pair();
    otaKey.spki = [k1.spki, k2.spki];
    const signed = signManifest(plain, k1.pem);
    expect(await signedOk(signed)).toBe(true);
    expect(await signedOk(signManifest(plain, k2.pem))).toBe(true);
    expect(await signedOk(signManifest(plain, stranger.pem))).toBe(false);
    expect(await signedOk(plain)).toBe(false);
    expect(await signedOk({ ...signed, sig: 'AAAA' })).toBe(false);
    expect(parseManifest(signed, BASE)?.sig).toBe(signed.sig);
  });

  it('서명 뒤 판 · 주소 · 체크섬을 바꾸면 어느 키로 서명했든 틀림', async () => {
    const k1 = await pair();
    const k2 = await pair();
    otaKey.spki = [k1.spki, k2.spki];
    for (const k of [k1, k2]) {
      const signed = signManifest(plain, k.pem);
      expect(await signedOk({ ...signed, url: 'https://ota.example.com/bundles/evil.zip' })).toBe(false);
      expect(await signedOk({ ...signed, checksum: 'def' })).toBe(false);
      expect(await signedOk({ ...signed, version: '9.9.9' })).toBe(false);
    }
  });

  it('앱에 박힌 공개 키는 서로 다른 P-256 둘이다', async () => {
    expect(shipped).toHaveLength(2);
    expect(new Set(shipped).size).toBe(2);
    for (const spki of shipped) {
      const raw = Uint8Array.from(atob(spki), (c) => c.charCodeAt(0));
      await expect(crypto.subtle.importKey('spki', raw, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])).resolves.toBeTruthy();
    }
  });

  it('게시 쪽 publicKeyOf는 앱에 박는 꼴(SPKI base64)과 같다 — ota-release가 이 글자로 산출물을 뒤진다', async () => {
    const k = await pair();
    expect(publicKeyOf(k.pem)).toBe(k.spki);
  });

  it('켠 앱은 서명 없는 매니페스트로 받지도 예약하지도 않고, 서명이 맞으면 받는다', async () => {
    const mine = await pair();
    vi.stubEnv('VITE_OTA_BASE', BASE);
    vi.resetModules();
    const fresh = await import('../src/platform/ota');
    fresh.otaKey.spki = [mine.spki];
    const calls: string[] = [];
    const up = {
      current: async () => { calls.push('current'); return { bundle: { id: 'b', version: 'builtin' }, native: '1.0.0' }; },
      list: async () => ({ bundles: [] }),
      download: async (o: { version: string }) => { calls.push(`download:${o.version}`); return { id: 'n', version: o.version }; },
      next: async () => { calls.push('next'); },
      delete: async () => undefined,
    };
    (globalThis as Record<string, unknown>).window = globalThis;
    (globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, Plugins: { CapacitorUpdater: up } };
    let body: unknown = plain;
    const f = vi.fn(async () => ({ ok: true, json: async () => body }));
    (globalThis as Record<string, unknown>).fetch = f;
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    fresh.initOta();
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    for (let i = 0; i < 20; i++) await Promise.resolve();
    expect(calls).toEqual([]);
    body = signManifest(plain, mine.pem);
    fresh.initOta();
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() => expect(calls).toContain('next'));
    expect(calls).toContain('download:1.0.5');
  });

  // 12-26 시작 화면: 새 판을 받아 바로 바꾼다. 느리거나 한 번 해 봤거나 깨진 판이면 지금 판으로 켠다
  it('시작 화면에서 새 판을 받아 바로 바꾸고, 같은 판을 두 번 바꾸지 않으며, 느리면 켜고 뒤에서 잇는다', async () => {
    const mine = await pair();
    vi.stubEnv('VITE_OTA_BASE', BASE);
    vi.resetModules();
    const fresh = await import('../src/platform/ota');
    fresh.otaKey.spki = [mine.spki];
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    const calls: string[] = [];
    let slow: Promise<void> | null = null;
    let failed: string | undefined;
    let hear: (e: { percent: number }) => void = () => {};
    const up = {
      current: async () => ({ bundle: { id: 'b', version: 'builtin' }, native: '1.0.0' }),
      list: async () => ({ bundles: [] }),
      download: async (o: { version: string }) => { calls.push('download'); hear({ percent: 40 }); await slow; return { id: 'n', version: o.version }; },
      next: async () => { calls.push('next'); },
      set: async () => { calls.push('set'); },
      delete: async () => undefined,
      addListener: (_: string, fn: typeof hear) => { hear = fn; return { remove: async () => undefined }; },
      getFailedUpdate: async () => (failed ? { bundle: { id: 'x', version: failed } } : null),
    };
    (globalThis as Record<string, unknown>).window = globalThis;
    (globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, Plugins: { CapacitorUpdater: up } };
    (globalThis as Record<string, unknown>).fetch = vi.fn(async () => ({ ok: true, json: async () => signManifest(plain, mine.pem) }));
    const steps: number[] = [];
    await fresh.updateNow((g) => steps.push(g));
    expect(calls).toEqual(['download', 'set']);
    expect(steps).toEqual([0, 0.4]);
    await fresh.updateNow(() => {});
    expect(calls.filter((c) => c === 'set')).toHaveLength(1);

    // 받는 데 오래 걸린다 — 상한에서 돌아오고, 이어 받은 것은 다음 복귀 때로 예약한다
    store.clear(); calls.length = 0;
    let done!: () => void;
    slow = new Promise((ok) => { done = ok; });
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const p = fresh.updateNow(() => {});
    await vi.waitFor(() => expect(calls).toContain('download'));
    await vi.advanceTimersByTimeAsync(fresh.OTA_WAIT.GET);
    await p;
    expect(calls).toEqual(['download']);
    fresh.initOta();
    await vi.advanceTimersByTimeAsync(3000);
    done();
    await vi.waitFor(() => expect(calls).toEqual(['download', 'next']));

    // 켜지다 죽어 되돌려진 판은 다시 안 받는다
    store.clear(); calls.length = 0; slow = null; failed = plain.version;
    await fresh.updateNow(() => {});
    expect(calls).toEqual([]);
    vi.unstubAllGlobals();
  });

  // 12-27: 예약한 판은 앱이 뒤로 가는 순간 끼워진다 — 판 도중이면 판이 날아간다
  it('판 · 결제 중에는 예약을 미루고 홈에서 풀며, 켜 둔 앱도 세 시간 뒤 돌아오면 새 판을 다시 본다', async () => {
    const mine = await pair();
    vi.stubEnv('VITE_OTA_BASE', BASE);
    vi.resetModules();
    const fresh = await import('../src/platform/ota');
    fresh.otaKey.spki = [mine.spki];
    const calls: string[] = [];
    const up = {
      current: async () => ({ bundle: { id: 'b', version: '1.0.4' }, native: '1.0.0' }),
      list: async () => ({ bundles: [] }),
      download: async (o: { version: string }) => ({ id: 'n', version: o.version }),
      next: async () => { calls.push('next'); },
      delete: async () => undefined,
      setMultiDelay: async (o: { delayConditions: { kind: string }[] }) => { calls.push(`hold:${o.delayConditions.map((c) => c.kind).join()}`); },
      cancelDelay: async () => { calls.push('free'); },
    };
    (globalThis as Record<string, unknown>).window = globalThis;
    (globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, Plugins: { CapacitorUpdater: up } };
    const f = vi.fn(async () => ({ ok: true, json: async () => signManifest({ ...plain, version: '1.0.4' }, mine.pem) as unknown }));
    (globalThis as Record<string, unknown>).fetch = f;
    for (const busy of [false, false, true, true, false]) fresh.holdOta(busy);
    expect(calls).toEqual(['free', 'hold:kill', 'free']);

    calls.length = 0;
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    fresh.recheckOta(); // 켤 때 보기(initOta) 전엔 안 묻는다
    fresh.initOta();
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    f.mockImplementation(async () => ({ ok: true, json: async () => signManifest(plain, mine.pem) }));
    vi.setSystemTime(Date.now() + 3_600_000);
    fresh.recheckOta();
    expect(f).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + 3 * 3_600_000);
    fresh.recheckOta();
    await vi.waitFor(() => expect(calls).toEqual(['next']));
  });
});
