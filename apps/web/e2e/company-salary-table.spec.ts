import { expect, test } from '@playwright/test';
import { injectAxe } from './support/axe';

for (const colorScheme of ['light', 'dark'] as const) for (const populated of [false, true]) {
  test('company benchmark table has valid data semantics when ' + (populated ? 'populated' : 'empty') + ' in ' + colorScheme, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme });
    await page.route('**/api/pro/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false }) }));
    await page.goto('/#dashboard');
    await page.evaluate(async populated => {
      const url = '/src/data.ts';
      const { companyRepository } = await import(url);
      companyRepository.get = async (name: string) => ({
        name, industry: '', size: '', headquarters: '', website: '', description: '', techStack: [], cultureScores: null,
        salaryBenchmarks: populated ? [{ role: 'Synthetic Engineer', level: 'Senior', min: 20000000, max: 40000000, median: 30000000, currency: 'VND', sampleSize: 7 }] : [],
        interviewQuestions: [], recentReviews: [], keyPros: [], keyRedFlags: [], provenance: {}, places: null,
        enrichment: { canEnrich: false, running: false, attempts: 0, lastAttemptAt: null, lastError: null, missing: [] },
        updatedAt: '2026-12-02T00:00:00.000Z'
      });
      companyRepository.listSalaryContributions = async () => [];
      location.hash = 'f/company';
    }, populated);
    await page.getByLabel('Tên công ty', { exact: true }).fill('Synthetic Salary Company');
    await page.getByRole('button', { name: 'Tra cứu', exact: true }).click();
    await page.getByRole('button', { name: 'Đóng góp mức lương của bạn', exact: true }).waitFor();
    await expect(page.getByText('Chưa có ai đóng góp mức lương cho công ty này.', { exact: true })).toBeVisible();
    const table = page.locator('.salaries-table');
    if (populated) {
      await expect(table).toHaveCount(1);
      await expect(table.getByRole('columnheader')).toHaveCount(5);
      await expect(table.locator('tbody tr')).toHaveCount(1);
      await expect(table.getByRole('cell', { name: 'Synthetic Engineer', exact: true })).toBeVisible();
      await expect(table.getByRole('cell', { name: '7 báo cáo', exact: true })).toBeVisible();
    } else await expect(table).toHaveCount(0);
    await injectAxe(page);
    const axe = await page.evaluate(async () => {
      const result = await (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
      return { violations: result.violations, incomplete: result.incomplete };
    });
    await info.attach('company-salary-axe', { body: JSON.stringify(axe, null, 2), contentType: 'application/json' });
    await info.attach('company-salary-screen', { body: await page.screenshot({ fullPage: true, animations: 'disabled' }), contentType: 'image/png' });
    expect(axe.violations).toEqual([]);
    expect(axe.incomplete.filter((rule: any) => rule.id !== 'color-contrast')).toEqual([]);
  });
}
