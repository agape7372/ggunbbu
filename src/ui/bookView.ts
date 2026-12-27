// 도감 — 「먹 한 획」. 접두사 bk-. 상점과 같은 겉 틀(overlay metaScreen) 안의 스크롤 칸.
// 묶음: 무기 · 대검 · 필살 · 마스크 · 꾸미기(졸라맨 · 칼빛 · 효과글자) · 보급품. 칸마다 번호(No.01~), 묶음 머리에 모은 수 · 다 모으면 「완」 도장.
// 가진 것 = 먹 그림 + 이름 + (무기) 등급 / 안 가진 것 = 옅은 먹 실루엣 + 이름 + 나오는 곳 한 줄. 고유 설정 · 쓰임 · 능력치는 가졌을 때만 열린다.
// 칸을 누르면 overlay가 가운데 팝업(bookPopup — 도감 한 쪽)을 열고, 안의 이전 · 다음으로 칸을 넘긴다.
// 그림은 새로 그리지 않는다 — 칼 = ink.swordSvg, 필살·마스크·꾸미기 = shopArt, 보급품 = icons.ICON.
// 글은 content/lore.ts(LORE)가 채우고, 빈 항목은 기존 설명(WEAPON_COPY.desc 등)으로 메운다.

import './book.css';
import { GUEST, HAT, SIGHT, SUPPLY, WEAPON } from '../config';
import { SIGHT_NAME } from '../content/juice';
import { FX_SLOT_COPY, GUEST_NAME, ITEM_COPY, MASK_COPY, REGIONS, regionOf, TIER_COPY, WAZA_COPY, WEAPON_COPY } from '../content/world';
import { LORE } from '../content/lore';
import type { GuestId, ItemId, SightId, Theme } from '../core/types';
import { COSMETIC_ORBIT_COST, MASK_DUST_COST, ORBIT_COSTS, SCORE_WEAPONS, WAZA_ORBIT_COST, byClear, WEAPON_DUST_COST } from '../meta/economy';
import type { Loadout, WeaponId } from '../meta/types';
import { BLADE_IDS, BODY_IDS, DEFAULT_OWNED_IDS, GREATSWORD_IDS, LETTERS_IDS, LOOK_EARNED, SCORE_WEAPON_IDS, WAZA_IDS, WEAPON_IDS, isOwned } from '../meta/loadout';
import { SAMPLE_MASK, wornMask } from '../meta/mask';
import { ACHIEVES } from '../meta/missions';
import { RECENT_MAX, recentGain } from '../meta/recentRuns';
import { FX_SLOTS, WEAPON_TIER, filledSlots, type Tier } from '../meta/tier';
import { escapeHtml } from './html';
import { ICON } from './icons';
import { fmt, frameSvg, swordSvg, reduceMotion } from './ink';
import { rewardHtml } from './rewardFx';
import { guestArt, lettersArt, maskedArt, playerArt, restoreLook, sightArt, vaultArt, wazaArt } from './shopArt';

export type BookSlot = 'weapon' | 'waza' | 'mask' | 'body' | 'blade' | 'letters' | 'item' | 'vault' | 'guest' | 'sight';

export interface BookEntry {
  /** 칸 키 — 'weapon:iron' 꼴(가면은 가면마다 'mask:<id>') */
  key: string;
  /** 도감 번호 1부터, 묶음을 넘어 이어진다 */
  no: number;
  slot: BookSlot;
  id: string;
  name: string;
  has: boolean;
  /** 나오는 곳 한 줄 — 먼지 450 · 궤도조각 80 · 기본 · 보급 상자 */
  how: string;
  tier?: Tier;
  /** 가면 그림(도트판 문자열). 없으면 저장된 maskArt 하나 */
  art?: string;
  /** 사용자가 이름을 지은 가면 — 이름을 서브셋 글꼴이 아니라 시스템 글꼴(.uname, shop.css)로 그린다 */
  user?: boolean;
}

export interface BookGroup {
  id: string;
  title: string;
  /** 있으면 이 이름이 큰 머리, title은 작은 소머리(꾸미기 아래 졸라맨 · 칼빛 · 효과글자) */
  head?: string;
  entries: BookEntry[];
}

/** 가진 가면 하나(meta/mask.ts ownedMasks가 내는 꼴) */
export interface BookMask {
  id: string;
  name: string;
  art: string;
}

