import { expect, test } from '@playwright/test';

for (const width of [320, 390, 768, 1440, 1920]) for (const theme of ['light', 'dark']) for (const mode of ['application', 'standard', 'wide', 'paired']) {
  test(`${mode} ${width} ${theme} remains centered and fills its form columns`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 768 ? 480 : 900 });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/**', route => route.abort());
    await page.goto(`/e2e/fixtures/dialog-layout.html?mode=${mode}&theme=${theme}`);
    await page.getByRole('button', { name: 'Open layout' }).click();
    const modal = page.locator('dialog[open]');
    await expect(modal).toBeVisible();
    const assertLayout = async () => {
      const geometry = await modal.evaluate(element => {
        const r = element.getBoundingClientRect();
        const grid = element.querySelector('.form-grid, .form-row')!;
        const fields = [...grid.children].map(child => child.getBoundingClientRect());
        return { x: r.x, y: r.y, width: r.width, height: r.height, viewportWidth: innerWidth, viewportHeight: innerHeight, scrollWidth: element.scrollWidth, clientWidth: element.clientWidth, columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length, gridWidth: grid.getBoundingClientRect().width, fields: fields.map(f => ({ x: f.x, y: f.y, width: f.width, right: f.right })), gridRight: grid.getBoundingClientRect().right };
      });
      expect(Math.abs(geometry.x - (geometry.viewportWidth - geometry.width) / 2)).toBeLessThanOrEqual(2);
      expect(Math.abs(geometry.y - (geometry.viewportHeight - geometry.height) / 2)).toBeLessThanOrEqual(2);
      expect(geometry.x).toBeGreaterThanOrEqual(width <= 700 ? 7 : 15);
      expect(geometry.y).toBeGreaterThanOrEqual(0);
      expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth + 1);
      const stacked = width <= (mode === 'paired' ? 768 : 700);
      expect(geometry.columns).toBe(stacked ? 1 : 2);
      expect(Math.abs(geometry.fields[0].width - geometry.fields[1].width)).toBeLessThanOrEqual(1);
      expect(Math.abs(geometry.fields[stacked ? 0 : 1].right - geometry.gridRight)).toBeLessThanOrEqual(1);
    };
    await assertLayout();
    if (mode === 'application') {
      await modal.locator('details > summary').click();
      await assertLayout();
      await modal.locator('textarea').last().scrollIntoViewIfNeeded();
      await expect(modal.locator('.dialog-actions')).toBeVisible();
    }
    await expect(modal.getByRole('button', { name: 'Đóng', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

for (const mode of ['inline', 'page']) test(`${mode} stays in document flow`, async ({ page }) => {
  await page.goto(`/e2e/fixtures/dialog-layout.html?mode=${mode}`);
  await page.getByRole('button', { name: 'Open layout' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.getByLabel('First field')).toBeVisible();
  if (mode === 'inline') await expect(page.locator('.dialog-inline')).toHaveCSS('position', 'static');
});

for (const mode of ['crm', 'simulation']) for (const width of [320, 390, 768]) for (const theme of ['light', 'dark']) test(`${mode} ${width} ${theme} contains every form control`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/e2e/fixtures/dialog-layout.html?mode=${mode}&theme=${theme}`);
  const modal = page.getByRole('dialog');
  const clipped = await modal.evaluate(element => {
    const r = element.getBoundingClientRect();
    return [...element.querySelectorAll('input, select, button')].filter(control => {
      const c = control.getBoundingClientRect();
      return c.left < r.left || c.right > r.right;
    }).map(control => control.id || control.textContent);
  });
  expect(clipped).toEqual([]);
});
