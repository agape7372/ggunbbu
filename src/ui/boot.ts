// 시작 화면 — index.html에 이미 떠 있는 장면(.bt)을 무대 안으로 옮기고, 부르는 만큼 붓 한 획을 긋는다.
// 하는 일이 곧 막대다: 획이 다 그어져 「건뿌」가 드러나면 다 불러온 것이고, 누르면 그 획을 베며 홈이 열린다(cut.ts 베어 넘기기).
// 앱보다 먼저 도는 자리다 — 저장은 안 만지고, 장면이 없어도 게임은 켜진다.

import { TAGLINE } from '../content';

/** 막대가 차는 빠르기(1/초) — 부르는 동안 · 다 불러온 뒤 */
const FILL_HZ = [1.4, 2.6] as const;

export interface Boot {
  /** 찬 만큼(0~1) · 하는 일이 바뀌었으면 그 글. 뒤로 가지 않는다 */
  say(fill: number, text?: string): void;
  /** 다 불러왔다 — 이제부터 누를 수 있다. 획이 덜 그어졌어도 기다리게 하지 않는다 */
  ready(): void;
}

/** 다음 프레임의 찬 만큼 — 목표를 넘지도, 뒤로 가지도 않는다 */
export function nextFill(shown: number, goal: number, dtMs: number, done: boolean): number {
  return Math.max(shown, Math.min(goal, shown + (Math.max(0, dtMs) / 1000) * FILL_HZ[done ? 1 : 0]));
}

export function mountBoot(screen: HTMLElement | null): Boot {
  const bt = document.querySelector<HTMLElement>('.bt');
  const msg = bt?.querySelector<HTMLElement>('[data-boot-msg]');
  if (!bt || !msg || !screen) return { say: () => {}, ready: () => {} };
  bt.style.setProperty('--k', '1px');
  bt.querySelector('.bt-ink')!.insertAdjacentHTML('afterend', `<p class="bt-tag">${TAGLINE}</p>`);
  screen.append(bt);
  screen.inert = true;
  document.getElementById('boot-splash')?.remove();

  let goal = 0;
  let shown = 0;
  let done = false;
  let last = performance.now();
  const tick = (now: number): void => {
    if (!bt.isConnected) return;
    shown = nextFill(shown, goal, now - last, done);
    last = now;
    bt.style.setProperty('--p', shown.toFixed(4));
    if (shown >= 1) { bt.classList.add('done'); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  return {
    say(fill, text) {
      goal = Math.max(goal, Math.min(1, fill));
      if (!done && text && msg.textContent !== text) msg.textContent = text;
    },
    ready() {
      done = true;
      goal = 1;
      msg.textContent = '눌러서 들어오세요';
      screen.inert = false;
      screen.focus({ preventScroll: true });
    },
  };
}
