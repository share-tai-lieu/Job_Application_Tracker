import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { contactRepository } from './data';
import { ApiError } from './transport';
import { CONTACTS_STORAGE_KEY, CONTACT_INTERACTIONS_STORAGE_KEY } from './repositories/contacts';

const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, value: string) => { storageMap.set(key, String(value)); },
  removeItem: (key: string) => { storageMap.delete(key); },
  clear: () => { storageMap.clear(); },
  get length() { return storageMap.size; },
  key: (index: number) => Array.from(storageMap.keys())[index] ?? null
};

describe('Contact & Networking CRM Repository (demoMode)', () => {
  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('localStorage', localStorageMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists initial contacts with calculated relationship health status', async () => {
    const list = await contactRepository.list();
    expect(list.length).toBeGreaterThanOrEqual(4);
    expect(list[0]).toHaveProperty('health');
    expect(list[0].health).toHaveProperty('daysSinceLastContact');
    expect(list[0].health).toHaveProperty('recommendedReconnectDays');
    expect(['healthy', 'due', 'dormant']).toContain(list[0].health.healthStatus);
  });

  it('filters contacts by search query across name, company, and role', async () => {
    const shopeeList = await contactRepository.list({ query: 'Shopee' });
    expect(shopeeList.length).toBeGreaterThanOrEqual(1);
    expect(shopeeList.every(c => c.company.includes('Shopee') || c.name.includes('Shopee'))).toBe(true);

    const recruiterList = await contactRepository.list({ type: 'recruiter' });
    expect(recruiterList.length).toBeGreaterThanOrEqual(1);
    expect(recruiterList.every(c => c.type === 'recruiter')).toBe(true);
  });

  it('retrieves single contact with interaction history and health evaluation', async () => {
    const contact = await contactRepository.get('cnt-demo-1');
    expect(contact).toBeDefined();
    expect(contact.contact.id).toBe('cnt-demo-1');
    expect(contact.contact.name).toBe('Nguyễn Hoàng Nam');
    expect(contact.interactions.length).toBeGreaterThanOrEqual(1);
    expect(contact.health.healthStatus).toBe('healthy');
  });

  it('throws 404 ApiError when retrieving non-existent contact', async () => {
    await expect(contactRepository.get('cnt-non-existent')).rejects.toThrow(ApiError);
  });

  it('creates new contact, prepends to list, and evaluates health', async () => {
    const created = await contactRepository.create({
      name: 'Võ Thị Thu Hà',
      company: 'MoMo (M-Service)',
      role: 'Head of People',
      type: 'recruiter',
      relationshipStrength: 'in_touch',
      email: 'ha.vo@momo.example.com',
      notes: 'Gặp tại hội thảo FinTech Vietnam 2026'
    });

    expect(created.id).toBeDefined();
    expect(created.name).toBe('Võ Thị Thu Hà');
    expect(created.company).toBe('MoMo (M-Service)');

    const fetched = await contactRepository.get(created.id);
    expect(fetched.contact.name).toBe('Võ Thị Thu Hà');
    expect(fetched.health.healthStatus).toBe('healthy');
  });

  it('rejects invalid contact input with 422 ApiError', async () => {
    await expect(
      contactRepository.create({
        name: '',
        company: ''
      })
    ).rejects.toThrow(ApiError);
  });

  it('updates contact information and recalculates fields', async () => {
    const updated = await contactRepository.update('cnt-demo-3', {
      role: 'Chief Technology Officer (CTO)',
      relationshipStrength: 'advocate'
    });

    expect(updated.id).toBe('cnt-demo-3');
    expect(updated.role).toBe('Chief Technology Officer (CTO)');
    expect(updated.relationshipStrength).toBe('advocate');

    const fetched = await contactRepository.get('cnt-demo-3');
    expect(fetched.contact.role).toBe('Chief Technology Officer (CTO)');
    expect(fetched.contact.relationshipStrength).toBe('advocate');
  });

  it('adds interaction, prepends to timeline, and updates contact lastContactedAt', async () => {
    const newInteraction = await contactRepository.addInteraction('cnt-demo-1', {
      channel: 'coffee',
      summary: 'Gặp gỡ trực tiếp tại quán The Coffee House',
      details: 'Nam chia sẻ chi tiết về dự án thanh toán quốc tế và văn hóa engineering.',
      date: new Date().toISOString()
    });

    expect(newInteraction.id).toBeDefined();
    expect(newInteraction.channel).toBe('coffee');
    expect(newInteraction.summary).toContain('The Coffee House');

    const fetched = await contactRepository.get('cnt-demo-1');
    expect(fetched.interactions[0].id).toBe(newInteraction.id);
    expect(fetched.contact.lastContactedAt).toBe(newInteraction.date);
  });

  it('identifies contacts requiring reconnection or in dormant state', async () => {
    const dueList = await contactRepository.getReconnectDue();
    expect(dueList.length).toBeGreaterThanOrEqual(1);
    expect(dueList.some(c => c.health.isReconnectDue || c.health.isDormant)).toBe(true);
    expect(dueList.some(c => c.id === 'cnt-demo-2' || c.id === 'cnt-demo-4')).toBe(true);
  });

  it('deletes contact and cascades interaction cleanup', async () => {
    await contactRepository.delete('cnt-demo-4');
    const list = await contactRepository.list();
    expect(list.some(c => c.id === 'cnt-demo-4')).toBe(false);
    await expect(contactRepository.get('cnt-demo-4')).rejects.toThrow(ApiError);
  });
});