const RECORD = new Set<string>(SCORE_WEAPON_IDS);
const GREAT = new Set<string>([...GREATSWORD_IDS, ...SCORE_WEAPON_IDS]); // 점수 무기도 대검 칸(맨 뒤)
const TOOLS: readonly WeaponId[] = WEAPON_IDS.filter((w) => !GREAT.has(w));
const ITEMS: readonly ItemId[] = ['hat', ...SUPPLY.ROTATION];

const LOOKS = [
  { slot: 'body', title: '졸라맨', ids: BODY_IDS, names: { ink: '먹물', amber: '호박', slate: '석판' } },
  { slot: 'blade', title: '칼빛', ids: BLADE_IDS, names: { wire: '철사', rebar: '철근', crescent: '초승달' } },
  { slot: 'letters', title: '효과글자', ids: LETTERS_IDS, names: { flyer: '전단지', stamp: '도장', orbit: '궤도' } },
  // 꾸러미 · 실적 꾸미기의 이름은 LOOK_EARNED가 들고 있다
] as const;

/** 꾸미기엔 기존 설명이 없다 — 쓰임 한 줄만 여기서 */
const LOOK_USE: Readonly<Record<'body' | 'blade' | 'letters', string>> = {
  body: '졸라맨 선 색을 바꾼다.',
  blade: '칼빛 색을 바꾼다.',
  letters: '콤보 50 전 숫자 색을 바꾼다.',
};

const KIND: Readonly<Record<BookSlot, string>> = {
  weapon: '무기', waza: '필살', mask: '마스크', body: '꾸미기 · 졸라맨', blade: '꾸미기 · 칼빛', letters: '꾸미기 · 효과글자', item: '보급품', vault: '금고 문', guest: '딸려 온 것', sight: '구역 명물',
};

/** 금고 문 — 구역마다 쇠붙이가 다르다(9판). 그 구역에서 금고를 처음 열면 채워진다(save.vaultDoors) */
const VAULT_DOOR: Readonly<Record<Theme, string>> = { europe: '다이얼 금고', asia: '자물쇠 궤짝', eastasia: '빗장 금고', modern: '번호판 금고' };

/** 판에서 처음 깨거나 열어야 찍히는 칸 — 가진 물건(isOwned)이 아니라 찾은 기록이다. 못 찾은 칸의 한 줄 */
const LOCK_LINE: Partial<Record<BookSlot, string>> = { vault: '그 구역 금고를 열면 채워진다.', guest: '이것이 붙은 층을 깨면 채워진다.', sight: '구역 끝에 내려올 때 깨면 채워진다. 구역마다 둘 중 하나가 온다.' };
const FOUND: ReadonlySet<BookSlot> = new Set(Object.keys(LOCK_LINE) as BookSlot[]);

function howOf(slot: BookSlot, id: string): string {
  if (slot === 'vault') return `${REGIONS.find((r) => r.theme === id)?.name ?? ''} 금고`; // 아케이드 · 구역 작전 둘 다에 나온다
  if (slot === 'sight') return regionOf(SIGHT.ALL.indexOf(id as SightId) % SIGHT.BY_ZONE.length).name;
  if (slot === 'guest') return REGIONS.find((r) => GUEST.BY[r.theme].some(([g]) => g === id))?.name ?? '';
  if (slot === 'item') return id === 'hat' ? `콤보 ${HAT.COMBO_AT.join(' · ')}` : '보급 상자';
  if (DEFAULT_OWNED_IDS.includes(id)) return '기본';
  if (LOOK_EARNED[id]) return LOOK_EARNED[id].how;
  const rec = SCORE_WEAPONS.find((w) => w.id === id);
  if (rec && byClear(rec)) return '집행기 격파';
  if (rec) return `${rec.track ? '야근' : '기록'} ${fmt(rec.score / 10_000)}만 점`; // 아케이드 최고 기록 문턱 · 도감 칸 폭(360에서 73px) 한 줄
  if (slot === 'weapon') return `먼지 ${fmt(WEAPON_DUST_COST[id] ?? 0)}`;
  if (slot === 'mask') return `먼지 ${fmt(MASK_DUST_COST)}`;
  if (slot === 'waza') return `궤도조각 ${ORBIT_COSTS[id] ?? WAZA_ORBIT_COST}`;
  return `궤도조각 ${COSMETIC_ORBIT_COST}`;
}

