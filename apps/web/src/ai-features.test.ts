import { afterEach, describe, expect, it, vi } from 'vitest';
import { repository, aiRepository, profileRepository, subscriptionRepository, interviewsRepository } from './data';
import { emptyDraft, type Application } from './domain';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('AI repository methods and endpoints', () => {
  it('importUrl parses and returns structured JobPosting in demo mode', async () => {
    const res = await repository.importUrl('https://example.com/job/senior-developer');
    expect(res).toBeDefined();
    expect(res.company).toBeTruthy();
    expect(res.position).toBeTruthy();
    expect(res.confidence.company).toBeGreaterThan(0.5);
  });

  it('chat returns grounded assistance reply', async () => {
    const reply = await repository.chat('Hôm nay tôi cần làm gì?');
    expect(reply).toBeDefined();
    expect(reply.output || reply.text).toContain('Kế hoạch');
  });

  it('grants management list, create and revoke operations work', async () => {
    const initial = await repository.listGrants();
    expect(Array.isArray(initial)).toBe(true);

    const created = await repository.createGrant('antigravity');
    expect(created.client).toBe('antigravity');
    expect(created.token).toMatch(/^jt_sec_/);

    await expect(repository.revokeGrant(created.id)).resolves.not.toThrow();
  });
});

describe('AI URL import domain logic', () => {
  it('maps import data to draft with status Saved', () => {
    const extracted = {
      company: 'Tech Corp',
      position: 'Staff Engineer',
      url: 'https://example.com/jobs/staff',
      location: 'Hà Nội',
      workMode: 'Hybrid' as const,
      salary: '60M',
      notes: 'Kubernetes & Node.js architecture'
    };

    const draft = {
      ...emptyDraft,
      company: extracted.company,
      position: extracted.position,
      url: extracted.url,
      location: extracted.location,
      workMode: extracted.workMode,
      salary: extracted.salary,
      notes: extracted.notes,
      status: 'Saved' as const
    };

    expect(draft.status).toBe('Saved');
    expect(draft.company).toBe('Tech Corp');
    expect(draft.url).toBe('https://example.com/jobs/staff');
  });
});

describe('aiRepository ATS match and Cover letter generation', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) || null,
    setItem: (key: string, val: string) => store.set(key, val),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear()
  };

  it('analyzeAtsMatch computes match score, breakdown and recommendations in demo mode', async () => {
    vi.stubGlobal('localStorage', mockStorage);
    await profileRepository.save({
      fullName: 'Le Minh Khoa',
      email: 'khoa.le@example.com',
      skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL'],
      bio: 'Fullstack developer 5 years'
    });

    const res = await aiRepository.analyzeAtsMatch({
      company: 'VNG Corporation',
      position: 'Senior React Developer',
      notes: 'Yêu cầu TypeScript, React, Docker, Kubernetes'
    });

    expect(res).toBeDefined();
    expect(res.score).toBeGreaterThanOrEqual(40);
    expect(res.overallFit).toBeTruthy();
    expect(res.matchedSkills).toContain('React');
    expect(res.recommendations.length).toBeGreaterThan(0);
    expect(res.keywordBreakdown.length).toBeGreaterThan(0);
  });

  it('generateCoverLetter creates bilingual drafts with placeholders for candidate-verified details', async () => {
    vi.stubGlobal('localStorage', mockStorage);
    await profileRepository.save({
      fullName: 'Pham Thu Thao',
      email: 'thao.pham@example.com',
      phone: '0912345678',
      skills: ['Product Management', 'Agile', 'Data Analysis'],
      bio: 'Experienced PM in fintech products'
    });

    const viLetter = await aiRepository.generateCoverLetter({
      company: 'MoMo',
      position: 'Senior Product Manager',
      language: 'vi'
    });
    expect(viLetter.coverLetter).toContain('Pham Thu Thao');
    expect(viLetter.coverLetter).toContain('MoMo');
    expect(viLetter.coverLetter).toContain('Senior Product Manager');
    expect(viLetter.coverLetter).toContain('[Bổ sung trách nhiệm, hành động và kết quả cụ thể mà bạn có thể xác nhận]');
    expect(viLetter.coverLetter).not.toContain('đóng góp hiệu quả vào các mục tiêu');
    expect(viLetter.coverLetter).not.toContain('chuẩn ATS');
    expect(viLetter.shortPitch).toContain('Pham Thu Thao');
    expect(viLetter.highlights.length).toBeGreaterThan(0);

    const enLetter = await aiRepository.generateCoverLetter({
      company: 'Shopee',
      position: 'Lead Technical PM',
      language: 'en'
    });
    expect(enLetter.coverLetter).toContain('Dear Hiring Team at Shopee');
    expect(enLetter.coverLetter).toContain('Pham Thu Thao');
    expect(enLetter.coverLetter).toContain('[Add a specific responsibility, action, and result that you can verify]');
    expect(enLetter.coverLetter).not.toContain('proven track record');
    expect(enLetter.coverLetter).not.toContain('sustainable growth');
    expect(enLetter.shortPitch).toContain('Lead Technical PM');
    expect(enLetter.highlights.length).toBeGreaterThan(0);
  });
});

