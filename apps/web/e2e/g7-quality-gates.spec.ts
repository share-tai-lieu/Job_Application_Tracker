import { resolveIncompleteContrast } from './support/contrast';
import { injectAxe } from './support/axe';
import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const contrastBaseline = JSON.parse(readFileSync(new URL('./fixtures/contrast-baseline.json', import.meta.url), 'utf8')) as { reports: { width: number; name: string; nodes: { target: string[]; summary: string }[] }[] };
const routes = ['dashboard', 'applications', 'interviews', 'analytics', 'analytics/skills', 'settings', 'account', 'f/resume', 'f/resumeOptimizer', 'f/simulation', 'f/dossier', 'f/contacts', 'f/email', 'f/decision', 'f/company', 'f/trash', 'f/pro'];

async function audit(page: Page, name: string, width: number) {
  await page.locator('main h1').waitFor();
  await page.waitForLoadState('networkidle');
  if (name.startsWith('f/')) await page.locator('.feature-content').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await injectAxe(page);
  const result = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: unknown, options: unknown) => Promise<any> } }).axe;
    const results = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    const rgba = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data).map((v, i) => i === 3 ? v / 255 : v);
    };
    const composite = (front: number[], back: number[]) => front.slice(0, 3).map((c, i) => c * front[3] + back[i] * (1 - front[3])).concat(1);
    const luminance = (color: number[]) => color.slice(0, 3).map(c => c / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((total, c, i) => total + c * [0.2126, 0.7152, 0.0722][i], 0);
    const manualContrast = results.incomplete.filter((v: any) => v.id === 'color-contrast').flatMap((v: any) => v.nodes.map((node: any) => {
      const element = document.querySelector(node.target[0]);
      if (!element) return { target: node.target, ratio: null };
      const parents = [];
      for (let current: Element | null = element; current; current = current.parentElement) parents.unshift(current);
      let backgrounds = [[255, 255, 255, 1]];
      for (const parent of parents) {
        const style = getComputedStyle(parent);
        backgrounds = backgrounds.map(bg => composite(rgba(style.backgroundColor), bg));
        const stops = style.backgroundImage.match(/(?:rgba?|oklch|oklab|color)\([^)]*\)|#[\da-f]{3,8}/gi);
        if (stops) backgrounds = backgrounds.flatMap(bg => stops.map(stop => composite(rgba(stop), bg)));
      }
      const placeholder = element.matches('input, textarea') && !(element as HTMLInputElement).value && element.hasAttribute('placeholder');
      const color = getComputedStyle(element, placeholder ? '::placeholder' : null).color;
      const foreground = rgba(color);
      const ratios = backgrounds.map(bg => {
        const a = luminance(composite(foreground, bg));
        const b = luminance(bg);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
      return { target: node.target, foreground: color, ratio: Math.min(...ratios) };
    }));
    return {
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      manualContrast,
      axeIncomplete: results.incomplete,
      violations: results.violations.map((v: any) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n: any) => ({ target: n.target, summary: n.failureSummary, html: n.html })) })),
      incomplete: results.incomplete.filter((v: any) => v.id === 'color-contrast').map((v: any) => ({ id: v.id, nodes: v.nodes.map((n: any) => ({ target: n.target, summary: n.failureSummary })) }))
    };
  });
  const originalNodes = contrastBaseline.reports.find(report => report.width === width && report.name === name.replaceAll('/', '-'))?.nodes || [];
  const currentNodes = result.incomplete.flatMap((rule: any) => rule.nodes);
  const nodes = Array.from(new Map([...originalNodes, ...currentNodes].map(node => [JSON.stringify(node.target), node])).values());
  const contrastClosure = await resolveIncompleteContrast(page, nodes);
  const audited = { ...result, contrastClosure };
  const output = resolve(process.env.JOBTRACK_G7_SNAPSHOT_DIR || 'snapshots/g7', `${width}`);
  mkdirSync(output, { recursive: true });
  const filename = name.replaceAll('/', '-');
  await page.screenshot({ path: resolve(output, `${filename}.png`), fullPage: true, animations: 'disabled' });
  writeFileSync(resolve(output, `${filename}.json`), JSON.stringify(audited, null, 2));
  expect(result.axeIncomplete.filter((rule: any) => rule.id !== 'color-contrast'), name + ' manual review rules').toEqual([]);
  return { name, ...audited };
}