function entry(owned: ReadonlySet<string>, slot: BookSlot, id: string, name: string): BookEntry {
  const has = slot === 'item' || (FOUND.has(slot) ? owned.has(`${slot}:${id}`) : isOwned(owned, slot, id)); // 보급품은 늘 아는 것으로 친다
  const e: BookEntry = { key: `${slot}:${id}`, no: 0, slot, id, name, has, how: howOf(slot, id) };
  if (slot === 'weapon') e.tier = WEAPON_TIER[id as WeaponId];
  return e;
}

/** 칸 목록 — 묶음 · 가짐 여부 · 번호. DOM 없음.
 *  masks = 가진 가면들(있으면 가면마다 칸 하나). 없으면 지금 구조(저장된 가면 그림 하나) */
export function bookGroups(owned: ReadonlySet<string>, masks?: readonly BookMask[]): BookGroup[] {
  const w = (ids: readonly WeaponId[]): BookEntry[] => ids.map((id) => entry(owned, 'weapon', id, WEAPON_COPY[id].name));
  const maskEntries: BookEntry[] = masks?.length
    ? masks.map((m) => ({ ...entry(owned, 'mask', m.id, m.name), has: true, art: m.art, user: true }))
    : [entry(owned, 'mask', 'mask', MASK_COPY.name)];
  const groups: BookGroup[] = [
    { id: 'tools', title: '무기', entries: w(TOOLS) },
    { id: 'greats', title: '대검', entries: w([...GREATSWORD_IDS, ...SCORE_WEAPON_IDS]) },
    { id: 'waza', title: '필살', entries: WAZA_IDS.map((id) => entry(owned, 'waza', id, WAZA_COPY[id].name)) },
    { id: 'mask', title: '마스크', entries: maskEntries },
    ...LOOKS.map((g) => ({
      id: g.slot,
      title: g.title,
      head: '꾸미기',
      entries: g.ids.map((id) => entry(owned, g.slot, id, (g.names as Record<string, string>)[id] ?? LOOK_EARNED[id].name)),
    })),
    { id: 'item', title: '보급품', entries: ITEMS.map((id) => entry(owned, 'item', id, ITEM_COPY[id].name)) },
    // 맨 뒤 — 앞 칸 번호가 그대로다
    { id: 'vault', title: '금고 문', entries: REGIONS.map((r) => entry(owned, 'vault', r.theme, VAULT_DOOR[r.theme])) },
    { id: 'guest', title: '딸려 온 것', entries: GUEST.ORDER.map((id) => entry(owned, 'guest', id, GUEST_NAME[id])) },
    { id: 'sight', title: '구역 명물', entries: SIGHT.ALL.map((id) => entry(owned, 'sight', id, SIGHT_NAME[id])) },
  ];
  let n = 0;
  for (const g of groups) for (const e of g.entries) e.no = ++n;
  return groups;
}

/** 모은 것 / 전체 (묶음 하나 또는 전체) */
export function bookCount(groups: readonly BookGroup[]): { have: number; total: number } {
  const all = groups.flatMap((g) => g.entries);
  return { have: all.filter((e) => e.has).length, total: all.length };
}

const noText = (n: number): string => `${String(n).padStart(2, '0')}번`;

/* ── 그림 ── */

interface Ctx {
  loadout: Loadout;
  maskArt: string;
}

const ITEM_ICON: Readonly<Record<ItemId, string>> = { hat: ICON.hat, coffee: ICON.coffee, gloves: ICON.gloves, dust: ICON.sack };

/** 캔버스로 찍은 그림 주소(없으면 빈 문자열) */
function artUrl(e: BookEntry, c: Ctx): string {
  const look3 = { weapon: c.loadout.weapon, body: c.loadout.body, blade: c.loadout.blade };
  switch (e.slot) {
    case 'waza': return wazaArt(e.id, look3, !e.has); // 못 가진 칸은 건물 · 달 없는 잠금 판(실루엣이 덩어리가 안 되게)
    case 'mask': return maskedArt(look3, e.has ? wornMask(e.art ?? c.maskArt) : SAMPLE_MASK);
    case 'body': return playerArt({ ...look3, body: e.id, pose: 'idle' });
    case 'blade': return playerArt({ ...look3, blade: e.id, pose: 'special' });
    case 'letters': return lettersArt(e.id);
    case 'vault': return vaultArt(e.id as Theme);
    case 'guest': return guestArt(e.id as GuestId);
    case 'sight': return sightArt(e.id as SightId);
    default: return '';
  }
}

