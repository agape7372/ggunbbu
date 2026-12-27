// 고친 버그 62건 → 속성 시험(2026-11-29 · 재료 tmp/x100/bugs.md · 「지금까지 고친 모든 버그를 속성 테스트로」).
// 실행: npx vitest run tests/props-bugs.test.ts (10초 안) · 큰 표본: FUZZ_BIG=1 npx vitest run tests/props-bugs.test.ts
// 등급: 증명 = 전수 · 속성 = 무작위 표본 · 정적 = 소스 전수 스캔(tests/invariants-static.test.mjs 「고친 버그 → 정적 속성」)
//       남의 몫 = 다른 담당 파일 · 불가 = DOM · 실기기라 속성으로 못 씀(나누는 법을 적음) · 새 반례 = it.fails로 둔 지금 깨지는 속성
// 「사례 덮음」 = 그 버그의 기존 사례 시험을 속성이 통째로 포함한다(사례 시험은 지우지 않았다)
//
// | 번호 | 시험 이름(앞머리) | 등급 |
// | C01 | C02 · C01 · C04 속성 · C01 속성(60회) | 속성(80판 × 1500틱 · 60회) |
// | C02 | C02 · C01 · C04 속성 · 새 반례 C02-n1 · C02-n2 | 속성(80판) + 새 반례 2 |
// | C03 | C03 속성(무기 31 × 박자 × 위상) | 속성(124회) · 사례 덮음(jump.test.ts 위상) |
// | C04 | C02 · C01 · C04 속성(높이와 pose) | 속성(80판) |
// | C05 | C05 속성 · 새 반례 C05-n3 · C05-n4 | 속성(80판) + 새 반례 2 |
// | C06 | C06 속성(2막 화산탄 판) | 속성(80판) |
// | C07 | C07 속성(3바퀴 · 경계 히트스톱) | 속성(6판 × 21600틱) |
// | C08 | C08 속성(히트스톱 중 한 번) · C16 · C17 · C08 · C19 속성(가드 셈) | 속성(80회 · 80판) |
// | C09 | C09 속성(올려베기 층 수) | 속성(400회) · 사례 덮음 |
// | C10 | C10 속성(등급 HP = 최대 HP) | 속성(80판) · 사례 덮음(이미 속성) |
// | C11 | — | 남의 몫(inv-core) |
// | C12 | — | 남의 몫(inv-core) |
// | C13 | — | 남의 몫(inv-core) |
// | C14 | — | 남의 몫(inv-core) |
// | C15 | — | 불가: scenes.ts teachDue(지역 변수 · 화면 키 얼굴) — 「pose · 직전 pose · 목숨 잃음 → 가르침 띄울 틱」을 ui/의 순수 함수로 빼야 함 |
// | C16 | C16 · C17 · C08 · C19 속성(종 · 좌판이 다친 틱 = tally 증가) | 속성(80판) |
// | C17 | C16 · C17 · C08 · C19 속성(막대 = 보고서 done) · C17 증명(13판 × 난이도 전수) | 속성(80판) + 증명(전수 39) · 사례 덮음(1-1 A) |
// | C18 | C18 속성(rngSkip) · C18 속성(HQ 연습 = 본판) | 속성(2000회 · 12판) · 사례 덮음(I) |
// | C19 | C16 · C17 · C08 · C19 속성(예고는 낙하당 한 번) | 속성(80판) |
// | C20 | C20 속성(급락 한 번 · ×2 이하) | 속성(80판) · 사례 덮음 |
// | C21 | C21 속성(연타만 하면 땅에 닿는다) | 속성(무기 31 × 박자 9) |
// | C22 | C22 속성(쥐고만 있기) | 속성(30판) |
// | C23 | C23 속성(사거리 = reachOf) · C23 정적(attackRange 호출) | 속성(3000회) + 정적 |
// | C24 | C24 속성(scatter 본문을 소스에서 떼어 돌림) | 속성(200회 × 200번) |
// | C25 | C25 증명(대포 3문) | 증명(전수 3) + 정적 |
// | C26 | C26 속성(60 · 120 · 144Hz) | 속성(30회) |
// | C27 | C27 속성(같은 칸 다시 치면 붓판 그대로) | 속성(40회 × 300타) |
// | C28 | C28 속성(진동 칸) | 속성(2000회) · 사례 덮음 |
// | C29 | C29 속성(판 밖 프레임) | 속성(300회 × 600프레임) · 사례 덮음 |
// | C30 | — | 남의 몫(inv-meta) |
// | C31 | — | 불가: main.ts 프레임 고리(rAF · 캔버스) — `ticked || canvasCleared` 판정을 「틱 돎 · 크기 바뀜 · dpr 바뀜 → 그릴지」 순수 함수로 빼야 함 |
// | A01 | A01 · A02 속성(숨은 동안 resume 0) | 속성(25회 × 80조작) |
// | A02 | A01 · A02 속성(스케줄러 하나 · 예약 시각 안 되감김) | 속성(25회 × 80조작) · 「장면당 곡 하나」는 불가(scenes.ts bgm 고르기) |
// | M01 | M01 속성(시계를 오가도 하루 몫) | 속성(200회 × 60시계) · 사례 덮음(왕복 3 · 10) |
// | M02 | — | 남의 몫(inv-meta) |
// | M03 | — | 남의 몫(inv-meta) |
// | M04 | — | 남의 몫(inv-meta) |
// | M05 | — | 남의 몫(inv-meta) |
// | M06 | M06(정적: 인라인 변수 상대 url 0 · 현장 테마 그림) | 증명(정적 전수) |
// | M07 | M07 증명(날짜 × 구역 광고 미션 0) · M07 속성(기록 밖 판 자막) | 증명(365일 × 4) + 속성(300회) · runExempt 기록 쓰기는 불가(scenes.ts 1366 근처 DOM 흐름) |
// | P01 | — | 남의 몫(inv-meta) |
// | P02 | — | 남의 몫(inv-meta) |
// | P03 | — | 남의 몫(inv-meta) |
// | P04 | — | 남의 몫(inv-meta) |
// | P05 | — | 남의 몫(inv-meta) |
// | U01 | U01 속성(거른 배치 · 논리 좌표) + 정적(#stage flex none) | 속성(2000회) · 실제 뷰포트 px는 DOM |
// | U02 | — | 불가: overlay.ts · rewardFx.ts syncBehind(inert · 포커스 · 350ms 탭 막기) — 「열린 창 스택 → 막을 요소 · 풀 요소」를 순수 함수로 빼야 함 |
// | U03 | U03 속성(얼굴 = 판정 · 조용 시간) | 속성(500회 × 200표본) |
// | U04 | — | 불가: scenes.ts 1060 결제 준비 완료 뒤 다시 그리기 — 「화면 · 창 열림 · 보상 연출 → 다시 그릴지」를 순수 함수로 빼야 함 |
// | U05 | — | 불가: 도트판 기둥 높이가 CSS 행 · 내용으로 정해짐 — maskEditor.css 기둥 값을 상수 표로 두고 합 ≤ 무대 − 16을 재야 함 |
// | U06 | U06(정적: data-el 정의 하나) | 증명(정적 전수) |
// | U07 | U07 증명(전수 16) | 증명(전수 16) · 사례 덮음(input.test.ts) |
// | U08 | U08 속성(brushNum) · 새 반례 U08-n5 | 속성(2000회) + 새 반례 1 |
// | U09 | — | 불가: 화면비별 bbox · 겹침 · 넘침은 브라우저 레이아웃(캡처 스크립트 몫) |
// | U10 | — | 불가: 노랑 요소 수 · 실측 터치 칸은 DOM 계산 스타일(캡처 스크립트 몫) |
// | U11 | U11(정적: 13.5px 하한) · 새 반례 U11-n6 | 증명(정적 전수) + 새 반례 1 |
// | U12 | U12(정적: 금칙어 · 이름 겹침) | 증명(정적 전수) |
// | B01 | tests/font-glyphs.test.mjs(이미 전수) | 증명(정적 전수, 기존) |
// | B02 | B02 속성(.env 조합 · 셸) | 속성(60회) · 사례 덮음 |
// | B03 | B03 속성(지문) | 속성(20회) |
// | B04 | B04(정적: 매니페스트 키 소비처) · tests/image-assets.test.mjs | 증명(정적 전수) |
// | B05 | — | 불가: 처리방침 문서 대 실제 통신은 에뮬 통신량 실측 |
import { describe, expect, it, vi } from 'vitest';
import { makeState, advance, grantMercyLife, enterBonus } from '../src/core/sim';
import { enterAct2Phase } from '../src/core/act2';
import { makeFloor, makeStack } from '../src/core/building';
import { startStage, stageSeed, stageScript } from '../src/core/stage';
import { STAGES } from '../src/core/stages';
import { tryHitStack } from '../src/core/combat';
import { reachOf, vaultHpAdd } from '../src/core/perks';
import { rngNext, rngSkip } from '../src/core/rng';
import { spawnCueCd } from '../src/core/landmark';
import { EMPTY_INPUT, type FallingStack, type GameState, type InputFrame, type JuiceEvent, type StageDiff, type WazaId, type WeaponId } from '../src/core/types';
import { MAT_HP, PLAYER, SPECIAL, STACK, STAGE, TICK, TOKOTON, VAULT, VIEW, WAZA_GAUGE, WEAPON, WELD } from '../src/config';
import { stageBar, stageSteps, workTotal } from '../src/ui/stageLogic';
import { STAGE_MODE } from '../src/content/stages';
import { claimAttend, claimWage, coffeeReady, WAGE_STEPS } from '../src/meta/progress';
import { AD_ORBIT_DAILY, adOrbitLeft, EXCHANGE_DAILY, exchangeDust, noteAdOrbit } from '../src/meta/economy';
import { ensureDaily, kstDateKey, pickDailyIds, TRACK_BY_ID } from '../src/meta/missions';
import { createRunCaps } from '../src/ui/runCaps';
import { CAPTIONS } from '../src/content';
import { forAll, type Gen } from './prop';
// @ts-ignore node 타입 패키지가 없다(layout.test.ts 와 같은 길)
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
// @ts-ignore node 타입 패키지가 없다
import { tmpdir } from 'node:os';
// @ts-ignore node 타입 패키지가 없다
import { join, resolve } from 'node:path';
// @ts-ignore node 타입 패키지가 없다
import { pathToFileURL } from 'node:url';
import { KEY_ACTIONS, KEY_SIZE, ZONE, keysOverlap, resolveLayout, sanitizeLayout } from '../src/input/layout';
import { spaceToFocused } from '../src/input/input';
import { gateStep, KEY_QUIET_MS, newGate, REVIVE_HOLD_MS, REVIVE_QUIET_MS } from '../src/ui/resultLogic';
import { brushNum } from '../src/ui/html';
import { createAdaptiveDpr } from '../src/render/adaptiveDpr';
import { vibrationSteps } from '../src/platform/native';
import { BOSS, COMBO_MARK, PERK_RUN, SCORE } from '../src/config';
import { gen } from './prop';

