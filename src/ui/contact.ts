// 문의 — 산 것이 안 들어왔거나 판이 멈춘 사람이 닿을 길. 판 번호 · 기기 · 주문 번호를 메일 글에 미리 적어 둔다.
import { APP_VERSION } from '../version';

/** 처리방침(public/privacy.html)에 적힌 주소와 같다 */
export const CONTACT_MAIL = 'zaballgam@gmail.com';

export interface ContactFacts {
  native: boolean;
  /** navigator.userAgent — 첫 괄호 안(안드로이드 판 · 기종)만 적는다 */
  ua: string;
  /** Play 주문 번호, 새것부터 */
  orders: readonly string[];
  error: string;
}

export function contactHref(f: ContactFacts): string {
  const lines = [
    '', '', '',
    '아래 줄은 확인에 써요. 지우지 말아 주세요.',
    `판 ${APP_VERSION} ${f.native ? '앱' : '웹'}`,
    `기기 ${/\(([^)]*)\)/.exec(f.ua)?.[1] ?? '모름'}`,
    ...f.orders.slice(0, 3).map((o) => `주문 ${o}`),
    ...(f.error ? [`오류 ${f.error}`] : []),
  ];
  return `mailto:${CONTACT_MAIL}?subject=${encodeURIComponent('건뿌 문의')}&body=${encodeURIComponent(lines.join('\r\n'))}`;
}

export const CONTACT_HTML = `<p>산 것이 안 들어왔거나 판이 멈췄으면 알려 주세요. 답은 메일로 드려요.</p>
  <p class="m-copy"><b>${CONTACT_MAIL.replace('@', '<wbr>@')}</b></p>`;