/** 그림 한 장 — 가졌으면 그대로, 못 가졌으면 알파를 마스크로 쓴 옅은 먹 실루엣 */
function artHtml(e: BookEntry, c: Ctx, big = false): string {
  if (e.slot === 'weapon') return swordSvg(e.id, big ? 'bk-sw big' : 'bk-sw');
  if (e.slot === 'item') return ITEM_ICON[e.id as ItemId];
  const url = artUrl(e, c);
  if (!url) return '';
  return e.has ? `<img class="bk-img" src="${url}" alt="" draggable="false">` : `<span class="bk-sil" style="--art:url(&quot;${url}&quot;)"></span>`;
}

/* ── 칸 ── */

const tierTag = (t: Tier): string => `<span class="bk-tier t-${t}">${TIER_COPY[t]}</span>`;

/** 칼 이름은 앞말만(대검은 소머리가 「대검」) */
const shortName = (e: BookEntry): string => e.name.replace(/ 대검$/, '');

/** 얻는 길 — 상점 장비 · 꾸러미 · 이달의 현장. 실적(도감 칸 · 신입 수료)과 보급품은 바로가기가 없다 */
function routeOf(e: BookEntry): BookGo | undefined {
  const how = LOOK_EARNED[e.id]?.how;
  if (e.slot === 'item' || FOUND.has(e.slot) || RECORD.has(e.id)) return undefined; // 점수 무기는 상점에서 못 산다
  if (!how) return 'gear';
  if (how.includes('특근')) return 'season';
  return /^(도감|신입 수료)/.test(how) ? undefined : 'pack';
}

const TIER_EDGE: Readonly<Record<Tier, string>> = { common: 'dim', fine: 'ink', rare: 'navy', legend: 'gold' };

/** 칸 테두리 — 무기는 등급(연먹 · 먹 · 남 · 금), 가진 꾸러미 · 특근 꾸미기는 금 */
function edgeOf(e: BookEntry): string {
  if (e.tier) return TIER_EDGE[e.tier];
  const go = routeOf(e);
  return e.has && (go === 'pack' || go === 'season') ? 'gold' : '';
}

/** 캔버스로 찍는 그림 — 칸이 화면 근처에 들어올 때 채운다(칸 높이는 CSS가 잡아 둔다) */
const LAZY: ReadonlySet<BookSlot> = new Set(['waza', 'mask', 'body', 'blade', 'letters', 'vault', 'guest', 'sight']);

function cellHtml(e: BookEntry, c: Ctx): string {
  const label = `${noText(e.no)} ${e.name}${e.tier ? ` ${TIER_COPY[e.tier]}` : ''}${e.has ? '' : ', 아직 없음'}`;
  const edge = edgeOf(e);
  return `<button type="button" class="bk-cell k-${e.slot} ${e.has ? 'is-have' : 'is-no'}${edge ? ` edge e-${edge}` : ''}" data-book="${e.key}" aria-label="${escapeHtml(label)}" style="--i:${e.no}">
    <span class="bk-no">${noText(e.no)}</span>
    <span class="bk-art"${LAZY.has(e.slot) ? ' data-lazy' : ''}>${LAZY.has(e.slot) ? '' : artHtml(e, c)}</span>
    <span class="bk-name${e.user ? ' uname' : ''}">${escapeHtml(e.slot === 'weapon' ? shortName(e) : e.name)}</span>
    ${e.tier ? tierTag(e.tier) : ''}
    ${e.has ? '' : `<span class="bk-how">${escapeHtml(e.how)}</span>`}
  </button>`;
}

/** 묶음 머리 한 줄 — 이름 + 모은 수 + 다 모았으면 「완」 도장 */
function headHtml(tag: 'h3' | 'p', cls: string, title: string, es: readonly BookEntry[]): string {
  const have = es.filter((e) => e.has).length;
  const done = have === es.length ? '<i class="bk-done" aria-label="다 모음">완</i>' : '';
  return `<${tag} class="${cls}"><span>${title}</span><small>${have}/${es.length}</small>${done}</${tag}>`;
}

type BookTab = 'col' | 'rec';
const BOOK_TABS: readonly { id: BookTab; name: string }[] = [{ id: 'col', name: '수집' }, { id: 'rec', name: '경력' }];
let bookTab: BookTab = 'col';

