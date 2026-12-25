// 넘김 그림 불러오기 — 다 푼 뒤에만 준비됨 · 무기를 바꾸면 앞 무기 그림을 놓는다(한 장이 30MB 안팎)
import { afterEach, expect, it, vi } from 'vitest';
import { flipDecoded, flipLoad, flipReady } from '../src/render/flipFx';

afterEach(() => vi.unstubAllGlobals());

function stub(ok = true): { closed: string[]; fetched: string[] } {
  const closed: string[] = [];
  const fetched: string[] = [];
  vi.stubGlobal('Image', class { src = ''; decode(): Promise<void> { return Promise.reject(new Error('no')); } });
  vi.stubGlobal('fetch', async (src: string) => { fetched.push(src); return { ok, status: ok ? 200 : 404, blob: async () => src }; });
  vi.stubGlobal('createImageBitmap', async (src: string) => ({ close: () => closed.push(src) }));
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
  expect(closed.filter((s) => s.includes('safe'))).toHaveLength(2);
});

it('못 받으면 준비 안 됨으로 남아 코드 그림이 대신한다', async () => {
  stub(false);
  await flipDecoded('swallow');
  expect(flipReady('swallow-destroy')).toBe(false);
});
