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

test('capture the G3 sidebar', async ({ page }) => {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

  await page.setViewportSize({ width: 1440, height: 900 });
  await enterDemo(page);
  await page.goto('/#dashboard');
  await page.waitForTimeout(900);

  const sidebar = page.locator('aside.sidebar');
  await expect(sidebar).toBeVisible();
  await sidebar.screenshot({ path: resolve(OUT, 'sidebar-expanded.png'), animations: 'disabled' });

  const primary = await page.locator('.sidebar-main a').allInnerTexts();
  const account = await page.locator('.sidebar-account-menu a').allInnerTexts();

  console.log('PRIMARY (' + primary.length + '): ' + JSON.stringify(primary));
  console.log('ACCOUNT (' + account.length + '): ' + JSON.stringify(account));

  const clipped = await page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll<HTMLElement>('.sidebar-link > span').forEach(el => {
      if (el.scrollWidth > el.clientWidth + 1) out.push(el.textContent + ' ' + el.scrollWidth + '>' + el.clientWidth);
    });
    return out;
  });
  console.log('CLIPPED: ' + JSON.stringify(clipped));
  expect(clipped, 'labels still clipped').toEqual([]);

  await page.screenshot({ path: resolve(OUT, 'dashboard-full.png'), fullPage: false, animations: 'disabled' });
});
