import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const original = '# Candidate\n## Experience\n- Checked 20 invoices per day.\n## Skills\n- Excel';
const jd = 'Backend engineer using Kubernetes and Docker for distributed services.';
const invented = 'Led Kubernetes architecture with 99.9% uptime.';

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
    const domainUrl = '/src/domain.ts';
    const domain = await import(domainUrl);
    const state = window as unknown as Record<string, any>;
    state.cvCalls = { diagnose: 0, save: 0, parse: 0, payloads: [] };
    state.cvSaveMode = 'success';
    state.cvResult = (input: any) => ({
      id: 'optimization-fixture', jobTitle: input.jobTitle || '', company: input.company || '',
      originalResume: input.resumeText, targetJobText: input.jobDescription,
      diagnosticResult: domain.diagnoseAtsKeywordGaps(input.resumeText, input.jobDescription),
      proposals: [{ id: 'bullet-1', originalBullet: 'Checked 20 invoices per day.', detectedWeakness: 'Fixture review', selectedVariant: 'leadership', variants: [
        { variantType: 'metric_driven', variantLabel: 'Metric fixture', rewrittenText: 'Led Kubernetes architecture with 99.9% uptime.', highlightedKeywords: ['Kubernetes'], xyzBreakdown: { accomplishmentX: 'Review the actual result.', metricY: 'Review the evidence.', actionZ: 'Review actual contribution.' } },
        { variantType: 'leadership', variantLabel: 'Leadership fixture', rewrittenText: 'Managed a team of 30 engineers.', highlightedKeywords: [], xyzBreakdown: { accomplishmentX: 'Confirm role.', metricY: 'Confirm size.', actionZ: 'Confirm action.' } }
      ] }],
      synthesizedResume: 'CONTAMINATED SAVED SUGGESTION', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
    });
    data.resumeOptimizerRepository.diagnose = async (input: any) => {
      state.cvCalls.diagnose += 1;
      if (state.cvDeferDiagnose) return new Promise(resolve => { state.cvFinishDiagnose = () => resolve(state.cvResult(input)); });
      return state.cvResult(input);
    };
    data.resumeOptimizerRepository.applyRewrites = async (_id: string, input: any) => {
      state.cvCalls.save += 1;
      state.cvCalls.payloads.push(input);
      if (state.cvSaveMode === 'fail') throw new Error('CV save failure fixture');
      if (state.cvSaveMode === 'defer') await new Promise(resolve => { state.cvFinishSave = resolve; });
      return state.cvResult({ resumeText: '', jobDescription: '' });
    };
    data.resumeOptimizerRepository.parseFile = async () => {
      state.cvCalls.parse += 1;
      if (state.cvParseMode === 'fail') throw new Error('File parse fixture');
      return new Promise(resolve => { state.cvFinishParse = () => resolve('OLD PARSED FILE CONTENT'); });
    };
  });
  await page.evaluate(() => { location.hash = 'f/resumeOptimizer'; });
  await expect(page.getByLabel('Nội dung CV hiện tại', { exact: true })).toBeVisible();
}

async function analyze(page: Page) {
  await page.getByLabel('Nội dung CV hiện tại', { exact: true }).fill(original);
  await page.getByLabel('Mô tả công việc', { exact: true }).fill(jd);
  await page.getByRole('button', { name: /Bắt đầu Chẩn đoán/ }).click();
  await expect(page.locator('.optimizer-score-banner')).toBeVisible();
}

test('unreviewed suggestions and JD keywords never enter the CV; preview never saves', async ({ page }) => {
  await enter(page);
  await analyze(page);
  await expect(page.getByLabel('Chỉnh sửa bullet 1', { exact: true })).toHaveValue('Checked 20 invoices per day.');
  await page.getByRole('button', { name: /Lãnh đạo & Quy mô/ }).click();
  await expect(page.getByLabel('Chỉnh sửa bullet 1', { exact: true })).toHaveValue('Checked 20 invoices per day.');
  await page.getByRole('button', { name: /3\. Xem trước/ }).click();
  await expect(page.getByLabel('Bản CV xem trước')).toHaveValue(original);
  expect(await page.evaluate(() => (window as any).cvCalls.save)).toBe(0);
  await page.getByRole('button', { name: 'Quay lại chỉnh sửa', exact: true }).click();
  await page.getByRole('button', { name: /Định lượng \(Metrics\)/ }).click();
  await page.getByRole('button', { name: 'Tôi xác nhận và dùng gợi ý này' }).click();
  await expect(page.getByLabel('Chỉnh sửa bullet 1', { exact: true })).toHaveValue(invented);
  await page.getByRole('button', { name: 'Giữ nội dung gốc', exact: true }).click();
  await page.locator('.resume-optimizer-footer').getByRole('button', { name: 'Xem trước & Xuất CV', exact: true }).click();
  await expect(page.getByLabel('Bản CV xem trước')).toHaveValue(original);
  expect(await page.evaluate(() => (window as any).cvCalls.save)).toBe(0);
});

