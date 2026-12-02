import { expect, test, type Locator, type Page } from '@playwright/test';

async function cycle(page: Page, controls: Locator[]) {
  for (const control of controls) await expect(control).toHaveCount(1);
  await controls[0].focus();
  for (const control of controls.slice(1)) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(controls[0]).toBeFocused();
  for (const control of [...controls.slice(1)].reverse()) {
    await page.keyboard.press('Shift+Tab');
    await expect(control).toBeFocused();
  }
  await page.keyboard.press('Shift+Tab');
  await expect(controls[0]).toBeFocused();
}

async function fixture(page: Page, mode = 'normal') {
  await page.goto('/e2e/fixtures/dialog-boundary.html?mode=' + mode);
  const trigger = page.getByRole('button', { name: 'Open fixture', exact: true });
  await trigger.focus();
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  return page.getByRole('dialog', { name: 'Keyboard fixture', exact: true });
}

test.describe('explicit modal keyboard policy', () => {
    for (const width of [390, 1440]) for (const colorScheme of ['light', 'dark'] as const) {
      test(`${width}px ${colorScheme} profile wraps directly and retains modal isolation`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        const unexpected: string[] = [], errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/api/**', route => {
          const request = route.request(), pathname = new URL(request.url()).pathname;
          if (request.method() === 'GET' && pathname === '/api/pro/status') return route.fulfill({ json: { isPro: false } });
          unexpected.push(request.method() + ' ' + pathname);
          return route.abort();
        });
        await page.goto('/#settings/profile');
        await page.evaluate(async () => {
          const { profileRepository } = await import('/src/data.ts');
          profileRepository.get = async () => ({ id: '00000000-0000-4000-8000-000000000056', fullName: 'Synthetic Keyboard', email: 'keyboard@example.invalid', phone: '', cvUrl: '', portfolioUrl: '', skills: [], bio: '', customAnswers: {}, updatedAt: '2026-12-02T00:00:00.000Z' });
        });
        const trigger = page.locator('main').getByRole('button', { name: 'Hồ sơ ứng viên', exact: true });
        await trigger.focus();
        await page.keyboard.press('Enter');
        const modal = page.getByRole('dialog', { name: 'Hồ sơ ứng viên cá nhân', exact: true });
        const close = modal.getByRole('button', { name: 'Đóng', exact: true }), save = modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true });
        await expect(save).toBeEnabled();
        const fields = ['Họ và tên *', 'Email liên hệ *', 'Số điện thoại', 'Đường dẫn CV / Resume (URL)', 'Portfolio / LinkedIn / GitHub', 'Kỹ năng chính'].map(label => modal.getByLabel(label, { exact: true }));
        const add = modal.getByRole('button', { name: 'Thêm', exact: true });
        const tail = [modal.getByLabel('Giới thiệu bản thân (Bio)', { exact: true }), modal.getByRole('button', { name: 'Hủy', exact: true }), save];
        await cycle(page, [close, ...fields, add, ...tail]);
        await fields[5].fill('Synthetic skill');
        await add.click();
        const remove = modal.getByRole('button', { name: 'Xóa kỹ năng Synthetic skill', exact: true });
        await cycle(page, [close, ...fields, add, remove, ...tail]);
        await remove.click();
        await cycle(page, [close, ...fields, add, ...tail]);
        await close.focus();
        await trigger.evaluate(element => element.focus());
        await expect(close).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(modal).toHaveCount(0);
        await expect(trigger).toBeFocused();
        expect(unexpected).toEqual([]);
        expect(errors).toEqual([]);
      });
    }

    test('dynamic controls, disabled ancestors, details and scroll region retain their tab order', async ({ page }) => {
      const modal = await fixture(page), close = modal.getByRole('button', { name: 'Đóng', exact: true });
      const first = modal.getByLabel('First field'), summary = modal.locator('summary'), region = modal.getByLabel('Scrollable region');
      const toggle = modal.getByRole('button', { name: 'Toggle final', exact: true }), last = modal.getByRole('button', { name: 'Last control', exact: true });
      await cycle(page, [close, first, summary, region, toggle, last]);
      await summary.click();
      const expanded = [close, first, summary, modal.getByRole('button', { name: 'Details control', exact: true }), region, toggle, last];
      await cycle(page, expanded);
      await toggle.click();
      await cycle(page, [...expanded, modal.getByRole('button', { name: 'Dynamic final', exact: true })]);
      await toggle.click();
      await cycle(page, expanded);
    });

    test('positive tabindex and selected radio group define the boundaries', async ({ page }) => {
      let modal = await fixture(page, 'positive');
      const first = modal.getByLabel('Positive one'), last = modal.getByRole('button', { name: 'Last control', exact: true });
      const controls = [first, modal.getByLabel('Positive two'), modal.getByRole('button', { name: 'Đóng', exact: true }), last];
      await last.focus();
      await page.keyboard.press('Tab');
      await expect(first).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(last).toBeFocused();
      for (const key of ['Tab', 'Shift+Tab']) {
        await first.focus();
        const reached = new Set<number>();
        for (let step = 0; step < 14; step++) {
          expect(await modal.evaluate(element => element.contains(document.activeElement))).toBe(true);
          for (let index = 0; index < controls.length; index++) if (await controls[index].evaluate(element => element === document.activeElement)) reached.add(index);
          await page.keyboard.press(key);
        }
        expect([...reached].sort()).toEqual([0, 1, 2, 3]);
      }
      modal = await fixture(page, 'radio');
      await cycle(page, [modal.getByRole('button', { name: 'Đóng', exact: true }), modal.getByLabel('First field'), modal.getByLabel('Radio checked'), modal.getByRole('button', { name: 'Last control', exact: true })]);
    });

    test('one or zero enabled controls never move focus to the background', async ({ page }) => {
      let modal = await fixture(page, 'single');
      await cycle(page, [modal.getByRole('button', { name: 'Đóng', exact: true })]);
      modal = await fixture(page, 'empty');
      for (const key of ['Tab', 'Shift+Tab', 'Escape']) {
        await page.keyboard.press(key);
        await expect(modal).toBeVisible();
        expect(await modal.evaluate(element => element.contains(document.activeElement))).toBe(true);
      }
    });

    test('consumer cancellation, nested modal and busy close guards are preserved', async ({ page }) => {
      let modal = await fixture(page, 'consumed');
      const consumed = modal.getByRole('button', { name: 'Last control', exact: true });
      await consumed.focus();
      await page.keyboard.press('Tab');
      await expect(consumed).toBeFocused();
      modal = await fixture(page, 'nested');
      const trigger = modal.getByRole('button', { name: 'Open nested', exact: true });
      await trigger.focus();
      await expect(trigger).toBeFocused();
      await page.keyboard.press('Enter');
      const nested = page.getByRole('dialog', { name: 'Nested fixture', exact: true });
      await cycle(page, [nested.getByRole('button', { name: 'Đóng', exact: true }), nested.getByLabel('Nested field'), nested.getByRole('button', { name: 'Nested final', exact: true })]);
      await nested.getByRole('button', { name: 'Đóng', exact: true }).click();
      await expect(trigger).toBeFocused();
      modal = await fixture(page, 'busy');
      await modal.getByRole('button', { name: 'Toggle busy', exact: true }).click();
      await page.keyboard.press('Escape');
      await expect(modal).toBeVisible();
      await modal.getByRole('button', { name: 'Last control', exact: true }).focus();
      await page.keyboard.press('Tab');
      await expect(modal.getByLabel('First field')).toBeFocused();
      await modal.getByRole('button', { name: 'Toggle busy', exact: true }).click();
      await page.keyboard.press('Escape');
      await expect(modal).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Open fixture', exact: true })).toBeFocused();
    });

    for (const mode of ['inline', 'page']) test(mode + ' content retains ordinary page tab navigation', async ({ page }) => {
      await fixture(page, mode);
      await page.getByRole('button', { name: 'Last control', exact: true }).focus();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: 'Outside after', exact: true })).toBeFocused();
    });
});
