import { test, expect, type Page } from '@playwright/test';

async function installRoadmap(page: Page, options: { failInitialRead?: boolean } = {}) {
  await page.goto('/#dashboard');
  await expect(page.locator('main h1')).toBeVisible();
  await page.evaluate(async ({ failInitialRead = false }) => {
    const { careerRoadmapRepository, repository } = await import('/src/data.ts');
    const app = { ...(await repository.list())[0], company: 'Synthetic roadmap company', position: 'React Engineer', notes: 'React', interviews: [] };
    const state = {
      apps: [app], reads: 0, holdNextRead: false, failReads: failInitialRead, heldReads: [] as any[],
      holdWrites: false, failWrites: false, write: null as any, generations: [] as any[], statuses: [] as any[],
      roadmap: {
        id: 'synthetic-roadmap', title: 'Initial synthetic roadmap', targetRole: 'React Engineer', durationWeeks: 4, overallProgressPercent: 0,
        createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
        milestones: [1, 2, 3, 4].map(week => ({ id: `m${week}`, week, title: `Synthetic milestone ${week}`, description: 'User reviewed skills', skill: 'React', estimatedHours: 5, status: 'pending', resources: [] })),
      } as any,
    };
    (window as any).roadmapFixture = state;
    repository.list = async () => structuredClone(state.apps);
    careerRoadmapRepository.getGapAnalysis = async () => ({
      totalApplicationsAnalyzed: 1, coverageScore: state.apps[0].notes === 'React' ? 100 : 0,
      matchedSkills: state.apps[0].notes === 'React' ? ['React'] : [],
      missingSkills: state.apps[0].notes === 'React' ? [] : [{ skill: state.apps[0].notes, category: 'technical', count: 1, targetCompanies: ['Synthetic roadmap company'], proficiency: 'required' }],
      recommendedFocusSkills: ['React'],
    } as any);
    careerRoadmapRepository.getRoadmap = async () => {
      state.reads++;
      const snapshot = structuredClone(state.roadmap);
      if (state.holdNextRead) {
        state.holdNextRead = false;
        return new Promise((resolve, reject) => state.heldReads.push({ release: () => resolve(snapshot), fail: () => reject(new Error('Stale read unavailable')) }));
      }
      if (state.failReads) throw new Error('Roadmap read unavailable');
      return snapshot;
    };
    const completeWrite = async (snapshot: any) => {
      const commit = () => { state.roadmap = snapshot; return structuredClone(snapshot); };
      if (state.holdWrites) return new Promise((resolve, reject) => {
        state.write = { release: () => resolve(commit()), fail: () => reject(new Error('Roadmap write unavailable')) };
      });
      if (state.failWrites) throw new Error('Roadmap write unavailable');
      return commit();
    };
    careerRoadmapRepository.generateRoadmap = async input => {
      state.generations.push(structuredClone(input));
      return completeWrite({ ...structuredClone(state.roadmap), title: 'Saved synthetic generation', targetRole: input.targetRole });
    };
    careerRoadmapRepository.updateMilestone = async (id, status) => {
      state.statuses.push({ id, status });
      const snapshot = structuredClone(state.roadmap);
      snapshot.milestones.find((item: any) => item.id === id).status = status;
      snapshot.overallProgressPercent = snapshot.milestones.filter((item: any) => item.status === 'completed').length * 25;
      return completeWrite(snapshot);
    };
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
    location.hash = 'analytics/skills';
  }, options);
  if (options.failInitialRead) {
    await expect(page.getByRole('heading', { name: 'Chưa tải được kế hoạch kỹ năng', exact: true })).toBeVisible();
    return;
  }
  await expect(page.getByRole('heading', { name: 'Initial synthetic roadmap', exact: true })).toBeVisible();
  await expect(page.getByTitle('Làm mới lộ trình', { exact: true })).toBeEnabled();
}

async function openEditor(page: Page) {
  await page.getByRole('button', { name: 'Tạo lại kế hoạch', exact: true }).click();
  return page.getByRole('dialog', { name: 'Tạo kế hoạch kỹ năng', exact: true });
}

