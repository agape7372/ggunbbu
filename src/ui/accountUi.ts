// 설정 「기록 이어 두기」 — 계정(platform/account.ts)의 줄과 창. 문이 닫혀 있으면 줄 자체가 없다(docs/RELEASE.md §9).
import { createAccount, PROVIDERS, type Account, type AccountHost, type Notice, type Provider } from '../platform/account';
import type { OverlayApi } from './overlay';

/** at = 서버와 마지막으로 맞은 때(0 = 아직) */
export interface AccountView { by: readonly Provider[]; at: number }

const NAME: Record<Provider, string> = { google: '구글', kakao: '카카오' };

/** 12월 27일 13:20 */
export function whenText(at: number): string {
  const d = new Date(at);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 설정 화면의 계정 칸을 채운다. null = 안 그린다 */
export function paintAccount(el: HTMLElement, v: AccountView | null): void {
  el.hidden = !v;
  if (!v) { el.innerHTML = ''; return; }
  const linked = v.by;
  const row = (act: string, label: string, cls = ''): string => `<button type="button" class="set-link${cls}" data-act="account" data-acc="${act}">${label}</button>`;
  el.innerHTML = `<h3 class="set-h">기록 이어 두기</h3><p class="set-foot acc-note">${linked.length
    ? `${linked.map((p) => NAME[p]).join(' · ')} 계정에 이어 뒀어요. ${v.at ? `${whenText(v.at)}까지의 기록과 산 것을 맡겨 뒀어요.` : '인터넷에 닿으면 기록과 산 것을 맡겨요.'}`
    : '폰을 바꾸거나 다시 깔아도 기록과 산 것이 남아요. 안 해도 게임은 그대로예요.'}</p>`
    + `<div class="set-links">${PROVIDERS.filter((p) => !linked.includes(p)).map((p) => row(p, `${NAME[p]}로 잇기`)).join('')}`
    + `${linked.length ? row('bye', '계정 지우기', ' danger') : ''}</div>`;
}

type Host = Pick<AccountHost, 'read' | 'free' | 'write'> & {
  overlay: Pick<OverlayApi, 'ask' | 'toast'>;
  /** 설정이 열려 있으면 다시 그린다 */
  redraw(): void;
  sfx(ok: boolean): void;
};

export function createAccountUi(h: Host): { account: Account; view(): AccountView | null; act(name: string): void } {
  const { overlay } = h;

  function notice(kind: Notice, by?: Provider): void {
    const name = by ? NAME[by] : '계정';
    h.sfx(kind === 'linked');
    if (kind === 'linked') overlay.toast(`${by ? `${name} 계정` : '계정'}에 이어 뒀어요.`);
    else if (kind === 'email') {
      overlay.ask({ meta: '알림', title: '이메일 동의가 필요해요', lines: ['로그인 창에서 이메일을 함께 골라야 이어 둘 수 있어요. 이메일은 로그인에만 써요.'], yes: '다시', no: '닫기' }, () => go(by));
    } else if (kind === 'taken' && by) {
      overlay.ask({
        meta: '알림', title: '이미 쓰는 계정이에요', lines: [`이 ${name} 계정에는 다른 기록이 이어져 있어요.`, '그 계정으로 바꾸면 이 폰의 기록과 합쳐요. 최고 점수와 가진 것은 좋은 쪽이 남아요.'],
        yes: '바꾸기', no: '닫기',
      }, () => go(by, true));
    } else if (kind === 'out') overlay.toast('계정 연결이 풀렸어요. 설정에서 다시 이어 주세요.');
    else overlay.toast('못 이었어요. 잠시 뒤 다시 눌러 주세요.');
  }

  function go(by?: Provider, swap = false): void {
    if (!by) return;
    void account.connect(by, swap).then((ok) => { if (!ok) notice('fail', by); }, () => notice('fail', by));
  }

  const account = createAccount({ read: h.read, free: h.free, write: h.write, changed: h.redraw, notice });

  return {
    account,
    view: () => (account.open() ? { by: account.linked(), at: account.savedAt() } : null),
    act(name): void {
      h.sfx(true);
      if (name === 'bye') {
        overlay.ask({
          meta: '확인', title: '계정을 지울까요?', lines: ['서버에 맡긴 기록과 로그인 정보를 지워요. 이 폰의 기록은 남아요.'], yes: '지우기', no: '닫기',
        }, () => {
          void account.remove().then((ok) => overlay.toast(ok ? '계정을 지웠어요.' : '못 지웠어요. 인터넷을 확인해 주세요.'));
        });
        return;
      }
      const by = PROVIDERS.find((p) => p === name);
      if (!by) return;
      if (account.linked().length) { go(by); return; }
      overlay.ask({
        meta: '기록 이어 두기', title: `${NAME[by]}로 이을까요?`,
        lines: ['기록과 산 것을 서버에 맡겨 둬요. 이메일은 로그인에만 써요.', '만 14세부터 할 수 있어요.'],
        yes: '14세 이상 · 잇기', no: '닫기',
      }, () => go(by));
    },
  };
}
