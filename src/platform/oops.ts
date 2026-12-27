// 마지막 오류 한 줄 — 어디로도 보내지 않는다. 설정 「문의」의 메일 글에 적어 두고, 보낼지는 본인이 보고 정한다.
let last = '';

export const lastError = (): string => last;

function note(e: unknown): void {
  const err = e as { message?: unknown; stack?: unknown } | null | undefined;
  const head = String(err?.message ?? e ?? '').slice(0, 120);
  const at = /(index|main|[\w-]+)[^\s/()]*\.(js|ts)[^\s()]*:\d+:\d+/.exec(String(err?.stack ?? ''))?.[0] ?? '';
  if (head) last = at ? `${head} @ ${at.slice(0, 80)}` : head;
}

export function watchErrors(w: Pick<Window, 'addEventListener'> = window): void {
  w.addEventListener('error', (e) => note((e as ErrorEvent).error ?? (e as ErrorEvent).message));
  w.addEventListener('unhandledrejection', (e) => note((e as PromiseRejectionEvent).reason));
}
