// 건뿌 — PNG 스프라이트 그리기와 프로시저럴 폴백.
// 오프스크린 캔버스에 최초 1회 사전 렌더 후 drawImage로 복사(성능).
// 동적 요소(크랙 오버레이, 보스 렌즈 점멸)만 실시간 재계산.
// 원작(대불·달토끼·사무라이) 도상 금지 — 순수 창작 도안.

import type {
  GuestId,
  PlayerPose, FallingStack, BossState, Entity, Theme, Material, GimmickId,
  Floor, FloorSeg, Bolt, Rock, Shot, Rabbit, Cannon, WeaponId, GreatswordId, ScoreWeaponId,
} from '../core/types';
import { VIEW, PALETTE, PLAYER, ACT2, STACK, BOSS, MASK_DRAW, SLASH_INK, WEAPON_INK, WEAPON_LITE, RECORD_LITE, JUICE_SYS, WELD } from '../config';
import { PRESS, brushPath } from './ink';
import { drawAsset, drawAssetHalo, hasAsset } from './assets';
import { drawHalo, haloFor } from './halo';
import { drawExecutor } from './executor';
import { floorImageKey, floorMaterialKey } from './floorSheets';
import { floorSheetTile } from './floorSheetCache';
import { lookIndex, lookTile, wasCrowned, wasRoof, wasSnowy, wasUpper } from './floorLooks';
import { drawGuest } from './guests';
import { drawSnowCap } from './weather';
import { drawMast, drawSight, drawSpires } from './sightArt';
import { drawTwin } from './sightTwins';
import { playerSheetFrame } from './frames';
import { drawMaskAt } from './maskArt';
import { INLAY, SWORD_HOLD, parseShape } from './swordShapes';
import { isMaskArt, maskIsBlank } from '../meta/mask';
import { stretchX } from './side';

// ── 공통 색상 ────────────────────────────────────────────────────
const OUTLINE = '#0A0A14';
// ★08-30 7차 — 건물 층 외곽선. 그림 방향이 "outlined in thin black line" 인데
// 렌더는 색 차이로만 경계를 흉내 내고 있었다(fillBase). 다만 캐릭터 잉크(#1A1A20)보다 **밝게** 잡는다
// — 순수 검정으로 두르면 층 경계가 화면에서 제일 어두워져 졸라맨이 다시 묻힌다(PALETTE 명도 위계).
const TILE_EDGE = '#4A4740';

// ── 저수준 헬퍼 ──────────────────────────────────────────────────
function mkCanvas(w: number, h: number): { cv: HTMLCanvasElement; c: CanvasRenderingContext2D } {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  return { cv, c };
}

