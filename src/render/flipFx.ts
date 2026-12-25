/**
 * 미리 그린 넘김 그림(블렌더 렌더 → 격자 한 장) 재생. 기록 대검 완파 · 필살 시안용.
 * 그림은 그 무기를 처음 잡을 때 불러온다(안 쥔 판은 메모리를 안 쓴다). 못 불러왔으면 원래 코드 그림으로 간다.
 * 블렌더 원본(레포 밖) = 코딩/motion-studio/blender 의 gunbbu-chain(쇠사슬 · 금고문 · 제비) · gunbbu-mixer · gunbbu-lasttrain.
 * 720×1260 렌더 → 360×630 칸, 6열, webp q60 · 알파 30. 기준점 (180, 610).
 */
interface Sheet { src: string; cols: number; n: number; fw: number; fh: number; fps: number; ox: number; oy: number; hold: number; foot?: boolean }

/** ox · oy = 프레임 안 기준점(주인공 발 = 땅 가운데). 화면 1px = 그림 1px. hold = 게임이 층을 세워 두는 틱(끊김 프레임 × 2)
 *  화면에 붙는다(카메라를 안 탄다) — 점프로 카메라가 올라가도 화면 바닥(조작판 윗선)에서 솟아 꼭대기까지 닿는다 */
const SHEETS: Record<string, Sheet> = {
  'chain-destroy': { src: 'img/fx/chain-destroy.webp', cols: 6, n: 33, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0 },
  'chain-special': { src: 'img/fx/chain-special.webp', cols: 6, n: 24, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  // 금고문 완파 — 칼끝에서 문이 위로 치솟아 건물을 아래부터 터뜨린다(땅 없음 · 땅 · 공중 같은 그림)
  'safe-destroy': { src: 'img/fx/safe-destroy.webp', cols: 6, n: 30, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0, foot: true },
  'safe-special': { src: 'img/fx/safe-special.webp', cols: 6, n: 26, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  'swallow-destroy': { src: 'img/fx/swallow-destroy.webp', cols: 6, n: 36, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0 },
  'swallow-special': { src: 'img/fx/swallow-special.webp', cols: 6, n: 26, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  // 레미콘 완파 — 주인공 바로 위에서 콘크리트 줄기가 부채꼴로 위로 뿜어 건물을 덮고 굳어 깨진다(땅 없음 · 땅 · 공중 같은 그림)
  'mixer-destroy': { src: 'img/fx/mixer-destroy.webp', cols: 6, n: 30, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0, foot: true },
  'mixer-special': { src: 'img/fx/mixer-special.webp', cols: 6, n: 20, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  // 막차 완파 — 땅 없는 사선 돌진(Bob 기관차). 발 자리에 그리고 판마다 좌우 · 기울기가 갈린다
  'lasttrain-destroy': { src: 'img/fx/lasttrain-destroy.webp', cols: 6, n: 30, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0, foot: true },
  'lasttrain-special': { src: 'img/fx/lasttrain-special.webp', cols: 6, n: 30, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
};

/** 다 풀린 그림만 담는다. Image를 그대로 그리면 첫 완파 · 필살 순간에 2160 × 3780을 푸느라 화면이 선다(PC에서 4배 느리게 376~509ms → 비트맵 4ms) */
const imgs = new Map<string, ImageBitmap | HTMLImageElement>();
const loading = new Map<string, Promise<void>>();
let held = '';
/** 검수 하네스만 — 여러 무기를 한 번에 찍느라 앞 무기 그림을 놓지 않는다 */
let keepAll = false;
export const flipKeepAll = (): void => { keepAll = true; };
const plays: { key: string; x: number; y: number; t: number; mirror: boolean; rot: number }[] = [];

async function unpack(src: string): Promise<ImageBitmap | HTMLImageElement> {
  try {
    const res = await fetch(src);
    if (!res.ok) throw new Error(String(res.status));
    return await createImageBitmap(await res.blob());
  } catch { // fetch · createImageBitmap이 막힌 웹뷰 — 옛 길(첫 그리기에 푼다)
    const im = new Image();
    im.src = src;
    await im.decode();
    return im;
  }
}

/** 그 무기의 넘김 그림을 모두 불러 둔다(매 프레임 불려도 처음 한 번만). 다른 무기 그림은 놓는다 — 한 장이 풀리면 27~33MB다 */
export function flipLoad(weapon: string): void {
  if (weapon === held || typeof Image === 'undefined') return;
  held = weapon;
  for (const [key, im] of imgs) {
    if (keepAll || key.startsWith(weapon + '-') || flipActive(key)) continue;
    if ('close' in im) im.close();
    imgs.delete(key);
  }
  for (const key of Object.keys(SHEETS)) {
    if (!key.startsWith(weapon + '-') || imgs.has(key) || loading.has(key)) continue;
    loading.set(key, unpack(import.meta.env.BASE_URL + SHEETS[key].src)
      .then((im) => {
        if (keepAll || key.startsWith(held + '-')) imgs.set(key, im);
        else if ('close' in im) im.close(); // 푸는 사이 무기를 바꿨다
      })
      .catch(() => undefined) // 못 불러오면 코드 그림이 대신한다
      .finally(() => loading.delete(key)));
  }
}

/** 그 무기의 넘김 그림이 다 풀릴 때까지 — 검수 하네스가 찍기 전에 부른다(안 기다리면 대체용 코드 그림이 찍힌다) */
export async function flipDecoded(weapon: string): Promise<void> {
  flipLoad(weapon);
  await Promise.all([...loading].filter(([k]) => k.startsWith(weapon + '-')).map(([, p]) => p));
}

export function flipReady(key: string): boolean {
  return !!SHEETS[key] && imgs.has(key);
}

/** 판마다 방향을 바꾸는 그림 — 좌우를 갈고 최대 tilt 라디안까지 기울인다(한쪽에 고정돼 보이지 않게).
 *  기울이는 그림은 땅 줄이 없어야 한다(기울면 땅이 비스듬해진다) */
const VARY: Record<string, { tilt: number }> = { 'lasttrain-destroy': { tilt: 0.12 }, 'mixer-destroy': { tilt: 0 }, 'safe-destroy': { tilt: 0 } };
/** foot = 땅 없는 그림 — 땅에서나 공중에서나 플레이어 발 화면 자리에 그린다 */
export function flipFoot(key: string): boolean {
  return !!SHEETS[key]?.foot;
}

export function flipVary(key: string): { tilt: number } | undefined {
  return VARY[key];
}

export function flipHold(key: string): number {
  return SHEETS[key]?.hold ?? 0;
}

export function flipActive(key: string): boolean {
  return plays.some((p) => p.key === key);
}

/** (x, y) = 화면 좌표의 기준점. 재생을 걸었으면 true */
export function flipPlay(key: string, x: number, y: number, mirror = false, rot = 0): boolean {
  if (!flipReady(key)) return false;
  plays.push({ key, x, y, t: 0, mirror, rot });
  return true;
}

export function updateFlip(dt: number): void {
  for (let i = plays.length - 1; i >= 0; i--) {
    const p = plays[i];
    p.t += dt;
    if (p.t * SHEETS[p.key].fps >= SHEETS[p.key].n) plays.splice(i, 1);
  }
}

export function drawFlip(ctx: CanvasRenderingContext2D): void {
  for (const p of plays) {
    const s = SHEETS[p.key];
    const f = Math.min(s.n - 1, Math.floor(p.t * s.fps));
    const sx = (f % s.cols) * s.fw;
    const sy = Math.floor(f / s.cols) * s.fh;
    if (!p.mirror && !p.rot) { ctx.drawImage(imgs.get(p.key)!, sx, sy, s.fw, s.fh, p.x - s.ox, p.y - s.oy, s.fw, s.fh); continue; }
    ctx.save(); // 좌우 뒤집기 · 기울이기 — 기준점(발)을 축으로
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.mirror) ctx.scale(-1, 1);
    ctx.drawImage(imgs.get(p.key)!, sx, sy, s.fw, s.fh, -s.ox, -s.oy, s.fw, s.fh);
    ctx.restore();
  }
}

export function resetFlip(): void {
  plays.length = 0;
}

// 개발 빌드만 — 녹화 봇이 못 만드는 장면(공중 완파)을 손으로 틀어 보는 고리. 릴리스 빌드에서는 통째로 빠진다
if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __flip: unknown }).__flip = { flipLoad, flipPlay };
