// 건뿌 — PNG 에셋 로딩 파이프라인.
// manifest.json 하나로 이미지 정의를 관리 — 에셋 추가 시 이 파일이 아니라 manifest만 고친다.
// 개별 이미지 로드 실패는 삼킨다(에셋을 점진적으로 추가할 것이므로 필수) — 실패한 키는
// img()/drawAsset()에서 null/false로 드러나고, 호출부는 그걸 보고 기존 코드 스프라이트로 폴백한다.

import manifestJson from '../assets/manifest.json';
import { drawHalo, haloFor } from './halo';
import { CAMERA, JUICE_SYS, PALETTE } from '../config';
import { SHAKE_PAD, sideW } from './side';
import { fillSmallPaperPockets } from './skylineWindows';
import { paintSceneTiers } from './scenery';

export interface AssetEntry {
  src: string;
  w: number;
  h: number;
  anchor?: 'topleft' | 'center' | 'foot';
  /** 배경: 소스가 dest보다 크면 아래(스카이라인)를 맞춘다. */
  align?: 'top' | 'bottom';
  frames?: number;
  /** 층 시트 전용 세로 행 메타. floorSheetCache.ts가 분할한다. */
  rows?: number;
  rowH?: number;
  slice9?: [number, number, number, number];
  /** 이 색에 가까운 픽셀을 투명 처리 (아이보리 배경 시트용). */
  chroma?: string;
  /** 스케일 시 보간. 기본 true(배경/라인아트). 픽셀아트면 false. */
  smooth?: boolean;
}

interface Manifest {
  version: number;
  basePath: string;
  images: Record<string, AssetEntry>;
}

const manifest = manifestJson as unknown as Manifest;

type LoadedImage = HTMLImageElement | HTMLCanvasElement;

const loaded = new Map<string, LoadedImage>();

function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function applyChroma(image: HTMLImageElement, hex: string): LoadedImage {
  const rgb = parseHex(hex);
  const w = image.naturalWidth;
  const h = image.naturalHeight;
  if (!rgb || w < 1 || h < 1) return image;
  try {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d', { willReadFrequently: true });
    if (!c) return image;
    c.drawImage(image, 0, 0);
    const data = c.getImageData(0, 0, w, h);
    const [cr, cg, cb] = rgb;
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const d = Math.abs(px[i] - cr) + Math.abs(px[i + 1] - cg) + Math.abs(px[i + 2] - cb);
      if (d < 48) px[i + 3] = 0;
    }
    c.putImageData(data, 0, 0);
    return cv;
  } catch {
    return image;
  }
}

export function imageSize(image: LoadedImage): { w: number; h: number } {
  return 'naturalWidth' in image
    ? { w: image.naturalWidth, h: image.naturalHeight }
    : { w: image.width, h: image.height };
}

/**
 * 이미지 1건 로드 상한. ★09-05(P1-3): onerror만 있으면 **응답이 멈춘** 서버(끊긴 게 아니라
 * 열어둔 채 안 보내는 경우)에서 onload도 onerror도 영영 안 와 `main.ts`의 preload await가
 * 무한 대기하고 스플래시가 그대로 굳는다. 타임아웃은 실패와 동일하게 취급한다 —
 * 이 키만 미로드로 남고 호출부가 프로시저럴 스프라이트로 폴백한다.
 */
const LOAD_TIMEOUT_MS = 8000;

let onLate: ((key: string) => void) | null = null;
/** 타임아웃 뒤에 도착한 그림을 알린다 — 한 번 굽고 마는 캐시(층 시트 조각)를 다시 만들게 한다. */
export function onLateAsset(fn: ((key: string) => void) | null): void {
  onLate = fn;
}

