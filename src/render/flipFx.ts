/**
 * 미리 그린 넘김 그림 재생 — 기록 대검 완파 · 필살.
 * 그림은 그 무기를 처음 잡을 때 불러온다(안 쥔 판은 메모리를 안 쓴다). 못 불러왔으면 원래 코드 그림으로 간다.
 * 두 가지 꼴이 있다.
 *  - 격자 한 장(webp): 블렌더 원본(레포 밖) = 코딩/motion-studio/blender. 360×630 칸 6열, 통째로 풀어 둔다(한 장 27~33MB)
 *  - 낱장 묶음(.flip): 원본 = scripts/flip/(레포 안). 720×1260 그림을 한 장씩 풀고 지나간 것은 놓는다(많아야 40MB)
 * 기준점 (180, 610).
 */
import { VIEW } from '../config';
import { fullW } from './side';

interface Sheet {
  src: string; cols?: number; n: number; fw: number; fh: number; fps: number; ox: number; oy: number; hold: number;
  /** 화면 1px에 그림 몇 px인가(없으면 1) */
  px?: number;
  /** 건물 · 주인공 뒤에 그린다 — 화면을 크게 채워도 다음 건물과 주인공이 안 가린다 */
  back?: boolean;
  /** 「N층 철거!」 자막이 늦게 들어올 틱 — 그림의 얼굴이 자막 자리에 있을 때 */
  say?: number;
  /** 완파를 넓은 화면에서 위로 키우는 한도 — 더 키우면 꼭대기 그림(앞 제비의 머리)이 잘린다. 없으면 안 키운다(막차 = 꼭대기에 글자가 있고 양 끝에 닿는 먹이 없다) */
  grow?: number;
  /** 넓은 화면에서 필살 그림을 키우는 축의 높이(칸 위에서 px, 없으면 MID) */
  mid?: number;
}

/** ox · oy = 기준점(주인공 발 = 땅 가운데, 화면 px). hold = 게임이 층을 세워 두는 틱(끊김 프레임 × 2)
 *  화면에 붙는다(카메라를 안 탄다) — 점프로 카메라가 올라가도 화면 바닥(조작판 윗선)에서 솟아 꼭대기까지 닿는다 */