/** 탭 전환 — 다시 그리지 않고 칸 묶음 · 증명서 중 하나만 보인다 */
function showTab(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('.bk-pane').forEach((p) => { p.hidden = p.dataset.pane !== bookTab; });
  root.querySelectorAll<HTMLElement>('[data-bk-tab]').forEach((b) => {
    const on = b.dataset.bkTab === bookTab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
  });
  root.scrollTop = 0;
}

let bookIO: IntersectionObserver | null = null;

/** 찍는 그림을 보이는 칸부터 채운다. 화면에 안 보이는 칸(다른 탭 · 먼 아래)은 그리지 않는다.
 *  채운 묶음마다 끝에 restoreLook — 찍기가 바꾼 졸라맨 전역 상태를 장착대로 되돌린다(상점과 같은 이유) */
function fillArt(root: HTMLElement, groups: readonly BookGroup[], ctx: Ctx): void {
  bookIO?.disconnect();
  bookIO = null;
  const byKey = new Map(groups.flatMap((g) => g.entries).map((e) => [e.key, e]));
  const fill = (el: HTMLElement): void => {
    const e = byKey.get(el.closest('[data-book]')?.getAttribute('data-book') ?? '');
    el.removeAttribute('data-lazy');
    if (e) el.innerHTML = artHtml(e, ctx);
  };
  const els = [...root.querySelectorAll<HTMLElement>('[data-lazy]')];
  if (typeof IntersectionObserver === 'undefined') { // 관찰자가 없는 환경 — 한꺼번에
    els.forEach(fill);
    restoreLook(ctx.loadout);
    return;
  }
  const io = new IntersectionObserver((list) => {
    let n = 0;
    for (const it of list) {
      if (!it.isIntersecting) continue;
      io.unobserve(it.target);
      fill(it.target as HTMLElement);
      n++;
    }
    if (n) restoreLook(ctx.loadout);
  }, { root, rootMargin: '200px 0px' });
  bookIO = io;
  els.forEach((el) => io.observe(el));
}

let last: { groups: BookGroup[]; ctx: Ctx } | null = null;

/** 내 기록 — 도감 맨 위. 칭호는 받은 실적에서 나온다 */
export interface RecordView {
  /** 가진 칭호(낮은 것부터). 맨 뒤가 대표 */
  titles: readonly string[];
  titleTotal: number;
  rank: string;
  /** 경력증명서 맨 위 큰 숫자 셋 */
  big: readonly (readonly [string, string])[];
  /** 최근 아케이드 점수, 오래된 것부터 */
  recent: readonly number[];
  rows: readonly (readonly [string, string])[];
}

/** 최근 판을 건물 줄로 — 높이가 점수, 제일 높은 채는 진한 먹에 깃발. 세 판부터 보인다 */
function recentHtml(list: readonly number[]): string {
  if (list.length < 3) return '';
  const top = Math.max(...list);
  const best = list.lastIndexOf(top);
  const gain = recentGain(list);
  const towers = list.map((n, i) => {
    const h = Math.round(8 + (n / top) * 44);
    const x = i * 24 + 3;
    let windows = '';
    for (let y = 60 - h + 5; y < 54; y += 8) windows += `M${x + 4} ${y}h3v3h-3zM${x + 11} ${y}h3v3h-3z`;
    const body = `M${x} 60V${60 - h}h18V60z${windows}`;
    if (i !== best) return `<path d="${body}"/>`;
    return `<path class="top" d="${body}M${x + 8} ${60 - h}v-12h9l-3 3 3 3h-7.8v6z"/>`;
  }).join('');
  return `<figure class="bk-rrun">
    <figcaption><span>최근 ${list.length}판</span>${gain ? `<b>앞 판들보다 ${gain}% 높다</b>` : ''}</figcaption>
    <svg viewBox="0 -5 ${RECENT_MAX * 24} 66" role="img" aria-label="최근 점수 ${list.map(fmt).join(', ')}">${towers}<path class="gnd" d="M0 60.5H${RECENT_MAX * 24}"/></svg>
  </figure>`;
}

