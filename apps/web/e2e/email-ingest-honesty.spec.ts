import { test, expect, type Page } from '@playwright/test';

test.use({ timezoneId: 'America/New_York' });

const content = 'Interview invitation at Shopee for position Backend Developer. 2026-12-05 at 14:00.';

async function enter(page: Page) {
  await page.route('**/api/pro/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false, plan: 'free', expiresAt: null }) }));
  await page.addInitScript(() => localStorage.setItem('jobtrack.sidebar.pinned', '1'));
  await page.goto('/');
  const demo = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demo.count()) await demo.click();
  await expect(page.locator('main')).toBeVisible();
  await page.evaluate(async () => {
    const url = '/src/data.ts';
    const data = await import(url);
    const state = window as unknown as Record<string, any>;
    const base = (await data.repository.list())[0];
    const applications = [
      { ...base, id: 'email-frontend', company: 'Shopee', position: 'Frontend Developer', status: 'Applied', interviews: [] },
      { ...base, id: 'email-backend', company: 'Shopee', position: 'Backend Developer', status: 'Screening', interviews: [] }
    ];
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(applications));
    state.emailCalls = { parse: 0, apply: 0 };
    state.emailWrites = 0;
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'jobtrack.design.v1') state.emailWrites += 1;
      return setItem.call(this, key, value);
    };
    const parse = data.emailIngestRepository.parseEmail.bind(data.emailIngestRepository);
    const apply = data.emailIngestRepository.applyProposal.bind(data.emailIngestRepository);
    data.emailIngestRepository.parseEmail = async (...args: any[]) => {
      state.emailCalls.parse += 1;
      if (state.emailParseMode === 'fail') throw new Error('Email parse failure fixture');
      if (state.emailParseMode === 'defer') await new Promise(resolve => { state.emailFinishParse = resolve; });
      const proposal = await parse(...args);
      if (state.emailTimezone === 'Tokyo' && proposal.proposedInterview) proposal.proposedInterview = { ...proposal.proposedInterview, at: '2026-12-05T09:00:00+09:00', timezone: 'Asia/Tokyo' };
      return proposal;
    };
    data.emailIngestRepository.applyProposal = async (proposal: any) => {
      state.emailCalls.apply += 1;
      if (state.emailApplyMode === 'fail') throw new Error('Email apply failure fixture');
      if (state.emailApplyMode === 'false') return { success: false, message: 'Email not confirmed fixture' };
      if (state.emailApplyMode === 'defer') await new Promise(resolve => { state.emailFinishApply = resolve; });
      return apply(proposal);
    };
  });
  await page.evaluate(() => { location.hash = 'f/email'; });
  await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toBeVisible();
}

async function analyze(page: Page, text = content) {
  await page.getByLabel('Nội dung thư tuyển dụng:').fill(text);
  await page.getByRole('button', { name: 'Phân tích & Lập đề xuất', exact: true }).click();
  await expect(page.locator('.ingest-proposal-card')).toBeVisible();
}

