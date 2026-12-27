// 인게임 HUD — DOM 오버레이(「B 현장」 11-11). 위 50 한지 띠 한 줄 + 띠 바로 밑 가로 진행 게이지 한 줄. 콤보는 판 위 도장(renderer).
// 가드·필살 게이지는 조작 키 안에 그린다(touch.ts setGuardFill · setSpecialFill, 10-31 옆 게이지 걷음).
// 매 프레임 부르지만 값이 바뀐 칸만 쓴다. 거친 붓 필터는 안 바뀌는 칸(밑줄·일시정지 인장·게이지 테)에만 걸려 있다(style.css).

import type { GameState, OrderId, PerkId } from '../core/types';
import { ACT2, BONUS, CAPTION_MS, ORDER, PERK, PERK_RUN, PLAYER, SCORE, TICK, VIEW } from '../config';
import { CAPTIONS, hudModeLabel, SCREENS } from '../content';
import { ICON } from './icons';
import { fmt } from './ink';
import { mountGuide, RADIO, type GuideView } from './hudGuide';
import { pinTeller } from './runCaps';
import { NOTE_LEFT, noteRight, type Band, type MarkBox } from '../render/notice';
import { arcadeBar, stageBar, type HudBar } from './stageLogic';
import { ghostAt, ghostDone, nextGhost, type GhostMove } from './ghostBar';

/** 고른 쪽지가 날아가는 시간(style.css took과 같다) */
const TAKEN_MS = 360;

/** 띠 가운데 둘째 줄 — head가 있으면 구역 이름 대신 첫 줄에 선다(지시서: 「1-1 회랑 3번지」 + 시계) */
/** sub = 줄이 길어 띠 바로 아래로 내린다 */
export interface HudOp { head?: string; line: string; sub?: boolean }

export interface HudApi {
  /** op = 작전 · 지시서 한 줄(남은 시간 · 다음 도장 / 판 이름 · 시계). 작전이 아니면 생략 */
  /** best = 이 판이 넘을 최고 점수(기록이 남는 아케이드 판만, 아니면 0) — 위 막대 눈금 */
  sync(s: GameState, op?: HudOp | null, best?: number): void;
  /** 판 도중 자막(콤보 이정표·기록 돌파·구역 도달) — CAPTION_MS 뒤 사라진다. 새 자막은 앞 것을 갈아치운다 */
  note(text: string): void;
  /** 떠 있는 자막을 걷는다 — 큰 그림의 얼굴이 그 자리에 앉을 때. 아직 반도 안 떠 있었으면 그 글을 돌려준다(나중에 다시 띄우게) */
  yieldNote(): string;
  /** 지금 떠 있는 자막의 위 · 아래(무대 px) — 판 위 큰 안내 글이 비킨다. 없으면 null */
  noteBand(): Band | null;
  /** 콤보 도장이 자막과 부딪치면 자막이 왼쪽으로 비켜 선다 */
  dodge(mark: MarkBox | null): void;
  /** 가르치는 줄 — 평생 첫 목숨 손실 때 가드(이름 + 작은 한 줄). null = 끈다 */
  teach(label: string | null, sub?: string): void;
  /** 튜토리얼 담당자 무전 — 말풍선 · 누를 키 꼬리표 · 「지금!」(hudGuide.ts). null = 끈다 */
  guide(v: GuideView | null): void;
  /** 담당자 주문 — 위 띠 밑 한 줄. n = 0 새 주문 · 1 해냄 · 2 안 하고 깼다 · 3 건물이 사라졌다. null = 끈다 */
  order(id: OrderId | null, n?: number): void;
}

export type { GuideView };

/** 현장 조건 쪽지 하나 — 붓 이름 + 얻는 것(+ 치르는 것). 왼쪽 = 점프 키 · 오른쪽 = 공격 키(scenes syncFaces가 키 얼굴을 같은 이름으로) */
function perkNote(id: PerkId, k: 'jump' | 'attack'): string {
  const p = PERK[id];
  return `<button type="button" class="hud-perk" data-k="${k}"><b>${p.name}</b><span>${p.gain}</span>${p.cost ? `<span class="cost">${p.cost}</span>` : ''}</button>`;
}