test('save failure retains the edited draft and retry makes exactly one explicit save', async ({ page }) => {
  await enter(page);
  await analyze(page);
  const edited = 'Checked 20 invoices per day using a verified checklist.';
  await page.getByLabel('Chỉnh sửa bullet 1', { exact: true }).fill(edited);
  await page.evaluate(() => { (window as any).cvSaveMode = 'fail'; });
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'CV save failure fixture' })).toBeVisible();
  await expect(page.getByLabel('Chỉnh sửa bullet 1', { exact: true })).toHaveValue(edited);
  await expect(page.getByText('Đã lưu cấu hình tối ưu trên bộ nhớ cục bộ.')).toHaveCount(0);
  await page.evaluate(() => { (window as any).cvSaveMode = 'defer'; });
  await page.getByRole('button', { name: 'Thử lưu lại', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đang lưu…', exact: true })).toBeDisabled();
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/resumeOptimizer$/);
  expect(await page.evaluate(() => (window as any).cvCalls.save)).toBe(2);
  await page.evaluate(() => { (window as any).cvFinishSave(); });
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu thay đổi CV.' })).toBeVisible();
  const calls = await page.evaluate(() => (window as any).cvCalls);
  expect(calls.payloads[1]).toEqual({ acceptedBullets: { 'Checked 20 invoices per day.': edited } });
  await expect(page.getByLabel('Chỉnh sửa bullet 1', { exact: true })).toHaveValue(edited);
});

test('dirty navigation preserves edits when the user cancels', async ({ page }) => {
  await enter(page);
  await page.getByLabel('Nội dung CV hiện tại', { exact: true }).fill(original);
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#f\/resumeOptimizer$/);
  await expect(page.getByLabel('Nội dung CV hiện tại', { exact: true })).toHaveValue(original);
});

test('late analysis does not replace changed input, and the latest input can be retried', async ({ page }) => {
  await enter(page);
  await page.evaluate(() => { (window as any).cvDeferDiagnose = true; });
  await page.getByLabel('Nội dung CV hiện tại', { exact: true }).fill(original);
  await page.getByLabel('Mô tả công việc', { exact: true }).fill(jd);
  await page.getByRole('button', { name: /Bắt đầu Chẩn đoán/ }).click();
  await page.waitForFunction(() => typeof (window as any).cvFinishDiagnose === 'function');
  await page.getByLabel('Nội dung CV hiện tại', { exact: true }).fill(`${original}\nUpdated source.`);
  await page.evaluate(() => { (window as any).cvFinishDiagnose(); });
  await expect(page.getByRole('alert').filter({ hasText: 'Nguồn đã thay đổi' })).toBeVisible();
  await expect(page.locator('.optimizer-score-banner')).toHaveCount(0);
  await page.evaluate(() => { (window as any).cvDeferDiagnose = false; });
  await page.getByRole('button', { name: /Bắt đầu Chẩn đoán/ }).click();
  await page.getByRole('button', { name: /3\. Xem trước/ }).click();
  await expect(page.getByLabel('Bản CV xem trước')).toHaveValue(`${original}\nUpdated source.`);
});

test('late file parsing preserves newer text; failed file can be retried without reselecting', async ({ page }) => {
  await enter(page);
  const file = { name: 'candidate.txt', mimeType: 'text/plain', buffer: Buffer.from(original) };
  await page.locator('input[type=file]').setInputFiles(file);
  await page.waitForFunction(() => typeof (window as any).cvFinishParse === 'function');
  await page.getByLabel('Nội dung CV hiện tại', { exact: true }).fill('NEW USER DRAFT');
  await page.evaluate(() => { (window as any).cvFinishParse(); });
  await expect(page.getByLabel('Nội dung CV hiện tại', { exact: true })).toHaveValue('NEW USER DRAFT');
  await expect(page.getByRole('alert').filter({ hasText: 'không được ghi đè' })).toBeVisible();
  await page.evaluate(() => { (window as any).cvParseMode = 'fail'; });
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('alert').filter({ hasText: 'File parse fixture' })).toBeVisible();
  await page.evaluate(() => { (window as any).cvParseMode = 'defer'; });
  await page.getByRole('button', { name: 'Thử đọc lại file', exact: true }).click();
  await expect(page.getByText('Đang trích xuất nội dung file CV...')).toBeVisible();
  await page.evaluate(() => { (window as any).cvFinishParse(); });
  await expect(page.getByLabel('Nội dung CV hiện tại', { exact: true })).toHaveValue('OLD PARSED FILE CONTENT');
});

