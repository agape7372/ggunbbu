export async function openTitle(page, baseUrl) {
  const url = new URL(baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  url.searchParams.set('debug', '1');
  await page.goto(url.href);
  await page.locator('[data-screen="boot"]:not([hidden])').click();
  // 홈까지 뜨는 창을 차례로 닫는다. 닫기가 먼저다(주홍 단추는 상점으로 데려가기도 한다) (조작 안내 · 출근부 받기 · 확인 · 안내 창) — 홈 개편(크레인 · 「착수」) 뒤 흐름
  const stage = page.locator('[data-act="stage"]');
  for (let i = 0; i < 24; i++) {
    for (const sel of ['[data-act="modal-close"]', '.ov-modal:not([hidden]) .cta', '[data-act="ask-yes"]', '.rf-ok']) {
      const el = page.locator(sel).first();
      if (await el.isVisible().catch(() => false)) { await el.click().catch(() => {}); await page.waitForTimeout(400); }
    }
    const modals = await page.locator('.ov-modal:not([hidden]), .rf').count();
    if (modals === 0 && (await stage.isVisible().catch(() => false))) return;
    await page.waitForTimeout(250);
  }
  await stage.waitFor();
}

export async function startArcade(page) {
  await page.locator('[data-act="stage"]').click();
  const kit = page.locator('[data-act="kit-start"]');
  await kit.waitFor({ timeout: 1500 }).then(() => kit.click()).catch(() => {});
  const story = page.locator('[data-screen="story"]:not([hidden])');
  await story.waitFor({ timeout: 1500 }).then(() => story.click()).catch(() => {});
  await page.waitForFunction(() => window.__app.getState()?.tick > 5 && document.getElementById('stage')?.classList.contains('playing'));
  await page.waitForTimeout(1200); // 화면 전환 띠가 걷힐 때까지
}

export async function showDebugMenu(page, visible) {
  await page.locator('#debug-menu').evaluate((element, show) => {
    element.style.display = show ? '' : 'none';
  }, visible);
}
