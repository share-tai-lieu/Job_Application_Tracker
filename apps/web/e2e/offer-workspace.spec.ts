import { test, expect, type Page, type Locator } from '@playwright/test';

async function enter(page: Page, route = 'f/offer?appId=offer-alpha&panel=breakdown') {
  await page.route('**/api/pro/**', request => request.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false, plan: 'free', expiresAt: null }) }));
  await page.addInitScript(() => localStorage.setItem('jobtrack.sidebar.pinned', '1'));
  await page.goto('/');
  const demo = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demo.count()) await demo.click();
  await expect(page.locator('main')).toBeVisible();
  await page.evaluate(async () => {
    const url = '/src/data.ts';
    const data = await import(url);
    const base = (await data.repository.list())[0];
    localStorage.setItem('jobtrack.design.v1', JSON.stringify([
      { ...base, id: 'offer-alpha', company: 'Verified Alpha', position: 'Backend Engineer I', status: 'Offer', salary: 'Lương ghi trong thư cần xác nhận', interviews: [] },
      { ...base, id: 'offer-beta', company: 'Verified Beta', position: 'Frontend Engineer', status: 'Offer', interviews: [] },
      { ...base, id: 'not-offer', company: 'Other company', position: 'Other role', status: 'Applied', interviews: [] }
    ]));
    const state = window as any;
    state.offerCalls = { evaluate: 0, compare: 0, negotiate: 0 };
    for (const [action, method] of [['evaluate', 'evaluateOffer'], ['compare', 'compareOffers'], ['negotiate', 'generateCounterOffer']]) {
      const original = data.aiRepository[method].bind(data.aiRepository);
      data.aiRepository[method] = async (...args: any[]) => {
        state.offerCalls[action] += 1;
        if (state.offerMode === `${action}-fail`) throw new Error(`Offer ${action} unavailable fixture`);
        if (state.offerMode === `${action}-defer`) await new Promise(resolve => { state.offerFinish = resolve; });
        return original(...args);
      };
    }
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  });
  await page.evaluate(hash => { location.hash = hash; }, route);
  await expect(page.locator('main h1')).toBeVisible();
}

async function money(scope: Page | Locator, currency = 'USD', complete = false) {
  await scope.getByLabel('Đơn vị tiền tệ', { exact: true }).selectOption(currency);
  await scope.getByLabel('Lương cơ bản tháng (gross)', { exact: true }).fill('1200.5');
  if (complete) for (const label of ['Số tháng thưởng mỗi năm', 'Thưởng tiền mặt mỗi năm', 'Cổ phiếu hoặc ESOP quy đổi mỗi năm', 'Phụ cấp mỗi tháng']) await scope.getByLabel(label, { exact: true }).fill('0');
}

async function panel(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Các phần của Offer' }).getByRole('button', { name, exact: true }).click();
}

