// 아케이드 1막 측정(11-19 「판 안 재미」) — 평소엔 건너뛴다:
//   ARCADE=1 [SEEDS=1,2,3] [MIN=2.5] [OUT=<파일>] npx vitest run --no-cache tests/arcade-measure.test.ts
// 봇은 1막을 10분에 p 0.1쯤밖에 못 민다(act1curve) — 구역마다 그 구역 시작 점수를 넣고 MIN분씩 돌린다(특별작전 START_P와 같은 주입).
// 잰 것: 구역별 분당 진행(Δp) · 분당 목숨 손실 · 해금 추정(구역마다 0.25 ÷ 분당 Δp 합) · 첫 2분 「건물이 사거리 밖」 비율 · 첫 건물이 보이기까지.
import { describe, it } from 'vitest';
// @ts-ignore — node 타입 없이 돈다(의존성 0). 측정 도구 전용
import { appendFileSync } from 'node:fs';
declare const process: { env: Record<string, string | undefined> };
import { makeState, advance } from '../src/core/sim';
import { EMPTY_INPUT, type GameState, type InputFrame, type PerkId } from '../src/core/types';
import { attackRange } from '../src/core/combat';
import { cameraFollowY } from '../src/core/camera';
import { ACT1, PERK, PERK_RUN, VIEW, WAZA_GAUGE, WEAPON } from '../src/config';
import { humanBot, stageBot, userBot } from './stageBot';

const MIN = Number(process.env.MIN ?? 2.5);
const SEEDS = (process.env.SEEDS ?? '1,2,3').split(',').map(Number);
const BOUNDS = [0, ...ACT1.CHAPTER_BOUNDS];
// 봇 둘 — 사람 대역(11틱 늦게 보고 10틱마다 벤다) · 기본 봇(미리 보기 욕심쟁이)
const BOTS: Record<string, () => (s: GameState) => InputFrame> = { 대역: () => humanBot(11, 10), 기본: () => (s) => stageBot(s) };

/** 게이지가 차고 건물이 머리 위 260px 안이면 필살을 쓴다(runFull 과 같은 사람 흉내) — 쪽지 계측 전용 새 봇. 기존 BOTS 결과는 그대로 */
function withSpecial(bot: (s: GameState) => InputFrame): (s: GameState) => InputFrame {
  return (s) => {
    const f = bot(s);
    const ok = !s.perk?.offer && s.wazaGauge >= WAZA_GAUGE.COST && s.stack !== null && s.stack.y < 260 && s.player.pose !== 'special';
    return ok ? { ...f, special: true } : f;
  };
}
const PERK_BOTS: Record<string, () => (s: GameState) => InputFrame> = {
  '대역+필살': () => withSpecial(humanBot(11, 10)),
  '기본+필살': () => withSpecial((s) => stageBot(s)),
};

/** 쪽지를 실제 길로 단다 — 쪽지판을 AUTO틱 찬 채로 내밀고 한 틱 돌리면 stepOffer → takePerk(안전모면 s.hat · 가드 상한 자르기)가 그대로 돈다 */
function applyPerk(s: GameState, id: PerkId): void {
  s.perk = { picked: [], seen: [id], offer: { a: id, b: id, t: PERK_RUN.AUTO, calm: 0 } };
  advance(s, EMPTY_INPUT);
}

/** 제안 쪽지가 떠 있으면 손을 놓았다가 왼쪽(점프)을 누른다 — 없으면 봇 그대로 */
function withOffer(bot: (s: GameState) => InputFrame): (s: GameState) => InputFrame {
  return (s) => {
    const o = (s as { perk?: { offer: { calm: number } | null } | null }).perk?.offer;
    if (o) return o.calm >= 20 ? { ...EMPTY_INPUT, jump: true } : EMPTY_INPUT;
    return bot(s);
  };
}

function inReach(s: GameState): boolean {
  const st = s.stack;
  if (!st || st.floors.length === 0) return false;
  const [lo, hi] = attackRange(s.player.y, WEAPON[s.weapon].reach);
  const top = st.y + st.floors.reduce((a, f) => a + f.h, 0);
  return st.y <= hi && top >= lo;
}