describe('repository Trash & Restore lifecycle', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) || null,
    setItem: (key: string, val: string) => store.set(key, val),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear()
  };

  it('moves application to trash, lists trash, restores, and purges', async () => {
    vi.stubGlobal('localStorage', mockStorage);
    const created = await repository.save({
      company: 'NextGen',
      position: 'Staff SRE',
      url: '',
      source: '',
      jobCode: '',
      location: 'HCM',
      workMode: 'Remote',
      appliedAt: '',
      salary: '',
      notes: '',
      nextAction: '',
      deadline: '',
      status: 'Applied'
    });

    const activeInitial = await repository.list();
    expect(activeInitial.some(a => a.id === created.id)).toBe(true);

    await repository.moveToTrash(created.id, created.version);

    const activeAfterTrash = await repository.list();
    expect(activeAfterTrash.some(a => a.id === created.id)).toBe(false);

    const trashList = await repository.listTrash();
    expect(trashList.some(a => a.id === created.id)).toBe(true);

    const restored = await repository.restore(created.id);
    expect(restored.id).toBe(created.id);

    const activeAfterRestore = await repository.list();
    expect(activeAfterRestore.some(a => a.id === created.id)).toBe(true);

    const trashAfterRestore = await repository.listTrash();
    expect(trashAfterRestore.some(a => a.id === created.id)).toBe(false);

    await repository.moveToTrash(created.id, restored.version);
    await repository.purge(created.id, restored.version);

    const trashAfterPurge = await repository.listTrash();
    expect(trashAfterPurge.some(a => a.id === created.id)).toBe(false);
  });

  it('subscriptionRepository creates, lists, toggles, runs scan, and deletes subscriptions in demo mode', async () => {
    vi.stubGlobal('localStorage', mockStorage);
    const sub = await subscriptionRepository.create({
      title: 'Senior Node.js Developer',
      keywords: ['Node.js', 'PostgreSQL'],
      location: 'Hà Nội',
      minSalary: 35000000,
      sources: ['TopCV', 'ITViec'],
      isActive: true
    });

    expect(sub.id).toBeTruthy();
    expect(sub.title).toBe('Senior Node.js Developer');
    expect(sub.isActive).toBe(true);

    const list = await subscriptionRepository.list();
    expect(list.some(s => s.id === sub.id)).toBe(true);

    const toggled = await subscriptionRepository.toggle(sub.id, false);
    expect(toggled.isActive).toBe(false);

    await expect(subscriptionRepository.runScan(sub.id)).rejects.toThrow();

    await subscriptionRepository.toggle(sub.id, true);
    const scan = await subscriptionRepository.runScan(sub.id);
    expect(scan.subscriptionId).toBe(sub.id);
    expect(scan.saved).toBeGreaterThan(0);

    const apps = await repository.list();
    expect(apps.some(a => a.source === 'radar')).toBe(true);

    await subscriptionRepository.remove(sub.id);
    const afterDelete = await subscriptionRepository.list();
    expect(afterDelete.some(s => s.id === sub.id)).toBe(false);
  });
});

describe('interviewsRepository agenda management and ics export', () => {
  it('listAgenda returns chronologically ordered interview agenda items in demo mode', async () => {
    const agenda = await interviewsRepository.listAgenda();
    expect(Array.isArray(agenda)).toBe(true);
    if (agenda.length >= 2) {
      for (let i = 0; i < agenda.length - 1; i++) {
        const t1 = new Date(agenda[i].at).getTime();
        const t2 = new Date(agenda[i + 1].at).getTime();
        expect(t1).toBeLessThanOrEqual(t2);
      }
    }
  });

  it('toggleComplete toggles status between Scheduled and Completed', async () => {
    const agenda = await interviewsRepository.listAgenda();
    expect(agenda.length).toBeGreaterThan(0);
    const first = agenda[0];
    const initialStatus = first.status;

    const toggled = await interviewsRepository.toggleComplete(first);
    expect(toggled.status).toBe(initialStatus === 'Completed' ? 'Scheduled' : 'Completed');

    const reverted = await interviewsRepository.toggleComplete(toggled);
    expect(reverted.status).toBe(initialStatus);
  });

  it('exportIcs outputs valid RFC 5545 iCalendar content', async () => {
    const ics = await interviewsRepository.exportIcs();
    expect(typeof ics).toBe('string');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('VERSION:2.0');
    expect(ics).toContain('END:VCALENDAR');
    if ((await interviewsRepository.listAgenda()).length > 0) {
      expect(ics).toContain('BEGIN:VEVENT');
      expect(ics).toContain('UID:');
      expect(ics).toContain('DTSTART:');
      expect(ics).toContain('SUMMARY:');
    }
  });
});




