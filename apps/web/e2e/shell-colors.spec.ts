import { test, expect } from '@playwright/test';

for (const width of [390, 1440]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`shell uses semantic surfaces and readable text at ${width} in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.route('**/api/pro/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false }) }));
      await page.goto('/#dashboard');
      for (const hash of ['dashboard', 'applications', 'settings', 'f/offer?appId=demo-3']) {
        await page.evaluate(value => { location.hash = value; }, hash);
        await expect(page.locator('main h1')).toBeVisible();
        const ratios = await page.evaluate(() => {
          const rgb = (value: string) => value.match(/[\d.]+/g)!.map(Number);
          const luminance = (value: string) => rgb(value).slice(0, 3).map(channel => channel / 255).map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
          const contrast = (foreground: string, background: string) => { const a = luminance(foreground), b = luminance(background); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
          const surface = getComputedStyle(document.querySelector('.sidebar')!).backgroundColor;
          const topbar = getComputedStyle(document.querySelector('.topbar')!).backgroundColor;
          const bottom = document.querySelector('.bottom-nav')!;
          const mobile = getComputedStyle(bottom).display !== 'none';
          const bottomBackground = getComputedStyle(bottom).backgroundColor;
          const topRatios = [...document.querySelectorAll('.breadcrumb strong,.breadcrumb>span:first-child,.demo-label')].filter(element => element.getBoundingClientRect().width > 0).map(element => contrast(getComputedStyle(element).color, topbar));
          const bottomRatios = mobile ? [...bottom.querySelectorAll('a:not(.active) span,button span')].map(element => contrast(getComputedStyle(element).color, bottomBackground)) : [];
          const skip = getComputedStyle(document.querySelector('.skip-link')!);
          return { surface, topbar, bottomBackground, mobile, text: [...topRatios, ...bottomRatios, contrast(skip.color, skip.backgroundColor)] };
        });
        expect(ratios.topbar).toBe(ratios.surface);
        if (ratios.mobile) expect(ratios.bottomBackground).toBe(ratios.surface);
        for (const ratio of ratios.text) expect(ratio).toBeGreaterThanOrEqual(4.5);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      }
      await page.locator('.skip-link').focus();
      await expect(page.locator('.skip-link')).toBeInViewport();
      await page.keyboard.press('Enter');
      await expect(page.locator('main')).toBeFocused();
    });
  }
}