test('pending reanalysis blocks editing the old review and cancel preserves its draft', async ({ page }) => {
  await enter(page);
  await analyze(page);
  await page.getByLabel('Chỉnh sửa bullet 1', { exact: true }).fill('A factual candidate-authored draft.');
  await page.getByRole('button', { name: /1\. Nguồn CV/ }).click();
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: /Bắt đầu Chẩn đoán/ }).click();
  expect(await page.evaluate(() => (window as any).cvCalls.diagnose)).toBe(1);
  await page.getByRole('button', { name: /2\. Chẩn đoán/ }).click();
  await expect(page.getByLabel('Chỉnh sửa bullet 1', { exact: true })).toHaveValue('A factual candidate-authored draft.');
  await page.getByRole('button', { name: /1\. Nguồn CV/ }).click();
  await page.evaluate(() => { (window as any).cvDeferDiagnose = true; });
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: /Bắt đầu Chẩn đoán/ }).click();
  await page.waitForFunction(() => typeof (window as any).cvFinishDiagnose === 'function');
  await expect(page.getByRole('button', { name: /2\. Chẩn đoán/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /3\. Xem trước/ })).toBeDisabled();
  await page.evaluate(() => { (window as any).cvFinishDiagnose(); });
  await expect(page.getByLabel('Chỉnh sửa bullet 1', { exact: true })).toHaveValue('Checked 20 invoices per day.');
});

test('missing application cannot submit and recovers explicitly without inventing JD', async ({ page }) => {
  await enter(page);
  await page.evaluate(() => { location.hash = 'f/resumeOptimizer?appId=missing-cv-context'; });
  await expect(page.getByRole('alert').filter({ hasText: 'Không tìm thấy hồ sơ ứng tuyển' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Bắt đầu Chẩn đoán/ })).toBeDisabled();
  expect(await page.evaluate(() => (window as any).cvCalls.diagnose)).toBe(0);
  await page.getByRole('button', { name: 'Tiếp tục nhập thủ công', exact: true }).click();
  await expect(page.getByLabel('Mô tả công việc', { exact: true })).toHaveValue('');
  await analyze(page);
});

test('background application refresh preserves every edited field and missing linked context is explicit', async ({ page }) => {
  await enter(page);
  await page.getByLabel('Liên kết hồ sơ ứng tuyển có sẵn', { exact: true }).selectOption('demo-0');
  await page.getByLabel('Chức danh mục tiêu', { exact: true }).fill('User-authored role');
  await page.getByLabel('Công ty', { exact: true }).fill('User-authored company');
  await page.getByLabel('Mô tả công việc', { exact: true }).fill('User-authored JD, not the notes or URL.');
  await page.getByLabel('Nội dung CV hiện tại', { exact: true }).fill(original);
  await page.evaluate(async () => {
    const url = '/src/data.ts';
    const { repository } = await import(url);
    const records = await repository.list();
    const index = records.findIndex((item: any) => item.id === 'demo-0');
    records[index] = { ...records[index], position: 'SERVER UPDATED ROLE', company: 'SERVER UPDATED COMPANY', jobDescription: 'SERVER UPDATED JD', notes: 'NOT A JD' };
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(records));
    dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  });
  await expect(page.getByLabel('Liên kết hồ sơ ứng tuyển có sẵn', { exact: true }).locator('option[value="demo-0"]')).toContainText('SERVER UPDATED ROLE');
  await expect(page.getByLabel('Chức danh mục tiêu', { exact: true })).toHaveValue('User-authored role');
  await expect(page.getByLabel('Công ty', { exact: true })).toHaveValue('User-authored company');
  await expect(page.getByLabel('Mô tả công việc', { exact: true })).toHaveValue('User-authored JD, not the notes or URL.');
  await expect(page.getByLabel('Nội dung CV hiện tại', { exact: true })).toHaveValue(original);
  await page.evaluate(() => {
    const records = JSON.parse(localStorage.getItem('jobtrack.design.v1') || '[]').filter((item: any) => item.id !== 'demo-0');
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(records));
    dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  });
  await expect(page.getByRole('alert').filter({ hasText: 'Không tìm thấy hồ sơ ứng tuyển' })).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục nhập thủ công', exact: true }).click();
  await expect(page.getByLabel('Nội dung CV hiện tại', { exact: true })).toHaveValue(original);
  await expect(page.getByLabel('Mô tả công việc', { exact: true })).toHaveValue('User-authored JD, not the notes or URL.');
});

for (const width of [320, 390, 768, 1440]) {
  test(`CV review and preview fit ${width}px without global overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await enter(page);
    await analyze(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.locator('.resume-optimizer-footer').getByRole('button', { name: 'Xem trước & Xuất CV', exact: true }).click();
    await expect(page.getByLabel('Bản CV xem trước')).toHaveValue(original);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    mkdirSync('F:/Temp/jobtrack-cv-review', { recursive: true });
    await page.screenshot({ path: `F:/Temp/jobtrack-cv-review/preview-${width}.png`, fullPage: true });
    await page.addScriptTag({ path: 'F:/Temp/jobtrack-g7-a11y/node_modules/axe-core/axe.min.js' });
    const axe = await page.evaluate(async () => {
      const result = await (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
      return { violations: result.violations.map((item: any) => ({ id: item.id, impact: item.impact, targets: item.nodes.map((node: any) => node.target) })), incomplete: result.incomplete.filter((item: any) => item.id === 'color-contrast').map((item: any) => ({ id: item.id, targets: item.nodes.map((node: any) => node.target) })) };
    });
    await test.info().attach(`axe-preview-${width}`, { body: JSON.stringify(axe), contentType: 'application/json' });
    expect(axe.violations).toEqual([]);
  });
}