test('incomplete or ambiguous emails stop for confirmation with zero writes; verified facts can be reanalyzed', async ({ page }) => {
  await enter(page);
  for (const text of [
    'Interview invitation for position Backend Developer. 2026-12-05 at 14:00.',
    'Interview invitation at Shopee. 2026-12-05 at 14:00.',
    'Interview invitation at Shopee for position Frontend Developer or Backend Developer. 2026-12-05 at 14:00.',
    'Interview invitation at Shopee for position Backend Developer. https://meet.google.com/fixture',
    'Interview invitation at Shopee for position Backend Developer I. 2026-12-05 at 14:00.'
  ]) {
    await analyze(page, text);
    await expect(page.getByRole('heading', { name: 'Cần xác nhận trước khi áp dụng', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Xác nhận áp dụng', exact: true })).toBeDisabled();
    await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue(text);
    await page.getByRole('button', { name: 'Bổ sung thông tin và phân tích lại', exact: true }).click();
    await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toBeFocused();
  }
  await expect(page.getByRole('link', { name: 'Mở danh sách ứng tuyển (tab mới)' })).toHaveAttribute('href', '#applications');
  await analyze(page);
  await expect(page.getByRole('button', { name: 'Xác nhận áp dụng', exact: true })).toBeEnabled();
  await expect(page.locator('.entity-item').filter({ hasText: 'Vị trí' })).toContainText('Backend Developer');
  expect(await page.evaluate(() => ({ calls: (window as any).emailCalls.apply, writes: (window as any).emailWrites }))).toEqual({ calls: 0, writes: 0 });
  await expect(page.locator('.email-ingest-container')).not.toContainText('Độ tin cậy:');
});

test('parse errors persist, retain every field and allow an explicit retry', async ({ page }) => {
  await enter(page);
  await page.getByLabel('Tiêu đề email (tùy chọn):').fill('Interview invitation Shopee');
  await page.getByLabel('Email người gửi (tùy chọn):').fill('recruiter@example.test');
  await page.getByLabel('Nội dung thư tuyển dụng:').fill(content);
  await page.evaluate(() => { (window as any).emailParseMode = 'fail'; });
  await page.getByRole('button', { name: 'Phân tích & Lập đề xuất', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Email parse failure fixture' })).toBeVisible();
  await expect(page.getByLabel('Tiêu đề email (tùy chọn):')).toHaveValue('Interview invitation Shopee');
  await expect(page.getByLabel('Email người gửi (tùy chọn):')).toHaveValue('recruiter@example.test');
  await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue(content);
  await page.evaluate(() => { (window as any).emailParseMode = 'normal'; });
  await page.getByRole('button', { name: 'Thử phân tích lại', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Xác nhận áp dụng', exact: true })).toBeEnabled();
  expect(await page.evaluate(() => (window as any).emailCalls)).toEqual({ parse: 2, apply: 0 });
});

test('a late parse cannot replace edited input or release its busy guard early', async ({ page }) => {
  await enter(page);
  await page.evaluate(() => { (window as any).emailParseMode = 'defer'; });
  await page.getByLabel('Nội dung thư tuyển dụng:').fill(content);
  await page.getByRole('button', { name: 'Phân tích & Lập đề xuất', exact: true }).click();
  await page.waitForFunction(() => typeof (window as any).emailFinishParse === 'function');
  const edited = 'Verified replacement email, not the first request.';
  await page.getByLabel('Nội dung thư tuyển dụng:').fill(edited);
  await expect(page.getByRole('button', { name: 'Đang phân tích email…', exact: true })).toBeDisabled();
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/email$/);
  await page.evaluate(() => { (window as any).emailFinishParse(); });
  await expect(page.getByRole('button', { name: 'Phân tích & Lập đề xuất', exact: true })).toBeEnabled();
  await expect(page.locator('.ingest-proposal-card')).toHaveCount(0);
  await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue(edited);
  expect(await page.evaluate(() => (window as any).emailWrites)).toBe(0);
});

for (const mode of ['fail', 'false']) {
  test(`apply ${mode} keeps the proposal and input; reviewed retry produces a consumed receipt`, async ({ page }) => {
    await enter(page);
    await analyze(page);
    await page.evaluate(value => { (window as any).emailApplyMode = value; }, mode);
    await page.getByRole('button', { name: 'Xác nhận áp dụng', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Chưa xác nhận được kết quả áp dụng', exact: true })).toBeVisible();
    await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue(content);
    await expect(page.getByRole('status', { name: 'Kết quả áp dụng email' })).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).emailWrites)).toBe(0);
    await page.evaluate(() => { (window as any).emailApplyMode = 'defer'; });
    await page.getByRole('button', { name: 'Tôi đã kiểm tra, thử áp dụng lại', exact: true }).click();
    await page.waitForFunction(() => typeof (window as any).emailFinishApply === 'function');
    await expect(page.getByRole('button', { name: 'Đang áp dụng…', exact: true })).toBeDisabled();
    await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toBeDisabled();
    await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page).toHaveURL(/#f\/email$/);
    expect(await page.evaluate(() => (window as any).emailCalls.apply)).toBe(2);
    await page.evaluate(() => { (window as any).emailFinishApply(); });
    const receipt = page.getByRole('status', { name: 'Kết quả áp dụng email' });
    await expect(receipt).toBeVisible();
    await expect(receipt.getByRole('link', { name: 'Mở hồ sơ vừa cập nhật' })).toHaveAttribute('href', '#application/email-backend');
    await expect(page).toHaveURL(/#f\/email$/);
    await expect(page.getByRole('button', { name: 'Phân tích & Lập đề xuất', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Xác nhận áp dụng', exact: true })).toHaveCount(0);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.design.v1')!).find((app: any) => app.id === 'email-backend'));
    expect(saved.status).toBe('Interview');
    expect(saved.interviews).toHaveLength(1);
    await receipt.getByRole('button', { name: 'Xử lý email khác', exact: true }).click();
    await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue('');
    await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toBeFocused();
    await expect(receipt).toHaveCount(0);
  });
}

test('changed target identity is rejected without applying another role', async ({ page }) => {
  await enter(page);
  await analyze(page);
  await page.evaluate(() => {
    const apps = JSON.parse(localStorage.getItem('jobtrack.design.v1')!);
    apps.find((app: any) => app.id === 'email-backend').position = 'Backend Developer I';
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(apps));
    (window as any).emailWrites = 0;
  });
  await page.getByRole('button', { name: 'Xác nhận áp dụng', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Công ty hoặc vị trí của hồ sơ đã thay đổi' })).toBeVisible();
  expect(await page.evaluate(() => (window as any).emailWrites)).toBe(0);
  await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue(content);
  await page.getByRole('button', { name: 'Phân tích lại email', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cần xác nhận trước khi áp dụng', exact: true })).toBeVisible();
});

test('interview time uses the proposal timezone rather than the browser timezone', async ({ page }) => {
  await enter(page);
  await page.evaluate(() => { (window as any).emailTimezone = 'Tokyo'; });
  await analyze(page);
  const interview = page.locator('.interview-highlight');
  await expect(interview).toContainText('09:00');
  await expect(interview).toContainText('5/12/26');
  await expect(interview).toContainText('Asia/Tokyo');
});

test('dirty back, sidebar and direct hash navigation can be cancelled without losing the email', async ({ page }) => {
  await enter(page);
  await page.getByLabel('Nội dung thư tuyển dụng:').fill(content);
  page.on('dialog', dialog => dialog.dismiss());
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/email$/);
  await page.locator('.sidebar nav').getByRole('link', { name: /Ứng tuyển/ }).click();
  await expect(page).toHaveURL(/#f\/email$/);
  await page.evaluate(() => { location.hash = 'applications'; });
  await expect(page).toHaveURL(/#f\/email$/);
  await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue(content);
});

test('presets stay opt-in and the existing Radar tab remains accessible', async ({ page }) => {
  await enter(page);
  await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue('');
  await page.getByRole('tab', { name: 'Bộ lọc tìm việc', exact: true }).click();
  await expect(page.locator('.radar-embedded')).toBeVisible();
  await page.getByRole('tab', { name: 'Bóc tách email', exact: true }).click();
  await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue('');
  await page.getByRole('button', { name: 'Mời PV Shopee (Meet)', exact: true }).click();
  await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toContainText('Backend Developer');
  expect(await page.evaluate(() => (window as any).emailCalls)).toEqual({ parse: 0, apply: 0 });
});