for (const width of [320, 390, 768, 1440]) {
  test(`Offer has a standalone URL, safe panels and return context at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await enter(page, 'application/offer-alpha/interviews');
    await page.locator('#tool-offer-offer-alpha').click();
    await expect(page).toHaveURL(/#f\/offer\?appId=offer-alpha&panel=breakdown$/);
    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.locator('main h1')).toHaveText('Đánh giá Offer');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByLabel('Lương cơ bản tháng (gross)', { exact: true })).toHaveValue('');
    await expect(page.getByLabel('Đơn vị tiền tệ', { exact: true })).toHaveValue('');
    await page.keyboard.press('Escape');
    for (const name of ['Tự đánh giá', 'So sánh offer', 'Soạn đàm phán', 'Thu nhập']) {
      await panel(page, name);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
    expect(await page.evaluate(() => (window as any).offerCalls)).toEqual({ evaluate: 0, compare: 0, negotiate: 0 });
    await panel(page, 'Tự đánh giá');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Bạn tự đánh giá', exact: true })).toBeVisible();
    await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page).toHaveURL(/#application\/offer-alpha\/interviews$/);
    await expect(page.locator('#tool-offer-offer-alpha')).toBeFocused();
  });
}

test('missing or non-Offer IDs never select another application and direct Back is safe', async ({ page }) => {
  for (const id of ['missing', 'not-offer', '']) {
    await enter(page, `f/offer?appId=${id}&panel=invalid`);
    await expect(page.getByRole('heading', { name: id === 'not-offer' ? 'Hồ sơ này chưa ở trạng thái Offer' : 'Không tìm thấy hồ sơ Offer', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tính thu nhập', exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).offerCalls.evaluate)).toBe(0);
  }
  const direct = await page.context().newPage();
  await direct.route('**/api/pro/**', request => request.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false }) }));
  await direct.goto('/#f/offer?appId=missing');
  await expect(direct.getByRole('heading', { name: 'Không tìm thấy hồ sơ Offer', exact: true })).toBeVisible();
  await direct.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(direct).toHaveURL(/#applications$/);
  await direct.close();
});

test('partial amounts stay partial, ratings stay unknown and complete inputs use the chosen currency', async ({ page }) => {
  await enter(page);
  await money(page);
  await page.getByRole('button', { name: 'Tính thu nhập', exact: true }).click();
  const result = page.getByLabel('Kết quả tính thu nhập', { exact: true });
  await expect(result).toContainText('Tạm tính từ các khoản đã nhập');
  await expect(result).toContainText('$14,406.00');
  await expect(result).toContainText('Phần trống không được coi là đã xác nhận bằng 0');
  await panel(page, 'Tự đánh giá');
  for (const select of await page.locator('.offer-form-grid select').all()) await expect(select).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'Chưa đủ dữ liệu đánh giá', exact: true })).toBeVisible();
  await expect(page.locator('.offer-workspace')).not.toContainText('50.000.000');
  await panel(page, 'Thu nhập');
  await money(page, 'USD', true);
  await panel(page, 'Tự đánh giá');
  for (const select of await page.locator('.offer-form-grid select').all()) await select.selectOption('8');
  await page.getByRole('button', { name: 'Tính điểm tự đánh giá', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Điểm theo đánh giá của bạn: 80/100', exact: true })).toBeVisible();
  await panel(page, 'Thu nhập');
  await expect(result).toContainText('Tổng từ các khoản đã xác nhận');
  await expect(result).toContainText('$14,406.00');
});

test('errors persist and retry keeps data while late results and duplicate requests are blocked', async ({ page }) => {
  await enter(page);
  await money(page);
  await page.evaluate(() => { (window as any).offerMode = 'evaluate-fail'; });
  await page.getByRole('button', { name: 'Tính thu nhập', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Offer evaluate unavailable fixture');
  await expect(page.getByLabel('Lương cơ bản tháng (gross)', { exact: true })).toHaveValue('1200.5');
  await page.evaluate(() => { (window as any).offerMode = 'evaluate-defer'; });
  await page.getByRole('button', { name: 'Thử lại thao tác', exact: true }).click();
  await page.waitForFunction(() => typeof (window as any).offerFinish === 'function');
  await expect(page.getByRole('button', { name: 'Tính thu nhập', exact: true })).toBeDisabled();
  await page.getByLabel('Lương cơ bản tháng (gross)', { exact: true }).fill('1700');
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/offer/);
  await page.evaluate(() => { (window as any).offerFinish(); });
  await expect(page.getByRole('alert')).toContainText('Kết quả cũ đã được bỏ qua');
  await expect(page.getByLabel('Kết quả tính thu nhập', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).offerCalls.evaluate)).toBe(2);
  await page.evaluate(() => { (window as any).offerMode = ''; });
  await page.getByRole('button', { name: 'Thử lại thao tác', exact: true }).click();
  await expect(page.getByLabel('Kết quả tính thu nhập', { exact: true })).toContainText('$20,400.00');
});

test('mixed partial offers retain both rows without invented scores or winners', async ({ page }) => {
  await enter(page);
  await money(page);
  await panel(page, 'So sánh offer');
  await page.getByRole('checkbox', { name: 'Verified Beta · Frontend Engineer', exact: true }).check();
  const beta = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Verified Beta' }) });
  await beta.locator('summary').click();
  await money(beta, 'VND');
  await page.evaluate(() => { (window as any).offerMode = 'compare-fail'; });
  await page.getByRole('button', { name: 'So sánh dữ liệu đã nhập', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Offer compare unavailable fixture');
  await page.evaluate(() => { (window as any).offerMode = ''; });
  await page.getByRole('button', { name: 'Thử lại thao tác', exact: true }).click();
  const table = page.getByRole('region', { name: 'Bảng so sánh lời mời', exact: true });
  await expect(table.locator('tbody tr')).toHaveCount(2);
  await expect(table).toContainText('$14,406.00');
  await expect(table).toContainText('14.406');
  await expect(table.getByRole('cell', { name: 'Chưa xếp hạng', exact: true })).toHaveCount(2);
  await expect(table.getByRole('cell', { name: 'Chưa đủ dữ liệu', exact: true })).toHaveCount(2);
  await expect(beta.getByLabel('Lương cơ bản tháng (gross)', { exact: true })).toHaveValue('1200.5');
});

for (const change of ['deleted', 'status', 'identity']) {
  test(`a ${change} application retains the Offer draft and invalidates pending results`, async ({ page }) => {
    await enter(page);
    await money(page);
    await page.evaluate(() => { (window as any).offerMode = 'evaluate-defer'; });
    await page.getByRole('button', { name: 'Tính thu nhập', exact: true }).click();
    await page.waitForFunction(() => typeof (window as any).offerFinish === 'function');
    await page.evaluate(change => {
      let apps = JSON.parse(localStorage.getItem('jobtrack.design.v1')!);
      if (change === 'deleted') apps = apps.filter((app: any) => app.id !== 'offer-alpha');
      else apps.find((app: any) => app.id === 'offer-alpha')[change === 'status' ? 'status' : 'position'] = change === 'status' ? 'Rejected' : 'Backend Engineer II';
      localStorage.setItem('jobtrack.design.v1', JSON.stringify(apps));
      window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
    }, change);
    await expect(page.getByRole('alert').filter({ hasText: 'Bản nháp được giữ' })).toBeVisible();
    await page.evaluate(() => { (window as any).offerFinish(); });
    await expect(page.getByLabel('Lương cơ bản tháng (gross)', { exact: true })).toHaveValue('1200.5');
    await expect(page.getByRole('button', { name: 'Tính thu nhập', exact: true })).toBeDisabled();
    await expect(page.getByLabel('Kết quả tính thu nhập', { exact: true })).toHaveCount(0);
  });
}

test('negotiation is an explicit editable draft with guarded replacement and honest clipboard failure', async ({ page }) => {
  await enter(page);
  await money(page);
  await page.getByRole('button', { name: 'Tính thu nhập', exact: true }).click();
  await expect(page.getByLabel('Kết quả tính thu nhập', { exact: true })).toBeVisible();
  await panel(page, 'Soạn đàm phán');
  await expect(page.getByLabel('Lương cơ bản tháng mong muốn', { exact: true })).toHaveValue('');
  await page.getByLabel('Lương cơ bản tháng mong muốn', { exact: true }).fill('1500');
  await page.evaluate(() => { (window as any).offerMode = 'negotiate-fail'; });
  await page.getByRole('button', { name: 'Tạo bản nháp đàm phán', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Offer negotiate unavailable fixture');
  await page.evaluate(() => { (window as any).offerMode = ''; });
  await page.getByRole('button', { name: 'Thử lại thao tác', exact: true }).click();
  await expect(page.getByLabel('Nội dung thư đàm phán', { exact: true })).toContainText('Verified Alpha');
  await page.getByLabel('Nội dung thư đàm phán', { exact: true }).fill('My reviewed negotiation draft.');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Tạo bản nháp đàm phán', exact: true }).click();
  await expect(page.getByLabel('Nội dung thư đàm phán', { exact: true })).toHaveValue('My reviewed negotiation draft.');
  expect(await page.evaluate(() => (window as any).offerCalls.negotiate)).toBe(2);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('Clipboard fixture'); } } }));
  await page.getByRole('button', { name: 'Sao chép thư', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Không thể sao chép');
  await page.getByLabel('Lương cơ bản tháng mong muốn', { exact: true }).fill('1600');
  await expect(page.getByRole('status').filter({ hasText: 'Bản nháp cũ được giữ' })).toBeVisible();
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/offer/);
  await expect(page.getByLabel('Nội dung thư đàm phán', { exact: true })).toHaveValue('My reviewed negotiation draft.');
});

test('only a confirmed complete comparable offer may appear in negotiation and a changed identity invalidates it', async ({ page }) => {
  await enter(page);
  await money(page, 'USD', true);
  await panel(page, 'So sánh offer');
  await page.getByRole('checkbox', { name: 'Verified Beta · Frontend Engineer', exact: true }).check();
  const beta = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Verified Beta' }) });
  await beta.locator('summary').click();
  await money(beta, 'USD', true);
  await page.getByRole('button', { name: 'So sánh dữ liệu đã nhập', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Bảng so sánh lời mời', exact: true })).toBeVisible();
  await panel(page, 'Thu nhập');
  await page.getByRole('button', { name: 'Tính thu nhập', exact: true }).click();
  await expect(page.getByLabel('Kết quả tính thu nhập', { exact: true })).toBeVisible();
  await panel(page, 'Soạn đàm phán');
  await page.getByLabel('Lương cơ bản tháng mong muốn', { exact: true }).fill('1500');
  await page.getByLabel('Lời mời khác đã so sánh (tùy chọn)', { exact: true }).selectOption('offer-beta');
  await page.getByRole('button', { name: 'Tạo bản nháp đàm phán', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Cần xác nhận lời mời khác');
  expect(await page.evaluate(() => (window as any).offerCalls.negotiate)).toBe(0);
  await page.getByRole('checkbox', { name: 'Tôi đã xác nhận lời mời khác, số liệu và quyền đề cập thông tin này.', exact: true }).check();
  await page.getByRole('button', { name: 'Tạo bản nháp đàm phán', exact: true }).click();
  await expect(page.getByLabel('Nội dung thư đàm phán', { exact: true })).toContainText('Verified Beta');
  await page.evaluate(() => {
    const apps = JSON.parse(localStorage.getItem('jobtrack.design.v1')!);
    apps.find((app: any) => app.id === 'offer-beta').company = 'Changed Beta';
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(apps));
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  });
  await expect(page.getByRole('status').filter({ hasText: 'Bản nháp cũ được giữ' })).toBeVisible();
  await page.getByRole('button', { name: 'Tạo bản nháp đàm phán', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Cần xác nhận lời mời khác');
  expect(await page.evaluate(() => (window as any).offerCalls.negotiate)).toBe(1);
  await panel(page, 'So sánh offer');
  await expect(page.getByRole('region', { name: 'Bảng so sánh lời mời', exact: true })).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Kết quả cũ không còn hiệu lực' })).toBeVisible();
});

test('generation protects existing edits until completion and discards a stale response', async ({ page }) => {
  await enter(page);
  await money(page);
  await page.getByRole('button', { name: 'Tính thu nhập', exact: true }).click();
  await expect(page.getByLabel('Kết quả tính thu nhập', { exact: true })).toBeVisible();
  await panel(page, 'Soạn đàm phán');
  await page.getByLabel('Lương cơ bản tháng mong muốn', { exact: true }).fill('1500');
  await page.getByRole('button', { name: 'Tạo bản nháp đàm phán', exact: true }).click();
  await expect(page.getByLabel('Nội dung thư đàm phán', { exact: true })).toBeVisible();
  await page.getByLabel('Nội dung thư đàm phán', { exact: true }).fill('Reviewed draft to keep.');
  await page.evaluate(() => { (window as any).offerMode = 'negotiate-defer'; });
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Tạo bản nháp đàm phán', exact: true }).click();
  await page.waitForFunction(() => typeof (window as any).offerFinish === 'function');
  await expect(page.getByLabel('Nội dung thư đàm phán', { exact: true })).toBeDisabled();
  await page.getByLabel('Lương cơ bản tháng mong muốn', { exact: true }).fill('1700');
  await page.evaluate(() => { location.hash = 'applications'; });
  await expect(page).toHaveURL(/#f\/offer/);
  await page.evaluate(() => { (window as any).offerFinish(); });
  await expect(page.getByRole('alert')).toContainText('Kết quả cũ đã được bỏ qua');
  await expect(page.getByLabel('Nội dung thư đàm phán', { exact: true })).toHaveValue('Reviewed draft to keep.');
  await expect(page.getByLabel('Nội dung thư đàm phán', { exact: true })).toBeEnabled();
  expect(await page.evaluate(() => (window as any).offerCalls.negotiate)).toBe(2);
  page.once('dialog', dialog => dialog.dismiss());
  await page.evaluate(() => { location.hash = 'applications'; });
  await expect(page).toHaveURL(/#f\/offer/);
});