async function changeApps(page: Page, notes: string) {
  await page.evaluate(value => {
    const state = (window as any).roadmapFixture;
    state.apps = state.apps.map((app: any) => ({ ...app, notes: value }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  }, notes);
}

async function holdRefresh(page: Page) {
  await page.evaluate(() => { (window as any).roadmapFixture.holdNextRead = true; });
  await page.getByTitle('Làm mới lộ trình', { exact: true }).click();
  await page.waitForFunction(() => (window as any).roadmapFixture.heldReads.length > 0);
}

test('same-count application edits refresh skill evidence', async ({ page }) => {
  await installRoadmap(page);
  await expect(page.getByRole('progressbar', { name: 'Độ phù hợp kỹ năng', exact: true })).toHaveAttribute('aria-valuenow', '100');
  await changeApps(page, 'Kubernetes');
  await expect(page.locator('.demand-skill-name')).toContainText('Kubernetes');
  await expect(page.getByRole('progressbar', { name: 'Độ phù hợp kỹ năng', exact: true })).toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByRole('heading', { name: 'Initial synthetic roadmap', exact: true })).toBeVisible();
});

for (const staleFailure of [false, true]) {
  test(`latest read wins over an older ${staleFailure ? 'failure' : 'success'}`, async ({ page }) => {
    await installRoadmap(page);
    await holdRefresh(page);
    await page.evaluate(() => { (window as any).roadmapFixture.roadmap.title = 'Latest read roadmap'; });
    await changeApps(page, 'Kubernetes');
    await expect(page.getByRole('heading', { name: 'Latest read roadmap', exact: true })).toBeVisible();
    await page.evaluate(fail => {
      const read = (window as any).roadmapFixture.heldReads.shift();
      fail ? read.fail() : read.release();
    }, staleFailure);
    await expect(page.getByTitle('Làm mới lộ trình', { exact: true })).toBeEnabled();
    await expect(page.getByRole('heading', { name: 'Latest read roadmap', exact: true })).toBeVisible();
    await expect(page.getByText('Stale read unavailable', { exact: true })).toHaveCount(0);
  });
}

test('an older successful read cannot erase the current read error', async ({ page }) => {
  await installRoadmap(page);
  await holdRefresh(page);
  await page.evaluate(() => { (window as any).roadmapFixture.failReads = true; });
  await changeApps(page, 'Kubernetes');
  await expect(page.getByText('Roadmap read unavailable', { exact: true })).toBeVisible();
  await page.evaluate(() => (window as any).roadmapFixture.heldReads.shift().release());
  await expect(page.getByText('Roadmap read unavailable', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Initial synthetic roadmap', exact: true })).toBeVisible();
  await page.evaluate(() => { (window as any).roadmapFixture.failReads = false; });
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.getByText('Roadmap read unavailable', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).roadmapFixture.generations.length + (window as any).roadmapFixture.statuses.length)).toBe(0);
});

for (const staleFailure of [false, true]) {
  test(`saved milestone survives an in-flight read ${staleFailure ? 'failure' : 'success'}`, async ({ page }) => {
    await installRoadmap(page);
    await holdRefresh(page);
    await page.getByLabel('Trạng thái tuần 1', { exact: true }).selectOption('completed');
    await expect(page.getByLabel('Trạng thái tuần 1', { exact: true })).toHaveValue('completed');
    await page.evaluate(fail => {
      const read = (window as any).roadmapFixture.heldReads.shift();
      fail ? read.fail() : read.release();
    }, staleFailure);
    await expect(page.getByLabel('Trạng thái tuần 1', { exact: true })).toHaveValue('completed');
    await expect(page.getByRole('progressbar', { name: 'Tiến độ hoàn thành kế hoạch', exact: true })).toHaveAttribute('aria-valuenow', '25');
    await expect(page.getByTitle('Làm mới lộ trình', { exact: true })).toBeEnabled();
    await expect(page.getByText('Stale read unavailable', { exact: true })).toHaveCount(0);
  });
}

test('generation accepts the submitted draft and invalidates older reads', async ({ page }) => {
  await installRoadmap(page);
  const modal = await openEditor(page);
  await modal.getByLabel('Vị trí mục tiêu:', { exact: true }).fill('Reviewed platform role');
  await modal.getByLabel(/^Kỹ năng ưu tiên/).fill('Kubernetes');
  await page.evaluate(() => { (window as any).roadmapFixture.holdNextRead = true; });
  await changeApps(page, 'Kubernetes');
  await page.waitForFunction(() => (window as any).roadmapFixture.heldReads.length > 0);
  await expect(modal.getByLabel('Vị trí mục tiêu:', { exact: true })).toHaveValue('Reviewed platform role');
  await modal.getByRole('button', { name: 'Tạo lộ trình ngay', exact: true }).click();
  await expect(modal).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Saved synthetic generation', exact: true })).toBeVisible();
  await page.evaluate(() => (window as any).roadmapFixture.heldReads.shift().release());
  await expect(page.getByRole('heading', { name: 'Saved synthetic generation', exact: true })).toBeVisible();
  await expect(page.locator('.target-role-sub')).toContainText('Reviewed platform role');
  await expect(page.getByTitle('Làm mới lộ trình', { exact: true })).toBeEnabled();
});

test('all roadmap writes serialize before accepting another status update', async ({ page }) => {
  await installRoadmap(page);
  await page.evaluate(() => { (window as any).roadmapFixture.holdWrites = true; });
  await page.getByLabel('Trạng thái tuần 1', { exact: true }).selectOption('completed');
  await page.waitForFunction(() => Boolean((window as any).roadmapFixture.write));
  for (const week of [1, 2, 3, 4]) await expect(page.getByLabel(`Trạng thái tuần ${week}`, { exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Tạo lại kế hoạch', exact: true })).toBeDisabled();
  await page.evaluate(() => {
    const second = document.querySelectorAll<HTMLSelectElement>('.milestone-status-controls select')[1];
    second.value = 'completed';
    second.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(await page.evaluate(() => (window as any).roadmapFixture.statuses.length)).toBe(1);
  await page.evaluate(() => { const state = (window as any).roadmapFixture; state.holdWrites = false; state.write.release(); });
  await expect(page.getByLabel('Trạng thái tuần 2', { exact: true })).toBeEnabled();
  await page.getByLabel('Trạng thái tuần 2', { exact: true }).selectOption('completed');
  await expect(page.getByLabel('Trạng thái tuần 1', { exact: true })).toHaveValue('completed');
  await expect(page.getByRole('progressbar', { name: 'Tiến độ hoàn thành kế hoạch', exact: true })).toHaveAttribute('aria-valuenow', '50');
});

test('dirty close and route navigation require an explicit discard', async ({ page }) => {
  await installRoadmap(page);
  let modal = await openEditor(page);
  await modal.getByLabel('Vị trí mục tiêu:', { exact: true }).fill('Unsaved roadmap role');
  await modal.getByLabel(/^Kỹ năng ưu tiên/).fill('Kubernetes');
  page.once('dialog', dialog => dialog.dismiss());
  await page.keyboard.press('Escape');
  await expect(modal.getByLabel('Vị trí mục tiêu:', { exact: true })).toHaveValue('Unsaved roadmap role');
  page.once('dialog', dialog => dialog.dismiss());
  await modal.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(modal).toBeVisible();
  page.once('dialog', dialog => dialog.dismiss());
  await page.evaluate(() => { location.hash = 'analytics'; });
  await expect(page).toHaveURL(/#analytics\/skills$/);
  await expect(modal.getByLabel(/^Kỹ năng ưu tiên/)).toHaveValue('Kubernetes');
  page.once('dialog', dialog => dialog.accept());
  await modal.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(modal).toHaveCount(0);
  modal = await openEditor(page);
  await expect(modal.getByLabel('Vị trí mục tiêu:', { exact: true })).toHaveValue('React Engineer');
  await expect(modal.getByLabel(/^Kỹ năng ưu tiên/)).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
});

test('busy generation locks navigation, prevents duplicate submission and retains a failed draft', async ({ page }) => {
  await installRoadmap(page);
  const modal = await openEditor(page);
  await modal.getByLabel('Vị trí mục tiêu:', { exact: true }).fill('Protected generation role');
  await modal.getByLabel(/^Kỹ năng ưu tiên/).fill('Kubernetes');
  await page.evaluate(() => {
    (window as any).roadmapFixture.holdWrites = true;
    const form = document.querySelector<HTMLFormElement>('.generate-roadmap-form')!;
    form.requestSubmit();
    form.requestSubmit();
  });
  await page.waitForFunction(() => Boolean((window as any).roadmapFixture.write));
  expect(await page.evaluate(() => (window as any).roadmapFixture.generations.length)).toBe(1);
  await expect(modal.getByLabel('Vị trí mục tiêu:', { exact: true })).toBeDisabled();
  await expect(modal.getByLabel(/^Kỹ năng ưu tiên/)).toBeDisabled();
  await expect(modal.getByRole('button', { name: 'Đóng', exact: true })).toBeDisabled();
  await expect(modal.getByRole('button', { name: 'Hủy', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.mouse.click(1, 1);
  await page.evaluate(() => { location.hash = 'analytics'; });
  await expect(page).toHaveURL(/#analytics\/skills$/);
  await expect(modal).toBeVisible();
  await page.evaluate(() => (window as any).roadmapFixture.write.fail());
  await expect(modal.getByRole('alert')).toContainText('Roadmap write unavailable');
  await expect(modal.getByLabel('Vị trí mục tiêu:', { exact: true })).toHaveValue('Protected generation role');
  await page.evaluate(() => { (window as any).roadmapFixture.failReads = true; });
  await changeApps(page, 'Kubernetes');
  await expect(page.getByText('Roadmap read unavailable', { exact: true })).toBeVisible();
  await expect(modal.getByRole('alert')).toContainText('Roadmap write unavailable');
  await expect(modal.getByLabel(/^Kỹ năng ưu tiên/)).toHaveValue('Kubernetes');
  await page.evaluate(() => { const state = (window as any).roadmapFixture; state.holdWrites = false; state.failReads = false; });
  await modal.getByRole('button', { name: 'Tạo lộ trình ngay', exact: true }).click();
  await expect(modal).toHaveCount(0);
  const payloads = await page.evaluate(() => (window as any).roadmapFixture.generations);
  expect(payloads).toEqual([{ targetRole: 'Protected generation role', focusSkills: ['Kubernetes'] }, { targetRole: 'Protected generation role', focusSkills: ['Kubernetes'] }]);
});

test('failed writes preserve valid in-flight reads', async ({ page }) => {
  await installRoadmap(page);
  await page.evaluate(() => { const state = (window as any).roadmapFixture; state.roadmap.title = 'Valid outstanding read'; state.failWrites = true; });
  await holdRefresh(page);
  await page.getByLabel('Trạng thái tuần 1', { exact: true }).selectOption('completed');
  await expect(page.locator('.toast')).toContainText('Roadmap write unavailable');
  await page.evaluate(() => (window as any).roadmapFixture.heldReads.shift().release());
  await expect(page.getByRole('heading', { name: 'Valid outstanding read', exact: true })).toBeVisible();
  await expect(page.getByLabel('Trạng thái tuần 1', { exact: true })).toHaveValue('pending');
});

test('unmounted reads cannot affect remounted skills or the legacy route', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await installRoadmap(page);
  await holdRefresh(page);
  await page.evaluate(() => { location.hash = 'analytics'; });
  await expect(page).toHaveURL(/#analytics$/);
  await page.evaluate(() => { (window as any).roadmapFixture.roadmap.title = 'Remounted roadmap'; location.hash = 'roadmap'; });
  await expect(page.getByRole('heading', { name: 'Remounted roadmap', exact: true })).toBeVisible();
  await page.evaluate(() => (window as any).roadmapFixture.heldReads.shift().release());
  await expect(page).toHaveURL(/#roadmap$/);
  await expect(page.getByRole('heading', { name: 'Remounted roadmap', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Nội dung phân tích', exact: true }).getByRole('link', { name: 'Kế hoạch kỹ năng', exact: true })).toHaveAttribute('aria-current', 'page');
  expect(errors).toEqual([]);
});


test('initial roadmap read error retries through loading without generating or changing milestones', async ({ page }) => {
  await installRoadmap(page, { failInitialRead: true });
  await expect(page.getByText('Roadmap read unavailable', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chưa đủ dữ liệu để lập kế hoạch', exact: true })).toHaveCount(0);
  await expect(page.locator('.milestone-card')).toHaveCount(0);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  const reads = await page.evaluate(() => (window as any).roadmapFixture.reads);
  await page.evaluate(() => {
    const state = (window as any).roadmapFixture;
    state.failReads = false;
    state.holdNextRead = true;
    state.roadmap.title = 'Recovered initial roadmap';
  });
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await page.waitForFunction(() => (window as any).roadmapFixture.heldReads.length === 1);
  await expect(page.getByText('Đang đối chiếu từ khóa kỹ năng…', { exact: true })).toBeVisible();
  await expect(page.getByText('Roadmap read unavailable', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Chưa đủ dữ liệu để lập kế hoạch', exact: true })).toHaveCount(0);
  await expect(page.locator('.milestone-card')).toHaveCount(0);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tạo lại kế hoạch', exact: true })).toBeDisabled();
  await expect(page.getByTitle('Làm mới lộ trình', { exact: true })).toBeDisabled();
  await page.evaluate(() => (window as any).roadmapFixture.heldReads.shift().release());
  await expect(page.getByRole('heading', { name: 'Recovered initial roadmap', exact: true })).toBeVisible();
  await expect(page.locator('.target-role-sub')).toContainText('React Engineer');
  await expect(page.locator('.milestone-card')).toHaveCount(4);
  await expect(page.getByLabel('Trạng thái tuần 1', { exact: true })).toHaveValue('pending');
  await expect(page.getByRole('progressbar', { name: 'Độ phù hợp kỹ năng', exact: true })).toHaveAttribute('aria-valuenow', '100');
  await expect(page.getByTitle('Làm mới lộ trình', { exact: true })).toBeEnabled();
  await expect(page.getByText('Roadmap read unavailable', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).roadmapFixture.reads)).toBeGreaterThan(reads);
  expect(await page.evaluate(() => ({ generations: (window as any).roadmapFixture.generations, statuses: (window as any).roadmapFixture.statuses }))).toEqual({ generations: [], statuses: [] });
});
