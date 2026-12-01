import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { repository, downloadApplicationsCsv } from './data';
import { emptyDraft, type Application, type Status } from './domain';
import { ApiError } from './transport';
import { KEY } from './repositories/storage';

const map = new Map<string, string>();
const mockStorage = {
  getItem: (key: string) => map.get(key) || null,
  setItem: (key: string, val: string) => map.set(key, val),
  removeItem: (key: string) => map.delete(key),
  clear: () => map.clear()
};

beforeEach(() => {
  map.clear();
  vi.stubGlobal('localStorage', mockStorage);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Bulk Operations & Timeline repository', () => {
  it('bulkUpdateStatus updates status for multiple applications in demo mode', async () => {
    const list = seedQaApplications(['Saved', 'Saved']);
    expect(list.length).toBeGreaterThanOrEqual(2);

    const ids = [list[0].id, list[1].id];
    const res = await repository.bulkUpdateStatus(ids, 'Applied');

    expect(res.affectedCount).toBe(2);
    expect(res.ids).toEqual(ids);

    const updated = await repository.list();
    const app0 = updated.find(a => a.id === ids[0]);
    const app1 = updated.find(a => a.id === ids[1]);
    expect(app0?.status).toBe('Applied');
    expect(app1?.status).toBe('Applied');
  });

  it('bulkMoveToTrash moves applications to trash store in demo mode', async () => {
    const initialList = await repository.list();
    expect(initialList.length).toBeGreaterThanOrEqual(1);

    const targetId = initialList[0].id;
    const res = await repository.bulkMoveToTrash([targetId]);

    expect(res.affectedCount).toBe(1);

    const remaining = await repository.list();
    expect(remaining.some(a => a.id === targetId)).toBe(false);

    const trash = await repository.listTrash();
    expect(trash.some(a => a.id === targetId)).toBe(true);
  });

  it('getTimeline derives activity items for application', async () => {
    const list = await repository.list();
    const app = list[0];

    const timeline = await repository.getTimeline(app.id);
    expect(Array.isArray(timeline)).toBe(true);
    expect(timeline.length).toBeGreaterThanOrEqual(1);

    const createdEvent = timeline.find(e => e.type === 'created');
    expect(createdEvent).toBeDefined();
    expect(createdEvent?.title).toContain('Khởi tạo');
  });

  it('downloadApplicationsCsv invokes blob URL generation without error', () => {
    const mockClick = vi.fn();
    const mockAppendChild = vi.fn();
    const mockRemoveChild = vi.fn();

    vi.stubGlobal('document', {
      createElement: () => ({
        set href(val: string) {},
        set download(val: string) {},
        click: mockClick
      }),
      body: {
        appendChild: mockAppendChild,
        removeChild: mockRemoveChild
      }
    });

    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock-url'),
      revokeObjectURL: vi.fn()
    });

    const mockApps: Application[] = [
      {
        id: 'test-1',
        company: 'FPT Software',
        position: 'React Lead',
        url: 'https://example.com/job',
        source: 'LinkedIn',
        jobCode: 'FPT-1',
        location: 'Hà Nội',
        workMode: 'Hybrid',
        appliedAt: '2026-10-20',
        salary: '40 triệu',
        notes: 'Test note',
        nextAction: 'Lên lịch phỏng vấn',
        deadline: '2026-10-25T17:00:00Z',
        status: 'Interview',
        interviews: [],
        createdAt: '2026-10-18T00:00:00Z'
      }
    ];

    expect(() => downloadApplicationsCsv(mockApps, 'test.csv')).not.toThrow();
    expect(mockClick).toHaveBeenCalled();
  });
});

function seedQaApplications(statuses: Status[]) {
  const rows: Application[] = statuses.map((status, index) => ({
    ...emptyDraft, id: 'qa-app-' + index, company: 'Synthetic QA ' + index, position: 'Engineer', status,
    createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-05T00:00:00Z',
    statusUpdatedAt: '2026-11-03T00:00:00Z', version: 7, interviews: [], priority: 'urgent', tags: [], scorecard: {}
  }));
  mockStorage.setItem(KEY, JSON.stringify(rows));
  return rows;
}

