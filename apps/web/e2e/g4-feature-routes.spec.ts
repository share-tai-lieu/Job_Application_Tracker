import { test, expect } from '@playwright/test';
import { allFeatures, featureTitles } from '../src/features';

for (const feature of allFeatures) {
  test(`${feature.key}: deep link renders a page and survives reload and Escape`, async ({ page }) => {
    await page.goto(`/#f/${feature.key}`);
    const section = page.locator(`section.feature-route[data-feature="${feature.key}"]`);
    const heading = section.getByRole('heading', { level: 1, name: featureTitles[feature.key], exact: true });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(section.locator('.feature-content')).toBeVisible();
    await expect(section.locator(':scope > [aria-modal="true"], :scope > [role="dialog"]')).toHaveCount(0);
    await expect(section.locator('.crm-modal-backdrop, .modal-backdrop, .resume-optimizer-modal-overlay, .simulation-modal-backdrop, .dossier-modal-backdrop')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(new RegExp(`#f/${feature.key}$`));
    await expect(heading).toBeVisible();
    await page.reload();
    await expect(heading).toBeVisible();
    await section.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page).toHaveURL(/#dashboard$/);
  });
}

test('feature back and browser history preserve the originating application URL', async ({ page }) => {
  await page.goto('/#applications');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => { location.hash = 'f/resumeOptimizer?appId=missing-application'; });
  await expect(page.getByRole('heading', { level: 1, name: featureTitles.resumeOptimizer })).toBeVisible();
  await expect(page.locator('.feature-content')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: featureTitles.resumeOptimizer })).toBeFocused();
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#applications$/);
  await page.goForward();
  await expect(page).toHaveURL(/#f\/resumeOptimizer\?appId=missing-application$/);
  await expect(page.getByRole('heading', { level: 1, name: featureTitles.resumeOptimizer })).toBeFocused();
});

for (const width of [390, 768, 1440]) {
  test(`feature pages fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const feature of allFeatures) {
      await page.goto(`/#f/${feature.key}`);
      await expect(page.locator('.feature-content')).toBeVisible();
      await expect(page.getByRole('heading', { level: 1, name: featureTitles[feature.key], exact: true })).toBeVisible();
      const overflow = await page.evaluate(() => Array.from(document.querySelectorAll('.feature-route *')).filter(el => el.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(el.parentElement!).overflowX !== 'auto').map(el => ({ name: el.className, right: el.getBoundingClientRect().right })).slice(0, 12));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), JSON.stringify({ feature: feature.key, overflow })).toBe(true);
      await page.screenshot({ path: `snapshots/g4/${feature.key}-${width}.png`, fullPage: true, animations: 'disabled' });
    }
  });
}

test('returning to an initial deep link keeps its safe back destination', async ({ page }) => {
  await page.goto('/#f/contacts');
  await expect(page.locator('.feature-content')).toBeVisible();
  await page.evaluate(() => { location.hash = 'dashboard'; });
  await expect(page).toHaveURL(/#dashboard$/);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: featureTitles.contacts })).toBeFocused();
  await page.getByRole('button', { name: 'Quay l\u1ea1i', exact: true }).click();
  await expect(page).toHaveURL(/#dashboard$/);
});

test('keyboard can reach the feature back button and leave the page', async ({ page }) => {
  await page.goto('/#f/contacts');
  await expect(page.getByRole('heading', { level: 1, name: featureTitles.contacts })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Quay l\u1ea1i', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#dashboard$/);
});