/** 다크 아웃라인 블록: 1px 어두운 테두리 + 채움 (블록 조합형 픽셀아트 기법) */
function block(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  c.fillStyle = OUTLINE;
  c.fillRect(x - 1, y - 1, w + 2, h + 2);
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

/** 결정론적 의사난수 (시간 무관 — 같은 입력엔 항상 같은 크랙 패턴) */
function hashSeed(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

// ── 피해 크랙 오버레이 (동적, hp/maxHp 3단) ─────────────────────
function drawCrackOverlay(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  hp: number, maxHp: number
): void {
  if (maxHp <= 0) return;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > 0.99) return;
  const damage = 1 - ratio;
  const stage = damage < 0.34 ? 1 : damage < 0.67 ? 2 : 3;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = `rgba(10,10,20,${(0.1 * stage).toFixed(3)})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  const seed = x * 3.7 + y * 1.3 + w + h;
  for (let i = 0; i < stage; i++) {
    let px = x + hashSeed(seed + i * 5.1) * w;
    let py = y + hashSeed(seed + i * 5.1 + 1) * h;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let seg = 0; seg < 2 + stage; seg++) {
      const ang = hashSeed(seed + i * 5.1 + seg * 2.3 + 2) * Math.PI * 2;
      px += Math.cos(ang) * 6;
      py += Math.sin(ang) * 6;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ══════════════════════════════════════════════════════════════
// 건물 층 타일 (Material × Theme)
// ══════════════════════════════════════════════════════════════
type Tier = 'weak' | 'mid' | 'hard';
interface TierColors { base: string; dark: string; light: string; accent: string; }

const THEMES: Theme[] = ['europe', 'asia', 'eastasia', 'modern'];
const TIERS: Tier[] = ['weak', 'mid', 'hard'];
const SPECIAL_MATS: Array<Exclude<Material, Tier>> = ['butter', 'cathedral', 'lobby', 'office', 'penthouse'];

// 색약 안전 3중 부호화: weak=어둡고 낡음(저채도) / mid=중간 / hard=밝고 단단(고채도) — 밝기 단계로 색+패턴 보완
// 먼지톤 전환 [2026-08 아이보리 배경 대응]: base는 지정값 그대로, dark/light/accent는
// base 대비 밝기 배율(dark×0.84 / light×1.08 / accent×0.55)로 기계적 도출.
// accent = 창문·창틀용(가장 어두움) — 밝은 배경에서 창문이 뚫린 구멍이 아니라 창으로 읽히려면
// 반드시 base보다 확연히 어두워야 한다.
export const THEME_TIERS: Readonly<Record<Theme, Readonly<Record<Tier, TierColors>>>> = {
  europe: {
    weak: { base: '#C9C2B4', dark: '#a9a397', light: '#d9d2c2', accent: '#6f6b63' }, // 낡은 회반죽+덧창
    mid: { base: '#BCAA9C', dark: '#9e8f83', light: '#cbb8a8', accent: '#675e56' }, // 벽돌+아치창
    hard: { base: '#ABA69E', dark: '#908b85', light: '#b9b3ab', accent: '#5e5b57' }, // 석조 성벽+총안
  },
  asia: {
    weak: { base: '#C6BCA8', dark: '#a69e8d', light: '#d6cbb5', accent: '#6d675c' }, // 대나무 골조+발
    mid: { base: '#B7A68F', dark: '#9a8b78', light: '#c6b39a', accent: '#655b4f' }, // 흙벽+격자창
    hard: { base: '#A29B8E', dark: '#888277', light: '#afa799', accent: '#59554e' }, // 사암 아치+돔 문양
  },
  eastasia: {
    weak: { base: '#CAC4B6', dark: '#aaa599', light: '#dad4c5', accent: '#6f6c64' }, // 낡은 목조+한지창
    mid: { base: '#AFA292', dark: '#93887b', light: '#bdaf9e', accent: '#605950' }, // 기와+단청 띠
    hard: { base: '#98928A', dark: '#807b74', light: '#a49e95', accent: '#54504c' }, // 석탑 기단
  },
  modern: {
    weak: { base: '#C0BEB8', dark: '#a1a09b', light: '#cfcdc7', accent: '#6a6965' }, // 조립 패널+녹 줄눈
    mid: { base: '#AEB0B2', dark: '#929496', light: '#bcbec0', accent: '#606162' }, // 유리 커튼월 격자
    hard: { base: '#989A9D', dark: '#808184', light: '#a4a6aa', accent: '#545556' }, // 강철 리벳+대각 보강재
  },
};

// office/cathedral/lobby/penthouse는 modern 계열 먼지톤(약→중→강)에 각각 맞춰 동일 배율로 도출.
// butter만 원래대로 유지(게임 내 유일한 채도 높은 색 — 사용자 지시).
// penthouse는 톤 다운하되 최상층 표식인 금색 포인트(light/accent)는 원래 값 유지.
const SPECIAL_COLORS: Record<Exclude<Material, Tier>, TierColors> = {
  butter: { base: PALETTE.YELLOW, dark: '#C79E00', light: '#FFF07A', accent: '#E8E8E8' },
  cathedral: { base: '#AEB0B2', dark: '#929496', light: '#bcbec0', accent: '#606162' },
  lobby: { base: '#989A9D', dark: '#808184', light: '#a4a6aa', accent: '#545556' },
  office: { base: '#C0BEB8', dark: '#a1a09b', light: '#cfcdc7', accent: '#6a6965' },
  penthouse: { base: '#989A9D', dark: '#808184', light: '#1A1A20', accent: '#545556' },
  // 작업 지시서 종탑의 종 — 청동 먹색. 안 베이는 쇠라는 걸 색이 먼저 말한다
  bell: { base: '#8A6F3E', dark: '#6B5530', light: '#A88A52', accent: '#3E3020' },
};

function fillBase(c: CanvasRenderingContext2D, w: number, h: number, t: TierColors): void {
  c.fillStyle = t.base;
  c.fillRect(0, 0, w, h);
  c.fillStyle = t.dark;
  c.fillRect(0, h - 3, w, 3);          // 바닥 그림자 — 층이 쌓인 깊이 단서
  // 얇은 외곽선 1px. stroke 대신 fillRect 4변 — 타일은 오프스크린 캔버스라 반픽셀 번짐을 피한다.
  c.fillStyle = TILE_EDGE;
  c.fillRect(0, 0, w, 1);
  c.fillRect(0, h - 1, w, 1);
  c.fillRect(0, 0, 1, h);
  c.fillRect(w - 1, 0, 1, h);
}

function drawThemeDetail(c: CanvasRenderingContext2D, w: number, h: number, mat: Tier, theme: Theme, t: TierColors): void {
  const midX = w / 2;
  if (theme === 'europe') {
    if (mat === 'weak') {
      block(c, 14, 8, 12, 20, t.dark);
      block(c, w - 26, 8, 12, 20, t.dark);
      c.fillStyle = t.accent;
      c.fillRect(16, 10, 8, 16);
      c.fillRect(w - 24, 10, 8, 16);
    } else if (mat === 'mid') {
      c.fillStyle = t.dark;
      for (let ry = 3; ry < h - 3; ry += 5) c.fillRect(0, ry, w, 1);
      block(c, midX - 14, 6, 28, 24, t.accent);
      c.fillStyle = t.dark;
      c.beginPath();
      c.arc(midX, 6, 14, Math.PI, 0);
      c.fill();
    } else {
      for (let bx = 8; bx < w - 8; bx += 18) block(c, bx, 6, 5, h - 16, t.dark);
    }
  } else if (theme === 'asia') {
    if (mat === 'weak') {
      for (let bx = 6; bx < w - 4; bx += 8) block(c, bx, 4, 3, h - 10, t.dark);
      c.globalAlpha = 0.5;
      c.fillStyle = t.accent;
      c.fillRect(4, h - 14, w - 8, 8);
      c.globalAlpha = 1;
    } else if (mat === 'mid') {
      block(c, midX - 12, 8, 24, 20, t.accent);
      c.strokeStyle = t.dark;
      c.lineWidth = 1;
      c.strokeRect(midX - 12, 8, 24, 20);
      c.beginPath();
      c.moveTo(midX, 8);
      c.lineTo(midX, 28);
      c.moveTo(midX - 12, 18);
      c.lineTo(midX + 12, 18);
      c.stroke();
    } else {
      block(c, midX - 16, 4, 32, 26, t.accent);
      c.fillStyle = t.dark;
      c.beginPath();
      c.arc(midX, 4, 16, Math.PI, 0);
      c.fill();
      c.fillStyle = t.light;
      c.beginPath();
      c.arc(midX, 4, 5, 0, Math.PI * 2);
      c.fill();
    }
  } else if (theme === 'eastasia') {
    if (mat === 'weak') {
      for (let bx = 4; bx < w - 4; bx += 10) block(c, bx, 4, 2, h - 8, t.dark);
      c.fillStyle = t.accent;
      c.fillRect(6, 6, w - 12, h - 14);
    } else if (mat === 'mid') {
      c.fillStyle = t.dark;
      for (let rx = 0; rx < w; rx += 8) {
        c.beginPath();
        c.arc(rx + 4, 2, 4, 0, Math.PI);
        c.fill();
      }
      c.fillStyle = t.accent;
      c.fillRect(0, h / 2, w, 5);
    } else {
      c.fillStyle = t.dark;
      for (let ty = 4; ty < h - 6; ty += 8) c.fillRect(6, ty, w - 12, 1);
      block(c, 4, h - 10, w - 8, 6, t.light);
    }
  } else {
    if (mat === 'weak') {
      c.fillStyle = t.dark;
      for (let bx = 0; bx < w; bx += 20) c.fillRect(bx, 0, 1, h);
      c.fillStyle = t.accent;
      c.fillRect(0, h - 6, w, 2);
    } else if (mat === 'mid') {
      c.strokeStyle = t.dark;
      c.lineWidth = 1;
      for (let gx = 0; gx <= w; gx += 20) {
        c.beginPath();
        c.moveTo(gx, 0);
        c.lineTo(gx, h);
        c.stroke();
      }
      for (let gy = 0; gy <= h; gy += 10) {
        c.beginPath();
        c.moveTo(0, gy);
        c.lineTo(w, gy);
        c.stroke();
      }
      c.globalAlpha = 0.3;
      c.fillStyle = t.accent; // 유리 커튼월 — 밝은 배경에서 창문으로 읽히려면 어두워야 함
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 1;
    } else {
      c.strokeStyle = t.dark;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, h);
      c.lineTo(w, 0);
      c.stroke();
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(w, h);
      c.stroke();
      for (let bx = 6; bx < w; bx += 14) {
        c.fillStyle = t.light;
        c.beginPath();
        c.arc(bx, 6, 2, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
}

function drawSpecialDetail(c: CanvasRenderingContext2D, w: number, h: number, mat: Exclude<Material, Tier>, t: TierColors): void {
  const midX = w / 2;
  if (mat === 'butter') {
    c.fillStyle = t.light;
    c.fillRect(0, 2, w, 2); // 겹 경계 하이라이트 줄
    c.globalAlpha = 0.5;
    c.fillStyle = t.accent;
    c.fillRect(0, h - 10, w, 4); // 은박 띠
    c.globalAlpha = 1;
  } else if (mat === 'cathedral') {
    c.fillStyle = t.dark;
    c.beginPath();
    c.arc(midX, h / 2, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = t.accent;
    c.beginPath();
    c.arc(midX, h / 2, 5, 0, Math.PI * 2);
    c.fill(); // 장미창
    c.strokeStyle = t.dark;
    c.lineWidth = 1;
    c.strokeRect(6, 4, w - 12, h - 8); // 종탑 아치 프레임
  } else if (mat === 'lobby') {
    block(c, midX - 10, h - 22, 20, 22, t.dark); // 화강암 문
    c.fillStyle = t.light;
    c.fillRect(midX - 2, h - 14, 4, 4); // 손잡이
  } else if (mat === 'office') {
    c.strokeStyle = t.dark;
    c.lineWidth = 1;
    for (let gy = 4; gy < h; gy += 8) {
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(w, gy);
      c.stroke();
    }
  } else {
    c.fillStyle = t.light;
    c.fillRect(0, 2, w, 2);
    c.fillRect(0, h - 4, w, 2); // 잉크 트림선
  }
}

function renderMatTile(c: CanvasRenderingContext2D, w: number, h: number, mat: Material, theme: Theme): void {
  if (mat === 'weak' || mat === 'mid' || mat === 'hard') {
    const t = THEME_TIERS[theme][mat];
    fillBase(c, w, h, t);
    drawThemeDetail(c, w, h, mat, theme, t);
  } else {
    const t = SPECIAL_COLORS[mat];
    fillBase(c, w, h, t);
    drawSpecialDetail(c, w, h, mat, t);
  }
}

function sheetLook(key: string, floor?: Floor): HTMLCanvasElement | undefined {
  const sheet = floorSheetTile(key);
  return sheet && lookTile(key, floor, sheet);
}

function drawTileInstance(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  floor: Floor, theme: Theme, imageKey: string
): void {
  const materialKey = floorMaterialKey(floor.mat, theme);
  const seg = floor.segs[0];
  const cv = sheetLook(imageKey, floor) ?? floorSheetTile(materialKey) ?? tileCache!.get(materialKey);
  if (cv) {
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cv, x, y, w, h);
    ctx.imageSmoothingEnabled = smooth;
  }
  drawCrackOverlay(ctx, x, y, w, h, seg.hp, seg.maxHp);
}

/** 이 층에 붙일 그림 이름. 층은 깨질 때까지 제 그림을 지킨다 — 지붕은 하나만 남아도 지붕, 현관이 깨지고 내려온 층은 제 벽(무른 벽 · 돌벽이 보인다) */
function imageKeyOf(mat: Material, theme: Theme, index: number, count: number, gimmick: GimmickId, floor?: Floor): string {
  if (count === 1 && floor && wasRoof(floor)) return floorImageKey(mat, theme, 1, 2, gimmick);
  if (count > 1 && index === 0 && floor && wasUpper(floor)) return floorImageKey(mat, theme, 1, 3, gimmick);
  return floorImageKey(mat, theme, index, count, gimmick);
}

/** 이 층이 입은 갈래 이름 — 「europe:roof#1」 */
export function floorLook(st: Pick<FallingStack, 'theme' | 'floors'>, i: number, gimmick: GimmickId): string {
  const f = st.floors[i];
  const key = imageKeyOf(f.mat, st.theme, i, st.floors.length, gimmick, f);
  return `${key}#${lookIndex(key, f)}`;
}

/** 층 그림 캔버스(PNG 조각 → 프로시저럴 폴백). 부서진 층의 조각이 그 층 무늬를 그대로 들고 날아가게 한다. */
export function floorTile(mat: Material, theme: Theme, index: number, count: number,
  gimmick: GimmickId = 'none', floor?: Floor): HTMLCanvasElement | undefined {
  initSprites();
  const materialKey = floorMaterialKey(mat, theme);
  return sheetLook(imageKeyOf(mat, theme, index, count, gimmick, floor), floor) ?? floorSheetTile(materialKey)
    ?? tileCache!.get(materialKey);
}

/** 통째로 사라진 건물의 i층 조각 그림 — 용접한 층은 철판까지 얹은 한 장 */
export function stackTile(st: FallingStack, i: number, gimmick: GimmickId): HTMLCanvasElement | undefined {
  const f = st.floors[i];
  const tile = floorTile(f.mat, st.theme, i, st.floors.length, gimmick, f);
  if (!f.weld || !tile) return tile;
  const cv = document.createElement('canvas');
  cv.width = tile.width;
  cv.height = tile.height;
  const c = cv.getContext('2d')!;
  c.drawImage(tile, 0, 0);
  c.scale(tile.width / VIEW.LANE_W, tile.height / f.h);
  drawWeldPlates(c, 0, 0, VIEW.LANE_W, f.h, f.segs[0].hp);
  return cv;
}

// ══════════════════════════════════════════════════════════════
// 플레이어 "뿌뿌" — 졸라맨 라인아트. 얼굴 없음(빈 원 머리), 선+원 조합만 사용.
// 원작(대불·사무라이) 도상 금지 — 순수 창작 도안.
// ══════════════════════════════════════════════════════════════
/** ax/ay = 캔버스 안 발 기준점(논리 px), hx/hy = 기준점에서 본 머리 중심(안전모 자리). */
/** blade = 대검의 손 → 칼끝(발 기준). 칼 기운(bladeFx)이 칼날을 따라 피어난다 */
interface PFrame { cv: HTMLCanvasElement; ax: number; ay: number; hx: number; hy: number; blade: Seg | null; ss: number }
type Seg = readonly [number, number, number, number];
/** 지금 굽는 프레임에 그린 대검 — weapon()이 적고 pframe()이 가져간다 */
let bakedBlade: Seg | null = null;

// 졸라맨 프레임은 그리는 자리의 배율에 맞춰 굽는다. 판 캔버스는 기기 배율을 2로 묶어 늘 2배다.
// 홈 뿌뿌는 기기 배율 3 × 큰 그림이라 2배로 구운 걸 6배 넘게 늘려 흐렸다(10-31 사용자 캡처) → 최대 SS_MAX배로 따로 굽는다.
const SS_MIN = 2;
const SS_MAX = 6;
/** 지금 굽는 프레임의 배율 — pickPlayerFrame이 정하고 mkFrame · pframe이 읽는다 */
let bakeSS = SS_MIN;
/** 배율별 프레임 캐시 — 최근 두 배율만(판 2배 · 홈 큰 그림). 무기 · 색을 바꾸면 비운다 */
const frameCache = new Map<number, Partial<Record<PlayerFrameKey, PFrame>>>();
// 쇠머리·갈고리·원판·참격 호가 캔버스 끝에서 잘리지 않게 사방 여백(논리 px).
// 대검 참격 호가 가장 멀리 나간다 — 서리 얼음 조각이 넓은 프레임 오른쪽 +17, 위는 호 끝 −6
const PAD = 20;

function mkFrame(w: number, h: number): { cv: HTMLCanvasElement; c: CanvasRenderingContext2D } {
  const r = mkCanvas((w + PAD * 2) * bakeSS, (h + PAD * 2) * bakeSS);
  r.c.scale(bakeSS, bakeSS);
  r.c.translate(PAD, PAD);
  bakedBlade = null;
  return r;
}

function pframe(cv: HTMLCanvasElement, ax: number, ay: number, headX: number, headY: number): PFrame {
  const b = bakedBlade;
  const blade: Seg | null = b && [b[0] - ax, b[1] - ay, b[2] - ax, b[3] - ay];
  return { cv, ax: ax + PAD, ay: ay + PAD, hx: headX - ax, hy: headY - ay, blade, ss: bakeSS };
}
type PlayerFrameKey =
  | 'idle' | 'jump' | 'attack0' | 'attack1' | 'attack2'
  | 'guardG' | 'guardA' | 'guardBreak' | 'special' | 'pinned' | 'pinned1' | 'dead';

const STAND_W = 44, STAND_H = 60;
const CX = 22;

const WIDE_W = 64, WIDE_H = 60;
const WCX = 22;

const FLAT_W = 48, FLAT_H = 28;

// 신체 랜드마크 (STAND/WIDE 공통, CX=WCX=22 기준)
const HEAD_R = 6;         // 11-14 모션 개편 — 머리를 키웠다
const HEAD_Y = 12;       // 머리 중심
const SHOULDER_Y = 23;   // 팔이 갈라지는 지점
const HIP_Y = 38;        // 다리가 갈라지는 지점
const FOOT_Y = 60;       // 바닥선 (= STAND_H = WIDE_H, 기존 프레임 발 높이와 동일)

// 08-30(P1-3): 코스메틱 실구현 — 상점이 파는 body(선 색)·blade(참격 색)가 실제 렌더를 바꾼다.
let LINE = '#1A1A20';   // body 코스메틱
const LINE_W = 1.6;      // 11-14 모션 개편 — 머리와 같이 키웠다. 무기를 바꿔도 선 굵기가 같아야 한다
let ARC = '#FFD200';    // blade 코스메틱 (참격 궤적)

const DEFAULT_LINE = '#1A1A20';
const DEFAULT_ARC = '#FFD200';
/** 비기본 코스메틱 장착 여부 — true면 PNG 시트 대신 프로시저럴을 그린다(아래 drawPlayer) */
let cosmeticsActive = false;

/** 장착 코스메틱 적용 — 스틱맨 프레임 캐시를 무효화해 다음 드로우에 재빌드 */
export function setPlayerCosmetics(bodyColor: string, bladeColor: string): void {
  if (LINE === bodyColor && ARC === bladeColor) return;
  LINE = bodyColor;
  ARC = bladeColor;
  cosmeticsActive = bodyColor !== DEFAULT_LINE || bladeColor !== DEFAULT_ARC;
  frameCache.clear();
}

let playerWeapon: WeaponId = 'sword';
const HAT_WHITE = '#FFFFFF'; // 안전모 — 아이보리보다 밝게

/** 장착 무기 — 렌더러가 매 프레임 s.weapon을 넘긴다. 바뀔 때만 프레임을 다시 굽는다. */
export function setPlayerWeapon(w: WeaponId): void {
  if (playerWeapon === w) return;
  playerWeapon = w;
  frameCache.clear();
}

/** PNG 시트 키. 열두 무기 모두 상점과 같은 칼 그림(swordBody)으로 그려야 해서, 칼이 구워진 시트는 쓰지 않는다(SWORD_HOLD에 없는 무기만 시트가 이긴다). */
function playerPngKey(): string | null {
  if (cosmeticsActive || SWORD_HOLD[playerWeapon]) return null;
  const key = playerWeapon === 'sword' ? 'player' : `player-${playerWeapon}`;
  return hasAsset(key) ? key : null;
}

function playerBob(pose: PlayerPose, animTick: number): number {
  if (live) return 0; // 몸 연기는 숨 쉬지 않는다
  return pose === 'idle' && Math.floor(animTick / 20) % 2 === 1 ? -1 : 0; // 2f 숨쉬기
}

// player.png 머리 중심 — 발 기준점(셀 가로 중앙·바닥) 대비 [dx, dy]. PLAYER_SHEET 순서.
// 2배 시트(칸 72×76 논리 px)의 머리 고리를 알파에서 찾아 실측. pinned·dead는 눕거나 납작해 안전모를 그리지 않는다(null).
export const SHEET_HEAD: ReadonlyArray<readonly [number, number] | null> = [
  [-0.5, -50.3], [19, -47.8], [-6, -43.5], [-2.5, -29.3], [0, -29.3],
  [-2.5, -47.8], [-2.5, -45], [-4, -45.5], [6.5, -30.8], null, null,
];
export const SHEET_HEAD_R = 5; // 실측 머리 반지름 4.8~5.3
/** 납작한 칸(pinned 9·dead 10) 머리 중심 — 안전모는 안 씌우지만 마스크는 눌린 채 붙는다. SHEET_HEAD와 같은 방법으로 실측 */
const SHEET_FLAT_HEAD: Readonly<Record<number, readonly [number, number]>> = { 9: [3, -12], 10: [-19, -25.5] };

/** 쓰고 있는 마스크 그림 — applyCosmetics가 정한다. null = 없음 */
let playerMask: string | null = null;

/** 장착 마스크. 빈 그림·깨진 값은 안 쓴 것으로 친다 */
export function setPlayerMask(art: string | null): void {
  playerMask = art && isMaskArt(art) && !maskIsBlank(art) ? art : null;
}

/** 머리 중심(발 기준, 숨쉬기 전) — 안전모·마스크가 drawPlayer와 같은 프레임에서 읽는다. 시트에 머리 자리가 없으면 null */
export function playerHead(pose: PlayerPose, animTick: number): readonly [number, number] | null {
  initSprites();
  if (live) return liveHead(live);
  if (playerPngKey()) {
    const i = playerSheetFrame(pose, animTick);
    return SHEET_HEAD[i] ?? SHEET_FLAT_HEAD[i] ?? null;
  }
  const f = pickPlayerFrame(pose, animTick);
  return [f.hx, f.hy];
}

/** 흰 안전모 한 개 — 머리 위(drawHat)와 받기 연출(렌더러 hatFx)이 같은 그림을 쓴다. r = 머리 반지름 */
export function hardHat(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  const R = r + 0.8;
  const base = cy - r * 0.2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, base, R, Math.PI, 0);          // 반구 돔
  ctx.lineTo(cx + R + 3.5, base + 0.5);      // 앞챙
  ctx.lineTo(cx + R + 3.5, base + 2);
  ctx.lineTo(cx - R - 0.5, base + 2);
  ctx.closePath();
  ctx.fillStyle = HAT_WHITE;
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 1.2; // PNG 졸라맨 선과 같다
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

/** 안전모가 앉는 자리 [cx, cy, r] — drawHat과 받기 연출이 같이 쓴다. 깔림 · 사망은 null.
 *  마스크를 쓰면 마스크 위에 — 마스크 폭만큼 키워 윗단만 덮는다 */
export function hatSpot(pose: PlayerPose, animTick: number, x: number, footCanvasY: number): [number, number, number] | null {
  if (pose === 'pinned' || pose === 'dead') return null;
  const h = playerHead(pose, animTick);
  if (!h) return null;
  const cx = x + h[0];
  const cy = footCanvasY + playerBob(pose, animTick) + h[1];
  return playerMask
    ? [cx, cy - MASK_DRAW.LIFT - MASK_DRAW.HAT_UP, MASK_DRAW.SIZE / 2 + 1]
    : [cx, cy, playerPngKey() ? SHEET_HEAD_R : HEAD_R];
}

/** 안전모 — 렌더러가 s.hat일 때 drawPlayer 직후 같은 인자로 부른다. 머리 위치는 drawPlayer와 같은 프레임에서 읽는다 */
export function drawHat(
  ctx: CanvasRenderingContext2D,
  pose: PlayerPose,
  animTick: number,
  x: number,
  footCanvasY: number,
): void {
  const at = hatSpot(pose, animTick, x, footCanvasY);
  if (at) hardHat(ctx, at[0], at[1], at[2]);
}

/** 마스크 — 렌더러가 drawPlayer 직후·drawHat 직전에 같은 인자로 부른다. art를 넘기면 그 그림(상점·도트판 미리보기).
 *  깔림·사망은 납작한 프레임의 머리 자리에 세로로 눌러 붙인다 — 모자처럼 사라지면 벗겨진 것처럼 보인다 */
export function drawMask(
  ctx: CanvasRenderingContext2D,
  pose: PlayerPose,
  animTick: number,
  x: number,
  footCanvasY: number,
  art: string | null = playerMask,
): void {
  if (!art) return;
  const h = playerHead(pose, animTick);
  if (!h) return;
  const flat = pose === 'pinned' || pose === 'dead';
  const cy = footCanvasY + playerBob(pose, animTick) + h[1] - (flat ? 0 : MASK_DRAW.LIFT);
  drawMaskAt(ctx, art, x + h[0], cy, MASK_DRAW.SIZE, flat ? MASK_DRAW.FLAT_SQUASH : 1);
}

/** pts를 순서대로 잇는 폴리라인 획. 관절 굽힘은 점 3개 이상으로 표현. */
function stroke(c: CanvasRenderingContext2D, pts: [number, number][], color = LINE): void {
  if (pts.length < 2) return;
  c.strokeStyle = color;
  c.lineWidth = LINE_W;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.stroke();
}

/** 윤곽선 원. fill이 주어지면 채우고 나서 윤곽선을 그린다. */
function circle(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill?: string, color = LINE): void {
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  c.strokeStyle = color;
  c.lineWidth = LINE_W;
  c.stroke();
}

// ── 대검 ─────────────────────────────────────────────────────
// 종마다 칼날 모양·색만 다르고 쥐는 자세는 하나(포즈마다 weapon()의 great 좌표). 칼은 졸라맨 키의 절반을 넘는다 —
// 가는 선 졸라맨이 굵은 칼날을 든 대비가 대검의 맛. 테두리는 몸 색(LINE)이 아니라 잉크: 칼은 따로 선 물건이다.
type GreatShape = 'plain' | 'saw' | 'stripe' | 'beam' | 'block' | 'strand' | 'pane' | 'wave' | 'crystal' | 'bolt' | 'jag' | 'truss' | 'sumi' | 'royal'
  | 'wing' | 'surf' | 'volt' | 'icicle' | 'smoke' | 'link' | 'door' | 'fork' | 'drum' | 'rail'; // 점수 무기 넷(12-18) · 11-21 원소 다섯(불새 · 해일 · 고압선 · 고드름 · 그림자) — 레시피는 render/legend5/<무기 id>.ts
export interface GreatLook {
  shape: GreatShape;
  blade: string;  // 칼날
  hi: string;     // 날 위 빛줄
  guard: string;  // 코등이·자루 끝
  w: number;      // 칼날 반폭(논리 px)
  edge?: string;  // 붉은 날 선(흑철) · 보석(황금)
  len?: number;   // 칼 길이 배율(기본 1) — 기록 대검은 진짜 대검처럼 길고 크게(사용자 12-18)
}
/** 기록 대검 길이 배율 — 칼 몸 · 칼 기운 · 참격 호가 같이 늘어난다(같은 비율로 굵어진다) */
const REC_LEN = 1.3;
const GREAT_LOOK: Record<GreatswordId | ScoreWeaponId, GreatLook> = {
  iron: { shape: 'plain', blade: '#B9B4A8', hi: '#EFECE3', guard: '#5C574E', w: 2.7 },
  saw: { shape: 'saw', blade: '#98A3AB', hi: '#E3E9ED', guard: '#3E4549', w: 2.6 },
  hazard: { shape: 'stripe', blade: PALETTE.YELLOW, hi: '#FFF0A0', guard: PALETTE.INK, w: 3 },
  beam: { shape: 'beam', blade: '#C2552D', hi: '#EA9068', guard: '#5A2A18', w: 3.3 },
  brick: { shape: 'block', blade: '#A84846', hi: '#D9A49A', guard: '#4A2420', w: 3.4 },
  rod: { shape: 'strand', blade: '#86642C', hi: '#C8AE7E', guard: '#3E3120', w: 2.8 },
  glass: { shape: 'pane', blade: '#3E9E6A', hi: '#BFE3CC', guard: '#1E4A33', w: 2.4 },
  flame: { shape: 'wave', blade: '#E0401E', hi: '#FFB46B', guard: '#3A1A12', w: 2.8 },
  frost: { shape: 'crystal', blade: '#BDE6F6', hi: '#FFFFFF', guard: '#3D6E8C', w: 2.9 },
  thunder: { shape: 'bolt', blade: '#7766CC', hi: '#C9C1EE', guard: '#2C2550', w: 2.9 },
  onyx: { shape: 'jag', blade: '#2E2D34', hi: '#625F6D', guard: PALETTE.INK, w: 3, edge: '#D2332C' },
  crane: { shape: 'truss', blade: '#74B654', hi: '#CFE6C0', guard: '#2C4A1E', w: 3 },
  brush: { shape: 'sumi', blade: PALETTE.INK, hi: '#4D8AE6', guard: '#5A4630', w: 3.4 },
  gold: { shape: 'royal', blade: '#E2B43A', hi: '#FFF1B8', guard: '#8A5A12', w: 3.2, edge: PALETTE.RED },
  phoenix: { shape: 'wing', blade: '#E85A28', hi: '#FDC680', guard: '#5A2A14', w: 3 },
  tide: { shape: 'surf', blade: '#0072CD', hi: '#559FEF', guard: '#0E2C4E', w: 3 },
  volt: { shape: 'volt', blade: '#C8C832', hi: '#D7D866', guard: '#3E3E12', w: 2.8 },
  icicle: { shape: 'icicle', blade: '#4FC8F0', hi: '#C4E6F2', guard: '#1E4E60', w: 2.6 },
  shade: { shape: 'smoke', blade: '#9048E8', hi: '#B286F2', guard: PALETTE.INK, w: 3.2 },
  // 점수 무기(무기 루프 12-18)
  chain: { shape: 'link', blade: '#8E8A80', hi: '#D9D4C6', guard: '#4A4236', w: 2.8, len: REC_LEN },
  safe: { shape: 'door', blade: '#2F6B4F', hi: '#9CC4AE', guard: '#B8913A', w: 3.6, len: REC_LEN },
  swallow: { shape: 'fork', blade: '#3346B8', hi: '#8E9CE6', guard: PALETTE.INK, w: 2.6, edge: PALETTE.RED, len: REC_LEN },
  lasttrain: { shape: 'rail', blade: '#455A64', hi: '#A7BCC6', guard: PALETTE.INK, w: 3, edge: PALETTE.YELLOW, len: REC_LEN },
  mixer: { shape: 'drum', blade: '#C2185B', hi: '#F07AA8', guard: PALETTE.INK, w: 3, edge: PALETTE.RED, len: REC_LEN },
};

/** 대검이면 그 모양·색 — 베기 파편(effects)도 같은 색을 쓴다 */
export function greatLook(w: WeaponId): GreatLook | undefined {
  return (GREAT_LOOK as Partial<Record<WeaponId, GreatLook>>)[w];
}

/** 그 무기의 대검 길이(논리 px) — 기록 대검은 len배 */
export function greatLen(w: WeaponId): number {
  return GREAT_L * (greatLook(w)?.len ?? 1);
}

/** 늘린 칼(len > 1)의 칼끝이 땅(groundY) 밑으로 가면 길이는 두고 앞으로 눕혀 땅에 댄다. 늘리지 않은 칼은 그대로 */
function groundTip(hx: number, hy: number, tx: number, ty: number, groundY: number): [number, number] {
  if (ty <= groundY || hy >= groundY) return [tx, ty];
  const L = Math.hypot(tx - hx, ty - hy), dy = groundY - hy;
  return [hx + Math.sign(tx - hx || 1) * Math.sqrt(Math.max(0, L * L - dy * dy)), groundY];
}

/** 칼 몸 그림 한 조각 — 상점 실루엣(swordShapes)의 path를 Path2D로 풀어 둔 것 */
interface InkPart { path: Path2D; cls: string }
const swordParts = new Map<string, InkPart[]>();

/** 칼마다 한 번만 푼다(매 프레임 문자열 처리 없음). Path2D가 있는 브라우저에서만 부른다 */
function inkParts(id: string): InkPart[] {
  let p = swordParts.get(id);
  if (!p) {
    p = parseShape(id).map(({ cls, d }) => ({ cls, path: new Path2D(d) }));
    swordParts.set(id, p);
  }
  return p;
}

/** 칼 몸 — 상점 칼 그림(120×300 칸)을 손(hx,hy) → 칼끝(tx,ty)에 맞춰 돌리고 줄여 그린다.
 *  색은 상점과 같다: 먹 몸통 · 한지색 무늬 · 참격 노랑(= 칼빛 ARC). 칼은 따로 선 물건이라 몸 색(LINE)이 아니라 잉크 */
function swordBody(c: CanvasRenderingContext2D, id: string, hx: number, hy: number, tx: number, ty: number, halo = 0): void {
  const hold = SWORD_HOLD[id] ?? SWORD_HOLD.sword;
  const s = (Math.hypot(tx - hx, ty - hy) * hold.k) / (hold.handY - hold.tipY);
  c.save();
  c.translate(hx, hy);
  c.rotate(Math.atan2(ty - hy, tx - hx) + Math.PI / 2); // 칸의 위쪽(칼끝)이 손 → 칼끝 방향을 본다
  c.scale(s, s);
  c.translate(-60, -hold.handY);
  c.lineWidth = 3; // 한지색 고리(pr)의 테 굵기 — 상점 CSS와 같다
  if (halo > 0) {
    // 후광 — 칼 실루엣을 halo(논리 px)만큼 부풀린 한지색(몸 연기는 굽지 않아서 선으로 낸다)
    c.fillStyle = c.strokeStyle = PALETTE.BG;
    c.lineJoin = 'round';
    for (const { path, cls } of inkParts(id)) {
      c.lineWidth = (cls === 'pr' || cls === 'cr' ? 3 : 0) + (2 * halo) / s;
      c.stroke(path);
      if (cls !== 'pr' && cls !== 'cr') c.fill(path);
    }
    c.restore();
    return;
  }
  const inlay = INLAY[id] ?? PALETTE.BG; // 기록 칼 상감(c · cr) — 상점과 같은 색
  for (const { path, cls } of inkParts(id)) {
    if (cls === 'pr' || cls === 'cr') {
      c.strokeStyle = cls === 'cr' ? inlay : PALETTE.BG;
      c.stroke(path);
    } else {
      c.fillStyle = cls === 'p' ? PALETTE.BG : cls === 'c' ? inlay : cls === 'y' ? ARC : PALETTE.INK;
      c.fill(path);
    }
  }
  c.restore();
}

/** 무기: 손(hx,hy)과 방향(→tx,ty)은 포즈 그대로. 열두 무기 모두 상점과 같은 칼 그림(swordBody)을 길이에 맞춰 줄여 쥔다.
 *  great = 대검일 때의 [손x, 손y, 칼끝x, 칼끝y] — 칼이 길어 바닥·머리를 뚫지 않게 포즈마다 따로 잡는다 */
function weapon(
  c: CanvasRenderingContext2D, hx: number, hy: number, tx: number, ty: number,
  great?: readonly [number, number, number, number],
): void {
  const g = greatLook(playerWeapon);
  if (g) {
    const [gx, gy, tx0, ty0] = great ?? [hx, hy, tx, ty];
    const len = g.len ?? 1;
    const [gtx, gty] = len === 1 ? [tx0, ty0] : groundTip(gx, gy, gx + (tx0 - gx) * len, gy + (ty0 - gy) * len, FOOT_Y);
    swordBody(c, playerWeapon, gx, gy, gtx, gty);
    bakedBlade = [gx, gy, gtx, gty];
    return;
  }
  swordBody(c, playerWeapon, hx, hy, tx, ty);
}

// ── 대검 참격 호 ─────────────────────────────────────────────
// 칼끝(발 +46,−4)에서 머리 위 뒤(+20,−66)까지 한 곡선 위에 칼마다 다른 띠를 그린다. t = 0이 칼끝 쪽(지금 칼이 있는 곳),
// 1이 휘두르기 시작한 쪽 — 칼끝 쪽이 두껍고 꼬리로 가늘어진다. 띠 몸통은 칼빛(ARC)이라 상점 칼빛이 대검에서도 산다.
const GA_BAKED: readonly number[] = [WCX + 46, 56, WCX + 62, 18, WCX + 20, -6];
/** 지금 호 — 구운 프레임은 GA_BAKED, 살아 있는 몸은 그 무기의 칼끝 길(setLiveBody가 준다) */
let GA: readonly number[] = GA_BAKED;
/** 호가 휘는 쪽(+1 = 구운 호와 같은 쪽) — 칼끝 길이 반대로 휘면 띠의 바깥 · 몸 쪽을 뒤집는다 */
let gaSide = 1;
/** 살아 있는 몸의 칼끝 길(프레임 좌표 x, y 열한 점 · 닿은 쪽이 먼저). null = 구운 호 */
let liveArc: readonly number[] | null = null;

function setArc(pts: readonly number[] | null): void {
  liveArc = pts;
  if (!pts) { GA = GA_BAKED; gaSide = 1; return; }
  const n = pts.length;
  const [x0, y0, mx, my, x2, y2] = [pts[0], pts[1], pts[n / 2 - 1], pts[n / 2], pts[n - 2], pts[n - 1]];
  const cx = 2 * mx - (x0 + x2) / 2;
  const cy = 2 * my - (y0 + y2) / 2;
  GA = [x0, y0, cx, cy, x2, y2];
  // 구운 호는 (끝 − 처음) × (굽이 − 처음) < 0
  gaSide = (x2 - x0) * (cy - y0) - (y2 - y0) * (cx - x0) <= 0 ? 1 : -1;
}

/** 호 위의 점 — 볼록한 바깥 쪽 법선으로 off만큼(음수면 몸 쪽) */
function arcAt(t: number, off: number): [number, number] {
  const [x0, y0, x1, y1, x2, y2] = GA;
  const u = 1 - t;
  const dx = u * (x1 - x0) + t * (x2 - x1);
  const dy = u * (y1 - y0) + t * (y2 - y1);
  const d = (Math.hypot(dx, dy) || 1) * gaSide;
  return [u * u * x0 + 2 * u * t * x1 + t * t * x2 - (dy / d) * off, u * u * y0 + 2 * u * t * y1 + t * t * y2 + (dx / d) * off];
}

/** 참격 두께 0 → 1 → 0, 고점은 칼끝 쪽(t ≈ 0.33) */
const smear = (t: number): number => Math.sin(Math.PI * t ** 0.65);

/** 호를 따라 가는 선 — t0 → t1을 n칸으로 끊는다(cont = 앞 선에 이어 그림) */
function arcPath(c: CanvasRenderingContext2D, off: (t: number, i: number) => number, n = 24, t0 = 0, t1 = 1, cont = false): void {
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const [x, y] = arcAt(t, off(t, i));
    if (i === 0 && !cont) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
}

/** 호를 따라 띠 — 바깥 두께 out, 몸 쪽 두께 inn. 칸이 적으면 각진다(서리) */
function arcBand(
  c: CanvasRenderingContext2D, out: (t: number, i: number) => number, inn: (t: number) => number, n = 24, t0 = 0, t1 = 1,
): void {
  c.beginPath();
  arcPath(c, out, n, t0, t1);
  arcPath(c, (t) => -inn(t), n, t1, t0, true);
  c.closePath();
}

/**
 * 대검 참격 호 — 먹 띠 + 그 칼의 포인트 색 속(config WEAPON_INK, 「먹 한 획」 2판 11-01).
 * 칼끝 쪽(t 0)이 두껍고, 휘두르기 시작한 꼬리(t → 1)는 붓털이 갈라진 비백으로 빠진다. 칼마다 붓 결만 다르다 —
 * 톱날은 갈래가 많은 거친 꼬리, 철골은 각진 띠, 서리는 일곱 마디로 꺾인 띠, 공사중은 노랑 속을 먹 빗금이 가른다.
 */
function greatArc(c: CanvasRenderingContext2D, g: GreatLook): void {
  const core = WEAPON_INK[playerWeapon as keyof typeof WEAPON_INK] ?? ARC;
  const band = (T: number, color: string, n = 24, t0 = 0, t1 = 0.86): void => {
    arcBand(c, (t) => T * 0.36 * smear(t), (t) => T * 0.64 * smear(t), n, t0, t1);
    c.fillStyle = color;
    c.fill();
  };
  /** 비백 꼬리 — 가는 갈래 k개가 t0부터 벌어지며 끝으로 뾰족해진다 */
  const bristles = (k: number, T: number, t0: number): void => {
    c.fillStyle = PALETTE.INK;
    for (let j = 0; j < k; j++) {
      const o = (j - (k - 1) / 2) * T * 0.34;
      const h = T * (0.16 + 0.06 * ((j * 7) % 3));
      const t1 = 1 - 0.04 * ((j * 5) % 4);
      const taper = (t: number): number => h * Math.max(0, 1 - (t - t0) / (t1 - t0)) ** 0.7;
      const spread = (t: number): number => o * (0.4 + 0.6 * (t - t0) / (1 - t0));
      arcBand(c, (t) => spread(t) + taper(t), (t) => taper(t) - spread(t), 12, t0, t1);
      c.fill();
    }
  };
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  switch (g.shape) {
    case 'saw': // 거친 붓 — 갈래가 많고 일찍 갈라진다(톱질 자국)
      band(8, PALETTE.INK, 24, 0, 0.6);
      bristles(5, 8, 0.38);
      band(3, core, 24, 0.04, 0.4);
      break;
    case 'stripe': // 노랑 속을 먹 빗금이 가른다
      band(10, PALETTE.INK);
      bristles(3, 9, 0.62);
      band(5, core, 24, 0.04, 0.62);
      c.save();
      c.clip();
      c.fillStyle = PALETTE.INK;
      for (let k = -70; k < 90; k += 7) {
        c.beginPath();
        c.moveTo(k, -20);
        c.lineTo(k + 2.4, -20);
        c.lineTo(k + 82.4, 60);
        c.lineTo(k + 80, 60);
        c.closePath();
        c.fill();
      }
      c.restore();
      break;
    case 'beam': // 각진 띠 — 세 마디, 짧게 끊는다
      arcBand(c, () => 4.2, () => 4.2, 3, 0, 0.78);
      c.fillStyle = PALETTE.INK;
      c.fill();
      arcBand(c, () => 1.4, () => 1.4, 3, 0.04, 0.62);
      c.fillStyle = core;
      c.fill();
      break;
    case 'block': // 벽돌 — 다섯 마디로 각진 넓은 띠, 갈래 없이 뭉툭하게 끊는다
      band(12, PALETTE.INK, 5, 0, 0.8);
      band(4.5, core, 5, 0.04, 0.55);
      break;
    case 'strand': // 철근 — 가는 띠 셋이 나란히 간다(가운데만 속 색)
      for (const o of [-4.2, 0, 4.2]) {
        arcBand(c, (t) => (o + 1.5) * smear(t), (t) => (1.5 - o) * smear(t), 24, 0, o ? 0.78 : 0.86);
        c.fillStyle = PALETTE.INK;
        c.fill();
      }
      arcBand(c, (t) => 0.7 * smear(t), (t) => 0.7 * smear(t), 24, 0.04, 0.6);
      c.fillStyle = core;
      c.fill();
      break;
    case 'pane': // 유리 — 얇고 날 선 띠, 갈래 없이 곧게 빠진다
      band(6, PALETTE.INK, 24, 0, 0.9);
      band(2.4, core, 24, 0.04, 0.7);
      break;
    case 'crystal': // 일곱 마디로 꺾인 띠
      band(8, PALETTE.INK, 7);
      bristles(3, 7, 0.66);
      band(3, core, 7, 0.04, 0.6);
      break;
    case 'bolt': // 번개 — 여섯 마디로 꺾인 띠 + 꺾인 자리에서 곧게 갈라진 잔가지 둘
      band(9, PALETTE.INK, 6);
      band(3, core, 6, 0.04, 0.6);
      c.fillStyle = PALETTE.INK;
      for (const [t, d] of [[0.22, 1], [0.48, -1]] as const) {
        const s = smear(t);
        const [ax, ay] = arcAt(t - 0.03, 2.4 * s * d);
        const [bx, by] = arcAt(t + 0.1, 12 * s * d);
        const [cx, cy] = arcAt(t + 0.03, 2.4 * s * d);
        c.beginPath();
        c.moveTo(ax, ay);
        c.lineTo(bx, by);
        c.lineTo(cx, cy);
        c.closePath();
        c.fill();
      }
      break;
    case 'truss': { // 크레인 — 가는 띠 둘(위 · 아래 현) 사이를 가새가 지그재그로 잇는다(가새만 속 색)
      for (const o of [-4.5, 4.5]) {
        arcBand(c, (t) => (o + 1.3) * smear(t), (t) => (1.3 - o) * smear(t), 24, 0, 0.84);
        c.fillStyle = PALETTE.INK;
        c.fill();
      }
      c.beginPath();
      for (let i = 0; i <= 14; i++) {
        const t = 0.02 + i * 0.055;
        const [x, y] = arcAt(t, (i % 2 ? 4.2 : -4.2) * smear(t));
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.strokeStyle = core;
      c.lineWidth = 1.6;
      c.stroke();
      break;
    }
    case 'sumi': // 먹 — 가장 넓고 짙은 붓 한 획, 끝이 갈래 다섯으로 일찍 마른다
      band(15, PALETTE.INK);
      bristles(5, 13, 0.5);
      band(3.4, core, 24, 0.04, 0.42);
      break;
    case 'jag': // 가장 짙고 넓은 먹, 바깥 날에만 자주 한 줄
      band(12, PALETTE.INK);
      bristles(4, 10, 0.6);
      c.beginPath();
      arcPath(c, (t) => 4 * smear(t), 24, 0.04, 0.6);
      c.strokeStyle = core;
      c.lineWidth = 1.5;
      c.stroke();
      break;
    case 'wave': // 먹 띠 + 바깥으로 말려 오르는 불 혀 셋
      band(8, PALETTE.INK);
      bristles(3, 7, 0.64);
      band(3, core, 24, 0.04, 0.55);
      c.fillStyle = PALETTE.INK;
      for (const t of [0.2, 0.38, 0.56]) {
        const s = smear(t);
        const [ax, ay] = arcAt(t - 0.04, 2.6 * s);
        const [bx, by] = arcAt(t + 0.07, 9 * s);
        const [cx, cy] = arcAt(t + 0.04, 2.6 * s);
        c.beginPath();
        c.moveTo(ax, ay);
        c.quadraticCurveTo(bx - 3, by + 3, bx, by);
        c.quadraticCurveTo(bx - 1, by + 4, cx, cy);
        c.closePath();
        c.fill();
      }
      break;
    case 'royal': // 금 속 + 먹 띠에 박힌 금박 셋(띠 밖에 떠 있으면 스티커로 읽힌다)
      band(9, PALETTE.INK);
      bristles(3, 8, 0.62);
      band(4, core, 24, 0.04, 0.6);
      for (const [t, r] of [[0.14, 2.6], [0.36, 2.1], [0.58, 1.7]] as const) {
        const [x, y] = arcAt(t, 4.5 * smear(t));
        c.beginPath();
        c.moveTo(x - r, y - r * 0.5);
        c.lineTo(x + r * 0.7, y - r);
        c.lineTo(x + r, y + r * 0.6);
        c.lineTo(x - r * 0.6, y + r * 0.8);
        c.closePath();
        c.fillStyle = core;
        c.fill();
      }
      break;
    case 'link': // 쇠사슬 — 먹 띠 위에 속 색 고리가 줄지어 걸린다(속 빈 테)
      band(9, PALETTE.INK);
      bristles(3, 8, 0.62);
      c.strokeStyle = core;
      c.lineWidth = 1.5;
      for (const t of [0.08, 0.2, 0.32, 0.44, 0.56]) {
        const [x, y] = arcAt(t, 0);
        c.beginPath();
        c.ellipse(x, y, 3.4 * smear(t) + 1, 2 * smear(t) + 0.8, t * 6, 0, Math.PI * 2);
        c.stroke();
      }
      break;
    case 'door': // 금고문 — 가장 두꺼운 먹 띠 + 속 색 띠에 네모 빗장 셋
      band(14, PALETTE.INK);
      bristles(3, 12, 0.66);
      band(4, core, 24, 0.04, 0.5);
      c.fillStyle = PALETTE.INK;
      for (const t of [0.12, 0.3, 0.48]) {
        const [x, y] = arcAt(t, 0);
        c.fillRect(x - 1.8, y - 1.8, 3.6, 3.6);
      }
      break;
    default: // 무쇠 — 가장 넓은 붓, 군더더기 없음
      band(13, PALETTE.INK);
      bristles(4, 11, 0.6);
      band(4, core, 24, 0.04, 0.55);
  }
  c.restore();
}

/** attack 타격 프레임의 참격 호 — 무기별 모양, 호는 하나. */
function slashArc(c: CanvasRenderingContext2D): void {
  const g = greatLook(playerWeapon);
  // 전설 여덟(WEAPON_LITE 키) — 먹 색 자체가 시그니처 색이고 속 띠를 심지 않는다. 대검 칼길은 bladeFx swing이 그 칼의 붓놀림으로 긋고, 다이아 드릴은 시그니처 색 한 획
  const legend = playerWeapon in WEAPON_LITE || playerWeapon in RECORD_LITE; // 기록 대검도 칼길은 제 swing이 긋는다
  if (g) {
    if (!legend) greatArc(c, g);
    return;
  }
  // 연장 — 휘두른 자리에서 댄 데가 굵고 끝이 빠지는 먹 한 획 + 앞쪽 획 속만 그 연장 포인트 색(먹 한 획 2판)
  const [x0, y0, qx, qy, x1, y1, w] = TOOL_ARC[playerWeapon as keyof typeof TOOL_ARC] ?? TOOL_ARC.sword;
  const pts: number[] = liveArc ? [...liveArc] : [];
  for (let i = 0; i <= 10 && !liveArc; i++) {
    const t = i / 10;
    const u = 1 - t;
    pts.push(WCX + u * u * x0 + 2 * u * t * qx + t * t * x1, u * u * y0 + 2 * u * t * qy + t * t * y1);
  }
  const ink = WEAPON_INK[playerWeapon as keyof typeof WEAPON_INK];
  c.fillStyle = legend ? ink : PALETTE.INK;
  brushPath(c, pts, w, 0, 1, 0.45, 7, PRESS.flick);
  if (legend) return;
  c.fillStyle = playerWeapon === 'sword' ? SLASH_INK[ARC.toUpperCase()] ?? ARC : ink;
  brushPath(c, pts, w * 0.36, 0.04, 0.55, 0, 7, PRESS.flick);
}

/** 연장 참격 호 — [시작 x, y, 굽이 x, y, 끝 x, y](x는 WCX 기준) + 붓 굵기. 오함마 짧고 굵게 · 빠루 위로 길게 · 그라인더 원판에서 */
const TOOL_ARC = {
  sword: [30, 50, 34, 26, 18, 10, 5.5],
  hammer: [31, 50, 36, 38, 28, 28, 8],
  crowbar: [31, 52, 42, 20, 14, -4, 5],
  grinder: [29, 40, 34, 22, 18, 10, 5],
  shovel: [30, 50, 36, 30, 20, 12, 6.5],
  pickaxe: [31, 50, 40, 24, 22, 4, 6],
  jackhammer: [29, 42, 32, 24, 26, 10, 7.5],
  drill: [29, 40, 32, 22, 22, 8, 4],
  coredrill: [29, 44, 34, 26, 24, 12, 6.5],
  auger: [31, 50, 38, 30, 26, 16, 8.5],
  diadrill: [29, 44, 34, 24, 24, 10, 7],
  pipe: [31, 52, 44, 18, 14, -8, 5],
} as const;

function buildIdle(): PFrame {
  const { cv, c } = mkFrame(STAND_W, STAND_H);
  circle(c, CX, HEAD_Y, HEAD_R);
  stroke(c, [[CX, HEAD_Y + HEAD_R], [CX, HIP_Y]]);              // 목~골반
  stroke(c, [[CX, HIP_Y], [CX - 7, FOOT_Y]]);                   // 왼다리
  stroke(c, [[CX, HIP_Y], [CX + 7, FOOT_Y]]);                   // 오른다리(살짝 벌림)
  stroke(c, [[CX, SHOULDER_Y], [CX - 9, 34]]);                  // 왼팔 — 자연스럽게 늘어짐
  stroke(c, [[CX, SHOULDER_Y], [CX + 9, 30]]);                  // 오른팔 — 칼을 다리 바깥쪽으로
  weapon(c, CX + 9, 30, CX + 13, 55, [CX + 9, 30, CX + 25, 59]); // 대검은 칼끝을 앞 바닥에 댄다
  return pframe(cv, CX, FOOT_Y, CX, HEAD_Y);
}

function buildJump(): PFrame {
  const { cv, c } = mkFrame(STAND_W, STAND_H);
  circle(c, CX, HEAD_Y - 1, HEAD_R);
  stroke(c, [[CX, HEAD_Y - 1 + HEAD_R], [CX, HIP_Y - 2]]);
  stroke(c, [[CX, HIP_Y - 2], [CX - 9, HIP_Y + 2], [CX - 7, 50]]); // 무릎을 몸쪽으로 접음
  stroke(c, [[CX, HIP_Y - 2], [CX + 8, HIP_Y + 4], [CX + 10, 52]]);
  stroke(c, [[CX, SHOULDER_Y - 1], [CX - 10, 30]]);
  stroke(c, [[CX, SHOULDER_Y - 1], [CX + 9, 30]]);
  weapon(c, CX + 9, 30, CX + 16, 44, [CX + 9, 30, CX + 24, 58]);    // 칼은 뒤로 흘림
  return pframe(cv, CX, FOOT_Y, CX, HEAD_Y - 1);
}

function buildAttack(stage: 0 | 1 | 2): PFrame {
  const { cv, c } = mkFrame(WIDE_W, WIDE_H);
  let head: [number, number]; // 안전모 자리 — 각 분기 circle()과 같은 값
  if (stage === 0) {
    // 예열 — 몸을 뒤로 살짝 젖히고 칼을 머리 위로. 궤적 없음.
    // 칼을 몸보다 먼저 그린다 — 대검은 머리 뒤로 넘겨 멘다
    weapon(c, WCX + 7, 9, WCX + 11, 1, [WCX + 7, 9, WCX - 18, -8]);
    circle(c, WCX - 3, HEAD_Y - 3, HEAD_R);
    stroke(c, [[WCX - 3, HEAD_Y - 3 + HEAD_R], [WCX, HIP_Y]]);
    stroke(c, [[WCX, HIP_Y], [WCX - 7, FOOT_Y]]);
    stroke(c, [[WCX, HIP_Y], [WCX + 7, FOOT_Y]]);
    stroke(c, [[WCX, SHOULDER_Y], [WCX - 9, 32]]);
    stroke(c, [[WCX, SHOULDER_Y], [WCX + 7, 9]]);
    head = [WCX - 3, HEAD_Y - 3];
  } else if (stage === 1) {
    // 타격 — 깊은 런지, 앞무릎 굽힘·뒷다리 뻗음, 칼이 아래로. 여기에만 참격 궤적.
    circle(c, WCX + 14, HEAD_Y + 1, HEAD_R);
    stroke(c, [[WCX + 14, HEAD_Y + 1 + HEAD_R], [WCX + 6, HIP_Y]]);
    stroke(c, [[WCX + 6, HIP_Y], [WCX + 16, 48], [WCX + 20, FOOT_Y]]); // 앞다리(굽힘)
    stroke(c, [[WCX + 6, HIP_Y], [WCX - 4, 50], [WCX - 14, 58]]);      // 뒷다리(뻗음)
    stroke(c, [[WCX + 10, SHOULDER_Y], [WCX - 2, 18]]);                // 반대팔(균형)
    stroke(c, [[WCX + 10, SHOULDER_Y], [WCX + 22, 34]]);               // 칼 든 팔
    weapon(c, WCX + 22, 34, WCX + 30, 50, [WCX + 22, 34, WCX + 48, 54]);
    slashArc(c);
    head = [WCX + 14, HEAD_Y + 1];
  } else {
    // 여운 — 런지 유지, 칼이 끝까지 내려간 상태. 궤적 없음.
    circle(c, WCX + 14, HEAD_Y + 3, HEAD_R);
    stroke(c, [[WCX + 14, HEAD_Y + 3 + HEAD_R], [WCX + 6, HIP_Y]]);
    stroke(c, [[WCX + 6, HIP_Y], [WCX + 16, 48], [WCX + 20, FOOT_Y]]);
    stroke(c, [[WCX + 6, HIP_Y], [WCX - 4, 50], [WCX - 14, 58]]);
    stroke(c, [[WCX + 10, SHOULDER_Y], [WCX - 4, 20]]);
    stroke(c, [[WCX + 10, SHOULDER_Y], [WCX + 16, 44]]);
    weapon(c, WCX + 16, 44, WCX + 10, 58, [WCX + 16, 44, WCX + 44, 58]); // 대검은 앞 바닥까지 내려온다
    head = [WCX + 14, HEAD_Y + 3];
  }
  return pframe(cv, WCX, FOOT_Y, head[0], head[1]);
}

function buildGuard(air: boolean): PFrame {
  const { cv, c } = mkFrame(STAND_W, STAND_H);
  const hip = air ? HIP_Y - 4 : HIP_Y - 2;
  const legEndY = air ? 48 : FOOT_Y;                 // 공중가드는 발이 지면에서 떨어짐
  const spreadIn = air ? 6 : 9, spreadOut = air ? 11 : 9; // 공중가드는 무릎이 더 접혀 실루엣이 다름
  circle(c, CX, HEAD_Y, HEAD_R);
  stroke(c, [[CX, HEAD_Y + HEAD_R], [CX, hip]]);
  stroke(c, [[CX, hip], [CX - spreadIn, legEndY]]);  // 다리 — 반드시 선 2개로만(면 채우기 금지)
  stroke(c, [[CX, hip], [CX + spreadOut, legEndY]]);
  if (air) {
    stroke(c, [[CX, SHOULDER_Y - 1], [CX - 10, HEAD_Y + 2]]);
    stroke(c, [[CX, SHOULDER_Y - 1], [CX + 10, HEAD_Y + 2]]);
    if (!greatLook(playerWeapon)) stroke(c, [[CX - 14, HEAD_Y - 2], [CX, HEAD_Y - 2]]);
    weapon(c, CX, HEAD_Y - 2, CX + 14, HEAD_Y - 2, [CX - 12, HEAD_Y - 2, CX + 24, HEAD_Y - 2]);
  } else {
    // 지면가드: 팔이 머리 원을 관통하지 않게 바깥으로 벌리고 칼은 머리 위
    stroke(c, [[CX, SHOULDER_Y - 1], [CX - 16, HEAD_Y + 2], [CX - 14, 4]]);
    stroke(c, [[CX, SHOULDER_Y - 1], [CX + 16, HEAD_Y + 2], [CX + 14, 4]]);
    weapon(c, CX - 10, 3, CX + 16, 3, [CX - 12, 3, CX + 24, 3]);
  }
  return pframe(cv, CX, FOOT_Y, CX, HEAD_Y);
}

function buildGuardBreak(): PFrame {
  const { cv, c } = mkFrame(STAND_W, STAND_H);
  circle(c, CX - 6, HEAD_Y + 3, HEAD_R);                     // 뒤로 젖혀진 머리
  stroke(c, [[CX - 6, HEAD_Y + 3 + HEAD_R], [CX, HIP_Y]]);   // 몸이 뒤로 기울어짐
  stroke(c, [[CX, HIP_Y], [CX - 10, FOOT_Y - 2]]);
  stroke(c, [[CX, HIP_Y], [CX + 6, FOOT_Y]]);
  stroke(c, [[CX, SHOULDER_Y], [CX - 16, 18]]);              // 팔이 벌어짐
  stroke(c, [[CX, SHOULDER_Y], [CX + 14, 28]]);
  weapon(c, CX + 14, 28, CX + 22, 42, [CX + 14, 28, CX + 32, 54]); // 칼을 놓칠 듯 뒤로 젖혀짐
  return pframe(cv, CX, FOOT_Y, CX - 6, HEAD_Y + 3);
}

function buildSpecial(): PFrame {
  const { cv, c } = mkFrame(WIDE_W, WIDE_H);
  // 화면을 가르는 대각 참격 — 양손 칼, 깊은 런지 팔로우스루
  circle(c, WCX + 10, HEAD_Y + 5, HEAD_R);
  stroke(c, [[WCX + 10, HEAD_Y + 5 + HEAD_R], [WCX + 2, HIP_Y + 4]]);
  stroke(c, [[WCX + 2, HIP_Y + 4], [WCX + 14, 52], [WCX + 18, FOOT_Y]]); // 앞다리(굽힘)
  stroke(c, [[WCX + 2, HIP_Y + 4], [WCX - 8, 50], [WCX - 18, FOOT_Y - 4]]); // 뒷다리(뻗음)
  stroke(c, [[WCX + 6, SHOULDER_Y + 4], [WCX + 16, 38]]);               // 양손 칼자루
  stroke(c, [[WCX + 6, SHOULDER_Y + 4], [WCX + 20, 42]]);
  weapon(c, WCX + 20, 42, 58, 55, [WCX + 20, 42, 74, 56]);
  c.strokeStyle = ARC;
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.globalAlpha = 0.35;
  c.beginPath();
  c.moveTo(6, 2);
  c.quadraticCurveTo(42, 8, 60, 48);
  c.stroke();
  c.globalAlpha = 1;
  c.beginPath();
  c.moveTo(2, 8);
  c.quadraticCurveTo(36, 18, 58, 55);
  c.stroke();
  return pframe(cv, WCX, FOOT_Y, WCX + 10, HEAD_Y + 5);
}

/** 깔림 — alt = 버둥거리는 둘째 장(팔 끝은 더 들리고 다리 끝은 땅에서 뜬다). 8틱마다 번갈아(frameKey) — 살아 있으니 탈출하라는 몸짓(9판) */
function buildPinned(alt = false): PFrame {
  const { cv, c } = mkFrame(FLAT_W, FLAT_H);
  const fy = FLAT_H - 4;
  const arm = alt ? 14 : 10;
  const leg = alt ? 3 : 0;
  circle(c, FLAT_W / 2, 8, 6);
  stroke(c, [[10, fy - 4], [FLAT_W - 10, fy - 4]]);          // 납작해진 몸통
  stroke(c, [[18, fy - 4], [4, fy - arm]]);                  // 팔다리가 좌우로 쫙 펴짐
  stroke(c, [[18, fy - 4], [6, fy - leg]]);
  stroke(c, [[FLAT_W - 18, fy - 4], [FLAT_W - 4, fy - (alt ? 10 : 14)]]); // 양팔이 엇갈려 버둥
  stroke(c, [[FLAT_W - 18, fy - 4], [FLAT_W - 6, fy - (alt ? 0 : 3)]]);
  return pframe(cv, FLAT_W / 2, fy + 4, FLAT_W / 2, 8);
}

function buildDead(): PFrame {
  const { cv, c } = mkFrame(FLAT_W, FLAT_H);
  const fy = FLAT_H - 6;
  circle(c, 10, fy - 6, 6);                                  // 머리가 한쪽으로 기울어짐
  stroke(c, [[14, fy - 4], [FLAT_W - 8, fy - 10]]);          // 등을 대고 벌렁 누움(대각) — pinned와 실루엣 차별화
  stroke(c, [[20, fy - 3], [16, fy + 2]]);                   // 팔다리가 힘없이 늘어짐(비대칭)
  stroke(c, [[FLAT_W - 12, fy - 8], [FLAT_W - 6, fy - 1]]);
  stroke(c, [[FLAT_W - 20, fy - 9], [FLAT_W - 22, fy - 18]]);
  return pframe(cv, FLAT_W / 2, fy + 4, 10, fy - 6);
}

const BUILD: Readonly<Record<PlayerFrameKey, () => PFrame>> = {
  idle: buildIdle,
  jump: buildJump,
  attack0: () => buildAttack(0),
  attack1: () => buildAttack(1),
  attack2: () => buildAttack(2),
  guardG: () => buildGuard(false),
  guardA: () => buildGuard(true),
  guardBreak: buildGuardBreak,
  special: buildSpecial,
  pinned: () => buildPinned(false),
  pinned1: () => buildPinned(true),
  dead: buildDead,
};

function frameKey(pose: PlayerPose, animTick: number): PlayerFrameKey {
  switch (pose) {
    case 'attack':
      if (animTick < PLAYER.ATTACK_PRE) return 'attack0';
      if (animTick < PLAYER.ATTACK_PRE + PLAYER.ATTACK_ACTIVE) return 'attack1';
      return 'attack2';
    case 'pinned': return Math.floor(animTick / 8) % 2 ? 'pinned1' : 'pinned'; // 깔린 동안 animTick = pinTick(renderer)
    case 'jump': case 'guardG': case 'guardA': case 'guardBreak': case 'special': case 'dead':
      return pose;
    default: return 'idle';
  }
}

/** ss배로 구운 프레임 — 처음 쓰는 자세만 그때 굽는다(코스메틱 · 무기를 바꾸면 캐시가 비어 다시 굽는다) */
function pickPlayerFrame(pose: PlayerPose, animTick: number, ss = SS_MIN): PFrame {
  let m = frameCache.get(ss);
  if (!m) {
    if (frameCache.size >= 2) frameCache.delete(frameCache.keys().next().value!);
    m = {};
    frameCache.set(ss, m);
  }
  const k = frameKey(pose, animTick);
  let f = m[k];
  if (!f) {
    bakeSS = ss;
    const keep = liveArc;
    setArc(null); // 구운 프레임은 구운 호로
    f = m[k] = BUILD[k]();
    setArc(keep);
  }
  return f;
}

/** 지금 변환이 논리 1px을 몇 기기 px로 찍나 → 구울 배율. 판(2 이하)은 늘 2배라 판 도중엔 다시 굽지 않는다 */
function frameSS(ctx: CanvasRenderingContext2D): number {
  const m = ctx.getTransform();
  const sc = Math.hypot(m.a, m.b);
  return sc <= SS_MIN + 0.5 ? SS_MIN : Math.min(SS_MAX, Math.ceil(sc - 0.25));
}

// ══════════════════════════════════════════════════════════════
// 필살 몸 연기 — 구운 프레임 대신 관절 자리를 받아 그 자리에서 긋는다(11-02 「졸라맨 후속모션이 없으니 허전함」).
// 필살은 틱마다 자세가 이어져 움직여서 굽지 않는다. 후광은 같은 선을 한지색으로 굵게 먼저 긋는다
// (구운 후광 = 실루엣을 HALO_PX 부풀린 것과 같은 모양). 자세 시간표는 wazaBody.ts.
// ══════════════════════════════════════════════════════════════

type Pt = readonly [number, number];
/** 한 장면의 몸 — 발 기준(x 앞 +, y 위 −). 무릎은 골반 · 발로 풀어 앞으로 굽히고, 팔은 곧게 긋는다(e = 팔 굽힘 px) */
export interface Body {
  head: Pt;
  hip: Pt;
  fF: Pt;
  fB: Pt;
  /** 칼 쥔 손 */
  hF: Pt;
  hB: Pt;
  /** 칼 각 — 0 = 앞, π/2 = 아래 */
  sa: number;
  /** 칼 길이 배율 — 짧으면 화면 안쪽으로 누운 칼 */
  sl: number;
  eF: number;
  eB: number;
  /** 몸 가로 배율 1 → −1 = 제자리에서 돈다 */
  turn: number;
}

export const SWORD_L = 24; // 보통 칼 길이(서기 25 · 내려치기 18 · 필살 21의 가운데)
export const GREAT_L = 33;

const THIGH = 11.6; // 위 마디 = 아래 마디, 합이 서기 다리 길이(골반 → 발 23.1)
const SHOULDER_K = (SHOULDER_Y - HEAD_Y - HEAD_R) / (HIP_Y - HEAD_Y - HEAD_R); // 목~골반 위 어깨 자리

/** 어깨 — 목과 골반 사이(구운 졸라맨과 같은 비율). 자세 시간표가 손을 팔 길이 안에 놓을 때도 쓴다 */
export function shoulderOf(head: Pt, hip: Pt): [number, number] {
  const ny = head[1] + HEAD_R;
  return [head[0] + (hip[0] - head[0]) * SHOULDER_K, ny + (hip[1] - ny) * SHOULDER_K];
}

let live: Body | null = null;

/** 렌더러가 판 졸라맨을 그리는 동안만 건다 — drawPlayer · playerHead · playerBlade · 숨쉬기가 구운 프레임 대신 이 몸을 본다 */
export function setLiveBody(b: Body | null, slash: readonly number[] | null = null): void {
  live = b;
  // slash = 그 무기의 칼끝 길(발 기준) — 참격 호 · 대검 붓 잔상(greatArcPoint)이 이 길을 따른다. 몸을 거둘 때는 그대로 둔다
  if (b) setArc(slash && slash.map((v, i) => v + (i % 2 ? FOOT_Y : WCX)));
}

/** 0을 지나는 돌기에도 변환이 뒤집히지 않게 — 옆으로 선 한 줄 대신 아주 얇은 몸 */
const turnK = (t: number): number => (t < 0 ? -1 : 1) * Math.max(0.08, Math.abs(t));

/** 무릎 — 골반 → 발을 두 마디로 풀고 앞(+x)으로 굽힌다. 닿지 않으면 곧게 편다 */
function kneeOf(hip: Pt, foot: Pt): [number, number] {
  const dx = foot[0] - hip[0];
  const dy = foot[1] - hip[1];
  const d = Math.min(2 * THIGH - 1e-3, Math.max(1e-3, Math.hypot(dx, dy)));
  const a = Math.atan2(dy, dx) - Math.acos(d / (2 * THIGH));
  return [hip[0] + THIGH * Math.cos(a), hip[1] + THIGH * Math.sin(a)];
}

const UPPER = 6.5; // 위팔 = 아래팔, 합이 자세 시간표의 팔 길이(wazaBody ARM 13)
const SPINE = HIP_Y - HEAD_Y - HEAD_R; // 서기의 목 → 골반

/**
 * 팔 — 어깨 → 팔꿈치 → 손. 손이 팔 길이보다 가까우면 두 마디로 풀어 팔꿈치가 굽는다(앞으로 뻗은 팔이면 아래, 내린 팔이면 뒤 —
 * 늘 한쪽으로만 굽는다). e = 더 굽히는 px(− = 반대쪽으로 굽힌다)
 */
function armOf(sh: Pt, hand: Pt, e: number): [number, number][] {
  const dx = hand[0] - sh[0];
  const dy = hand[1] - sh[1];
  const L = Math.hypot(dx, dy) || 1;
  const h = Math.sqrt(Math.max(0, UPPER * UPPER - (L * L) / 4));
  const off = e + h * Math.max(-1, Math.min(1, 1 + e / 0.15)); // e가 0을 지날 때 팔꿈치가 튀지 않게 잇는다
  if (Math.abs(off) < 0.3) return [[sh[0], sh[1]], [hand[0], hand[1]]];
  return [[sh[0], sh[1]], [(sh[0] + hand[0]) / 2 - (dy / L) * off, (sh[1] + hand[1]) / 2 + (dx / L) * off], [hand[0], hand[1]]];
}

/**
 * 등 — 목 → 어깨 → 골반. 웅크려 서기보다 짧아지면 어깨 아래 허리가 등 쪽으로 둥글게 말린다.
 * 어깨는 제자리다(자세 시간표가 손을 그 어깨에서 팔 길이에 놓았다 — 옮기면 곧게 뻗은 팔이 굽는다)
 */
function spineOf(neck: Pt, hip: Pt, sh: Pt): [number, number][] {
  const dx = neck[0] - hip[0];
  const dy = neck[1] - hip[1];
  const d = Math.hypot(dx, dy) || 1;
  const h = Math.sqrt(Math.max(0, (SPINE * SPINE - d * d) / 4));
  const cx = (sh[0] + hip[0]) / 2 + (dy / d) * h; // 조절점 — 등 쪽(곧게 서면 뒤)
  const cy = (sh[1] + hip[1]) / 2 - (dx / d) * h;
  const at = (t: number): [number, number] => [
    (1 - t) * (1 - t) * sh[0] + 2 * t * (1 - t) * cx + t * t * hip[0],
    (1 - t) * (1 - t) * sh[1] + 2 * t * (1 - t) * cy + t * t * hip[1],
  ];
  return [[neck[0], neck[1]], ...[0, 0.25, 0.5, 0.75, 1].map(at)];
}

function swordTip(b: Body, great: boolean): [number, number] {
  const L = (great ? greatLen(playerWeapon) : SWORD_L) * b.sl;
  const t: [number, number] = [b.hF[0] + Math.cos(b.sa) * L, b.hF[1] + Math.sin(b.sa) * L];
  return great && L > GREAT_L * b.sl ? groundTip(b.hF[0], b.hF[1], t[0], t[1], 0) : t;
}

function liveHead(b: Body): [number, number] {
  return [b.head[0] * turnK(b.turn), b.head[1]];
}

/** 칼 [손 x, y, 칼끝 x, y](발 기준, 돈 몸은 가로를 뒤집은 채) — 대검 칼 기운 · 연출의 칼끝 별빛 */
export function liveBlade(b: Body, great = !!greatLook(playerWeapon)): Seg {
  const k = turnK(b.turn);
  const [tx, ty] = swordTip(b, great);
  return [b.hF[0] * k, b.hF[1], tx * k, ty];
}

function polyline(c: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[]): void {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.stroke();
}

function drawLiveBody(ctx: CanvasRenderingContext2D, b: Body, x: number, footY: number, ink: string): void {
  // 돈 몸은 점만 가로로 줄인다 — 캔버스를 줄이면 선 굵기까지 얇아져 옆으로 선 순간 졸라맨이 사라진다(머리는 늘 동그랗게)
  const k = turnK(b.turn);
  const X = (p: Pt): [number, number] => [p[0] * k, p[1]];
  const neck: Pt = [b.head[0], b.head[1] + HEAD_R];
  const sh = shoulderOf(b.head, b.hip);
  const lines = [
    armOf(sh, b.hB, b.eB),
    [b.hip, kneeOf(b.hip, b.fB), b.fB],
    spineOf(neck, b.hip, sh),
    [b.hip, kneeOf(b.hip, b.fF), b.fF],
    armOf(sh, b.hF, b.eF),
  ].map((l) => l.map(X));
  const [hx, hy] = X(b.head);
  const [gx, gy] = X(b.hF);
  const [tx, ty] = X(swordTip(b, !!greatLook(playerWeapon)));
  ctx.save();
  ctx.translate(x, footY);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // 후광 — 선 · 머리 고리 · 칼을 한지색으로 굵게 먼저
  const H = JUICE_SYS.HALO_PX;
  ctx.strokeStyle = PALETTE.BG;
  ctx.lineWidth = LINE_W + 2 * H;
  for (const l of lines) polyline(ctx, l);
  ctx.beginPath();
  ctx.arc(hx, hy, HEAD_R, 0, Math.PI * 2);
  ctx.stroke();
  swordBody(ctx, playerWeapon, gx, gy, tx, ty, H);
  for (const l of lines) stroke(ctx, l, ink);
  circle(ctx, hx, hy, HEAD_R, undefined, ink);
  swordBody(ctx, playerWeapon, gx, gy, tx, ty);
  ctx.restore();
}

// ══════════════════════════════════════════════════════════════
// 엔티티 (bolt/rock/shot/rabbit/cannon)
// ══════════════════════════════════════════════════════════════
/** 번개 예고 표지(공사 표지판) 위치 — 필드 클립 안. 예전 y=20~26은 FIELD_TOP(50) 위라 통째로 잘려 안 보였다. */
const BOLT_CUE_Y = VIEW.FIELD_TOP + 36;

/** 번쩍이는 벼락 글리프 — 단위 좌표(−1~1). */
const BOLT_GLYPH: ReadonlyArray<readonly [number, number]> = [
  [0.35, -1], [-0.6, 0.15], [-0.05, 0.15], [-0.4, 1], [0.6, -0.2], [0.05, -0.2], [0.45, -1],
];

/**
 * 번개 낙하 예고 — **화면 고정 패스**(필드 클립 안, 카메라 밖)에서 부른다.
 * 표지판이 점점 커지고(깜빡이지 않는다), 마커에서 지면까지 낙하 경로 점선이 흘러내린다(어디로 떨어지는가가 정보다).
 */
function drawBoltCue(ctx: CanvasRenderingContext2D, x: number, cueTicks: number): void {
  const p = 1 - Math.min(1, cueTicks / ACT2.BOLT_CUE_TICKS); // 0 → 1
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // 낙하 경로 — 점선이 아래로 흐른다
  ctx.globalAlpha = 0.30 + 0.55 * p;
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 8]);
  ctx.lineDashOffset = cueTicks * 2;
  ctx.beginPath();
  ctx.moveTo(x, BOLT_CUE_Y + 20);
  ctx.lineTo(x, VIEW.FIELD_H);
  ctx.stroke();
  ctx.setLineDash([]);
  // 표지판 — 아이보리 삼각 + 잉크 외곽 + 벼락
  const r = 14 + 8 * p;
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(x, BOLT_CUE_Y - r);
  ctx.lineTo(x + r * 1.05, BOLT_CUE_Y + r * 0.8);
  ctx.lineTo(x - r * 1.05, BOLT_CUE_Y + r * 0.8);
  ctx.closePath();
  ctx.fillStyle = PALETTE.WHITE;
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  BOLT_GLYPH.forEach(([gx, gy], i) => {
    const px = x + gx * r * 0.5;
    const py = BOLT_CUE_Y + 2 + gy * r * 0.5;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = PALETTE.INK;
  ctx.fill();
  ctx.restore();
}

/** 번개의 꺾임 — [위로, 옆으로]. 정해진 순서(매 프레임 같은 모양)라 떨지 않는다. 마디 길이 · 폭이 불규칙해야 번개로 읽힌다. */
const BOLT_ZIG: ReadonlyArray<readonly [number, number]> = [
  [24, 13], [15, -18], [30, 16], [14, -13], [27, 13], [15, -15], [25, 11], [14, -10], [22, 8], [18, -5],
];
/** 마디마다의 굵기(px) — 끝점은 뾰족하고, 바로 위가 가장 굵고, 꼬리로 갈수록 가늘다 */
const boltWidth = (i: number): number => (i === 0 ? 0 : Math.max(1.2, 11 - i * 1.05));

/** 떨어지는 번개 — 판정 점(e.y)이 뾰족한 끝이다. 옆으로 민 두 줄을 이어 한 획으로 채운다.
 *  예전엔 가는 회색 머리 그림에 굵은 꼬리를 붙여, 정작 베어야 할 끝이 가장 흐렸다(12-27 캡처) */
function drawBoltEntity(ctx: CanvasRenderingContext2D, e: Bolt, groundY: number): void {
  const x = VIEW.LANE_X[e.lane];
  if (e.cueTicks > 0) {
    drawBoltCue(ctx, x, e.cueTicks);
    return;
  }
  const spine: Array<readonly [number, number]> = [[x, groundY - e.y]];
  for (const [up, side] of BOLT_ZIG) {
    const [px, py] = spine[spine.length - 1];
    spine.push([px + side, py - up]);
  }
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  spine.forEach(([px, py], i) => (i ? ctx.lineTo(px - boltWidth(i) / 2, py) : ctx.moveTo(px, py)));
  for (let i = spine.length - 1; i > 0; i--) ctx.lineTo(spine[i][0] + boltWidth(i) / 2, spine[i][1]);
  ctx.closePath();
  ctx.strokeStyle = PALETTE.WHITE;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = PALETTE.INK;
  ctx.fill();
  ctx.restore();
}

/** 돌 하나의 겉(가운데 0,0 · 44×38) — 거의 둥글어 돌아도 밑변이 제자리다 */
const ROCK_RIM: ReadonlyArray<readonly [number, number]> = [
  [-21, 3], [-18, -9], [-9, -12], [-5, -18], [7, -19], [12, -14], [19, -9], [22, 2], [18, 12], [9, 18], [-6, 19], [-15, 14],
];
/** 깨진 면 둘 */
const ROCK_FACE: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[-9, -12], [-3, -3], [9, 3], [18, 12]],
  [[-3, -3], [-8, 8], [-6, 19]],
];
/** 깨졌을 때 갈라지는 조각 넷 — 겉과 면의 점을 그대로 쓴다(다시 맞추면 그 돌이다) */
export const ROCK_PIECES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[-21, 3], [-18, -9], [-9, -12], [-3, -3], [-8, 8], [-15, 14]],
  [[-9, -12], [-5, -18], [7, -19], [12, -14], [9, 3], [-3, -3]],
  [[12, -14], [19, -9], [22, 2], [18, 12], [9, 3]],
  [[-8, 8], [-3, -3], [9, 3], [18, 12], [9, 18], [-6, 19], [-15, 14]],
];
/** 돌의 높이(px) — 더미 한 단(ACT2.ROCK_PILE_H 40)에 하나가 꼭 앉는다 */
export const ROCK_H = 38;
/** 격파 잔해는 맞아도 안 다친다 — 다치는 돌과 달라 보이게 작게 */
const ROCK_REMNANT = 0.55;
/** 잔해마다 다른 크기 · 가로 어긋남 — 같은 돌 넷이 같은 간격으로 줄지어 떨어져 염주로 보였다 */
const REMNANT_VARY = [[1, -14], [0.72, 11], [1.18, 5], [0.82, -7]] as const;
const remnantVary = new WeakMap<Rock, number>();
let remnantN = 0;

