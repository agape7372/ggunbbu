// 계정 — 구글 · 카카오로 저장을 이어 둔다(Supabase Auth + db/account.sql). 판단은 meta/cloud.ts.
// 로그인 없이 다 된다. 계정은 폰을 바꾸거나 다시 깔 때만 쓴다: 첫 수단 = 로그인, 둘째부터는 지금 계정에 덧붙인다.
// SDK를 안 쓴다(런타임 의존성 0) — 쓰는 것은 주소 여섯뿐이다. PKCE라 코드가 새도 이 기기의 검증값 없이는 못 바꾼다.
// 브라우저: Capacitor 안드로이드는 앱 주소가 아닌 곳으로 가는 본창 이동을 시스템 브라우저로 넘긴다(구글은 WebView 로그인을 막는다).
// 복귀: gunbbu://auth/callback?code=… (shell AndroidManifest intent-filter) → appUrlOpen(켜져 있을 때) · getLaunchUrl(꺼졌다 켜질 때).
import { accountGate, cloudOf, decide, hashOf, joinSaves, pullSave, readRemote, type Base, type CloudSave, type Remote } from '../meta/cloud';
import type { SaveData } from '../storage';
import { isNative, nativePlugin } from './native';

export type Provider = 'google' | 'kakao';
export const PROVIDERS: readonly Provider[] = ['google', 'kakao'];
export const REDIRECT = 'gunbbu://auth/callback';

const URL_ = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '').trim().replace(/\/$/, '');
const KEY = ((import.meta.env.VITE_SUPABASE_ANON as string | undefined) ?? '').trim();
/** 여는 날(처리방침 시행일). 셋 다 .env.production에 적어야 열린다 — 하나라도 없으면 계정 줄이 없다 */
const FROM = Date.parse((import.meta.env.VITE_ACCOUNT_FROM as string | undefined) ?? '') || Infinity;
const NET_MS = 8000;
/** 토큰이 끝나기 이만큼 전에 새로 받는다 */
const EARLY_MS = 60_000;

const K = { session: 'gunbbu.acc', trip: 'gunbbu.acc.trip', url: 'gunbbu.acc.url', base: 'gunbbu.cloud' } as const;

interface Session { access: string; refresh: string; exp: number; uid: string; by: Provider[] }
/** 로그인하러 나간 길 — 안드로이드는 브라우저에 있는 동안 앱을 죽일 수 있어 적어 둔다 */
interface Trip { verifier: string; by: Provider }

/** out = 서버가 로그인을 끝냈다(다른 곳에서 지움 · 오래 안 켬). 말없이 떼면 이어진 줄 알고 폰을 바꾼다 */
export type Notice = 'linked' | 'email' | 'taken' | 'fail' | 'out';

export interface AccountHost {
  read(): SaveData;
  /** 지금 저장을 갈아 끼워도 되나(판 도중 · 결제 중이면 false → 다음에) */
  free(): boolean;
  /** 받은 저장으로 갈아 끼운다. 저장이 안 써졌으면 false */
  write(c: CloudSave): boolean;
  /** 붙은 수단이 바뀌었다 */
  changed(): void;
  notice(kind: Notice, by?: Provider): void;
}

export interface Account {
  /** 계정 줄을 그릴지. start()가 끝나야 참이 될 수 있다 */
  open(): boolean;
  linked(): readonly Provider[];
  /** 서버와 마지막으로 맞은 때. 한 번도 없으면 0 */
  savedAt(): number;
  start(): Promise<void>;
  /** 브라우저로 나간다. swap = 그 수단이 이미 붙어 있는 계정으로 바꾼다 */
  connect(by: Provider, swap?: boolean): Promise<boolean>;
  /** 받아서 맞댄다 → 바뀐 것이 있으면 올린다. 겹쳐 부르면 하나로 묶인다 */
  sync(): Promise<void>;
  /** 계정과 서버 저장을 지운다. 이 기기 기록은 남는다 */
  remove(): Promise<boolean>;
  /** 이 기기에서 「기록 지우기」를 했다 — 빈 저장이 서버 것에 되살아나지 않게 */
  wiped(): void;
}

const get = <T>(k: string): T | null => {
  try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; }
};
const put = (k: string, v: unknown): void => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch { /* 용량이 없으면 이번에 켠 동안만 */ }
};