function loadOne(key: string, entry: AssetEntry): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const store = (image: HTMLImageElement): void => {
      loaded.set(key, entry.chroma ? applyChroma(image, entry.chroma) : image);
    };
    // 성공/실패/타임아웃 어느 쪽이든 정확히 1회만 resolve — reject하지 않는다.
    const settle = (image?: HTMLImageElement): void => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      if (image) store(image);
      resolve();
    };

    const image = new Image();
    image.onload = () => {
      if (!settled) return settle(image);
      // 타임아웃은 부팅만 풀어 준다 — 늦게 온 그림도 쓴다(안 그러면 세션 내내 폴백 그림)
      store(image);
      onLate?.(key);
    };
    image.onerror = () => settle(); // 실패해도 reject하지 않음 — 이 키만 null로 남고 나머지는 계속 진행
    timer = setTimeout(() => {
      // src를 비우면 브라우저에 따라 현재 문서 URL로 재요청이 나가므로 건드리지 않는다.
      console.warn(`[assets] "${key}" 로드가 ${LOAD_TIMEOUT_MS}ms를 넘겨 폴백 처리`);
      settle();
    }, LOAD_TIMEOUT_MS);
    image.src = manifest.basePath + entry.src;
  });
}

/** manifest의 모든 이미지를 병렬 로드. 개별 실패는 삼키므로 이 프라미스는 항상 resolve된다. */
/** onStep = 그림 하나가 끝날 때마다(실패도 센다) — 시작 화면의 막대 */
export async function preloadAssets(onStep?: (done: number, all: number) => void): Promise<void> {
  loaded.clear(); // 재로드가 실패한 키에 이전 이미지가 남지 않게 한다.
  const all = Object.entries(manifest.images);
  let n = 0;
  await Promise.all(all.map(([key, entry]) => loadOne(key, entry).finally(() => onStep?.(++n, all.length))));
}

/** 로드 성공한 이미지. 미로드/실패면 null(호출부가 폴백 여부를 직접 판단할 때 사용). */
export function img(key: string): LoadedImage | null {
  return loaded.get(key) ?? null;
}

/**
 * 다 쓴 이미지를 놓는다. 층 시트처럼 조각 캔버스로 한 번 잘라 두면 원본이 더는 필요 없는 그림의
 * 디코드 메모리(2배 시트 약 8MB)를 돌려받는 용도. 다시 쓰려면 preloadAssets()를 다시 부른다.
 */
export function releaseAsset(key: string): void {
  loaded.delete(key);
}

export function hasAsset(key: string): boolean {
  return loaded.has(key);
}

export function assetEntry(key: string): AssetEntry | undefined {
  return manifest.images[key];
}

function destOrigin(entry: AssetEntry, x: number, y: number): { dx: number; dy: number } {
  if (entry.anchor === 'center') return { dx: x - entry.w / 2, dy: y - entry.h / 2 };
  if (entry.anchor === 'foot') return { dx: x - entry.w / 2, dy: y - entry.h };
  return { dx: x, dy: y };
}

/**
 * 에셋을 논리 좌표(x,y)에 그린다. 이미지가 없으면(미로드·404 등) 아무것도 그리지 않고 false —
 * 호출부는 false를 보고 기존 코드 스프라이트로 폴백해야 한다. 성공하면 true.
 * frames가 있으면 시트를 가로 n등분해 frame번째 칸만 그린다(칸 폭 = 원본 가로 / frames).
 * anchor:'center'면 (x,y)를 이미지 중심으로, 'foot'이면 하단 중심으로 삼는다.
 * 항상 논리 크기(w,h)로 축소해서 그린다.
 */
