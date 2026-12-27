// innerHTML 템플릿에 넣는 문자열 이스케이프 — UI 화면들이 같이 쓴다.

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string
  ));
}

/** 붓글씨 제목 속 숫자 덩어리만 --black으로 감싼다(.bn — 붓글씨 2는 Z로 읽힌다). 나머지는 escapeHtml과 같다 */
export function brushNum(s: string): string {
  // 숫자 덩어리로 먼저 가른다 — escapeHtml 뒤에 찾으면 &#39;의 39까지 감싼다
  return s.split(/(\d[\d,.:]*)/).map((t, i) => (i % 2 ? `<span class="bn">${t}</span>` : escapeHtml(t))).join('');
}

/** 구석 안내 단추 — 눌러야 펼쳐지는 구입 안내. 네이티브 details라 키보드 · 낭독이 그대로 된다 */
export function infoHtml(lines: readonly string[]): string {
  return '<details class="info"><summary aria-label="구매 안내"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 11v7"/><circle class="d" cx="12" cy="7" r="1.6"/></svg></summary>'
    + `<div class="info-b">${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}</div></details>`;
}

/** 결과 카드 목표 줄 — 줄이 접힐 때 가운뎃점이 새 줄 머리에 서지 않게 앞말에 붙인다 */
export const goalHtml = (s: string): string => escapeHtml(s).replaceAll(' · ', '&nbsp;· ');

/** 결과 카드 실적 이름들 — 둘까지 적고 나머지는 수만. 이름 안에서는 줄이 안 끊긴다(「금고」와 「10개」가 두 줄로 갈렸다, 12-27) */
export const achieveList = (names: readonly string[]): string =>
  names.slice(0, 2).map((n) => n.replaceAll(' ', '\u00a0')).join(' · ') + (names.length > 2 ? ` 외 ${names.length - 2}개` : '');