// 렌더러 이벤트 소비(C27)는 진동 · 캔버스 연출을 부르지 않게 — tests/renderer-feel.test.ts와 같은 가짜
vi.mock('../src/platform/native', async (orig) => ({ ...await orig<typeof import('../src/platform/native')>(), vibrate: vi.fn() }));
vi.mock('../src/render/effects', async (orig) => ({ ...await orig<typeof import('../src/render/effects')>(), spawnBossBreak: vi.fn(), spawnStackShatter: vi.fn() }));
vi.mock('../src/render/screenfx', async (orig) => ({ ...await orig<typeof import('../src/render/screenfx')>(), startCaption: vi.fn() }));
const { comboMarkView, consumeEvents } = await import('../src/render/renderer');
/** 틱을 되감아 연출 상태를 비운다(renderer-feel rewind와 같다) */
function rewindMark(): void {
  const s = makeState();
  s.stack = null;
  s.events = [];
  s.tick = 1; consumeEvents(s);
  s.tick = 0; consumeEvents(s);
}
/** .mjs 스크립트(타입 없음)는 파일 URL로 부른다 */
const mjs = (p: string): Promise<any> => import(/* @vite-ignore */ pathToFileURL(resolve(p)).href);
const { checkRelease, releaseEnv, TEST_PUBLISHER } = await mjs('scripts/check-release.mjs');
const { fileFingerprint } = await mjs('scripts/lib/offline-shell.mjs');
/** dir 아래 .ts 파일 전부 */
function srcFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n: string) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? srcFiles(p) : p.endsWith('.ts') ? [p] : [];
  });
}

declare const process: { env: Record<string, string | undefined> };
const BIG = !!process.env.FUZZ_BIG;
if (BIG) vi.setConfig({ testTimeout: 300_000 }); // 큰 표본은 한 시험이 5초를 넘는다
const WEAPONS = Object.keys(WEAPON) as WeaponId[];
const HOLD = WEAPONS.filter((w) => WEAPON[w].holdRepeat);
const WAZAS: WazaId[] = ['tenchi', 'ageba', 'mukjul', 'dalmuri', 'nakgwan', 'baram'];
const ATTACK_TOTAL = PLAYER.ATTACK_PRE + PLAYER.ATTACK_ACTIVE + PLAYER.ATTACK_POST;
const PULL_MAX = Math.max(0, ...WEAPONS.map((w) => WEAPON[w].holdPull ?? 0));

// ── 판 고르기 · 손 ─────────────────────────────────────────────

type Kind = 'act1' | 'tokoton' | 'act2' | 'stage' | 'bonus';
interface Scn { name: string; s: GameState }

function scenario(g: Gen, kind: Kind = g.pick(['act1', 'act1', 'tokoton', 'act2', 'stage', 'stage', 'bonus'] as const), opt: { stages?: typeof STAGES } = {}): Scn {
  const weapon = g.pick(WEAPONS);
  const waza = g.pick(WAZAS);
  if (kind === 'stage') {
    const d = g.pick(opt.stages ?? STAGES);
    const diff = g.int(3) as StageDiff;
    const s = makeState({ seed: stageSeed(d.id) });
    startStage(s, { id: d.id, diff, weapon, waza });
    return { name: `stage ${d.id}/${diff} ${weapon} ${waza}`, s };
  }
  const s = makeState({ seed: g.int(1e9) + 1, mode: kind === 'tokoton' ? 'tokoton' : 'act1' });
  s.weapon = weapon;
  s.waza = waza;
  if (kind === 'act2') {
    const ph = g.pick(['cathedral', 'tower', 'bolt', 'rock', 'moon'] as const);
    enterAct2Phase(s, ph);
    return { name: `act2 ${ph} ${weapon} ${waza}`, s };
  }
  if (kind === 'bonus') { enterBonus(s, 1 + g.int(4)); return { name: `bonus ${weapon}`, s }; }
  if (kind === 'act1') {
    s.perk = { picked: [], seen: [], offer: null };
    s.score = g.int(3) * 40000; // 1~3구역 속도
  }
  return { name: `${kind} ${weapon} ${waza} p${s.score}`, s };
}

/** 무작위 손 — 박자 탭 · 쥐기 · 점프 · 가드 쥐기 · 필살을 섞는다 */
function hand(g: Gen): () => InputFrame {
  const tap = 5 + g.int(9);
  const jumpP = g.pick([0, 0.01, 0.05]);
  const guardP = g.pick([0, 0.02, 0.08]);
  const specP = g.pick([0, 0.004, 0.03]);
  const holdy = g.bool(0.35);
  let guardLeft = 0;
  let held = false;
  let k = g.int(tap);
  return () => {
    k += 1;
    const attack = k % tap === 0 || g.bool(0.03);
    if (guardLeft > 0) guardLeft -= 1;
    else if (g.bool(guardP)) guardLeft = 4 + g.int(60);
    held = attack || (holdy && held && g.bool(0.97));
    return { attack, jump: g.bool(jumpP), guard: guardLeft > 0, special: g.bool(specP), attackHeld: held };
  };
}

/** advance 앞 몸 · 건물 한 장(검사가 읽는 것만) */
interface Pre {
  tick: number; y: number; vy: number; pose: string; poseTick: number; hitstop: number; offer: boolean; over: boolean;
  stack: FallingStack | null; sy: number; svy: number; shp: number; bell: boolean; hitAt: number; lmPlay: boolean;
  lives: number; pinTick: number; gauge: number;
}
const hpOf = (st: FallingStack | null): number => (st ? st.floors.reduce((a, f) => a + f.segs[0].hp, 0) : 0);
function pre(s: GameState): Pre {
  const p = s.player;
  return {
    tick: s.tick, y: p.y, vy: p.vy, pose: p.pose, poseTick: p.poseTick, hitstop: s.hitstop, offer: !!s.perk?.offer, over: !!s.over,
    stack: s.stack, sy: s.stack?.y ?? 0, svy: s.stack?.vy ?? 0, shp: hpOf(s.stack), bell: s.stack?.floors[0]?.mat === 'bell',
    hitAt: s.hitAt, lmPlay: s.lm?.st === 'play', lives: s.lives, pinTick: p.pinTick, gauge: s.wazaGauge,
  };
}
const hangAt = (s: GameState, tick: number, hitAt: number): boolean =>
  !s.lm && s.player.attackFromAir && tick - hitAt <= PLAYER.AIR_HANG_TICKS;

type Check = (b: Pre, s: GameState, f: InputFrame, ev: readonly JuiceEvent[]) => string | void;
/** 검사가 이 값을 내면 그 판은 거기서 접는다(전제 밖 — 따로 든 새 반례 몫) */
const STOP = '\u0000';
const DRIVEN = { ticks: 0, stops: 0, runs: 0 };

/** 판 하나를 무작위 손으로 돌리며 검사를 매 틱 부른다. 게임오버면 일으켜 세운다(그것도 전이다) */
function drive(sc: Scn, g: Gen, ticks: number, checks: Check[], opt: { mercy?: boolean; hitstopKick?: number } = {}): string | void {
  DRIVEN.runs += 1;
  const s = sc.s;
  const press = hand(g);
  let revives = 0;
  for (let i = 0; i < ticks; i++) {
    if (s.over === 'cleared') return;
    if (s.over === 'gameover') {
      if (opt.mercy === false || revives++ > 20) return;
      grantMercyLife(s);
    }
    if (opt.hitstopKick && g.bool(opt.hitstopKick) && s.hitstop === 0) s.hitstop = 1 + g.int(8);
    const f = press();
    const b = pre(s);
    advance(s, f); DRIVEN.ticks += 1;
    for (const c of checks) {
      const why = c(b, s, f, s.events);
      if (why === STOP) { DRIVEN.stops += 1; return; }
      if (why) return `${sc.name} 틱 ${s.tick}: ${why}`;
    }
    s.events.length = 0;
  }
}

const RUNS = BIG ? 400 : 80;
const TICKS = BIG ? 6000 : 1500;

// ── 묶음 2 · 몸과 밑면 기하(C01 · C02 · C04 · C21) ───────────────
// 그냥 뛰면 밑면에 막힌다 · 공중에서 벤 건물엔 AIR_HANG_TICKS 동안 매달려 오른다 · 쥔 채 갈기는 holdPull만큼 끌어내린다
const stepped = (b: Pre): boolean => b.hitstop === 0 && !b.offer && !b.over;
const bodyUnderBottom: Check = (b, s, _f, ev) => {
  const p = s.player;
  if (!stepped(b)) return;
  const st = s.stack;
  if (!st || p.y <= 0) return;
  if (st.y <= PLAYER.H) return; // 밑면 밑에 설 자리가 없다 = 깔림 판정 영역(player.ts contactWithStack 머리 주석) — 좌표를 안 건드리는 계약
  if (p.pose === 'special' || p.pose === 'pinned' || p.pose === 'dead' || b.pose === 'special') return;
  const pull = ev.some((e) => 'grind' in e && e.grind) ? PULL_MAX : 0;
  const over = p.y + PLAYER.H - st.y;
  if (over > pull + 0.5) return `몸 윗면이 밑면보다 ${over.toFixed(1)}px 위(건물 속) · pose ${p.pose} y ${p.y.toFixed(1)} 밑면 ${st.y.toFixed(1)}`;
};
const ySpeedLimit: Check = (b, s, _f, ev) => {
  const p = s.player;
  if (b.hitstop > 0 || b.offer || b.over) return;
  const kick = ev.some((e) => e.kind === 'jump') ? PLAYER.JUMP_V0 : 0; // 뛴 틱은 초속이 그 틱 안에서 깎일 수 있다(머리 박음)
  const v = Math.max(kick, Math.abs(b.vy), Math.abs(p.vy), Math.abs(b.svy), Math.abs(s.stack?.vy ?? 0));
  const lim = v * TICK + PLAYER.AIR_HANG_GAP + PULL_MAX + 1;
  const d = Math.abs(p.y - b.y);
  if (d > lim) return `한 틱 y 변화 ${d.toFixed(1)} > 한도 ${lim.toFixed(1)}(순간이동) · ${b.pose}→${p.pose}`;
};
const noFollowUp: Check = (b, s) => {
  const p = s.player;
  if (b.hitstop > 0 || b.offer || b.over || b.y <= 0) return;
  if (hangAt(s, s.tick, b.hitAt) || hangAt(s, s.tick, s.hitAt)) return; // 매달림
  const up = p.y - b.y - Math.max(0, b.vy) * TICK;
  if (up > 0.5) return `제 속도 밖으로 ${up.toFixed(1)}px 솟음(밑면 따라 오름) · vy ${b.vy.toFixed(0)} ${b.pose}→${p.pose}`;
};
const poseMatchesHeight: Check = (b, s) => {
  if (b.hitstop > 0 || b.offer || b.over) return;
  const p = s.player;
  if ((p.pose === 'idle' || p.pose === 'guardG') && p.y > 0) return `공중(y ${p.y.toFixed(1)})인데 pose ${p.pose}(${b.pose}에서)`;
  if ((p.pose === 'jump' || p.pose === 'guardA') && p.y <= 0) return `땅인데 pose ${p.pose}`;
};

/** 새 건물이 공중 몸 밑(몸 속)에 생겼다 — 새 반례 n1(명물 판 셋)의 전제 · 머리 높이 밑(깔림 영역)에 있는 밑면 속으로 뛰어올랐다 — n2의 전제.
 *  기하 속성은 거기서 그 판을 접는다(두 반례는 아래 it.fails가 따로 든다) */
const spawnedUnderBody: Check = (b, s) => {
  const st = s.stack;
  if (!st || s.player.y <= 0 || s.player.y + PLAYER.H <= st.y) return;
  if (st !== b.stack) return STOP;
  if (b.sy <= PLAYER.H && b.y + PLAYER.H > b.sy) return STOP;
};

