import { test, expect, type Page } from '@playwright/test';

async function enterDemo(page: Page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('jobtrack.sidebar.pinned', '1'); } catch { return; }
  });
  await page.goto('/');
  await page.waitForTimeout(800);
  const demo = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demo.count()) {
    await demo.click();
    await page.waitForTimeout(900);
  }
}

test('email ingestion starts blank and preserves the explicit review step', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/#f/email');
  await expect(page.getByLabel('Tiêu đề email (tùy chọn):')).toHaveValue('');
  await expect(page.getByLabel('Email người gửi (tùy chọn):')).toHaveValue('');
  await expect(page.getByLabel('Nội dung thư tuyển dụng:')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Phân tích & Lập đề xuất' })).toBeDisabled();
});

test('job filters remain manageable without claiming that JobTrack scans external sources', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/#f/email');
  await page.getByRole('tab', { name: 'Bộ lọc tìm việc', exact: true }).click();
  await expect(page.getByText('Lưu tiêu chí để tham khảo.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quét ngay', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Thêm bộ lọc', exact: true })).toBeVisible();
});

test('decision matrix leaves missing personal ratings blank and does not claim a winner', async ({ page }) => {
  await enterDemo(page);
  await page.evaluate(async () => {
    const { repository } = await import('/src/data.ts');
    const apps = await repository.list() as Array<Record<string, unknown>>;
    for (const app of apps) {
      if (!app.deletedAt) app.scorecard = {};
    }
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(apps));
  });
  await page.reload();
  await page.goto('/#f/decision');

  const matrix = page.locator('.decision-matrix-modal');
  await expect(matrix.getByRole('status').filter({ hasText: 'Chưa có xếp hạng tổng thể' })).toBeVisible();
  await expect(matrix.getByText('LỰA CHỌN TỐI ƯU NHẤT (#1)', { exact: true })).toHaveCount(0);
  await expect(matrix.getByText('Chưa chấm', { exact: true }).first()).toBeVisible();
  await matrix.getByRole('button', { name: 'Chấm điểm cơ hội', exact: true }).click();
  await expect(matrix.getByLabel('Lương thưởng & Phúc lợi điểm')).toHaveValue('');
  await expect(matrix.getByRole('button', { name: 'Lưu phiếu điểm', exact: true })).toBeDisabled();
});

test('decision category winners show rated coverage and preserve it in the copied summary', async ({ page }) => {
  await enterDemo(page);
  await page.evaluate(async () => {
    const { repository } = await import('/src/data.ts');
    const apps = await repository.list() as Array<Record<string, unknown>>;
    for (const app of apps) {
      if (!app.deletedAt) app.scorecard = {};
    }
    const interviewApp = apps.find(app => app.status === 'Interview' && !app.deletedAt);
    if (interviewApp) interviewApp.scorecard = { compensation: 8 };
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(apps));
  });
  await page.reload();
  await page.goto('/#f/decision');

  const matrix = page.locator('.decision-matrix-modal');
  await expect(matrix.locator('.dm-champ-coverage')).toHaveText('1/2 cơ hội đã chấm');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          (window as unknown as { copiedSummary: string }).copiedSummary = value;
        }
      }
    });
  });
  await matrix.getByRole('button', { name: 'Sao chép tóm tắt đánh giá' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { copiedSummary: string }).copiedSummary))
    .toContain('1/2');
});

test('roadmap empty state requires a user skill before reporting a generated plan', async ({ page }) => {
  await enterDemo(page);
  await page.evaluate(() => {
    localStorage.setItem('jobtrack.design.v1', '[]');
    localStorage.removeItem('jobtrack.career_roadmap.v1');
  });
  await page.reload();
  await page.goto('/#analytics/skills');
  await expect(page.locator('.empty-state')).toBeVisible();
  await page.locator('.empty-actions button').click();

  const role = page.locator('#target-role-input');
  const skills = page.locator('#focus-skills-input');
  await role.fill('Staff Engineer');
  await expect(skills).toHaveAttribute('required', '');
  await page.locator('.generate-roadmap-form button[type="submit"]').click();
  expect(await skills.evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(false);
  await skills.fill('Kubernetes');
  await page.locator('.generate-roadmap-form button[type="submit"]').click();
  await expect(page.locator('.roadmap-timeline-section')).toBeVisible();
});

test('interview setup requires user-provided role and company', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/#f/simulation');
  await page.getByRole('button', { name: 'Phiên Mới' }).click();
  await expect(page.getByLabel(/Vị trí ứng tuyển/)).toHaveValue('');
  await expect(page.getByLabel('Công ty mục tiêu (Target Company)')).toHaveValue('');
  await expect(page.locator('#simulation-target-role')).toHaveAttribute('required', '');
  await expect(page.locator('#simulation-target-company')).toHaveAttribute('required', '');
});

