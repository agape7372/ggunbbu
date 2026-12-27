// 정적 챕터 배경 — 오프스크린 1장에 한 번 굽고 매 프레임 그 한 장만 복사한다(T6 ②).
// 테마(키)가 바뀌거나 이미지가 다시 로드될 때만 다시 굽는다.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { backdropPaper, drawBackdropCached, preloadAssets } from '../src/render/assets';
import { drawChapterBackdrop } from '../src/render/background';
import { SHAKE_PAD } from '../src/render/side';
import { ACT1, CAMERA, VIEW } from '../src/config';

let canvases = 0;
beforeEach(() => {
  canvases = 0;
  vi.stubGlobal('Image', class {
    naturalWidth = 720;
    naturalHeight = 1280;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_v: string) { this.onload?.(); }
  });
  vi.stubGlobal('document', {
    createElement: () => {
      canvases++;
      return { width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => undefined, set: () => true }) };
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

function fakeCtx(): { ctx: CanvasRenderingContext2D; draws: unknown[][] } {
  const draws: unknown[][] = [];
  const ctx = {
    drawImage: (...a: unknown[]) => { draws.push(a); },
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, scale() {},
  } as unknown as CanvasRenderingContext2D;
  return { ctx, draws };
}

const FIELD_H = VIEW.FIELD_H - VIEW.FIELD_TOP;

it('같은 배경은 한 번만 굽고 프레임마다 한 장만 복사한다', async () => {
  await preloadAssets();
  const { ctx, draws } = fakeCtx();
  expect(drawBackdropCached(ctx, 'bg-europe', 0, VIEW.FIELD_TOP, VIEW.W, FIELD_H)).toBe(true);
  const baked = canvases;
  expect(baked).toBe(1);
  for (let i = 0; i < 5; i++) drawBackdropCached(ctx, 'bg-europe', 0, VIEW.FIELD_TOP, VIEW.W, FIELD_H);
  expect(canvases).toBe(baked);        // 다시 안 구웠다
  expect(draws).toHaveLength(6);       // 프레임마다 복사 한 번
  const [, dx, dy, dw, dh] = draws[0];
  // 칸(0 ~ 360) 둘레로 흔들림 여유 · 카메라가 오르면 드러나는 하늘까지 한 장에 구워 있다
  expect([dx, dy, dw, dh]).toEqual([-SHAKE_PAD, VIEW.FIELD_TOP - CAMERA.BG_MAX, VIEW.W + SHAKE_PAD * 2, FIELD_H + CAMERA.BG_MAX]);
});

it('테마가 바뀌면 그때만 다시 굽는다', async () => {
  await preloadAssets();
  const { ctx } = fakeCtx();
  drawBackdropCached(ctx, 'bg-europe', 0, VIEW.FIELD_TOP, VIEW.W, FIELD_H);
  drawBackdropCached(ctx, 'bg-asia', 0, VIEW.FIELD_TOP, VIEW.W, FIELD_H);
  expect(canvases).toBe(2);
  drawBackdropCached(ctx, 'bg-asia', 0, VIEW.FIELD_TOP, VIEW.W, FIELD_H);
  expect(canvases).toBe(2);
});

it('이미지를 다시 로드하면(새 객체) 새로 굽는다', async () => {
  await preloadAssets();
  const { ctx } = fakeCtx();
  drawBackdropCached(ctx, 'bg-europe', 0, VIEW.FIELD_TOP, VIEW.W, FIELD_H);
  await preloadAssets();
  drawBackdropCached(ctx, 'bg-europe', 0, VIEW.FIELD_TOP, VIEW.W, FIELD_H);
  expect(canvases).toBe(2);
});

it('없는 배경은 false — 단색 폴백이 그대로 보인다', async () => {
  await preloadAssets();
  expect(drawBackdropCached(fakeCtx().ctx, 'bg-missing', 0, 0, 10, 10)).toBe(false);
  expect(canvases).toBe(0);
});

it('drawChapterBackdrop은 챕터 배경을 캐시 경로로 그린다 — 구역이 바뀐 뒤 0.3초만 옛 배경을 겹쳐 두 장, 그 뒤 한 장', async () => {
  await preloadAssets();
  const now = vi.spyOn(performance, 'now').mockReturnValue(10_000);
  drawBackdropCached(fakeCtx().ctx, 'bg-asia', 0, VIEW.FIELD_TOP, VIEW.W, FIELD_H);
  const count = (): number => {
    const { ctx, draws } = fakeCtx();
    expect(drawChapterBackdrop(ctx, { mode: 'act1', chapter: 0, act2Phase: null })).toBe(true);
    return draws.length;
  };
  expect(count()).toBe(2);
  now.mockReturnValue(10_299);
  expect(count()).toBe(2);
  now.mockReturnValue(10_300);
  expect(count()).toBe(1);
  expect(count()).toBe(1);
  now.mockRestore();
});

it('야간 배경은 낮 배경과 따로 굽고(창 채움), 낮으로 돌아오면 다시 굽는다', async () => {
  await preloadAssets();
  const reads: number[] = [];
  vi.stubGlobal('document', {
    createElement: () => {
      canvases++;
      const target: Record<string, unknown> = {
        getImageData: (_x: number, _y: number, w: number, h: number) => { reads.push(w * h); return { data: new Uint8ClampedArray(w * h * 4) }; },
      };
      return { width: 8, height: 8, getContext: () => new Proxy(target, { get: (t, k: string) => t[k] ?? (() => undefined), set: () => true }) };
    },
  });
  const { ctx } = fakeCtx();
  const day = { mode: 'act1', chapter: 0, act2Phase: null } as const;
  drawChapterBackdrop(ctx, day);
  expect(reads).toEqual([36]);                         // 낮에는 종이색 6×6만 읽는다(넓은 화면 옆 띠 색)
  drawChapterBackdrop(ctx, { ...day, gimmick: 'night' });
  expect(reads).toHaveLength(2);                       // 야간은 한 번 굽는다(창 채움) — 종이색은 같은 키라 다시 안 잰다
  drawChapterBackdrop(ctx, { ...day, gimmick: 'night' });
  expect(reads).toHaveLength(2);                       // 프레임마다 다시 안 굽는다
  expect(canvases).toBe(2);
  drawChapterBackdrop(ctx, day);
  expect(canvases).toBe(3);                            // 낮으로 돌아오면 낮 배경을 다시 굽는다
  expect(reads).toHaveLength(2);                       // 종이색은 키마다 한 번
  expect(backdropPaper('bg-' + ACT1.CHAPTER_THEMES[0])).toBe('rgb(0, 0, 0)');
});
