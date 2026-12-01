import { test, expect } from '@playwright/test';
import { resolveIncompleteContrast } from './support/contrast';

test.beforeAll(async ({ request }) => { expect((await request.get('/')).ok()).toBeTruthy(); });

for (const width of [390, 1440]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test('QA048 visible CSV warnings coexist with duplicate and error rows at ' + width + ' ' + colorScheme, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.route('**/api/pro/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false, plan: 'free', expiresAt: null }) }));
      await page.goto('/#applications', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main h1')).toHaveText('Hồ sơ ứng tuyển');
      await page.getByLabel('Thao tác khác').click();
      await page.getByRole('button', { name: 'Nhập từ file CSV', exact: true }).click();
      const modal = page.getByRole('dialog', { name: 'Nhập hồ sơ hàng loạt từ file CSV' });
      const csv = 'company,position,status\nSynthetic Warning,Engineer,Đang chờ kết quả\nSynthetic Clean,Engineer,Saved\nSynthetic Warning,Engineer,Đang chờ kết quả\n,Missing Company,Đang chờ kết quả';
      await modal.locator('input[type=file]').setInputFiles({ name: 'synthetic-qa.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
      const rows = modal.locator('tbody tr');
      await expect(rows).toHaveCount(4);
      for (const index of [0, 2, 3]) await expect(rows.nth(index).locator('td').last()).toContainText('Trạng thái không nhận diện được:');
      await expect(rows.nth(0).locator('.badge-valid')).toHaveCount(0);
      await expect(rows.nth(0).locator('td').nth(3)).toHaveText('Saved');
      await expect(rows.nth(1).locator('.badge-valid')).toHaveText('Hợp lệ');
      await expect(rows.nth(2).locator('.badge-dup')).toContainText('Trùng lặp');
      await expect(rows.nth(3).locator('.badge-err')).toBeVisible();
      await expect(modal.getByRole('button', { name: 'Nhập 2 hồ sơ hợp lệ', exact: true })).toBeEnabled();
      await page.evaluate(() => document.fonts.ready);
      const rendered = [];
      for (const index of [0, 2, 3]) {
        const warning = rows.nth(index).locator('.field-help').last();
        await warning.scrollIntoViewIfNeeded();
        await warning.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
        const measurements = await resolveIncompleteContrast(page, [{ target: ['.csv-preview-table tbody tr:nth-child(' + (index + 1) + ') .field-help'] }]);
        await info.attach('warning-row-' + index + '-contrast', { body: JSON.stringify(measurements), contentType: 'application/json' });
        expect(measurements).toHaveLength(1);
        expect(measurements[0].status).toBe('pass');
        expect(measurements[0].samples.length).toBeGreaterThan(0);
        for (const sample of measurements[0].samples) expect(sample.ratio).toBeGreaterThanOrEqual(sample.threshold);
        rendered.push({ rowIndex: index, measurements });
      }
      const geometry = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: innerWidth }));
      expect(geometry.document).toBeLessThanOrEqual(geometry.viewport + 1);
      await info.attach('csv-warning-rendered-contrast', { body: JSON.stringify({ width, colorScheme, rendered, geometry }), contentType: 'application/json' });
      await info.attach('csv-warning-preview', { body: await page.screenshot({ fullPage: false, animations: 'disabled' }), contentType: 'image/png' });
      await page.evaluate(async () => {
        const url = '/src/data.ts';
        const { repository } = await import(url);
        (window as any).qaCsvRows = null;
        repository.importCsv = async (rows: unknown[]) => {
          (window as any).qaCsvRows = rows;
          return { importedCount: rows.length, skippedCount: 0, errors: [] };
        };
      });
      await modal.getByRole('button', { name: 'Nhập 2 hồ sơ hợp lệ', exact: true }).click();
      await expect(modal).toHaveCount(0);
      const imported = await page.evaluate(() => (window as any).qaCsvRows);
      expect(imported).toHaveLength(2);
      expect(imported.find((row: { company: string }) => row.company === 'Synthetic Warning').status).toBe('Saved');
    });
  }
}

for (const width of [390, 1440]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test('QA049 CSV card and duplicate-error body contrast at ' + width + ' ' + colorScheme, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.route('**/api/pro/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false, plan: 'free', expiresAt: null }) }));
      await page.goto('/#applications', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main h1')).toHaveText('Hồ sơ ứng tuyển');
      await page.getByLabel('Thao tác khác').click();
      await page.getByRole('button', { name: 'Nhập từ file CSV', exact: true }).click();
      const modal = page.getByRole('dialog', { name: 'Nhập hồ sơ hàng loạt từ file CSV' });
      const csv = 'company,position,status\nSynthetic Warning,Engineer,Đang chờ kết quả\nSynthetic Clean,Engineer,Saved\nSynthetic Warning,Engineer,Đang chờ kết quả\n,Missing Company,Đang chờ kết quả';
      await modal.locator('input[type=file]').setInputFiles({ name: 'synthetic-contrast-qa.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
      await expect(modal.locator('tbody tr')).toHaveCount(4);
      await page.evaluate(() => document.fonts.ready);
      const selectors = [
        '.csv-stat-card.stat-valid .stat-text',
        '.csv-stat-card.stat-duplicate .stat-text',
        '.csv-stat-card.stat-error .stat-text',
        '.csv-preview-table tbody tr:nth-child(3) .cell-company strong',
        '.csv-preview-table tbody tr:nth-child(3) .cell-position',
        '.csv-preview-table tbody tr:nth-child(4) .cell-company strong',
        '.csv-preview-table tbody tr:nth-child(4) .cell-position'
      ];
      const observations = [];
      for (const selector of selectors) {
        const target = modal.locator(selector);
        await expect(target).toHaveCount(1);
        await target.scrollIntoViewIfNeeded();
        await target.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
        const [rendered] = await resolveIncompleteContrast(page, [{ target: [selector] }]);
        await info.attach('qa049-contrast-' + observations.length, { body: JSON.stringify({ selector, rendered }), contentType: 'application/json' });
        expect(rendered.status).toBe('pass');
        expect(rendered.samples.length).toBeGreaterThanOrEqual(selector.includes('stat-text') ? 2 : 1);
        for (const sample of rendered.samples) {
          expect(sample.text.trim().length).toBeGreaterThan(0);
          expect(sample.ratio).toBeGreaterThanOrEqual(sample.threshold);
        }
        observations.push({ selector, rendered });
      }
      await info.attach('qa049-rendered-contrast', { body: JSON.stringify({ width, colorScheme, observations }), contentType: 'application/json' });
      await info.attach('qa049-preview', { body: await page.screenshot({ fullPage: false, animations: 'disabled' }), contentType: 'image/png' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    });
  }
}