/** 두 쪽지를 고르는 키와 같은 쪽에 놓는다 — 왼손 조작 · 옮긴 배치에선 점프 키가 오른쪽에 있다 */
export function perkPairHtml(o: { a: PerkId; b: PerkId }, jumpRight: boolean): string {
  const jump = perkNote(o.a, 'jump');
  const attack = perkNote(o.b, 'attack');
  return (jumpRight ? attack + jump : jump + attack) + `<p class="hud-pick">${SCREENS.perkPick[jumpRight ? 1 : 0]}</p>`;
}

/** 고르지 않은 칸 금 — 한지 틈 한 줄 위에 먹 실선 한 줄(막대 테와 같은 SVG 안, viewBox 0 0 100 12) */
const cutPath = (cuts: readonly number[]): string => cuts.map((c) => `M${(c * 100).toFixed(1)} 1.5V10.5`).join('');

const pinHint = `<b>${CAPTIONS.pinned}</b><p><i>탈출</i>그냥 빠져나온다</p><p><i>공격</i>아래층을 벤다 · 빗나가면 목숨 −1</p>`;

/** 졸라맨 목숨 하나 — 잃으면 옅은 먹 위에 사선 한 획 */
const life = (on: boolean): string =>
  `<svg viewBox="0 0 16 22"${on ? '' : ' class="lost"'} aria-hidden="true"><use href="#g-life"/>${on ? '' : '<path class="xx" d="M1 3 L15 20"/>'}</svg>`;

/** 게이지 값 — 「남은 88%」 · 「집행기 4000」은 앞말 작게 + 뒷수 크게, 띄어쓰기 없는 보스 이름은 작은 한 줄 */
function markHtml(label: string): string {
  const i = label.lastIndexOf(' ');
  return i < 0 ? `<small>${label}</small>` : `<small>${label.slice(0, i)}</small><b>${label.slice(i + 1)}</b>`;
}

/** 버터바 · 2막 번개 · 바위 단계의 셈(단계 이름은 첫 줄 구역 칸이 말한다) — 층 칸 대신 띠 가운데 둘째 줄에 선다 */
export function phaseCount(s: GameState): string {
  if (s.mode === 'bonus' && s.bonus) return `${s.bonus.destroyed}/${s.bonus.total} · ${Math.ceil(s.bonus.ticksLeft / 60)}초`;
  if (s.mode !== 'act2' || !s.act2c) return '';
  if (s.act2Phase === 'bolt') return `${s.act2c.bolts}/${ACT2.BOLT_COUNT}`;
  return s.act2Phase === 'rock' ? `${s.act2c.rocks}/${ACT2.ROCK_COUNT}` : '';
}