function rockPath(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>): void {
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
}

/** 돌 조각 하나 — (0, 0)이 조각 칸의 왼쪽 위(renderer가 구워 날린다) */
export function drawRockPiece(ctx: CanvasRenderingContext2D, i: number): void {
  const pts = ROCK_PIECES[i];
  ctx.translate(-Math.min(...pts.map((q) => q[0])), -Math.min(...pts.map((q) => q[1])));
  ctx.lineJoin = 'round';
  rockPath(ctx, pts);
  ctx.closePath();
  ctx.fillStyle = PALETTE.RUBBLE;
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

/** 떨어지는 돌 한 개 — (x, cy) = 가운데. 공중 돌과 더미 돌이 같은 크기라 닿는 틱에 튀지 않는다.
 *  예전 24×20 그림은 머리보다 작아서, 목숨이 걸린 돌인 줄 모르고 맞았다(12-27 캡처) */
function drawRock(ctx: CanvasRenderingContext2D, x: number, cy: number, rot: number, flip = false, k = 1): void {
  ctx.save();
  ctx.translate(x, cy);
  if (rot) ctx.rotate(rot);
  ctx.scale(flip ? -k : k, k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.INK;
  ctx.fillStyle = PALETTE.RUBBLE;
  rockPath(ctx, ROCK_RIM);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2 / k;
  ctx.stroke();
  ctx.lineWidth = 1.2 / k;
  for (const face of ROCK_FACE) {
    rockPath(ctx, face);
    ctx.stroke();
  }
  ctx.restore();
}

/** 떨어지는 동안 천천히 돈다 — 높이에 비례해 땅(e.y 0)에서 0이 되므로 더미 맨 아래 돌(각 0)과 각이 이어진다 */
export const ROCK_SPIN = 0.012;

/** 떨어지는 돌의 먹 꼬리 길이(px) — 느리거나 튕겨 오르는 돌엔 없다 */
export const rockTail = (vy: number): number => (vy < -60 ? Math.min(30, -vy * 0.055) : 0);

function drawRockEntity(ctx: CanvasRenderingContext2D, e: Rock, groundY: number): void {
  // 떨어지는 획 셋 — 회색 돌은 연기 · 산 위에서 묻힌다(12-26 캡처). 전기탄 · 총알처럼 먹 꼬리로 오는 길과 빠르기를 읽힌다
  const len = e.remnant ? 0 : rockTail(e.vy);
  let k = 1, x0 = VIEW.LANE_X[e.lane];
  if (e.remnant) {
    if (!remnantVary.has(e)) remnantVary.set(e, remnantN++ % REMNANT_VARY.length);
    const [size, dx] = REMNANT_VARY[remnantVary.get(e)!];
    k = ROCK_REMNANT * size;
    x0 += dx;
  }
  if (len > 0) {
    const x = x0, top = groundY - e.y - ROCK_H * k - 4;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.INK;
    for (const [at, far, w] of [[-13, 0.7, 1.8], [0, 1.2, 2.6], [13, 0.9, 1.8]] as const) {
      const dx = at * k, from = top + Math.abs(dx) * 0.5;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x + dx, from);
      ctx.lineTo(x + dx, from - len * far);
      ctx.stroke();
    }
    ctx.restore();
  }
  // 판정은 바닥 한 점 e.y(core act2) — 그림 밑변이 그 점이다
  drawRock(ctx, x0, groundY - e.y - (ROCK_H * k) / 2, e.y * ROCK_SPIN, false, k);
}

/** 전기탄 반지름(px) */
const SHOT_R = 7;
/** 전기탄 — 벨 수 있는 것은 속 빈 고리, 못 베는 것은 속 찬 먹 알에 종이빛 가위표. 멀리서도 실루엣부터 다르다 */
function drawShotEntity(ctx: CanvasRenderingContext2D, shot: Shot, groundY: number): void {
  const x = stretchX(shot.x, 0, 40); // 시뮬은 기둥 밖 40에서 지운다 — 넓은 화면에선 화면 끝까지 날아가 보이게
  const y = groundY - shot.y;
  const sp = Math.hypot(shot.vx, shot.vy);
  ctx.save();
  ctx.lineCap = 'round';
  if (sp > 1) {
    // 꼬리 세 획 — 떨어지는 돌과 같은 말. 어디서 어디로 얼마나 빨리 오는지가 읽힌다(화면 y는 물리 y의 반대)
    const [ux, uy] = [shot.vx / sp, -shot.vy / sp];
    const len = Math.min(34, 10 + sp * 0.035);
    ctx.strokeStyle = PALETTE.INK;
    for (const [at, far, w] of [[-5, 0.6, 1.4], [0, 1, 2.2], [5, 0.75, 1.4]] as const) {
      const from = SHOT_R + 3;
      const [bx, by] = [x - ux * from - uy * at, y - uy * from + ux * at];
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - ux * len * far, by - uy * len * far);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(x, y, SHOT_R, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.WHITE; // 배경 지붕선에서 떼어 놓는 종이 테
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = shot.cancellable ? PALETTE.WHITE : PALETTE.INK;
  ctx.fill();
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  if (!shot.cancellable) {
    const r = SHOT_R * 0.42;
    ctx.strokeStyle = PALETTE.WHITE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
  ctx.restore();
}

/** 쏘기 전 납작하게 웅크림(예비) · 쏜 뒤 늘어나며 바깥으로 튀는 반동(7판 나3) — 렌더만. 쏘기 전엔 아무 기척 없이 탄이 나갔다 */
const RABBIT_CROUCH = 8;
const RABBIT_KICK = 6;
function rabbitPose(e: Rabbit): { sx: number; sy: number; dx: number } {
  if (e.leaveTicks < 0) {
    if (e.fireTicks > RABBIT_CROUCH) return { sx: 1, sy: 1, dx: 0 };
    const t = (RABBIT_CROUCH - e.fireTicks) / RABBIT_CROUCH;
    return { sx: 1 + 0.1 * t, sy: 1 - 0.14 * t, dx: 0 };
  }
  const k = 1 - (BOSS.RABBIT.LEAVE - e.leaveTicks) / RABBIT_KICK;
  if (k <= 0) return { sx: 1, sy: 1, dx: 0 };
  return { sx: 1 - 0.08 * k, sy: 1 + 0.12 * k, dx: 4 * k };
}

/** 정찰 드론 한 대(가운데 0,0 · 총구는 왼쪽 아래). turn = 날개가 도는 만큼. 28×20 PNG를 늘려 그리던 것은 회색 얼룩으로 보였다 */
function drawDrone(ctx: CanvasRenderingContext2D, turn: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.INK;
  for (const side of [-1, 1]) {
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(side * 9, -3);
    ctx.lineTo(side * 17, -8);
    ctx.lineTo(side * 17, -12);
    ctx.stroke();
    const half = 3 + 7 * Math.abs(Math.cos(turn + side * 0.7)); // 도는 날개는 옆에서 보면 길이가 변한다
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side * 17 - half, -12.5);
    ctx.lineTo(side * 17 + half, -12.5);
    ctx.stroke();
  }
  ctx.lineWidth = 5; // 총열
  ctx.beginPath();
  ctx.moveTo(-3, 5);
  ctx.lineTo(-9, 11);
  ctx.stroke();
  ctx.fillStyle = CANNON_IRON;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-10, -6);
  ctx.lineTo(10, -6);
  ctx.lineTo(12, 1);
  ctx.lineTo(7, 7);
  ctx.lineTo(-7, 7);
  ctx.lineTo(-12, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.WHITE;
  ctx.beginPath();
  ctx.arc(-4, 0, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.INK;
  ctx.beginPath();
  ctx.arc(-5, 0.8, 1.7, 0, Math.PI * 2);
  ctx.fill();
}

function drawRabbitEntity(ctx: CanvasRenderingContext2D, e: Rabbit, groundY: number): void {
  const cy = groundY - e.y;
  const { sx, sy, dx } = rabbitPose(e);
  ctx.save();
  ctx.translate(stretchX(e.x, 50, 20) + e.side * dx, cy + 12); // 반동은 바깥쪽(퇴장하는 쪽) · 늘이고 줄이는 축 = 발밑
  ctx.scale(e.side * sx, sy); // 왼쪽(-1)에서 온 것은 뒤집어 그린다 — 총구가 늘 안쪽
  ctx.translate(0, -12);
  drawDrone(ctx, (e.fireTicks + e.leaveTicks) * 0.9);
  ctx.restore();
}

// ── 대포 먹 그림(loop6 가4) — 고른 굵기 먹 선 + 쇠 색 한 판. 명암 · 광택 없음(번개 · 탄 · 돌과 같은 결) ──
export const CANNON_IRON = '#7D766E'; // 화산탄 면(#978F86)보다 한 단 짙은 같은 온도
const CANNON_LW = 1.3;
/** 몸 박자(렌더 전용 · 엔티티 칸만 읽는다). core는 −30틱에 지운다(boss.ts stepCannons) — 접힘이 −29에 끝나 사라짐이 튀지 않는다 */
export const CANNON_POSE = { RISE: 6, FOLD: 6, GONE: -30, KICK: 8, KICK_T: 12 } as const;

/**
 * age = 처음 보인 뒤 틱, fireTicks = 엔티티 칸 그대로, fired = 이 대포가 쏘는 틱(0)을 지났나(포효로 쏘지 않고 −1로 건너뛴 대포는 아님).
 * open 0 → 1 = 접힘 → 다 펼침(솟음 6틱 ease-out · 퇴장 6틱 ease-in) · kick = 포신 축(위)으로 물러난 px — 쏜 틱 8 → 12틱 slow-out으로 0
 */
export function cannonPose(age: number, fireTicks: number, fired: boolean): { open: number; kick: number } {
  const P = CANNON_POSE;
  const rise = 1 - (1 - Math.min(1, (age + 1) / P.RISE)) ** 3;
  const f = Math.min(1, Math.max(0, (P.GONE + P.FOLD + 1 - fireTicks) / P.FOLD)); // −24 → 1/6 … −29 → 1
  const v = -fireTicks / P.KICK_T;
  return { open: Math.min(rise, 1 - f * f), kick: fired && fireTicks <= 0 && v < 1 ? P.KICK * (1 - v) ** 3 : 0 };
}

/** 대포 하나 — (x, my) = 포구 테 아랫변(= 판정 높이 MUZZLE_Y). 몸은 위로 선다: 포구 테 · 포신 · 목 · 포탑 · 하늘에서 내린 줄.
 *  open 앞 절반은 폭이 펴지고 뒤 절반은 포신이 자란다 — 포구는 늘 제자리, 포탑이 그 위로 솟는다 */
function drawCannonInk(ctx: CanvasRenderingContext2D, x: number, my: number, open: number, kick: number): void {
  const k = Math.min(1, open * 2);
  if (k <= 0) return;
  const bl = 3 + 10 * Math.max(0, open * 2 - 1); // 포신 길이
  const top = -3 - bl - 4 - 11;                   // 포탑 윗변
  ctx.save();
  ctx.translate(x, my - kick);
  ctx.scale(k, 1);
  ctx.lineWidth = CANNON_LW;
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineJoin = 'round';
  ctx.fillStyle = CANNON_IRON;
  ctx.beginPath();
  ctx.moveTo(0, top);
  ctx.lineTo(0, -VIEW.H); // 하늘에서 내린 줄 — 집행기가 낮게 떠 있으면 대포만 허공에 떴다
  ctx.stroke();
  for (const part of [[-11, top, 22, 11, 4], [-6, -7 - bl, 12, 4, 0], [-3.5, -3 - bl, 7, bl, 0], [-5, -3, 10, 3, 0]] as const) {
    ctx.beginPath();
    ctx.roundRect(part[0], part[1], part[2], part[3], part[4]);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** 대포마다 처음 본 fireTicks · 지난번 값 · 쏜 적을 기억한다(엔티티 칸만으로 솟음 · 반동을 낸다) */
const cannonSeen = new WeakMap<Cannon, { first: number; last: number; fired: boolean }>();

/**
 * 대포 — **월드 패스**에서 그린다. 포구 높이 = 전기탄이 생기는 높이(BOSS.CANNON.MUZZLE_Y)라
 * 탄이 대포에서 나와 떨어지는 것으로 읽힌다. 예전엔 y=20(화면 위 클립 밖)이라 대포가 통째로 안 보였다.
 * 조준 점선: 평소엔 흐리게, 발사 AIM_TELE틱 전부터 진하고 굵게 버틴다(깜빡이지 않는다).
 */
function drawCannonEntity(ctx: CanvasRenderingContext2D, e: Cannon, groundY: number): void {
  const y = groundY - BOSS.CANNON.MUZZLE_Y;
  const tele = e.fireTicks > 0 && e.fireTicks <= BOSS.CANNON.AIM_TELE;
  if (e.fireTicks > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = tele ? 0.95 : 0.28;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = tele ? 2 : 1.2;
    ctx.setLineDash([4, 7]);
    ctx.lineDashOffset = e.fireTicks * 2;
    ctx.beginPath();
    ctx.moveTo(e.x, y + 16);
    ctx.lineTo(e.x, groundY);
    ctx.stroke();
    ctx.restore();
  }
  // 대포는 좌/중/우로 벌려 설치된다 — 레인이 아니라 e.x가 실제 위치(수직탄·스파크 발생점)
  let m = cannonSeen.get(e);
  if (!m) cannonSeen.set(e, (m = { first: e.fireTicks, last: e.fireTicks, fired: e.fireTicks === 0 }));
  else if (m.last > 0 && e.fireTicks <= 0 && m.last - e.fireTicks <= 3) m.fired = true; // 1 → 0(프레임이 밀려도 몇 틱 안) — 포효의 −1 건너뜀은 아님
  m.last = e.fireTicks;
  const pose = cannonPose(m.first - e.fireTicks, e.fireTicks, m.fired);
  drawCannonInk(ctx, e.x, y, pose.open, pose.kick);
}

// ══════════════════════════════════════════════════════════════
// 캐시 & 초기화
// ══════════════════════════════════════════════════════════════
let initialized = false;
let tileCache: Map<string, HTMLCanvasElement> | null = null;

export function initSprites(): void {
  if (initialized) return;
  initialized = true;

  tileCache = new Map();
  for (const theme of THEMES) {
    for (const tier of TIERS) {
      const { cv, c } = mkCanvas(VIEW.LANE_W, VIEW.FLOOR_H);
      renderMatTile(c, VIEW.LANE_W, VIEW.FLOOR_H, tier, theme);
      tileCache.set(`${theme}:${tier}`, cv);
    }
  }
  for (const mat of SPECIAL_MATS) {
    const { cv, c } = mkCanvas(VIEW.LANE_W, VIEW.FLOOR_H);
    renderMatTile(c, VIEW.LANE_W, VIEW.FLOOR_H, mat, 'europe'); // 특수 재질은 테마 무관
    tileCache.set(mat, cv);
  }
  // 졸라맨 프레임은 처음 그릴 때 그 배율로 굽는다(pickPlayerFrame)
}

// ══════════════════════════════════════════════════════════════
// 공개 draw* API
// ══════════════════════════════════════════════════════════════

/** x=레인 중심 캔버스 x, footCanvasY=발 위치 캔버스 y. animTick으로 2프레임 모션.
 *  ink = 이번 한 번만 몸 선 색(피격 무적 표시 · renderer invulnView). 살아 있는 몸에만 듣는다 — 구운 프레임(깔림 · 사망)은 캐시라 제 색 */
export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  pose: PlayerPose,
  animTick: number,
  x: number,
  footCanvasY: number,
  facing: 1 | -1 = 1,
  ink: string | null = null,
): void {
  initSprites();
  if (live) {
    // 타격 틱의 참격 호 — 구운 타격 프레임에 있던 그 호(칼빛 꾸미기가 여기서 산다)
    if (pose === 'attack' && animTick >= PLAYER.ATTACK_PRE && animTick < PLAYER.ATTACK_PRE + PLAYER.ATTACK_ACTIVE) {
      ctx.save();
      ctx.translate(x - WCX, footCanvasY - FOOT_Y);
      slashArc(ctx);
      ctx.restore();
    }
    drawLiveBody(ctx, live, x, footCanvasY, ink ?? LINE);
    return;
  }
  const footY = footCanvasY + playerBob(pose, animTick);
  // ★코스메틱 방침(08-30 검증 P1): PNG 시트는 기본 룩 전용 — 비기본 body/blade 장착 시
  // 프로시저럴이 이긴다. 안 그러면 Wave 3 PNG 투입 순간 팔리는 코스메틱이 무음 사망.
  // (PNG 틴트 패스·색상별 시트는 아직 없다.)
  // 무기: 'player' 시트는 칼 든 그림이라 철거칼일 때만. 다른 무기는 'player-<무기>' 시트가 있으면 그것.
  const key = playerPngKey();
  ctx.save();
  if (facing === -1) {
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    x = 0;
  }
  const sheetFrame = playerSheetFrame(pose, animTick);
  if (key) drawAssetHalo(ctx, key, x, footY, sheetFrame); // 종이 오려내기 후광 — 기와 배경에서도 졸라맨이 산다
  if (!key || !drawAsset(ctx, key, x, footY, sheetFrame)) {
    const frame = pickPlayerFrame(pose, animTick, frameSS(ctx));
    ctx.imageSmoothingEnabled = true; // ss배 프레임을 논리 크기로 — 이 save 안에서만
    const dw = frame.cv.width / frame.ss;
    const dh = frame.cv.height / frame.ss;
    const halo = haloFor(frame.cv, 'p', 0, 0, frame.cv.width, frame.cv.height, dw, dh, frame.ss); // 후광도 프레임 배율로
    if (halo) drawHalo(ctx, halo, x - frame.ax, footY - frame.ay);
    ctx.drawImage(frame.cv, x - frame.ax, footY - frame.ay, dw, dh);
  }
  ctx.restore();
}

/**
 * 대검 참격 호 위의 점(발 기준) — t 0 칼끝 쪽 · 1 휘두르기 시작한 쪽, off = 바깥으로.
 * turn · grow = 어깨를 축으로 더 돌고 커진 호(연타 줄 박자의 붓 잔상 — bladeFx trail)
 */
export function greatArcPoint(t: number, off = 0, turn = 0, grow = 1): [number, number] {
  const [x, y] = arcAt(t, off);
  if (turn === 0 && grow === 1) return [x - WCX, y - FOOT_Y];
  const dx = (x - WCX - 10) * grow;
  const dy = (y - SHOULDER_Y) * grow;
  const c = Math.cos(turn);
  const sn = Math.sin(turn);
  return [10 + dx * c - dy * sn, SHOULDER_Y - FOOT_Y + dx * sn + dy * c];
}

/** 지금 프레임의 대검 칼날 — 발 기준 [손x, 손y, 칼끝x, 칼끝y](숨쉬기 포함). 대검이 아니거나 칼이 없는 포즈면 null */
export function playerBlade(pose: PlayerPose, animTick: number): Seg | null {
  if (!greatLook(playerWeapon)) return live ? liveBlade(live, false) : null; // 연장 전설(다이아 드릴)의 칼 기운 — 살아 있는 몸일 때만
  if (live) return liveBlade(live);
  const b = pickPlayerFrame(pose, animTick).blade;
  const bob = playerBob(pose, animTick);
  return b && [b[0], b[1] + bob, b[2], b[3] + bob];
}

/** 제 지붕을 얹은 명물 — 꼭대기 층에 눈을 얹으면 처마 밑에 눈이 낀다(12-27) */
const ROOFED: ReadonlySet<string> = new Set(['bell', 'mill', 'pagoda', 'drum', 'light']);

/** groundY = 캔버스상 지면 y. floors[0]=최하층이 stack.y(물리, 지면0·위+)에서 시작해 위로 쌓임.
 *  단일 레인이라 층은 세그먼트 1개 — 일반 variant는 건물 폭(LANE_W=270) 중앙 정렬,
 *  butterbar는 좁은 폭(BUTTER_W=90)으로 같은 자리에 그린다. */
export function drawStack(ctx: CanvasRenderingContext2D, stack: FallingStack, groundY: number,
  gimmick: GimmickId = 'none', tilt = 1): void {
  initSprites();
  const isButter = stack.variant === 'butterbar';
  const totalW = isButter ? VIEW.BUTTER_W : VIEW.LANE_W;
  const baseX = VIEW.LANE_X[0] - totalW / 2;
  const bottomY = groundY - stack.y;

  ctx.save();
  if (stack.resting) {
    const pivotX = baseX + totalW / 2;
    ctx.translate(pivotX, bottomY);
    ctx.rotate((3 * tilt * Math.PI) / 180); // 접지 후 살짝 기울임 — tilt = 닿은 뒤 이어 기우는 몫(0~1, 렌더러가 몇 틱에 걸쳐 준다)
    ctx.translate(-pivotX, -bottomY);
  }

  let cumH = 0;
  let guest: { id: GuestId; top: number } | null = null;
  for (const [index, floor] of stack.floors.entries()) {
    const floorTopY = bottomY - cumH - floor.h;
    const key = imageKeyOf(floor.mat, stack.theme, index, stack.floors.length, gimmick, floor);
    drawTileInstance(ctx, baseX, floorTopY, totalW, floor.h, floor, stack.theme, key);
    if (wasSnowy(floor) && !ROOFED.has(stack.sight ?? '')) drawSnowCap(ctx, baseX, floorTopY, totalW);
    if (floor.guest) guest = { id: floor.guest, top: floorTopY };
    if (floor.weld) drawWeldPlates(ctx, baseX, floorTopY, totalW, floor.h, floor.segs[0].hp);
    if (floor.vault) drawVaultDoor(ctx, baseX + totalW / 2, floorTopY, floor.h, floor.segs[0], stack.theme);
    // 지붕/입구/기믹도 인접한 원래 층의 내구도를 짧은 잉크 눈금으로 보여준다.
    if (key !== floorMaterialKey(floor.mat, stack.theme)) {
      ctx.fillStyle = PALETTE.INK;
      for (let hp = 0; hp < Math.min(3, floor.segs[0].hp); hp++)
        ctx.fillRect(baseX + 8 + hp * 5, floorTopY + floor.h - 6, 2, 3);
    }
    cumH += floor.h;
  }
  if (stack.sight) {
    drawSight(ctx, stack, bottomY);
    drawTwin(ctx, stack, bottomY);
  }
  if (wasCrowned(stack.floors[stack.floors.length - 1])) (stack.variant === 'cathedral' ? drawSpires : drawMast)(ctx, bottomY - cumH);
  if (guest) drawGuest(ctx, guest.id, baseX, guest.top, stack); // 떠오른 빨래 · 등을 위층이 덮지 않게 층을 다 그린 뒤
  ctx.restore();
}

/** 용접한 층(12판) — 철판 두 장을 가운데 이음새로 붙였다. 이음새의 용접 자국 하나 = 남은 체력 하나, 떨어진 자리는 벌어진 틈으로 남는다 */
function drawWeldPlates(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hp: number): void {
  const half = h / 2;
  drawWeldPlate(ctx, x + 5, y + 4, w - 10, half - 6);
  drawWeldPlate(ctx, x + 5, y + half + 2, w - 10, half - 6);
  const step = (w - 26) / WELD.HP;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = PALETTE.INK;
  ctx.fillStyle = PALETTE.YELLOW_DEEP;
  for (let i = 0; i < hp; i++) { // 가운데 남은 것부터 양 끝이 먼저 떨어진다
    const k = i % 2 ? (WELD.HP + i) >> 1 : (WELD.HP - 1 - i) >> 1;
    const cx = x + 13 + step * (k + 0.5);
    const [bw, by] = [step * 0.44, y + half]; // 녹은 쇠가 굳은 띠 — 한쪽으로 쏠린 물결 셋이 결이다
    ctx.beginPath();
    ctx.roundRect(cx - bw, by - 5.5, bw * 2, 11, 5.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    for (const j of [-0.5, 0, 0.5]) {
      ctx.moveTo(cx + j * bw - 2, by - 5);
      ctx.quadraticCurveTo(cx + j * bw + 5, by, cx + j * bw - 2, by + 5);
    }
    ctx.stroke();
  }
}

/** 용접한 철판 한 장 — 깨질 때 이 그림이 조각으로 구워져 날아간다(effects spawnPaintedPiece) */
export function drawWeldPlate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = PALETTE.INK;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = WEAPON_INK.pipe;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = PALETTE.INK;
  for (const bx of [x + 9, x + w - 9]) {
    ctx.beginPath();
    ctx.arc(bx, y + h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 금고 층 — 강재 타일 위에 금고 문 하나(곧은 먹 테 · 강철 면 · 놋쇠 쇠붙이 · 경첩 둘). 맞을수록 문이 경첩 반대쪽으로 벌어진다 */
function drawVaultDoor(ctx: CanvasRenderingContext2D, cx: number, top: number, h: number, seg: FloorSeg, theme: Theme): void {
  const d = Math.round(h * 0.72);
  const x = Math.round(cx - d / 2);
  const y = Math.round(top + (h - d) / 2);
  const gap = Math.round((1 - seg.hp / seg.maxHp) * 6); // 0 → 문 닫힘, 마지막 한 대 전 = 5px 벌어짐
  ctx.fillStyle = PALETTE.INK;
  ctx.fillRect(x - 3, y - 3, d + 6, d + 6); // 문틀
  ctx.fillRect(x - 6, y + 6, 6, 5); // 경첩
  ctx.fillRect(x - 6, y + d - 11, 6, 5);
  drawVaultSlab(ctx, x + gap, y, d - gap, d, theme); // 문짝(벌어지면 틈이 먹으로 보인다)
}

/** 금고 문짝 — 문틀 안(x, y, 폭 w, 높이 d). 깨질 때 이 그림이 조각 하나로 구워져 날아간다(effects spawnPaintedPiece).
 *  구역마다 쇠붙이가 다르다(9판): 유럽 = 은행 다이얼 · 아시아 = 놋쇠 띠 궤짝 자물쇠 · 동아시아 = 빗장 + 둥근 장석 · 현대 = 번호판 + 손잡이 */
export function drawVaultSlab(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, theme: Theme = 'europe'): void {
  ctx.fillStyle = PALETTE.RUBBLE;
  ctx.fillRect(x, y, w, d);
  ctx.fillStyle = PALETTE.INK;
  ctx.fillRect(x + 4, y + 4, w - 8, 2); // 문짝 안쪽 테(위 · 아래)
  ctx.fillRect(x + 4, y + d - 6, w - 8, 2);
  const ox = x + w / 2;
  const oy = y + d / 2;
  if (theme === 'asia') vaultPadlock(ctx, x, y, w, d, ox, oy);
  else if (theme === 'eastasia') vaultLatch(ctx, x, w, d, ox, oy);
  else if (theme === 'modern') vaultKeypad(ctx, x, y, w, d, oy);
  else vaultDial(ctx, ox, oy, d);
}

/** 놋쇠 판 — 채우고 먹 테(곧은 선) */
function brassRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = PALETTE.YELLOW_DEEP;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.INK;
  ctx.strokeRect(x, y, w, h);
}

/** 아시아 — 세로 놋쇠 띠 둘 + 가운데 걸린 자물쇠(고리 · 몸통 · 열쇠 구멍) */
function vaultPadlock(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, ox: number, oy: number): void {
  for (const fx of [0.22, 0.78]) brassRect(ctx, Math.round(x + w * fx) - 2, y + 8, 4, d - 16);
  const bw = Math.round(d * 0.34);
  const bh = Math.round(d * 0.28);
  const by = Math.round(oy - bh / 2 + d * 0.06);
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.INK;
  ctx.beginPath();
  ctx.arc(ox, by, bw * 0.3, Math.PI, 0); // 고리
  ctx.stroke();
  brassRect(ctx, Math.round(ox - bw / 2), by, bw, bh);
  ctx.fillStyle = PALETTE.INK;
  ctx.fillRect(Math.round(ox) - 2, by + 4, 4, 4); // 열쇠 구멍
  ctx.fillRect(Math.round(ox) - 1, by + 7, 2, Math.max(3, bh - 11));
}

/** 동아시아 — 가로지르는 빗장 + 걸쇠 둘 + 둥근 장석(열쇠 구멍) */
function vaultLatch(ctx: CanvasRenderingContext2D, x: number, w: number, d: number, ox: number, oy: number): void {
  brassRect(ctx, x + 4, Math.round(oy) - 3, w - 8, 6);
  ctx.fillStyle = PALETTE.INK;
  for (const fx of [0.2, 0.8]) ctx.fillRect(Math.round(x + w * fx) - 3, Math.round(oy) - 7, 6, 14); // 걸쇠
  const r = d * 0.17;
  ctx.beginPath();
  ctx.arc(ox, oy, r, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.YELLOW_DEEP;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.INK;
  ctx.stroke();
  ctx.fillStyle = PALETTE.INK;
  ctx.fillRect(Math.round(ox) - 1, Math.round(oy - r * 0.5), 3, Math.round(r)); // 열쇠 구멍
}

/** 현대 — 오른쪽 위 번호판(3×3) + 왼쪽 가로 손잡이 */
function vaultKeypad(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, oy: number): void {
  const kw = Math.round(d * 0.3);
  const kx = Math.round(x + w * 0.58);
  const ky = Math.round(y + d * 0.2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.INK;
  ctx.strokeRect(kx, ky, kw, Math.round(kw * 1.15));
  ctx.fillStyle = PALETTE.INK;
  const step = (kw - 4) / 3;
  for (let i = 0; i < 9; i++) ctx.fillRect(Math.round(kx + 3 + (i % 3) * step), Math.round(ky + 4 + Math.floor(i / 3) * step * 1.1), 2, 2);
  const hy = Math.round(oy + d * 0.14);
  brassRect(ctx, Math.round(x + w * 0.14), hy, Math.round(w * 0.38), 5);
  ctx.fillStyle = PALETTE.INK;
  ctx.fillRect(Math.round(x + w * 0.14) - 2, hy - 2, 6, 9); // 굴대
}

/** 유럽 — 놋쇠 다이얼 + 손잡이 살 셋 */
function vaultDial(ctx: CanvasRenderingContext2D, ox: number, oy: number, d: number): void {
  const r = d * 0.24;
  ctx.beginPath();
  ctx.arc(ox, oy, r, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.YELLOW_DEEP;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.INK;
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { // 손잡이 살 셋(넷이면 조준선 · 대각이면 「×」로 읽혔다)
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    ctx.moveTo(ox + Math.cos(a) * r * 0.35, oy + Math.sin(a) * r * 0.35);
    ctx.lineTo(ox + Math.cos(a) * r * 1.55, oy + Math.sin(a) * r * 1.55);
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.INK;
  ctx.fillRect(Math.round(ox) - 3, Math.round(oy) - 3, 6, 6); // 굴대
  for (let i = 0; i < 3; i++) { // 살 끝 손잡이 알
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    ctx.fillRect(Math.round(ox + Math.cos(a) * r * 1.55) - 2, Math.round(oy + Math.sin(a) * r * 1.55) - 2, 4, 4);
  }
}

export function drawBoss(ctx: CanvasRenderingContext2D, boss: BossState, groundY: number): void {
  drawExecutor(ctx, boss, groundY);
}

export function drawEntity(ctx: CanvasRenderingContext2D, e: Entity, groundY: number): void {
  initSprites();
  switch (e.kind) {
    case 'stack': drawStack(ctx, e, groundY); return;
    case 'bolt': drawBoltEntity(ctx, e, groundY); return;
    case 'rock': drawRockEntity(ctx, e, groundY); return;
    case 'shot': drawShotEntity(ctx, e, groundY); return;
    case 'rabbit': drawRabbitEntity(ctx, e, groundY); return;
    case 'cannon': drawCannonEntity(ctx, e, groundY); return;
  }
}

/** 더미 단마다 돌의 자리 — [dx, 각]. 첫 단은 레인 가운데 · 각 0(방금 떨어진 돌이 그대로 앉는다) */
const PILE_SLOT: ReadonlyArray<readonly [number, number]> = [[0, 0], [5, -0.5], [-4, 0.7]];

/** 바닥에 쌓인 돌 더미 — 한 단 = 돌 하나 = 판정 높이(ACT2.ROCK_PILE_H 40). n단 꼭대기 = groundY − n·40 */
export function drawGroundRocks(ctx: CanvasRenderingContext2D, rocks: number, groundY: number): void {
  initSprites();
  const count = Math.min(rocks, ACT2.ROCK_STACK_MAX);
  const h = ACT2.ROCK_PILE_H;
  for (let i = 0; i < count; i++) {
    const [dx, a] = PILE_SLOT[i % PILE_SLOT.length];
    drawRock(ctx, VIEW.LANE_X[0] + dx, groundY - i * h - ROCK_H / 2, a, i % 2 === 1);
  }
}

/** 낙하 예고 — 건물이 내려앉을 폭의 양 끝에 잉크 대시 두 개. 가까울수록 진하고 안쪽으로 모인다(낙하 위치 예측 보조). 그림자 대신 획. */
export function drawStackShadow(ctx: CanvasRenderingContext2D, stack: FallingStack, groundY: number): void {
  initSprites();
  const isButter = stack.variant === 'butterbar';
  const w = isButter ? VIEW.BUTTER_W : VIEW.LANE_W;
  const cx = VIEW.LANE_X[0];
  const heightFrac = Math.max(0, Math.min(1, stack.y / STACK.SPAWN_Y));
  const half = Math.max(4, (w * 0.8 * (1 - 0.4 * heightFrac)) / 2);
  const len = Math.min(18, half * 0.6);
  const y = groundY - 2;
  ctx.save();
  ctx.globalAlpha = 0.9 - 0.55 * heightFrac;
  ctx.strokeStyle = PALETTE.INK;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const side of [-1, 1]) { ctx.moveTo(cx + side * half, y); ctx.lineTo(cx + side * (half - len), y); }
  ctx.stroke();
  ctx.restore();
}