/** 경력증명서 — 한지 서류. 먹 이중선 틀 · 대표 칭호(성명 자리) · 큰 숫자 셋 · 표 · 받은 칭호 · 직인 */
function recordHtml(r: RecordView): string {
  const main = r.titles[r.titles.length - 1];
  const rest = r.titles.slice(0, -1).reverse().map(escapeHtml).join(' · ');
  const big = r.big.map(([k, v]) => `<li><span>${escapeHtml(k)}</span><b>${escapeHtml(v)}</b></li>`).join('');
  const rows = r.rows.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join('');
  return `<section class="bk-recw"><div class="bk-rec">
    ${frameSvg(4, 3, 3.5, 4.5)}${frameSvg(1.5, 1.5, 1.5, 2).replace('class="frame"', 'class="frame in"')}
    <h3 class="bk-rtitle">경력증명서</h3>
    <p class="bk-rname">${escapeHtml(main ?? r.rank)}</p>
    <p class="bk-rsub">칭호 ${r.titles.length}/${r.titleTotal}</p>
    <ul class="bk-rbig">${big}</ul>
    ${recentHtml(r.recent)}
    <dl class="bk-rrows">${rows}</dl>
    <div class="bk-rfoot">
      <p class="bk-rtags">${rest ? `<span>받은 칭호</span>${rest}` : ''}</p>
      <span class="bk-stamp" role="img" aria-label="철거공사 직인">철거<br>공사</span>
    </div>
  </div></section>`;
}

const BOOK_GOALS = ACHIEVES.filter((d) => d.stat === 'book');

/** 눈금 숫자가 서로 붙어 읽히지 않는 간격(막대 길이의 %) — 두 자리 숫자 폭 + 여백 */
const LABEL_GAP = 7;
/** 숫자를 적을 눈금 — 다음 보상, 끝 보상 차례로 자리를 잡고 나머지는 안 붙는 것만. 못 적은 것은 눈금 금만 남는다 */
function labeledGoals(next: number | undefined, at: (n: number) => number): ReadonlySet<number> {
  const goals = BOOK_GOALS.map((d) => d.goal);
  const kept: number[] = [];
  for (const g of [next, goals.at(-1), ...goals]) {
    if (g !== undefined && kept.every((k) => Math.abs(at(k) - at(g)) >= LABEL_GAP)) kept.push(g);
  }
  return new Set(kept);
}

/** 보상 눈금 막대 + 다음 보상 — 눈금 = 도감 실적 문턱(총칸 대비 위치). 전 칸이면 「도감 완성」, 보상만 다 받았으면 남은 칸 */
export function goalHtml(have: number, total: number): string {
  const at = (n: number): number => Math.min(100, Math.round((1000 * n) / total) / 10);
  const next = BOOK_GOALS.find((d) => d.goal > have);
  const labeled = labeledGoals(next?.goal, at);
  const ticks = BOOK_GOALS.map((d) => {
    const p = at(d.goal);
    return `<span class="bk-tk${have >= d.goal ? ' on' : ''}${p >= 97 ? ' end' : ''}" style="left:${p}%">${labeled.has(d.goal) ? `<b>${d.goal}</b>` : ''}</span>`;
  }).join('');
  const more = next
    ? `<p class="bk-nh"><span>다음 보상 · ${next.goal}칸</span><b>${next.goal - have}<small>칸 더</small></b></p>
      <div class="ms-rew">${rewardHtml({ dust: next.rewardDust, orbit: next.rewardOrbit, owns: next.owns })}</div>`
    : have >= total
      ? '<p class="bk-nh is-full"><i class="bk-done" aria-hidden="true">완</i><b>도감 완성</b></p>'
      : `<p class="bk-nh"><span>남은 칸</span><b>${total - have}<small>칸</small></b></p>`;
  return `<section class="bk-goal">
    <div class="bk-scale" role="img" aria-label="모은 것 ${have}/${total}, 보상 눈금 ${BOOK_GOALS.map((d) => d.goal).join(' · ')}">
      <span class="bk-gbar"><i style="width:${at(have)}%"></i></span>${ticks}
    </div>
    ${more}
  </section>`;
}

/** 묶음으로 바로 가는 줄 — 106칸을 끝까지 내리지 않게. 맨 위로는 아래 「도감」 도장이 돌려보낸다 */
export function indexHtml(groups: readonly BookGroup[]): string {
  const heads = [...new Set(groups.map((g) => g.head ?? g.title))];
  const chips = heads.map((h) => {
    const cells = groups.filter((g) => (g.head ?? g.title) === h).flatMap((g) => g.entries);
    return `<button type="button" class="tag" data-bk-go="${escapeHtml(h)}">${escapeHtml(h)} <small>${cells.filter((e) => e.has).length}/${cells.length}</small></button>`;
  });
  return `<nav class="bk-idx" aria-label="묶음으로 가기">${chips.join('')}</nav>`;
}

