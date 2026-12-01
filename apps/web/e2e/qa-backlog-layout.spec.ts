import { test, expect, type Page, type TestInfo } from '@playwright/test';

test.beforeAll(async ({ request }) => { expect((await request.get('/')).ok()).toBeTruthy(); });

async function expandedGeometry(page: Page, info: TestInfo, state: string) {
  const sidebar = page.locator('aside.sidebar');
  await expect.poll(() => sidebar.evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(200);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(document.getAnimations().filter(animation => {
      const target = (animation.effect as KeyframeEffect | null)?.target;
      return target instanceof Element && Boolean(target.closest('aside.sidebar'));
    }).map(animation => animation.finished.catch(() => undefined)));
  });
  const measurements = await sidebar.locator('.sidebar-link > span').evaluateAll(elements => elements.map(element => {
    const el = element as HTMLElement;
    const range = document.createRange(); range.selectNodeContents(el);
    return { text: el.textContent, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, width: el.getBoundingClientRect().width, textWidth: range.getBoundingClientRect().width, height: el.getBoundingClientRect().height, display: getComputedStyle(el).display };
  }));
  expect(measurements.length).toBeGreaterThanOrEqual(5);
  for (const label of measurements) {
    expect(label.display).not.toBe('none');
    expect(label.clientWidth).toBeGreaterThan(0);
    expect(label.width).toBeGreaterThan(0);
    expect(label.height).toBeGreaterThan(0);
    expect(label.textWidth).toBeGreaterThan(0);
    expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth + 1);
    expect(label.textWidth).toBeLessThanOrEqual(label.width + 1);
  }
  await expect(sidebar.locator('a[href="#applications"] > small')).toHaveText('21');
  await info.attach(state + '-geometry', { body: JSON.stringify(measurements), contentType: 'application/json' });
  await info.attach(state + '-sidebar', { body: await sidebar.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
}

test('QA004 21-application fixture has unclipped labels pinned, on hover and with keyboard expansion', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem('jobtrack.sidebar.pinned', '1');
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(Array.from({ length: 21 }, (_, index) => ({
      id: 'qa-layout-' + index, company: 'Synthetic Layout ' + index, position: 'Engineer', status: 'Saved',
      url: '', source: '', jobCode: '', location: '', workMode: '', appliedAt: '', salary: '', notes: '', nextAction: '', deadline: '',
      createdAt: '2026-11-01T00:00:00Z', interviews: []
    }))));
  });
  await page.route('**/api/pro/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false, plan: 'free', expiresAt: null }) }));
  await page.goto('/#applications', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('main h1')).toHaveText('Hồ sơ ứng tuyển');
  await expect(page.locator('aside .sidebar-main a[href="#applications"] > span')).toHaveText('Ứng tuyển');
  await expandedGeometry(page, info, 'pinned');
  await page.getByRole('button', { name: 'Thu thanh điều hướng thành biểu tượng', exact: true }).click();
  const pin = page.getByRole('button', { name: 'Ghim thanh điều hướng mở rộng', exact: true });
  await page.mouse.move(1000, 100);
  await page.locator('main h1').click();
  await expect.poll(() => page.locator('aside.sidebar').evaluate(el => el.getBoundingClientRect().width)).toBeLessThan(100);
  await page.locator('aside.sidebar').hover();
  await expandedGeometry(page, info, 'hover');
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.move(1000, 100);
  await pin.focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('aside .sidebar-main a').first()).toBeFocused();
  await expandedGeometry(page, info, 'keyboard');
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
});
