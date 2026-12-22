// 1막/토코톤 건물 생성 — 진행도 p 기반 층수·재질 분포, 챕터 테마.

import type { Floor, GameState, GuestId, Material, StackVary, Theme } from './types';
import { makeFloor, makeStack, makeWeldFloor } from './building';
import { rand, rngNext } from './rng';
import { spawnBolt } from './act2';
import { spawnTopY } from './camera';
import { boltRateAdd, extraFloors, vaultHpAdd, vaultRateMul } from './perks';
import { ACT1, ACT2, ARCADE_HAZARD, ARCADE_VARY, CAMERA, GIMMICK, GUEST, MAT_HP, SIGHT, TOUR, STAGE, VAULT, VIEW, WELD } from '../config';

/** p 구간 선형 보간으로 재질 분포 [weak, mid, hard] */
export function matDist(p: number): [number, number, number] {
  const t = Math.min(Math.max(p, 0), 1);
  const rows = ACT1.MAT_DIST;
  for (let i = 1; i < rows.length; i++) {
    if (t <= rows[i][0]) {
      const [p0, w0, m0, h0] = rows[i - 1];
      const [p1, w1, m1, h1] = rows[i];
      const k = p1 === p0 ? 0 : (t - p0) / (p1 - p0);
      return [w0 + (w1 - w0) * k, m0 + (m1 - m0) * k, h0 + (h1 - h0) * k];
    }
  }
  const last = rows[rows.length - 1];
  return [last[1], last[2], last[3]];
}

/** 현재 p의 챕터 index (0~3) */
export function chapterOf(p: number): number {
  let c = 0;
  for (const b of ACT1.CHAPTER_BOUNDS) if (p >= b) c += 1;
  return Math.min(c, ACT1.CHAPTER_THEMES.length - 1);
}

export function chapterTheme(chapter: number): Theme {
  return ACT1.CHAPTER_THEMES[Math.min(chapter, ACT1.CHAPTER_THEMES.length - 1)];
}

const MATS: readonly Material[] = ['weak', 'mid', 'hard'];

/** 1막 일반 건물 스폰 (세그별 독립 재질 추첨 — 레인 선택이 최적화 요소가 되도록) */
export function spawnAct1Building(s: GameState): void {
  const pc = Math.min(s.p, 1);
  const floorCount = ACT1.FLOORS_MIN + Math.floor(ACT1.FLOORS_ADD * pc) + extraFloors(s); // 현장 조건 「야근」 +1층
  const dist = matDist(pc);
  const theme = chapterTheme(s.chapter);
  const floors: Floor[] = [];
  for (let i = 0; i < floorCount; i++) {
    // 층 재질 추첨 후 30% 확률로 재추첨(±1 단계 변형) — 세그먼트 분할이 없어진 뒤의 층 단위 변형
    // ★09-05 정합: 재추첨이 segs[0].hp만 갈아끼우고 f.mat은 base로 남겨 뒀다. 렌더는 mat으로
    // 타일을 고르므로(render/sprites.ts drawThemeDetail) 1막 층의 약 20%가 **보이는 등급 ≠ 실제 HP**
    // 였다 — 약해 보이는 층이 3대를 먹는다. makeFloor로 통째로 교체해 등급과 HP를 한 출처
    // (config MAT_HP)에서 함께 세운다. rand 호출 순서·횟수는 그대로라 시뮬 산술은 불변이다.
    const base = pickMat(s, dist);
    let f = makeFloor(base);
    if (rand(s) < 0.3) f = makeFloor(pickMat(s, dist));
    floors.push(f);
  }
  if (s.gimmick === 'glass') {
    for (let i = 0; i < floors.length; i += GIMMICK.GLASS_EVERY) {
      floors[i].mat = 'weak';
      floors[i].segs[0] = { hp: 1, maxHp: 1 };
    }
  }
  if (s.gimmick === 'weld') floors.forEach((_, i) => { floors[i] = makeWeldFloor(); });
  // 아케이드(기믹 없음)만: 변종 추첨은 층 재질 추첨 뒤(앞 난수 순서 그대로) · 생김 높이는 지시서처럼 화면 맨 위 바로 위.
  // 특별작전은 생김 높이 · 초속 그대로(STACK.SPAWN_Y · 궤도 직하 초속)
  const arcade = s.gimmick === 'none';
  const vary = arcade && s.drops >= ARCADE_VARY.CALM ? rollVary(s, pc) : undefined;
  // 성급한 건물은 「최하층을 HP1로 남겨 두면」 급락한다 — 맨 아래가 약재면 생기자마자 세기 시작하니 중재로 올린다(대본 「~」 건물도 맨 아래가 중 · 강이다)
  if (vary?.hasty && floors[0].mat === 'weak') floors[0] = makeFloor('mid');
  // 금고 층 — 읽기 전용 해시 하나로 나올지와 몇 층인지를 함께 정한다(맨 아래 빼고 · 위험물과 다른 소금)
  if (hazardOn(s) && floors.length >= 2) {
    const r = rngNext(s.rngState ^ Math.imul(s.drops + 1, 0x85ebca6b)).value;
    const rate = VAULT.RATE * vaultRateMul(s);
    if (r < rate) {
      const hp = MAT_HP.hard + VAULT.HP_ADD + vaultHpAdd(s);
      floors[1 + Math.floor((r / rate) * (floors.length - 1))] = { ...makeFloor('hard'), segs: [{ hp, maxHp: hp }], vault: true };
    }
  }
  if (hazardOn(s)) weldFloor(s, floors, pc);
  if (arcade && (s.mode === 'act1' || s.mode === 'tokoton') && s.drops > 0) hangGuest(s, floors, theme);
  const fall = s.gimmick === 'orbit' ? GIMMICK.ORBIT_SPAWN_VY : vary?.fast ? STAGE.FAST_SPAWN_VY : GIMMICK.DEFAULT_SPAWN_VY;
  s.stack = makeStack({ variant: 'building', theme, floors, vy: fall, y: arcade ? spawnTopY(s) : undefined });
  if (vary) s.stack.vary = vary;
}

