import { test, expect, type Page } from '@playwright/test';

async function openCoach(page: Page) {
  await page.goto('/#interviews');
  const trigger = page.locator('.agenda-card').filter({ hasText: 'Trao đổi với HR' }).locator('.agenda-mock-btn');
  await trigger.click();
  await expect(page).toHaveURL(/#f\/coach\?appId=.+&interviewId=.+/);
  await expect(page.locator('#candidate-answer-input')).toBeVisible();
  return page.url();
}

for (const width of [320, 390, 768, 1440]) {
  test(`Coach reflows and exposes expanded feedback at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openCoach(page);
    await expect(page.locator('main h1')).toHaveCount(1);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/#f\/coach/);
    await page.getByLabel('Thực hành trả lời của bạn:').fill('Trong dự án trước, tôi cần giảm độ trễ. Tôi đo hiệu năng, sửa truy vấn và thêm bộ nhớ đệm. Kết quả giảm 40% thời gian phản hồi.');
    await page.getByRole('button', { name: 'Chấm điểm & Nhận xét AI' }).click();
    await expect(page.getByRole('region', { name: 'Kết quả đánh giá câu trả lời' })).toBeVisible();
    await page.getByRole('button', { name: 'Xem câu trả lời chuẩn mực' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    for (const selector of ['.star-grid', '.sandbox-actions-bar', '.mock-evaluation-report']) {
      const box = await page.locator(selector).boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x || 0) + (box?.width || 0)).toBeLessThanOrEqual(width + 1);
    }
    await page.screenshot({ path: `snapshots/coach/expanded-${width}.png`, fullPage: true, animations: 'disabled' });
  });
}

test('Coach keeps calendar filters, checks, scroll and trigger on return', async ({ page }) => {
  await page.goto('/#interviews');
  await page.getByRole('button', { name: /Sắp tới/ }).click();
  const card = page.locator('.agenda-card').filter({ hasText: 'Vòng kỹ thuật' });
  const checkbox = card.getByRole('button', { name: /Đánh dấu việc:/ }).nth(0);
  await checkbox.click();
  await expect(checkbox).toHaveAttribute('aria-pressed', 'true');
  const trigger = card.locator('.agenda-mock-btn');
  const triggerId = await trigger.getAttribute('id');
  await trigger.scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => scrollY);
  await trigger.click();
  await expect(page.locator('#candidate-answer-input')).toBeVisible();
  await page.reload();
  await expect(page.locator('#candidate-answer-input')).toBeVisible();
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#interviews$/);
  await expect(page.getByRole('button', { name: /Sắp tới/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(checkbox).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(`[id="${triggerId}"]`)).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(scroll, 0);
});

test('Coach deep links and question selection survive reload without saving drafts', async ({ page }) => {
  await openCoach(page);
  await page.getByRole('button', { name: 'Hành vi STAR', exact: true }).click();
  await expect(page).toHaveURL(/category=behavioral/);
  const url = page.url();
  const question = await page.locator('.mock-question-title').innerText();
  await page.reload();
  await expect(page.locator('.mock-question-title')).toHaveText(question);
  await expect(page).toHaveURL(url);
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#interviews$/);
});

test('Coach rejects mismatched or missing IDs without generating questions', async ({ page }) => {
  for (const query of ['appId=missing&interviewId=round-1', 'appId=demo-2&interviewId=round-1', 'appId=demo-1']) {
    await page.goto(`/#f/coach?${query}`);
    await expect(page.getByRole('heading', { name: 'Không tìm thấy vòng phỏng vấn' })).toBeVisible();
    await expect(page.locator('#candidate-answer-input')).toHaveCount(0);
  }
});

