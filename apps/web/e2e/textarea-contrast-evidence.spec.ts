import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { resolveIncompleteContrast } from './support/contrast';

const original = '# Candidate\n## Experience\n- Checked 20 invoices per day.\n## Skills\n- Excel';
const jobDescription = 'Backend engineer using Kubernetes and Docker for distributed services.';
const bioPlaceholder = 'Tóm tắt kinh nghiệm làm việc, thế mạnh công nghệ và mục tiêu nghề nghiệp...';

type TextareaState = {
  sourceConsumer: string;
  colorScheme: 'light' | 'dark';
  width: number;
  placeholder: boolean;
  text: string;
};

test.beforeAll(async ({ request }) => {
  const document = await request.get('/');
  expect(document.ok()).toBeTruthy();
});

async function recordTextareaContrast(page: Page, textarea: Locator, info: TestInfo, state: TextareaState) {
  await expect(textarea).toHaveCount(1);
  await expect(textarea).toBeVisible();
  await expect(textarea).toHaveValue(state.placeholder ? '' : state.text);
  if (state.placeholder) await expect(textarea).toHaveAttribute('placeholder', state.text);
  const selector = await textarea.evaluate(element => {
    if (!(element instanceof HTMLTextAreaElement)) throw new Error('Expected a production textarea');
    if (element.id) return `textarea#${CSS.escape(element.id)}`;
    const label = element.getAttribute('aria-label');
    if (!label) throw new Error('Textarea needs an existing unique selector');
    return `textarea[aria-label=${JSON.stringify(label)}]`;
  });
  await expect(page.locator(selector)).toHaveCount(1);
  await textarea.scrollIntoViewIfNeeded();
  await textarea.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
  const rendered = await resolveIncompleteContrast(page, [{ target: [selector] }]);
  await info.attach('textarea-rendered-contrast', {
    body: JSON.stringify({ ...state, target: [selector], acceptedNotApplicable: [], rendered }, null, 2),
    contentType: 'application/json',
  });
  await info.attach('textarea-rendered-state', {
    body: await page.screenshot({ fullPage: false, animations: 'disabled', caret: 'hide' }),
    contentType: 'image/png',
  });
  expect(rendered.map(item => item.status)).toEqual(['pass']);
  expect(rendered[0].samples.length).toBeGreaterThan(0);
  for (const sample of rendered[0].samples) {
    expect(sample.method).toBe('control-text-mirror');
    expect(sample.placeholder).toBe(state.placeholder);
    expect(sample.text).toBe(state.text);
    expect(sample.threshold).toBe(4.5);
    expect(sample.ratio).toBeGreaterThanOrEqual(sample.threshold);
    expect(sample.pixels).toBeGreaterThan(0);
    expect(sample.hitTestPixels).toBeGreaterThan(0);
  }
  await expect(textarea).toHaveValue(state.placeholder ? '' : state.text);
  await expect(page.locator('[data-contrast-probe]')).toHaveCount(0);
}

async function openCvPreview(page: Page) {
  await page.route('**/api/pro/**', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ isPro: false, plan: 'free', expiresAt: null }),
  }));
  await page.addInitScript(() => localStorage.setItem('jobtrack.sidebar.pinned', '1'));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const demo = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demo.count()) await demo.click();
  await expect(page.locator('main')).toBeVisible();
  await page.evaluate(async () => {
    const dataUrl = '/src/data.ts';
    const data = await import(dataUrl);
    const domainUrl = '/src/domain.ts';
    const domain = await import(domainUrl);
    data.resumeOptimizerRepository.diagnose = async (input: any) => ({
      id: 'optimization-fixture',
      jobTitle: input.jobTitle || '',
      company: input.company || '',
      originalResume: input.resumeText,
      targetJobText: input.jobDescription,
      diagnosticResult: domain.diagnoseAtsKeywordGaps(input.resumeText, input.jobDescription),
      proposals: [{
        id: 'bullet-1',
        originalBullet: 'Checked 20 invoices per day.',
        detectedWeakness: 'Fixture review',
        selectedVariant: 'leadership',
        variants: [
          {
            variantType: 'metric_driven',
            variantLabel: 'Metric fixture',
            rewrittenText: 'Led Kubernetes architecture with 99.9% uptime.',
            highlightedKeywords: ['Kubernetes'],
            xyzBreakdown: {
              accomplishmentX: 'Review the actual result.',
              metricY: 'Review the evidence.',
              actionZ: 'Review actual contribution.',
            },
          },
          {
            variantType: 'leadership',
            variantLabel: 'Leadership fixture',
            rewrittenText: 'Managed a team of 30 engineers.',
            highlightedKeywords: [],
            xyzBreakdown: {
              accomplishmentX: 'Confirm role.',
              metricY: 'Confirm size.',
              actionZ: 'Confirm action.',
            },
          },
        ],
      }],
      synthesizedResume: 'CONTAMINATED SAVED SUGGESTION',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
  });
  await page.evaluate(() => { location.hash = 'f/resumeOptimizer'; });
  await expect(page.getByLabel('Nội dung CV hiện tại', { exact: true })).toBeVisible();
  await page.getByLabel('Nội dung CV hiện tại', { exact: true }).fill(original);
  await page.getByLabel('Mô tả công việc', { exact: true }).fill(jobDescription);
  await page.getByRole('button', { name: 'Đối chiếu từ khóa', exact: true }).click();
  await expect(page.locator('.optimizer-score-banner')).toBeVisible();
  await page.locator('.resume-optimizer-footer').getByRole('button', { name: 'Xem trước & Xuất CV', exact: true }).click();
  const preview = page.getByLabel('Bản CV xem trước', { exact: true });
  await expect(preview).toHaveValue(original);
  await expect(preview).toHaveJSProperty('readOnly', true);
  return preview;
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`profile Bio placeholder has resolved rendered contrast in ${colorScheme} at 1440px`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#settings', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Hồ sơ ứng viên', exact: true }).click();
    const modal = page.getByRole('dialog', { name: 'Hồ sơ ứng viên cá nhân', exact: true });
    await expect(modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true })).toBeEnabled();
    await modal.getByLabel('Họ và tên *', { exact: true }).fill('');
    await modal.getByLabel('Email liên hệ *', { exact: true }).fill('');
    await modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true }).click();
    await expect(modal.locator('.field-error input')).toHaveCount(2);
    await recordTextareaContrast(
      page,
      modal.getByLabel('Giới thiệu bản thân (Bio)', { exact: true }),
      info,
      {
        sourceConsumer: 'design-system-quality.spec.ts',
        colorScheme,
        width: 1440,
        placeholder: true,
        text: bioPlaceholder,
      },
    );
  });
}

for (const width of [320, 390, 768, 1440]) {
  test(`CV preview text has resolved rendered contrast in light at ${width}px`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    const preview = await openCvPreview(page);
    await recordTextareaContrast(page, preview, info, {
      sourceConsumer: 'cv-facts-workspace.spec.ts',
      colorScheme: 'light',
      width,
      placeholder: false,
      text: original,
    });
  });
}