describe('묶음 2 몸과 밑면 기하', () => {
  it('새 반례 C02-n1 속성(명물 판 1-B · 2-B · 4-B × 난이도 셋): 종 · 좌판 · 짐이 뛰어오른 몸 밑에 생겨도 몸이 그것을 뚫고 순간이동하지 않는다', () => {
    // 최소 재현: 짐이 없을 때 계속 뛰기만 한다. 4-B 정규 틱 154 — 몸 530 · 짐 밑면 369(꼭대기 505) → 다음 틱 몸 324(206px 아래)
    // 원인 추정: landmark.ts stepCrane(짐 y = C.LOWER_TOP - stackH) · stepBell(종 y = 탑 밑면 - 한 층) · 바람탑 좌판이 몸 높이를 안 보고 생기고,
    // player.ts contactWithStack ②가 몸이 건물 위에 있어도 밑면 밑으로 붙인다(p.y = headroom)
    const ids = ['1-B', '2-B', '4-B'];
    forAll(9, (_g, i) => {
      const id = ids[i % 3];
      const diff = Math.floor(i / 3) as StageDiff;
      const s = makeState({ seed: stageSeed(id) });
      startStage(s, { id, diff, weapon: 'sword', waza: 'tenchi' });
      s.lives = 99;
      for (let t = 0; t < 3000 && !s.over; t++) {
        const b = pre(s);
        advance(s, { ...EMPTY_INPUT, jump: s.player.y <= 0 && t % 3 === 0, attack: t % 7 === 0, guard: !!s.stack && s.player.y <= 0 && s.stack.y < 120 });
        const why = ySpeedLimit(b, s, EMPTY_INPUT, s.events) ?? bodyUnderBottom(b, s, EMPTY_INPUT, s.events);
        s.events.length = 0;
        if (why) return `${id}/${diff} 틱 ${s.tick}: ${why}`;
      }
    }, 200);
  });

  it('새 반례 C02-n2 속성(40회): 머리 높이 밑에서 떠오르는 밑면(깔림 탈출 직후) 속으로 뛰어도 몸이 건물 속에 들어갔다가 순간이동하지 않는다', () => {
    // 최소 재현(act1 망치 · 씨앗 965643261 틱 4952~4960): 깔림 Z 탈출로 밑면 13.7이 820px/s로 뜨는 동안 점프 →
    // 틱 4959 몸 87.7 · 밑면 63.4(몸이 건물 속 79px) → 4960 몸 8.4(79px 순간이동 · headBonk). 76px 버그(C02)와 같은 꼴
    // 원인 추정: player.ts contactWithStack ①의 `headroom > 0` — 밑면이 머리 높이 밑인 동안엔 올라가는 몸을 안 막아 몸이 밑면을 지나친다
    forAll(40, (g) => {
      const s = makeState({ seed: g.int(1e9) });
      s.weapon = g.pick(WEAPONS);
      s.stackSpawnCd = 1e9;
      s.player.invulnTicks = 60;
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('hard'), makeFloor('hard')], y: 1 + g.int(PLAYER.H - 2), vy: 500 + g.int(400) });
      for (let i = g.int(4); i > 0; i--) advance(s, EMPTY_INPUT);
      for (let t = 0; t < 40; t++) {
        const b = pre(s);
        advance(s, { ...EMPTY_INPUT, jump: t === 0, attack: g.bool(0.2) });
        const why = ySpeedLimit(b, s, EMPTY_INPUT, s.events) ?? bodyUnderBottom(b, s, EMPTY_INPUT, s.events);
        s.events.length = 0;
        if (why) return why;
      }
    }, 204);
  });

  it(`C02 · C01 · C04 속성(${RUNS}판 × ${TICKS}틱): 몸 윗면 ≤ 밑면 · 한 틱 y 변화 ≤ 속도 한도 · 매달림 밖에선 밑면 따라 안 오름 · 높이와 pose가 맞다`, () => {
    forAll(RUNS, (g) => {
      const sc = scenario(g);
      // 공중 가드 깨짐(C04)이 자주 나도록 가드 게이지를 깎아 둔다
      if (g.bool(0.5)) sc.s.guardGauge = 10 + g.int(30);
      return drive(sc, g, TICKS, [spawnedUnderBody, bodyUnderBottom, ySpeedLimit, noFollowUp, poseMatchesHeight]);
    }, 201);
  });

  it('C01 속성(60회): 머리 위 밑면이 정점보다 높으면 점프는 정점까지 간다(13px 홉 없음)', () => {
    const s0 = makeState();
    s0.stackSpawnCd = 1e9;
    advance(s0, { ...EMPTY_INPUT, jump: true });
    let apex = 0;
    for (let i = 0; i < 400 && (s0.player.y > 0 || i < 2); i++) { advance(s0, EMPTY_INPUT); apex = Math.max(apex, s0.player.y); }
    forAll(60, (g) => {
      const s = makeState({ seed: g.int(1e9) });
      s.stackSpawnCd = 1e9;
      // 정점 + 머리보다 높은 밑면: 멈춰 있거나 위로 도망가거나 천천히 내려온다(끝까지 정점 위)
      const vy = g.pick([0, 0, 200 + g.int(400), -(g.int(30))]);
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [makeFloor('hard'), makeFloor('hard')], y: apex + PLAYER.H + 40 + g.int(300), vy });
      if (vy === 0) s.stack.resting = true;
      if (!s.stack.resting) for (let i = g.int(20); i > 0; i--) advance(s, EMPTY_INPUT); // 멈춘(resting) 건물 밑 땅은 깔림 자리 — 바로 뛴다
      advance(s, { ...EMPTY_INPUT, jump: true });
      let top = 0;
      let lowBottom = Infinity;
      for (let i = 0; i < 400 && s.player.y > 0; i++) {
        advance(s, EMPTY_INPUT);
        top = Math.max(top, s.player.y);
        lowBottom = Math.min(lowBottom, s.stack?.y ?? Infinity);
      }
      if (lowBottom < apex + PLAYER.H) return; // 밑면이 정점 밑으로 내려왔다 — 이 회차는 전제 밖
      if (top < apex - 1) return `정점 ${apex.toFixed(1)}인데 ${top.toFixed(1)}까지만(밑면 ${lowBottom.toFixed(0)})`;
    }, 202);
  });

  it(`C21 속성(무기 ${WEAPONS.length} × 박자 전수 ${ATTACK_TOTAL}~14 × 씨앗): 땅에서 연타만 하면 건물은 결국 땅에 닿는다`, () => {
    forAll(WEAPONS.length * 9, (g, i) => {
      const weapon = WEAPONS[i % WEAPONS.length];
      const tap = ATTACK_TOTAL + Math.floor(i / WEAPONS.length);
      const s = makeState({ seed: g.int(1e9), mode: g.bool() ? 'act1' : 'tokoton' });
      s.weapon = weapon;
      s.lives = 99;
      s.score = g.int(3) * 40000;
      s.combo = g.pick([0, 50, 100, 300]); // 크레인 comboLift
      s.stackSpawnCd = 1e9;
      // 안 깨지는 높은 건물을 머리 위에 — 밑면 순변위만 본다
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: Array.from({ length: 4 }, () => ({ segs: [{ hp: 1e9, maxHp: 1e9 }], mat: 'hard' as const, h: VIEW.FLOOR_H })), y: 120 + g.int(200) });
      for (let t = 0; t < 3600; t++) {
        advance(s, { ...EMPTY_INPUT, attack: t % tap === 0, attackHeld: t % tap === 0 });
        const down = s.events.some((e) => e.kind === 'lifeLost' || e.kind === 'hatBreak' || e.kind === 'pinSave' || e.kind === 'hurt') || s.player.pose === 'pinned' || !!s.stack?.resting;
        s.events.length = 0;
        if (down) return;
      }
      return `${weapon} 박자 ${tap}: 1분 동안 연타로 건물을 띄워 버팀(밑면 ${s.stack?.y.toFixed(0)})`;
    }, 203);
  });
});

// ── 묶음 1 · 전이 직후 입력 격리(C05 · C08 · C03 · C22) ───────────
/** 이번 틱에 새로 휘두르기 시작했나(이어지는 휘두름은 poseTick이 오른다 · 반복 휘두름의 재시작도 센다) */
const swingStarted = (b: Pre, s: GameState): boolean =>
  stepped(b) && s.player.pose === 'attack' && s.player.poseTick === 0;

/** 새 누름 없이 일어난 행동 — 있으면 그 이름 */
function actionWithoutPress(b: Pre, s: GameState, ev: readonly JuiceEvent[]): string | void {
  if (swingStarted(b, s)) return '베기 시작';
  for (const e of ev) if (e.kind === 'jump' || e.kind === 'pinEscape' || e.kind === 'special') return e.kind;
  // 깔린 채 Z 실패(목숨 · 자비 바운스) — 시간초과(PIN_REPEAT_TICKS)와 갈라 본다
  if (b.pose === 'pinned' && s.player.pose !== 'pinned' && b.pinTick !== PLAYER.PIN_REPEAT_TICKS - 1 && ev.some((e) => e.kind === 'lifeLost')) return '깔린 채 Z(목숨)';
}

