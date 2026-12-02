import { test, expect, type Page } from '@playwright/test';

const SIDEBAR_PINNED = 'jobtrack.sidebar.pinned';

async function pinSidebarOpenBeforeBoot(page: Page) {
  await page.addInitScript((key) => {
    try {
      localStorage.setItem(key, '1');
    } catch {
      return;
    }
  }, SIDEBAR_PINNED);
}

async function enterDemo(page: Page) {
  await pinSidebarOpenBeforeBoot(page);
  await page.goto('/');
  await page.waitForTimeout(400);

  const demoButton = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demoButton.count()) {
    await demoButton.click();
    await page.waitForTimeout(700);
    return;
  }

  if (!page.url().includes('#dashboard')) {
    await page.goto('/#dashboard');
    await page.waitForTimeout(700);
  }
}

test.describe('G0-4 e2e — baseline behaviour', () => {
  test('1. sidebar labels are visible and not clipped', async ({ page }) => {
    await enterDemo(page);

    const nav = page.locator('aside.sidebar nav');
    await expect(nav, 'sidebar nav missing — did demo mode load?').toBeVisible();

    const labelSpans = nav.locator('a > span');
    const labelCount = await labelSpans.count();
    expect(labelCount, 'no nav label spans found').toBeGreaterThan(0);

    const firstLabelVisible = await labelSpans.first().isVisible();
    expect(firstLabelVisible, 'nav labels are display:none — sidebar still collapsed').toBeTruthy();

    const clipped: string[] = [];
    const measured: string[] = [];
    for (let i = 0; i < labelCount; i++) {
      const m = await labelSpans.nth(i).evaluate((el) => {
        const span = el as HTMLElement;
        return {
          text: (span.textContent || '').trim(),
          scrollWidth: span.scrollWidth,
          clientWidth: span.clientWidth,
          display: getComputedStyle(span).display,
        };
      });
      if (!m.text || m.display === 'none') continue;
      measured.push(`${m.text}:${m.clientWidth}/${m.scrollWidth}`);
      if (m.scrollWidth > m.clientWidth + 1) {
        clipped.push(`${m.text} (${m.scrollWidth}px > ${m.clientWidth}px)`);
      }
    }

    expect(measured.length, 'no label was measurable — test would pass vacuously').toBeGreaterThan(0);
    expect(clipped, `clipped sidebar labels: ${clipped.join(' | ')}`).toEqual([]);
  });

  test('2. opening an application reaches the detail view', async ({ page }) => {
    await enterDemo(page);
    await page.goto('/#applications');
    await page.waitForTimeout(900);

    const firstApplicationName = page.locator('.application-name').first();
    const rowCount = await firstApplicationName.count();
    expect(rowCount, 'no application rows in demo data').toBeGreaterThan(0);

    await firstApplicationName.click();
    await page.waitForTimeout(900);

    expect(page.url(), 'did not navigate to a detail route').toMatch(/#application\//);
  });

  test('3. kanban lanes exist and are labelled', async ({ page }) => {
    await enterDemo(page);
    await page.goto('/#applications');
    await page.waitForTimeout(900);

    const pipelineTab = page.getByRole('button', { name: /Pipeline/i });
    if (await pipelineTab.count()) {
      await pipelineTab.click();
      await page.waitForTimeout(800);
    }

    const laneTitles = page.getByRole('region', { name: /^Pipeline năm trạng thái tự nhiên/ }).getByRole('heading', { level: 2 });
    const laneCount = await laneTitles.count();
    expect(laneCount, 'no kanban lanes rendered').toBeGreaterThanOrEqual(4);

    const titles: string[] = [];
    for (let i = 0; i < laneCount; i++) titles.push((await laneTitles.nth(i).innerText()).trim());

    const joinedTitles = titles.join(' | ');
    expect(joinedTitles, `terminal lane missing. lanes found: ${joinedTitles}`).toMatch(/đóng|từ chối|rút/i);
  });

  test('4. analytics never praises an account with no applications', async ({ page }) => {
    await enterDemo(page);
    await page.goto('/#analytics');
    await page.waitForTimeout(1400);

    const main = page.locator('main');
    await expect(main, 'analytics rendered nothing').toBeVisible();

    const pageText = await main.innerText();
    expect(pageText.trim().length, 'analytics page is blank (QA-006)').toBeGreaterThan(20);

    const showsPraise = /Tuyệt vời/i.test(pageText);
    const showsZeroApplications = /0\s*hồ sơ/i.test(pageText);
    if (showsPraise) {
      expect(showsZeroApplications, 'praise shown while account has zero applications (QA-005)').toBeFalsy();
    }
  });

  test('5. no horizontal scroll at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterDemo(page);
    await page.goto('/#applications');
    await page.waitForTimeout(1000);

    const documentSize = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));

    expect(
      documentSize.scrollWidth,
      `horizontal scroll: ${documentSize.scrollWidth} > ${documentSize.clientWidth}`
    ).toBeLessThanOrEqual(documentSize.clientWidth + 2);
  });
});
