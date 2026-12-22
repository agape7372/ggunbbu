// 담당자 주문(12판, core/orders.ts) — 건물 하나에 거는 짧은 목표. 놓쳐도 잃는 것이 없고, order가 없는 판에는 안 나온다.
import { describe, expect, it } from 'vitest';
import { advance, makeState } from '../src/core/sim';
import { makeFloor, makeStack } from '../src/core/building';
import { stepOrder } from '../src/core/orders';
import { EMPTY_INPUT, type GameState, type JuiceEvent, type OrderId } from '../src/core/types';
import { ORDER, WAZA_GAUGE } from '../src/config';

const fresh = (seed = 1): GameState => {
  const s = makeState({ seed });
  s.order = { now: null, last: null, next: ORDER.FIRST };
  s.drops = ORDER.FIRST;
  return s;
};
const orders = (s: GameState): JuiceEvent[] => s.events.filter((e) => e.kind === 'order');
const building = () => makeStack({ variant: 'building', theme: 'europe', floors: ['weak', 'weak', 'mid'].map((m) => makeFloor(m as 'weak' | 'mid')), y: 300 });
/** 주문이 걸린 판 — 고르는 해시와 상관없이 id를 정해 둔다 */
function asked(id: OrderId): GameState {
  const s = fresh();
  s.stack = building();
  s.order!.now = { id, left: ORDER.NEED[id], stack: s.stack };
  s.order!.next = 99;
  return s;
}

describe('담당자 주문', () => {
  it('완파 FIRST채 뒤 새 건물에 걸리고, 본 난수 줄은 안 건드린다 · 필살은 게이지가 찼을 때만 · 연달아 같은 주문은 없다', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const s = fresh(seed);
      const last = s.order!.last = seed % 2 ? 'guard' : null;
      s.rngState = Math.imul(seed, 0x9e3779b9) >>> 0;
      const rng = s.rngState;
      s.stack = building();
      stepOrder(s, 0, null);
      expect(orders(s).map((e) => e.n)).toEqual([0]);
      expect(s.rngState).toBe(rng);
      expect(s.order!.now!.id).not.toBe(last);
      seen.add(s.order!.now!.id);
    }
    expect([...seen].sort()).toEqual(['air', 'finish', 'guard', 'noGuard', 'noJump', 'quick']);
  });

  it('해내면 점수와 게이지, 안 하고 깨면 아무것도 안 준다', () => {
    const s = asked('guard');
    s.events = [{ kind: 'guardBounce' }];
    stepOrder(s, 0, s.stack);
    expect([s.score, s.wazaGauge, s.order!.now]).toEqual([ORDER.PTS, ORDER.GAUGE, null]);
    expect(orders(s)[0]).toMatchObject({ n: 1, pts: ORDER.PTS });

    const m = asked('air');
    const st = m.stack;
    m.stack = null;
    m.events = [{ kind: 'floorCollapse' }, { kind: 'stackDestroy', n: 3 }]; // 땅에서 깼다
    stepOrder(m, 0, st);
    expect([m.score, m.wazaGauge, orders(m)[0].n]).toEqual([0, 0, 2]);
  });

  it('깔렸다 가드로 나온 것 · 공중 가드나 필살이 깬 층은 안 센다', () => {
    const g = asked('guard');
    g.events = [{ kind: 'guardBounce' }, { kind: 'pinEscape' }];
    stepOrder(g, 0, g.stack);
    expect(g.order!.now!.left).toBe(ORDER.NEED.guard);

    const a = asked('air');
    a.player.y = 40;
    a.events = [{ kind: 'guardAirBounce' }, { kind: 'floorCollapse' }];
    stepOrder(a, 0, a.stack);
    expect(a.order!.now!.left).toBe(ORDER.NEED.air);
    a.events = [{ kind: 'floorCollapse' }];
    stepOrder(a, 0, a.stack);
    expect(a.order!.now!.left).toBe(ORDER.NEED.air - 1);
  });

  it('시간 주문은 QUICK틱 안에 부숴야 하고, 지나면 건물이 남아 있어도 끝난다', () => {
    const start = (): GameState => {
      for (let seed = 1; ; seed++) {
        const s = fresh(1);
        s.rngState = Math.imul(seed, 0x9e3779b9) >>> 0;
        s.stack = building();
        stepOrder(s, 0, null);
        if (s.order!.now!.id === 'quick') { s.events = []; return s; }
      }
    };
    const ok = start();
    const st = ok.stack;
    ok.tick += ORDER.QUICK - 1;
    stepOrder(ok, 0, st);
    expect(ok.order!.now).not.toBeNull();
    ok.tick += 1;
    ok.stack = null;
    ok.events = [{ kind: 'stackDestroy', n: 3 }]; // 마지막 틱에 부쉈다
    stepOrder(ok, 0, st);
    expect(orders(ok).map((e) => e.n)).toEqual([1]);

    const late = start();
    late.tick += ORDER.QUICK;
    stepOrder(late, 0, late.stack);
    expect([orders(late).map((e) => e.n), late.order!.now, late.score]).toEqual([[2], null, 0]);
  });

  it('마지막 층 주문은 공중에서 벤 완파만 — 땅에서 · 필살로 부수면 안 준다', () => {
    const end = (y: number, extra: JuiceEvent[] = []): number | undefined => {
      const s = asked('finish');
      const st = s.stack;
      s.player.y = y;
      s.stack = null;
      s.events = [...extra, { kind: 'floorCollapse' }, { kind: 'stackDestroy', n: 3 }];
      stepOrder(s, 0, st);
      return orders(s)[0].n;
    };
    expect([end(40), end(0), end(40, [{ kind: 'wazaHit' }]), end(40, [{ kind: 'wazaSwing' }])]).toEqual([1, 2, 2, 2]);
  });

  it('시간 주문은 제때 쓴 필살이 터질 때까지 기다린다', () => {
    const s = asked('quick');
    s.waza = 'mukjul';
    s.wazaGauge = WAZA_GAUGE.MAX;
    s.order!.now!.until = 20; // 터짐은 이보다 늦다
    advance(s, { ...EMPTY_INPUT, special: true });
    for (let i = 0; i < 200 && s.order!.now; i++) advance(s, EMPTY_INPUT);
    expect(s.tick).toBeGreaterThan(20);
    expect(orders(s).map((e) => e.n)).toEqual([1]);
  });

  it('「하지 않기」 주문은 어긴 틱에 끝나고, 안 어기고 부수면 받는다', () => {
    for (const [id, bad] of [['noGuard', 'guardBounce'], ['noGuard', 'guardAirBounce'], ['noJump', 'jump']] as const) {
      const no = asked(id);
      no.events = [{ kind: bad }];
      stepOrder(no, 0, no.stack);
      expect([no.score, no.order!.now, orders(no)[0].n]).toEqual([0, null, 2]);

      const ok = asked(id);
      const st = ok.stack;
      ok.events = [{ kind: id === 'noGuard' ? 'jump' : 'guardBounce' }];
      stepOrder(ok, 0, st);
      expect(ok.order!.now).not.toBeNull();
      ok.stack = null;
      ok.events = [{ kind: 'floorCollapse' }, { kind: 'stackDestroy', n: 3 }];
      stepOrder(ok, 0, st);
      expect([ok.score, orders(ok)[0].n]).toEqual([ORDER.PTS, 1]);
    }
  });

  it('order가 null인 판은 아무 주문도 안 나온다', () => {
    const s = makeState({ seed: 3 });
    s.drops = 40;
    for (let i = 0; i < 600; i++) advance(s, EMPTY_INPUT);
    expect(orders(s)).toEqual([]);
  });
});