describe('QA047 chronological contact history', () => {
  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('localStorage', localStorageMock);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  async function seedContact(lastContactedAt?: string) {
    const contact = await contactRepository.create({ name: 'Synthetic Contact', company: 'Synthetic Company', lastContactedAt: '2026-11-28T12:00:00Z' });
    const rows = JSON.parse(storageMap.get(CONTACTS_STORAGE_KEY)!);
    rows.find((row: { id: string }) => row.id === contact.id).lastContactedAt = lastContactedAt;
    storageMap.set(CONTACTS_STORAGE_KEY, JSON.stringify(rows));
    storageMap.set(CONTACT_INTERACTIONS_STORAGE_KEY, JSON.stringify({}));
    return contact.id;
  }

  it('keeps an explicit newer date and list/detail health after first backfill and notes edit', async () => {
    const latest = '2026-11-28T12:00:00.000Z';
    const id = await seedContact(latest);
    const before = (await contactRepository.get(id)).health;
    await contactRepository.addInteraction(id, { channel: 'email', summary: 'Backfilled history', date: '2026-01-01T12:00:00Z' });
    await contactRepository.update(id, { notes: 'Unrelated note edit' });
    const detail = await contactRepository.get(id);
    const list = (await contactRepository.list()).find(row => row.id === id)!;
    expect(detail.contact.lastContactedAt).toBe(latest);
    expect(detail.health).toEqual(before);
    expect(detail.health).toEqual(list.health);
    expect(detail.health.daysSinceLastContact).toBe(3);
    expect(detail.contact.notes).toBe('Unrelated note edit');
  });

  it('initializes absent date then orders backfills and advances by actual offset-aware chronology', async () => {
    const id = await seedContact();
    const dates = ['2026-11-20T12:00:00Z', '2026-11-01T12:00:00Z', '2026-11-28T08:00:00-05:00', '2026-11-28T14:00:00+02:00', '2026-11-28T13:00:00Z'];
    for (const date of dates) await contactRepository.addInteraction(id, { channel: 'email', summary: 'Synthetic history', date });
    const detail = await contactRepository.get(id);
    expect(new Date(detail.contact.lastContactedAt!).toISOString()).toBe('2026-11-28T13:00:00.000Z');
    const times = detail.interactions.map(row => Date.parse(row.date));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(detail.health).toEqual((await contactRepository.list()).find(row => row.id === id)!.health);
  });

  it('sorts pre-existing stored history on retrieval and uses its newest event for detail health', async () => {
    const id = await seedContact('2026-01-01T00:00:00Z');
    const dates = ['2026-02-01T00:00:00Z', '2026-11-30T00:00:00Z', '2026-06-01T00:00:00Z'];
    storageMap.set(CONTACT_INTERACTIONS_STORAGE_KEY, JSON.stringify({ [id]: dates.map((date, index) => ({ id: 'old-' + index, contactId: id, channel: 'email', summary: 'Stored history', date })) }));
    const detail = await contactRepository.get(id);
    expect(detail.interactions.map(row => row.date)).toEqual([dates[1], dates[2], dates[0]]);
    expect(detail.health.daysSinceLastContact).toBe(1);
  });
});
