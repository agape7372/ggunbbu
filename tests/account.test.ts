// 계정 흐름(platform/account.ts) — 가짜 서버 하나에 폰 두 대. 서버 규칙은 db/account.sql과 같다(번호가 맞아야 바뀐다).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAccount, failKind, pkce, REDIRECT, type Account, type Notice } from '../src/platform/account';
import { DEFAULT_SAVE, type SaveData } from '../src/storage';

const ENV = { url: 'https://acc.test', key: 'pub', from: 0 };

function server() {
  const s = { row: null as null | { rev: number; v: number; data: unknown }, puts: 0, deleted: false, down: false, dead: false, taken: false, verifier: '', refreshes: 0 };
  const json = (status: number, body: unknown) => ({ status, json: async () => JSON.parse(JSON.stringify(body)) as unknown });
  const user = { id: 'uid-1', identities: [{ provider: 'google' }] };
  const tokens = (n: string) => ({ access_token: `A${n}`, refresh_token: `R${n}`, expires_in: 3600, user });
  const fetchFake = vi.fn(async (url: string, init: { body?: string; headers: Record<string, string> }) => {
    if (s.down) throw new TypeError('offline');
    const body = init.body ? JSON.parse(init.body) as Record<string, unknown> : {};
    const path = url.slice(ENV.url.length);
    if (path.includes('grant_type=pkce')) {
      s.verifier = String(body.code_verifier);
      return body.auth_code === 'good' ? json(200, tokens('1')) : json(400, { error_code: 'bad_code', msg: 'x' });
    }
    if (path.includes('grant_type=refresh_token')) { s.refreshes += 1; return s.dead ? json(400, { error_code: 'refresh_token_not_found' }) : json(200, tokens('2')); }
    if (path.includes('/identities/authorize')) return json(200, { url: `https://kakao.test/?${path.split('?')[1]}` });
    if (!init.headers.Authorization.startsWith('Bearer A')) return json(401, {});
    if (path.endsWith('save_get')) return json(200, s.row);
    if (path.endsWith('delete_account')) { s.deleted = true; s.row = null; return json(204, null); }
    if (path.endsWith('save_put')) {
      if ((s.row?.rev ?? 0) !== body.base_rev) return json(200, { conflict: true, rev: s.row?.rev ?? 0 });
      s.puts += 1;
      s.row = { rev: (s.row?.rev ?? 0) + 1, v: Number(body.v), data: body.data };
      return json(200, { ok: true, rev: s.row.rev });
    }
    return json(404, {});
  });
  return { s, fetchFake };
}

/** 폰 한 대 — 제 localStorage와 앱 플러그인을 가진다. use()로 이 폰을 손에 쥔다 */
function phone(srv: ReturnType<typeof server>, f: (s: SaveData) => void = () => undefined, build = '10') {
  const store = new Map<string, string>();
  const p = {
    save: structuredClone(DEFAULT_SAVE), free: true, notes: [] as Notice[], went: '', launch: undefined as string | undefined,
    open: (_: { url: string }) => undefined as void,
    acc: null as unknown as Account,
    use() {
      vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
      vi.stubGlobal('location', { assign: (u: string) => { p.went = u; } });
      vi.stubGlobal('fetch', srv.fetchFake);
      vi.stubGlobal('window', { Capacitor: { isNativePlatform: () => true, Plugins: { App: {
        getInfo: async () => ({ build }), getLaunchUrl: async () => (p.launch ? { url: p.launch } : undefined),
        addListener: (_: string, h: typeof p.open) => { p.open = h; return { remove: async () => undefined }; }, // 진짜 다리처럼 약속이 아니라 손잡이를 준다
      } } } });
    },
    async boot() {
      p.use();
      p.acc = createAccount({
        read: () => p.save, free: () => p.free, changed: () => undefined, notice: (k) => p.notes.push(k),
        write: (c) => { p.save = { ...structuredClone(c), settings: p.save.settings }; return true; },
      }, ENV);
      await p.acc.start();
    },
    /** 단추 → 브라우저 → 복귀 */
    async login(back = `${REDIRECT}?code=good`) {
      p.use();
      await p.acc.connect('google');
      p.open({ url: back });
      await vi.waitFor(() => expect(p.notes.length).toBeGreaterThan(0));
      await p.acc.sync();
    },
  };
  f(p.save);
  return p;
}
const play = (s: SaveData, runs: number, best: number): void => { s.stats.runs = runs; s.bestArcade = best; };
afterEach(() => vi.unstubAllGlobals());

