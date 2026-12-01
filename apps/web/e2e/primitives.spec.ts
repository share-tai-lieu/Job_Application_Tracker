import { test, expect, type Page } from '@playwright/test';

async function openProfile(page: Page) {
  await page.goto('/#settings');
  const trigger = page.getByRole('button', { name: 'Hồ sơ ứng viên', exact: true });
  await trigger.click();
  const modal = page.getByRole('dialog', { name: 'Hồ sơ ứng viên cá nhân', exact: true });
  await expect(modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true })).toBeEnabled();
  return { modal, trigger };
}

test('production profile fields have native labels, descriptions and errors', async ({ page }) => {
  const { modal } = await openProfile(page);
  for (const label of ['Họ và tên *', 'Email liên hệ *', 'Số điện thoại', 'Đường dẫn CV / Resume (URL)', 'Portfolio / LinkedIn / GitHub', 'Kỹ năng chính']) {
    const input = modal.getByLabel(label, { exact: true });
    await expect(input).toHaveCount(1);
    expect(await input.evaluate(element => element.tagName)).toBe('INPUT');
    await modal.locator('label').filter({ hasText: label }).click();
    await expect(input).toBeFocused();
  }
  await expect(modal.getByLabel('Đường dẫn CV / Resume (URL)', { exact: true })).toHaveAccessibleDescription('Link PDF trên Google Drive, Dropbox hoặc kho lưu trữ');
  await expect(modal.getByLabel('Kỹ năng chính', { exact: true })).toHaveAccessibleDescription('Nhập tên kỹ năng và nhấn Enter hoặc nút Thêm');
  await modal.getByLabel('Họ và tên *', { exact: true }).fill('');
  await modal.getByLabel('Email liên hệ *', { exact: true }).fill('');
  await modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true }).click();
  await expect(modal.getByLabel('Họ và tên *', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(modal.getByLabel('Họ và tên *', { exact: true })).toHaveAccessibleDescription('Họ và tên không được để trống.');
  await expect(modal.getByLabel('Email liên hệ *', { exact: true })).toHaveAccessibleDescription('Email không được để trống.');
});

test('native profile dialog restores focus and locks close while a save is pending', async ({ page }) => {
  const { modal, trigger } = await openProfile(page);
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await modal.getByLabel('Họ và tên *', { exact: true }).fill('Synthetic profile draft');
  await modal.getByLabel('Email liên hệ *', { exact: true }).fill('synthetic@example.test');
  await page.evaluate(async () => {
    const { profileRepository } = await import('/src/data.ts');
    profileRepository.save = async () => new Promise((_resolve, reject) => {
      (window as any).failProfileSave = () => reject(new Error('Synthetic profile save unavailable'));
    });
  });
  await modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true }).click();
  await page.waitForFunction(() => typeof (window as any).failProfileSave === 'function');
  await expect(modal.getByRole('button', { name: 'Đóng', exact: true })).toBeDisabled();
  await expect(modal.getByRole('button', { name: 'Hủy', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.mouse.click(1, 1);
  await expect(modal).toBeVisible();
  await page.evaluate(() => (window as any).failProfileSave());
  await expect(modal.getByRole('alert')).toContainText('Synthetic profile save unavailable');
  await expect(modal.getByLabel('Họ và tên *', { exact: true })).toHaveValue('Synthetic profile draft');
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