interface ChRun { dp: number; min: number; lost: number; hats: number }

/** 구역 ch 시작 점수에서 MIN분 — 구역이 바뀌거나 끝나면 멈춘다 */
function runChapter(mk: () => (s: GameState) => InputFrame, seed: number, ch: number, perk?: PerkId): ChRun {
  const s = makeState({ seed: seed * 7919 + ch });
  s.lives = 99;
  s.chapter = ch;
  s.score = Math.ceil(BOUNDS[ch] * ACT1.UNLOCK_SCORE);
  // 판 시작(0채)이 아니다 — 구역 중간에 들어온 판처럼 부순 수를 채워 둔다
  if (ch > 0) s.drops = 20;
  const p0 = s.score / ACT1.UNLOCK_SCORE;
  if (perk) applyPerk(s, perk); // 점수 · 목숨을 넣은 뒤에 단다
  const bot = withOffer(mk());
  let lost = 0;
  let hats = 0;
  let ticks = 0;
  const cap = MIN * 3600;
  while (!s.over && ticks < cap && s.chapter === ch && s.mode === 'act1') {
    advance(s, bot(s));
    for (const e of s.events) { if (e.kind === 'lifeLost') lost += 1; else if (e.kind === 'hatBreak') hats += 1; }
    s.events.length = 0;
    ticks += 1;
  }
  const min = ticks / 3600;
  return { dp: (Math.min(s.p, BOUNDS[ch] + 0.25) - p0) / min, min, lost, hats };
}

/** 판 처음 2분 — 사거리 밖 비율, 첫 건물이 화면에 보인 틱 */
function firstTwo(who: string, seed: number): { idle: number; firstSeen: number } {
  const s = makeState({ seed });
  s.lives = 99;
  const bot = withOffer(BOTS[who]());
  let out = 0;
  let n = 0;
  let firstSeen = -1;
  while (n < 7200 && !s.over) {
    advance(s, bot(s));
    s.events.length = 0;
    n += 1;
    if (firstSeen < 0 && s.stack && s.stack.y < VIEW.GROUND_Y - VIEW.FIELD_TOP + cameraFollowY(s)) firstSeen = n;
    if (s.mode === 'act1' && !inReach(s)) out += 1;
  }
  return { idle: out / n, firstSeen };
}

