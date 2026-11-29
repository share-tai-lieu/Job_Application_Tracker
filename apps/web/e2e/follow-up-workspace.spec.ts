import { test, expect, type Page } from '@playwright/test';

async function enter(page: Page, route = 'f/follow-up?appId=follow-app&panel=draft', mode = '', stored = '{}') {
  await page.route('**/api/pro/**', request => request.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false }) }));
  await page.addInitScript(() => localStorage.setItem('jobtrack.sidebar.pinned', '1'));
  await page.goto('/');
  const demo = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demo.count()) await demo.click();
  await expect(page.locator('main')).toBeVisible();
  await page.evaluate(async ({ mode, stored }) => {
    const url = '/src/data.ts';
    const data = await import(url);
    const base = (await data.repository.list())[0];
    localStorage.setItem('jobtrack.design.v1', JSON.stringify([{ ...base, id: 'follow-app', company: 'Verified Co', position: 'Accountant', status: 'Applied', interviews: [] }, { ...base, id: 'other-app', company: 'Other Co', position: 'Other role', interviews: [] }]));
    localStorage.setItem('jobtrack.follow_ups.v1', stored);
    const state = window as any;
    state.followMode = mode;
    state.followCalls = { getFollowUps: 0, generateDraft: 0, createLog: 0 };
    for (const method of ['getFollowUps', 'generateDraft', 'createLog']) {
      const original = data.followUpRepository[method].bind(data.followUpRepository);
      data.followUpRepository[method] = async (...args: any[]) => {
        state.followCalls[method] += 1;
        if (method === 'createLog') state.followPayload = args;
        if (state.followMode === `${method}-fail`) throw new Error(`Follow-up ${method} unavailable fixture`);
        if (state.followMode === `${method}-defer`) await new Promise(resolve => { state.followFinish = resolve; });
        return original(...args);
      };
    }
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  }, { mode, stored });
  await page.evaluate(hash => { location.hash = hash; }, route);
  await expect(page.locator('main h1')).toBeVisible();
}

async function manualDraft(page: Page) {
  await page.getByLabel('Tiêu đề thư', { exact: true }).fill('Verified subject');
  await page.getByLabel('Nội dung thư', { exact: true }).fill('Exact manual content; no invented project or interview.');
}

async function confirmLog(page: Page) {
  await page.getByRole('button', { name: 'Ghi nhận thư đã gửi bên ngoài', exact: true }).click();
  await page.getByLabel('Email người nhận (không bắt buộc)', { exact: true }).fill('hr@example.com');
  await page.getByLabel('Ghi chú nhật ký (không bắt buộc)', { exact: true }).fill('Sent using my own email application.');
  await page.getByLabel('Tôi đã gửi nội dung này bên ngoài JobTrack.', { exact: true }).check();
}

