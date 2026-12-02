import { test, expect, type Page, type Locator, type TestInfo } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

async function capture(page: Page, area: Locator, name: string, info: TestInfo) {
  await page.evaluate(() => document.fonts.ready);
  const metrics = await area.evaluate(element => [element, ...element.querySelectorAll('*')].map(node => {
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    const properties = ['color', 'backgroundColor', 'backgroundImage', 'fontSize', 'fontWeight', 'lineHeight', 'borderRadius', 'borderColor', 'borderWidth', 'borderStyle', 'alignItems', 'boxShadow', 'padding', 'margin', 'display', 'gap', 'maxWidth', 'width', 'height', 'textAlign', 'textDecorationLine'];
    return { tag: node.tagName, text: node.children.length ? '' : node.textContent?.trim(), style: Object.fromEntries(properties.map(property => [property, style[property as any]])), rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height } };
  }));
  const png = await page.screenshot({ animations: 'disabled' });
  await info.attach(name, { body: JSON.stringify(metrics, null, 2), contentType: 'application/json' });
  const directory = process.env.JOBTRACK_MAINTENANCE_SNAPSHOT_DIR;
  if (directory) {
    mkdirSync(directory, { recursive: true });
    writeFileSync(resolve(directory, name + '.json'), JSON.stringify(metrics, null, 2));
    writeFileSync(resolve(directory, name + '.png'), png);
  }
  return metrics;
}