// 쪽지 일곱 × 구역 1~4 × 봇 둘(PERKS=1) — 같은 시드(판 시작 상태)를 쪽지 없음(none)과 짝지어 돌린다.
//   PERKS=1 [PERK_ONLY=rope,rod] [ZONES=0,1] [PSEEDS=1,2,..] [MIN=2.5] [OUT=<파일>] npx vitest run --no-cache tests/arcade-measure.test.ts -t 쪽지
// 분당 Δp = 진행 속도(구역 안 p 오름) · 분당 목숨 = 손실률. 둘은 다른 양이다 — 따로 적는다.
const PSEEDS = (process.env.PSEEDS ?? Array.from({ length: 24 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;
const se = (xs: number[]) => { const m = mean(xs); return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, xs.length - 1) / xs.length); };

describe.skipIf(!process.env.PERKS)('쪽지 계측', () => {
  it('쪽지 일곱 × 구역 1~4 × 봇 둘', { timeout: 3_600_000 }, () => {
    const log = (line: string) => { console.log(line); if (process.env.OUT) appendFileSync(process.env.OUT, line + '\n'); };
    const t0 = Date.now();
    log(`# 쪽지 계측 — 시드 ${PSEEDS.length}개 × 구역당 최대 ${MIN}분 · 필살 = 게이지 ${WAZA_GAUGE.COST} 이상 + 건물이 머리 위 260px 안 · 같은 시드로 none과 짝`);
    log('# Δp = 분당 진행(구역 안 p) ±표준오차 · 목숨 = 분당 목숨 손실 ±표준오차 · ×배율 = none 대비 · [시드별 최소~최대] · 짝차 = (쪽지−none) 시드별 평균 ±표준오차 · 모자 = 안전모가 깨진 횟수(합)');
    for (const who of Object.keys(PERK_BOTS)) {
      for (const ch of (process.env.ZONES ?? '0,1,2,3').split(',').map(Number)) {
        const ids = [undefined, ...(process.env.PERK_ONLY?.split(',') ?? Object.keys(PERK))] as (PerkId | undefined)[];
        const runs = new Map(ids.map((id) => [id, PSEEDS.map((seed) => runChapter(PERK_BOTS[who], seed, ch, id))]));
        const base = runs.get(undefined)!;
        const bLo = base.map((x) => x.lost / x.min);
        const ratio = (v: number, b: number) => (b > 1e-9 ? `×${(v / b).toFixed(2)}` : '×—');
        for (const id of ids) {
          const r = runs.get(id)!;
          const dp = r.map((x) => x.dp);
          const lo = r.map((x) => x.lost / x.min);
          const dDp = dp.map((x, i) => x - base[i].dp);
          const dLo = lo.map((x, i) => x - bLo[i]);
          const sg = (v: number, d: number) => (v >= 0 ? '+' : '') + v.toFixed(d);
          log(`[${who}] 구역${ch + 1} ${(id ? PERK[id].name : 'none').padEnd(6)}|`
            + ` n ${r.length} · Δp ${mean(dp).toFixed(4)}±${se(dp).toFixed(4)} ${ratio(mean(dp), mean(base.map((x) => x.dp)))} [${Math.min(...dp).toFixed(3)}~${Math.max(...dp).toFixed(3)}]`
            + ` · 목숨 ${mean(lo).toFixed(2)}±${se(lo).toFixed(2)} ${ratio(mean(lo), mean(bLo))} [${Math.min(...lo).toFixed(1)}~${Math.max(...lo).toFixed(1)}]`
            + ` · 짝차 Δp ${sg(mean(dDp), 4)}±${se(dDp).toFixed(4)} 목숨 ${sg(mean(dLo), 2)}±${se(dLo).toFixed(2)}`
            + ` · 판 ${r.reduce((a, x) => a + x.min, 0).toFixed(0)}분 · 모자 ${r.reduce((a, x) => a + x.hats, 0)}`);
        }
      }
    }
    log(`# 걸린 시간 ${((Date.now() - t0) / 1000).toFixed(0)}초`);
  });
});


describe.skipIf(!process.env.ARCADE)('아케이드 측정', () => {
  it('구역별 진행 · 목숨 · 초반 기다림', { timeout: 3_600_000 }, () => {
    const log = (line: string) => { console.log(line); if (process.env.OUT) appendFileSync(process.env.OUT, line + '\n'); };
    for (const who of Object.keys(BOTS)) {
      const per: ChRun[][] = [[], [], [], []];
      for (const seed of SEEDS) for (let ch = 0; ch < 4; ch++) per[ch].push(runChapter(BOTS[who], seed, ch));
      let unlock = 0;
      for (let ch = 0; ch < 4; ch++) {
        const r = per[ch];
        const min = r.reduce((a, x) => a + x.min, 0);
        const dp = r.reduce((a, x) => a + x.dp * x.min, 0) / min;
        const lost = r.reduce((a, x) => a + x.lost, 0) / min;
        unlock += 0.25 / dp;
        log(`[${who}] 구역${ch + 1}: 분당 Δp ${dp.toFixed(4)} · 분당 목숨 ${lost.toFixed(2)} · 잰 시간 ${min.toFixed(1)}분`);
      }
      log(`[${who}] 해금 추정 ${unlock.toFixed(1)}분(구역마다 0.25 ÷ 분당 Δp)`);
      const ft = SEEDS.map((seed) => firstTwo(who, seed));
      log(`[${who}] 첫 2분 사거리 밖 ${(100 * ft.reduce((a, x) => a + x.idle, 0) / ft.length).toFixed(1)}% · 첫 건물 보임 ${ft.map((x) => x.firstSeen).join(',')}틱`);
    }
  });
});

// 한 판 끝까지(11-29 「100배」 · 옮긴 곳 = tmp/x100/probe) — 점수 0 · 목숨 3에서 판이 끝날 때까지(상한 15분, 해금은 목숨 99 · 30분).
//   ARCADE=1 [SEEDS=1,2,3] [PERK_FIRST=<채>] npx vitest run --no-cache tests/arcade-measure.test.ts -t 끝까지
// 사용자 대역 = userBot(지연 6 · 11 · 16 × 연타 5 · 7 · 9 × J5) × 시드 = 27판. 해금 = 기본 봇 목숨 99로 2막까지 든 시간.
// 봇은 게이지가 차고 건물이 머리 위 260px 안이면 필살을 쓴다(사람 흉내). PERK_FIRST = 이른 첫 쪽지 채 수 손잡이(999 = 끔).
// 기준판(11-29, 곡선 p^0.7 · 이른 쪽지 없음): 사용자 판 3.47분 · 끝 구역 1.33 · 쪽지 본 판 33% · 판당 쪽지 0.33 · 첫 쪽지 3.2분 · 2막 0/27 · 해금 9.63분.
// 고친 판(11-29, ACT1.VTERM_EXP 0.9 · PERK_RUN.FIRST 10): 사용자 판 4.53분 · 끝 구역 1.74 · 쪽지 본 판 100% · 판당 쪽지 1.74 · 첫 쪽지 0.89분 · 2막 0/27 · 해금 9.95분.
interface FullRun { min: number; zone: number; act2: boolean; offers: number; firstOffer: number }

function runFull(bot: (s: GameState) => InputFrame, seed: number, lives: number, capMin: number): FullRun {
  const s = makeState({ seed });
  s.lives = lives;
  s.perk = { picked: [], seen: [], offer: null };
  const b = withOffer(bot);
  const r: FullRun = { min: 0, zone: 0, act2: false, offers: 0, firstOffer: -1 };
  const cap = capMin * 3600;
  while (!s.over && s.tick < cap && s.mode !== 'act2') {
    const o = s.perk?.offer;
    const f = o ? b(s) : bot(s);
    const special = !o && s.wazaGauge >= 100 && s.stack !== null && s.stack.y < 260 && s.player.pose !== 'special';
    advance(s, special ? { ...f, special: true } : f);
    for (const e of s.events) {
      if (e.kind !== 'perkOffer') continue;
      if (r.firstOffer < 0) r.firstOffer = s.tick / 3600;
      r.offers += 1;
    }
    s.events.length = 0;
  }
  r.min = s.tick / 3600; r.zone = s.chapter + 1; r.act2 = s.mode === 'act2';
  return r;
}

describe.skipIf(!process.env.ARCADE)('아케이드 한 판 끝까지', () => {
  it('사용자 대역 판 길이 · 쪽지 · 기본 봇 해금', { timeout: 3_600_000 }, () => {
    const log = (line: string) => { console.log(line); if (process.env.OUT) appendFileSync(process.env.OUT, line + '\n'); };
    if (process.env.PERK_FIRST) (PERK_RUN as { FIRST: number }).FIRST = Number(process.env.PERK_FIRST);
    const user: FullRun[] = [];
    const unlock: FullRun[] = [];
    for (const seed of SEEDS) {
      for (const d of [6, 11, 16]) for (const t of [5, 7, 9]) user.push(runFull(userBot(d, t, { J: 5, seed }), seed * 31 + d + t, 3, 15));
      unlock.push(runFull((s) => stageBot(s), seed, 99, 30));
    }
    const avg = (xs: FullRun[], f: (r: FullRun) => number) => xs.reduce((a, r) => a + f(r), 0) / xs.length;
    const seen = user.filter((r) => r.firstOffer >= 0);
    log(`[사용자] n=${user.length} 판 ${avg(user, (r) => r.min).toFixed(2)}분 · 끝 구역 ${avg(user, (r) => r.zone).toFixed(2)} · 쪽지 본 판 ${(100 * seen.length / user.length).toFixed(0)}%`
      + ` · 판당 쪽지 ${avg(user, (r) => r.offers).toFixed(2)} · 첫 쪽지 ${seen.length ? avg(seen, (r) => r.firstOffer).toFixed(2) + '분' : '없음'} · 2막 ${user.filter((r) => r.act2).length}/${user.length}`);
    log(`[해금] n=${unlock.length} 기본 봇 ${avg(unlock, (r) => r.min).toFixed(2)}분 · 2막 ${unlock.filter((r) => r.act2).length}/${unlock.length}`);
  });
});
