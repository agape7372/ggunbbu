// 시간제한 특가 — 언제 열리고 언제 닫히나. DOM 없음. now는 호출측이 넘긴다.
// 끝나면 진짜로 끝난다: 평생 한 번 열리는 특가는 다시 안 열리고, 정가 상품은 그대로 판다(거짓 할인 금지).
// 시계를 되돌려도 살아나지 않게 본 시각을 앞으로만 민다(lastSeen). 되돌린 동안은 특가를 숨기고, 남은 시간 표기도 본 시각 기준이다.

import { soldOut, type SkuId } from './catalog';

const HOUR = 3600_000;
export const ROOKIE_HOURS = 48;
export const RESCUE_HOURS = 24;
/** 이보다 크게 시계가 뒤로 가 있으면 되돌린 것으로 본다(몇 분의 시각 보정은 봐준다) */
const ROLLBACK_SLOP = 10 * 60_000;

export interface Offers {
  /** 신입 특가 끝 시각. 0 = 아직 안 열림 */
  rookieUntil: number;
  /** 도구함 특가(고비 — 2막에 닿으면 열림) 끝 시각. 0 = 아직 안 열림 */
  rescueUntil: number;
  /** 도구함 특가를 산 적 있나 */
  rescueUsed: boolean;
  /** 오퍼 창을 띄운 날(dateKey) — 하루 한 번 */
  popDay: string;
  /** 지금까지 본 가장 늦은 시각 */
  lastSeen: number;
}

export function emptyOffers(): Offers {
  return { rookieUntil: 0, rescueUntil: 0, rescueUsed: false, popDay: '', lastSeen: 0 };
}

export interface LiveOffer {
  id: 'rookie' | 'rescue';
  sku: SkuId;
  /** 같은 물건의 정가 상품 */
  regular: SkuId;
  until: number;
  title: string;
  /** 처음 길이 — 도화선 비율 */
  span: number;
}

/** 시계를 앞으로만 민다. 되돌린 시계로는 특가가 살아나지 않는다 */
export function clockOf(o: Offers, now: number): number {
  o.lastSeen = Math.max(o.lastSeen, now);
  return o.lastSeen;
}

/** 화면에 쓸 시각 — 되돌린 시계가 아니라 본 가장 늦은 시각. 남은 시간이 늘어나 보이지 않는다 */
export const offerClock = (o: Offers, now: number): number => Math.max(o.lastSeen, now);

/** 이 판수부터 특가를 먼저 내민다. 그 전엔 상점에 들어간 사람만 본다 — 한 판도 안 한 사람에게 결제 창을 띄우지 않는다 */
export const OFFER_RUNS = 2;

/** 조건을 채운 특가를 연다(홈에 돌아올 때 부른다). 한 번 열린 건 다시 안 열린다 */
export function armOffers(o: Offers, f: { runs: number; reachedAct2: boolean }, now: number): void {
  const t = clockOf(o, now);
  if (o.rookieUntil === 0 && f.runs >= OFFER_RUNS) o.rookieUntil = t + ROOKIE_HOURS * HOUR;
  if (o.rescueUntil === 0 && f.reachedAct2) o.rescueUntil = t + RESCUE_HOURS * HOUR;
}

/** 지금 살아 있는 특가. 신입 특가는 샀으면 사라진다. 시계를 되돌려 둔 동안은 하나도 안 보인다 */
export function liveOffers(o: Offers, bought: readonly string[], now: number): LiveOffer[] {
  const t = offerClock(o, now);
  const out: LiveOffer[] = [];
  if (o.lastSeen - now > ROLLBACK_SLOP) return out;
  if (t < o.rookieUntil && !bought.includes('rookie_sale') && !bought.includes('rookie_pack')) {
    out.push({
      id: 'rookie', sku: 'rookie_sale', regular: 'rookie_pack', until: o.rookieUntil,
      title: '신입 특가', span: ROOKIE_HOURS * HOUR,
    });
  }
  if (t < o.rescueUntil && !o.rescueUsed) {
    out.push({
      id: 'rescue', sku: 'toolbox_sale', regular: 'toolbox', until: o.rescueUntil,
      title: '도구함 특가', span: RESCUE_HOURS * HOUR,
    });
  }
  return out;
}

/** 화면에 낼 특가. 부를 때마다 본 시각을 적는다(상점에서만 끝난 것을 봐도 되돌린 시계로 안 살아난다).
 *  스토어가 안 파는 것과, 가득 차서 더 못 받는 것은 뺀다. 정가 상품을 못 팔면 취소선 정가가 거짓이 되니 그것도 뺀다 */
export function shownOffers(b: Parameters<typeof soldOut>[0] & { offers: Offers }, now: number, dateKey: string, sellable: (id: SkuId) => boolean): LiveOffer[] {
  clockOf(b.offers, now);
  return liveOffers(b.offers, b.bought, now).filter((o) => sellable(o.sku) && sellable(o.regular) && !soldOut(b, o.sku, dateKey));
}

/** 특가 상품을 산 뒤 부른다 — 그 특가를 닫는다 */
export function noteOfferBought(o: Offers, sku: SkuId, now: number): void {
  if (sku !== 'toolbox_sale') return;
  const t = offerClock(o, now);
  if (liveOffers(o, [], t).some((x) => x.id === 'rescue')) o.rescueUsed = true; // 끝난 뒤에 늦게 복구된 구매는 닫을 특가가 없다
}

/** 오늘 오퍼 창을 띄울 특가(shown = shownOffers). 띄울 게 없거나 오늘 이미 띄웠으면 null */
export function offerToPop(o: Offers, shown: readonly LiveOffer[], dateKey: string, runs: number): LiveOffer | null {
  if (o.popDay === dateKey || runs < OFFER_RUNS) return null;
  return shown[0] ?? null;
}

/** 남은 시간 시:분:초 — 특가 창 · 패널의 도화선 옆 */
export function clockText(until: number, now: number): string {
  const sec = Math.max(0, Math.ceil((until - now) / 1000));
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${p(Math.floor(sec / 3600))}:${p(Math.floor(sec / 60) % 60)}:${p(sec % 60)}`;
}

/** 도화선 남은 비율 0~1 */
export function fuseLeft(o: Pick<LiveOffer, 'until' | 'span'>, now: number): number {
  return Math.min(1, Math.max(0, (o.until - now) / o.span));
}

/** 남은 시간 말로 — 홈 한 줄 */
export function leftText(until: number, now: number): string {
  const min = Math.max(0, Math.ceil((until - now) / 60_000));
  const h = Math.floor(min / 60);
  return h > 0 ? `${h}시간 ${min % 60}분 남음` : `${min}분 남음`;
}

export function validateOffers(v: unknown): Offers {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
  const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0);
  const s = (x: unknown): string => (typeof x === 'string' ? x : '');
  return {
    rookieUntil: n(o.rookieUntil),
    rescueUntil: n(o.rescueUntil),
    rescueUsed: o.rescueUsed === true,
    popDay: s(o.popDay),
    lastSeen: n(o.lastSeen),
  };
}