export function drawAsset(
  ctx: CanvasRenderingContext2D,
  key: string,
  x: number,
  y: number,
  frame = 0
): boolean {
  const image = loaded.get(key);
  const entry = manifest.images[key];
  if (!image || !entry) return false;

  const src = imageSize(image);
  if (src.w < 1 || src.h < 1) return false;

  const frames = entry.frames && entry.frames > 0 ? entry.frames : 1;
  const srcFrameW = src.w / frames;
  const srcFrameH = src.h;
  const sx = (Math.abs(frame) % frames) * srcFrameW;
  const { dx, dy } = destOrigin(entry, x, y);

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = entry.smooth !== false;
  try {
    ctx.drawImage(image, sx, 0, srcFrameW, srcFrameH, dx, dy, entry.w, entry.h);
  } catch {
    ctx.imageSmoothingEnabled = prevSmooth;
    return false;
  }
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

/**
 * drawAsset과 같은 자리에 아이보리 후광만 깐다(종이 오려내기) — 그 위에 drawAsset을 그리면 된다.
 * 후광은 (이미지 객체, 프레임)마다 한 번 굽고 재사용한다. 이미지가 없으면 false.
 */
export function drawAssetHalo(
  ctx: CanvasRenderingContext2D,
  key: string,
  x: number,
  y: number,
  frame = 0
): boolean {
  const image = loaded.get(key);
  const entry = manifest.images[key];
  if (!image || !entry) return false;
  const src = imageSize(image);
  if (src.w < 1 || src.h < 1) return false;
  const frames = entry.frames && entry.frames > 0 ? entry.frames : 1;
  const f = Math.abs(frame) % frames;
  const fw = src.w / frames;
  const halo = haloFor(image, String(f), f * fw, 0, fw, src.h, entry.w, entry.h);
  if (!halo) return false;
  const { dx, dy } = destOrigin(entry, x, y);
  drawHalo(ctx, halo, dx, dy);
  return true;
}

/**
 * 챕터 배경을 오프스크린 1장(논리 크기의 고정 2배)에 한 번 굽고 매 프레임 그 한 장만 복사한다.
 * 배경이 바뀔 때(키·이미지 객체·크기·야간 여부·화면 폭)만 다시 굽는다. 칸 안 그림은 drawBackdrop과 같고,
 * 칸 밖 — 넓은 화면 옆(sideW + 흔들림 여유)과 카메라가 오르면 드러나는 위(BG_RISE) — 은 그림을 뒤집어 이어 붙인다(이음매가 없다).
 * night면 굽는 김에 스카이라인의 작게 닫힌 칸(창)을 잉크로 채운다 — 원본 PNG는 그대로다.
 */
const BG_SS = 2;
const BG_RISE = CAMERA.BG_MAX;
interface BgCache { key: string; image: LoadedImage; dw: number; dh: number; night: boolean; pad: number; cv: HTMLCanvasElement }
let bgCache: BgCache | null = null;
/** 구역이 바뀌면 옛 배경을 잠깐 겹쳐 흐린다 — 이야기 화면 없이 넘어가는 판(명물 네 채 · 야근)에서 툭 끊기지 않게 */
const BG_FADE_MS = 300;
let bgFade: { cv: HTMLCanvasElement; pad: number; from: number } | null = null;
const paperByKey = new Map<string, string>();

/** 배경 그림의 종이색(구울 때 키마다 한 번) — 넓은 화면 옆 띠를 기둥과 같은 색으로 칠한다. 못 읽었으면 undefined */
export function backdropPaper(key: string): string | undefined {
  return paperByKey.get(key);
}

/** 구운 배경 칸의 왼쪽 위(하늘) 6×6 평균. 픽셀을 못 읽으면 조용히 건너뛴다. (x, y) = 칸 왼쪽 위 px */
function measurePaper(c: CanvasRenderingContext2D, key: string, x: number, y: number, h: number): void {
  if (paperByKey.has(key)) return;
  try {
    const d = c.getImageData(x, y + Math.round(h * 0.2), 6, 6).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
    const n = d.length / 4;
    paperByKey.set(key, `rgb(${sum.map((v) => Math.round(v / n)).join(', ')})`);
  } catch { /* 캔버스 바탕색 그대로 */ }
}
export function drawBackdropCached(
  ctx: CanvasRenderingContext2D,
  key: string,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  night = false
): boolean {
  const image = loaded.get(key);
  if (!image || !manifest.images[key]) return false;
  if (typeof document === 'undefined') return drawBackdrop(ctx, key, dx, dy, dw, dh);
  const pad = sideW() + SHAKE_PAD;
  if (!bgCache || bgCache.key !== key || bgCache.image !== image || bgCache.dw !== dw || bgCache.dh !== dh || bgCache.night !== night || bgCache.pad !== pad) {
    const cv = document.createElement('canvas');
    const [px, py, pw, ph] = [pad * BG_SS, BG_RISE * BG_SS, Math.round(dw * BG_SS), Math.round(dh * BG_SS)];
    cv.width = pw + px * 2;
    cv.height = ph + py;
    const c = cv.getContext('2d', { willReadFrequently: night }); // 야간은 창 칠하기가 픽셀을 통째로 읽는다
    if (!c) return drawBackdrop(ctx, key, dx, dy, dw, dh);
    c.translate(px, py);
    c.scale(BG_SS, BG_SS);
    if (!drawBackdrop(c, key, 0, 0, dw, dh)) return false;
    measurePaper(c, key, px, py, ph);
    if (night) inkSkylineWindows(c, px, py, pw, ph);
    paintSceneTiers(c, key, dw, dh); // 먹 농담 원경 두 단(scenery.ts) — 창 칠하기 뒤에 얹는다(종이 색 판정이 안 흔들리게)
    mirrorOut(c, cv, px, py, pw, ph);
    if (bgCache && bgCache.key !== key) bgFade = { cv: bgCache.cv, pad: bgCache.pad, from: performance.now() };
    bgCache = { key, image, dw, dh, night, pad, cv };
  }
  const stamp = (cv: HTMLCanvasElement, p: number): void => ctx.drawImage(cv, dx - p, dy - BG_RISE, dw + p * 2, dh + BG_RISE);
  stamp(bgCache.cv, bgCache.pad);
  const left = bgFade ? 1 - (performance.now() - bgFade.from) / BG_FADE_MS : 0;
  if (bgFade && left > 0) {
    ctx.save();
    ctx.globalAlpha *= left;
    stamp(bgFade.cv, bgFade.pad);
    ctx.restore();
  } else bgFade = null;
  return true;
}

/** 칸(px, py, pw, ph) 밖을 제 그림으로 채운다 — 옆은 좌우로, 위는 위아래로 뒤집는다. 스카이라인 선이 이음매에서 안 끊긴다 */
function mirrorOut(c: CanvasRenderingContext2D, cv: HTMLCanvasElement, px: number, py: number, pw: number, ph: number): void {
  c.save();
  c.setTransform(-1, 0, 0, 1, 2 * px, 0);
  c.drawImage(cv, px, py, px, ph, px, py, px, ph);
  c.setTransform(-1, 0, 0, 1, 2 * (px + pw), 0);
  c.drawImage(cv, pw, py, px, ph, pw, py, px, ph);
  c.setTransform(1, 0, 0, -1, 0, 2 * py);
  c.drawImage(cv, 0, py, cv.width, py, 0, py, cv.width, py);
  c.restore();
}

/** 야간: 굽힌 배경에서 창을 잉크로 채운다. 픽셀을 못 읽는 환경이면 조용히 건너뛴다(낮 배경 그대로). */
function inkSkylineWindows(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  try {
    const data = c.getImageData(x, y, w, h);
    const rgb = parseHex(PALETTE.INK);
    if (rgb && fillSmallPaperPockets(data.data, w, h, JUICE_SYS.NIGHT_WINDOW_MAX_AREA, rgb) > 0) c.putImageData(data, x, y);
  } catch { /* 낮 배경 그대로 */ }
}

/**
 * 필드(dest)를 덮되 소스의 하단(스카이라인)을 맞춘다.
 * 소스가 필드보다 크면 위가 잘리고 지평선이 지면에 붙는다(cover + 하단 고정).
 * 필드 높이는 VIEW.FIELD_H가 정한다 — 08-30에 470 → 610으로 늘었다.
 */
export function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  key: string,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): boolean {
  const image = loaded.get(key);
  const entry = manifest.images[key];
  if (!image || !entry) return false;
  const src = imageSize(image);
  if (src.w < 1 || src.h < 1 || dw < 1 || dh < 1) return false;

  const scale = Math.max(dw / src.w, dh / src.h);
  const rw = src.w * scale;
  const rh = src.h * scale;
  const ox = dx + (dw - rw) / 2;
  const pinBottom = entry.align !== 'top';
  const oy = pinBottom ? dy + dh - rh : dy;

  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.imageSmoothingEnabled = entry.smooth !== false;
  try {
    ctx.drawImage(image, ox, oy, rw, rh);
  } catch {
    ctx.restore();
    return false;
  }
  ctx.restore();
  return true;
}
