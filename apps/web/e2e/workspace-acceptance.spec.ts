import { test, expect, type Page } from '@playwright/test';

async function start(page: Page) {
  await page.route('**/api/pro/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false }) }));
  await page.goto('/#dashboard');
  await expect(page.locator('main h1')).toBeVisible();
}

async function seed(page: Page) {
  await start(page);
  await page.evaluate(async () => {
    const data = await import('/src/data.ts');
    const base = (await data.repository.list())[0];
    localStorage.setItem('jobtrack.design.v1', JSON.stringify([
      { ...base, id: 'supp-app', company: 'Synthetic acceptance', position: 'Reviewed engineer', status: 'Offer', jobDescription: 'React experience entered for this synthetic acceptance check.', interviews: [] },
      { ...base, id: 'other-app', company: 'Other synthetic company', interviews: [] },
    ]));
    localStorage.setItem('jobtrack.resumes.v1', JSON.stringify([{ id: 'supp-cv', name: 'Reviewed synthetic CV', summary: 'Manually entered support experience.', experiences: [], skillGroups: [], isMaster: true, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }]));
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  });
}

for (const width of [390, 1440]) {
  for (const tool of ['company', 'contacts', 'offer', 'tailor', 'follow-up']) {
    test(`${tool} contextual history, focus and scroll at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await seed(page);
      await page.evaluate(() => { location.hash = 'application/supp-app/interviews'; });
      const menu = page.locator('.detail-tools');
      await expect(menu).toBeVisible();
      if (tool !== 'offer' && !await menu.evaluate(element => (element as HTMLDetailsElement).open)) await menu.locator('summary').click();
      const trigger = page.locator(`#tool-${tool}-supp-app`);
      await trigger.scrollIntoViewIfNeeded();
      const scroll = await page.evaluate(() => scrollY);
      await trigger.click();
      await expect(page.locator('.feature-route-header h1')).toBeVisible();
      const workspace = page.url();
      await page.goBack();
      await expect(page).toHaveURL(/#application\/supp-app\/interviews$/);
      await expect(trigger).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(scroll, 0);
      await page.goForward();
      await expect(page).toHaveURL(workspace);
      await expect(page.locator('.feature-route-header h1')).toBeVisible();
      await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
      await expect(page).toHaveURL(/#application\/supp-app\/interviews$/);
      await expect(trigger).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(scroll, 0);
    });
  }

  test(`Settings and legacy dossier history and returned page focus at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await start(page);
    await page.evaluate(() => { location.hash = 'settings'; });
    await page.locator('a[href="#settings/appearance"]').click();
    await expect(page).toHaveURL(/#settings\/appearance$/);
    await page.goBack();
    await expect(page).toHaveURL(/#settings$/);
    await expect(page.locator('main')).toBeFocused();
    await page.goForward();
    await expect(page).toHaveURL(/#settings\/appearance$/);
    await page.reload();
    await expect(page.locator('a[href="#settings/appearance"]')).toHaveAttribute('aria-current', 'page');
    await page.evaluate(() => { location.hash = 'settings/data'; });
    await page.getByRole('link', { name: 'Liên kết chia sẻ cũ', exact: true }).click();
    await expect(page).toHaveURL(/#f\/dossier$/);
    await page.goBack();
    await expect(page).toHaveURL(/#settings\/data$/);
    await expect(page.locator('main')).toBeFocused();
    await page.goForward();
    await expect(page).toHaveURL(/#f\/dossier$/);
    await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page).toHaveURL(/#settings\/data$/);
    await expect(page.locator('main')).toBeFocused();
  });
}

test('Company displays a scoped forbidden read and successfully retries the original company', async ({ page }) => {
  await start(page);
  await page.evaluate(async () => {
    const { companyRepository } = await import('/src/data.ts');
    const { ApiError } = await import('/src/transport.ts');
    const original = companyRepository.get.bind(companyRepository);
    (window as any).denyCompanyRead = true;
    companyRepository.get = async (...args) => {
      if ((window as any).denyCompanyRead) throw new ApiError('Synthetic forbidden company read', 403);
      return original(...args);
    };
    location.hash = 'f/company?appId=demo-0';
  });
  await expect(page.getByRole('alert')).toContainText('Synthetic forbidden company read');
  await page.evaluate(() => { (window as any).denyCompanyRead = false; });
  await page.getByRole('button', { name: 'Thử tải lại công ty', exact: true }).click();
  await expect(page.locator('.company-profile-name')).toHaveText('FPT Software');
  await expect(page.getByRole('alert').filter({ hasText: 'Synthetic forbidden company read' })).toHaveCount(0);
});

for (const tool of ['company', 'contacts', 'tailor', 'follow-up']) {
  test(`${tool} removed contextual application never falls back to another record`, async ({ page }) => {
    await seed(page);
    await page.evaluate(tool => { location.hash = `f/${tool}?appId=supp-app`; }, tool);
    if (tool === 'company' || tool === 'contacts') await expect(page.locator('.workspace-context')).toContainText('Synthetic acceptance');
    if (tool === 'tailor') {
      await page.getByLabel('CV nguồn', { exact: true }).selectOption('supp-cv');
      await expect(page.getByRole('button', { name: 'Phân tích và xem trước', exact: true })).toBeEnabled();
    }
    if (tool === 'follow-up') {
      await expect(page.getByRole('button', { name: 'Điền mẫu thư', exact: true })).toBeEnabled();
      await page.getByLabel('Tiêu đề thư', { exact: true }).fill('Protected original draft');
    }
    await page.evaluate(() => {
      const apps = JSON.parse(localStorage.getItem('jobtrack.design.v1')!);
      localStorage.setItem('jobtrack.design.v1', JSON.stringify(apps.filter((app: any) => app.id !== 'supp-app')));
      window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
    });
    if (tool === 'company' || tool === 'contacts') {
      await expect(page.getByRole('heading', { name: 'Không tìm thấy hồ sơ ứng tuyển', exact: true })).toBeVisible();
      await expect(page.locator('.workspace-context')).toHaveCount(0);
    } else if (tool === 'tailor') {
      await expect(page.locator('.context-notice[role="alert"]')).toContainText('Hồ sơ hoặc JD nguồn đã thay đổi');
      await expect(page.getByRole('button', { name: 'Phân tích và xem trước', exact: true })).toBeDisabled();
      await expect(page.getByLabel('CV nguồn', { exact: true })).toHaveValue('supp-cv');
    } else {
      await expect(page.locator('.context-notice[role="alert"]')).toContainText('Hồ sơ đã thay đổi');
      await expect(page.getByRole('button', { name: 'Điền mẫu thư', exact: true })).toBeDisabled();
      await expect(page.getByLabel('Tiêu đề thư', { exact: true })).toHaveValue('Protected original draft');
    }
    await expect(page.getByText('Other synthetic company', { exact: true })).toHaveCount(0);
  });
}

test('a synthetic transport 401 preserves the mounted Coach draft', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { location.hash = 'interviews'; });
  await page.locator('.agenda-card').filter({ hasText: 'Trao đổi với HR' }).locator('.agenda-mock-btn').click();
  const answer = page.getByLabel('Thực hành trả lời của bạn:', { exact: true });
  await answer.fill('Synthetic draft retained after verified transport expiry.');
  await page.route('**/api/synthetic-session-denied', route => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }));
  const status = await page.evaluate(async () => {
    const { request } = await import('/src/transport.ts');
    try { await request('/synthetic-session-denied'); return 200; } catch (error) { return (error as any).status; }
  });
  expect(status).toBe(401);
  await expect(page.getByRole('dialog', { name: 'Xác thực lại phiên làm việc', exact: true })).toBeVisible();
  await expect(answer).toHaveValue('Synthetic draft retained after verified transport expiry.');
});

test('public dossier reload and history preserve an explicitly shared synthetic profile', async ({ page }) => {
  await start(page);
  const token = await page.evaluate(async () => {
    const { portfolioRepository } = await import('/src/data.ts');
    await portfolioRepository.updatePortfolio({ isPublic: true, displaySettings: { anonymizeCandidateName: false } });
    return (await portfolioRepository.generateToken()).token;
  });
  await page.evaluate(value => { location.hash = `dossier/${value}`; }, token);
  await expect(page.locator('.public-dossier-card')).toBeVisible();
  const name = await page.locator('.public-dossier-card h1').innerText();
  await page.reload();
  await expect(page.locator('.public-dossier-card h1')).toHaveText(name);
  await page.goBack();
  await expect(page).toHaveURL(/#dashboard$/);
  await page.goForward();
  await expect(page.locator('.public-dossier-card h1')).toHaveText(name);
});

test('public dossier ignores a late token result and recovers from an unavailable token by navigation', async ({ page }) => {
  await start(page);
  await page.evaluate(async () => {
    const { portfolioRepository } = await import('/src/data.ts');
    portfolioRepository.getPublicDossier = async token => {
      const profile = { candidateName: token, slug: token, title: 'Synthetic public evidence', bio: '', location: '', targetRoles: [], topSkills: [], salaryExpectation: null } as any;
      if (token === 'missing') return null;
      if (token === 'late-A') return new Promise(resolve => { (window as any).releasePublicA = () => resolve(profile); });
      return profile;
    };
    location.hash = 'dossier/late-A';
  });
  await page.waitForFunction(() => typeof (window as any).releasePublicA === 'function');
  await page.evaluate(() => { location.hash = 'dossier/latest-B'; });
  await expect(page.locator('.public-dossier-card h1')).toHaveText('latest-B');
  await page.evaluate(() => (window as any).releasePublicA());
  await expect(page.locator('.public-dossier-card h1')).toHaveText('latest-B');
  await page.evaluate(() => { location.hash = 'dossier/missing'; });
  await expect(page.getByRole('heading', { name: 'Không mở được hồ sơ', exact: true })).toBeVisible();
  await expect(page.locator('.public-dossier-card')).toHaveCount(0);
  await page.evaluate(() => { location.hash = 'dossier/latest-B'; });
  await expect(page.locator('.public-dossier-card h1')).toHaveText('latest-B');
});


const deniedReadCases = [
  { key: 'Coach', repository: 'aiRepository', method: 'getInterviewPrep', hash: 'f/coach?appId=supp-app&scope=application', retry: 'Thử lại', mutations: [['aiRepository', 'evaluateInterviewAnswer'], ['interviewsRepository', 'updateInterview']] },
  { key: 'Tailor', repository: 'resumeRepository', method: 'list', hash: 'f/tailor?appId=supp-app&resumeId=supp-cv', retry: 'Thử tải lại thư viện', mutations: [['resumeRepository', 'tailor'], ['resumeRepository', 'create']] },
  { key: 'Follow-up', repository: 'followUpRepository', method: 'getFollowUps', hash: 'f/follow-up?appId=supp-app&panel=draft', retry: 'Tải lại lịch sử', mutations: [['followUpRepository', 'generateDraft'], ['followUpRepository', 'createLog']] },
  { key: 'Contacts', repository: 'contactRepository', method: 'list', hash: 'f/contacts?appId=supp-app', retry: 'Thử tải lại', mutations: [['contactRepository', 'create'], ['contactRepository', 'update'], ['contactRepository', 'delete'], ['contactRepository', 'addInteraction']] },
  { key: 'legacy Dossier', repository: 'portfolioRepository', method: 'getPortfolio', hash: 'f/dossier', retry: 'Thử tải lại', mutations: [['portfolioRepository', 'generateToken'], ['portfolioRepository', 'updatePortfolio'], ['portfolioRepository', 'revokeToken']] },
];

for (const scenario of deniedReadCases) {
  test(scenario.key + ' rejects a scoped forbidden read and retries without mutations or fallback', async ({ page }) => {
    await seed(page);
    const message = 'Synthetic forbidden ' + scenario.key + ' read';
    await page.evaluate(async ({ scenario, message }) => {
      const data: any = await import('/src/data.ts');
      const { ApiError } = await import('/src/transport.ts');
      const state = window as any;
      state.acceptanceDenied = true; state.acceptanceReadArgs = []; state.acceptanceReadSuccess = 0; state.acceptanceMutations = 0;
      const target = data[scenario.repository];
      const original = target[scenario.method].bind(target);
      target[scenario.method] = async (...args: any[]) => {
        state.acceptanceReadArgs.push(args);
        if (state.acceptanceDenied) throw new ApiError(message, 403);
        const result = await original(...args); state.acceptanceReadSuccess += 1; return result;
      };
      for (const [repository, method] of scenario.mutations) {
        if (typeof data[repository][method] !== 'function') throw new Error('Missing mutation sentinel ' + repository + '.' + method);
        data[repository][method] = async () => { state.acceptanceMutations += 1; throw new Error('Unexpected mutation during read retry'); };
      }
      location.hash = scenario.hash;
    }, { scenario, message });
    const error = page.locator('.feature-route').getByRole('alert').filter({ hasText: message });
    await expect(error).toBeVisible();
    await expect(page.getByText('Other synthetic company', { exact: true })).toHaveCount(0);
    if (scenario.key === 'Coach') await expect(page.locator('#candidate-answer-input')).toHaveCount(0);
    if (scenario.key === 'Contacts') await expect(page.locator('.crm-contact-card')).toHaveCount(0);
    if (scenario.key === 'legacy Dossier') {
      await expect(page.locator('.legacy-sharing-url')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Sao chép liên kết cũ', exact: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Hủy liên kết chia sẻ', exact: true })).toHaveCount(0);
    }
    if (scenario.key === 'Tailor') {
      await expect(page.getByLabel('CV nguồn', { exact: true })).toHaveValue('supp-cv');
      await expect(page.getByRole('button', { name: 'Phân tích và xem trước', exact: true })).toBeDisabled();
    }
    if (scenario.key === 'Follow-up') await page.getByLabel('Tiêu đề thư', { exact: true }).fill('Protected forbidden-read draft');
    const failedReads = await page.evaluate(() => { const state = window as any; state.acceptanceDenied = false; return state.acceptanceReadArgs.length; });
    if (scenario.key === 'Follow-up') await page.getByRole('button', { name: 'Nhật ký liên hệ', exact: true }).click();
    const retryRegion = scenario.key === 'Follow-up' ? page.locator('.feature-route') : error;
    await retryRegion.getByRole('button', { name: scenario.retry, exact: true }).click();
    await page.waitForFunction(() => (window as any).acceptanceReadSuccess > 0);
    await expect(error).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => (window as any).acceptanceReadArgs.length)).toBe(failedReads + 1);
    expect(await page.evaluate(() => (window as any).acceptanceMutations)).toBe(0);
    if (scenario.key === 'Coach') {
      await expect(page.locator('#candidate-answer-input')).toBeVisible();
      expect(await page.evaluate(() => (window as any).acceptanceReadArgs.at(-1)[0].company)).toBe('Synthetic acceptance');
    }
    if (scenario.key === 'Tailor') {
      await expect(page.getByLabel('CV nguồn', { exact: true })).toHaveValue('supp-cv');
      await expect(page.getByRole('button', { name: 'Phân tích và xem trước', exact: true })).toBeEnabled();
    }
    if (scenario.key === 'Follow-up') {
      await page.getByRole('button', { name: 'Soạn thư', exact: true }).click();
      await expect(page.getByLabel('Tiêu đề thư', { exact: true })).toHaveValue('Protected forbidden-read draft');
      expect(await page.evaluate(() => (window as any).acceptanceReadArgs.at(-1)[0])).toBe('supp-app');
    }
  });
}

test('Offer forbidden evaluation retains exact inputs and retries the same application explicitly', async ({ page }) => {
  await seed(page);
  await page.evaluate(async () => {
    const { aiRepository } = await import('/src/data.ts');
    const { ApiError } = await import('/src/transport.ts');
    const original = aiRepository.evaluateOffer.bind(aiRepository);
    const state = window as any; state.deniedOffer = true; state.offerPermissionInputs = []; state.offerPermissionSuccess = 0;
    aiRepository.evaluateOffer = async input => {
      state.offerPermissionInputs.push(structuredClone(input));
      if (state.deniedOffer) throw new ApiError('Synthetic forbidden Offer evaluation', 403);
      const result = await original(input); state.offerPermissionSuccess += 1; return result;
    };
    location.hash = 'f/offer?appId=supp-app&panel=breakdown';
  });
  await page.getByLabel('Đơn vị tiền tệ', { exact: true }).selectOption('USD');
  await page.getByLabel('Lương cơ bản tháng (gross)', { exact: true }).fill('1200.5');
  await page.getByRole('button', { name: 'Tính thu nhập', exact: true }).click();
  const error = page.locator('.offer-notice[role="alert"]');
  await expect(error).toContainText('Synthetic forbidden Offer evaluation');
  await expect(page.getByLabel('Đơn vị tiền tệ', { exact: true })).toHaveValue('USD');
  await expect(page.getByLabel('Lương cơ bản tháng (gross)', { exact: true })).toHaveValue('1200.5');
  const input = await page.evaluate(() => structuredClone((window as any).offerPermissionInputs[0]));
  expect(input.applicationId).toBe('supp-app'); expect(input.company).toBe('Synthetic acceptance');
  await page.evaluate(() => { (window as any).deniedOffer = false; });
  await error.getByRole('button', { name: 'Thử lại thao tác', exact: true }).click();
  await page.waitForFunction(() => (window as any).offerPermissionSuccess === 1);
  await expect(error).toHaveCount(0);
  await expect(page.getByLabel('Lương cơ bản tháng (gross)', { exact: true })).toHaveValue('1200.5');
  expect(await page.evaluate(() => (window as any).offerPermissionInputs)).toEqual([input, input]);
});

test('Settings account export rejects forbidden access without a download and allows explicit retry', async ({ page }) => {
  await seed(page);
  let downloads = 0; page.on('download', () => { downloads += 1; });
  await page.evaluate(async () => {
    const { repository } = await import('/src/data.ts');
    const { ApiError } = await import('/src/transport.ts');
    const state = window as any; state.deniedExport = true; state.exportPermissionCalls = 0;
    repository.exportAllData = async () => {
      state.exportPermissionCalls += 1;
      if (state.deniedExport) throw new ApiError('Synthetic forbidden account export', 403);
      return new Blob([JSON.stringify({ applications: [{ id: 'owned-synthetic-export' }] })], { type: 'application/json' });
    };
    location.hash = 'settings/data?appId=missing';
  });
  const button = page.getByRole('button', { name: 'Xuất JSON đầy đủ', exact: true });
  await expect(page.getByRole('heading', { name: 'Xuất dữ liệu', exact: true })).toBeVisible();
  await button.click();
  await expect(page.getByRole('alert').filter({ hasText: 'Synthetic forbidden account export' })).toBeVisible();
  await expect(button).toBeEnabled(); expect(downloads).toBe(0);
  expect(await page.evaluate(() => (window as any).exportPermissionCalls)).toBe(1);
  await page.evaluate(() => { (window as any).deniedExport = false; });
  const downloaded = page.waitForEvent('download'); await button.click();
  expect((await downloaded).suggestedFilename()).toMatch(/^jobtrack-export-\d{4}-\d{2}-\d{2}\.json$/);
  expect(downloads).toBe(1); expect(await page.evaluate(() => (window as any).exportPermissionCalls)).toBe(2);
  await expect(button).toBeEnabled(); await expect(page).toHaveURL(/#settings\/data\?appId=missing$/);
});

test('public Dossier forbidden read reveals no profile and reload retries the same valid capability', async ({ page }) => {
  await start(page);
  const shared = await page.evaluate(async () => {
    const { portfolioRepository } = await import('/src/data.ts');
    const { ApiError } = await import('/src/transport.ts');
    await portfolioRepository.updatePortfolio({ isPublic: true, displaySettings: { anonymizeCandidateName: false } });
    const { token } = await portfolioRepository.generateToken();
    const profile = await portfolioRepository.getPublicDossier(token);
    portfolioRepository.getPublicDossier = async () => { throw new ApiError('Synthetic forbidden public capability', 403); };
    location.hash = 'dossier/' + token; return { token, name: profile!.candidateName };
  });
  await expect(page.getByRole('heading', { name: 'Không mở được hồ sơ', exact: true })).toBeVisible();
  await expect(page.getByText('Synthetic forbidden public capability', { exact: true })).toBeVisible();
  await expect(page.locator('.public-dossier-card')).toHaveCount(0);
  await expect(page.getByText(shared.name, { exact: true })).toHaveCount(0);
  await page.reload(); await expect(page.locator('.public-dossier-card h1')).toHaveText(shared.name);
  expect(page.url().endsWith('#dossier/' + shared.token)).toBe(true);
  await expect(page.getByRole('heading', { name: 'Không mở được hồ sơ', exact: true })).toHaveCount(0);
});

test('Coach removes an unavailable contextual application without selecting another record', async ({ page }) => {
  await seed(page); await page.evaluate(() => { location.hash = 'f/coach?appId=supp-app&scope=application'; });
  await expect(page.locator('#candidate-answer-input')).toBeVisible();
  await page.evaluate(() => {
    const apps = JSON.parse(localStorage.getItem('jobtrack.design.v1')!);
    localStorage.setItem('jobtrack.design.v1', JSON.stringify(apps.filter((app: any) => app.id !== 'supp-app')));
    window.dispatchEvent(new StorageEvent('storage', { key: 'jobtrack.design.v1' }));
  });
  await expect(page.getByRole('heading', { name: 'Không tìm thấy vòng phỏng vấn', exact: true })).toBeVisible();
  await expect(page.locator('#candidate-answer-input')).toHaveCount(0);
  await expect(page.getByText('Other synthetic company', { exact: true })).toHaveCount(0);
});

test('Contacts missing contextual application never requests or substitutes the owned directory', async ({ page }) => {
  await seed(page);
  await page.evaluate(async () => {
    const { contactRepository } = await import('/src/data.ts'); (window as any).missingContactsReads = 0;
    contactRepository.list = async () => { (window as any).missingContactsReads += 1; throw new Error('Unexpected missing-context directory read'); };
    location.hash = 'f/contacts?appId=missing';
  });
  await expect(page.getByRole('heading', { name: 'Không tìm thấy hồ sơ ứng tuyển', exact: true })).toBeVisible();
  await expect(page.locator('.crm-contact-card')).toHaveCount(0);
  await expect(page.getByText('Other synthetic company', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).missingContactsReads)).toBe(0);
});
