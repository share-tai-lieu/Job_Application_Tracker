import { test, expect, type Page } from '@playwright/test';

async function openAssistant(page: Page) {
  await page.route('**/api/pro/**', request => request.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false, plan: 'free', expiresAt: null }) }));
  await page.goto('/#application/demo-0/ai');
  await expect(page.getByRole('tab', { name: 'Hỗ trợ ứng tuyển', exact: true })).toBeVisible();
}

async function stubCoverLetter(page: Page) {
  await page.evaluate(async () => {
    const { aiRepository } = await import('/src/data.ts');
    const state = { mode: 'success', calls: [] as Array<{ company: string; position: string; language?: string }>, copies: [] as string[], finish: undefined as (() => void) | undefined };
    (window as any).coverLetterState = state;
    aiRepository.generateCoverLetter = async input => {
      state.calls.push(input);
      if (state.mode === 'fail') throw new Error('Cover letter service unavailable fixture');
      const result = () => ({ coverLetter: `Draft ${state.calls.length} (${input.language})`, shortPitch: `Pitch ${state.calls.length}`, highlights: ['Fixture result'] });
      if (state.mode === 'defer') return new Promise(resolve => { state.finish = () => resolve(result()); });
      return result();
    };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { state.copies.push(text); } } });
  });
}

test('CV comparison opens the selected application workspace', async ({ page }) => {
  await openAssistant(page);
  await page.getByRole('button', { name: 'Mở đối chiếu CV & JD', exact: true }).click();
  await expect(page).toHaveURL(/#f\/resumeOptimizer\?appId=demo-0$/);
  await expect(page.locator('main h1')).toBeVisible();
});

test('cover letter edits copy safely, confirm replacement, retain drafts on errors and retry', async ({ page }) => {
  await openAssistant(page);
  await stubCoverLetter(page);
  await page.getByRole('button', { name: 'Tạo bản nháp', exact: true }).click();

  const letter = page.getByLabel('Bản nháp thư ứng tuyển', { exact: true });
  const pitch = page.getByLabel('Bản nháp tin nhắn ngắn', { exact: true });
  await expect(letter).toHaveValue('Draft 1 (vi)');
  await letter.fill('Nội dung do tôi đã xác minh.');
  await pitch.fill('Tin nhắn do tôi đã kiểm tra.');
  await page.getByRole('tab', { name: 'Thông tin hồ sơ', exact: true }).click();
  await page.getByRole('tab', { name: 'Hỗ trợ ứng tuyển', exact: true }).click();
  await expect(letter).toHaveValue('Nội dung do tôi đã xác minh.');
  await expect(pitch).toHaveValue('Tin nhắn do tôi đã kiểm tra.');
  await page.getByRole('button', { name: 'Sao chép thư', exact: true }).click();
  expect(await page.evaluate(() => (window as any).coverLetterState.copies)).toEqual(['Nội dung do tôi đã xác minh.']);

  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Tạo lại bản nháp', exact: true }).click();
  await expect(letter).toHaveValue('Nội dung do tôi đã xác minh.');
  expect(await page.evaluate(() => (window as any).coverLetterState.calls)).toHaveLength(1);

  await page.evaluate(() => { (window as any).coverLetterState.mode = 'fail'; });
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Tạo lại bản nháp', exact: true }).click();
  await expect(page.locator('.cover-letter-card [role="alert"]')).toContainText('Cover letter service unavailable fixture');
  await expect(letter).toHaveValue('Nội dung do tôi đã xác minh.');
  await expect(pitch).toHaveValue('Tin nhắn do tôi đã kiểm tra.');

  await page.evaluate(() => { (window as any).coverLetterState.mode = 'success'; });
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Thử lại (Tiếng Việt)', exact: true }).click();
  await expect(letter).toHaveValue('Draft 3 (vi)');
});

test('retry after a failed language change uses the requested language', async ({ page }) => {
  await openAssistant(page);
  await stubCoverLetter(page);
  await page.getByRole('button', { name: 'Tạo bản nháp', exact: true }).click();
  const letter = page.getByLabel('Bản nháp thư ứng tuyển', { exact: true });
  await expect(letter).toHaveValue('Draft 1 (vi)');

  await page.evaluate(() => { (window as any).coverLetterState.mode = 'fail'; });
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('.cover-letter-card [role="alert"]')).toContainText('Cover letter service unavailable fixture');
  await expect(letter).toHaveValue('Draft 1 (vi)');
  await expect(page.getByRole('button', { name: 'English', exact: true })).toHaveAttribute('aria-pressed', 'false');

  await page.evaluate(() => { (window as any).coverLetterState.mode = 'success'; });
  await page.getByRole('button', { name: 'Thử lại (English)', exact: true }).click();
  await expect(letter).toHaveValue('Draft 3 (en)');
  expect(await page.evaluate(() => (window as any).coverLetterState.calls.map((call: any) => call.language))).toEqual(['vi', 'en', 'en']);
});