for (const width of [390, 768, 1440]) {
  test(`G7 responsive and accessibility at ${width}`, async ({ page }) => {
    test.setTimeout(240000);
    await page.setViewportSize({ width, height: 900 });
    const results = [];
    for (const route of routes) {
      if (route === 'f/dossier') {
        await page.evaluate(async () => {
          const { portfolioRepository } = await import('/src/data.ts');
          await portfolioRepository.generateToken();
        });
      }
      await page.goto(`/#${route}`);
      results.push(await audit(page, route, width));
      if (route === 'applications') {
        await expect(page.getByRole('group', { name: 'Lọc theo thẻ tag', exact: true })).toBeVisible();
        await expect(page.getByRole('group', { name: 'Kiểu hiển thị', exact: true })).toBeVisible();
      }
      if (route === 'f/resume' && width === 390) {
        const name = page.locator('.variant-name');
        await expect(name).toHaveCount(1);
        expect((await name.boundingBox())!.width).toBeGreaterThan(180);
      }
      if (route === 'f/resumeOptimizer' && width === 390) {
        await expect(page.locator('.resume-optimizer-footer')).toHaveCount(0);
        const buttons = await page.locator('.optimizer-action-row button').evaluateAll(elements => elements.map(element => ({ left: element.getBoundingClientRect().left, right: element.getBoundingClientRect().right })));
        expect(buttons).toHaveLength(1);
        expect(buttons.every(button => button.left >= 0 && button.right <= 390)).toBe(true);
      }
      if (route === 'f/dossier' && width === 390) {
        const link = await page.locator('.legacy-sharing-url').boundingBox();
        expect(link).not.toBeNull();
        expect(link!.x + link!.width).toBeLessThanOrEqual(390);
      }
    }
    await page.goto('/#applications');
    await page.getByRole('button', { name: 'Pipeline', exact: true }).click();
    results.push(await audit(page, 'kanban', width));
    if (width === 390) {
      const cards = await page.locator('.applications-workspace .pipeline-card').evaluateAll(elements => elements.map(element => {
        const bounds = (selector: string) => element.querySelector(selector)!.getBoundingClientRect();
        const header = bounds('.kanban-card-heading'), title = bounds('.kanban-open'), tools = bounds('.kanban-card-tools');
        const card = element.getBoundingClientRect(), style = getComputedStyle(element);
        return { headerBottom: header.bottom, titleTop: title.top, titleBottom: title.bottom, toolsTop: tools.top, headerWidth: header.width, toolsWidth: tools.width, contentWidth: card.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth) };
      }));
      expect(cards).toHaveLength(12);
      for (const card of cards) {
        expect(card.headerBottom).toBeLessThanOrEqual(card.titleTop + 1);
        expect(card.titleBottom).toBeLessThanOrEqual(card.toolsTop + 1);
        expect(card.headerWidth).toBeGreaterThanOrEqual(card.contentWidth - 1);
        expect(card.toolsWidth).toBeGreaterThanOrEqual(card.contentWidth - 1);
        expect(card.headerWidth).toBeLessThanOrEqual(card.contentWidth + 1);
        expect(card.toolsWidth).toBeLessThanOrEqual(card.contentWidth + 1);
      }
      const visibleText = [];
      for (const element of await page.locator('.pipeline-card .status, .kanban-open strong, .kanban-card-tools a').all()) {
        await element.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
        const text = await element.evaluate(e => {
          const bounds = e.getBoundingClientRect(), walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), parts = [];
          while (walker.nextNode()) {
            if (!walker.currentNode.textContent?.trim()) continue;
            const owner = walker.currentNode.parentElement!, range = document.createRange(); range.selectNodeContents(walker.currentNode);
            for (const r of range.getClientRects()) parts.push({ text: walker.currentNode.textContent, inside: r.left >= bounds.left - 1 && r.right <= bounds.right + 1 && r.top >= bounds.top - 1 && r.bottom <= bounds.bottom + 1 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, visible: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === owner });
          }
          return parts;
        });
        expect(text.length).toBeGreaterThan(0); expect(text.every(part => part.inside && part.visible)).toBe(true); visibleText.push(...text);
      }
      expect(visibleText.length).toBeGreaterThanOrEqual(36);
      await test.info().attach('kanban-mobile-text-visibility', { body: JSON.stringify(visibleText), contentType: 'application/json' });
      await page.locator('.kanban-card-tools a').first().click({ trial: true });
    }
    await page.locator('.kanban-open').first().click();
    results.push(await audit(page, 'detail', width));
    const failures = results.filter(result => result.scrollWidth > result.width + 1 || result.contrastClosure.some((node: any) => node.status !== 'pass') || result.manualContrast.some((n: any) => n.ratio === null || n.ratio < 4.5) || result.violations.some((v: any) => ['serious', 'critical'].includes(v.impact) || v.id === 'color-contrast'));
    expect(failures, JSON.stringify(failures)).toEqual([]);
  });
}

