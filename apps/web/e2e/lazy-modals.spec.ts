import { test, expect, type Page } from '@playwright/test';

const SIDEBAR_PINNED = 'jobtrack.sidebar.pinned';

async function enterDemo(page: Page) {
  await page.addInitScript((key) => {
    try {
      localStorage.setItem(key, '1');
    } catch {
      return;
    }
  }, SIDEBAR_PINNED);

  await page.goto('/');
  await page.waitForTimeout(400);

  const demoButton = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demoButton.count()) {
    await demoButton.click();
    await page.waitForTimeout(700);
  }
}

async function waitForChunkSettled(page: Page) {
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(1200);
}

test.describe('G0.6 — lazily loaded modals still render', () => {
  test('contacts feature renders its content after the chunk arrives', async ({ page }) => {
    await enterDemo(page);
    await page.goto('/#f/contacts');
    await waitForChunkSettled(page);

    const featurePage = page.locator('section.feature-route[data-feature="contacts"]');
    await expect(featurePage).toBeVisible();

    const text = await featurePage.innerText();
    expect(text.trim().length, 'contacts feature rendered no text after lazy load').toBeGreaterThan(20);
    expect(text, 'contacts feature did not show its own heading').toMatch(/Mạng Lưới|CRM|liên hệ/i);
  });

  test('email feature renders its content after the chunk arrives', async ({ page }) => {
    await enterDemo(page);
    await page.goto('/#f/email');
    await waitForChunkSettled(page);

    const featurePage = page.locator('section.feature-route[data-feature="email"]');
    await expect(featurePage).toBeVisible();

    const text = await featurePage.innerText();
    expect(text.trim().length, 'email feature rendered no text after lazy load').toBeGreaterThan(20);
  });

  test('trash feature renders its content after the chunk arrives', async ({ page }) => {
    await enterDemo(page);
    await page.goto('/#f/trash');
    await waitForChunkSettled(page);

    const featurePage = page.locator('section.feature-route[data-feature="trash"]');
    await expect(featurePage).toBeVisible();
    await expect(featurePage.locator('.feature-content')).toBeVisible();

    const text = await featurePage.innerText();
    expect(text.trim().length, 'trash feature rendered no text after lazy load').toBeGreaterThan(10);
  });

  test('pro feature renders its content after the chunk arrives', async ({ page }) => {
    await enterDemo(page);
    await page.goto('/#f/pro');
    await waitForChunkSettled(page);

    const featurePage = page.locator('section.feature-route[data-feature="pro"]');
    await expect(featurePage).toBeVisible();
    await expect(featurePage.locator('.feature-content')).toBeVisible();

    const text = await featurePage.innerText();
    expect(text.trim().length, 'pro feature rendered no text after lazy load').toBeGreaterThan(10);
  });
});
