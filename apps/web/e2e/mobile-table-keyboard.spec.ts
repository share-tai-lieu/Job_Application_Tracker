import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { PNG } from 'pngjs';

const cases = [
  { name: 'analytics', route: '/#analytics', region: 'Hiệu quả nguồn ứng tuyển', lastText: 'tbody tr:first-child td:last-child .rate-badge' },
  { name: 'decision', route: '/#f/decision', region: 'Bảng so sánh cơ hội, cuộn ngang khi cần', lastText: 'tbody tr:first-child td:last-child .dm-score-val' }
] as const;

async function geometry(region: Locator, selector: string) {
  return region.evaluate((element, selector) => {
    const container = element as HTMLElement;
    const last = element.querySelector(selector);
    if (!last) throw new Error('Last-column text is missing');
    const box = container.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(last);
    const text = range.getBoundingClientRect();
    const style = getComputedStyle(container);
    const outlineWidth = Number.parseFloat(style.outlineWidth);
    const outlineOffset = Number.parseFloat(style.outlineOffset);
    const distance = outlineOffset + outlineWidth / 2;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d')!;
    context.fillStyle = style.outlineColor;
    context.fillRect(0, 0, 1, 1);
    const outlineRgba = Array.from(context.getImageData(0, 0, 1, 1).data);
    const ringPoints = [.25, .5, .75].flatMap(fraction => [
      { x: box.left + box.width * fraction, y: box.top - distance },
      { x: box.left + box.width * fraction, y: box.bottom + distance },
      { x: box.left - distance, y: box.top + box.height * fraction },
      { x: box.right + distance, y: box.top + box.height * fraction }
    ]).filter(point => point.x >= 0 && point.x < innerWidth && point.y >= 0 && point.y < innerHeight).map(point => {
      const hit = document.elementFromPoint(point.x, point.y);
      return { ...point, unobscured: Boolean(hit?.contains(container)) };
    });
    const left = Math.max(0, box.left + container.clientLeft);
    const top = Math.max(0, box.top + container.clientTop);
    const right = Math.min(innerWidth, box.left + container.clientLeft + container.clientWidth);
    const bottom = Math.min(innerHeight, box.top + container.clientTop + container.clientHeight);
    const hit = document.elementFromPoint(text.x + text.width / 2, text.y + text.height / 2);
    return {
      scrollLeft: container.scrollLeft, scrollWidth: container.scrollWidth, clientWidth: container.clientWidth,
      focused: document.activeElement === container, focusVisible: container.matches(':focus-visible'),
      outlineWidth, outlineStyle: style.outlineStyle, outlineColor: style.outlineColor, outlineRgba, ringPoints,
      region: { x: box.x, y: box.y, width: box.width, height: box.height },
      lastText: { text: last.textContent, x: text.x, y: text.y, width: text.width, height: text.height },
      lastTextVisible: text.width > 0 && text.height > 0 && text.left >= left - .5 && text.right <= right + .5 &&
        text.top >= top - .5 && text.bottom <= bottom + .5 && Boolean(hit && (hit === last || last.contains(hit))),
      documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth,
      viewport: document.documentElement.clientWidth
    };
  }, selector);
}

async function activeElement(page: Page) {
  return page.evaluate(() => {
    const element = document.activeElement;
    return { tag: element?.tagName, id: element?.id, role: element?.getAttribute('role'), label: element?.getAttribute('aria-label'), text: element?.textContent?.trim().slice(0, 100) };
  });
}

async function tabUntil(page: Page, reached: () => Promise<boolean>, trace: unknown[], limit: number) {
  for (let step = 0; step < limit; step++) {
    await page.keyboard.press('Tab');
    trace.push(await activeElement(page));
    if (await reached()) return;
  }
  throw new Error('Keyboard destination was not reached within ' + limit + ' Tab presses');
}

async function recordFocus(page: Page, region: Locator, selector: string, info: TestInfo, name: string) {
  const measured = await geometry(region, selector);
  const screenshot = await page.screenshot({ fullPage: false, scale: 'css', animations: 'disabled', caret: 'hide' });
  const png = PNG.sync.read(screenshot);
  const paintedOutlinePoints = measured.ringPoints.filter(point => {
    if (!point.unobscured) return false;
    const offset = (Math.floor(point.y) * png.width + Math.floor(point.x)) * 4;
    return png.data[offset + 3] === 255 && measured.outlineRgba[3] === 255 &&
      measured.outlineRgba.slice(0, 3).every((value, index) => Math.abs(png.data[offset + index] - value) <= 3);
  });
  await info.attach(name + '-geometry', { body: JSON.stringify({ ...measured, paintedOutlinePoints }, null, 2), contentType: 'application/json' });
  await info.attach(name + '-screen', { body: screenshot, contentType: 'image/png' });
  expect(png.width).toBe(390);
  expect(measured.focused).toBe(true);
  expect(measured.focusVisible).toBe(true);
  expect(measured.outlineWidth).toBeGreaterThanOrEqual(2);
  expect(measured.outlineStyle).not.toBe('none');
  expect(paintedOutlinePoints.length).toBeGreaterThanOrEqual(2);
  expect(measured.documentWidth).toBeLessThanOrEqual(measured.viewport + 1);
  expect(measured.bodyWidth).toBeLessThanOrEqual(measured.viewport + 1);
  return measured;
}