const SHEETS: Record<string, Sheet> = {
  // 쇠사슬 완파 — 네 줄이 한가운데서 엇갈려 물리고, 팽팽히 떨다가 구리 고리가 끊어지며 휘날린다
  'chain-destroy': { src: 'img/fx/chain-destroy.flip', n: 34, fw: 720, fh: 1260, px: 2, fps: 30, ox: 180, oy: 610, hold: 0, back: true, grow: 1.3, say: 26 },
  'chain-special': { src: 'img/fx/chain-special.webp', cols: 6, n: 24, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  // 금고문 완파 — 문이 쿵 솟고 빗장이 셋 풀린 뒤 정중앙 위로 날아가며 돈이 꼭대기까지 터진다
  'safe-destroy': { src: 'img/fx/safe-destroy.flip', n: 35, fw: 720, fh: 1260, px: 2, fps: 30, ox: 180, oy: 610, hold: 0, back: true, grow: 1.3 },
  'safe-special': { src: 'img/fx/safe-special.webp', cols: 6, n: 26, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  // 제비 완파 — 떼가 감아 돌며 솟고, 앞 제비 한 마리가 눈앞에서 날개를 편 뒤 꼭대기로 빠진다
  'swallow-destroy': { src: 'img/fx/swallow-destroy.flip', n: 36, fw: 720, fh: 1260, px: 2, fps: 30, ox: 180, oy: 610, hold: 0, back: true, grow: 1.2, say: 38 },
  'swallow-special': { src: 'img/fx/swallow-special.webp', cols: 6, n: 26, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  // 레미콘 완파 — 정중앙 드럼이 웅크렸다가 반죽을 꼭대기까지 쏘고, 반죽은 공중에서 굳어 깨진다
  'mixer-destroy': { src: 'img/fx/mixer-destroy.flip', n: 34, fw: 720, fh: 1260, px: 2, fps: 30, ox: 180, oy: 610, hold: 0, back: true, grow: 1.3 },
  'mixer-special': { src: 'img/fx/mixer-special.webp', cols: 6, n: 20, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10 },
  // 막차 완파 — 발밑 한가운데서 앞등이 켜지고 솟은 막차가 얼굴을 들이민 뒤 꼭대기로 빠진다(글자가 있어 뒤집지 않는다)
  'lasttrain-destroy': { src: 'img/fx/lasttrain-destroy.flip', n: 30, fw: 720, fh: 1260, px: 2, fps: 30, ox: 180, oy: 610, hold: 0, back: true, say: 27 },
  'lasttrain-special': { src: 'img/fx/lasttrain-special.webp', cols: 6, n: 30, fw: 360, fh: 630, fps: 30, ox: 180, oy: 610, hold: 10, mid: 120 },
};

/** 그림 속 큰 박자 — 그 프레임에 화면이 받는 흔들림 · 킥(px) · 진동(ms). 소리는 audio/sfx의 fin*가 같은 박자로 낸다 */
export interface FlipBeat { f: number; shake?: number; kick?: number; buzz?: number }
export const FLIP_BEATS: Record<string, readonly FlipBeat[]> = {
  'safe-destroy': [{ f: 2, shake: 9, kick: 6 }, { f: 5, shake: 3 }, { f: 7, shake: 3 }, { f: 8, shake: 3 }, { f: 10, shake: 15, kick: 10, buzz: 70 }],
  'mixer-destroy': [{ f: 4, shake: 3 }, { f: 5, shake: 13, kick: 9, buzz: 40 }, { f: 8, shake: 5 }, { f: 11, shake: 5 }, { f: 21, shake: 14, kick: 7, buzz: 70 }],
  'lasttrain-destroy': [{ f: 2, shake: 8, kick: 5 }, { f: 6, shake: 15, kick: 8, buzz: 60 }, { f: 14, shake: 10, kick: 6, buzz: 90 }, { f: 16, shake: 6 }, { f: 18, shake: 6 }, { f: 20, shake: 5 }, { f: 22, shake: 4 }],
  'chain-destroy': [{ f: 1, shake: 4 }, { f: 3, shake: 10, kick: 5 }, { f: 10, shake: 3 }, { f: 12, shake: 5 }, { f: 13, shake: 15, kick: 10, buzz: 70 }],
  'swallow-destroy': [{ f: 2, shake: 9, kick: 5 }, { f: 10, shake: 10, kick: 7, buzz: 40 }, { f: 16, shake: 7, kick: 4 }],
};
const beats: FlipBeat[] = [];
/** 지난번에 부른 뒤로 지나간 박자를 꺼내 간다(renderer가 화면을 흔든다) */
export const takeFlipBeats = (): FlipBeat[] => beats.splice(0);

/** 다 풀린 그림만 담는다. Image를 그대로 그리면 첫 완파 · 필살 순간에 2160 × 3780을 푸느라 화면이 선다(PC에서 4배 느리게 376~509ms → 비트맵 4ms) */
const imgs = new Map<string, ImageBitmap | HTMLImageElement | Pack>();
const loading = new Map<string, Promise<void>>();
let held = '';
/** 검수 하네스만 — 여러 무기를 한 번에 찍느라 앞 무기 그림을 놓지 않는다 */
let keepAll = false;
export const flipKeepAll = (): void => { keepAll = true; };
const plays: { key: string; x: number; y: number; t: number }[] = [];

/** 낱장 묶음에서 늘 풀어 두는 앞 그림 수 · 재생 중 미리 푸는 그림 수 */
export const FLIP_LEAD = 6;
export const FLIP_AHEAD = 5;

/** 낱장 묶음(scripts/flip/pack.py가 쓴다): 'FLP1' · u16 그림 수 · u16 프레임 수 · u8[프레임] 그림 번호 · u32[그림] 바이트 · webp 줄줄이 */
export class Pack {
  readonly seq: Uint8Array;
  private readonly blobs: Blob[] = [];
  private readonly bm: (ImageBitmap | undefined)[] = [];
  private readonly busy = new Map<number, Promise<void>>();
  private dead = false;

  constructor(buf: ArrayBuffer) {
    const v = new DataView(buf);
    if (v.getUint32(0) !== 0x464c5031) throw new Error('flip');
    const m = v.getUint16(4, true);
    const n = v.getUint16(6, true);
    this.seq = new Uint8Array(buf, 8, n);
    let at = 8 + n + m * 4;
    for (let i = 0; i < m; i++) {
      const len = v.getUint32(8 + n + i * 4, true);
      this.blobs.push(new Blob([new Uint8Array(buf, at, len)], { type: 'image/webp' }));
      at += len;
    }
  }

  /** 그 그림들을 풀고 나머지는 놓는다. 다 풀리면 끝나는 약속 */
  want(ids: ReadonlySet<number>): Promise<unknown> {
    for (let i = 0; i < this.blobs.length; i++) {
      if (!ids.has(i)) { this.bm[i]?.close(); this.bm[i] = undefined; continue; }
      if (this.bm[i] || this.busy.has(i)) continue;
      this.busy.set(i, createImageBitmap(this.blobs[i]).then((im) => {
        if (this.dead) im.close(); else this.bm[i] = im;
      }).finally(() => this.busy.delete(i)));
    }
    return Promise.all(this.busy.values());
  }

  lead(): Promise<unknown> {
    return this.want(new Set(this.blobs.map((_, i) => i).filter((i) => keepAll || i < FLIP_LEAD)));
  }

  /** 프레임 f의 그림 — 아직 덜 풀렸으면 바로 앞 그림으로 버틴다 */
  at(f: number): ImageBitmap | undefined {
    for (let i = this.seq[f]; i >= Math.max(0, this.seq[f] - 3); i--) if (this.bm[i]) return this.bm[i];
    return undefined;
  }

  /** 지금 풀려 있는 그림 수(시험이 센다) */
  get open(): number { return this.bm.filter(Boolean).length; }

  close(): void {
    this.dead = true;
    for (const im of this.bm) im?.close();
    this.bm.length = 0;
  }
}

async function openPack(src: string): Promise<Pack> {
  const res = await fetch(src);
  if (!res.ok) throw new Error(String(res.status));
  const p = new Pack(await res.arrayBuffer());
  await p.lead(); // 앞 그림까지 풀려야 준비됨 — 못 푸는 웹뷰면 코드 그림이 대신한다
  return p;
}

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
    loading.set(key, (SHEETS[key].cols ? unpack : openPack)(import.meta.env.BASE_URL + SHEETS[key].src)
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

export function flipHold(key: string): number {
  return SHEETS[key]?.hold ?? 0;
}

/** 뒤에 까는 그림이 돌고 있나 */
export const flipBackActive = (): boolean => plays.some((p) => SHEETS[p.key].back);

/** 방금 건 그림이 자막을 기다리게 하는 틱 */
export const flipSay = (): number => plays.reduce((n, p) => (p.t === 0 ? Math.max(n, SHEETS[p.key].say ?? 0) : n), 0);

/** 그림의 얼굴이 아직 자막 자리에 있나 — 붓글씨 자막(「도감 · 바람탑」, 기록 돌파, 미션)도 이동안은 기다린다 */
export const flipFace = (): boolean => plays.some((p) => p.t * 60 < (SHEETS[p.key].say ?? 0));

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
  if (!plays.length) return;
  const used = new Map<Pack, Set<number>>();
  for (let i = plays.length - 1; i >= 0; i--) {
    const p = plays[i];
    const sh = SHEETS[p.key];
    const was = p.t === 0 ? -1 : Math.floor(p.t * sh.fps);
    p.t += dt;
    const f = Math.floor(p.t * sh.fps);
    for (const b of FLIP_BEATS[p.key] ?? []) if (b.f > was && b.f <= f) beats.push(b);
    const pack = imgs.get(p.key);
    if (pack instanceof Pack) {
      const ids = used.get(pack) ?? new Set<number>();
      used.set(pack, ids);
      if (f < sh.n) for (let k = pack.seq[f] - 1; k <= pack.seq[f] + FLIP_AHEAD; k++) ids.add(k);
    }
    if (f >= sh.n) plays.splice(i, 1);
  }
  if (keepAll) return;
  for (const [pack, ids] of used) {
    for (let k = 0; k < FLIP_LEAD; k++) ids.add(k); // 다음 완파가 곧바로 와도 첫 그림이 있다
    void pack.want(ids).catch(() => undefined);
  }
}

/** 화면을 꽉 채우는 그림은 발을 축으로 조금 키워 그린다 — 화면이 흔들려도 그림이 끝나는 세로줄이 안 보인다 */
const BLEED = 1.045;
/** 필살 그림이 터지는 가운데 높이(칸 위에서 px) — 막차는 얼굴이 위에 있어 따로 준다 */
const MID = 340;
/** 완파를 위로 키운 것보다 옆으로 더 늘리는 한도 — 금고 문이 납작해 보이지 않는 만큼 */
const WIDEN = 1.12;

/** 마른 붓 자국 한 줄의 [높이 몫, 끝까지 남는 px, 골의 깊이 px] — 양 끝이 거울 짝이 아니게 따로 굴린다 */
const BRISTLE: readonly (readonly (readonly [number, number, number])[])[] = [3, 8].map((seed) => {
  const rnd = (i: number): number => { const v = Math.sin((i + seed) * 127.1) * 43758.5453; return v - Math.floor(v); };
  const rows = Array.from({ length: 96 }, (_, i) => {
    const swell = 10 + 9 * Math.sin(i * 0.17 + seed) * Math.sin(i * 0.053 + seed * 2);
    return [0.4 + rnd(i) * 1.4, swell * rnd(i + 200) ** 1.5, swell + 6 + 12 * rnd(i + 400)] as const;
  });
  const sum = rows.reduce((a, [r]) => a + r, 0);
  return rows.map(([r, tip, root]) => [r / sum, tip, root] as const);
});

/** 그림 양 끝을 마른 붓 자국으로 자르는 길 */
function dryEdge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  let t = y;
  ctx.moveTo(x + BRISTLE[0][0][2], t);
  for (const [r, tip, root] of BRISTLE[0]) {
    ctx.lineTo(x + tip, t + r * h * 0.35);
    ctx.lineTo(x + tip + 3, t + r * h * 0.7);
    t += r * h;
    ctx.lineTo(x + root, t);
  }
  for (let i = BRISTLE[1].length - 1; i >= 0; i--) {
    const [r, tip, root] = BRISTLE[1][i];
    ctx.lineTo(x + w - root, t);
    ctx.lineTo(x + w - tip - 3, t - r * h * 0.3);
    ctx.lineTo(x + w - tip, t - r * h * 0.65);
    t -= r * h;
  }
  ctx.closePath();
}

/** back = 건물 · 주인공 뒤에 그리는 것만 / 아니면 앞에 그리는 것만 */
export function drawFlip(ctx: CanvasRenderingContext2D, back = false): void {
  for (const p of plays) {
    const s = SHEETS[p.key];
    if (!!s.back !== back) continue;
    const f = Math.min(s.n - 1, Math.floor(p.t * s.fps));
    const src = imgs.get(p.key);
    const im = src instanceof Pack ? src.at(f) : src;
    if (!im) continue;
    const sx = s.cols ? (f % s.cols) * s.fw : 0;
    const sy = s.cols ? Math.floor(f / s.cols) * s.fh : 0;
    // 넓은 화면 — 필살은 화면 가운데서 터지는 그림이라 그 가운데를 축으로 화면 폭만큼 키운다.
    // 완파는 땅에 선 그림이라 위로는 grow까지만 키우고 옆으로 조금 더 늘린다. 태블릿처럼 그래도 모자라면 끝을 마른 붓 자국으로 끝낸다
    // (뒤집어 이으면 돌과 새가 거울 짝으로 보이고, 그냥 두면 먹이 세로로 뚝 끊긴다)
    const wide = fullW() / VIEW.W;
    const up = s.back ? Math.min(s.grow ?? 1, wide) : wide;
    const over = s.back && s.grow ? Math.min(wide, up * WIDEN) : up;
    const bleed = s.back ? BLEED : 1;
    const w = (s.fw / (s.px ?? 1)) * over * bleed;
    const h = (s.fh / (s.px ?? 1)) * up * bleed;
    const x = p.x - s.ox * over * bleed;
    const y = p.y - s.oy * up * bleed + (s.back ? 0 : (s.oy - (s.mid ?? MID)) * (wide - 1));
    const dry = !!s.grow && w < fullW();
    if (dry) {
      ctx.save();
      ctx.beginPath();
      dryEdge(ctx, x, y, w, h);
      ctx.clip();
    }
    ctx.drawImage(im, sx, sy, s.fw, s.fh, x, y, w, h);
    if (dry) ctx.restore();
  }
}

export function resetFlip(): void {
  plays.length = 0;
  beats.length = 0;
}

// 개발 빌드만 — 녹화 봇이 못 만드는 장면(공중 완파)을 손으로 틀어 보는 고리. 릴리스 빌드에서는 통째로 빠진다
if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __flip: unknown }).__flip = { flipLoad, flipPlay };