/** 이 구역의 두 명물 가운데 하나(SIGHT.ALL 자리) — 도감에 하나만 있으면 없는 쪽, 아니면 읽기 전용 해시로 반반 */
function pickSight(s: GameState, ch: number): number {
  const twin = ch + SIGHT.BY_ZONE.length;
  const has = (i: number): boolean => ((s.sightSeen ?? 0) & (1 << i)) !== 0;
  if (has(ch) !== has(twin)) return has(ch) ? twin : ch;
  return rngNext(s.rngState ^ 0x27d4eb2f).value < 0.5 ? twin : ch;
}

/** 구역 명물 — 층은 난수 없이 정해져 있다 */
export function spawnSight(s: GameState): void {
  const ch = s.chapter;
  const mats = s.gimmick === 'tour' ? [...SIGHT.FLOORS[ch], ...SIGHT.FLOORS[ch].slice(0, TOUR.TALLER)] : SIGHT.FLOORS[ch];
  s.stack = makeStack({ variant: 'building', theme: chapterTheme(ch), floors: mats.map((m) => makeFloor(m)), vy: GIMMICK.DEFAULT_SPAWN_VY, y: spawnTopY(s) });
  s.stack.sight = SIGHT.ALL[s.gimmick === 'tour' ? ch : pickSight(s, ch)];
  s.sights = ch + 1;
  s.events.push({ kind: 'sight', n: 0, sight: s.stack.sight });
}

/** 용접한 층 — 금고와 같은 꼴(읽기 전용 해시 · 다른 소금). 현관 · 지붕 · 금고 층은 빼고 하나 */
function weldFloor(s: GameState, floors: Floor[], pc: number): void {
  const { ch, k } = zoneAt(pc);
  const h = rngNext(s.rngState ^ Math.imul(s.drops + 1, 0x165667b1));
  if (h.value >= lerp(WELD.RATE[ch], k)) return;
  const at = floors.map((_, i) => i).filter((i) => i > 0 && i < floors.length - 1 && !floors[i].vault);
  if (!at.length) return;
  floors[at[Math.floor(rngNext(h.state).value * at.length)]] = makeWeldFloor();
}

/** 딸려 온 것 — 읽기 전용 해시 하나로 나올지 · 무엇인지 · 몇 층인지를 정한다(금고 · 위험물과 다른 소금). 빈 벽이 있는 약재 층에만 */
function hangGuest(s: GameState, floors: Floor[], theme: Theme): void {
  const h = rngNext(s.rngState ^ Math.imul(s.drops + 1, 0x27d4eb2f));
  if (h.value >= GUEST.RATE) return;
  const at = floors.filter((f, i) => i > 0 && i < floors.length - 1 && f.mat === 'weak' && !f.vault);
  if (!at.length) return;
  const table: readonly (readonly [GuestId, number])[] = GUEST.BY[theme];
  let w = (h.value / GUEST.RATE) * table.reduce((n, [, k]) => n + k, 0);
  const id = (table.find(([, k]) => (w -= k) < 0) ?? table[0])[0];
  at[Math.floor(rngNext(h.state).value * at.length)].guest = id;
}