/** 도감 그리기. 칸을 누르면 onPick(키) — 팝업은 overlay가 bookPopup으로 연다 */
export function paintBook(
  root: HTMLElement,
  inv: { loadout: Loadout; maskArt: string },
  owned: ReadonlySet<string>,
  onPick: (key: string) => void,
  masks?: readonly BookMask[],
  record?: RecordView,
): void {
  const ctx: Ctx = { loadout: inv.loadout, maskArt: inv.maskArt };
  const groups = bookGroups(owned, masks);
  last = { groups, ctx };
  const { have, total } = bookCount(groups);
  bookTab = 'col'; // 새로 열면 늘 「수집」
  const tabsHtml = `<nav class="bk-tabs" role="tablist" aria-label="도감 구분">${BOOK_TABS.map((t) => `<button type="button" role="tab" class="ms-tab${t.id === bookTab ? ' on' : ''}" data-bk-tab="${t.id}" aria-selected="${t.id === bookTab}">${t.name}</button>`).join('')}</nav>`;
  let head = '';
  const body = groups.map((g) => {
    let top: string;
    const first = (g.head ?? g.title) !== head; // 이 묶음의 첫 칸 묶음 — 위 줄이 여기로 온다
    if (g.head) {
      top = first
        ? headHtml('h3', 'bk-grp', g.head, groups.filter((x) => x.head === g.head).flatMap((x) => x.entries))
        : '';
      top += headHtml('p', 'bk-sub', g.title, g.entries);
    } else {
      top = headHtml('h3', 'bk-grp', g.title, g.entries);
    }
    head = g.head ?? g.title;
    const cols = g.id === 'greats' || g.id === 'item' || g.id === 'tools' || g.id === 'vault' || g.id === 'guest' || g.id === 'sight' ? ' c4' : ''; // 무기 열둘 = 4 · 4 · 4, 대검 열아홉 = 4 · 4 · 4 · 4 · 3, 금고 문 넷 = 4, 딸려 온 것 열여섯 = 4 · 4 · 4 · 4
    return `<section class="bk-set"${first ? ` data-bk-set="${escapeHtml(head)}"` : ''}>${top}<div class="bk-grid${cols}">${g.entries.map((e) => cellHtml(e, ctx)).join('')}</div></section>`;
  }).join('');
  root.innerHTML = `<div class="bk">
    <header class="bk-top meta-band">
      <h2 class="meta-title bk-title">도감</h2>
      <p class="bk-count meta-side">모은 것 <b>${have}</b>/${total}</p>
    </header>
    ${record ? tabsHtml : ''}
    <div class="bk-pane" data-pane="col">${goalHtml(have, total)}${indexHtml(groups)}${body}</div>
    ${record ? `<div class="bk-pane" data-pane="rec" hidden>${recordHtml(record)}</div>` : ''}
  </div>`;
  root.onclick = (ev) => {
    const el = ev.target as HTMLElement;
    const tab = el.closest('[data-bk-tab]')?.getAttribute('data-bk-tab');
    if (tab) {
      bookTab = tab as BookTab;
      showTab(root);
      return;
    }
    const go = el.closest('[data-bk-go]')?.getAttribute('data-bk-go');
    if (go) {
      const head = root.querySelector<HTMLElement>(`[data-bk-set="${CSS.escape(go)}"]`);
      if (!head) return;
      head.tabIndex = -1; // 키보드 · 낭독도 그 묶음에서 이어 간다
      head.focus({ preventScroll: true });
      head.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' });
      return;
    }
    const key = el.closest('[data-book]')?.getAttribute('data-book');
    if (key) onPick(key);
  };
  fillArt(root, groups, ctx);
}

/* ── 팝업 — 도감 한 쪽 ── */

const num = (v: number): string => String(Math.round(v * 100) / 100);
const STATS: readonly { key: 'reach' | 'lift' | 'gauge'; label: string; show: (v: number) => string }[] = [
  { key: 'reach', label: '사거리', show: num },
  { key: 'lift', label: '띄우기', show: num },
  { key: 'gauge', label: '필살', show: (v) => `×${num(v)}` },
];
const WEAPON_KEYS = Object.keys(WEAPON) as WeaponId[];

