// 계정에 저장을 이어 두는 순수 판단(DOM · 네트워크 없음). 흐름은 platform/account.ts, 서버는 db/account.sql.
// 냥수제비는 두 기기가 갈리면 「저장 고르기」 창을 띄운다. 건뿌 저장은 기록 · 해금이 늘기만 하는 칸이 대부분이라 묻지 않고 합친다:
// 기록은 좋은 쪽 · 가진 것은 둘 다 · 쓰고 버는 재화는 더 많이 한 기기 것 + 그 기기에 없는 결제 몫. 돈 낸 것은 어느 쪽에서 사도 남는다.
import { readSave, type SaveData } from '../storage';
import { PAID_KEEP_MS, PAID_MAX, SALARY_DAYS, skuById, type PaidLine } from './catalog';
import { addItems } from './kit';
import { MASK_MAX } from './mask';
import { betterGrade } from './ops';
import type { MissionProgress } from './types';

/** 올리는 덩이. 설정(소리 · 왼손 · 버튼 배치)은 기기마다 다른 것이라 안 올린다 */
export type CloudSave = Omit<SaveData, 'settings'>;
export interface Remote { rev: number; v: number; data: unknown }
/** 이 기기가 마지막으로 서버와 맞춘 판. wiped = 그 뒤 「기록 지우기」를 했다(빈 저장이 서버를 덮어도 된다) */
/** at = 서버와 마지막으로 맞은 때(설정에 보여 준다) */
export interface Base { uid: string; rev: number; hash: string; wiped?: boolean; at?: number }

/** 올릴 덩이 — 사본이다. 불러오기 검증을 한 번 지나게 해, 서버에 갔다 온 것과 글자까지 같다(아니면 바뀐 줄 알고 자꾸 올린다) */
export function cloudOf(s: SaveData | CloudSave): CloudSave {
  const { settings: _, ...rest } = readSave(JSON.parse(JSON.stringify(s)))!;
  return rest;
}