test('G7 reflow remains within the viewport at 320px and desktop 200% zoom width', async ({ page }) => {
  const routes = ['dashboard', 'settings', 'analytics/skills', 'f/decision', 'f/email', 'f/dossier'];
  for (const width of [320, 640]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(`/#${route}`);
      await expect(page.locator('main h1')).toBeVisible();
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth
      }));
      expect(dimensions.document, `${route} document width at ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
      expect(dimensions.body, `${route} body width at ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
    }
  }
});

test('G7 expanded forms remain accessible', async ({ page }) => {
  test.setTimeout(120000);
  const results = [];
  async function setDiscardConfirmation(accept: boolean) {
    await page.evaluate(() => {
      const testWindow = window as Window & { __companyGuardMessage?: string };
      testWindow.__companyGuardMessage = '';
    });
    await page.evaluate(acceptDiscard => {
      const testWindow = window as Window & { __companyGuardMessage?: string };
      window.confirm = message => {
        testWindow.__companyGuardMessage = message;
        return acceptDiscard;
      };
    }, accept);
  }
  async function confirmCompanyDraftDiscard(accept = true) {
    await setDiscardConfirmation(accept);
    await page.getByRole('button', { name: 'Tra cứu', exact: true }).click();
    const guardMessage = await page.evaluate(() => (window as Window & { __companyGuardMessage?: string }).__companyGuardMessage);
    expect(guardMessage).toBe('Bạn có biểu mẫu chưa hoàn tất. Bỏ thay đổi và tiếp tục?');
  }
  await page.goto('/#dashboard');
  await page.evaluate(async () => {
    const { contactRepository } = await import('/src/data.ts');
    const now = new Date().toISOString();
    const contact = {
      id: 'synthetic-contact-g7',
      name: 'Synthetic Contact',
      company: 'Synthetic Company',
      role: 'Recruiter',
      type: 'recruiter',
      relationshipStrength: 'connected',
      createdAt: now,
      updatedAt: now
    };
    const health = {
      contactId: contact.id,
      daysSinceLastContact: 0,
      recommendedReconnectDays: 60,
      isReconnectDue: false,
      isDormant: false,
      healthStatus: 'healthy',
      suggestedAction: ''
    };
    contactRepository.list = async () => [{ ...contact, health }];
    contactRepository.get = async () => ({ contact, interactions: [], health });
    location.hash = 'f/contacts';
  });
  await expect(page.getByText('Synthetic Contact', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Thêm liên hệ mới', exact: true }).click();
  results.push(await audit(page, 'contacts-create', 1440));
  let emptyFormPrompted = false;
  page.once('dialog', async dialog => { emptyFormPrompted = true; await dialog.dismiss(); });
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thêm người liên hệ mới', exact: true })).toHaveCount(0);
  expect(emptyFormPrompted).toBe(false);
  await page.getByRole('button', { name: 'Thêm liên hệ mới', exact: true }).click();
  await page.getByLabel('Họ và tên *', { exact: true }).fill('Unsaved Contact Draft');
  await setDiscardConfirmation(false);
  await page.getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Thêm người liên hệ mới', exact: true })).toBeVisible();
  await expect(page.getByLabel('Họ và tên *', { exact: true })).toHaveValue('Unsaved Contact Draft');
  await setDiscardConfirmation(true);
  await page.getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Thêm người liên hệ mới', exact: true })).toHaveCount(0);
  await page.locator('.crm-contact-card').filter({ hasText: 'Synthetic Contact' }).click();
  results.push(await audit(page, 'contacts-detail', 1440));
  await page.locator('.crm-contact-card').filter({ hasText: 'Synthetic Contact' }).getByRole('button', { name: 'Ghi trao đổi', exact: true }).click();
  results.push(await audit(page, 'contacts-interaction', 1440));
  let emptyInteractionPrompted = false;
  page.once('dialog', async dialog => { emptyInteractionPrompted = true; await dialog.dismiss(); });
  await page.getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Ghi nhật ký tương tác với Synthetic Contact', exact: true })).toHaveCount(0);
  expect(emptyInteractionPrompted).toBe(false);
  await page.locator('.crm-details-drawer').getByRole('button', { name: 'Ghi trao đổi' }).click();
  await page.getByLabel('Tóm tắt nội dung trao đổi *', { exact: true }).fill('Unsaved interaction draft');
  await setDiscardConfirmation(false);
  await page.getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Ghi nhật ký tương tác với Synthetic Contact', exact: true })).toBeVisible();
  await expect(page.getByLabel('Tóm tắt nội dung trao đổi *', { exact: true })).toHaveValue('Unsaved interaction draft');
  await setDiscardConfirmation(true);
  await page.getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Ghi nhật ký tương tác với Synthetic Contact', exact: true })).toHaveCount(0);
  await page.goto('/#f/resume');
  await page.getByRole('button', { name: '+ Thêm phiên bản mới', exact: true }).click();
  results.push(await audit(page, 'resume-create', 1440));
  await page.goto('/#f/simulation');
  await page.getByRole('button', { name: 'Phiên Mới' }).click();
  results.push(await audit(page, 'simulation-setup', 1440));
  await page.evaluate(async () => {
    const { portfolioRepository } = await import('/src/data.ts');
    await portfolioRepository.generateToken();
  });
  await page.goto('/#f/dossier');
  await expect(page.getByRole('button', { name: 'Hủy liên kết chia sẻ', exact: true })).toBeVisible();
  await expect(page.locator('#dossier-slug')).toHaveCount(0);
  results.push(await audit(page, 'legacy-sharing', 1440));
  await page.goto('/#f/decision');
  await page.getByRole('button', { name: 'Trọng số ưu tiên cá nhân' }).click();
  results.push(await audit(page, 'decision-weights', 1440));
  await page.getByRole('button', { name: 'Chấm điểm cơ hội', exact: true }).click();
  results.push(await audit(page, 'decision-scorecard', 1440));
  await page.goto('/#dashboard');
  await page.evaluate(async () => {
    const { companyRepository } = await import('/src/data.ts');
    const testWindow = window as Window & { __companyLookups?: string[]; __companyResolvers?: Record<string, (profile: any) => void> };
    testWindow.__companyLookups = [];
    testWindow.__companyResolvers = {};
    const profileFor = (name: string) => ({
      name,
      industry: '',
      size: '',
      headquarters: '',
      website: '',
      description: '',
      techStack: [],
      cultureScores: null,
      salaryBenchmarks: [],
      interviewQuestions: [],
      recentReviews: [],
      keyPros: [],
      keyRedFlags: [],
      provenance: {},
      places: null,
      enrichment: { canEnrich: false, running: false, attempts: 0, lastAttemptAt: null, lastError: null, missing: [] },
      updatedAt: new Date().toISOString()
    });
    companyRepository.get = name => {
      testWindow.__companyLookups?.push(name);
      if (name.startsWith('Delayed Company')) return new Promise(resolve => { if (testWindow.__companyResolvers) testWindow.__companyResolvers[name] = resolve; });
      return Promise.resolve(profileFor(name));
    };
    companyRepository.listSalaryContributions = async () => [];
    location.hash = 'f/company';
  });
  await page.getByLabel('Tên công ty', { exact: true }).fill('Synthetic Company');
  await page.getByRole('button', { name: 'Tra cứu', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đóng góp mức lương của bạn', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng góp mức lương của bạn' }).click();
  await expect(page.locator('.salaries-table')).toHaveCount(0);
  results.push(await audit(page, 'company-salary', 1440));
  await page.locator('.salary-form').getByLabel('Vị trí', { exact: true }).fill('Company A salary draft');
  await page.getByLabel('Tên công ty', { exact: true }).fill('Synthetic Company B');
  await confirmCompanyDraftDiscard(false);
  await expect(page.locator('.company-profile-name')).toHaveText('Synthetic Company');
  await expect(page.locator('.salary-form').getByLabel('Vị trí', { exact: true })).toHaveValue('Company A salary draft');
  await expect.poll(async () => page.evaluate(() => ((window as Window & { __companyLookups?: string[] }).__companyLookups || []).slice(-1)[0])).toBe('Synthetic Company');
  await confirmCompanyDraftDiscard();
  await expect.poll(async () => page.evaluate(() => ((window as Window & { __companyLookups?: string[] }).__companyLookups || []).slice(-1)[0])).toBe('Synthetic Company B');
  await expect(page.locator('.company-profile-name')).toHaveText('Synthetic Company B');
  await page.getByRole('button', { name: 'Đóng góp mức lương của bạn', exact: true }).click();
  await expect(page.locator('.salary-form').getByLabel('Vị trí', { exact: true })).toHaveValue('');
  await expect(page.locator('.salary-form').getByLabel('Lương tháng (VND)', { exact: true })).toHaveValue('');
  await expect(page.locator('.salary-form select')).toHaveValue('Mid');
  await page.locator('.tab-reviews').click();
  await page.getByRole('button', { name: '+ Viết đánh giá mới', exact: true }).click();
  results.push(await audit(page, 'company-review', 1440));
  await page.getByLabel('Vị trí từng đảm nhiệm / Ứng tuyển *', { exact: true }).fill('Company B review draft');
  await page.getByLabel('Điểm mạnh / Trải nghiệm tích cực (Tối thiểu 10 ký tự) *', { exact: true }).fill('Synthetic positive review draft');
  await page.getByLabel('Điểm cần cải thiện / Khó khăn (Tối thiểu 10 ký tự) *', { exact: true }).fill('Synthetic improvement review draft');
  await page.getByLabel('Tên công ty', { exact: true }).fill('Synthetic Company C');
  await confirmCompanyDraftDiscard();
  await expect.poll(async () => page.evaluate(() => ((window as Window & { __companyLookups?: string[] }).__companyLookups || []).slice(-1)[0])).toBe('Synthetic Company C');
  await expect(page.locator('.company-profile-name')).toHaveText('Synthetic Company C');
  await page.locator('.tab-reviews').click();
  await page.getByRole('button', { name: '+ Viết đánh giá mới', exact: true }).click();
  await expect(page.getByLabel('Vị trí từng đảm nhiệm / Ứng tuyển *', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Điểm mạnh / Trải nghiệm tích cực (Tối thiểu 10 ký tự) *', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Điểm cần cải thiện / Khó khăn (Tối thiểu 10 ký tự) *', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Đánh giá chung (1-5 sao) *', { exact: true })).toHaveValue('5');
  await page.getByLabel('Tên công ty', { exact: true }).fill('Delayed Company D');
  await page.getByRole('button', { name: 'Tra cứu', exact: true }).click();
  await expect.poll(async () => page.evaluate(() => ((window as Window & { __companyLookups?: string[] }).__companyLookups || []).slice(-1)[0])).toBe('Delayed Company D');
  await page.getByLabel('Tên công ty', { exact: true }).fill('Delayed Company E');
  await page.locator('.company-search-row').evaluate((form: HTMLFormElement) => form.requestSubmit());
  await expect.poll(async () => page.evaluate(() => ((window as Window & { __companyLookups?: string[] }).__companyLookups || []).slice(-1)[0])).toBe('Delayed Company E');
  await page.evaluate(() => {
    const testWindow = window as Window & { __companyResolvers?: Record<string, (profile: any) => void> };
    testWindow.__companyResolvers?.['Delayed Company E']({ name: 'Delayed Company E', industry: '', size: '', headquarters: '', website: '', description: '', techStack: [], cultureScores: null, salaryBenchmarks: [], interviewQuestions: [], recentReviews: [], keyPros: [], keyRedFlags: [], provenance: {}, places: null, enrichment: { canEnrich: false, running: false, attempts: 0, lastAttemptAt: null, lastError: null, missing: [] }, updatedAt: new Date().toISOString() });
  });
  await expect(page.locator('.company-profile-name')).toHaveText('Delayed Company E');
  await page.evaluate(() => {
    const testWindow = window as Window & { __companyResolvers?: Record<string, (profile: any) => void> };
    testWindow.__companyResolvers?.['Delayed Company D']({ name: 'Delayed Company D', industry: '', size: '', headquarters: '', website: '', description: '', techStack: [], cultureScores: null, salaryBenchmarks: [], interviewQuestions: [], recentReviews: [], keyPros: [], keyRedFlags: [], provenance: {}, places: null, enrichment: { canEnrich: false, running: false, attempts: 0, lastAttemptAt: null, lastError: null, missing: [] }, updatedAt: new Date().toISOString() });
  });
  await expect(page.locator('.company-profile-name')).toHaveText('Delayed Company E');
  await page.goto('/#dashboard');
  await page.evaluate(async () => {
    const moduleUrl = '/src/data.ts';
    const { proRepository } = await import(moduleUrl);
    proRepository.getPlans = async () => [{ plan: 'monthly', amount: 59000, currency: 'VND', durationDays: 30, name: 'Gói demo kiểm thử' }];
    location.hash = 'f/pro';
  });
  await expect(page.getByRole('button', { name: 'Tiến hành đăng ký' })).toBeEnabled();
  results.push(await audit(page, 'pro-plans-fixture', 1440));
  expect(results.filter(result => result.contrastClosure.some((node: any) => node.status !== 'pass') || result.manualContrast.some((n: any) => n.ratio === null || n.ratio < 4.5) || result.violations.some((v: any) => ['serious', 'critical'].includes(v.impact) || v.id === 'color-contrast')), JSON.stringify(results)).toEqual([]);
});