for (const scenario of cases) {
  test(scenario.name + ' table supports keyboard horizontal scrolling at 390px', async ({ page }, info) => {
    test.setTimeout(60000);
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 900 });
    await page.route('**/api/pro/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ isPro: false, plan: 'free', expiresAt: null }) }));
    await page.addInitScript(() => {
      const applications = Array.from({ length: 4 }, (_, index) => ({
        id: 'keyboard-table-' + index, company: 'Synthetic Company ' + (index + 1), position: 'Quality Engineer',
        status: index % 2 === 0 ? 'Interview' : 'Offer', url: '', source: 'Synthetic Source ' + (index + 1), jobCode: '',
        location: '', workMode: '', appliedAt: '2026-12-01', salary: '', notes: '', nextAction: '', deadline: '',
        createdAt: '2026-12-01T00:00:00.000Z', interviews: [], scorecard: {}
      }));
      localStorage.setItem('jobtrack.design.v1', JSON.stringify(applications));
      localStorage.setItem('jobtrack.sidebar.pinned', '1');
    });
    await page.goto(scenario.route, { waitUntil: 'domcontentloaded' });
    const region = page.getByRole('region', { name: scenario.region, exact: true });
    await expect(region).toHaveCount(1);
    await expect(region).toBeVisible();
    await expect(region).toHaveAccessibleName(scenario.region);
    await expect(region).toHaveAttribute('tabindex', '0');
    await expect(region.locator(scenario.lastText)).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready);
    const tabTrace: unknown[] = [];
    const scrollTrace: unknown[] = [];
    try {
      await tabUntil(page, () => region.evaluate(element => document.activeElement === element), tabTrace, 80);
      await expect(region).toBeFocused();
      const before = await recordFocus(page, region, scenario.lastText, info, 'before-arrows');
      expect(before.scrollWidth).toBeGreaterThan(before.clientWidth + 1);
      expect(before.scrollLeft).toBeLessThanOrEqual(1);
      expect(before.lastTextVisible).toBe(false);
      for (let step = 0; step < 60; step++) {
        const current = await geometry(region, scenario.lastText);
        if (current.lastTextVisible) break;
        await page.keyboard.press('ArrowRight');
        await expect.poll(() => region.evaluate(element => element.scrollLeft)).toBeGreaterThan(current.scrollLeft + .25);
        scrollTrace.push(await geometry(region, scenario.lastText));
      }
      await expect.poll(async () => (await geometry(region, scenario.lastText)).lastTextVisible).toBe(true);
      await expect(region).toBeFocused();
      const after = await recordFocus(page, region, scenario.lastText, info, 'after-arrows');
      expect(after.scrollLeft).toBeGreaterThan(before.scrollLeft + 1);
      expect(scrollTrace.length).toBeGreaterThan(0);
      await tabUntil(page, () => region.evaluate(element => {
        const active = document.activeElement;
        if (!(active instanceof HTMLElement) || active === document.body || element.contains(active)) return false;
        const box = active.getBoundingClientRect();
        const style = getComputedStyle(active);
        return box.width > 0 && box.height > 0 && style.visibility === 'visible';
      }), tabTrace, 12);
      await expect(region).not.toBeFocused();
      const departure = await geometry(region, scenario.lastText);
      expect(departure.documentWidth).toBeLessThanOrEqual(departure.viewport + 1);
      expect(departure.bodyWidth).toBeLessThanOrEqual(departure.viewport + 1);
      await info.attach('after-tab-away-geometry', { body: JSON.stringify({ ...departure, active: await activeElement(page) }, null, 2), contentType: 'application/json' });
      await info.attach('after-tab-away-screen', { body: await page.screenshot({ fullPage: false, scale: 'css', animations: 'disabled' }), contentType: 'image/png' });
    } finally {
      await info.attach('keyboard-trace', { body: JSON.stringify({ scenario, tabTrace, scrollTrace }, null, 2), contentType: 'application/json' });
    }
  });
}
