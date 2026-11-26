import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const OUT_ROOT = process.env.SNAPSHOT_DIR || 'snapshots';

const SCREENS = [
  { key: 'dashboard', hash: '/#dashboard' },
  { key: 'applications', hash: '/#applications' },
  { key: 'detail', hash: '/#applications' },
  { key: 'interviews', hash: '/#interviews' },
  { key: 'analytics', hash: '/#analytics' },
  { key: 'settings', hash: '/#settings' },
];

const VIEWPORTS = [
  { key: 'mobile', width: 390, height: 844 },
  { key: 'tablet', width: 768, height: 1024 },
  { key: 'desktop', width: 1440, height: 900 },
];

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

test.describe('G1 snapshots', () => {
  for (const vp of VIEWPORTS) {
    for (const screen of SCREENS) {
      test(`${screen.key} at ${vp.key}`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await enterDemo(page);

        if (screen.key === 'detail') {
          await page.goto('/#applications');
          await page.waitForTimeout(700);
          const firstRow = page.locator('.application-name').first();
          if (await firstRow.count()) {
            await firstRow.click();
            await page.waitForTimeout(800);
          }
        } else {
          await page.goto(screen.hash);
          await page.waitForTimeout(900);
        }

        await page.waitForLoadState('networkidle').catch(() => undefined);
        await page.waitForTimeout(400);

        const dir = resolve(OUT_ROOT, vp.key);
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

        await page.screenshot({
          path: resolve(dir, `${screen.key}.png`),
          fullPage: true,
          animations: 'disabled',
          caret: 'hide',
        });

        await expect(page.locator('body')).toBeVisible();
      });
    }
  }
});