test('language selected after an initial failure controls the retry', async ({ page }) => {
  await openAssistant(page);
  await stubCoverLetter(page);
  await page.evaluate(() => { (window as any).coverLetterState.mode = 'fail'; });
  await page.getByRole('button', { name: 'Tạo bản nháp', exact: true }).click();
  await expect(page.locator('.cover-letter-card [role="alert"]')).toContainText('Cover letter service unavailable fixture');

  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('button', { name: 'English', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Thử lại (English)', exact: true })).toBeVisible();

  await page.evaluate(() => { (window as any).coverLetterState.mode = 'success'; });
  await page.getByRole('button', { name: 'Thử lại (English)', exact: true }).click();
  await expect(page.getByLabel('Bản nháp thư ứng tuyển', { exact: true })).toHaveValue('Draft 2 (en)');
  expect(await page.evaluate(() => (window as any).coverLetterState.calls.map((call: any) => call.language))).toEqual(['vi', 'en']);
});

test('a different application never inherits the previous application draft', async ({ page }) => {
  await openAssistant(page);
  await page.evaluate(async () => {
    const { repository } = await import('/src/data.ts');
    const base = (await repository.list())[0];
    localStorage.setItem('jobtrack.design.v1', JSON.stringify([
      { ...base, id: 'assistant-alpha', company: 'Assistant Alpha', position: 'Alpha Role' },
      { ...base, id: 'assistant-beta', company: 'Assistant Beta', position: 'Beta Role' }
    ]));
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
    location.hash = 'application/assistant-alpha/ai';
  });
  await expect(page.getByRole('heading', { name: 'Alpha Role', exact: true })).toBeVisible();
  await stubCoverLetter(page);
  await page.getByRole('button', { name: 'Tạo bản nháp', exact: true }).click();
  await page.getByLabel('Bản nháp thư ứng tuyển', { exact: true }).fill('Alpha-only verified draft.');

  await page.evaluate(() => { location.hash = 'application/assistant-beta/ai'; });
  await expect(page.getByRole('heading', { name: 'Beta Role', exact: true })).toBeVisible();
  await expect(page.getByLabel('Bản nháp thư ứng tuyển', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tạo bản nháp', exact: true })).toBeVisible();
});

test('language changes wait for completion and keep controls disabled while generating', async ({ page }) => {
  await openAssistant(page);
  await stubCoverLetter(page);
  await page.getByRole('button', { name: 'Tạo bản nháp', exact: true }).click();
  await expect(page.getByLabel('Bản nháp thư ứng tuyển', { exact: true })).toHaveValue('Draft 1 (vi)');
  await page.getByLabel('Bản nháp thư ứng tuyển', { exact: true }).fill('Reviewed draft');
  await page.evaluate(() => { (window as any).coverLetterState.mode = 'defer'; });
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.waitForFunction(() => typeof (window as any).coverLetterState.finish === 'function');
  await expect(page.getByRole('button', { name: 'English', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => (window as any).coverLetterState.calls.at(-1).language)).toBe('en');
  await page.evaluate(() => { (window as any).coverLetterState.finish(); });
  await expect(page.getByLabel('Bản nháp thư ứng tuyển', { exact: true })).toHaveValue('Draft 2 (en)');
  await expect(page.getByRole('button', { name: 'English', exact: true })).toBeEnabled();
});

for (const width of [390, 768, 1440]) {
  test(`editable assistant content stays within the viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openAssistant(page);
    await stubCoverLetter(page);
    await page.getByRole('button', { name: 'Tạo bản nháp', exact: true }).click();
    await expect(page.getByLabel('Bản nháp thư ứng tuyển', { exact: true })).toHaveValue('Draft 1 (vi)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `F:/Temp/jobtrack-ai-assistant-${width}.png`, fullPage: true });
  });
}
