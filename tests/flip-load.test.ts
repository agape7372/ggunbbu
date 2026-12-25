// 넘김 그림 불러오기 — 다 푼 뒤에만 준비됨 · 무기를 바꾸면 앞 무기 그림을 놓는다(격자 한 장이 30MB 안팎) · 낱장 묶음은 지금 쓸 것만 풀어 둔다
import { afterEach, expect, it, vi } from 'vitest';
import { FLIP_AHEAD, FLIP_BEATS, FLIP_LEAD, flipDecoded, flipLoad, flipPlay, flipReady, resetFlip, takeFlipBeats, updateFlip } from '../src/render/flipFx';

afterEach(() => { resetFlip(); vi.unstubAllGlobals(); });

/** 그림 m장 · 프레임 n짜리 낱장 묶음 — 그림마다 1바이트 */
function fakePack(m: number, n: number): ArrayBuffer {
  const b = new Uint8Array(8 + n + m * 5);
  const v = new DataView(b.buffer);
  v.setUint32(0, 0x464c5031);
  v.setUint16(4, m, true);
  v.setUint16(6, n, true);
  for (let i = 0; i < n; i++) b[8 + i] = Math.min(m - 1, i);
  for (let i = 0; i < m; i++) v.setUint32(8 + n + i * 4, 1, true);
  return b.buffer;
}

function stub(ok = true): { closed: string[]; fetched: string[] } {
  const closed: string[] = [];
  const fetched: string[] = [];
  vi.stubGlobal('Image', class { src = ''; decode(): Promise<void> { return Promise.reject(new Error('no')); } });
  vi.stubGlobal('fetch', async (src: string) => { fetched.push(src); return { ok, status: ok ? 200 : 404, blob: async () => src, arrayBuffer: async () => fakePack(34, 34) }; });
  vi.stubGlobal('createImageBitmap', async (src: unknown) => ({ close: () => closed.push(typeof src === 'string' ? src : 'pack') }));
  return { closed, fetched };
}

it('푸는 동안은 준비 안 됨 → 다 풀리면 준비됨, 매 프레임 불러도 한 번만 받는다', async () => {
  const { fetched } = stub();
  flipLoad('chain');
  flipLoad('chain');
  expect(flipReady('chain-destroy')).toBe(false);
  await flipDecoded('chain');
  expect(flipReady('chain-destroy') && flipReady('chain-special')).toBe(true);
  flipLoad('chain');
  expect(fetched).toHaveLength(2);
});

it('무기를 바꾸면 앞 그림을 닫고, 푸는 사이에 바꾼 그림도 남기지 않는다', async () => {
  const { closed } = stub();
  flipLoad('safe'); // 앞 시험의 쇠사슬을 놓는다
  const safe = flipDecoded('safe');
  flipLoad('mixer');
  await safe;
  await flipDecoded('mixer');
  expect(flipReady('chain-destroy') || flipReady('safe-destroy')).toBe(false);
  expect(flipReady('mixer-destroy')).toBe(true);
  expect(closed.filter((s) => s.includes('safe-special'))).toHaveLength(1);
  expect(closed.filter((s) => s === 'pack')).toHaveLength(FLIP_LEAD);
});

it('못 받으면 준비 안 됨으로 남아 코드 그림이 대신한다', async () => {
  stub(false);
  await flipDecoded('swallow');
  expect(flipReady('swallow-destroy')).toBe(false);
});

it('낱장 묶음은 지금 그림 둘레만 풀어 두고, 끝나면 앞 그림만 남긴다', async () => {
  let open = 0;
  stub();
  vi.stubGlobal('createImageBitmap', async () => { open++; return { close: () => { open--; } }; });
  flipLoad('chain'); // 앞 시험의 레미콘을 놓는다
  await flipDecoded('lasttrain');
  const special = 1; // 격자 한 장
  expect(open - special - 0).toBeLessThanOrEqual(FLIP_LEAD + 2);
  const idle = open;
  flipPlay('lasttrain-destroy', 180, 610);
  let most = 0;
  for (let i = 0; i < 80; i++) { updateFlip(1 / 60); await new Promise((r) => setTimeout(r, 0)); most = Math.max(most, open); }
  expect(most - idle).toBeGreaterThan(0);
  expect(most - idle).toBeLessThanOrEqual(FLIP_AHEAD + 3);
  expect(open).toBeLessThanOrEqual(idle + 1);
});

it('그림 속 박자는 프레임마다 한 번씩만 나온다', async () => {
  stub();
  await flipDecoded('safe');
  flipPlay('safe-destroy', 180, 610);
  const got: number[] = [];
  for (let i = 0; i < 90; i++) { updateFlip(1 / 60); got.push(...takeFlipBeats().map((b) => b.f)); }
  expect(got).toEqual(FLIP_BEATS['safe-destroy'].map((b) => b.f));
});
