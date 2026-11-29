import { test, expect, type Page } from '@playwright/test';

async function openTool(page: Page, tool: 'company' | 'contacts', tab = 'interviews') {
  await page.goto(`/#application/demo-0/${tab}`);
  if (!await page.locator('.detail-tools').evaluate(element => (element as HTMLDetailsElement).open)) await page.locator('.detail-tools summary').click();
  const trigger = page.locator(`#tool-${tool}-demo-0`);
  await trigger.click();
  await expect(page).toHaveURL(new RegExp(`#f/${tool}\\?appId=demo-0$`));
  return trigger;
}

for (const width of [320, 390, 768, 1440]) {
  test(`Company and Contacts preserve source tab through reload and Back at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const tool of ['company', 'contacts'] as const) {
      await openTool(page, tool);
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('dialog[open]')).toHaveCount(0);
      await expect(page.locator('.workspace-context')).toContainText('FPT Software');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await page.reload();
      await expect(page.locator('.feature-route h1')).toBeVisible();
      await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
      await expect(page).toHaveURL(/#application\/demo-0\/interviews$/);
      await expect(page.getByRole('tab', { name: /Phỏng vấn/ })).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator(`#tool-${tool}-demo-0`)).toBeFocused();
    }
  });
}

test('Company starts with explicit selection and rejects invalid context before requesting', async ({ page }) => {
  await page.goto('/#f/company');
  await expect(page.getByLabel('Tên công ty', { exact: true })).toHaveValue('');
  await page.evaluate(async () => {
    const moduleUrl = '/src/data.ts';
    const { companyRepository } = await import(moduleUrl);
    companyRepository.get = async () => { throw new Error('Unexpected company request'); };
  });
  await page.evaluate(() => { location.hash = 'f/company?appId=missing'; });
  await expect(page.getByRole('heading', { name: 'Không tìm thấy hồ sơ ứng tuyển' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('Contextual Contacts scopes list and counters while standalone retains all owned contacts', async ({ page }) => {
  await page.goto('/#application/demo-0');
  await page.evaluate(async () => {
    const moduleUrl = '/src/data.ts';
    const { contactRepository } = await import(moduleUrl);
    contactRepository.list = async () => ['demo-0', 'demo-1', null].map((applicationId, index) => ({ id: `synthetic-${index}`, name: `Synthetic Contact ${index}`, company: 'Synthetic Company', type: 'recruiter', relationshipStrength: 'connected', applicationId, health: { isReconnectDue: true, isDormant: false, healthStatus: 'due', daysSinceLastContact: 40 } }));
  });
  await page.locator('.detail-tools summary').click();
  await page.locator('#tool-contacts-demo-0').click();
  await expect(page.locator('.crm-contact-card')).toHaveCount(1);
  await expect(page.locator('.crm-contact-name')).toHaveText('Synthetic Contact 0');
  await expect(page.locator('.crm-quick-stats')).toContainText('Tổng cộng: 1');
  await expect(page.locator('.crm-quick-stats')).toContainText('Cần hâm nóng: 1');
  await page.getByRole('button', { name: 'Thêm liên hệ mới', exact: true }).click();
  await expect(page.getByLabel('Liên kết hồ sơ ứng tuyển (tùy chọn)')).toHaveValue('demo-0');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Hủy bỏ', exact: true }).click();
  await page.getByRole('link', { name: 'Mở toàn bộ danh bạ', exact: true }).click();
  await expect(page.locator('.crm-contact-card')).toHaveCount(3);
});

test('Contacts draft guards Escape and navigation and blocks duplicate save while busy', async ({ page }) => {
  await openTool(page, 'contacts');
  await page.getByRole('button', { name: 'Thêm liên hệ mới', exact: true }).click();
  await page.getByLabel('Họ và tên *', { exact: true }).fill('Synthetic New Contact');
  await page.getByLabel('Công ty / Tổ chức *', { exact: true }).fill('Synthetic Company');
  page.once('dialog', dialog => dialog.dismiss());
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Họ và tên *', { exact: true })).toHaveValue('Synthetic New Contact');
  page.once('dialog', dialog => dialog.dismiss());
  await page.evaluate(() => { location.hash = 'applications'; });
  await expect(page).toHaveURL(/#f\/contacts\?appId=demo-0$/);
  await expect(page.getByLabel('Họ và tên *', { exact: true })).toHaveValue('Synthetic New Contact');
  await page.evaluate(async () => {
    const moduleUrl = '/src/data.ts';
    const { contactRepository } = await import(moduleUrl);
    contactRepository.create = (input: unknown) => new Promise(resolve => { (window as unknown as { finishContact: () => void }).finishContact = () => resolve({ id: 'synthetic-new', ...input as object }); });
  });
  await page.getByRole('button', { name: 'Tạo người liên hệ', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tạo người liên hệ', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Họ và tên *', { exact: true })).toBeDisabled();
  await page.evaluate(() => { location.hash = 'applications'; });
  await expect(page).toHaveURL(/#f\/contacts\?appId=demo-0$/);
  await page.evaluate(() => (window as unknown as { finishContact: () => void }).finishContact());
  await expect(page.getByLabel('Họ và tên *', { exact: true })).toHaveCount(0);
});

test('Company contribution draft guards navigation and company replacement', async ({ page }) => {
  await openTool(page, 'company');
  await page.getByRole('button', { name: 'Đóng góp mức lương của bạn', exact: true }).click();
  await page.locator('.salary-form').getByLabel('Vị trí', { exact: true }).fill('Synthetic Engineer');
  await page.getByLabel('Tên công ty', { exact: true }).fill('Other Synthetic Company');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Tra cứu', exact: true }).click();
  await expect(page.locator('.salary-form').getByLabel('Vị trí', { exact: true })).toHaveValue('Synthetic Engineer');
  await expect(page.locator('.company-profile-name')).toContainText('FPT Software');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page.locator('.salary-form').getByLabel('Vị trí', { exact: true })).toHaveValue('Synthetic Engineer');
  await page.locator('.salary-form').getByLabel('Lương tháng (VND)', { exact: true }).fill('25000000');
  await page.evaluate(async () => {
    const moduleUrl = '/src/data.ts';
    const { companyRepository } = await import(moduleUrl);
    companyRepository.addSalary = async () => { throw new Error('Synthetic contribution unavailable'); };
  });
  await page.locator('.salary-form button[type="submit"]').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Synthetic contribution unavailable' })).toBeVisible();
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Thử tải lại công ty', exact: true }).click();
  await expect(page.locator('.salary-form').getByLabel('Vị trí', { exact: true })).toHaveValue('Synthetic Engineer');
});
