import { test, expect } from '@playwright/test';

for (const width of [390, 768, 1440]) {
  test(`main workspaces fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['dashboard', 'applications', 'interviews', 'analytics', 'analytics/skills', 'settings', 'account']) {
      await page.goto('/#' + route);
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('main h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route).toBe(true);
      await page.screenshot({ path: `snapshots/g5/${route.replace('/', '-')}-${width}.png`, fullPage: true, animations: 'disabled' });
    }
    await page.goto('/#applications');
    await page.getByRole('button', { name: 'Pipeline', exact: true }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Đã lưu', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `snapshots/g5/kanban-${width}.png`, fullPage: true, animations: 'disabled' });
    await page.locator('.kanban-open').first().click();
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `snapshots/g5/detail-${width}.png`, fullPage: true, animations: 'disabled' });
  });
}

test('application actions have one source and Kanban retains every status', async ({ page }) => {
  await page.goto('/#applications');
  await expect(page.getByRole('button', { name: 'Xuất file CSV', includeHidden: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Pipeline', exact: true }).click();
  await expect(page.locator('.kanban-open')).toHaveCount(12);
  await expect(page.locator('.pipeline-card [role="button"]')).toHaveCount(0);
  await expect(page.locator('.pipeline-card .status-Withdrawn')).toHaveCount(2);
  await expect(page.locator('.pipeline-card .status-Rejected')).toHaveCount(1);
});

test('settings subsection survives refresh and browser back', async ({ page }) => {
  await page.goto('/#settings');
  await page.getByRole('link', { name: 'Giao diện', exact: true }).click();
  await expect(page).toHaveURL(/#settings\/appearance$/);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Giao diện', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  await expect(page).toHaveURL(/#settings$/);
});

test('interview practice opens a real route without inventing an agenda item', async ({ page }) => {
  await page.goto('/#interviews');
  await expect(page.locator('.interviews-stats-grid')).toHaveCount(0);
  await page.locator('.interviews-header').getByRole('button', { name: 'Luyện phỏng vấn AI', exact: true }).click();
  await expect(page).toHaveURL(/#f\/simulation$/);
  await expect(page.locator('main h1')).toHaveText('Luyện phỏng vấn');
});

test('analytics and skills share linked navigation', async ({ page }) => {
  await page.goto('/#analytics');
  await page.getByRole('link', { name: 'Kế hoạch kỹ năng', exact: true }).click();
  await expect(page).toHaveURL(/#analytics\/skills$/);
  await expect(page.getByRole('link', { name: 'Kế hoạch kỹ năng', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveTitle('Kế hoạch kỹ năng · JobTrack');
  await expect(page.locator('.breadcrumb strong')).toHaveText('Kế hoạch kỹ năng');
});

test('display density uses a native radio group with arrow navigation', async ({ page }) => {
  await page.goto('/#settings/appearance');
  const group = page.getByRole('radiogroup', { name: 'Mật độ hiển thị' });
  const comfortable = group.getByRole('radio', { name: /Thoáng/ });
  const compact = group.getByRole('radio', { name: /Gọn/ });
  await comfortable.check();
  await comfortable.focus();
  await page.keyboard.press('ArrowRight');
  await expect(compact).toBeChecked();
  await expect(compact).toBeFocused();
});