describe('잇기', () => {
  it('첫 로그인 — 이 폰 기록이 올라가고, 검증값은 주소에 실은 것의 짝이다', async () => {
    const srv = server();
    const a = phone(srv, (s) => play(s, 12, 40_000));
    await a.boot();
    expect(a.acc.linked()).toEqual([]);
    await a.login();
    const q = new URL(a.went).searchParams;
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(srv.s.verifier));
    expect(q.get('code_challenge')).toBe(btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
    expect(a.notes).toEqual(['linked']);
    expect(a.acc.linked()).toEqual(['google']);
    expect(srv.s.row?.data).toMatchObject({ bestArcade: 40_000 });
    await a.acc.sync();
    expect(srv.s.puts).toBe(1); // 바뀐 것이 없으면 안 올린다
  });

  it('새 폰은 받고, 둘 다 놀았으면 합친다 — 묻지 않는다', async () => {
    const srv = server();
    const a = phone(srv, (s) => { play(s, 12, 40_000); s.dust = 700; });
    await a.boot(); await a.login();
    const b = phone(srv);
    b.save.settings.leftHanded = true;
    await b.boot(); await b.login();
    expect([b.save.bestArcade, b.save.dust, b.save.settings.leftHanded]).toEqual([40_000, 700, true]);
    play(b.save, 13, 90_000);
    await b.acc.sync();
    a.use();
    play(a.save, 15, 50_000); a.save.owned.push('s_night');
    await a.acc.sync();
    expect([a.save.bestArcade, a.save.stats.runs]).toEqual([90_000, 15]);
    b.use(); await b.acc.sync();
    expect(b.save.owned).toContain('s_night');
    expect(b.save.bestArcade).toBe(90_000);
  });

  it('판 도중엔 저장을 갈아 끼우지 않고, 홈에 오면 합친다', async () => {
    const srv = server();
    const a = phone(srv, (s) => play(s, 12, 40_000));
    await a.boot(); await a.login();
    srv.s.row = { rev: 9, v: 1, data: { ...(srv.s.row!.data as object), bestArcade: 77_000 } };
    a.free = false;
    await a.acc.sync();
    expect(a.save.bestArcade).toBe(40_000);
    a.free = true;
    await a.acc.sync();
    expect(a.save.bestArcade).toBe(77_000);
  });

  it('기록 지우기 — 지운 기록이 되살아나지 않는다', async () => {
    const srv = server();
    const a = phone(srv, (s) => play(s, 12, 40_000));
    await a.boot(); await a.login();
    a.save = structuredClone(DEFAULT_SAVE);
    a.acc.wiped();
    await a.acc.sync();
    expect(a.save.bestArcade).toBe(0);
    expect(srv.s.row?.data).toMatchObject({ bestArcade: 0 });
  });
});

describe('끊김 · 복귀', () => {
  it('브라우저에 있는 동안 앱이 죽어도 켤 때 이어진다. 같은 주소는 한 번만', async () => {
    const srv = server();
    const a = phone(srv, (s) => play(s, 1, 10));
    await a.boot();
    await a.acc.connect('google');
    a.launch = `${REDIRECT}?code=good`;
    await a.boot();
    expect(a.notes).toEqual(['linked']);
    await a.boot();
    expect(a.notes).toEqual(['linked']);
    expect(a.acc.linked()).toEqual(['google']);
  });

  it('오프라인이면 붙은 채로 두고, 서버가 끝났다고 하면 뗀다', async () => {
    const srv = server();
    const a = phone(srv, (s) => play(s, 1, 10));
    await a.boot(); await a.login();
    const at = a.acc.savedAt();
    expect(at).toBeGreaterThan(0); // 설정이 「언제까지 맡겼나」를 보여 준다
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * 3600e3); // 토큰이 끝났다
    srv.s.down = true;
    await a.acc.sync();
    expect(a.acc.linked()).toEqual(['google']);
    expect(a.acc.savedAt()).toBe(at); // 못 닿은 동안은 때가 멈춘다
    expect(a.notes).not.toContain('out');
    srv.s.down = false; srv.s.dead = true;
    await a.acc.sync();
    expect(a.acc.linked()).toEqual([]);
    expect(a.notes.at(-1)).toBe('out'); // 말없이 떼면 이어진 줄 알고 폰을 바꾼다
    expect(a.acc.savedAt()).toBe(0);
    vi.restoreAllMocks();
  });

  it('둘째 수단은 지금 계정에 덧붙인다 · 계정을 못 읽으면 새 계정을 안 만든다', async () => {
    const srv = server();
    const a = phone(srv, (s) => play(s, 1, 10));
    await a.boot(); await a.login();
    expect(await a.acc.connect('kakao')).toBe(true);
    expect(a.went).toContain('https://kakao.test/');
    a.went = '';
    srv.s.down = true;
    expect(await a.acc.connect('kakao')).toBe(false);
    expect(a.went).toBe('');
  });

  it('계정 지우기 — 서버 것만 지우고 이 폰 기록은 남는다', async () => {
    const srv = server();
    const a = phone(srv, (s) => play(s, 12, 40_000));
    await a.boot(); await a.login();
    expect(await a.acc.remove()).toBe(true);
    expect([srv.s.deleted, a.acc.linked().length, a.save.bestArcade]).toEqual([true, 0, 40_000]);
    await a.acc.sync();
    expect(srv.s.row).toBeNull();
  });

  it('로그인 창에서 그만두거나 이메일을 안 주면 까닭에 맞게 알린다', async () => {
    const srv = server();
    const a = phone(srv);
    await a.boot();
    await a.login(`${REDIRECT}?error=server_error&error_description=Error+getting+user+email+from+external+provider`);
    expect(a.notes).toEqual(['email']);
    expect(failKind('identity_already_exists', null)).toBe('taken');
    expect(failKind(null, 'nope')).toBe('fail');
  });
});

it('문이 닫혀 있으면 서버에 아무것도 안 보낸다 — 옛 앱', async () => {
  const srv = server();
  const a = phone(srv, undefined, '2');
  await a.boot();
  expect(a.acc.open()).toBe(false);
  expect(await a.acc.connect('google')).toBe(false);
  await a.acc.sync();
  expect(srv.fetchFake).not.toHaveBeenCalled();
});

it('검증값은 규격 길이(43~128)다', async () => {
  expect((await pkce()).verifier).toMatch(/^[\w-]{43,128}$/);
});
