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

test('CV and JD comparison reports keyword presence without claiming an ATS score', async ({ page }) => {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await enterDemo(page);

  await page.goto('/#f/resumeOptimizer');
  await page.getByRole('button', { name: 'Chọn CV mẫu' }).click();
  await page.getByRole('button', { name: 'Chọn JD mẫu' }).click();
  await expect(page.getByRole('button', { name: 'Đối chiếu từ khóa', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Đối chiếu từ khóa', exact: true }).click();
  await expect(page.locator('.optimizer-score-banner')).toBeVisible();

  const studioText = await page.locator('.optimizer-studio-view').innerText();
  expect(studioText).toContain('Đối chiếu cụm từ giữa CV và JD');
  expect(studioText).toContain('Từ khóa trong JD');
  expect(studioText).toContain('Chưa thấy trong CV');
  expect(studioText).toContain('Chỉnh sửa gạch đầu dòng');
  expect(await page.locator('.optimizer-keyword-pill.matched').count()).toBeGreaterThan(0);
  expect(await page.locator('.optimizer-keyword-pill.missing').count()).toBeGreaterThan(0);
  expect(studioText).not.toContain('Điểm ATS');
  expect(studioText).not.toContain('Ngưỡng vàng');
  expect(studioText).not.toContain('Google X-Y-Z');
  expect(studioText).not.toContain('1. Từ khoá JD');
  expect(studioText).not.toContain('5 thành phần có trọng số');

  await page.screenshot({ path: resolve(OUT, 'ats-studio.png'), animations: 'disabled', fullPage: true });

  await page.getByRole('button', { name: /3\. Xem trước/i }).click();
  const previewText = await page.locator('.optimizer-preview-view').innerText();
  expect(previewText).toContain('Bản xem trước phản ánh nội dung CV gốc cùng các chỉnh sửa bạn đã nhập.');
  expect(previewText).not.toContain('Điểm ATS');
  expect(previewText).not.toContain('%');
});

test('partial input still produces only a keyword comparison and no score or verdict', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await enterDemo(page);

  await page.goto('/#f/resumeOptimizer');
  await page.getByRole('button', { name: 'Chọn CV mẫu' }).click();
  await page.getByRole('button', { name: 'Chọn JD mẫu' }).click();
  await expect(page.getByRole('button', { name: 'Đối chiếu từ khóa', exact: true })).toBeVisible();

  const inputs = page.locator('.optimizer-job-picker-bar input[type="text"]');
  await inputs.nth(0).fill('');
  const textareas = page.locator('.optimizer-split-editor textarea');
  await textareas.nth(0).fill('Kỹ sư phần mềm làm TypeScript và PostgreSQL trong 3 năm qua tại dự án web.');
  await textareas.nth(1).fill('Cần lập trình viên có kinh nghiệm TypeScript, React, PostgreSQL và Docker.');

  await page.getByRole('button', { name: 'Đối chiếu từ khóa', exact: true }).click();
  const studioText = await page.locator('.optimizer-studio-view').innerText();
  expect(studioText).toContain('Đối chiếu cụm từ giữa CV và JD');
  expect(studioText).toContain('Từ khóa trong JD');
  expect(studioText).not.toContain('chưa thể chấm');
  expect(studioText).not.toContain('Điểm ATS');
  expect(studioText).not.toContain('Độ khớp CV — JD');
});

test('CV and JD start blank and sample data is used only after explicit selection', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/#f/resumeOptimizer');
  const textareas = page.locator('.optimizer-split-editor textarea');
  await expect(textareas.nth(0)).toHaveValue('');
  await expect(textareas.nth(1)).toHaveValue('');
  await page.getByRole('button', { name: 'Chọn CV mẫu' }).click();
  await expect(textareas.nth(0)).not.toHaveValue('');
  await expect(textareas.nth(1)).toHaveValue('');
});
