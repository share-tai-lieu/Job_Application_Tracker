import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const OUT = resolve('snapshots/g35');

async function enterDemo(page: Page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('jobtrack.sidebar.pinned', '1'); } catch { return; }
  });
  await page.goto('/');
  await page.waitForTimeout(1200);
  const demo = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demo.count()) { await demo.click(); await page.waitForTimeout(1200); }
}

test('dossier no longer claims verification', async ({ page }) => {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await enterDemo(page);

  await page.goto('/#f/dossier');
  await page.waitForTimeout(2000);

  const main = page.locator('main');
  await expect(main).toBeVisible();

  const text = await main.innerText();
  console.log('--- DOSSIER PAGE TEXT (first 700 chars) ---');
  console.log(text.slice(0, 700));

  const falseClaims = ['XÁC THỰC BẢO CHỨNG', 'Bảo Chứng Số', 'được hệ thống xác thực'];
  for (const claim of falseClaims) {
    expect(text, `false claim still visible: ${claim}`).not.toContain(claim);
  }

  await page.screenshot({ path: resolve(OUT, 'dossier.png'), animations: 'disabled', fullPage: true });
});
