import { test, expect, type Page } from '@playwright/test';

async function legacyFixture(page: Page, overrides: Record<string, unknown> = {}) {
  await page.goto('/#dashboard');
  await page.locator('main h1').waitFor();
  await page.evaluate(async overrides => {
    const moduleUrl = '/src/data.ts';
    const { portfolioRepository } = await import(moduleUrl);
    const state = window as any;
    state.legacyConfig = {
      id: 'legacy-fixture', title: 'Profile kept unchanged', slug: 'legacy-fixture',
      bio: 'Original biography', targetRoles: ['Original role'], isPublic: true,
      displaySettings: { showInterviews: false, showSalaryExpectation: false, showRoadmapProgress: false, showTopSkills: false, showSimulationScore: false, anonymizeCandidateName: true },
      shareToken: 'synthetic-legacy-token', tokenExpiresAt: null,
      createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
      ...overrides
    };
    state.legacyForbiddenCalls = 0;
    state.legacyRevokeCalls = 0;
    portfolioRepository.getPortfolio = async () => structuredClone(state.legacyConfig);
    for (const method of ['generateToken', 'updatePortfolio', 'getPublicDossier']) {
      portfolioRepository[method] = async () => { state.legacyForbiddenCalls += 1; throw new Error('Unexpected creation, edit or preview'); };
    }
    portfolioRepository.revokeToken = async () => {
      state.legacyRevokeCalls += 1;
      if (state.legacyFailRevoke) throw new Error('Synthetic revoke failure');
      if (state.legacyDeferRevoke) await new Promise(resolve => { state.finishLegacyRevoke = resolve; });
      state.legacyConfig.shareToken = null;
      state.legacyConfig.tokenExpiresAt = null;
      return true;
    };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (text: string) => {
        if (state.legacyClipboardFailure) throw new Error('Clipboard unavailable');
        if (state.legacyDeferCopy) await new Promise(resolve => { state.finishLegacyCopy = resolve; });
        state.legacyCopiedText = text;
      }
    } });
    location.hash = 'f/dossier';
  }, overrides);
  await expect(page.getByRole('heading', { name: 'Liên kết chia sẻ cũ', level: 1 })).toBeVisible();
  await expect(page.getByRole('status')).not.toHaveText('Đang kiểm tra liên kết cũ…');
}

