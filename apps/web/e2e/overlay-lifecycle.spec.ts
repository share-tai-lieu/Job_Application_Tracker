import { test, expect, type Page } from '@playwright/test';

async function applications(page: Page) {
  await page.goto('/#applications');
  await page.getByLabel('Thao tác khác').click();
}

test('CSV picker works by keyboard and preview survives cancel, busy import and errors', async ({ page }) => {
  await applications(page);
  await page.getByRole('button', { name: 'Nhập từ file CSV', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Nhập hồ sơ hàng loạt từ file CSV' });
  const choose = modal.getByRole('button', { name: 'Chọn tệp CSV', exact: true });
  await choose.focus();
  const picker = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  await (await picker).setFiles({ name: 'synthetic.csv', mimeType: 'text/csv', buffer: Buffer.from('company,position,status\nSynthetic CSV,QA Engineer,Saved') });
  await expect(modal.locator('tbody')).toContainText('Synthetic CSV');
  await page.keyboard.press('Escape');
  await expect(modal.getByRole('alert')).toContainText('Bạn có thay đổi chưa lưu.');
  await modal.getByRole('button', { name: 'Tiếp tục sửa' }).click();
  await page.evaluate(async () => {
    const { repository } = await import('/src/data.ts');
    repository.importCsv = async () => new Promise((_resolve, reject) => {
      (window as any).failCsvImport = () => reject(new Error('CSV service unavailable fixture'));
    });
  });
  await modal.getByRole('button', { name: 'Nhập 1 hồ sơ hợp lệ' }).click();
  await expect(modal.getByRole('button', { name: 'Chọn tệp khác' })).toBeDisabled();
  await expect(modal.getByRole('checkbox')).toBeDisabled();
  await expect(modal.getByRole('button', { name: 'Đóng', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(modal).toBeVisible();
  await page.evaluate(() => (window as any).failCsvImport());
  await expect(modal.getByRole('alert')).toContainText('CSV service unavailable fixture');
  await expect(modal.locator('tbody')).toContainText('Synthetic CSV');
  await modal.getByRole('button', { name: 'Hủy bỏ', exact: true }).click();
  await modal.getByRole('button', { name: 'Bỏ thay đổi', exact: true }).click();
  await expect(modal).toHaveCount(0);
});

test('URL import retains unsaved input and edited preview until explicit discard', async ({ page }) => {
  await applications(page);
  await page.getByRole('button', { name: 'Nhập từ link', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Nhập tin tuyển dụng từ link' });
  await modal.getByLabel('Đường dẫn tin tuyển dụng (URL)').fill('https://example.com/jobs/synthetic');
  await page.keyboard.press('Escape');
  await expect(modal.getByRole('alert')).toContainText('Bạn có thay đổi chưa lưu.');
  await modal.getByRole('button', { name: 'Tiếp tục sửa' }).click();
  await page.evaluate(async () => {
    const { repository } = await import('/src/data.ts');
    repository.importUrl = async url => ({ isJobPosting: true, company: 'Synthetic URL', position: 'QA Engineer', url, detectionNotes: [], warnings: [] } as any);
    repository.save = async () => new Promise((_resolve, reject) => {
      (window as any).failUrlSave = () => reject(new Error('URL save unavailable fixture'));
    });
  });
  await modal.getByRole('button', { name: 'Phân tích', exact: true }).click();
  await modal.getByLabel('Công ty *', { exact: true }).fill('My reviewed company');
  await modal.getByRole('button', { name: 'Lưu vào danh sách', exact: true }).click();
  await expect(modal.getByRole('button', { name: 'Nhập link khác', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(modal).toBeVisible();
  await page.evaluate(() => (window as any).failUrlSave());
  await expect(modal.getByRole('alert')).toContainText('URL save unavailable fixture');
  await expect(modal.getByLabel('Công ty *', { exact: true })).toHaveValue('My reviewed company');
  await modal.getByRole('button', { name: 'Đóng', exact: true }).click();
  await modal.getByRole('button', { name: 'Bỏ thay đổi', exact: true }).click();
  await expect(modal).toHaveCount(0);
});

test('simulation protects pending saves and dirty answers across session and route changes', async ({ page }) => {
  await page.goto('/#f/simulation');
  await page.getByRole('button', { name: 'Phiên Mới' }).click();
  await page.getByLabel(/Vị trí ứng tuyển/).fill('Synthetic role');
  await page.getByLabel('Công ty mục tiêu (Target Company)').fill('Synthetic Alpha');
  await page.getByRole('button', { name: 'Bắt đầu luyện tập' }).click();
  const answer = page.getByLabel('Câu trả lời của bạn:', { exact: true });
  await answer.fill('Câu trả lời chưa lưu của Alpha');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Phiên Mới' }).click();
  await expect(answer).toHaveValue('Câu trả lời chưa lưu của Alpha');
  await page.evaluate(async () => {
    const { simulationRepository } = await import('/src/data.ts');
    const submit = simulationRepository.submitTurn.bind(simulationRepository);
    simulationRepository.submitTurn = async (...args) => new Promise(resolve => {
      (window as any).finishSimulationSave = async () => resolve(await submit(...args));
    });
  });
  await page.getByRole('button', { name: 'Lưu câu trả lời & tự rà soát' }).click();
  await page.waitForFunction(() => typeof (window as any).finishSimulationSave === 'function');
  await expect(answer).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Phiên Mới' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Thoát phiên', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Mở phiên Synthetic Alpha Synthetic role' })).toBeDisabled();
  await page.locator('.feature-route-header').getByRole('button', { name: 'Quay lại' }).click();
  await expect(page).toHaveURL(/#f\/simulation$/);
  await page.evaluate(() => (window as any).finishSimulationSave());
  await expect(page.getByRole('heading', { name: 'Câu trả lời đã được lưu' })).toBeVisible();
  await page.getByRole('button', { name: 'Phiên Mới' }).click();
  await page.getByLabel('Công ty mục tiêu (Target Company)').fill('Synthetic Beta');
  await page.getByRole('button', { name: 'Bắt đầu luyện tập' }).click();
  await answer.fill('Bản nháp riêng của Beta');
  const alpha = page.getByRole('button', { name: 'Mở phiên Synthetic Alpha Synthetic role' });
  await alpha.focus();
  page.once('dialog', dialog => dialog.dismiss());
  await page.keyboard.press('Enter');
  await expect(answer).toHaveValue('Bản nháp riêng của Beta');
  page.once('dialog', dialog => dialog.accept());
  await page.keyboard.press('Enter');
  await expect(alpha).toHaveAttribute('aria-pressed', 'true');
  await expect(answer).toHaveValue('');
  await page.getByRole('button', { name: 'Thoát phiên', exact: true }).click();
  page.once('dialog', dialog => dialog.accept());
  await alpha.click();
  const timer = page.locator('.simulation-arena-view .arena-timer-digits span');
  await expect(timer).toBeVisible();
  const initialTime = await timer.innerText();
  await expect(timer).not.toHaveText(initialTime, { timeout: 3000 });
});

test('deleting a completed simulation locks report navigation until the operation finishes', async ({ page }) => {
  await page.goto('/#f/simulation');
  await page.evaluate(async () => {
    const { simulationRepository } = await import('/src/data.ts');
    let session = await simulationRepository.startSession({ targetRole: 'Synthetic role', targetCompany: 'Synthetic completed', track: 'system_design', difficulty: 'senior', pacingMode: 'standard_2min' });
    for (const question of session.questions) {
      session = (await simulationRepository.submitTurn(session.id, { answer: `Câu trả lời tổng hợp cho ${question}`, timeTakenSeconds: 15 })).session;
    }
  });
  await page.reload();
  await expect(page.locator('.simulation-report-view')).toBeVisible();
  await page.evaluate(async () => {
    const { simulationRepository } = await import('/src/data.ts');
    simulationRepository.deleteSession = async () => new Promise((_resolve, reject) => {
      (window as any).failSimulationDelete = () => reject(new Error('Delete unavailable fixture'));
    });
  });
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Xóa Kết Quả Phiên Này' }).click();
  await page.waitForFunction(() => typeof (window as any).failSimulationDelete === 'function');
  await expect(page.getByRole('button', { name: 'Bắt Đầu Phiên Mới' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Phiên Mới', exact: true })).toBeDisabled();
  await page.evaluate(() => (window as any).failSimulationDelete());
  await expect(page.locator('.simulation-error-banner')).toContainText('Delete unavailable fixture');
  await expect(page.locator('.simulation-report-view')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bắt Đầu Phiên Mới' })).toBeEnabled();
});

for (const width of [320, 390, 768, 1440]) {
  test(`CSV preview keyboard region and page reflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await applications(page);
    await page.getByRole('button', { name: 'Nhập từ file CSV', exact: true }).click();
    const modal = page.getByRole('dialog', { name: 'Nhập hồ sơ hàng loạt từ file CSV' });
    await modal.locator('input[type=file]').setInputFiles({ name: 'synthetic-long.csv', mimeType: 'text/csv', buffer: Buffer.from('company,position,status\nSynthetic company with a long Vietnamese-compatible label,Quality Assurance Engineer,Saved') });
    await expect(modal.getByRole('region', { name: 'Xem trước dữ liệu CSV' })).toHaveAttribute('tabindex', '0');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(await modal.locator('.csv-stats-grid').evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await expect(modal.getByRole('button', { name: 'Hủy bỏ' })).toBeInViewport();
    await page.screenshot({ path: `F:/Temp/jobtrack-takeover-20261201/csv-${width}.png`, fullPage: true });
  });
}
