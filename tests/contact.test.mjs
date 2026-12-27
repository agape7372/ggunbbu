// 설정 「문의」 — 주소는 처리방침과 같고, 메일 글엔 확인에 쓸 것만 미리 적힌다.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTACT_MAIL, contactHref } from '../src/ui/contact.ts';
import { lastError, watchErrors } from '../src/platform/oops.ts';

const bodyOf = (href) => decodeURIComponent(href.split('&body=')[1]);

describe('문의', () => {
  it('처리방침에 적힌 주소와 같다', () => {
    expect(readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8')).toContain(`mailto:${CONTACT_MAIL}`);
  });
  it('기종 · 새 주문 셋 · 마지막 오류를 적고, 없는 줄은 안 적는다', () => {
    const ua = 'Mozilla/5.0 (Linux; Android 16; SM-F731N; wv) AppleWebKit/537.36';
    const full = bodyOf(contactHref({ native: true, ua, orders: ['GPA.4', 'GPA.3', 'GPA.2', 'GPA.1'], error: 'x is not a function' }));
    expect(full).toMatch(/판 \d+\.\d+\.\d+ 앱/);
    expect(full).toContain('기기 Linux; Android 16; SM-F731N; wv');
    expect(full).toContain('주문 GPA.4\r\n주문 GPA.3\r\n주문 GPA.2\r\n오류 x is not a function');
    expect(full).not.toContain('GPA.1');
    expect(bodyOf(contactHref({ native: false, ua: '', orders: [], error: '' }))).not.toMatch(/주문|오류/);
  });
  it('마지막 오류 한 줄만 든다', () => {
    const on = {};
    watchErrors({ addEventListener: (k, f) => { on[k] = f; } });
    expect(lastError()).toBe('');
    on.error({ error: Object.assign(new Error('첫째'), { stack: '' }) });
    on.unhandledrejection({ reason: { message: '둘째', stack: 'Error\n at f (https://localhost/assets/index-AbC.js:3:120)' } });
    expect(lastError()).toBe('둘째 @ index-AbC.js:3:120');
  });
});
