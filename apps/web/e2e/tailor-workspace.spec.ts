import { test, expect, type Page } from '@playwright/test';

const jd = 'Backend Engineer using Kubernetes and Rust; verify experience before applying.';

async function enter(page: Page, route = 'f/tailor?appId=tailor-app&panel=diff', mode = '', description = jd) {
  await page.route('**/api/pro/**', request => request.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false }) }));
  await page.addInitScript(() => localStorage.setItem('jobtrack.sidebar.pinned', '1'));
  await page.goto('/');
  const demo = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demo.count()) await demo.click();
  await expect(page.locator('main')).toBeVisible();
  await page.evaluate(async ({ mode, description }) => {
    const url = '/src/data.ts';
    const data = await import(url);
    const base = (await data.repository.list())[0];
    localStorage.setItem('jobtrack.design.v1', JSON.stringify([{ ...base, id: 'tailor-app', company: 'Verified Co', position: 'Backend Engineer', jobDescription: description, notes: 'Private notes must never become JD', interviews: [] }]));
    const cv = { id: 'source-one', name: 'Invoice support CV', summary: 'Checked 20 invoices each day.', experiences: [{ id: 'invoice', company: 'Source Co', role: 'Customer support', period: '2024–2025', bulletPoints: ['Checked 20 invoices each day.'], technologies: ['Excel'] }], skillGroups: [{ category: 'Tools', skills: ['Excel'] }], isMaster: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
    localStorage.setItem('jobtrack.resumes.v1', JSON.stringify([cv, { ...cv, id: 'source-two', name: 'Other verified CV', summary: 'Supported customers.', isMaster: false }]));
    const state = window as any;
    state.tailorMode = mode;
    state.tailorCalls = { list: 0, tailor: 0, create: 0 };
    for (const method of ['list', 'tailor', 'create']) {
      const original = data.resumeRepository[method].bind(data.resumeRepository);
      data.resumeRepository[method] = async (...args: any[]) => {
        state.tailorCalls[method] += 1;
        if (state.tailorMode === `${method}-fail`) throw new Error(`Tailor ${method} unavailable fixture`);
        if (state.tailorMode === `${method}-defer`) await new Promise(resolve => { state.tailorFinish = resolve; });
        const result = await original(...args);
        if (method === 'tailor' && state.tailorMode === 'unknown-score') {
          result.originalAts.score = null;
          result.tailoredAts.score = null;
          result.originalScore = 0;
          result.tailoredScore = 0;
        }
        return result;
      };
    }
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  }, { mode, description });
  await page.evaluate(hash => { location.hash = hash; }, route);
  await expect(page.locator('main h1')).toBeVisible();
}

async function analyze(page: Page) {
  await page.getByLabel('CV nguồn', { exact: true }).selectOption('source-one');
  await page.getByRole('button', { name: 'Phân tích và xem trước', exact: true }).click();
  await expect(page.getByLabel('Điểm đối chiếu từ khóa', { exact: true })).toBeVisible();
}