describe('묶음 1 전이 직후 입력 격리', () => {
  const K = 30;
  /** 전이 이름 — 깔림 풀림은 깔린 동안 누른 입력이 있어 따로 본다(n4) */
  const transition = (b: Pre, s: GameState): string => {
    const p = s.player.pose;
    if (b.pose !== 'pinned' && p === 'pinned') return '깔림 진입';
    if (b.offer && !s.perk?.offer) return '쪽지 닫힘';
    if (b.pose === 'pinned' && p !== 'pinned') return '깔림 풀림';
    return '';
  };
  type Group = 'base' | 'pinRelease' | 'mercy';
  const run = (want: Group) => (g: Gen): string | void => {
    const sc = scenario(g, g.pick(['act1', 'act1', 'tokoton', 'stage', 'act2'] as const));
    const s = sc.s;
    s.lives = want === 'mercy' ? 1 : 60;
    if (g.bool(0.5) && s.mode !== 'stage') s.weapon = g.pick(HOLD);
    const press = hand(g);
    let quiet = want === 'base' ? K : 0; // 새 판도 전이다 — 첫 K틱은 쥔 채 시작
    let held = true;
    let what = '새 판';
    for (let i = 0; i < TICKS; i++) {
      if (s.over === 'cleared') return;
      if (s.over === 'gameover') {
        if (want !== 'mercy') return;
        grantMercyLife(s);
        quiet = K; held = g.bool(); what = '게임오버 뒤 일어나기';
      }
      const b = pre(s);
      const f: InputFrame = quiet > 0 ? { ...EMPTY_INPUT, attackHeld: held } : press();
      advance(s, f);
      if (quiet > 0) {
        quiet -= 1;
        const bad = actionWithoutPress(b, s, s.events);
        if (bad) return `${sc.name} 틱 ${s.tick}: ${what} 뒤 새 누름 없이 「${bad}」(쥔 채 ${held})`;
      } else if (want !== 'mercy' && g.bool(0.5)) {
        const t = transition(b, s);
        // 깔림 진입은 절반을 「깔린 내내 누르지 않고 쥐고만 있기」로 — 풀린 뒤(시간초과)까지 이어 본다(착암기 엉킴 C05)
        const hold = t === '깔림 진입' && g.bool(0.5);
        if (t && (t === '깔림 풀림') === (want === 'pinRelease')) {
          quiet = hold ? PLAYER.PIN_REPEAT_TICKS + K : K; held = !!f.attackHeld || g.bool(0.3); what = hold ? '깔린 채 쥐고 버팀' : t;
        }
      }
      s.events.length = 0;
    }
  };

  it(`C05 속성(${RUNS}판): 새 판 · 깔림 진입(쥐고 버텨 풀릴 때까지 포함) · 쪽지 닫힘 뒤 새 누름 없는 ${K}틱엔 베기 · 점프 · 탈출 · 필살 · 깔린 채 Z가 저절로 안 난다(쥔 채라도)`, () => {
    forAll(RUNS, run('base'), 101);
  });

  it(`고친 반례 C05-n3 속성(${RUNS}판): 게임오버 뒤 일어나기(grantMercyLife)도 전이다 — 그 뒤 새 누름 없이 저절로 베지 않는다`, () => {
    // 고침 전 원인(sim.ts grantMercyLife에서 셋과 holdTick을 비워 고쳤다): sim.ts grantMercyLife가 bufAttack · bufJump · bufGuard · holdTick을 안 비운다(깔림 진입 onPlayerCrushed는 비운다)
    forAll(RUNS, run('mercy'), 102);
  });

  it(`고친 반례 C05-n4 속성(${RUNS}판): 깔림이 풀린 뒤(가드 · Z · 시간초과) 깔린 동안 누른 다른 입력이 저절로 나가지 않는다`, () => {
    // 반례: act2 baram 씨앗 1810039532 — 깔림 히트스톱 중 Z(버퍼 3, 히트스톱엔 안 깎임) → 가드 탈출 → 2틱 뒤 저절로 베기.
    //   act2 rock 씨앗 1810039550 — 돌더미 깔림 중 점프 → Z 탈출 → 저절로 점프.
    // 고침 전 원인(탈출 분기마다 셋 다 비워 고쳤다): sim.ts stepPinned · stepPinnedByRocks의 탈출 분기가 쓴 버퍼 하나만 비운다(깔림 진입 onPlayerCrushed는 셋 다 비운다)
    forAll(RUNS, run('pinRelease'), 106);
  });

  it(`C08 속성(${RUNS}회): 히트스톱 중 한 틱만 누른 필살 · 공격은 풀린 뒤 정확히 한 번 나가고 두 번은 안 나간다`, () => {
    forAll(RUNS, (g) => {
      const sc = scenario(g, g.pick(['act1', 'tokoton', 'stage'] as const));
      const s = sc.s;
      s.lives = 60;
      const press = hand(g);
      // 히트스톱이 걸린 틱을 찾는다(서서 · 떠서 · 깔려서 아무 자세)
      for (let i = 0; i < 4000 && !(s.hitstop > 1 && !s.over && s.player.pose !== 'dead'); i++) {
        if (s.over === 'gameover') grantMercyLife(s);
        if (s.over) return;
        advance(s, press());
        s.events.length = 0;
      }
      if (s.hitstop <= 1 || s.over) return;
      const key = g.pick(['special', 'attack'] as const);
      if (key === 'special') s.wazaGauge = WAZA_GAUGE.MAX;
      const poseAt = s.player.pose;
      const at = g.int(s.hitstop);
      let n = 0;
      for (let t = 0; t < 40 && !s.over; t++) {
        const b = pre(s);
        advance(s, { ...EMPTY_INPUT, [key]: t === at });
        if (key === 'special') n += s.events.filter((e) => e.kind === 'special').length;
        else if (swingStarted(b, s) || s.events.some((e) => e.kind === 'pinEscape' || (e.kind === 'lifeLost' && b.pose === 'pinned'))) n += 1;
        s.events.length = 0;
      }
      const must = key === 'special' ? poseAt !== 'special' : poseAt === 'idle' || poseAt === 'jump' || poseAt === 'pinned';
      if (n > 1) return `${sc.name}: 히트스톱 중 한 번 누른 ${key}가 ${n}번 나갔다`;
      if (must && n === 0) return `${sc.name}: 히트스톱 중 누른 ${key}가 사라졌다(자세 ${poseAt})`;
    }, 103);
  });

  it(`C03 속성(무기 ${WEAPONS.length} × 박자 ${ATTACK_TOTAL}~13 × 위상 · 씨앗): 땅에서 연타 중 누른 점프는 휘두름 한 번 안에 나간다`, () => {
    forAll(WEAPONS.length * 4, (g, i) => {
      const s = makeState({ seed: g.int(1e9) });
      s.weapon = WEAPONS[i % WEAPONS.length];
      s.stackSpawnCd = 1e9;
      const tap = ATTACK_TOTAL + g.int(8);
      const phase = g.int(tap);
      const warm = 3 * tap + phase;
      let jumpedAt = -1;
      for (let t = 0; t < warm + ATTACK_TOTAL + 4; t++) {
        const atk = t % tap === 0;
        advance(s, { ...EMPTY_INPUT, attack: atk, attackHeld: atk || (!!WEAPON[s.weapon].holdRepeat && g.bool(0.5)), jump: t === warm });
        if (s.events.some((e) => e.kind === 'jump')) { jumpedAt = t; break; }
        s.events.length = 0;
      }
      if (jumpedAt < 0) return `${s.weapon} 박자 ${tap} 위상 ${phase}: 연타 중 누른 점프가 안 나갔다`;
      if (s.player.vy < PLAYER.JUMP_V0 - PLAYER.GRAVITY * TICK - 1) return `점프 초속 ${s.player.vy}`;
    }, 104);
  });

  it(`C22 속성(쥐는 무기 ${HOLD.length} × 아케이드 · 지시서 13판 × 난이도): 공격만 쥐고 있으면 건물에 깔리고 판을 못 깬다`, () => {
    forAll(BIG ? 120 : 30, (g, i) => {
      const weapon = HOLD[i % HOLD.length];
      const stage = g.bool(0.5);
      const s = stage ? makeState({ seed: 0 }) : makeState({ seed: g.int(1e9), mode: g.bool() ? 'act1' : 'tokoton' });
      if (stage) {
        const d = g.pick(STAGES);
        s.rngState = stageSeed(d.id);
        startStage(s, { id: d.id, diff: g.int(3) as StageDiff, weapon, waza: 'tenchi' });
      } else { s.weapon = weapon; s.score = g.int(3) * 40000; }
      let down = 0;
      for (let t = 0; t < 3600 * 3 && !s.over; t++) {
        advance(s, { ...EMPTY_INPUT, attack: t === 0, attackHeld: true });
        if (s.events.some((e) => e.kind === 'lifeLost' || e.kind === 'hatBreak' || e.kind === 'pinSave')) down += 1;
        s.events.length = 0;
        if (!stage && down > 0) return;
      }
      if (s.over === 'cleared') return `${s.stage?.id}/${s.stage?.diff} ${weapon}: 쥐고만 있어서 판을 깼다`;
      if (!stage) return `${weapon}: 3분 쥐고만 있어도 안 깔렸다`;
    }, 105);
  });
});

// ── 묶음 4 · 집계 = 이벤트(C16 · C17 · C08 가드 셈 · C19) ─────────
describe('묶음 4 집계 = 이벤트', () => {
  /** 이번 틱에 이 건물이 다쳤나 — 같은 건물의 HP 합이 줄었거나, 사라지며 부숨 이벤트가 났다 */
  const damaged = (b: Pre, s: GameState, ev: readonly JuiceEvent[]): boolean =>
    !!b.stack && (s.stack === b.stack ? hpOf(s.stack) < b.shp : ev.some((e) => e.kind === 'stackDestroy'));
  const nonRest = (id: string, upto: number): number => stageScript(id).slice(0, upto).filter((x) => x.items[0].k !== 'rest').length;

  /** 판 하나를 지시서 판으로 돌리며 tally를 이벤트 · 개체에서 따로 센 값과 맞춘다 */
  const tallyChecks = (): Check[] => {
    let guardPrev = false;
    let presses = 0;
    let lastDone = 0;
    let cuePrev = 0;
    let cueOpen = false;
    return [
      // C08(가드 셈): tally.guardPress = 히트스톱 틱까지 포함한 모든 advance의 가드 새 누름 수
      (_b, s, f) => {
        if (f.guard && !guardPrev) presses += 1;
        guardPrev = f.guard;
        if (s.stage!.tally.guardPress !== presses) return `가드 새 누름 ${presses}번인데 tally.guardPress ${s.stage!.tally.guardPress}`;
      },
      // C16: 종 · 좌판이 다친 틱엔 tally가 는다(필살 · 층 무너짐 · 완파 포함)
      (b, s, _f, ev) => {
        const t = s.stage!.tally;
        if (!damaged(b, s, ev)) return;
        if (s.lm?.id === 'bell' && b.bell && !b.over && t.bellCuts === bellPrev) return `종이 다쳤는데(HP ${b.shp}→${hpOf(s.stack)}) bellCuts ${t.bellCuts} 그대로`;
        if (s.lm?.id === 'wind' && b.lmPlay && t.stallCuts === stallPrev) return `좌판이 다쳤는데(HP ${b.shp}→${hpOf(s.stack)}) stallCuts ${t.stallCuts} 그대로`;
      },
      (_b, s) => { bellPrev = s.stage!.tally.bellCuts; stallPrev = s.stage!.tally.stallCuts; },
      // C17: 막대 · 보고서가 읽는 done 하나 — 0 ≤ done ≤ total, 단조, 막대 글자 = total − done, 커서보다 앞서지 않는다
      (_b, s) => {
        const st = s.stage!;
        const { done, total } = stageSteps(s);
        if (done < lastDone) return `걸음 done이 ${lastDone}→${done}로 줄었다`;
        lastDone = done;
        if (st.phase !== 'script') return;
        if (done > total) return `done ${done} > total ${total}`;
        const flying = st.step > 0 && !!s.stack && stageScript(st.id)[st.step - 1].items[0].k !== 'rest';
        const cap = nonRest(st.id, st.step) - (flying ? 1 : 0);
        if (done > cap) return `떨어지는 중인 걸음까지 셌다: done ${done} > 치운 걸음 ${cap}(커서 ${st.step})`;
        const bar = stageBar(s);
        if (bar && bar.label !== `${STAGE_MODE.barLeft} ${total - done}`) return `막대 글자 「${bar.label}」 ≠ 남은 ${total - done}`;
      },
      // C19: 예고(spawnCueCd가 SPAWN_CUE_TICKS에 닿는 틱)는 낙하당 한 번, 예고 뒤엔 앉기 · 쓰러짐 전에 건물이 떨어진다
      (b, s) => {
        const cd = spawnCueCd(s);
        const edge = cd === STACK.SPAWN_CUE_TICKS && cuePrev !== STACK.SPAWN_CUE_TICKS;
        cuePrev = cd;
        if (s.stack && s.stack !== b.stack) cueOpen = false;
        if (edge) {
          if (cueOpen) return '건물 하나 떨어지기 전에 예고가 두 번';
          cueOpen = true;
        } else if (cueOpen && s.lm && s.lm.st !== 'play' && s.lm.st !== 'slam' && !s.stack) return `예고가 났는데 떨어지기 전에 명물이 ${s.lm.st}`;
      },
    ];
  };
  let bellPrev = 0;
  let stallPrev = 0;

  it(`C16 · C17 · C08 · C19 속성(${RUNS}판, 지시서 13판 × 난이도 × 무기 × 필살 × 손): tally = 따로 센 이벤트 · 개체 수, 막대와 보고서가 같은 done`, () => {
    forAll(RUNS, (g) => {
      const sc = scenario(g, 'stage', { stages: g.bool(0.6) ? STAGES.filter((d) => d.boss === 'bell' || d.boss === 'wind') : STAGES });
      sc.s.lives = 40;
      bellPrev = 0; stallPrev = 0;
      return drive(sc, g, BIG ? 12000 : 3000, tallyChecks(), { mercy: false, hitstopKick: 0.01 });
    }, 401);
  });

  it(`C17 속성(지시서 13판 × 난이도 셋 전수, 대본만 깨는 손): 대본을 다 치운 틱에 done = total, 그 전엔 total 미만`, () => {
    for (const d of STAGES) for (const diff of [0, 1, 2] as StageDiff[]) {
      const s = makeState({ seed: stageSeed(d.id) });
      startStage(s, { id: d.id, diff, weapon: 'sword', waza: 'tenchi' });
      s.lives = 99;
      for (let t = 0; t < 12000 && s.stage!.phase === 'script' && !s.over; t++) {
        advance(s, { ...EMPTY_INPUT, attack: t % 6 === 0, guard: !!s.stack && s.stack.y < 70 && t % 40 < 3 });
        s.events.length = 0;
        if (s.over === 'gameover') grantMercyLife(s);
        const { done, total } = stageSteps(s);
        if (s.stage!.phase === 'script') expect(done, `${d.id}/${diff}`).toBeLessThan(total + (s.stack ? 0 : 1));
      }
      if (s.stage!.phase !== 'script') expect(stageSteps(s).done, `${d.id}/${diff} 대본 끝`).toBe(workTotal(d.id) + (s.stage!.phase === 'done' && d.boss ? 1 : 0));
    }
  });
});

