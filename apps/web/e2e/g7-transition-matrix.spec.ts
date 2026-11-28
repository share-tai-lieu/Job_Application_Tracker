import { test, expect } from '@playwright/test';
import { emptyDraft, statuses, type Status } from '../src/domain';

const expectedTargets: Record<Status, Status[]> = {
  Saved: ['Applied', 'Withdrawn'],
  Applied: ['Screening', 'Interview', 'Rejected', 'Withdrawn'],
  Screening: ['Interview', 'Rejected', 'Withdrawn'],
  Interview: ['Offer', 'Rejected', 'Withdrawn'],
  Offer: ['Rejected', 'Withdrawn'],
  Rejected: ['Applied', 'Withdrawn'],
  Withdrawn: ['Applied', 'Rejected']
};

for (const from of statuses) {
  for (const to of statuses) {
    test(`transition ${from} -> ${to}`, async ({ page }) => {
      const app = { ...emptyDraft, id: 'g7-transition', company: 'G7 synthetic company', position: 'Synthetic position', status: from, createdAt: '2026-01-01T00:00:00Z', interviews: [] };
      await page.addInitScript(record => {
        localStorage.setItem('jobtrack.design.v1', JSON.stringify([record]));
      }, app);
      await page.goto('/#application/g7-transition');
      const select = page.getByLabel('Đổi trạng thái hồ sơ');
      await expect(select).toHaveValue(from);
      const allowed = expectedTargets[from].includes(to);
      if (from === to) {
        await expect(select.locator(`option[value="${to}"]`)).toBeEnabled();
        await expect(select).toHaveValue(from);
        return;
      }
      if (!allowed) {
        await expect(select.locator(`option[value="${to}"]`)).toBeDisabled();
        await expect(select).toHaveValue(from);
        return;
      }
      await page.evaluate(async () => {
        const moduleUrl = '/src/data.ts';
        const { repository } = await import(moduleUrl);
        const save = repository.save.bind(repository);
        (window as unknown as { g7Saves: unknown[] }).g7Saves = [];
        repository.save = async (...args: any[]) => {
          (window as unknown as { g7Saves: unknown[] }).g7Saves.push(args);
          return save(...args);
        };
      });
      const reapply = ['Rejected', 'Withdrawn'].includes(from) && to === 'Applied';
      const dialogs: string[] = [];
      page.on('dialog', async dialog => { dialogs.push(dialog.message()); await dialog.accept(); });
      await select.selectOption(to);
      await expect(select).toHaveValue(to);
      const writes = await page.evaluate(() => (window as unknown as { g7Saves: any[] }).g7Saves);
      expect(writes).toHaveLength(1);
      expect(writes[0][0].status).toBe(to);
      if (reapply) {
        expect(dialogs).toHaveLength(1);
        expect(writes[0][2].confirmReapply).toBe(true);
      } else {
        expect(dialogs).toHaveLength(0);
      }
    });
  }
}

for (const from of ['Rejected', 'Withdrawn'] as const) {
  test(`cancel reapplication from ${from} preserves the existing record`, async ({ page }) => {
    const app = { ...emptyDraft, id: 'g7-cancel', company: 'G7 synthetic company', position: 'Synthetic position', status: from, createdAt: '2026-01-01T00:00:00Z', interviews: [] };
    await page.addInitScript(record => { localStorage.setItem('jobtrack.design.v1', JSON.stringify([record])); }, app);
    await page.goto('/#application/g7-cancel');
    const select = page.getByLabel('Đổi trạng thái hồ sơ');
    await expect(select).toHaveValue(from);
    page.once('dialog', dialog => dialog.dismiss());
    await select.selectOption('Applied');
    await expect(select).toHaveValue(from);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('jobtrack.design.v1')!)[0].status)).toBe(from);
  });
}
