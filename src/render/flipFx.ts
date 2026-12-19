/**
 * 미리 그린 넘김 그림(블렌더 렌더 → 격자 한 장) 재생. 기록 대검 완파 · 필살 시안용.
 * 그림은 그 무기를 처음 잡을 때 불러온다(안 쥔 판은 메모리를 안 쓴다). 못 불러왔으면 원래 코드 그림으로 간다.
 */
interface Sheet { src: string; cols: number; n: number; fw: number; fh: number; fps: number; ox: number; oy: number; hold: number }

/** ox · oy = 프레임 안 기준점(주인공 발 = 땅 가운데). 화면 1px = 그림 1px. hold = 게임이 층을 세워 두는 틱(끊김 프레임 × 2)
 *  화면에 붙는다(카메라를 안 탄다) — 점프로 카메라가 올라가도 화면 바닥(조작판 윗선)에서 솟아 꼭대기까지 닿는다 */
const SHEETS: Record<string, Sheet> = {
  'chain-destroy': { src: 'img/fx/chain-destroy.webp', cols: 6, n: 33, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0 },
  'chain-special': { src: 'img/fx/chain-special.webp', cols: 6, n: 24, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  'safe-destroy': { src: 'img/fx/safe-destroy.webp', cols: 6, n: 36, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0 },
  'safe-special': { src: 'img/fx/safe-special.webp', cols: 6, n: 26, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  'swallow-destroy': { src: 'img/fx/swallow-destroy.webp', cols: 6, n: 36, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0 },
  'swallow-special': { src: 'img/fx/swallow-special.webp', cols: 6, n: 26, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  'mixer-destroy': { src: 'img/fx/mixer-destroy.webp', cols: 6, n: 33, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0 },
  'mixer-special': { src: 'img/fx/mixer-special.webp', cols: 6, n: 20, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  'lasttrain-destroy': { src: 'img/fx/lasttrain-destroy.webp', cols: 6, n: 36, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 0 },
  'lasttrain-special': { src: 'img/fx/lasttrain-special.webp', cols: 6, n: 22, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
};

const imgs = new Map<string, HTMLImageElement>();
const plays: { key: string; x: number; y: number; t: number }[] = [];

/** 그 무기의 넘김 그림을 모두 불러 둔다(이미 불렀으면 아무것도 안 한다) */
export function flipLoad(weapon: string): void {
  if (typeof Image === 'undefined') return;
  for (const key of Object.keys(SHEETS)) {
    if (!key.startsWith(weapon + '-') || imgs.has(key)) continue;
    const im = new Image();
    im.src = import.meta.env.BASE_URL + SHEETS[key].src;
    imgs.set(key, im);
  }
}

export function flipReady(key: string): boolean {
  const im = imgs.get(key);
  return !!SHEETS[key] && !!im?.complete && im.naturalWidth > 0;
}

export function flipHold(key: string): number {
  return SHEETS[key]?.hold ?? 0;
}

export function flipActive(key: string): boolean {
  return plays.some((p) => p.key === key);
}

/** (x, y) = 화면 좌표의 기준점. 재생을 걸었으면 true */
export function flipPlay(key: string, x: number, y: number): boolean {
  if (!flipReady(key)) return false;
  plays.push({ key, x, y, t: 0 });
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
    ctx.drawImage(imgs.get(p.key)!, sx, sy, s.fw, s.fh, p.x - s.ox, p.y - s.oy, s.fw, s.fh);
  }
}

export function resetFlip(): void {
  plays.length = 0;
}
