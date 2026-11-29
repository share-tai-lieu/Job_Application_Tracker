import { test, expect } from '@playwright/test';

test('chat opens only from labeled application and tools actions and describes read-only help', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#dashboard');
  await expect(page.locator('.chat-widget-root')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mở trợ lý JobTrack AI' })).toHaveCount(0);

  await page.goto('/#applications');
  await page.getByLabel('Thao tác khác').click();
  const applicationsChatTrigger = page.getByRole('button', { name: 'Mở trợ lý JobTrack' });
  await applicationsChatTrigger.click();
  const chat = page.getByRole('dialog', { name: 'Trợ lý JobTrack' });
  await expect(chat).toBeVisible();
  await expect(chat.getByRole('textbox')).toBeFocused();
  await expect(chat).toContainText('Tôi không thay đổi hồ sơ hoặc đặt lịch thay bạn.');
  await expect(chat.getByText('Full Control', { exact: true })).toHaveCount(0);
  await expect(chat.getByRole('textbox')).toHaveAttribute('placeholder', 'Hỏi về hồ sơ, deadline hoặc lịch phỏng vấn…');
  await chat.getByRole('button', { name: 'Đóng trợ lý AI' }).click();
  await expect(chat).toHaveCount(0);
  await expect(applicationsChatTrigger).toBeFocused();

  await page.getByRole('button', { name: 'Mở công cụ và tài khoản' }).click();
  const drawer = page.locator('dialog.mobile-drawer');
  await drawer.getByRole('button', { name: 'Mở trợ lý JobTrack' }).click();
  await expect(page.getByRole('dialog', { name: 'Trợ lý JobTrack' })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng trợ lý AI' }).click();
  await expect(page.getByRole('button', { name: 'Mở công cụ và tài khoản' })).toBeFocused();

  await page.goto('/#applications');
  await page.locator('.application-name').first().click();
  await page.getByText('Chuẩn bị & công cụ', { exact: true }).click();
  const detailChatTrigger = page.getByRole('button', { name: 'Mở trợ lý JobTrack' });
  await detailChatTrigger.click();
  await expect(page.getByRole('dialog', { name: 'Trợ lý JobTrack' })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng trợ lý AI' }).click();
  await expect(detailChatTrigger).toBeFocused();
});