test('trash and pro routes expose visible headings and safe back navigation', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/#settings');
  await page.goto('/#f/trash');
  await expect(page.getByRole('heading', { name: 'Thùng rác', level: 1 })).toBeVisible();
  await expect(page.locator('.feature-content')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Thùng rác', level: 1 })).toBeFocused();
  await expect(page.getByRole('button', { name: /Quay lại/ })).toBeVisible();
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#settings$/);

  await page.goto('/#f/pro');
  await expect(page.getByRole('heading', { name: 'Gói Hội Viên JobTrack Pro', level: 1 })).toBeVisible();
  await expect(page.locator('.feature-content')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Gói Hội Viên JobTrack Pro', level: 1 })).toBeFocused();
  await expect(page.getByRole('button', { name: /Quay lại/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hướng Dẫn Chuyển Khoản Đăng Ký' })).toBeHidden();
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#settings$/);
});

for (const feature of ['trash', 'pro']) {
  test(`${feature} initial deep link returns safely to the dashboard`, async ({ page }) => {
    await page.goto(`/#f/${feature}`);
    await expect(page.locator('.feature-content')).toBeVisible();
    await expect(page.locator('.feature-route h1')).toBeFocused();
    await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page).toHaveURL(/#dashboard$/);
  });
}

test('email parse never writes before confirmation and discards a stale proposal', async ({ page }) => {
  await enterDemo(page);
  await page.evaluate(async () => {
    const moduleUrl = '/src/data.ts';
    const { emailIngestRepository } = await import(moduleUrl);
    const state = window as unknown as { finishParse: () => void; appliedCount: number };
    state.appliedCount = 0;
    emailIngestRepository.parseEmail = async () => new Promise(resolve => {
      state.finishParse = () => resolve({ summary: 'Stale email proposal', actionType: 'create_application', confidenceScore: 50, changesSummary: [] });
    });
    emailIngestRepository.applyProposal = async () => { state.appliedCount += 1; throw new Error('Unexpected write'); };
  });
  await page.evaluate(() => { location.hash = 'f/email'; });
  await page.getByLabel('Nội dung thư tuyển dụng:').fill('Original recruitment email');
  await page.getByRole('button', { name: 'Phân tích & Lập đề xuất' }).click();
  await page.waitForFunction(() => typeof (window as unknown as { finishParse?: unknown }).finishParse === 'function');
  await page.getByLabel('Nội dung thư tuyển dụng:').fill('Updated recruitment email');
  await page.evaluate(() => { (window as unknown as { finishParse: () => void }).finishParse(); });
  await expect(page.getByText('Stale email proposal')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Áp dụng vào JobTrack ngay' })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { appliedCount: number }).appliedCount)).toBe(0);
});

for (const feature of [
  { key: 'resume', repository: 'resumeRepository', method: 'list' },
  { key: 'contacts', repository: 'contactRepository', method: 'list' },
  { key: 'trash', repository: 'repository', method: 'listTrash' },
  { key: 'dossier', repository: 'portfolioRepository', method: 'getPortfolio' },
  { key: 'decision', repository: 'decisionRepository', method: 'getWeights' },
  { key: 'simulation', repository: 'simulationRepository', method: 'listSessions' },
  { key: 'pro', repository: 'proRepository', method: 'getPlans' }
]) {
  test(`${feature.key} keeps load failure visible and retries the failed read`, async ({ page }) => {
    await enterDemo(page);
    await page.evaluate(async ({ repository, method }) => {
      const moduleUrl = '/src/data.ts';
      const data = await import(moduleUrl);
      const target = data[repository];
      const original = target[method];
      (window as unknown as { restoreG6Read: () => void }).restoreG6Read = () => { target[method] = original; };
      target[method] = async () => {
        throw new Error('G6 injected load failure');
      };
    }, feature);
    await page.evaluate(key => { window.location.hash = `f/${key}`; }, feature.key);
    const region = page.locator('.feature-route');
    const error = region.getByRole('alert').filter({ hasText: 'G6 injected load failure' });
    await expect(error).toBeVisible();
    if (feature.key === 'dossier') {
      await expect(region.getByRole('button', { name: 'Hủy liên kết chia sẻ' })).toHaveCount(0);
      await expect(region.getByRole('button', { name: 'Sao chép liên kết cũ' })).toHaveCount(0);
    }
    if (feature.key === 'pro') {
      await expect(region.getByRole('button', { name: 'Tiến hành đăng ký' })).toBeDisabled();
    }
    await page.evaluate(() => { (window as unknown as { restoreG6Read: () => void }).restoreG6Read(); });
    await error.getByRole('button', { name: 'Thử tải lại', exact: true }).click();
    await expect(error).toHaveCount(0);
    if (feature.key === 'decision') {
      await expect(region.locator('.decision-matrix-content')).toBeVisible();
    }
  });
}