// ── 묶음 5 · 결정성(C07 · C18 · C20 · C26) ───────────────────────
describe('묶음 5 결정성', () => {
  it(`C18 속성(${BIG ? 20000 : 2000}회): rngSkip(s, n) = rngNext를 n번 돈 상태(아무 s · n 0~300)`, () => {
    forAll(BIG ? 20000 : 2000, (g) => {
      const s0 = (g.int(2 ** 32) - 2 ** 31) | 0;
      const n = g.int(301);
      let st = s0;
      for (let i = 0; i < n; i++) st = rngNext(st).state;
      if (rngSkip(s0, n) !== st) return `s ${s0} n ${n}: rngSkip ${rngSkip(s0, n)} ≠ ${st}`;
    }, 501);
  });

  it(`C18 속성(${BIG ? 60 : 12}판, HQ 난이도 × 무기 × 필살 × 손): 대본을 어떻게 치웠든 집행기는 연습(보스부터)과 같은 난수 자리에서 연다`, () => {
    const openAt = (diff: StageDiff, weapon: WeaponId, waza: WazaId, fromBoss: boolean, press: () => InputFrame): number | null => {
      const s = makeState({ seed: stageSeed('HQ') });
      startStage(s, { id: 'HQ', diff, weapon, waza, fromBoss });
      s.lives = 99;
      for (let t = 0; t < 30000; t++) {
        advance(s, press());
        s.events.length = 0;
        if (s.over === 'gameover') grantMercyLife(s);
        if (s.over) return null;
        if (s.stage!.phase === 'boss') return s.rngState;
      }
      return null;
    };
    let opened = 0;
    forAll(BIG ? 60 : 12, (g) => {
      const diff = g.int(3) as StageDiff;
      const weapon = g.pick(WEAPONS);
      const waza = g.pick(WAZAS);
      const want = openAt(diff, weapon, waza, true, () => EMPTY_INPUT);
      const press = hand(g);
      const k = g.int(4);
      // 손 넷: 무작위 · 필살 남발(게이지 채움) · 깔림 Z만 · 가드만 — 층을 지운 길이 달라도 같은 자리
      const got = openAt(diff, weapon, waza, false, () => {
        const f = press();
        return k === 1 ? { ...f, special: true } : k === 2 ? { ...EMPTY_INPUT, attack: f.attack } : k === 3 ? { ...EMPTY_INPUT, guard: f.guard, attack: f.attack } : f;
      });
      if (got === null) return; // 30000틱 안에 대본을 못 치움 — 표본 밖
      opened += 1;
      if (got !== want) return `HQ/${diff} ${weapon} ${waza} 손${k}: 집행기 난수 ${got} ≠ 연습 ${want}`;
    }, 502);
    expect(opened).toBeGreaterThan(0);
  });

  it(`C07 속성(${BIG ? 24 : 6}판 × 3바퀴, 경계 틱마다 히트스톱 · 필살 끼움): 끝까지 판에서 사이클 인덱스는 하나씩 오르고 사이클마다 버터바가 정확히 한 번`, () => {
    const C = TOKOTON.CHAPTER_CYCLE_TICKS;
    forAll(BIG ? 24 : 6, (g) => {
      const s = makeState({ seed: g.int(1e9) + 1, mode: 'tokoton' });
      s.weapon = g.pick(WEAPONS);
      s.waza = g.pick(WAZAS);
      s.lives = 999;
      const press = hand(g);
      let enters = 0;
      let cyc = 0;
      for (let t = 0; t < C * 3 + 400; t++) {
        const r = s.tick % C;
        if (s.hitstop === 0 && (r >= C - 6 || g.bool(0.01))) s.hitstop = 1 + g.int(8); // 경계를 히트스톱이 삼킨다
        if (r >= C - 20 && g.bool(0.2)) s.wazaGauge = WAZA_GAUGE.MAX;
        const was = s.mode;
        const hs0 = s.hitstop;
        const f = press();
        advance(s, r >= C - 20 ? { ...f, special: g.bool(0.3) } : f);
        s.events.length = 0;
        if (s.over === 'gameover') grantMercyLife(s);
        if (was !== 'bonus' && s.mode === 'bonus') enters += 1;
        if (s.tokotonCycle < cyc || s.tokotonCycle > cyc + 1) return `틱 ${s.tick}: 사이클 ${cyc}→${s.tokotonCycle}`;
        cyc = s.tokotonCycle;
        if (enters !== cyc) return `틱 ${s.tick}: 버터바 ${enters}번 · 사이클 ${cyc}`;
        if (hs0 === 0 && s.mode === 'tokoton' && !s.wazaRun && cyc !== Math.floor(s.tick / C)) return `틱 ${s.tick}: 사이클 ${cyc}가 ${Math.floor(s.tick / C)}번째를 놓쳤다`;
      }
      if (cyc < 3) return `3바퀴 돌았는데 사이클 ${cyc}`;
    }, 503);
  });

  it(`C20 속성(${RUNS}판, 지시서 13판 × 난이도 × 손): 한 건물의 급락은 한 번, 낙하 가속은 처음의 ×${STAGE.HASTY_FALL}를 안 넘는다`, () => {
    forAll(RUNS, (g) => {
      const sc = scenario(g, 'stage', { stages: STAGES.filter((d) => !d.boss) });
      sc.s.lives = 40;
      let cur: FallingStack | null = null;
      let g0 = 0;
      let drops0 = 0;
      return drive(sc, g, BIG ? 12000 : 3000, [
        (_b, s) => {
          const st = s.stage!;
          if (st.phase !== 'script' || !s.stack) return;
          if (s.stack !== cur) { cur = s.stack; g0 = st.fallG; drops0 = st.tally.hastyDrops; return; }
          if (st.tally.hastyDrops - drops0 > 1) return `건물 하나에 급락 ${st.tally.hastyDrops - drops0}번`;
          if (st.fallG > g0 * STAGE.HASTY_FALL + 1e-6) return `낙하 가속 ${st.fallG} > 처음 ${g0} × ${STAGE.HASTY_FALL}`;
        },
      ], { mercy: false });
    }, 504);
  });

  it('C26 속성(30회, 이펙트 종류 × 실제 시간 0.1~1.5초): 60 · 120 · 144Hz로 나눠 그려도 같은 실제 시간 뒤 남은 파티클이 같다', async () => {
    const fx = await import('../src/render/effects');
    // 그리기 호출 수 = 살아 있는 파티클 수의 대리 — 아무 메서드나 받는 가짜 ctx
    let calls = 0;
    const ctx: any = new Proxy(function () {}, {
      get: (_t, k) => (k === 'canvas' ? { width: VIEW.W, height: VIEW.H } : k === 'globalAlpha' || k === 'lineWidth' ? 1 : ctx),
      set: () => true,
      apply: () => { calls += 1; return ctx; },
    });
    const kinds = ['hit', 'bossHit', 'floorCollapse', 'stackDestroy', 'guardBounce', 'headBonk', 'hurt'];
    let now = 0;
    vi.stubGlobal('performance', { now: () => now });
    try {
      forAll(30, (g) => {
        const kind = g.pick(kinds);
        const x = 40 + g.int(300);
        const y = 200 + g.int(300);
        const T = 0.1 + g.int(15) / 10;
        const after = (hz: number): number => {
          fx.resetEffects();
          now = 1000;
          fx.tickEffects(); // 첫 프레임은 시계만 맞춘다
          fx.spawnHitParticles(kind, x, y, 24, 'wood');
          const n = Math.round(T * hz);
          for (let i = 0; i < n; i++) { now += 1000 / hz; fx.tickEffects(); }
          calls = 0;
          fx.drawEffects(ctx);
          return calls;
        };
        const [a, b2, c] = [after(60), after(120), after(144)];
        const tol = Math.max(6, a * 0.15);
        if (Math.abs(a - b2) > tol || Math.abs(a - c) > tol) return `${kind} ${T}초: 그리기 ${a}(60Hz) · ${b2}(120Hz) · ${c}(144Hz)`;
      }, 505);
    } finally { vi.unstubAllGlobals(); }
  });
});

