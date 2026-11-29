import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const OUT = resolve('snapshots/g3');

async function enterDemo(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('jobtrack.sidebar.pinned', '1');
    } catch {
      return;
    }
  });
  await page.goto('/');
  await page.waitForTimeout(400);
  const demoButton = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demoButton.count()) {
    await demoButton.click();
    await page.waitForTimeout(700);
  }
}

test.describe('G3 mobile and routes', () => {
  test('mobile bottom nav has 5 targets and drawer lists every feature', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterDemo(page);
    await page.goto('/#dashboard');
    await page.waitForTimeout(800);

    const bottomNav = page.locator('nav.bottom-nav');
    await expect(bottomNav).toBeVisible();

    const targets = await bottomNav.locator('a, button').count();
    expect(targets, 'bottom nav lost a target').toBe(5);

    await page.getByRole('button', { name: 'Mở công cụ và tài khoản', exact: true }).click();
    await page.waitForTimeout(600);

    const drawer = page.locator('dialog.mobile-drawer');
    await expect(drawer).toBeVisible();

    await expect(drawer.locator('.mobile-drawer-grid button')).toHaveText([
      'Mạng lưới kết nối', 'Hộp thư thông minh', 'So sánh cơ hội', 'Hồ sơ công ty',
      'Thư viện CV', 'Tối ưu hóa ATS', 'Luyện phỏng vấn'
    ]);
    await expect(drawer.getByRole('button', { name: 'Hồ sơ công khai', exact: true })).toHaveCount(0);

    if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: resolve(OUT, 'mobile-drawer.png'), animations: 'disabled' });
  });

  test('every sidebar link resolves to a rendered page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await enterDemo(page);

    const hrefs = await page.locator('.sidebar-link').evaluateAll(els =>
      els.map(e => (e as HTMLAnchorElement).getAttribute('href') ?? '')
    );
    expect(hrefs.length, 'no sidebar links').toBeGreaterThan(0);

    const broken: string[] = [];
    for (const href of hrefs) {
      await page.goto('/' + href);
      await page.waitForTimeout(700);
      const text = (await page.locator('main').innerText().catch(() => '')).trim();
      if (text.length < 10) broken.push(href);
    }
    expect(broken, 'sidebar links rendering an empty page: ' + broken.join(', ')).toEqual([]);
  });

  test('settings retain legacy link controls and trash access', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await enterDemo(page);

    for (const [label, expectText] of [
      ['Cài đặt', /cài đặt|giao diện|bảo mật/i],
      ['Thùng rác', /thùng rác|khôi phục|đã xoá/i],
    ] as const) {
      if (label === 'Cài đặt') {
        await page.locator('.sidebar-account-menu a', { hasText: label }).click();
      } else {
        await page.locator('.sidebar-tools').click();
        const drawer = page.locator('dialog.mobile-drawer');
        await drawer.getByRole('link', { name: label, exact: true }).click();
      }
      await expect(page.locator('main'), label + ' opened an empty page').toContainText(expectText);
    }
    await page.goto('/#settings/data');
    await page.getByRole('link', { name: 'Liên kết chia sẻ cũ', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Liên kết chia sẻ cũ', level: 1 })).toBeVisible();
  });
});
