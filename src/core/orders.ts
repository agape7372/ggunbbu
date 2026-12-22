// 담당자 주문(12판) — 아케이드 판 중간, 새로 내려오는 건물 하나에 거는 짧은 목표. 놓쳐도 잃는 것이 없다. 값은 config ORDER.
// 무엇을 고를지는 읽기 전용 해시가 정한다(본 난수 줄은 그대로). order가 없는 판(지시서 · 토코톤 · 작전 · 첫 판)은 아무 일도 없다.

import type { FallingStack, GameState, JuiceEvent, OrderId } from './types';
import { ORDER, WAZA_GAUGE } from '../config';
import { addGauge, addScore } from './combat';
import { rngNext } from './rng';

/** 이번 주문 — 구역이 허락한 것(필살은 게이지가 차 있을 때만) 가운데 앞 주문과 다른 것 */
function pick(s: GameState): OrderId {
  const zone: readonly OrderId[] = ORDER.BY_ZONE[Math.min(s.chapter, ORDER.BY_ZONE.length - 1)];
  const pool = zone.filter((id) => id !== s.order?.last && (id !== 'special' || s.wazaGauge >= WAZA_GAUGE.COST));
  return pool[Math.floor(rngNext(s.rngState ^ Math.imul(s.drops + 1, 0x9e3779b1)).value * pool.length)];
}

const NOT_SWING: ReadonlySet<JuiceEvent['kind']> = new Set(['guardBounce', 'guardAirBounce', 'special', 'wazaSwing', 'wazaHit', 'wazaBurst']);

/** 이 틱이 주문을 몇 번 채웠나 — 깔렸다 가드로 나온 것은 받은 게 아니고, 가드 · 필살이 깬 층은 벤 게 아니다 */
function filled(id: OrderId, fresh: readonly JuiceEvent[], airborne: boolean): number {
  const n = (k: JuiceEvent['kind']): number => fresh.filter((e) => e.kind === k).length;
  const airCut = airborne && !fresh.some((e) => NOT_SWING.has(e.kind)); // 공중에서 칼로 벤 틱
  switch (id) {
    case 'guard': return n('pinEscape') ? 0 : n('guardBounce') + n('guardAirBounce');
    case 'airGuard': return n('guardAirBounce');
    case 'air': return airCut ? n('floorCollapse') : 0;
    case 'special': return n('special');
    case 'quick':
    case 'noGuard':
    case 'noJump': return n('stackDestroy');
    case 'finish': return airCut ? n('stackDestroy') : 0;
  }
}

/** 「하지 않기」 주문을 어겼나 — 어긴 틱에 바로 끝난다 */
function broke(id: OrderId, fresh: readonly JuiceEvent[]): boolean {
  if (id === 'noGuard') return fresh.some((e) => e.kind === 'guardBounce' || e.kind === 'guardAirBounce');
  return id === 'noJump' && fresh.some((e) => e.kind === 'jump');
}

/** 한 틱 — before = 틱 시작에 있던 건물. 이벤트 order: n = 0 새 주문 · 1 해냄 · 2 안 하고 깼다(시간이 다 됐다) · 3 건물이 사라졌다(깔림 · 구역 바뀜) */
export function stepOrder(s: GameState, evStart: number, before: FallingStack | null): void {
  const o = s.order;
  if (!o) return;
  const fresh = s.events.slice(evStart);
  if (o.now && before === o.now.stack) {
    const { id } = o.now;
    o.now.left -= filled(id, fresh, s.player.y > 0);
    if (broke(id, fresh)) {
      o.now = null;
      s.events.push({ kind: 'order', n: 2, order: id });
    } else if (o.now.left <= 0) {
      o.now = null;
      addScore(s, ORDER.PTS);
      addGauge(s, ORDER.GAUGE);
      s.events.push({ kind: 'order', n: 1, order: id, pts: ORDER.PTS });
    } else if (s.stack !== before) {
      o.now = null;
      s.events.push({ kind: 'order', n: fresh.some((e) => e.kind === 'stackDestroy') ? 2 : 3, order: id });
    } else if (o.now.until !== undefined && s.tick >= o.now.until && !s.wazaRun) { // 제때 쓴 필살이 터질 때까지는 기다린다
      o.now = null;
      s.events.push({ kind: 'order', n: 2, order: id });
    }
  }
  const st = s.stack;
  if (s.mode !== 'act1' || !st || st === before || o.now || s.drops < o.next || st.sight || st.floors.length < ORDER.MIN_FLOORS) return;
  const id = pick(s);
  o.now = { id, left: ORDER.NEED[id], stack: st };
  if (id === 'quick') o.now.until = s.tick + ORDER.QUICK;
  o.last = id;
  o.next = s.drops + ORDER.EVERY;
  s.events.push({ kind: 'order', n: 0, order: id });
}
