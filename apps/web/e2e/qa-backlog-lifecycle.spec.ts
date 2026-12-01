import { test, expect, type Page } from '@playwright/test';

test.beforeAll(async ({ request }) => { expect((await request.get('/')).ok()).toBeTruthy(); });

async function openSeeded(page: Page, status: string) {
  await page.addInitScript(status => {
    localStorage.setItem('jobtrack.design.v1', JSON.stringify([{
      id: 'qa-browser-application', company: 'Synthetic Lifecycle', position: 'Engineer', status,
      url: '', source: '', jobCode: '', location: '', workMode: '', appliedAt: '', salary: '',
      notes: '', nextAction: '', deadline: '', createdAt: '2026-11-01T00:00:00Z',
      statusUpdatedAt: '2026-11-03T00:00:00Z', priority: 'urgent', tags: [], scorecard: {}, interviews: []
    }]));
  }, status);
  await page.route('**/api/pro/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false, plan: 'free', expiresAt: null }) }));
  await page.goto('/#application/qa-browser-application', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Sửa hồ sơ', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sửa hồ sơ', exact: true }).click();
  return page.getByRole('dialog', { name: 'Sửa hồ sơ', exact: true });
}

test('QA002 edit form disables illegal transition and preserves notes-only state', async ({ page }) => {
  const modal = await openSeeded(page, 'Offer');
  const status = modal.getByLabel('Trạng thái hiện tại', { exact: true });
  await expect(status.locator('option[value=Saved]')).toBeDisabled();
  await expect(status.locator('option[value=Offer]')).toBeEnabled();
  await expect(status.locator('option[value=Rejected]')).toBeEnabled();
  await modal.getByLabel('Ghi chú', { exact: true }).fill('Preserved offer note');
  await modal.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(modal).toHaveCount(0);
  const [saved] = await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.design.v1')!));
  expect(saved).toMatchObject({ status: 'Offer', notes: 'Preserved offer note', priority: 'urgent', statusUpdatedAt: '2026-11-03T00:00:00Z' });
});

for (const originalStatus of ['Rejected', 'Withdrawn']) {
  test('QA002 ' + originalStatus + ' form reopening requires confirmation and cancel keeps original', async ({ page }) => {
    let modal = await openSeeded(page, originalStatus);
    await modal.getByLabel('Trạng thái hiện tại', { exact: true }).selectOption('Applied');
    await modal.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await expect(modal.getByRole('heading', { name: 'Bạn muốn ứng tuyển lại?', exact: true })).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.design.v1')!)[0].status)).toBe(originalStatus);
    await modal.getByRole('button', { name: 'Hủy', exact: true }).click();
    await modal.getByRole('button', { name: 'Bỏ thay đổi', exact: true }).click();
    await expect(modal).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.design.v1')!)[0].status)).toBe(originalStatus);
    await page.getByRole('button', { name: 'Sửa hồ sơ', exact: true }).click();
    modal = page.getByRole('dialog', { name: 'Sửa hồ sơ', exact: true });
    await modal.getByLabel('Trạng thái hiện tại', { exact: true }).selectOption('Applied');
    await modal.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await modal.getByRole('button', { name: 'Xác nhận ứng tuyển lại', exact: true }).click();
    await expect(modal.getByRole('status')).toContainText('Bấm Lưu thay đổi');
    await modal.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
    await expect(modal).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.design.v1')!)[0].status)).toBe('Applied');
  });
}