// ── 묶음 7 · 하루 상한(M01 · M07) ─────────────────────────────────
describe('묶음 7 하루 상한', () => {
  const DAY = 86_400_000;
  const T0 = Date.UTC(2026, 0, 1, 3); // KST 정오
  /** 시계 열 — 하루씩 · 되돌리기(1~30일 왕복) · 앞으로 건너뛰기(1~60일, 월 · 해 경계) · 제자리 */
  const clock = (g: Gen, n: number): number[] => {
    const out: number[] = [];
    let d = g.int(400);
    for (let i = 0; i < n; i++) {
      const r = g.int(100);
      d = r < 40 ? d + 1 : r < 70 ? d - 1 - g.int(30) : r < 85 ? d + 1 + g.int(60) : d;
      out.push(T0 + d * DAY + g.int(DAY / 2));
    }
    return out;
  };

  it(`M01 속성(${BIG ? 2000 : 200}회 × 시계 60번): 시계를 어떻게 오가도 출근 · 커피 · 일당 · 오늘 작업 · 교환 · 광고 궤도 지급 수 ≤ 하루 몫 × 날짜가 새로 앞서간 횟수`, () => {
    forAll(BIG ? 2000 : 200, (g) => {
      const attend = { step: 0, key: '' };
      let coffeeKey = '';
      const wage = { key: '', got: 0 };
      let daily: ReturnType<typeof ensureDaily> | null = null;
      const ad = { key: '', n: 0 };
      const ex = { key: '', n: 0 };
      const inv = { dust: 1e9, orbit: 0 };
      const got = { attend: 0, coffee: 0, wage: 0, work: 0, ad: 0, ex: 0 };
      let maxKey = '';
      let ahead = 0;
      const seq = clock(g, 60);
      for (const ms of seq) {
        const key = kstDateKey(ms);
        if (key > maxKey) { maxKey = key; ahead += 1; }
        // 한 날에 할 수 있는 만큼 다 받는다(같은 날 여러 번 눌러 보기 포함)
        for (let k = 0; k < 3; k++) {
          if (claimAttend(attend, key)) got.attend += 1;
          if (coffeeReady(coffeeKey, key)) { coffeeKey = key; got.coffee += 1; } // scenes.ts takeCoffee 규칙
          const before: ReturnType<typeof ensureDaily> | null = daily;
          daily = ensureDaily(daily, ms, g.bool(), 3);
          if (daily !== before && daily.dateKey !== before?.dateKey) got.work += 1;
          for (const p of daily.items) p.claimed = true; // 미션을 다 받았다 치고 일당을 민다
          while (claimWage(wage, daily)) got.wage += 1;
          while (adOrbitLeft(ad, key) > 0) { noteAdOrbit(ad, key); got.ad += 1; }
          while (exchangeDust(inv, ex, key)) got.ex += 1;
        }
      }
      const cap = { attend: 1, coffee: 1, wage: WAGE_STEPS.length, work: 1, ad: AD_ORBIT_DAILY, ex: EXCHANGE_DAILY };
      for (const k of Object.keys(cap) as (keyof typeof cap)[]) {
        if (got[k] > cap[k] * ahead) return `${k} ${got[k]}번 > ${cap[k]} × 앞선 날 ${ahead} (시계 ${seq.map((m) => kstDateKey(m).slice(5)).join(' ')})`;
      }
    }, 701);
  });

  it(`M07 증명(전수: 날짜 ${BIG ? 1460 : 365}일 × 닿은 구역 0~3): 광고 못 보는 환경의 일일 미션엔 광고 미션이 없다(그날 이미 뽑힌 것도 걷힌다)`, () => {
    for (let d = 0; d < (BIG ? 1460 : 365); d++) {
      const ms = T0 + d * DAY;
      const key = kstDateKey(ms);
      for (let reached = 0; reached <= 3; reached++) {
        const ads = pickDailyIds(key, false, reached).filter((id) => TRACK_BY_ID[id] === 'ad');
        expect(ads, `${key} 구역 ${reached}`).toEqual([]);
        const withAd = ensureDaily(null, ms, true, reached);
        const later = ensureDaily(withAd, ms + 3_600_000, false, reached);
        expect(later.items.filter((p) => TRACK_BY_ID[p.id] === 'ad').map((p) => p.id), `${key} 같은 날 광고 꺼짐`).toEqual([]);
        // P4: 걷은 자리는 채운다 — 칸 수가 그대로라 일당 둘째 단계(4개)에 닿는다 · 같은 미션이 둘 들지 않는다
        expect(later.items.length, `${key} 칸 수`).toBe(withAd.items.length);
        expect(new Set(later.items.map((p) => p.id)).size, `${key} 겹침`).toBe(later.items.length);
      }
    }
  });

  it(`M07 속성(${BIG ? 2000 : 300}회): 기록에 안 드는 판(countsRecord=false)은 판 중 「기록 돌파」 자막을 안 띄우고, 드는 판도 한 번만`, () => {
    forAll(BIG ? 2000 : 300, (g) => {
      const counts = g.bool();
      const prevBest = g.int(3) === 0 ? 0 : 1 + g.int(50000);
      const caps = createRunCaps({ prevBest, countsRecord: counts });
      let score = 0;
      let combo = 0;
      let rec = 0;
      for (let t = 0; t < 400; t++) {
        score += g.int(400);
        combo = g.bool(0.05) ? 0 : combo + g.int(5);
        for (const c of caps.observe({ combo, score, zone: g.bool(0.01) ? g.int(4) : undefined })) if (c.text === CAPTIONS.record) rec += 1;
      }
      if (!counts && rec > 0) return `기록 밖 판에 기록 돌파 자막 ${rec}번`;
      if (rec > 1) return `기록 돌파 자막 ${rec}번`;
      if (counts && prevBest > 0 && score > prevBest && rec !== 1) return `기록을 넘었는데 자막 ${rec}번`;
    }, 702);
  });
});