test('Coach blocks dirty question, category, Back and navigation until confirmed', async ({ page }) => {
  await page.goto('/#interviews');
  await page.evaluate(async () => {
    const moduleUrl = '/src/data.ts';
    const { aiRepository } = await import(moduleUrl);
    const original = aiRepository.getInterviewPrep;
    aiRepository.getInterviewPrep = async (input: unknown) => {
      const prep = await original(input);
      const question = prep.questions.find((item: { category: string }) => item.category === 'technical');
      return { ...prep, questions: [...prep.questions, { ...question, id: 'second-technical' }] };
    };
  });
  await page.locator('.agenda-card').filter({ hasText: 'Trao đổi với HR' }).locator('.agenda-mock-btn').click();
  const answer = page.getByLabel('Thực hành trả lời của bạn:');
  await answer.fill('Bản nháp luyện tập chưa lưu.');
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('.mock-q-select-btn').nth(1).click();
  await expect(answer).toHaveValue('Bản nháp luyện tập chưa lưu.');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Hành vi STAR', exact: true }).click();
  await expect(answer).toHaveValue('Bản nháp luyện tập chưa lưu.');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(answer).toHaveValue('Bản nháp luyện tập chưa lưu.');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('navigation', { name: 'Điều hướng chính', exact: true }).getByRole('link', { name: /Ứng tuyển/ }).click();
  await expect(page).toHaveURL(/#f\/coach/);
  await expect(answer).toHaveValue('Bản nháp luyện tập chưa lưu.');
  await page.mouse.move(1000, 800);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#interviews$/);
});

test('Coach load, evaluation and conflict errors preserve drafts and can retry', async ({ page }) => {
  await page.goto('/#interviews');
  await expect(page.locator('.agenda-card')).toHaveCount(3);
  await page.evaluate(async () => {
    const moduleUrl = '/src/data.ts';
    const { aiRepository, interviewsRepository } = await import(moduleUrl);
    const prep = aiRepository.getInterviewPrep;
    const evaluate = aiRepository.evaluateInterviewAnswer;
    const update = interviewsRepository.updateInterview;
    (window as unknown as { retryCoachPrep: () => void }).retryCoachPrep = () => { aiRepository.getInterviewPrep = prep; };
    let evaluateFails = true;
    let saveFails = true;
    aiRepository.getInterviewPrep = async (input: unknown) => {
      throw new Error('Coach prep unavailable');
    };
    aiRepository.evaluateInterviewAnswer = async (input: unknown) => {
      if (evaluateFails) { evaluateFails = false; throw new Error('Coach evaluation unavailable'); }
      return evaluate(input);
    };
    interviewsRepository.updateInterview = async (...args: unknown[]) => {
      if (saveFails) { saveFails = false; throw new Error('Coach conflict: reload metadata and retry'); }
      return update(...args);
    };
  });
  await page.locator('.agenda-card').filter({ hasText: 'Trao đổi với HR' }).locator('.agenda-mock-btn').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Coach prep unavailable' })).toBeVisible();
  await page.evaluate(() => { (window as unknown as { retryCoachPrep: () => void }).retryCoachPrep(); });
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  const answer = page.getByLabel('Thực hành trả lời của bạn:');
  await answer.fill('Câu trả lời cần giữ lại sau lỗi tải và xung đột.');
  await page.getByRole('button', { name: 'Chấm điểm & Nhận xét AI' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Coach evaluation unavailable' })).toBeVisible();
  await expect(answer).toHaveValue('Câu trả lời cần giữ lại sau lỗi tải và xung đột.');
  await page.getByRole('button', { name: 'Chấm điểm & Nhận xét AI' }).click();
  await expect(page.getByRole('region', { name: 'Kết quả đánh giá câu trả lời' })).toBeVisible();
  await page.getByRole('button', { name: 'Lưu vào nội dung chuẩn bị' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Coach conflict:' })).toBeVisible();
  await expect(answer).toHaveValue('Câu trả lời cần giữ lại sau lỗi tải và xung đột.');
  await page.getByRole('button', { name: 'Lưu vào nội dung chuẩn bị' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu nội dung' })).toBeVisible();
});

test('Coach appends preparation twice and retains the answer', async ({ page }) => {
  await openCoach(page);
  await page.getByLabel('Thực hành trả lời của bạn:').fill('Câu trả lời cần giữ lại khi lưu gợi ý chuẩn bị.');
  const save = page.getByRole('button', { name: 'Lưu vào nội dung chuẩn bị' });
  await save.click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu nội dung' })).toBeVisible();
  await save.click();
  await expect(page.getByLabel('Thực hành trả lời của bạn:')).toHaveValue('Câu trả lời cần giữ lại khi lưu gợi ý chuẩn bị.');
  const preparations = await page.evaluate(() => {
    const apps = JSON.parse(localStorage.getItem('jobtrack.design.v1') || '[]');
    return apps.flatMap((app: { interviews: { preparation?: string }[] }) => app.interviews).map((round: { preparation?: string }) => round.preparation || '').join('\n');
  });
  expect(preparations.split('• Chuẩn bị:').length - 1).toBe(2);
});

test('Coach accepted query navigation and browser history select the matching category', async ({ page }) => {
  const url = await openCoach(page);
  const behavioral = `${url}&category=behavioral`;
  await page.evaluate(target => { location.hash = new URL(target).hash; }, behavioral);
  await expect(page.getByRole('button', { name: 'Hành vi STAR', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Kỹ thuật chuyên sâu', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await expect(page.getByRole('button', { name: 'Hành vi STAR', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('Coach session expiry preserves the mounted draft for reauthentication', async ({ page }) => {
  await openCoach(page);
  const answer = page.getByLabel('Thực hành trả lời của bạn:');
  await answer.fill('Bản nháp vẫn còn khi phiên làm việc hết hạn.');
  await page.evaluate(() => window.dispatchEvent(new Event('jobtrack:session-expired')));
  await expect(page.getByRole('dialog', { name: 'Xác thực lại phiên làm việc' })).toBeVisible();
  await expect(answer).toHaveValue('Bản nháp vẫn còn khi phiên làm việc hết hạn.');
  await expect(page).toHaveURL(/#f\/coach/);
});

test('Coach retains drafts when a background refresh fails', async ({ page }) => {
  await openCoach(page);
  const answer = page.getByLabel('Thực hành trả lời của bạn:');
  await answer.fill('Bản nháp vẫn còn khi kết nối bị gián đoạn.');
  await page.evaluate(async () => {
    const moduleUrl = '/src/data.ts';
    const { repository } = await import(moduleUrl);
    (window as unknown as { retryCoachRefresh: () => void }).retryCoachRefresh = () => { repository.list = original; };
    const original = repository.list;
    repository.list = async () => { throw new Error('Coach background unavailable'); };
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('alert').filter({ hasText: 'Coach background unavailable' })).toBeVisible();
  await expect(answer).toHaveValue('Bản nháp vẫn còn khi kết nối bị gián đoạn.');
  await page.evaluate(() => (window as unknown as { retryCoachRefresh: () => void }).retryCoachRefresh());
  await page.getByRole('button', { name: 'Thử đồng bộ lại', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Coach background unavailable' })).toHaveCount(0);
  await expect(answer).toHaveValue('Bản nháp vẫn còn khi kết nối bị gián đoạn.');
});

test('Detail AI opens contextual Coach without inventing an interview', async ({ page }) => {
  await page.goto('/#application/demo-0/ai');
  await page.getByRole('button', { name: 'Bắt đầu luyện phỏng vấn', exact: true }).click();
  await expect(page).toHaveURL(/#f\/coach\?appId=demo-0&scope=application/);
  await expect(page.locator('#candidate-answer-input')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Lưu vào nội dung chuẩn bị' })).toHaveCount(0);
  await expect(page.locator('.mock-role-title')).toContainText('FPT Software');
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(page).toHaveURL(/#application\/demo-0\/ai$/);
});
