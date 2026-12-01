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

async function prepareChat(page: import('@playwright/test').Page) {
  await page.goto('/#applications');
  await page.evaluate(async () => {
    const { chatRepository } = await import('/src/data.ts');
    const state = { history: undefined as (() => void) | undefined, reply: undefined as (() => void) | undefined, failReset: false, deferReply: false };
    (window as any).chatLifecycle = state;
    chatRepository.getHistory = async () => new Promise(resolve => {
      state.history = () => resolve({ sessionId: 'default', total: 1, messages: [{ id: 'old-history', sender: 'assistant', message: 'Lịch sử cũ bị trễ', createdAt: '2026-01-01T00:00:00Z' }] });
    });
    chatRepository.chat = async () => {
      const result = { reply: 'Phản hồi mới đã xác nhận', sessionId: 'default', receipts: [], provenance: 'local_fallback' as const, suggestedPrompts: [], timestamp: new Date().toISOString() };
      if (state.deferReply) return new Promise(resolve => { state.reply = () => resolve(result); });
      return result;
    };
    chatRepository.clearHistory = async () => {
      if (state.failReset) throw new Error('Không thể xóa lịch sử fixture');
      return { success: true, cleared: 1 };
    };
  });
  await page.getByLabel('Thao tác khác').click();
  await page.getByRole('button', { name: 'Mở trợ lý JobTrack', exact: true }).click();
  await page.waitForFunction(() => typeof (window as any).chatLifecycle.history === 'function');
  return page.getByRole('dialog', { name: 'Trợ lý JobTrack', exact: true });
}

test('late chat history never replaces a newly sent conversation', async ({ page }) => {
  const chat = await prepareChat(page);
  await chat.getByRole('textbox').fill('Tin nhắn mới của tôi');
  await chat.getByRole('button', { name: 'Gửi tin nhắn' }).click();
  await expect(chat).toContainText('Phản hồi mới đã xác nhận');
  await page.evaluate(() => (window as any).chatLifecycle.history());
  await expect(chat).toContainText('Tin nhắn mới của tôi');
  await expect(chat).toContainText('Phản hồi mới đã xác nhận');
  await expect(chat).not.toContainText('Lịch sử cũ bị trễ');
});

test('reset success invalidates pending history and reset failure preserves messages', async ({ page }) => {
  const chat = await prepareChat(page);
  await chat.getByRole('textbox').fill('Tin nhắn cần bảo toàn');
  await chat.getByRole('button', { name: 'Gửi tin nhắn' }).click();
  await expect(chat).toContainText('Phản hồi mới đã xác nhận');
  await page.evaluate(() => { (window as any).chatLifecycle.failReset = true; });
  await chat.getByRole('button', { name: 'Làm mới cuộc trò chuyện' }).click();
  await expect(chat.getByRole('alert')).toContainText('Không thể xóa lịch sử fixture');
  await expect(chat).toContainText('Tin nhắn cần bảo toàn');
  await expect(chat).not.toContainText('Cuộc trò chuyện đã được làm mới.');
  await page.evaluate(() => { (window as any).chatLifecycle.failReset = false; });
  await chat.getByRole('button', { name: 'Làm mới cuộc trò chuyện' }).click();
  await expect(chat).toContainText('Cuộc trò chuyện đã được làm mới.');
  await page.evaluate(() => (window as any).chatLifecycle.history());
  await expect(chat).not.toContainText('Lịch sử cũ bị trễ');
  await expect(chat).not.toContainText('Tin nhắn cần bảo toàn');
});

test('reset waits for a pending send and closing the drawer preserves its response', async ({ page }) => {
  const chat = await prepareChat(page);
  await page.evaluate(() => { (window as any).chatLifecycle.deferReply = true; });
  await chat.getByRole('textbox').fill('Tin nhắn đang xử lý');
  await chat.getByRole('button', { name: 'Gửi tin nhắn' }).click();
  await page.waitForFunction(() => typeof (window as any).chatLifecycle.reply === 'function');
  await expect(chat.getByRole('button', { name: 'Làm mới cuộc trò chuyện' })).toBeDisabled();
  await chat.getByRole('button', { name: 'Đóng trợ lý AI' }).click();
  await page.getByRole('button', { name: 'Mở trợ lý JobTrack', exact: true }).click();
  await page.evaluate(() => (window as any).chatLifecycle.history());
  await expect(chat).toContainText('Tin nhắn đang xử lý');
  await page.evaluate(() => (window as any).chatLifecycle.reply());
  await expect(chat).toContainText('Phản hồi mới đã xác nhận');
  await expect(chat.getByRole('button', { name: 'Làm mới cuộc trò chuyện' })).toBeEnabled();
});