async function proFixture(page: Page, variant: string) {
  await page.goto('/#dashboard');
  await page.evaluate(async variant => {
    const moduleUrl = '/src/data.ts';
    const { proRepository } = await import(moduleUrl);
    const state = { paid: false, failPoll: false, calls: [] as string[] };
    (window as any).__maintenancePro = state;
    proRepository.getPlans = async () => [
      { plan: 'monthly', amount: 59000, currency: 'VND', durationDays: 30, name: 'Gói tháng kiểm thử', features: ['Dữ liệu tổng hợp'] },
      { plan: 'yearly', amount: 499000, currency: 'VND', durationDays: 365, name: 'Gói năm kiểm thử', features: ['Không giao dịch thật'] }
    ];
    proRepository.createCheckout = async (plan: string) => {
      state.calls.push('checkout:' + plan);
      return { orderId: 'synthetic-maintenance-order', plan, amount: plan === 'yearly' ? 499000 : 59000, currency: 'VND', transferCode: 'SYNTHETIC123', mode: 'test', testNotice: 'Fixture tổng hợp, không giao dịch thật.', bankName: 'Ngân hàng tổng hợp', accountNo: '0000000000', accountName: 'SYNTHETIC ACCOUNT', vietQrUrl: variant === 'qr' ? 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="280" height="280"><rect width="280" height="280" fill="white"/><path d="M20 20h80v80H20zm160 0h80v80h-80zM20 180h80v80H20zm110-50h30v30h-30zm50 50h80v80h-80z" fill="black"/></svg>') : null, checkoutUrl: variant === 'none' ? null : 'https://payment.example.test/maintenance', instructions: 'Không dùng dữ liệu vận hành.' };
    };
    proRepository.getOrder = async (orderId: string) => {
      state.calls.push('order:' + orderId);
      if (state.failPoll) throw new Error('Synthetic polling unavailable');
      return { orderId, plan: 'monthly', amount: 59000, currency: 'VND', transferCode: 'SYNTHETIC123', status: state.paid ? 'paid' : 'pending', createdAt: '2026-12-02T00:00:00Z', expiresAt: '2026-12-02T00:30:00Z', completedAt: state.paid ? '2026-12-02T00:01:00Z' : null, failureReason: null };
    };
    proRepository.getStatus = async () => {
      state.calls.push('status');
      return { tier: state.paid ? 'pro' : 'free', isPro: state.paid, expiresAt: state.paid ? '2027-01-01T00:00:00Z' : null, plan: state.paid ? 'monthly' : null };
    };
    proRepository.simulatePaid = async (orderId: string) => {
      state.calls.push('simulate:' + orderId);
      state.paid = true;
      return { success: true, orderId, plan: 'monthly' };
    };
    location.hash = 'f/pro';
  }, variant);
  await expect(page.getByRole('button', { name: 'Tiến hành đăng ký', exact: true })).toBeEnabled();
}

for (const theme of ['light', 'dark'] as const) {
  for (const width of [360, 361, 700, 701, 1440]) {
    test('maintenance cascade ' + theme + ' ' + width, async ({ page }, info) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/#settings');
      await page.getByRole('button', { name: 'Hồ sơ ứng viên', exact: true }).click();
      const modal = page.getByRole('dialog', { name: 'Hồ sơ ứng viên cá nhân', exact: true });
      await expect(modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true })).toBeEnabled();
      expect(await modal.locator('.input-with-icon input').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).paddingLeft))).toEqual(Array(6).fill('36px'));
      expect(await modal.locator('.dialog-actions').evaluate(node => getComputedStyle(node).paddingTop)).toBe(width <= 360 ? '12px' : width <= 700 ? '14px' : '18px');
      await capture(page, modal, 'profile-' + theme + '-' + width, info);
      await modal.getByRole('button', { name: 'Đóng', exact: true }).click();
      await page.evaluate(() => {
        const fixture = document.createElement('div');
        fixture.id = 'maintenance-probes';
        fixture.style.cssText = 'position:fixed;left:-10000px;top:0;width:600px';
        fixture.innerHTML = '<section class="pipeline-lane drag-over">Lane</section><div class="application-list"><div class="application-row row-selected">Selected</div></div><div class="toast"><span>Toast</span></div><div class="row-valid">Valid</div><div class="row-warning">Warning</div><div class="row-duplicate">Duplicate</div><div class="row-error">Error</div><span class="status status-completed">Completed</span><span class="status status-in_progress">In progress</span><span class="text-blue">Foundation</span><span class="spin">Spinner</span><div class="ai-header-banner">AI</div><div class="company-hero-card">Company</div><div class="crm-avatar-circle">Avatar</div><div class="dm-winner-banner">Winner</div><div class="simulation-header-icon-wrap">Simulation</div><button class="simulation-start-submit-btn">Start</button><div class="report-hero-card">Report</div><div class="goal-fill-apps">Apps</div><div class="goal-fill-interviews">Interviews</div><div class="goal-fill-offers">Offers</div>';
        document.body.append(fixture);
      });
      const probes = page.locator('#maintenance-probes');
      await capture(page, probes, 'cascade-' + theme + '-' + width, info);
      expect(await probes.locator('.toast').evaluate(node => getComputedStyle(node).bottom)).toBe(width <= 700 ? '94px' : '25px');
      await probes.evaluate(node => { (node as HTMLElement).style.left = '0'; });
      await probes.locator('.row-selected').hover();
      expect(await probes.locator('.row-selected').evaluate(node => getComputedStyle(node).backgroundColor)).toBe('rgb(240, 247, 255)');
      expect(await probes.locator('.spin').evaluate(node => getComputedStyle(node).animationDuration)).toBe('1e-05s');
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'no-preference' });
      expect(await probes.locator('.spin').evaluate(node => getComputedStyle(node).animationName)).toBe('spin');
      expect(await probes.locator('.spin').evaluate(node => getComputedStyle(node).animationDuration)).toBe('1s');
    });
  }
  for (const width of [390, 1440]) {
    for (const variant of ['qr', 'url', 'none']) {
      test('maintenance checkout ' + variant + ' ' + theme + ' ' + width, async ({ page, context }, info) => {
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.setViewportSize({ width, height: 900 });
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.clock.install({ time: new Date('2026-12-02T00:00:00Z') });
        await proFixture(page, variant);
        await page.clock.pauseAt(new Date('2026-12-02T00:00:05Z'));
        await capture(page, page.locator('.pro-modal-container'), 'plans-' + variant + '-' + theme + '-' + width, info);
        await page.getByRole('button', { name: 'Tiến hành đăng ký', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Hướng Dẫn Chuyển Khoản Đăng Ký', exact: true })).toBeVisible();
        await expect(page.locator('.pro-transfer-code')).toHaveText('SYNTHETIC123');
        await expect(page.locator('.pro-detail-amount')).toHaveText('59.000 VND');
        if (variant === 'qr') {
          await expect(page.getByAltText('Mã VietQR thanh toán')).toBeVisible();
          await expect(page.getByAltText('Mã VietQR thanh toán')).toHaveJSProperty('complete', true);
          expect(await page.getByAltText('Mã VietQR thanh toán').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
          expect(await page.getByAltText('Mã VietQR thanh toán').evaluate(image => (image as HTMLImageElement).naturalHeight)).toBeGreaterThan(0);
          await expect(page.getByRole('link', { name: 'Mở Cổng Thanh Toán PayOS Web', exact: true })).toHaveAttribute('href', 'https://payment.example.test/maintenance');
        }
        if (variant === 'url') await expect(page.getByRole('link', { name: 'Mở Cổng Thanh Toán PayOS (Quét mã VietQR)', exact: true })).toBeVisible();
        if (variant === 'none') await expect(page.locator('.pro-view-checkout a')).toHaveCount(0);
        await capture(page, page.locator('.pro-modal-container'), 'checkout-' + variant + '-' + theme + '-' + width, info);
        await page.getByRole('button', { name: 'Sao chép mã', exact: true }).click();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('SYNTHETIC123');
        await page.getByRole('button', { name: 'Mô phỏng thanh toán Webhook thành công', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Nâng Cấp Gói Pro Thành Công!', exact: true })).toBeVisible();
        expect(await page.evaluate(() => (window as any).__maintenancePro.calls.filter((call: string) => call.startsWith('simulate:')))).toEqual(['simulate:synthetic-maintenance-order']);
        await capture(page, page.locator('.pro-modal-container'), 'success-' + variant + '-' + theme + '-' + width, info);
      });
    }
  }
}

test('maintenance checkout polling recovers and back navigation stops polling', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-02T00:00:00Z') });
  await proFixture(page, 'none');
  await page.clock.pauseAt(new Date('2026-12-02T00:00:05Z'));
  await page.getByRole('button', { name: 'Tiến hành đăng ký', exact: true }).click();
  await page.evaluate(() => { (window as any).__maintenancePro.failPoll = true; });
  await page.clock.runFor(3000);
  await expect(page.getByRole('alert')).toHaveText('Synthetic polling unavailable');
  await page.evaluate(() => { (window as any).__maintenancePro.failPoll = false; });
  await page.clock.runFor(3000);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Quay lại chọn gói', exact: true }).click();
  const calls = await page.evaluate(() => (window as any).__maintenancePro.calls.length);
  await page.clock.runFor(6000);
  expect(await page.evaluate(() => (window as any).__maintenancePro.calls.length)).toBe(calls);
  await page.getByRole('button', { name: 'Tiến hành đăng ký', exact: true }).click();
  await page.evaluate(() => { (window as any).__maintenancePro.paid = true; });
  await page.clock.runFor(3000);
  await expect(page.getByRole('heading', { name: 'Nâng Cấp Gói Pro Thành Công!', exact: true })).toBeVisible();
});
