import { test, expect } from '@playwright/test';

async function enterDemo(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.waitForTimeout(800);
  const demo = page.getByRole('button', { name: /Khám phá giao diện/i });
  if (await demo.count()) {
    await demo.click();
    await page.waitForTimeout(900);
  }
}

test('interview practice presents sample questions and keeps saved answer history without readiness scores', async ({ page }) => {
  await enterDemo(page);
  await page.goto('/#f/simulation');
  await expect(page.getByRole('heading', { name: 'Luyện phỏng vấn' })).toBeVisible();
  await expect(page.getByText('Câu hỏi được tạo từ mẫu có sẵn, không dùng AI. Trang này hiển thị lịch sử luyện tập, không hiển thị điểm số hoặc xếp loại.')).toBeVisible();

  await page.getByRole('button', { name: 'Phiên Mới' }).click();
  await page.getByLabel(/Vị trí ứng tuyển/).fill('Backend Engineer');
  await page.getByLabel('Công ty mục tiêu (Target Company)').fill('Công ty ví dụ');
  await page.getByRole('button', { name: 'Bắt đầu luyện tập' }).click();

  const answer = 'Tôi làm rõ yêu cầu, phác thảo kiến trúc, giải thích các đánh đổi và nêu cách kiểm chứng kết quả.';
  for (let turn = 0; turn < 3; turn += 1) {
    await page.getByLabel('Câu trả lời của bạn:').fill(answer);
    await page.getByRole('button', { name: 'Lưu câu trả lời & tự rà soát' }).click();
    await expect(page.getByRole('heading', { name: 'Câu trả lời đã được lưu' })).toBeVisible();
    await expect(page.getByText(/\/100/)).toHaveCount(0);
    await expect(page.getByText(answer)).toBeVisible();
    if (turn < 2) {
      await page.getByRole('button', { name: 'Tiếp Tục Câu Tiếp Theo' }).click();
    } else {
      await page.getByRole('button', { name: 'Xem tổng kết buổi luyện tập' }).click();
    }
  }

  await expect(page.getByRole('heading', { name: 'Lịch sử câu hỏi và câu trả lời (3)' })).toBeVisible();
  await expect(page.locator('.simulation-report-view')).toContainText('Đã lưu 3 câu trả lời cùng thời gian thực hành. Phần tổng kết này chỉ hiển thị lịch sử luyện tập.');
  await expect(page.locator('.simulation-report-view')).toContainText(answer);
  await expect(page.locator('.simulation-report-view').getByText(/Xếp loại|High Risk|Ready|Strong Contender|Điểm Trung Bình|\/100/)).toHaveCount(0);
});