/** 구역 index와 구역 안 진행 k(0~1) — 변종 · 위험물 표가 [들머리, 끝]을 k로 잇는다 */
function zoneAt(pc: number): { ch: number; k: number } {
  const ch = chapterOf(pc);
  const lo = ch === 0 ? 0 : ACT1.CHAPTER_BOUNDS[ch - 1];
  const hi = ch < ACT1.CHAPTER_BOUNDS.length ? ACT1.CHAPTER_BOUNDS[ch] : 1;
  return { ch, k: Math.min(1, Math.max(0, (pc - lo) / (hi - lo))) };
}
const lerp = (x: readonly [number, number], k: number): number => x[0] + (x[1] - x[0]) * k;

/** 구역 위험물이 나오는 판 — 아케이드 1막(기믹 없음) · CALM 뒤 */
const hazardOn = (s: GameState): boolean => s.mode === 'act1' && s.gimmick === 'none' && s.drops >= ARCADE_VARY.CALM;

/** 구역 위험물 — 건물 사이 첫 틱에 한 번 뽑는다(s.hazDrops). 기와 · 번개 둘 중 하나가 다음 건물보다 먼저 온다.
 *  건물과 같이 내면 기와가 건물 몸통 안에 겹쳐 떨어졌다 — 타격이 건물보다 기와를 먼저 잡아 밑동을 못 베고 깔렸다(7판 나1).
 *  본 난수 줄은 읽기만 하고 안 돌린다: 위험물이 있든 없든 건물 · 변종 줄이 같은 차례로 나온다 */
export function spawnHazard(s: GameState): void {
  if (!hazardOn(s) || s.hazDrops === s.drops) return;
  s.hazDrops = s.drops;
  const { ch, k } = zoneAt(Math.min(s.p, 1));
  const r = rngNext(s.rngState ^ Math.imul(s.drops + 1, 0x9e3779b9)).value;
  const rock = lerp(ARCADE_HAZARD.RATE[ch].rock, k);
  if (r < rock) {
    // 지시서 「R2」 걸음과 같은 간격 · 배율 — 공중에서 베거나 가드로 받는다(1막엔 더미가 안 쌓인다)
    for (let i = 0; i < ARCADE_HAZARD.ROCKS; i++) {
      s.entities.push({ kind: 'rock', lane: 0, y: VIEW.H + i * STAGE.ROCK_SPACING, vy: 0, hp: ACT2.ROCK_HP, fall: STAGE.ROCK_FALL[1] });
    }
    s.events.push({ kind: 'boltCue', lane: 0 });
  } else if (r < rock + lerp(ARCADE_HAZARD.RATE[ch].bolt, k) + boltRateAdd(s)) {
    const n = k >= ARCADE_HAZARD.BOLT2_FROM ? 2 : 1;
    for (let i = 0; i < n; i++) spawnBolt(s, 0, i * STAGE.BOLT_STAGGER);
  }
}

/** 변종 추첨 — 난수 셋(빠름 · 성급 · 붙어 옴)을 늘 같은 수만큼 뽑는다. 확률은 구역 표 [들머리, 끝]을 구역 안 p로 잇는다 */
export function rollVary(s: GameState, pc: number): StackVary | undefined {
  const { ch, k } = zoneAt(pc);
  const r = ARCADE_VARY.RATE[ch];
  const at = (x: readonly [number, number]) => lerp(x, k);
  const fast = rand(s) < at(r.fast);
  const hasty = rand(s) < at(r.hasty);
  const joined = rand(s) < at(r.joined);
  return fast || hasty || joined ? { fast, hasty, hastyT: 0, joined, fall: 1 } : undefined;
}

function pickMat(s: GameState, dist: [number, number, number]): Material {
  const x = rand(s);
  if (x < dist[0]) return MATS[0];
  if (x < dist[0] + dist[1]) return MATS[1];
  return MATS[2];
}

/** 버터바 스폰 (이벤트 스테이지) — layers 겹. 30초 판이라 뛰는 손이 손해 보지 않게 카메라가 갈 수 있는 맨 위(발 − FALL_Y) 바로 밖에서 생긴다 */
export function spawnButterbar(s: GameState, layers: number): void {
  const floors: Floor[] = [];
  for (let i = 0; i < layers; i++) floors.push(makeFloor('butter'));
  const y = spawnTopY(s) - Math.min(CAMERA.FALL_Y, Math.max(0, s.player.y));
  s.stack = makeStack({ variant: 'butterbar', theme: chapterTheme(s.chapter), floors, y });
}