for (const width of [320, 390, 768, 1440]) {
  test(`Follow-up has a real route, stable panel and return context at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await enter(page, 'application/follow-app/ai');
    await page.locator('.detail-tools summary').click();
    await page.locator('#tool-follow-up-follow-app').click();
    await expect(page).toHaveURL(/#f\/follow-up\?appId=follow-app&panel=draft$/);
    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('main h1')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Tiêu đề thư', { exact: true })).toHaveValue('');
    await page.getByRole('button', { name: 'Nhật ký liên hệ', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Nhật ký liên hệ', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page).toHaveURL(/#application\/follow-app\/ai$/);
    await expect(page.locator('#tool-follow-up-follow-app')).toBeFocused();
  });
}

test('missing app never requests another app and direct URL has a safe back destination', async ({ page }) => {
  await enter(page, 'f/follow-up?appId=missing&panel=unknown');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy hồ sơ ứng tuyển' })).toBeVisible();
  expect(await page.evaluate(() => (window as any).followCalls)).toEqual({ getFollowUps: 0, generateDraft: 0, createLog: 0 });
  await page.evaluate(() => history.replaceState(null, ''));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Không tìm thấy hồ sơ ứng tuyển' })).toBeVisible();
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#applications$/);
});

test('template use is explicit and changing inputs or retrying history keeps the exact draft', async ({ page }) => {
  await enter(page);
  await expect(page.getByLabel('Tên của bạn (không bắt buộc)', { exact: true })).toHaveValue('');
  await manualDraft(page);
  await page.getByLabel('Loại thư', { exact: true }).selectOption('value_add');
  await page.getByLabel('Nội dung muốn trao đổi (không bắt buộc)', { exact: true }).fill('I am learning PostgreSQL.');
  const before = await page.evaluate(() => ({ ...(window as any).followCalls }));
  await page.getByRole('button', { name: 'Tải lại lịch sử', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).followCalls.getFollowUps)).toBe(before.getFollowUps + 1);
  expect(await page.evaluate(() => (window as any).followCalls.generateDraft)).toBe(0);
  await expect(page.getByLabel('Nội dung thư', { exact: true })).toHaveValue('Exact manual content; no invented project or interview.');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Điền mẫu thư', exact: true }).click();
  expect(await page.evaluate(() => (window as any).followCalls.generateDraft)).toBe(0);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Điền mẫu thư', exact: true }).click();
  await expect(page.getByLabel('Nội dung thư', { exact: true })).toHaveValue(/I am learning PostgreSQL\./);
  const text = await page.getByLabel('Nội dung thư', { exact: true }).inputValue();
  expect(text).not.toMatch(/hoàn thiện|hôm nay|onboarding|Ứng viên/);
});

test('a late template response cannot replace edits and busy navigation stays in the workspace', async ({ page }) => {
  await enter(page, undefined, 'generateDraft-defer');
  await page.getByRole('button', { name: 'Điền mẫu thư', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đang điền mẫu…', exact: true })).toBeDisabled();
  await manualDraft(page);
  await page.getByLabel('Tên của bạn (không bắt buộc)', { exact: true }).fill('Verified Candidate');
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/follow-up/);
  await page.evaluate(() => (window as any).followFinish());
  await expect(page.getByRole('alert')).toContainText('Dữ liệu đã thay đổi');
  await expect(page.getByLabel('Tiêu đề thư', { exact: true })).toHaveValue('Verified subject');
  expect(await page.evaluate(() => (window as any).followCalls.generateDraft)).toBe(1);
});

test('copy awaits the clipboard, never creates a log, and cancelled exit preserves the draft', async ({ page }) => {
  await enter(page);
  await manualDraft(page);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('clipboard denied fixture'); } } }));
  await page.getByRole('button', { name: 'Sao chép bản nháp', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('sao chép thủ công');
  expect(await page.evaluate(() => (window as any).followCalls.createLog)).toBe(0);
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/follow-up/);
  await expect(page.getByLabel('Tiêu đề thư', { exact: true })).toHaveValue('Verified subject');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { (window as any).copiedFollowUp = text; } } }));
  await page.getByRole('button', { name: 'Sao chép bản nháp', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Chưa gửi email hoặc ghi nhật ký');
  expect(await page.evaluate(() => (window as any).copiedFollowUp)).toBe('Tiêu đề: Verified subject\n\nExact manual content; no invented project or interview.');
});

test('recording requires confirmation and saves exact content once without fetching history again', async ({ page }) => {
  await enter(page);
  await manualDraft(page);
  await page.getByRole('button', { name: 'Ghi nhận thư đã gửi bên ngoài', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lưu nhật ký', exact: true })).toBeDisabled();
  await page.getByLabel('Tôi đã gửi nội dung này bên ngoài JobTrack.', { exact: true }).check();
  await page.getByLabel('Nội dung thư', { exact: true }).fill('A verified edit after checking the confirmation.');
  await expect(page.getByLabel('Tôi đã gửi nội dung này bên ngoài JobTrack.', { exact: true })).not.toBeChecked();
  await page.getByLabel('Tôi đã gửi nội dung này bên ngoài JobTrack.', { exact: true }).check();
  const before = await page.evaluate(() => (window as any).followCalls.getFollowUps);
  await page.getByRole('button', { name: 'Lưu nhật ký', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã ghi nhận nhật ký');
  expect(await page.evaluate(() => (window as any).followCalls.getFollowUps)).toBe(before);
  expect(await page.evaluate(() => (window as any).followCalls.createLog)).toBe(1);
  const rows = await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.follow_ups.v1') || '{}'));
  expect(Object.keys(rows)).toEqual(['follow-app']);
  expect(rows['follow-app']).toHaveLength(1);
  expect(rows['follow-app'][0]).toMatchObject({ applicationId: 'follow-app', subject: 'Verified subject', body: 'A verified edit after checking the confirmation.', stage: 'Applied', tone: 'polite_check_in' });
  await expect(page.getByRole('button', { name: 'Ghi nhận thư đã gửi bên ngoài', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Nhật ký liên hệ', exact: true }).click();
  await page.locator('summary').filter({ hasText: 'Verified subject' }).click();
  await expect(page.getByText('A verified edit after checking the confirmation.', { exact: true })).toBeVisible();
});

test('failed record preserves fields; explicit retry locks inputs and navigation until a single receipt', async ({ page }) => {
  await enter(page, undefined, 'createLog-fail');
  await manualDraft(page);
  await confirmLog(page);
  await page.getByRole('button', { name: 'Lưu nhật ký', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('createLog unavailable');
  await expect(page.getByLabel('Email người nhận (không bắt buộc)', { exact: true })).toHaveValue('hr@example.com');
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.evaluate(() => { (window as any).followMode = 'createLog-defer'; });
  await page.getByRole('button', { name: 'Lưu nhật ký', exact: true }).click();
  await expect(page.getByLabel('Tiêu đề thư', { exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Đang ghi nhận…', exact: true })).toBeDisabled();
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/follow-up/);
  await page.evaluate(() => (window as any).followFinish());
  await expect(page.getByRole('status')).toContainText('Đã ghi nhận nhật ký');
  expect(await page.evaluate(() => (window as any).followCalls.createLog)).toBe(2);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.follow_ups.v1') || '{}')['follow-app'])).toHaveLength(1);
});

test('a later history error cannot undo a saved receipt or retry the write', async ({ page }) => {
  await enter(page);
  await manualDraft(page);
  await confirmLog(page);
  await page.getByRole('button', { name: 'Lưu nhật ký', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã ghi nhận nhật ký');
  await page.evaluate(() => { (window as any).followMode = 'getFollowUps-fail'; });
  await page.getByRole('button', { name: 'Tải lại lịch sử', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('getFollowUps unavailable');
  await expect(page.getByRole('status')).toContainText('Đã ghi nhận nhật ký');
  await page.getByRole('button', { name: 'Nhật ký liên hệ', exact: true }).click();
  await expect(page.locator('summary').filter({ hasText: 'Verified subject' })).toBeVisible();
  await page.evaluate(() => { (window as any).followMode = ''; });
  await page.getByRole('button', { name: 'Tải lại lịch sử', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).followCalls.createLog)).toBe(1);
});

test('load error is not an empty history and read retry does not replace a manual draft', async ({ page }) => {
  await enter(page, undefined, 'getFollowUps-fail');
  await expect(page.getByRole('alert')).toContainText('getFollowUps unavailable');
  await manualDraft(page);
  await page.getByRole('button', { name: 'Nhật ký liên hệ', exact: true }).click();
  await expect(page.getByText('Chưa có nhật ký liên hệ cho hồ sơ này.', { exact: true })).toHaveCount(0);
  await page.evaluate(() => { (window as any).followMode = ''; });
  await page.getByRole('button', { name: 'Tải lại lịch sử', exact: true }).click();
  await expect(page.getByText('Chưa có nhật ký liên hệ cho hồ sơ này.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Soạn thư', exact: true }).click();
  await expect(page.getByLabel('Tiêu đề thư', { exact: true })).toHaveValue('Verified subject');
  expect(await page.evaluate(() => (window as any).followCalls.generateDraft)).toBe(0);
});

test('corrupt persisted logs remain untouched and can be read again after explicit data repair', async ({ page }) => {
  await enter(page, undefined, '', '{');
  await expect(page.getByRole('alert')).toContainText('Nhật ký demo không đọc được');
  await manualDraft(page);
  await confirmLog(page);
  await expect(page.getByRole('button', { name: 'Lưu nhật ký', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem('jobtrack.follow_ups.v1'))).toBe('{');
  await page.evaluate(() => localStorage.setItem('jobtrack.follow_ups.v1', '{}'));
  await page.getByRole('button', { name: 'Tải lại lịch sử', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByLabel('Tiêu đề thư', { exact: true })).toHaveValue('Verified subject');
  expect(await page.evaluate(() => (window as any).followCalls.createLog)).toBe(0);
});

test('changed application identity rejects a late response and retains the original draft for copying', async ({ page }) => {
  await enter(page, undefined, 'generateDraft-defer');
  await page.getByRole('button', { name: 'Điền mẫu thư', exact: true }).click();
  await manualDraft(page);
  await page.evaluate(() => {
    const apps = JSON.parse(localStorage.getItem('jobtrack.design.v1') || '[]');
    apps[0].company = 'Changed Co';
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(apps));
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  });
  await expect(page.getByRole('alert')).toContainText('Hồ sơ đã thay đổi');
  await page.evaluate(() => (window as any).followFinish());
  await expect(page.getByLabel('Nội dung thư', { exact: true })).toHaveValue('Exact manual content; no invented project or interview.');
  await expect(page.getByRole('button', { name: 'Điền mẫu thư', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Sao chép bản nháp', exact: true })).toBeEnabled();
  expect(await page.evaluate(() => (window as any).followCalls.createLog)).toBe(0);
});