const b64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function pkce(): Promise<{ verifier: string; challenge: string }> {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return { verifier, challenge: b64url(new Uint8Array(d)) };
}

/** 복귀 오류 → 안내. 카카오는 이메일 동의를 안 하면 실패한다 */
export function failKind(code: string | null, text: string | null): Notice {
  if (code === 'identity_already_exists') return 'taken';
  return code === 'email_address_invalid' || /user email/i.test(text ?? '') ? 'email' : 'fail';
}

interface Reply { status: number; data: Record<string, unknown> | null }

export function createAccount(host: AccountHost, env = { url: URL_, key: KEY, from: FROM }): Account {
  let session = get<Session>(K.session);
  let opened = false;
  let running: Promise<void> | null = null;

  async function call(path: string, o: { body?: unknown; auth?: string } = {}): Promise<Reply> {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), NET_MS);
    try {
      const r = await fetch(env.url + path, {
        method: o.body === undefined ? 'GET' : 'POST',
        headers: { apikey: env.key, Authorization: `Bearer ${o.auth ?? env.key}`, 'Content-Type': 'application/json' },
        ...(o.body === undefined ? {} : { body: JSON.stringify(o.body) }),
        signal: ctl.signal,
      });
      return { status: r.status, data: (await r.json().catch(() => null)) as Reply['data'] };
    } catch {
      return { status: 0, data: null }; // 오프라인 · 시간 초과
    } finally {
      clearTimeout(timer);
    }
  }

  function keep(s: Session | null): void {
    const was = session?.by.join() ?? '';
    session = s;
    put(K.session, s);
    if ((s?.by.join() ?? '') !== was) host.changed();
  }

  /** 토큰 응답 → 세션. 모양이 다르면 null */
  function toSession(d: Reply['data']): Session | null {
    const u = d?.user as { id?: string; identities?: { provider?: string }[] } | undefined;
    if (typeof d?.access_token !== 'string' || typeof d.refresh_token !== 'string' || !u?.id) return null;
    const by = u.identities ? PROVIDERS.filter((p) => u.identities!.some((i) => i.provider === p)) : session?.uid === u.id ? session.by : [];
    return { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + Number(d.expires_in ?? 3600) * 1000, uid: u.id, by: [...by] };
  }

  /** 쓸 수 있는 토큰. 오프라인이면 null이지만 붙은 것은 그대로 둔다 — 서버가 끝났다고 할 때만 뗀다 */
  async function token(): Promise<string | null> {
    if (!session) return null;
    if (session.exp - Date.now() > EARLY_MS) return session.access;
    const r = await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: session.refresh } });
    const s = r.status === 200 ? toSession(r.data) : null;
    if (s) keep(s);
    else if (r.status === 400 || r.status === 401 || r.status === 403) { keep(null); host.notice('out'); }
    return s?.access ?? null;
  }

  /** 복귀 주소. 켤 때마다 같은 주소를 또 받으니 한 번만 */
  async function back(url: string | undefined): Promise<void> {
    if (!url?.startsWith(REDIRECT) || get<string>(K.url) === url) return;
    put(K.url, url);
    const u = new URL(url);
    const q = new URLSearchParams(u.search);
    new URLSearchParams(u.hash.slice(1)).forEach((v, k) => { if (!q.has(k)) q.set(k, v); });
    const trip = get<Trip>(K.trip);
    put(K.trip, null);
    const code = q.get('code');
    if (!code || !trip) {
      if (q.get('error') || q.get('error_code')) host.notice(failKind(q.get('error_code'), q.get('error_description')), trip?.by);
      return;
    }
    const r = await call('/auth/v1/token?grant_type=pkce', { body: { auth_code: code, code_verifier: trip.verifier } });
    const s = r.status === 200 ? toSession(r.data) : null;
    if (!s) {
      host.notice(failKind(String(r.data?.error_code ?? ''), String(r.data?.msg ?? '')), trip.by);
      return;
    }
    keep(s);
    host.notice('linked', trip.by);
  }

  /** 서버와 맞았다 — 다음 맞대기의 기준. 처음 맞은 때만 화면에 알린다(그 뒤 때는 설정을 열 때 읽는다) */
  function met(uid: string, rev: number, hash: string): void {
    const first = !get<Base>(K.base)?.at;
    put(K.base, { uid, rev, hash, at: Date.now() } satisfies Base);
    if (first) host.changed();
  }

  async function syncOnce(): Promise<void> {
    if (!opened || !session) return;
    const auth = await token();
    if (!auth || !session) return;
    const uid = session.uid;
    const got = await call('/rest/v1/rpc/save_get', { body: {}, auth });
    if (got.status !== 200 || session?.uid !== uid) return;
    const remote = got.data as Remote | null;
    const kept = get<Base>(K.base);
    const base = kept?.uid === uid ? kept : null;
    // 여기부터 쓰기까지 기다리는 곳이 없다 — 그 사이 판 · 결제가 끼어들어 사라지는 일이 없게
    const local = cloudOf(host.read());
    const what = decide(local, remote, base);
    if (what === 'hold') return;
    if (what === 'same') { met(uid, remote!.rev, hashOf(local)); return; }
    let next = local;
    if (what !== 'push') {
      if (!host.free()) return;
      const r = readRemote(remote!)!;
      next = what === 'pull' ? pullSave(r, local) : joinSaves(local, r);
      if (!host.write(next)) return;
      next = cloudOf(host.read());
      if (hashOf(next) === hashOf(r)) { met(uid, remote!.rev, hashOf(next)); return; }
    }
    const hash = hashOf(next);
    const up = await call('/rest/v1/rpc/save_put', { body: { base_rev: remote?.rev ?? 0, v: next.v, data: next, hash }, auth });
    // 어긋남(그새 다른 기기가 올림) · 너무 잦음 · 끊김은 그냥 둔다 — 다음 맞대기가 합친다
    if (up.status === 200 && up.data?.ok) met(uid, Number(up.data.rev), hash);
  }

  const sync = (): Promise<void> => (running ??= syncOnce().finally(() => { running = null; }));

  return {
    open: () => opened,
    linked: () => (opened ? session?.by ?? [] : []),
    savedAt(): number {
      const b = get<Base>(K.base);
      return b && b.uid === session?.uid ? b.at ?? 0 : 0;
    },
    sync,

    async start(): Promise<void> {
      if (!isNative() || !env.url || !env.key) return;
      const app = nativePlugin('App');
      const build = await app?.getInfo?.().then((i) => Number((i as { build?: string }).build), () => 0) ?? 0;
      opened = accountGate({ native: true, build, now: Date.now(), env: true, from: env.from });
      if (!opened) return;
      const arrive = (url?: string): Promise<void> => back(url).then(sync);
      void app?.addListener?.('appUrlOpen', ((e: { url?: string }) => void arrive(e.url)) as unknown as never)?.catch(() => undefined);
      const launch = await app?.getLaunchUrl?.().catch(() => undefined) as { url?: string } | undefined;
      host.changed();
      await arrive(launch?.url);
    },

    async connect(by: Provider, swap = false): Promise<boolean> {
      if (!opened) return false;
      const { verifier, challenge } = await pkce();
      const q = new URLSearchParams({ provider: by, redirect_to: REDIRECT, code_challenge: challenge, code_challenge_method: 's256' });
      let url = `${env.url}/auth/v1/authorize?${q}`;
      if (session && !swap) {
        const auth = await token();
        if (!auth) return false; // 붙은 계정을 못 읽는다 — 새로 로그인하면 계정이 둘로 갈린다
        q.set('skip_http_redirect', 'true');
        const r = await call(`/auth/v1/user/identities/authorize?${q}`, { auth });
        if (typeof r.data?.url !== 'string') return false;
        url = r.data.url;
      }
      put(K.trip, { verifier, by } satisfies Trip);
      location.assign(url);
      return true;
    },

    async remove(): Promise<boolean> {
      const auth = await token();
      if (!auth) return false;
      const r = await call('/rest/v1/rpc/delete_account', { body: {}, auth });
      if (r.status !== 200 && r.status !== 204) return false;
      put(K.base, null);
      keep(null);
      return true;
    },

    wiped(): void {
      const b = get<Base>(K.base);
      if (b) put(K.base, { ...b, wiped: true });
    },
  };
}
