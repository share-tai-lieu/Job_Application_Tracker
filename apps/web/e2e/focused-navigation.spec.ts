import { test, expect } from '@playwright/test';

for (const width of [390, 768, 1440]) {
  test(`focused navigation retains tools and routes at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#dashboard');
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('.workspace-footer')).toHaveCount(0);
    await expect(page.locator('.topbar .pro-upgrade-nav-btn')).toHaveCount(0);
    if (width <= 700) {
      const nav = page.getByRole('navigation', { name: 'Điều hướng mobile' });
      await expect(nav.locator('a,button')).toHaveCount(5);
      await nav.getByRole('link', { name: 'Kho CV', exact: true }).click();
    } else {
      const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
      await expect(nav.locator('a')).toHaveCount(4);
      await nav.getByRole('link', { name: 'Kho CV', exact: true }).click();
    }
    await expect(page).toHaveURL(/#f\/resume$/);
    await expect(page.getByRole('link', { name: 'Chia sẻ hồ sơ', exact: true })).toHaveCount(0);
    await page.goto('/#settings/data');
    await page.mouse.move(width - 20, 200);
    await page.getByRole('link', { name: 'Liên kết chia sẻ cũ', exact: true }).click();
    await expect(page).toHaveURL(/#f\/dossier$/);
    await expect(page.getByRole('heading', { name: 'Liên kết chia sẻ cũ', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page).toHaveURL(/#settings\/data$/);
    await page.mouse.move(width - 20, 200);
    await page.getByRole('link', { name: 'Liên kết chia sẻ cũ', exact: true }).click();
    await page.getByRole('button', { name: 'Mở công cụ và tài khoản', exact: true }).click();
    const tools = page.getByRole('dialog', { name: 'Công cụ và tài khoản', exact: true });
    await expect(tools).toBeVisible();
    await tools.getByRole('button', { name: 'Tài khoản & cài đặt', exact: true }).click();
    await expect(tools).not.toBeVisible();
    await expect(page).toHaveURL(/#settings$/);
    await page.getByRole('navigation', { name: 'Nhóm cài đặt' }).getByRole('link', { name: 'Dữ liệu', exact: true }).click();
    await expect(page).toHaveURL(/#settings\/data$/);
    await page.getByRole('button', { name: 'Mở thùng rác', exact: true }).click();
    await expect(page).toHaveURL(/#f\/trash$/);
    await page.goBack();
    await expect(page).toHaveURL(/#settings\/data$/);
    await page.goto('/#applications');
    await page.locator('.page-heading details summary').click();
    await page.getByRole('link', { name: 'Phân tích ứng tuyển', exact: true }).click();
    await expect(page).toHaveURL(/#analytics$/);
    await page.reload();
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `snapshots/focused/f1-analytics-${width}.png`, fullPage: true });
  });
}