/** 키 순서를 맞춘 JSON — jsonb는 키 순서를 바꾼다 */
function canon(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canon).join(',')}]`;
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(x) ?? 'null';
}

/** 같은 내용인지만 보는 53비트 해시(cyrb53) */
export function hashOf(c: CloudSave): string {
  const { offers: { lastSeen: _, ...offers }, ...rest } = c; // 본 시각은 켤 때마다 바뀐다 — 그것만으로 올리지 않게
  const s = canon({ ...rest, offers });
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c1 = s.charCodeAt(i);
    a = Math.imul(a ^ c1, 2654435761);
    b = Math.imul(b ^ c1, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16);
}

/** 서버 덩이 → 이 앱의 저장(빠진 칸 · 옛 판은 불러오기와 같은 길로 맞춘다). 못 읽으면 null */
export function readRemote(r: Remote): CloudSave | null {
  const s = readSave(r.data);
  return s && cloudOf(s);
}

/** 한 판도 안 한 저장(새로 깐 기기). 되살린 결제만 있는 저장도 새 저장이다 */
export const isFresh = (s: Pick<SaveData, 'stats' | 'bestArcade'>): boolean => s.stats.runs === 0 && s.bestArcade === 0;

/** push = 올린다 · pull = 받는다 · join = 합쳐서 둘 다 맞춘다 · same = 그대로 · hold = 손대지 않는다(서버가 새 판이거나 못 읽음) */
export type Decision = 'push' | 'pull' | 'join' | 'same' | 'hold';
export function decide(local: CloudSave, remote: Remote | null, base: Base | null): Decision {
  if (!remote) return 'push';
  if (remote.v > local.v) return 'hold';
  const r = readRemote(remote);
  if (!r) return 'hold';
  const h = hashOf(local);
  if (h === hashOf(r)) return 'same';
  if (base?.wiped && base.rev === remote.rev) return 'push';
  if (isFresh(local) && !isFresh(r)) return 'pull';
  if (base?.rev === remote.rev) return 'push'; // 이 기기만 바뀌었다
  if (h === base?.hash) return 'pull'; // 서버만 바뀌었다
  return 'join';
}

/** from의 결제 중 to에 없는 것을 옮긴다 — 장부 증분만큼 주고 줄도 옮겨, 나중에 환불되면 revokePaid가 거둔다 */
function carryPaid(to: CloudSave, from: CloudSave, now: number): void {
  const lines: PaidLine[] = [];
  for (const e of from.paid) {
    const sku = skuById(e.id);
    if (!sku || e.gone || e.t.startsWith('test-') || now - e.at >= PAID_KEEP_MS) continue;
    if (to.iapTokens.includes(e.t) || to.paid.some((x) => x.t === e.t) || (sku.once && to.bought.includes(e.id))) continue;
    to.orbit += e.orbit;
    to.dust += e.dust;
    to.blanks += e.blanks;
    addItems(to.items, e.items);
    to.owned = union(to.owned, e.owns);
    to.regular.stamps += e.stamps;
    to.bought = union(to.bought, [e.id]);
    if (e.gift) to.firstGift = true;
    if (sku.noAds) to.noAds = true;
    if (sku.pass && e.day.slice(0, 7) === to.season.key) to.season.pass = true;
    if (sku.salary) {
      to.salary.left += Math.min(from.salary.left, SALARY_DAYS);
      if ((from.salary.adUntil ?? '') > (to.salary.adUntil ?? '')) to.salary.adUntil = from.salary.adUntil;
    }
    lines.push({ ...e, items: { ...e.items }, owns: [...e.owns] });
  }
  to.iapTokens = union(to.iapTokens, from.iapTokens);
  to.paid = [...to.paid, ...lines].sort((a, b) => a.at - b.at).slice(-PAID_MAX);
}

const union = <T>(a: readonly T[], b: readonly T[]): T[] => [...new Set([...a, ...b])];

/** 서버 것을 받는다. 이 기기에만 있는 결제는 얹는다 */
export function pullSave(remote: CloudSave, local: CloudSave, now = Date.now()): CloudSave {
  const out = structuredClone(remote);
  carryPaid(out, local, now);
  return cloudOf(out);
}

/** 두 기기가 따로 나아갔다 — 하나로. 바탕은 판을 더 많이 한 쪽 */
export function joinSaves(a: CloudSave, b: CloudSave, now = Date.now()): CloudSave {
  const [win, lose] = b.stats.runs > a.stats.runs ? [b, a] : [a, b];
  const out = structuredClone(win);
  carryPaid(out, lose, now);

  // 늘기만 하는 수
  for (const k of [
    'bestArcade', 'bestTokoton', 'maxCombo', 'unlockedChapters', 'butterTierReached', 'weldTold', 'weldBest', 'license', 'bestBare', 'rookie', 'bookSeen', 'eventsSeen',
  ] as const) out[k] = Math.max(out[k], lose[k]);
  for (const k of ['vaultDoors', 'guests', 'sights'] as const) out[k] |= lose[k];
  for (const k of ['act2Cleared', 'howtoSeen', 'guardTaught'] as const) out[k] ||= lose[k];
  for (const k of Object.keys(out.stats) as (keyof typeof out.stats)[]) out.stats[k] = Math.max(out.stats[k], lose.stats[k]);
  maxInto(out.butterBest, lose.butterBest);
  maxInto(out.weaponBest, lose.weaponBest);
  if (lose.tourBest > 0 && (out.tourBest === 0 || lose.tourBest < out.tourBest)) { // 빠른 쪽
    out.tourBest = lose.tourBest;
    out.tourMarks = [...lose.tourMarks];
  }
  if (lose.week.id === out.week.id) {
    out.week.best = Math.max(out.week.best, lose.week.best);
    out.week.prev = Math.max(out.week.prev, lose.week.prev);
  }
  for (const [id, r] of Object.entries(lose.stages)) {
    const m = out.stages[id];
    out.stages[id] = !m ? { ...r } : {
      lamp: Math.max(m.lamp, r.lamp) as typeof m.lamp,
      stamps: m.stamps | r.stamps,
      best: m.best && r.best ? Math.min(m.best, r.best) : m.best || r.best,
      score: Math.max(m.score, r.score),
      combo: Math.max(m.combo, r.combo),
      tries: Math.max(m.tries, r.tries),
      clears: Math.max(m.clears, r.clears),
      first: [m.first, r.first].filter(Boolean).sort()[0] ?? '',
    };
  }
  for (const [id, g] of Object.entries(lose.opsGrade) as [keyof typeof out.opsGrade, (typeof out.opsGrade)[keyof typeof out.opsGrade]][]) {
    out.opsGrade[id] = betterGrade(out.opsGrade[id], g);
  }

  // 가진 것
  out.owned = union(out.owned, lose.owned);
  out.scoreSeen = union(out.scoreSeen, lose.scoreSeen);
  out.bought = union(out.bought, lose.bought);
  out.noAds ||= lose.noAds;
  out.firstGift ||= lose.firstGift;
  for (const m of lose.masks) {
    if (out.masks.length >= MASK_MAX || out.masks.some((x) => x.art === m.art)) continue;
    const no = Math.max(0, ...out.masks.map((x) => Number(x.id.slice(1)) || 0)) + 1;
    out.masks.push({ ...m, id: out.masks.some((x) => x.id === m.id) ? `m${no}` : m.id });
  }

  // 받은 표시 — 한쪽에서 받았으면 받은 것이다(두 번 주지 않는다)
  out.achieves = joinProgress(out.achieves, lose.achieves);
  if (lose.daily && (!out.daily || lose.daily.dateKey > out.daily.dateKey)) out.daily = structuredClone(lose.daily);
  else if (lose.daily && lose.daily.dateKey === out.daily?.dateKey) out.daily.items = joinProgress(out.daily.items, lose.daily.items);
  if (lose.season.key > out.season.key) out.season = { ...lose.season };
  else if (lose.season.key === out.season.key) {
    for (const k of ['pts', 'free', 'paid'] as const) out.season[k] = Math.max(out.season[k], lose.season[k]);
    out.season.pass ||= lose.season.pass;
  }
  out.regular.got = Math.max(out.regular.got, lose.regular.got);
  if (lose.attend.key > out.attend.key) out.attend = { ...lose.attend };
  for (const k of ['adDay', 'exchangeDay'] as const) {
    if (lose[k].key > out[k].key) out[k] = { ...lose[k] };
    else if (lose[k].key === out[k].key) out[k].n = Math.max(out[k].n, lose[k].n);
  }
  if (lose.wage.key > out.wage.key) out.wage = { ...lose.wage };
  else if (lose.wage.key === out.wage.key) out.wage.got = Math.max(out.wage.got, lose.wage.got);
  if (lose.today.key > out.today.key) out.today = { ...lose.today };
  if (lose.coffee > out.coffee) out.coffee = lose.coffee;
  if (lose.salary.key > out.salary.key) out.salary.key = lose.salary.key;
  for (const k of ['rookieUntil', 'rescueUntil', 'lastSeen'] as const) out.offers[k] = Math.max(out.offers[k], lose.offers[k]);
  out.offers.rescueUsed ||= lose.offers.rescueUsed;
  if (lose.offers.popDay > out.offers.popDay) out.offers.popDay = lose.offers.popDay;
  return cloudOf(out);
}

function maxInto(to: Partial<Record<string | number, number>>, from: Partial<Record<string | number, number>>): void {
  for (const [k, v] of Object.entries(from)) to[k] = Math.max(to[k] ?? 0, v ?? 0);
}

function joinProgress(a: readonly MissionProgress[], b: readonly MissionProgress[]): MissionProgress[] {
  return a.map((x) => {
    const y = b.find((m) => m.id === x.id);
    return y ? { id: x.id, count: Math.max(x.count, y.count), claimed: x.claimed || y.claimed } : { ...x };
  });
}

/** 계정 기능이 열리는 첫 앱(versionCode) — 돌아오는 주소(intent-filter)가 든 AAB부터 */
export const ACCOUNT_BUILD = 3;

/** 계정 줄을 그릴지. from = 처리방침에 계정을 적은 판의 시행일. 하나라도 빠지면 줄 자체가 없다 */
export const accountGate = (o: { native: boolean; build: number; now: number; env: boolean; from: number }): boolean =>
  o.native && o.env && o.build >= ACCOUNT_BUILD && o.now >= o.from;