for (const width of [320, 390, 768, 1440]) {
  test(`Tailor URL preserves CV and panel with safe return context at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await enter(page, 'application/tailor-app/interviews');
    await page.locator('.detail-tools summary').click();
    await page.locator('#tool-tailor-tailor-app').click();
    await expect(page).toHaveURL(/#f\/tailor\?appId=tailor-app&panel=diff$/);
    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByLabel('CV nguồn', { exact: true })).toHaveValue('');
    await page.keyboard.press('Escape');
    await page.getByLabel('CV nguồn', { exact: true }).selectOption('source-one');
    await page.getByRole('button', { name: 'Từ khóa', exact: true }).click();
    await expect(page).toHaveURL(/panel=keywords&resumeId=source-one$/);
    expect(await page.evaluate(() => (window as any).tailorCalls.tailor)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    page.once('dialog', dialog => dialog.accept());
    await page.reload();
    await expect(page.getByLabel('CV nguồn', { exact: true })).toHaveValue('source-one');
    await expect(page.getByRole('button', { name: 'Từ khóa', exact: true })).toHaveAttribute('aria-pressed', 'true');
    page.once('dialog', dialog => dialog.accept());
    await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page).toHaveURL(/#application\/tailor-app\/interviews$/);
    await expect(page.locator('#tool-tailor-tailor-app')).toBeFocused();
  });
}

test('missing application and missing requested CV never choose substitutes', async ({ page }) => {
  await enter(page, 'f/tailor?appId=missing&resumeId=source-one');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy hồ sơ ứng tuyển', exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as any).tailorCalls)).toEqual({ list: 0, tailor: 0, create: 0 });
  await page.evaluate(() => { location.hash = 'f/tailor?appId=tailor-app&resumeId=missing-cv'; });
  await expect(page.getByRole('alert').filter({ hasText: 'Phiên bản CV đã chọn không còn' })).toBeVisible();
  await expect(page.getByLabel('CV nguồn', { exact: true })).toHaveValue('missing-cv');
  await expect(page.getByRole('button', { name: 'Phân tích và xem trước', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => (window as any).tailorCalls.tailor)).toBe(0);
});

test('load failure retains verified JD and explicit CV while retry never analyzes automatically', async ({ page }) => {
  await enter(page, 'f/tailor?appId=tailor-app&resumeId=source-one', 'list-fail');
  await expect(page.getByRole('alert').filter({ hasText: 'Tailor list unavailable fixture' })).toBeVisible();
  const initialReads = await page.evaluate(() => (window as any).tailorCalls.list);
  await page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true }).fill('Verified replacement JD');
  await page.evaluate(() => { (window as any).tailorMode = ''; });
  await page.getByRole('button', { name: 'Thử tải lại thư viện', exact: true }).click();
  await expect(page.getByLabel('CV nguồn', { exact: true })).toHaveValue('source-one');
  await expect(page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true })).toHaveValue('Verified replacement JD');
  expect(await page.evaluate(() => (window as any).tailorCalls)).toEqual({ list: initialReads + 1, tailor: 0, create: 0 });
});

test('missing JD stays blank instead of taking private application notes', async ({ page }) => {
  await enter(page, 'f/tailor?appId=tailor-app', '', '');
  await page.getByLabel('CV nguồn', { exact: true }).selectOption('source-one');
  await expect(page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true })).toHaveValue('');
  await page.getByRole('button', { name: 'Phân tích và xem trước', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('không dùng ghi chú thay JD');
  expect(await page.evaluate(() => (window as any).tailorCalls.tailor)).toBe(0);
});

test('preview preserves facts, saves a new nonmaster once and never treats library reload failure as save failure', async ({ page }) => {
  await enter(page);
  await analyze(page);
  await expect(page.getByRole('heading', { name: 'Khác biệt nội dung', exact: true })).toBeVisible();
  await expect(page.locator('.tailor-workspace')).toContainText('Không thay đổi nội dung tóm tắt');
  await page.getByRole('button', { name: 'Xem trước CV', exact: true }).click();
  await expect(page.locator('#tailor-preview-heading')).toContainText('Backend Engineer');
  await expect(page.locator('#tailor-preview-heading').locator('..')).toContainText('Checked 20 invoices each day.');
  const beforeSave = await page.evaluate(() => ({ ...(window as any).tailorCalls }));
  await page.getByRole('button', { name: 'Lưu thành bản CV mới', exact: true }).click();
  await expect(page.getByRole('status', { name: 'Biên nhận lưu CV', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lưu thành bản CV mới', exact: true })).toBeDisabled();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.resumes.v1')!));
  expect(stored).toHaveLength(3);
  expect(stored.find((cv: any) => cv.id === 'source-one').isMaster).toBe(true);
  expect(stored.find((cv: any) => !['source-one', 'source-two'].includes(cv.id)).isMaster).toBe(false);
  expect(stored.find((cv: any) => !['source-one', 'source-two'].includes(cv.id)).skillGroups).toEqual([{ category: 'Tools', skills: ['Excel'] }]);
  expect(await page.evaluate(() => (window as any).tailorCalls)).toEqual({ ...beforeSave, create: beforeSave.create + 1 });
  await page.evaluate(() => { (window as any).tailorMode = 'list-fail'; });
  await page.getByRole('button', { name: 'Tải lại thư viện', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Tailor list unavailable fixture' })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Biên nhận lưu CV', exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as any).tailorCalls.create)).toBe(1);
});

test('late analysis after JD edits is rejected and busy navigation stays guarded', async ({ page }) => {
  await enter(page);
  await page.getByLabel('CV nguồn', { exact: true }).selectOption('source-one');
  await page.evaluate(() => { (window as any).tailorMode = 'tailor-defer'; });
  await page.getByRole('button', { name: 'Phân tích và xem trước', exact: true }).click();
  await page.waitForFunction(() => typeof (window as any).tailorFinish === 'function');
  await page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true }).fill('Changed verified JD');
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/tailor/);
  await expect(page.getByRole('button', { name: 'Phân tích và xem trước', exact: true })).toBeDisabled();
  await page.evaluate(() => { (window as any).tailorFinish(); });
  await expect(page.getByRole('alert')).toContainText('Kết quả cũ được bỏ qua');
  await expect(page.getByLabel('Điểm đối chiếu từ khóa', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true })).toHaveValue('Changed verified JD');
});

test('a source CV update keeps the selection and draft but invalidates its previous preview', async ({ page }) => {
  await enter(page);
  await analyze(page);
  await page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true }).fill('My verified manual JD');
  await page.getByRole('button', { name: 'Phân tích và xem trước', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lưu thành bản CV mới', exact: true })).toBeEnabled();
  await page.evaluate(() => {
    const cvs = JSON.parse(localStorage.getItem('jobtrack.resumes.v1')!);
    cvs.find((cv: any) => cv.id === 'source-one').summary = 'Updated verified source';
    localStorage.setItem('jobtrack.resumes.v1', JSON.stringify(cvs));
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.resumes.v1' }));
  });
  await expect(page.getByRole('button', { name: 'Tải lại thư viện', exact: true })).toBeEnabled();
  await expect(page.getByLabel('CV nguồn', { exact: true })).toHaveValue('source-one');
  await expect(page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true })).toHaveValue('My verified manual JD');
  await expect(page.getByRole('button', { name: 'Sao chép Markdown', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Lưu thành bản CV mới', exact: true })).toBeDisabled();
  await expect(page.getByRole('status').filter({ hasText: 'Kết quả cũ chỉ để đối chiếu' })).toBeVisible();
});

test('save error retains the preview; explicit retry locks duplicates and produces a single receipt', async ({ page }) => {
  await enter(page);
  await analyze(page);
  await page.evaluate(() => { (window as any).tailorMode = 'create-fail'; });
  await page.getByRole('button', { name: 'Lưu thành bản CV mới', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Kiểm tra Kho CV trước khi thử lưu lại');
  await expect(page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true })).toHaveValue(jd);
  await page.evaluate(() => { (window as any).tailorMode = 'create-defer'; });
  await page.getByRole('button', { name: 'Tôi đã kiểm tra Kho CV, thử lưu lại', exact: true }).click();
  await page.waitForFunction(() => typeof (window as any).tailorFinish === 'function');
  await expect(page.getByRole('button', { name: 'Lưu thành bản CV mới', exact: true })).toBeDisabled();
  await expect(page.getByLabel('CV nguồn', { exact: true })).toBeDisabled();
  await page.evaluate(() => { location.hash = 'applications'; });
  await expect(page).toHaveURL(/#f\/tailor/);
  await page.evaluate(() => { (window as any).tailorFinish(); });
  await expect(page.getByRole('status', { name: 'Biên nhận lưu CV', exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as any).tailorCalls.create)).toBe(2);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.resumes.v1')!).length)).toBe(3);
});

test('clipboard errors and cancelled navigation preserve the exact draft and unknown scores stay unknown', async ({ page }) => {
  await enter(page, 'f/tailor?appId=tailor-app', 'unknown-score');
  await analyze(page);
  await expect(page.getByLabel('Điểm đối chiếu từ khóa', { exact: true })).toHaveText('CV nguồn: Chưa đủ dữ liệu · Phiên bản xem trước: Chưa đủ dữ liệu');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('Clipboard fixture'); } } }));
  await page.getByRole('button', { name: 'Sao chép Markdown', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Không thể sao chép');
  page.once('dialog', dialog => dialog.dismiss());
  await page.evaluate(() => { location.hash = 'applications'; });
  await expect(page).toHaveURL(/#f\/tailor/);
  await expect(page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true })).toHaveValue(jd);
  expect(await page.evaluate(() => (window as any).tailorCalls.create)).toBe(0);
});

test('a CV removed during analysis retains its requested ID and rejects the late result', async ({ page }) => {
  await enter(page);
  await page.getByLabel('CV nguồn', { exact: true }).selectOption('source-one');
  await page.evaluate(() => { (window as any).tailorMode = 'tailor-defer'; });
  await page.getByRole('button', { name: 'Phân tích và xem trước', exact: true }).click();
  await page.waitForFunction(() => typeof (window as any).tailorFinish === 'function');
  await page.evaluate(() => {
    const cvs = JSON.parse(localStorage.getItem('jobtrack.resumes.v1')!).filter((cv: any) => cv.id !== 'source-one');
    localStorage.setItem('jobtrack.resumes.v1', JSON.stringify(cvs));
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.resumes.v1' }));
  });
  await expect(page.getByRole('alert').filter({ hasText: 'Phiên bản CV đã chọn không còn' })).toBeVisible();
  await page.evaluate(() => { (window as any).tailorFinish(); });
  await expect(page.getByRole('alert').filter({ hasText: 'Không tìm thấy phiên bản CV' })).toBeVisible();
  await expect(page.getByLabel('CV nguồn', { exact: true })).toHaveValue('source-one');
  await expect(page.getByRole('button', { name: 'Phân tích và xem trước', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Điểm đối chiếu từ khóa', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).tailorCalls.create)).toBe(0);
});

test('a changed application JD keeps the draft visible and blocks new analysis', async ({ page }) => {
  await enter(page);
  await page.getByLabel('CV nguồn', { exact: true }).selectOption('source-one');
  await page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true }).fill('My manual verified JD');
  await page.evaluate(() => {
    const apps = JSON.parse(localStorage.getItem('jobtrack.design.v1')!);
    apps[0].jobDescription = 'Background replacement JD';
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(apps));
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  });
  await expect(page.getByRole('alert').filter({ hasText: 'Hồ sơ hoặc JD nguồn đã thay đổi' })).toBeVisible();
  await expect(page.getByLabel('Mô tả công việc đã kiểm chứng', { exact: true })).toHaveValue('My manual verified JD');
  await expect(page.getByRole('button', { name: 'Phân tích và xem trước', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => (window as any).tailorCalls.tailor)).toBe(0);
});