// ── 나머지 하나씩(C06 · C09 · C10 · C23 · C24 · C25 · C27 · C28 · C29 · A01 · A02 · U01 · U03 · U07 · U08 · B02 · B03) ──
describe('하나씩 일반화', () => {
  it(`C06 속성(${RUNS}판, 2막 화산탄 판 × 무기 × 필살 × 손): 깔린 채 돌에 맞아 목숨을 잃지 않고, 한 틱에 목숨은 하나만 준다`, () => {
    forAll(RUNS, (g) => {
      const s = makeState({ seed: g.int(1e9) + 1 });
      s.weapon = g.pick(WEAPONS);
      s.waza = g.pick(WAZAS);
      enterAct2Phase(s, 'rock');
      s.lives = 40;
      return drive({ name: `act2 rock ${s.weapon} ${s.waza}`, s }, g, TICKS, [
        (b, st, _f, ev) => {
          const lost = ev.filter((e) => e.kind === 'lifeLost').length;
          if (lost > 1) return `한 틱에 목숨 ${lost}개`;
          // 깔린 채 목숨이 줄면 깔림 규칙(시간초과 · Z 실패 바운스)뿐이다 — 그 둘은 시간초과 틱이거나 풀어 준다
          if (lost && b.pose === 'pinned' && st.player.pose === 'pinned' && b.pinTick !== PLAYER.PIN_REPEAT_TICKS - 1) return `깔린 채(pinTick ${b.pinTick}) 목숨을 잃었다 — 돌 직격`;
        },
      ], { mercy: false });
    }, 601);
  });

  it(`C09 속성(${BIG ? 3000 : 400}회, 층 수 1~10 × 층 HP 1~6 × 무기): 올려베기 한 번은 「HP 합이 ${SPECIAL.AGEBA_ITER_MAX} 이하인 아래층 묶음」 가운데 가장 긴 것(최대 ${SPECIAL.AGEBA_FLOORS}층)을 무너뜨린다`, () => {
    forAll(BIG ? 3000 : 400, (g) => {
      const s = makeState({ seed: g.int(1e9) + 1 });
      s.weapon = g.pick(WEAPONS);
      s.waza = 'ageba';
      s.stackSpawnCd = 1e9;
      s.lives = 9;
      const n = 1 + g.int(10);
      const hp = Array.from({ length: n }, () => 1 + g.int(6));
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: hp.map((h) => ({ segs: [{ hp: h, maxHp: h }], mat: 'hard' as const, h: VIEW.FLOOR_H })), y: PLAYER.H + 2 + g.int(40), vy: 0 });
      s.wazaGauge = WAZA_GAUGE.MAX;
      let cut = 0;
      for (let t = 0; t < 40; t++) {
        advance(s, { ...EMPTY_INPUT, special: t === 0 });
        cut += s.events.filter((e) => e.kind === 'floorCollapse' && e.waza).length;
        s.events.length = 0;
      }
      let want = 0;
      for (let k = 1, sum = 0; k <= Math.min(SPECIAL.AGEBA_FLOORS, n); k++) { sum += hp[k - 1]; if (sum <= SPECIAL.AGEBA_ITER_MAX) want = k; }
      if (cut !== want) return `${s.weapon} 층 HP [${hp}]: ${cut}층 무너짐 ≠ ${want}`;
    }, 602);
  });

  it(`C10 속성(${RUNS}판, 1막 · 끝까지 · 2막 · 지시서): 나온 건물의 모든 층은 보이는 등급 HP = 실제 최대 HP`, () => {
    forAll(RUNS, (g) => {
      const sc = scenario(g, g.pick(['act1', 'tokoton', 'act2', 'stage'] as const));
      sc.s.lives = 40;
      return drive(sc, g, TICKS, [
        (b, s) => {
          if (!s.stack || s.stack === b.stack || s.lm) return; // 명물 몸(구층탑 HP 14 등)은 보스 체력이라 등급 HP가 아니다
          for (const [i, f] of s.stack.floors.entries()) {
            const want = f.weld ? WELD.HP : f.vault ? MAT_HP.hard + VAULT.HP_ADD + vaultHpAdd(s) : MAT_HP[f.mat]; // 용접한 층 · 금고 층은 제 그림과 제 체력이 있다
            if (f.mat !== 'bell' && f.segs[0].maxHp !== want) return `${i}층 등급 ${f.mat}(HP ${want})인데 최대 HP ${f.segs[0].maxHp}`;
          }
        },
      ]);
    }, 603);
  });

  it(`C23 속성(${BIG ? 20000 : 3000}회, 무기 × 콤보 × 땅 · 공중 × 밑면 자리): 베기는 밑면이 [발 − 8, 발 + reachOf] 안일 때만 맞는다`, () => {
    forAll(BIG ? 20000 : 3000, (g) => {
      const s = makeState({ seed: 1 });
      s.weapon = g.pick(WEAPONS);
      s.combo = g.int(400);
      s.player.y = g.bool() ? 0 : 1 + g.int(300);
      const reach = reachOf(s);
      if (reach < PERK_RUN.REACH_MIN || reach > PERK_RUN.REACH_MAX) return `reachOf ${reach} 범위 밖`;
      const foot = s.player.y;
      const total = 2 * VIEW.FLOOR_H;
      const y = foot - total - 20 + g.int(reach + total + 50);
      s.stack = makeStack({ variant: 'building', theme: 'europe', floors: [0, 1].map(() => ({ segs: [{ hp: 1e9, maxHp: 1e9 }], mat: 'hard' as const, h: VIEW.FLOOR_H })), y });
      const hit = tryHitStack(s, 0, foot);
      const want = y <= foot + reach && y + total >= foot - 8;
      if (hit !== want) return `${s.weapon} 콤보 ${s.combo} 발 ${foot} 사거리 ${reach} 밑면 ${y}: 맞음 ${hit} ≠ ${want}`;
    }, 604);
  });

  it('C23 정적: src의 모든 attackRange 호출은 사거리로 reachOf(s)를 넘긴다(기본값 ATTACK_REACH로 재지 않는다)', () => {
    const calls = srcFiles('src').flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/attackRange\([^\n]*/g)].map((m) => `${f}: ${m[0]}`))
      .filter((c) => !c.includes('footY: number'));
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) expect(c, c).toMatch(/attackRange\([^,]+, reachOf\(s\)\)/);
  });

  it(`C24 속성(${BIG ? 2000 : 200}회, 시작 씨앗 × 200번): 렌더 흩뿌림은 양쪽으로 퍼지고 평균은 0 근처(소스에서 scatter 본문을 떼어 돌린다)`, () => {
    const src = readFileSync('src/render/renderer.ts', 'utf8');
    const body = /function scatter\(\): number \{([\s\S]*?)\n\}/.exec(src)?.[1];
    expect(body, 'renderer.ts scatter() 본문').toBeTruthy();
    // 본문 끝줄이 // 주석이라 닫는 괄호 앞에 줄을 바꾼다 — CRLF(Windows)에선 남은 \r이 대신 끊어 줘서 LF(CI)에서만 깨졌다
    const run = new Function('seed', 'n', `let popupSeed = seed; function scatter() {${body}\n} const o = []; for (let i = 0; i < n; i++) o.push(scatter()); return o;`) as (seed: number, n: number) => number[];
    forAll(BIG ? 2000 : 200, (g) => {
      const seed = g.int(0x7fffffff);
      const xs = run(seed, 200);
      const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
      if (Math.min(...xs) > -0.8 || Math.max(...xs) < 0.8) return `씨앗 ${seed}: 범위 ${Math.min(...xs)}~${Math.max(...xs)}`;
      if (Math.abs(mean) > 0.2) return `씨앗 ${seed}: 평균 ${mean}`;
      if (xs.some((x) => x < -1 || x > 1)) return `씨앗 ${seed}: −1..1 밖`;
    }, 605);
  });

  it(`C25 증명(전수: 대포 ${BOSS.CANNON.COUNT}문): 설치 x가 서로 다르고 필드 안 · 그림이 그 x를 읽는다`, () => {
    const xs = BOSS.CANNON.X.slice(0, BOSS.CANNON.COUNT);
    expect(xs.length).toBe(BOSS.CANNON.COUNT);
    expect(new Set(xs).size).toBe(xs.length);
    for (const x of xs) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(VIEW.W); }
    const draw = /function drawCannonEntity[\s\S]*?\n\}/.exec(readFileSync('src/render/sprites.ts', 'utf8'))?.[0] ?? '';
    expect(draw).toMatch(/e\.x/);
  });

  it(`C27 속성(${BIG ? 300 : 40}회 × 타격 300번, 콤보 오르기 · 건너뛰기 · 끊김 · 쉼): 떠 있는 도장을 같은 고비 칸에서 다시 치면 붓판은 그대로(판 길이 1)`, () => {
    const tier = (n: number): number => COMBO_MARK.STEPS.filter((st) => n >= st.at).length;
    forAll(BIG ? 300 : 40, (g) => {
      rewindMark();
      const s = makeState();
      s.stack = null;
      let combo = 0;
      for (let i = 0; i < 300; i++) {
        const before = comboMarkView();
        const r = g.int(100);
        combo = r < 4 ? 1 : r < 8 ? combo + 2 + g.int(30) : combo + 1;
        combo = Math.min(combo, SCORE.COMBO_CAP);
        s.combo = combo;
        s.tick += 1;
        s.events = [{ kind: 'hit', y: 100, combo }];
        consumeEvents(s);
        s.events.length = 0;
        const v = comboMarkView();
        const same = before.shown && combo >= before.n && tier(combo) === tier(before.n);
        if (same && v.board !== 1) return `콤보 ${before.n}→${combo}(같은 칸 ${tier(combo)}): 붓판을 다시 그었다(판 ${v.board})`;
        if (!same && v.board >= 1) return `콤보 ${before.n}→${combo}(떠 있음 ${before.shown}): 새로 뜨거나 칸이 바뀌었는데 붓판을 안 그었다`;
        const rest = g.int(100) < 10 ? 60 + g.int(60) : g.int(4); // 가끔 도장이 접힐 만큼 쉰다
        for (let k = 0; k < rest; k++) { s.tick += 1; s.events = []; consumeEvents(s); }
      }
    }, 606);
  });

  it(`C28 속성(${BIG ? 20000 : 2000}회, 길이 0~12 · 칸 −50~900ms 패턴과 숫자 하나): 진동 칸 = 짝수 칸의 양수만, 칸마다 ≤ 400ms, 시작 = 앞 칸 합`, () => {
    forAll(BIG ? 20000 : 2000, (g) => {
      if (g.bool(0.15)) {
        const v = g.int(950) - 50;
        const st = vibrationSteps(v);
        const want = v > 0 ? [{ at: 0, ms: Math.min(v, 400) }] : [];
        if (JSON.stringify(st) !== JSON.stringify(want)) return `${v} → ${JSON.stringify(st)}`;
        return;
      }
      const pat = Array.from({ length: g.int(13) }, () => g.int(950) - 50);
      const st = vibrationSteps(pat);
      const want: { at: number; ms: number }[] = [];
      let at = 0;
      pat.forEach((v, i) => { if (i % 2 === 0 && v > 0) want.push({ at, ms: Math.min(v, 400) }); at += v; });
      if (JSON.stringify(st) !== JSON.stringify(want)) return `[${pat}] → ${JSON.stringify(st)}`;
      if (st.some((x) => x.ms > 400)) return `[${pat}]: 400ms 넘는 칸`;
    }, 607);
  });

  it(`C29 속성(${BIG ? 3000 : 300}회 × 프레임 600개, 프레임 간격 · 판 돎 여부 열): 판 밖 프레임은 해상도를 안 내리고, 내릴 땐 판이 이어 돈 시간이 ${VIEW.ADAPT_HOLD_MS}ms 이상 · 사다리 한 칸 아래`, () => {
    forAll(BIG ? 3000 : 300, (g) => {
      const a = createAdaptiveDpr();
      let dpr: number = g.pick(VIEW.DPR_LADDER);
      let liveFor = 0;
      const slowish = g.bool();
      for (let i = 0; i < 600; i++) {
        const live = g.int(100) < (slowish ? 92 : 70);
        const dt = slowish ? 18 + g.int(30) : 10 + g.int(14);
        const r = a.sample(dt, dpr, live);
        liveFor = live ? liveFor + Math.min(dt, VIEW.ADAPT_MAX_DT_MS) : 0;
        if (r === null) continue;
        if (!live) return `판 밖 프레임 ${i}에 ${dpr}→${r}`;
        if (liveFor < VIEW.ADAPT_HOLD_MS) return `판이 ${liveFor}ms만 돌았는데 ${dpr}→${r}`;
        if (!(r < dpr) || !(VIEW.DPR_LADDER as readonly number[]).includes(r)) return `${dpr}→${r}: 사다리 아래 칸이 아니다`;
        dpr = r;
        liveFor = 0;
      }
    }, 608);
  });

  it(`A01 · A02 속성(${BIG ? 200 : 25}회 × 조작 80번: 숨기 · 복귀 · 효과음 · 곡 · 정지 · 시간 · 시계 건너뜀): 숨은 동안 컨텍스트를 안 깨우고, 스케줄러는 하나, 곡 하나 안의 예약 시각은 뒤로 안 간다`, async () => {
    const SFX = ['coin', 'stamp', 'hit', 'jump', 'incoming', 'runEnd'] as const;
    const BGM = ['title', 'act1', 'boss', 'ending'] as const;
    for (let run = 0; run < (BIG ? 200 : 25); run++) {
      const g = gen(901 + run * 7919);
      const starts: number[] = [];
      let logging = false;
      class Param { value = 0; cancelScheduledValues(): void {} setTargetAtTime(): void {} setValueAtTime(): void {} linearRampToValueAtTime(): void {} exponentialRampToValueAtTime(): void {} }
      class Node {
        gain = new Param(); pan = new Param(); frequency = new Param(); detune = new Param(); Q = new Param(); type = '';
        threshold = new Param(); knee = new Param(); ratio = new Param(); attack = new Param(); release = new Param(); buffer: unknown = null;
        connect(): void {} disconnect(): void {}
        start(t?: number): void { if (logging) starts.push(t ?? 0); }
        stop(): void {}
      }
      let made: Ctx | null = null;
      class Ctx {
        state: 'running' | 'suspended' = 'running'; currentTime = 0; destination = new Node(); resumes = 0; sampleRate = 8000;
        constructor() { made = this; }
        resume(): Promise<void> { this.resumes += 1; this.state = 'running'; return Promise.resolve(); }
        suspend(): Promise<void> { this.state = 'suspended'; return Promise.resolve(); }
        createDynamicsCompressor(): Node { return new Node(); }
        createGain(): Node { return new Node(); }
        createStereoPanner(): Node { return new Node(); }
        createBuffer(_ch: number, len: number): object { return { getChannelData: () => new Float32Array(len) }; }
        createOscillator(): Node { return new Node(); }
        createBiquadFilter(): Node { return new Node(); }
        createBufferSource(): Node { return new Node(); }
      }
      const intervals = new Map<number, () => void>();
      let timeouts: { at: number; fn: () => void }[] = [];
      let id = 0;
      vi.resetModules();
      vi.stubGlobal('window', {
        AudioContext: Ctx,
        setInterval: (fn: () => void) => { intervals.set(++id, fn); return id; },
        clearInterval: (k: number) => { intervals.delete(k); },
        setTimeout: (fn: () => void, ms: number) => { timeouts.push({ at: ((made as Ctx | null)?.currentTime ?? 0) + ms / 1000, fn }); return ++id; },
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      });
      try {
        const audio = await import('../src/audio/audio');
        audio.initAudio();
        const ctx = made as unknown as Ctx;
        let hidden = false;
        let last = -Infinity;
        const tickAll = (): void => {
          logging = true;
          for (const fn of [...intervals.values()]) fn();
          logging = false;
          const due = timeouts.filter((t) => t.at <= ctx.currentTime);
          timeouts = timeouts.filter((t) => t.at > ctx.currentTime);
          for (const t of due) t.fn();
        };
        for (let k = 0; k < 80; k++) {
          const op = g.pick(['hide', 'show', 'sfx', 'bgm', 'bgm', 'stop', 'time', 'time', 'time', 'jump'] as const);
          const r0 = ctx.resumes;
          if (op === 'hide') { audio.suspendAudio(); hidden = true; }
          else if (op === 'show') { audio.resumeIfNeeded(); hidden = false; }
          else if (op === 'sfx') audio.playSfx(g.pick(SFX));
          else if (op === 'bgm') { logging = true; audio.startBgm(g.pick(BGM)); logging = false; }
          else if (op === 'stop') audio.stopBgm();
          if (op === 'bgm' || op === 'stop') { starts.length = 0; last = -Infinity; } // 새 곡 · 정지 = 새 줄
          if (op === 'time' || op === 'jump') {
            if (ctx.state === 'running') ctx.currentTime += op === 'jump' ? 5 + g.int(60) : g.int(500) / 1000;
            tickAll();
          }
          await Promise.resolve(); await Promise.resolve();
          const where = `회차 ${run} 조작 ${k} ${op}`;
          expect(hidden && ctx.resumes !== r0, `${where}: 숨은 동안 resume`).toBe(false);
          if (hidden) expect(ctx.state, `${where}: 숨은 동안 컨텍스트`).toBe('suspended');
          expect(intervals.size, `${where}: 스케줄러 수`).toBeLessThanOrEqual(1);
          for (const t of starts) {
            expect(t, `${where}: 예약 시각이 ${last}에서 되돌아갔다(겹쳐 예약)`).toBeGreaterThanOrEqual(last - 1e-9);
            last = t;
          }
          starts.length = 0;
        }
      } finally { vi.unstubAllGlobals(); }
    }
  });

  it(`U01 속성(${BIG ? 20000 : 2000}회, 아무 저장값 × 오른손 · 왼손): 거른 배치의 키는 조작 구역 안 · 서로 안 겹침 · 누름 칸 48 이상 + 정적: #stage가 안 줄어든다(flex: none)`, () => {
    forAll(BIG ? 20000 : 2000, (g) => {
      const junk = (): unknown => g.pick([null, 'x', NaN, Infinity, -1e9, 1e9, g.int(800) - 200]);
      const raw: Record<string, unknown> = {};
      for (const a of KEY_ACTIONS) if (g.bool(0.8)) raw[a] = g.bool(0.85) ? { x: g.int(560) - 100, y: g.int(900) } : { x: junk(), y: junk() };
      const lay = resolveLayout(sanitizeLayout(g.bool(0.05) ? junk() : raw), g.bool());
      for (const a of KEY_ACTIONS) {
        const p = lay[a];
        const { w, h } = KEY_SIZE[a];
        if (Math.min(w, h) < 48) return `${a} 크기 ${w}×${h}`;
        if (p.x < ZONE.x || p.y < ZONE.y || p.x + w > ZONE.x + ZONE.w || p.y + h > ZONE.y + ZONE.h) return `${a} (${p.x},${p.y}) 구역 밖 ${JSON.stringify(raw)}`;
        for (const b of KEY_ACTIONS) if (a < b && keysOverlap(a, p, b, lay[b])) return `${a} · ${b} 겹침 ${JSON.stringify(raw)}`;
      }
    }, 609);
    const css = readFileSync('src/style.css', 'utf8');
    expect(/#stage\s*\{[^}]*flex:\s*none/.exec(css), '#stage { flex: none }').toBeTruthy();
  });

  it(`U03 속성(${BIG ? 5000 : 500}회 × 표본 200개, 표본 간격 0~300ms · 키 넷 · 잠금 구간 · 늦게 여는 키): 받은 키는 지난 표본에 얼굴이 켜져 있었고 조용 시간을 채웠다`, () => {
    const KEYS = ['attack', 'jump', 'special', 'guard'] as const;
    forAll(BIG ? 5000 : 500, (g) => {
      const slow = g.bool() ? g.pick(KEYS) : null;
      const guard0 = g.bool();
      let now = g.int(5000);
      const gate = newGate(guard0, now);
      const lastPress: Record<string, number> = { attack: -Infinity, jump: -Infinity, special: -Infinity, guard: guard0 ? now : -Infinity };
      let openAt: number | null = null;
      let prevShut = { ...gate.shut };
      let prevNow = now;
      let locked = g.bool(0.5);
      let guardWas = guard0;
      const got: Record<string, number> = { attack: 0, jump: 0, special: 0, guard: 0 };
      const start = now;
      const tap = 20 + g.int(400);
      for (let i = 0; i < 200; i++) {
        now += g.int(301);
        if (g.bool(0.05)) locked = !locked;
        const f = { attack: g.bool(0.3) || now % tap < 30, jump: g.bool(0.1), special: g.bool(0.1), guard: g.bool(0.2) };
        openAt = locked ? null : openAt ?? now;
        const hit = gateStep(gate, f, now, locked, slow);
        if (hit) {
          const q = hit === slow ? REVIVE_QUIET_MS : KEY_QUIET_MS;
          if (locked) return `잠긴 표본에 ${hit}`;
          if (prevShut[hit]) return `지난 표본에 닫혀(옅게) 있던 ${hit}를 받았다`;
          if (hit === 'guard' ? !(f.guard && !guardWas) : !f[hit]) return `누르지 않은 ${hit}`;
          if (prevNow - lastPress[hit] < q) return `${hit}: 마지막 누름 ${prevNow - lastPress[hit]}ms 뒤 — 조용 ${q}ms 못 채움`;
          if (hit === slow && (openAt === now || prevNow - (openAt ?? now) < REVIVE_HOLD_MS)) return `늦게 여는 ${hit}가 풀린 지 ${prevNow - (openAt ?? now)}ms에 열렸다`;
          got[hit] += 1;
        }
        for (const k of KEYS) if (f[k]) lastPress[k] = now;
        guardWas = f.guard;
        prevShut = { ...gate.shut };
        prevNow = now;
      }
      for (const k of KEYS) if (got[k] > Math.floor((now - start) / KEY_QUIET_MS) + 1) return `${k} ${got[k]}번 > ⌊T/Q⌋+1`;
    }, 610);
  });

  it('U07 증명(전수 16: 단추 위 × 조작 키 위 × 메뉴 얼굴 × 판 돎): Space는 판 밖 단추 · 메뉴 얼굴 키만 누르고 나머지는 점프', () => {
    for (const onButton of [false, true]) for (const onKey of [false, true]) for (const menu of [false, true]) for (const running of [false, true]) {
      // 조작 키는 얼굴이 정한다(메뉴 얼굴 = 판이 안 도는 화면의 단추) · 그 밖 단추는 판 · 이야기 중이면 점프
      const want = onKey ? menu : onButton && !running;
      expect(spaceToFocused(onButton, onKey, menu, running), JSON.stringify({ onButton, onKey, menu, running })).toBe(want);
    }
  });

  /** HTML 조각을 글자로 — 태그를 걷고 글 마디마다 따로 엔티티를 푼다(브라우저처럼 마디를 건너 이어 풀지 않는다) */
  const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };
  const textOf = (html: string): string => html.split(/<[^>]*>/).map((t) => t.replace(/&(amp|lt|gt|quot|#39);/g, (_m, e: string) => ENT[e])).join('');
  const brushStr = (g: Gen, alpha: string): string => Array.from({ length: g.int(24) }, () => alpha[g.int(alpha.length)]).join('');

  it(`U08 속성(${BIG ? 20000 : 2000}회, 숫자 · 쉼표 · 점 · 쌍점 · 한글 · 꺾쇠 섞인 글): brushNum은 숫자 덩어리만 span.bn으로 감싸고 태그가 안 샌다`, () => {
    forAll(BIG ? 20000 : 2000, (g) => {
      const s = brushStr(g, '0123456789,.: 가채층<>&"/-');
      const h = brushNum(s);
      if (textOf(h) !== s) return `「${s}」 → 보이는 글 「${textOf(h)}」`;
      const tags = h.match(/<[^>]*>/g) ?? [];
      if (tags.some((t) => t !== '<span class="bn">' && t !== '</span>')) return `「${s}」 → 다른 태그 ${tags}`;
      const nums = s.match(/\d[\d,.:]*/g) ?? [];
      const spans = [...h.matchAll(/<span class="bn">([^<]*)<\/span>/g)].map((m) => m[1]);
      if (JSON.stringify(spans) !== JSON.stringify(nums)) return `「${s}」: 덩어리 ${JSON.stringify(nums)} ≠ 감싼 것 ${JSON.stringify(spans)}`;
    }, 611);
  });

  it(`반례 U08-n5 고침 — 속성(${BIG ? 20000 : 2000}회): 작은따옴표가 든 글도 보이는 글이 그대로다`, () => {
    // 고치기 전: brushNum("'") = '&#<span class="bn">39</span>;' — escapeHtml이 만든 엔티티 &#39;의 숫자 39를 덩어리로 감싸 엔티티가 깨졌다.
    // 화면엔 「&#39;」가 글자로 나왔다. 고침(11-29): 숫자 덩어리로 먼저 가른 뒤 나머지만 escapeHtml
    forAll(BIG ? 20000 : 2000, (g) => {
      const s = brushStr(g, "0123456789 가'.");
      if (textOf(brushNum(s)) !== s) return `「${s}」 → 「${textOf(brushNum(s))}」`;
    }, 612);
  });

  it(`B02 속성(${BIG ? 600 : 60}회, .env · .env.local · .env.production(.local) · 셸 조합): 릴리스 가드는 「구워질 값」에 금지 값이 있으면 막고 없으면 통과`, () => {
    const KEYS = ['GUNBBU_RELEASE', 'VITE_TESTER', 'VITE_ADMOB_REWARDED_ID', 'VITE_SELLER_INFO', 'VITE_OTA_BASE'] as const;
    const vals: Record<(typeof KEYS)[number], string[]> = {
      GUNBBU_RELEASE: ['1', '0'],
      VITE_TESTER: ['1', '0', ''],
      VITE_ADMOB_REWARDED_ID: ['ca-app-pub-1234567890123456/1234567890', `ca-app-pub-${TEST_PUBLISHER}/5224354917`, 'ca-app-pub-12/34', '', '  ca-app-pub-1234567890123456/1234567890  '],
      VITE_SELLER_INFO: ['상호 · 대표 · 010-0000', '짧음', '', '        '],
      VITE_OTA_BASE: ['https://ota.example.com', 'http://ota.example.com', ''],
    };
    const FILES = ['.env', '.env.local', '.env.production', '.env.production.local'];
    const root = mkdtempSync(join(tmpdir(), 'pb-b02-'));
    try {
      forAll(BIG ? 600 : 60, (g) => {
        for (const f of FILES) rmSync(join(root, f), { force: true });
        const merged: Record<string, string> = {};
        for (const f of FILES) { // 뒤 파일이 앞을 덮는다(vite 우선순위)
          const lines: string[] = [];
          for (const k of KEYS) if (g.bool(0.35)) { const v = g.pick(vals[k]); lines.push(`${k}="${v}"`); merged[k] = v; }
          if (lines.length) writeFileSync(join(root, f), lines.join('\n'));
        }
        const shell: Record<string, string> = {};
        for (const k of KEYS) if (g.bool(0.3)) { shell[k] = g.pick(vals[k]); merged[k] = shell[k]; }
        const id = (merged.VITE_ADMOB_REWARDED_ID ?? '').trim();
        const bad = merged.GUNBBU_RELEASE === '1' && (merged.VITE_TESTER === '1' || !/^ca-app-pub-\d{16}\/\d{10}$/.test(id) || id.includes(TEST_PUBLISHER) || (merged.VITE_SELLER_INFO ?? '').trim().length < 8 || !(merged.VITE_OTA_BASE ?? '').startsWith('https://'));
        const problems = checkRelease(releaseEnv(root, shell));
        if (bad !== problems.length > 0) return `구워질 값 ${JSON.stringify(merged)}: 막음 ${problems.length > 0} ≠ ${bad}`;
      }, 613);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  it(`B03 속성(${BIG ? 200 : 20}회, 임시 트리 × 바꾸기: 내용만 · 같은 크기 내용 · 이름만 · 그대로 다시 쓰기 · 숨김 파일): 지문은 바뀌면 바뀌고 같으면 같다`, () => {
    const root = mkdtempSync(join(tmpdir(), 'pb-b03-'));
    try {
      forAll(BIG ? 200 : 20, (g) => {
        rmSync(root, { recursive: true, force: true });
        mkdirSync(join(root, 'img'), { recursive: true });
        const files: string[] = [];
        for (let i = 0; i < 2 + g.int(6); i++) {
          const p = join(root, g.bool() ? 'img' : '.', `f${i}.png`);
          writeFileSync(p, `x${g.int(1e6)}`.padEnd(16, 'z'));
          files.push(p);
        }
        const f0 = fileFingerprint(root).join('\n');
        const target = g.pick(files);
        const op = g.pick(['same-size', 'content', 'rename', 'rewrite', 'hidden'] as const);
        const old = readFileSync(target, 'utf8');
        if (op === 'same-size') writeFileSync(target, old.slice(0, -1) + (old.endsWith('q') ? 'r' : 'q'));
        else if (op === 'content') writeFileSync(target, `${old}!`);
        else if (op === 'rename') renameSync(target, `${target}.b.png`);
        else if (op === 'rewrite') writeFileSync(target, old);
        else writeFileSync(join(root, '.cache'), `${g.int(1e6)}`);
        const changed = op === 'same-size' || op === 'content' || op === 'rename';
        if ((fileFingerprint(root).join('\n') !== f0) !== changed) return `${op}: 지문이 ${changed ? '안 바뀜' : '바뀜'}`;
      }, 614);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
it.runIf(BIG)('표본 크기(FUZZ_BIG 보고용)', () => { console.log('DRIVEN', JSON.stringify(DRIVEN)); });
