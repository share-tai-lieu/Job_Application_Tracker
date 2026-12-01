import { chromium, expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

test.use({ viewport: null, deviceScaleFactor: undefined });

const routes = [['dashboard', 'Hôm nay của bạn'], ['settings', 'Cài đặt'], ['analytics/skills', 'Kế hoạch kỹ năng'], ['f/decision', 'So sánh cơ hội'], ['f/email', 'Hộp thư thông minh'], ['f/dossier', 'Liên kết chia sẻ cũ']] as const;
async function measure(page: Page) {
  return page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio, scale: visualViewport?.scale, rootZoom: getComputedStyle(document.documentElement).zoom, bodyZoom: getComputedStyle(document.body).zoom, viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
}
async function captureViewport(page: Page) {
  const measured = await measure(page), session = await page.context().newCDPSession(page);
  let encoded: string;
  try { encoded = (await session.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, fromSurface: true })).data; } finally { await session.detach(); }
  const body = Buffer.from(encoded, 'base64'), png = PNG.sync.read(body);
  expect(Math.abs(png.width - measured.width * measured.dpr)).toBeLessThanOrEqual(2); expect(Math.abs(png.height - measured.height * measured.dpr)).toBeLessThanOrEqual(2);
  const colors = new Set<number>(); for (let i = 0; i < png.data.length && colors.size < 33; i += 4) colors.add((png.data[i] << 16) | (png.data[i + 1] << 8) | png.data[i + 2]);
  expect(colors.size).toBeGreaterThan(16);
  return { body, dimensions: { width: png.width, height: png.height, measured } };
}
for (const colorScheme of ['light', 'dark'] as const) {
  test('native browser zoom 200 percent preserves reflow and profile operation in ' + colorScheme, async ({ browserName, baseURL }, info) => {
    test.setTimeout(180000);
    expect(browserName).toBe('chromium'); expect(baseURL).toBeTruthy();
    const extension = info.outputPath('zoom-extension'); mkdirSync(extension, { recursive: true });
    writeFileSync(join(extension, 'manifest.json'), JSON.stringify({ manifest_version: 3, name: 'JobTrack isolated native zoom check', version: '1.0.0', permissions: ['tabs'], background: { service_worker: 'worker.js' } }));
    writeFileSync(join(extension, 'worker.js'), 'chrome.runtime.onInstalled.addListener(() => {});\n');
    const context = await chromium.launchPersistentContext(info.outputPath('chromium-profile'), { channel: 'chromium', headless: true, viewport: null, deviceScaleFactor: undefined, colorScheme, reducedMotion: 'reduce', args: ['--window-size=1280,900', '--disable-extensions-except=' + extension, '--load-extension=' + extension] });
    let resetZoom: (() => Promise<number>) | undefined;
    try {
      await context.route('**/api/pro/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ isPro: false }) }));
      const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
      const page = await context.newPage(); const nativeDpr = await page.evaluate(() => devicePixelRatio);
      const setZoom = (factor: number) => worker.evaluate(async ({ url, factor }) => {
        const api = (globalThis as any).chrome; const tabs = await api.tabs.query({}); const tab = tabs.find((candidate: any) => candidate.url === url);
        if (!tab?.id) throw new Error('Owned zoom test tab not found: ' + url);
        await api.tabs.setZoomSettings(tab.id, { mode: 'automatic', scope: 'per-tab' }); await api.tabs.setZoom(tab.id, factor); return api.tabs.getZoom(tab.id) as Promise<number>;
      }, { url: page.url(), factor });
      resetZoom = () => setZoom(1);
      for (const [route, title] of routes) {
        await page.goto(new URL('/#' + route, baseURL!).href);
        const main = page.locator('main'); const heading = main.getByRole('heading', { name: title, level: 1, exact: true });
        await expect(heading).toBeVisible(); if (route.startsWith('f/')) await expect(page.locator('.feature-content')).toBeVisible();
        await page.waitForLoadState('networkidle'); await page.evaluate(() => document.fonts.ready);
        await expect(main.getByRole('heading', { name: /^(Chưa kết nối được máy chủ|Chưa tải được hồ sơ|Chưa tải được kế hoạch kỹ năng)$/ })).toHaveCount(0);
        expect(await setZoom(1)).toBe(1); await page.waitForFunction(dpr => Math.abs(devicePixelRatio - dpr) < .001, nativeDpr);
        const before = await measure(page); const zoom = await setZoom(2); expect(zoom).toBe(2);
        await page.waitForFunction(dpr => Math.abs(devicePixelRatio - dpr * 2) < .001, before.dpr);
        const after = await measure(page); expect(after.dpr).toBeCloseTo(before.dpr * 2, 3); expect(Math.abs(after.width * 2 - before.width)).toBeLessThanOrEqual(2);
        expect(after.scale).toBe(1); expect(after.rootZoom).toBe('1'); expect(after.bodyZoom).toBe('1'); expect(after.document).toBeLessThanOrEqual(after.viewport + 1); expect(after.body).toBeLessThanOrEqual(after.viewport + 1);
        await heading.scrollIntoViewIfNeeded(); await heading.click({ trial: true });
        const action = main.locator('button:visible:not(:disabled), a[href]:visible, input:visible:not(:disabled), textarea:visible:not(:disabled), select:visible:not(:disabled)').first();
        await expect(action).toBeVisible(); await action.scrollIntoViewIfNeeded(); await action.click({ trial: true });
        const name = route.replaceAll('/', '-'), capture = await captureViewport(page); await info.attach('native-zoom-' + name, { body: JSON.stringify({ colorScheme, route, zoom, before, after, capture: capture.dimensions }, null, 2), contentType: 'application/json' });
        await info.attach('native-zoom-' + name + '-screen', { body: capture.body, contentType: 'image/png' });
        if (route === 'settings') {
          const trigger = main.getByRole('button', { name: 'Hồ sơ ứng viên', exact: true }); await trigger.click();
          const modal = page.getByRole('dialog', { name: 'Hồ sơ ứng viên cá nhân', exact: true }); const save = modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true }); await expect(save).toBeEnabled();
          await modal.locator('label').filter({ hasText: 'Họ và tên *' }).click(); await expect(modal.getByLabel('Họ và tên *', { exact: true })).toBeFocused();
          await page.keyboard.press('Tab'); await expect(modal.getByLabel('Email liên hệ *', { exact: true })).toBeFocused();
          const profileTop = await captureViewport(page); await info.attach('native-zoom-profile-top', { body: profileTop.body, contentType: 'image/png' });
          await save.scrollIntoViewIfNeeded(); await save.click({ trial: true });
          const size = await modal.evaluate(e => ({ content: e.scrollWidth, available: e.clientWidth })); expect(size.content).toBeLessThanOrEqual(size.available + 1);
          const dialogPage = await measure(page); expect(dialogPage.document).toBeLessThanOrEqual(dialogPage.viewport + 1); expect(dialogPage.body).toBeLessThanOrEqual(dialogPage.viewport + 1);
          const profileBottom = await captureViewport(page);
          await info.attach('native-zoom-profile', { body: profileBottom.body, contentType: 'image/png' });
          await info.attach('native-zoom-profile-geometry', { body: JSON.stringify({ colorScheme, size, dialogPage, top: profileTop.dimensions, bottom: profileBottom.dimensions }), contentType: 'application/json' });
          await page.keyboard.press('Escape'); await expect(modal).toHaveCount(0); await expect(trigger).toBeFocused();
        }
      }
    } finally { try { if (resetZoom) expect(await resetZoom()).toBe(1); } finally { await context.close(); } }
  });
}