/** 능력치 셋(막대 = 무기 전부 중 최댓값 대비, 오른쪽 = 실제 값) + 이펙트 칸 다섯 */
function statsHtml(id: WeaponId, tier: Tier): string {
  const rows = STATS.map(({ key, label, show }) => {
    const max = Math.max(...WEAPON_KEYS.map((w) => WEAPON[w][key]));
    const v = WEAPON[id][key];
    return `<div class="bk-stat"><span>${label}</span><span class="bk-sbar" role="img" aria-label="${label} ${show(v)}"><i style="width:${Math.round((100 * v) / max)}%"></i></span><b>${show(v)}</b></div>`;
  }).join('');
  const fill = filledSlots(tier);
  const fx = FX_SLOTS.map(({ id: s }) => `<span class="${fill.has(s) ? 'on' : 'off'}">${FX_SLOT_COPY[s]}</span>`).join('');
  return `<div class="bk-stats">${rows}</div><div class="bk-fx">${fx}</div>`;
}

function descOf(e: BookEntry): string {
  switch (e.slot) {
    case 'weapon': return WEAPON_COPY[e.id as WeaponId].desc;
    case 'waza': return WAZA_COPY[e.id as keyof typeof WAZA_COPY].desc;
    case 'mask': return MASK_COPY.desc;
    case 'item': return ITEM_COPY[e.id as ItemId].desc;
    case 'vault': return '이 구역 금고를 처음 연 기록.';
    case 'guest': return '구경거리다. 점수도 먼지도 안 준다.';
    case 'sight': return '구역의 마지막 건물. 깨면 다음 구역이 열린다.';
    default: return LOOK_USE[e.slot];
  }
}

/** 얻는 곳 바로가기 — 장비 탭 · 꾸러미 탭 · 이달의 현장 */
export type BookGo = 'gear' | 'pack' | 'season';

export interface BookPage {
  meta: string;
  title: string;
  html: string;
  /** 못 가진 칸의 얻는 곳. 없으면 undefined */
  go?: BookGo;
  /** 번호순 앞 · 뒤 칸 키(끝이면 null) */
  prev: string | null;
  next: string | null;
}

/** 칸 하나의 팝업 내용. 모르는 키면 null */
export function bookPopup(key: string): BookPage | null {
  if (!last) return null;
  const all = last.groups.flatMap((g) => g.entries);
  const at = all.findIndex((x) => x.key === key);
  if (at < 0) return null;
  const e = all[at];
  const lore = LORE[e.slot === 'mask' ? 'mask:mask' : e.key]; // 가면은 가면마다 칸이 달라도 글은 하나
  const kind = e.slot === 'weapon' && GREAT.has(e.id) ? '대검' : KIND[e.slot];
  const how = !e.has ? `${LOOK_EARNED[e.id] || FOUND.has(e.slot) || RECORD.has(e.id) ? '얻는 곳' : '상점'} · ${e.how}` : e.slot === 'item' || FOUND.has(e.slot) ? `나오는 곳 · ${e.how}` : '';
  // 고유 설정 · 쓰임 · 능력치는 가졌을 때만 — 못 가졌으면 그 자리에 한 줄
  const text = e.has
    ? `${e.tier ? statsHtml(e.id as WeaponId, e.tier) : ''}
      ${lore?.lore ? `<p class="bk-lore">${escapeHtml(lore.lore)}</p>` : ''}
      <p class="bk-use"><b>쓰임</b>${escapeHtml(lore?.use ?? descOf(e))}</p>`
    : `<p class="bk-lock">${LOCK_LINE[e.slot] ?? '가지면 열린다.'}</p>`;
  const html = `<div class="bk-pop ${e.has ? 'is-have' : 'is-no'}${e.user ? ' is-user' : ''}">
      <div class="bk-pop-art k-${e.slot}"><span class="bk-pno">${noText(e.no)}</span>${artHtml(e.slot === 'mask' ? e : { ...e, has: true }, last.ctx, true)}</div>
      <p class="bk-kind">${kind}${e.tier ? tierTag(e.tier) : ''}<span class="bk-state">${e.has ? '보유' : '아직 없음'}</span></p>
    </div>
    ${text}
    ${how ? `<p class="bk-how2">${escapeHtml(how)}</p>` : ''}`;
  return {
    meta: `도감 · ${kind}`,
    title: e.name,
    html,
    go: e.has ? undefined : routeOf(e),
    prev: all[at - 1]?.key ?? null,
    next: all[at + 1]?.key ?? null,
  };
}