for (const width of [320, 390, 768, 1440]) {
  test(`legacy sharing retires the editor and fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await legacyFixture(page, { shareToken: 'synthetic-legacy-' + 'x'.repeat(200) });
    const region = page.locator('.feature-route');
    await expect(region.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(region.locator('input, textarea, select')).toHaveCount(0);
    await expect(region.getByRole('button', { name: /Tạo|Xem trước|Lưu cấu hình/i })).toHaveCount(0);
    await expect(region.getByText('Verified Candidate')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/#f\/dossier$/);
    await page.getByRole('button', { name: 'Sao chép liên kết cũ', exact: true }).click();
    await expect(region.getByRole('status')).toHaveText('Đã sao chép liên kết cũ.');
    expect(await page.evaluate(() => (window as any).legacyCopiedText.endsWith('x'.repeat(200)))).toBe(true);
    expect(await page.evaluate(() => (window as any).legacyForbiddenCalls)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `snapshots/focused/legacy-sharing-${width}.png`, fullPage: true });
    await page.reload();
    await expect(region.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(region.locator('input, textarea, select')).toHaveCount(0);
    await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page).toHaveURL(/#dashboard$/);
  });
}

for (const scenario of [
  { name: 'absent', config: { shareToken: null }, status: 'Không có liên kết chia sẻ.', canRevoke: false },
  { name: 'expired', config: { tokenExpiresAt: '2000-01-01T00:00:00Z' }, status: 'Liên kết đã hết hạn', canRevoke: true },
  { name: 'private', config: { isPublic: false }, status: 'Hồ sơ đang tắt chia sẻ', canRevoke: true }
]) {
  test(`legacy ${scenario.name} status never offers creation or activation`, async ({ page }) => {
    await legacyFixture(page, scenario.config);
    await expect(page.getByText(scenario.status, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sao chép liên kết cũ' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Hủy liên kết chia sẻ', exact: true })).toHaveCount(scenario.canRevoke ? 1 : 0);
    expect(await page.evaluate(() => (window as any).legacyForbiddenCalls)).toBe(0);
  });
}

test('legacy copying reports clipboard failure without changing the portfolio', async ({ page }) => {
  await legacyFixture(page);
  const before = await page.evaluate(() => structuredClone((window as any).legacyConfig));
  await page.evaluate(() => { (window as any).legacyClipboardFailure = true; });
  await page.getByRole('button', { name: 'Sao chép liên kết cũ', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Không sao chép được.');
  expect(await page.evaluate(() => (window as any).legacyConfig)).toEqual(before);
  expect(await page.evaluate(() => (window as any).legacyForbiddenCalls)).toBe(0);
});

test('legacy revoke requires confirmation, preserves errors and blocks duplicate or hidden pending writes', async ({ page }) => {
  await legacyFixture(page);
  const before = await page.evaluate(() => structuredClone((window as any).legacyConfig));
  const revoke = page.getByRole('button', { name: 'Hủy liên kết chia sẻ', exact: true });
  page.once('dialog', dialog => dialog.dismiss());
  await revoke.click();
  expect(await page.evaluate(() => (window as any).legacyRevokeCalls)).toBe(0);
  await page.evaluate(() => { (window as any).legacyFailRevoke = true; });
  page.once('dialog', dialog => dialog.accept());
  await revoke.click();
  await expect(page.getByRole('alert')).toHaveText('Synthetic revoke failure');
  await expect(revoke).toBeEnabled();
  expect(await page.evaluate(() => (window as any).legacyConfig)).toEqual(before);
  await page.evaluate(() => { (window as any).legacyDeferCopy = true; });
  await page.getByRole('button', { name: 'Sao chép liên kết cũ', exact: true }).click();
  await page.evaluate(() => { (window as any).legacyFailRevoke = false; (window as any).legacyDeferRevoke = true; });
  page.once('dialog', dialog => dialog.accept());
  await revoke.click();
  await expect(page.getByRole('button', { name: 'Đang hủy liên kết…', exact: true })).toBeDisabled();
  await page.evaluate(() => { location.hash = 'settings/data'; });
  await expect(page).toHaveURL(/#f\/dossier$/);
  await page.evaluate(() => { (window as any).finishLegacyRevoke(); });
  await expect(page.getByText('Không có liên kết chia sẻ.', { exact: true })).toBeVisible();
  await page.evaluate(() => { (window as any).finishLegacyCopy(); });
  await expect(page.getByRole('status')).toHaveText('Đã hủy liên kết chia sẻ. Dữ liệu hồ sơ vẫn được giữ lại.');
  const after = await page.evaluate(() => (window as any).legacyConfig);
  expect(after).toEqual({ ...before, shareToken: null, tokenExpiresAt: null });
  expect(await page.evaluate(() => (window as any).legacyRevokeCalls)).toBe(2);
  expect(await page.evaluate(() => (window as any).legacyForbiddenCalls)).toBe(0);
});

test('an explicitly shared synthetic profile opens without the retired editor', async ({ page }) => {
  await page.goto('/#dashboard');
  const token = await page.evaluate(async () => {
    const { portfolioRepository } = await import('/src/data.ts');
    await portfolioRepository.updatePortfolio({
      isPublic: true,
      displaySettings: { anonymizeCandidateName: false }
    });
    return (await portfolioRepository.generateToken()).token;
  });
  await page.goto(`/#dossier/${token}`);
  await expect(page.locator('article.public-dossier-card')).toBeVisible();
  await expect(page.locator('article.public-dossier-card h1')).toHaveText('Nhật Tân');
  await expect(page.locator('#dossier-title, #dossier-slug')).toHaveCount(0);
});

test('public dossier omits heuristic practice scores, roadmap progress, and interview counts', async ({ page }) => {
  await page.goto('/#dashboard');
  await page.locator('main h1').waitFor();
  await page.evaluate(async () => {
    const { portfolioRepository } = await import('/src/data.ts');
    portfolioRepository.getPublicDossier = async () => ({
      candidateName: 'Synthetic Candidate',
      slug: 'synthetic-candidate',
      title: 'Engineer',
      bio: 'Synthetic profile fixture.',
      location: 'Hanoi',
      targetRoles: ['Software Engineer'],
      topSkills: [{ category: 'technical', name: 'TypeScript' }],
      roadmapProgress: { targetRole: 'Engineer', progressPercent: 100, completedMilestones: 8, totalMilestones: 8 },
      simulationReadiness: { grade: 'Strong Contender', score: 99, track: 'technical' },
      activeInterviewsCount: 12,
      salaryExpectation: null,
      verificationFingerprint: 'synthetic-fingerprint-must-not-be-rendered',
      verifiedAt: '2026-01-01T00:00:00.000Z',
      isVerified: true
    });
    location.hash = 'dossier/synthetic-candidate-token';
  });

  const card = page.locator('article.public-dossier-card');
  await expect(card).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Synthetic Candidate', level: 1 })).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Kỹ năng', level: 2 })).toBeVisible();
  await expect(card.getByText('HỒ SƠ CÔNG KHAI', { exact: true })).toBeVisible();
  await expect(card).not.toContainText('99/100');
  await expect(card).not.toContainText('Strong Contender');
  await expect(card).not.toContainText('100%');
  await expect(card).not.toContainText('8/8 cột mốc');
  await expect(card).not.toContainText('12 buổi phỏng vấn');
  await expect(card).not.toContainText('XÁC THỰC');
  await expect(card).not.toContainText('synthetic-fingerprint-must-not-be-rendered');
});
