import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const OUT = resolve('snapshots/g35');

async function enterDemo(page: Page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('jobtrack.sidebar.pinned', '1'); } catch { return; }
  });
  await page.goto('/');
  await page.waitForTimeout(800);
  const demo = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demo.count()) {
    await demo.click();
    await page.waitForTimeout(900);
  }
}

test('ats studio shows 5 sub-scores honestly and drops golden threshold claims', async ({ page }) => {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await enterDemo(page);

  await page.goto('/#f/resumeOptimizer');
  await page.getByRole('button', { name: 'Chọn CV mẫu' }).click();
  await page.getByRole('button', { name: 'Chọn JD mẫu' }).click();
  await expect(page.getByRole('button', { name: /Bắt đầu Chẩn đoán/i })).toBeVisible();

  await page.getByRole('button', { name: /Bắt đầu Chẩn đoán/i }).click();
  await expect(page.locator('.optimizer-score-banner')).toBeVisible();

  const bannerText = await page.locator('.optimizer-score-banner').innerText();
  expect(bannerText).toContain('ĐỘ KHỚP CV — JD');
  expect(bannerText).toContain('1. Từ khoá JD');
  expect(bannerText).toContain('2. Kỹ năng kỹ thuật');
  expect(bannerText).toContain('3. Khớp chức danh');
  expect(bannerText).toContain('4. Cấu trúc 3 mục');
  expect(bannerText).toContain('5. Chất lượng bullet');
  expect(bannerText).not.toContain('Ngưỡng vàng');
  expect(bannerText).not.toContain('Điểm ATS');

  await page.screenshot({ path: resolve(OUT, 'ats-studio.png'), animations: 'disabled', fullPage: true });

  await page.getByRole('button', { name: /3\. Xem trước/i }).click();
  const previewText = await page.locator('.preview-status-pill').innerText();
  expect(previewText).toContain('Độ khớp CV — JD');
  expect(previewText).not.toContain('Ngưỡng vàng');
  expect(previewText).not.toContain('Điểm ATS');
});

test('ats studio reports unscored components when job title and bullets are missing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await enterDemo(page);

  await page.goto('/#f/resumeOptimizer');
  await page.getByRole('button', { name: 'Chọn CV mẫu' }).click();
  await page.getByRole('button', { name: 'Chọn JD mẫu' }).click();
  await expect(page.getByRole('button', { name: /Bắt đầu Chẩn đoán/i })).toBeVisible();

  const inputs = page.locator('.optimizer-job-picker-bar input[type="text"]');
  await inputs.nth(0).fill('');
  const textareas = page.locator('.optimizer-split-editor textarea');
  await textareas.nth(0).fill('Kỹ sư phần mềm làm TypeScript và PostgreSQL trong 3 năm qua tại dự án web.');
  await textareas.nth(1).fill('Cần lập trình viên có kinh nghiệm TypeScript, React, PostgreSQL và Docker.');

  await page.getByRole('button', { name: /Bắt đầu Chẩn đoán/i }).click();
  await expect(page.locator('.optimizer-unscored-box')).toBeVisible();

  const bannerText = await page.locator('.optimizer-score-banner').innerText();
  expect(bannerText).toContain('Chưa chấm');
  expect(bannerText).toContain('chưa thể chấm');
  expect(bannerText).toContain('Thiếu chức danh từ JD');
});

test('ats studio starts with blank user data and applies sample data only on request', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/#f/resumeOptimizer');
  const textareas = page.locator('.optimizer-split-editor textarea');
  await expect(textareas.nth(0)).toHaveValue('');
  await expect(textareas.nth(1)).toHaveValue('');
  await page.getByRole('button', { name: 'Chọn CV mẫu' }).click();
  await expect(textareas.nth(0)).not.toHaveValue('');
  await expect(textareas.nth(1)).toHaveValue('');
});