describe('QA002 demo lifecycle safeguards', () => {
  it('refuses an invalid single edit without writing storage', async () => {
    const [record] = seedQaApplications(['Offer']);
    const before = mockStorage.getItem(KEY);
    await expect(repository.save({ ...record, status: 'Saved' }, record.id)).rejects.toMatchObject({ status: 409, code: 'invalid_transition' });
    expect(mockStorage.getItem(KEY)).toBe(before);
  });

  for (const status of ['Rejected', 'Withdrawn'] as const) {
    it('requires explicit confirmation to reopen ' + status, async () => {
      const [record] = seedQaApplications([status]);
      const before = mockStorage.getItem(KEY);
      await expect(repository.save({ ...record, status: 'Applied' }, record.id)).rejects.toMatchObject({
        status: 409, code: 'reapply_confirmation_required', existing: { id: record.id, status }
      });
      expect(mockStorage.getItem(KEY)).toBe(before);
      await expect(repository.save({ ...record, status: 'Applied' }, record.id, { confirmReapply: false })).rejects.toBeInstanceOf(ApiError);
      expect(mockStorage.getItem(KEY)).toBe(before);
      const saved = await repository.save({ ...record, status: 'Applied' }, record.id, { confirmReapply: true });
      expect(saved.status).toBe('Applied');
      expect(saved.statusUpdatedAt).not.toBe(record.statusUpdatedAt);
      expect(saved.priority).toBe('urgent');
    });
  }

  it('preserves metadata and status timestamp on notes-only edits and permits initial Offer', async () => {
    const [record] = seedQaApplications(['Offer']);
    const saved = await repository.save({ ...record, notes: 'User edited note' }, record.id);
    expect(saved).toMatchObject({ status: 'Offer', notes: 'User edited note', priority: 'urgent', version: 7, statusUpdatedAt: record.statusUpdatedAt });
    const created = await repository.save({ ...emptyDraft, company: 'New synthetic', position: 'Engineer', status: 'Offer' });
    expect(created.status).toBe('Offer');
    expect(created.id).not.toBe(record.id);
  });

  it('partially updates only legal unique rows and leaves refused and noop records intact', async () => {
    const rows = seedQaApplications(['Saved', 'Offer', 'Rejected', 'Withdrawn', 'Applied']);
    const result = await repository.bulkUpdateStatus([...rows.map(r => r.id), rows[0].id, 'missing'], 'Applied');
    expect(result.affectedCount).toBe(1);
    expect(result.ids).toEqual([rows[0].id]);
    expect(result.rejected).toHaveLength(3);
    expect(result.rejected?.map(r => r.id)).toEqual(rows.slice(1, 4).map(r => r.id));
    for (const rejection of result.rejected || []) expect(rejection).toMatchObject({ company: expect.any(String), position: 'Engineer', to: 'Applied', reason: expect.any(String) });
    const stored = await repository.list();
    for (const row of rows.slice(1)) expect(stored.find(r => r.id === row.id)).toEqual(row);
    expect(stored.find(r => r.id === rows[0].id)).toMatchObject({ status: 'Applied', priority: 'urgent' });
    expect(stored.find(r => r.id === rows[0].id)?.statusUpdatedAt).not.toBe(rows[0].statusUpdatedAt);
  });

  it('returns an empty effect for noops and missing IDs without rewriting storage', async () => {
    const [record] = seedQaApplications(['Saved']);
    const before = mockStorage.getItem(KEY);
    expect(await repository.bulkUpdateStatus([record.id, record.id, 'missing'], 'Saved')).toMatchObject({ affectedCount: 0, ids: [] });
    expect(mockStorage.getItem(KEY)).toBe(before);
  });
});
