import { test, expect, type Locator, type Page } from '@playwright/test';

async function profile(page: Page) {
  await page.goto('/#settings');
  await page.getByRole('button', { name: 'Hồ sơ ứng viên', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Hồ sơ ứng viên cá nhân', exact: true });
  await expect(modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true })).toBeEnabled();
  return modal;
}

async function contrast(elements: Locator) {
  return elements.evaluateAll(nodes => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    const rgba = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].map((value, index) => index === 3 ? value / 255 : value);
    };
    const over = (front: number[], back: number[]) => front.slice(0, 3).map((value, index) => value * front[3] + back[index] * (1 - front[3])).concat(1);
    const luminance = (color: number[]) => color.slice(0, 3).map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4).reduce((total, value, index) => total + value * [.2126, .7152, .0722][index], 0);
    return nodes.map(node => {
      const ancestors: Element[] = [];
      for (let current: Element | null = node; current; current = current.parentElement) ancestors.unshift(current);
      let background = [255, 255, 255, 1];
      for (const element of ancestors) background = over(rgba(getComputedStyle(element).backgroundColor), background);
      const placeholder = node instanceof HTMLInputElement && !node.value && node.hasAttribute('placeholder');
      const foreground = rgba(getComputedStyle(node, placeholder ? '::placeholder' : null).color);
      const a = luminance(over(foreground, background));
      const b = luminance(background);
      return { tag: node.tagName, label: node.getAttribute('aria-label') || node.textContent?.trim().slice(0, 80) || node.id, placeholder, foreground, background, ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
    });
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [320, 390, 640, 768, 1440]) {
    test(`production primitives retain contrast, targets and reflow in ${colorScheme} at ${width}`, async ({ page }, info) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 900 });
      const modal = await profile(page);
      await page.evaluate(() => document.fonts.ready);
      const colors = await contrast(modal.locator('.dialog-header h2, .field>label, .field input, .field small, .dialog-actions .button'));
      const targets = await modal.locator('.button, .icon-button').evaluateAll(nodes => nodes.map(node => ({ label: node.textContent?.trim() || node.getAttribute('aria-label'), width: node.getBoundingClientRect().width, height: node.getBoundingClientRect().height })));
      const dimensions = await modal.evaluate(element => ({ document: document.documentElement.scrollWidth, viewport: innerWidth, content: element.scrollWidth, available: element.clientWidth }));
      const blue = await page.evaluate(() => {
        const probe = document.createElement('span');
        probe.className = 'text-blue';
        document.body.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
      await info.attach('primitive-metrics', { body: JSON.stringify({ colorScheme, width, colors, targets, dimensions, blue }, null, 2), contentType: 'application/json' });
      await info.attach('profile', { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
      expect.soft(colors.filter(item => item.ratio < 4.5)).toEqual([]);
      expect.soft(targets.filter(item => item.width < 44 || item.height < 44)).toEqual([]);
      expect.soft(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
      expect.soft(dimensions.content).toBeLessThanOrEqual(dimensions.available + 1);
      expect.soft(blue).toBe('rgb(96, 165, 250)');
      await modal.getByLabel('Họ và tên *', { exact: true }).focus();
      await page.keyboard.press('Tab');
      await expect(modal.getByLabel('Email liên hệ *', { exact: true })).toBeFocused();
      const focus = await modal.getByLabel('Email liên hệ *', { exact: true }).evaluate(element => ({ width: getComputedStyle(element).outlineWidth, style: getComputedStyle(element).outlineStyle }));
      expect.soft(Number.parseFloat(focus.width)).toBeGreaterThanOrEqual(2);
      expect.soft(focus.style).not.toBe('none');
      const motion = await modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true }).evaluate(element => getComputedStyle(element).transitionDuration);
      expect.soft(motion.split(',').every(duration => Number.parseFloat(duration) <= .00001)).toBe(true);
      await modal.getByLabel('Họ và tên *', { exact: true }).fill('');
      await modal.getByLabel('Email liên hệ *', { exact: true }).fill('');
      await modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true }).click();
      const errors = await contrast(modal.locator('.field-error input, .field-error small'));
      await info.attach('error-contrast', { body: JSON.stringify(errors, null, 2), contentType: 'application/json' });
      expect.soft(errors.filter(item => item.ratio < 4.5)).toEqual([]);
      if (width === 1440) {
        await page.addScriptTag({ path: 'F:/Temp/jobtrack-g7-a11y/node_modules/axe-core/axe.min.js' });
        const axe = await modal.evaluate(async element => {
          const result = await (window as any).axe.run(element, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
          return { violations: result.violations, incomplete: result.incomplete };
        });
        await info.attach('profile-axe', { body: JSON.stringify(axe, null, 2), contentType: 'application/json' });
        expect.soft(axe.violations.filter((item: any) => ['serious', 'critical'].includes(item.impact) || item.id === 'color-contrast')).toEqual([]);
      }
    });
  }

  test(`production toast preserves readable colors and a 44px close target in ${colorScheme}`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme });
    const modal = await profile(page);
    await modal.getByLabel('Họ và tên *', { exact: true }).fill('Synthetic quality profile');
    await modal.getByLabel('Email liên hệ *', { exact: true }).fill('quality@example.test');
    await page.evaluate(async () => {
      const { profileRepository } = await import('/src/data.ts');
      profileRepository.save = async input => ({ ...input, id: 'synthetic-profile', userId: 'synthetic-user', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' } as any);
    });
    await modal.getByRole('button', { name: 'Lưu hồ sơ', exact: true }).click();
    const toast = page.locator('.toast');
    await expect(toast).toContainText('Synthetic quality profile');
    const close = toast.getByRole('button', { name: 'Đóng thông báo', exact: true });
    const target = await close.boundingBox();
    const colors = await contrast(toast.locator('span'));
    await info.attach('toast-metrics', { body: JSON.stringify({ target, colors }, null, 2), contentType: 'application/json' });
    await info.attach('toast', { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
    expect.soft(target!.width).toBeGreaterThanOrEqual(44);
    expect.soft(target!.height).toBeGreaterThanOrEqual(44);
    expect.soft(colors.filter(item => item.ratio < 4.5)).toEqual([]);
    await close.focus();
    await page.keyboard.press('Enter');
    await expect(toast).toHaveCount(0);
  });
}