export function mountHud(
  root: HTMLElement,
  handlers: { onPause: () => void; onPerk: (k: 'jump' | 'attack') => void },
): HudApi {
  root.innerHTML = `
    <div class="hud">
      <div class="hud-band">
        <div class="hud-left">
          <div class="hud-row1">
            <span class="hud-lives" data-el="lives" role="img"></span>
            <span class="hud-hat" data-el="hat" role="img" aria-label="안전모" hidden>${ICON.hat}</span>
          </div>
          <b class="hud-floor" data-el="floor"></b>
        </div>
        <div class="hud-mid">
          <span class="hud-zone" data-el="mode"></span>
          <b class="hud-op" data-el="op" hidden></b>
        </div>
        <div class="hud-right">
          <b class="hud-score" data-el="score">0</b>
          <b class="hud-bank" data-el="bank" hidden></b>
        </div>
        <button type="button" class="inkseal hud-pause" aria-label="멈춤"><span class="hud-hit" aria-hidden="true"></span><svg viewBox="0 0 26 26" aria-hidden="true"><path d="M4 2 L11 2 L10 24 L3 24 Z"/><path d="M15 2 L22 2 L23 24 L16 24 Z"/></svg></button>
      </div>
      <svg class="hud-line" viewBox="0 0 360 12" preserveAspectRatio="none" aria-hidden="true"><path d="M0 1 Q150 -1 296 3.5 L306 6 L294 8.5 Q150 11 0 11 Z"/></svg>
      <div class="hud-boss" data-el="boss" role="img" hidden>
        <div class="boss-bar" data-el="boss-bar"><i class="ghost"></i><i class="fill"></i><svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true"><path class="gap" data-el="boss-gap"/><path data-el="boss-cut"/><path d="M0.4 1.3 L99.5 0.8 L99.7 11 L0.6 11.3 Z"/></svg></div>
        <span class="boss-mk" data-el="boss-label"></span>
        <b class="boss-end" data-el="boss-end" hidden></b>
      </div>
      <div class="hud-order" data-el="order" role="status" hidden>${RADIO}<span></span></div>
      <div class="hud-bonus" data-el="bonus" hidden></div>
      <div class="hud-cap" data-el="cap" hidden></div>
      <div class="hud-note" data-el="note" role="status" hidden></div>
      <div class="hud-teach" data-el="teach" hidden></div>
      <div class="hud-pin" data-el="pin" hidden>${pinHint}</div>
      <div class="hud-offer" data-el="offer" hidden></div>
      <div class="hud-offer hud-taken" data-el="taken" aria-hidden="true" hidden></div>
    </div>
  `;

  const el = (name: string): HTMLElement => root.querySelector(`[data-el="${name}"]`) as HTMLElement;
  const hudEl = root.querySelector('.hud') as HTMLElement;
  const scoreEl = el('score');
  scoreEl.addEventListener('animationend', () => scoreEl.classList.remove('bump'));
  const livesEl = el('lives');
  const hatEl = el('hat');
  const bankEl = el('bank');
  const modeEl = el('mode');
  const floorEl = el('floor');
  const bossWrap = el('boss');
  const bossLabel = el('boss-label');
  const bossBar = el('boss-bar');
  const bossCuts = [el('boss-gap'), el('boss-cut')];
  const bossEnd = el('boss-end');
  const bonusEl = el('bonus');
  const capEl = el('cap');
  const pinEl = el('pin');
  const tellPin = pinTeller();
  const opEl = el('op');
  const noteEl = el('note');
  const teachEl = el('teach');
  const offerEl = el('offer');
  const takenEl = el('taken');
  let takenTimer = 0;
  const orderEl = el('order');
  const orderText = orderEl.querySelector('span') as HTMLElement;
  let orderTimer = 0;
  let orderSaid = 0; // 담당자 대꾸를 돌려 쓴다
  let noteTimer = 0;
  let noteBorn = 0;
  let noteAlt = false;
  let noteEnd: number = VIEW.W; // 자막 글의 오른쪽 끝(무대 x)
  let noteAt: Band = [0, 0];
  let teaching = false;
  let teachHtml = '';
  let guiding = false;
  const radio = mountGuide(root, hudEl);

  capEl.textContent = CAPTIONS.combo999;

  const pauseBtn = root.querySelector('.hud-pause') as HTMLButtonElement;
  pauseBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
  pauseBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    handlers.onPause();
  });

  // 쪽지를 누르면 그 쪽 키를 누른 것으로(scenes가 다음 표본에 넣는다 — 손 놓음 셈은 core가 같이 본다)
  offerEl.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
  offerEl.addEventListener('click', (e) => {
    const k = (e.target as HTMLElement).closest<HTMLElement>('[data-k]')?.dataset.k;
    if (k !== 'jump' && k !== 'attack') return;
    e.preventDefault();
    e.stopPropagation();
    handlers.onPerk(k);
  });

  /** 고른 쪽지는 먹으로 뒤집혀 졸라맨에게 날아가고, 안 고른 쪽지는 접힌다 — 그냥 사라지면 무엇을 골랐는지, 저절로 골라진 건지 모른다 */
  function showTaken(s: GameState, k: 'jump' | 'attack'): void {
    window.clearTimeout(takenTimer);
    takenEl.replaceChildren(...[...offerEl.querySelectorAll<HTMLElement>('.hud-perk')].map((note, i) => {
      const slip = document.createElement('div');
      slip.className = `hud-perk ${note.dataset.k === k ? 'took' : 'left'}`;
      slip.innerHTML = note.innerHTML;
      slip.style.setProperty('--dx', `${i ? -86 : 86}px`); // 쪽지 가운데(95 · 265)에서 졸라맨(180)까지
      slip.style.setProperty('--dy', `${VIEW.GROUND_Y - Math.min(200, s.player.y) - PLAYER.H / 2 - 236}px`);
      return slip;
    }));
    takenEl.hidden = false;
    takenTimer = window.setTimeout(() => { takenEl.hidden = true; }, TAKEN_MS);
  }

  let lastOffer = '';
  let lastPair: { a: PerkId; b: PerkId } | null = null;
  let lastLeft = '';
  let lastScore = -1;
  let lastLives = -1;
  let lastHat: boolean | null = null;
  let lastBank = 0;
  let lastCap = false;
  let lastMode = '';
  let lastOp = '';
  let lastFloor = '';
  let lastBonus = '';
  let lastBoss = '';
  // 막대 피해 잔상 — 줄 때만 옛 자리에 옅은 먹 조각이 남았다 따라온다(ghostBar.ts)
  let ghost: GhostMove | null = null;
  let ghostKind = '';
  let ghostFill = 0;
  let lastG = '';

  function floorText(s: GameState): string {
    const st = s.stack;
    if (!st || st.floors.length === 0) return '';
    if (st.floors[0].mat === 'bell') return `종 ${st.floors.length}개`; // 안 깎이는 종의 속값(999)은 안 보인다
    const seg = st.floors[0].segs[0];
    return `${st.floors.length}층 ${seg?.hp ?? 0}/${seg?.maxHp ?? 0}`; // 남은 층 · 맨 아래층 남은 내구
  }

  return {
    note(text: string): void {
      window.clearTimeout(noteTimer);
      noteEl.textContent = text;
      noteEl.style.left = noteEl.style.right = '';
      noteEl.classList.remove('in-a', 'in-b'); // 튀어 들어오는 움직임이 붙기 전에 폭을 잰다
      noteEl.hidden = false;
      const range = document.createRange();
      range.selectNodeContents(noteEl);
      const k = noteEl.offsetWidth ? noteEl.getBoundingClientRect().width / noteEl.offsetWidth : 1; // 무대 배율
      noteEnd = (VIEW.W + range.getBoundingClientRect().width / k) / 2;
      noteAt = [noteEl.offsetTop, noteEl.offsetTop + noteEl.offsetHeight];
      noteAlt = !noteAlt;
      noteEl.classList.add(noteAlt ? 'in-a' : 'in-b');
      noteTimer = window.setTimeout(() => { noteEl.hidden = true; }, CAPTION_MS);
      noteBorn = performance.now();
    },
    yieldNote(): string {
      if (noteEl.hidden) return '';
      window.clearTimeout(noteTimer);
      noteEl.hidden = true;
      return performance.now() - noteBorn < CAPTION_MS / 2 ? noteEl.textContent ?? '' : '';
    },
    noteBand: () => (noteEl.hidden ? null : noteAt),
    dodge(mark): void {
      if (noteEl.hidden) return;
      const end = noteRight(noteAt, mark, noteEnd);
      if (end === noteEnd) return;
      noteEnd = end;
      noteEl.style.left = `calc(var(--fr-x, 0px) + ${NOTE_LEFT}px)`;
      noteEl.style.right = `calc(var(--fr-x, 0px) + ${VIEW.W - Math.round(end)}px)`;
    },
    teach(label: string | null, sub?: string): void {
      const html = label === null ? '' : `${label}${sub ? `<small>${sub}</small>` : ''}`;
      if (html === teachHtml) return;
      teachHtml = html;
      teaching = label !== null;
      teachEl.hidden = !teaching || guiding;
      teachEl.innerHTML = html;
      if (teaching) pinEl.hidden = true;
    },
    guide(v: GuideView | null): void {
      radio.set(v);
      if (guiding === (v !== null)) return;
      guiding = v !== null;
      teachEl.hidden = !teaching || guiding; // 말풍선이 떠 있으면 판 위 글은 말풍선 하나만
      if (guiding) pinEl.hidden = true;
    },
    order(id: OrderId | null, n = 0): void {
      window.clearTimeout(orderTimer);
      if (id === null || n === 3) { orderEl.hidden = true; return; }
      const T = SCREENS.order;
      if (n === 0) orderText.textContent = T.ask[id];
      else {
        const miss = id === 'quick' ? T.late : T.miss;
        const say = n === 1 ? T.done : miss;
        orderText.textContent = say[orderSaid++ % say.length] + (n === 1 ? ` +${fmt(ORDER.PTS)}점` : '');
        orderTimer = window.setTimeout(() => { orderEl.hidden = true; }, n === 1 ? 1300 : 1000);
      }
      orderEl.classList.toggle('ok', n === 1);
      orderEl.hidden = false;
    },
    sync(s: GameState, op?: HudOp | null, best = 0): void {
      const until = s.order?.now?.until;
      if (until !== undefined) { // 시간 주문 — 남은 초를 센다
        const say = `${SCREENS.order.ask.quick} · ${Math.max(0, Math.ceil((until - s.tick) / 60))}`;
        if (orderText.textContent !== say) orderText.textContent = say;
      }
      if (s.score !== lastScore) {
        // 큰 몫(완파 5000 · 콤보가 높은 타격)이 들어오면 숫자가 한 번 튄다(9판). 튀는 중엔 다시 걸지 않는다 — 연타에 떨지 않게
        if (lastScore >= 0 && s.score - lastScore >= SCORE.DESTROY_BONUS && !scoreEl.classList.contains('bump')) scoreEl.classList.add('bump');
        lastScore = s.score;
        scoreEl.textContent = fmt(s.score);
        scoreEl.classList.toggle('long', s.score >= 10_000_000);
      }
      if (s.lives !== lastLives) {
        const lost = lastLives > s.lives && lastLives >= 0;
        lastLives = s.lives;
        // 시작 장비로 늘어난 목숨은 그만큼 칸이 는다. 잃으면 칸째 사라지고 기본 셋만 빈 칸으로 남는다
        const cap = Math.max(PLAYER.LIVES, s.lives);
        let h = '';
        for (let i = 0; i < cap; i++) h += life(i < s.lives);
        livesEl.innerHTML = h;
        livesEl.setAttribute('aria-label', `목숨 ${Math.max(0, s.lives)}`);
        // 9판: 방금 잃은 칸은 사선이 그어지며 한 번 튀고, 하나 남으면 그 칸이 숨 쉰다(깜빡임 없이 크기만 · 한 봉우리)
        const icons = livesEl.children;
        if (lost && s.lives >= 0 && icons[s.lives]) icons[s.lives].classList.add('now');
        if (s.lives === 1 && s.mode !== 'training') icons[0]?.classList.add('last');
      }
      if (s.wazaBank !== lastBank) {
        lastBank = s.wazaBank;
        bankEl.hidden = s.wazaBank <= 0;
        bankEl.textContent = `필살 +${s.wazaBank}`;
      }
      if (s.hat !== lastHat) {
        lastHat = s.hat;
        hatEl.hidden = !s.hat;
      }

      // 가운데 두 줄 — 첫 줄 구역(2막 단계 · 버터바 · 야근) 또는 판 이름, 둘째 줄 작전 · 지시서 시계 · 2막 셈
      const mt = op?.head ?? hudModeLabel(s.mode, s.chapter, s.act2Phase, s.tick);
      if (mt !== lastMode) {
        lastMode = mt;
        modeEl.textContent = mt;
      }
      const pc = phaseCount(s);
      const ot = op?.line || pc;
      if (ot !== lastOp) {
        lastOp = ot;
        opEl.hidden = !ot;
        opEl.textContent = ot;
        // 특별작전 줄(「85초 · 0/10채 B」)은 띠 가운데에 안 들어간다 — 띠 바로 아래 오른쪽 한 줄로 내린다
        hudEl.classList.toggle('op-sub', !!op?.sub);
      }
      const ft = pc ? '' : floorText(s); // 번개 · 바위 단계엔 층 대신 셈이 가운데에 선다
      if (ft !== lastFloor) {
        lastFloor = ft;
        floorEl.textContent = ft;
      }

      // 콤보 수는 판 위 타격 자리에 캔버스로 찍는다(renderer 콤보 도장) — HUD엔 999 카운터스톱 자막만
      const cap = s.combo >= 999;
      if (cap !== lastCap) {
        lastCap = cap;
        capEl.hidden = !cap;
      }

      // 가로 게이지 — 스테이지는 진행(대본 칸 · 보스 남은 몸), 아케이드는 1막 진행 · 2막 남은 단계 · 집행기 체력
      const bar: HudBar | null = s.stage ? stageBar(s) : arcadeBar(s, best);
      const barKey = bar ? `${bar.label}|${bar.fill}|${bar.n}|${bar.end}|${bar.mark ?? ''}` : '';
      if (barKey !== lastBoss) {
        lastBoss = barKey;
        bossWrap.hidden = !bar;
        if (bar) {
          bossWrap.style.setProperty('--f', String(bar.fill));
          bossWrap.style.setProperty('--n', String(bar.n));
          bossBar.classList.toggle('best', bar.mark !== undefined);
          if (bar.mark !== undefined) bossWrap.style.setProperty('--b', String(bar.mark));
          bossWrap.setAttribute('aria-label', `${bar.end} ${bar.label}`.trim());
          bossLabel.innerHTML = markHtml(bar.label);
          bossLabel.hidden = !bar.label.includes(' '); // 숫자 없는 보스 이름(「종탑」)은 띠 가운데가 이미 보인다
          bossBar.classList.toggle('notched', bar.n > 1 && !bar.cuts);
          const cuts = cutPath(bar.cuts ?? []);
          for (const p of bossCuts) p.setAttribute('d', cuts);
          bossEnd.hidden = !bar.end;
          bossEnd.textContent = bar.end;
        }
      }

      // 피해 잔상 — 채움이 줄면 옛 자리에서 버티다 따라온다. 시간은 판 틱이라 멈춤에 같이 멎는다
      if (!bar) {
        ghost = null;
        ghostKind = '';
      } else {
        const now = s.tick * TICK;
        const kind = `${bar.n}|${bar.end}`;
        if (!ghost || kind !== ghostKind) {
          ghostKind = kind;
          ghost = nextGhost(null, bar.fill, bar.fill, now);
        } else if (bar.fill !== ghostFill) {
          ghost = nextGhost(ghost, ghostFill, bar.fill, now);
        }
        ghostFill = bar.fill;
        const chasing = !ghostDone(ghost, now) && ghost.from !== ghost.to;
        const g = chasing ? ghostAt(ghost, now) : bar.fill;
        const gs = g.toFixed(3);
        if (gs !== lastG) {
          lastG = gs;
          bossWrap.style.setProperty('--g', gs);
        }
        bossBar.classList.toggle('chasing', chasing);
      }

      // 제목은 첫 버터바가 나오기 전까지만 — 내내 두면 내려오는 버터바 위에 글이 겹친다. 셈은 띠 가운데가 든다
      if (s.mode === 'bonus' && s.bonus && s.bonus.ticksLeft > BONUS.DURATION_TICKS - BONUS.BANNER_TICKS) {
        const t = SCREENS.butter.bannerHud;
        if (t !== lastBonus) {
          lastBonus = t;
          bonusEl.hidden = false;
          bonusEl.innerHTML = t;
        }
      } else if (!bonusEl.hidden) {
        bonusEl.hidden = true;
        lastBonus = '';
      }

      pinEl.hidden = !tellPin(s) || teaching || guiding; // 가르치는 동안은 가르치는 줄 하나만

      const o = s.perk?.offer ?? null;
      const ok = o ? `${o.a}|${o.b}` : '';
      if (ok !== lastOffer) {
        lastOffer = ok;
        const took = lastPair && !o ? s.perk?.picked.at(-1) : undefined;
        if (lastPair && took && (took === lastPair.a || took === lastPair.b)) showTaken(s, took === lastPair.a ? 'jump' : 'attack');
        else takenEl.hidden = true;
        lastPair = o;
        offerEl.hidden = !o;
        if (o) noteEl.hidden = true; // 떠 있던 자막이 두 쪽지 틈으로 비친다
        const keyX = (id: string): number => document.getElementById(id)?.getBoundingClientRect().left ?? 0;
        offerEl.innerHTML = o ? perkPairHtml(o, keyX('btn-jump') > keyX('btn-attack')) : '';
      }
      // 안 고르면 왼쪽이 된다(PERK_RUN.AUTO) — 그 남은 몫을 왼쪽 쪽지 밑 먹 선 길이로(9판). 0.01 단위로만 고친다
      const left = o ? Math.max(0, 1 - o.t / PERK_RUN.AUTO).toFixed(2) : '';
      if (left !== lastLeft) { lastLeft = left; offerEl.style.setProperty('--left', left || '1'); }
    },
  };
}

/** HUD 레이어가 없으면 #stage에 만들어 붙인다. */
export function ensureHudLayer(): HTMLElement {
  let el = document.getElementById('hud-layer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'hud-layer';
    el.className = 'ui-layer';
    document.getElementById('stage')?.appendChild(el);
  }
  return el;
}
