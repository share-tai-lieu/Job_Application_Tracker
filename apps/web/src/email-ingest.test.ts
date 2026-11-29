import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  parseEmailContent,
  generateIngestionProposal,
  type EmailIngestProposalDTO
} from './domain';
import { emailIngestRepository, repository } from './data';

const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, value: string) => { storageMap.set(key, String(value)); },
  removeItem: (key: string) => { storageMap.delete(key); },
  clear: () => { storageMap.clear(); },
  get length() { return storageMap.size; },
  key: (index: number) => Array.from(storageMap.keys())[index] ?? null
};

describe('Smart Email Ingestion', () => {
  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('localStorage', localStorageMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Pure NLP Extraction Algorithms', () => {
    it('extracts company, position, meeting link, and datetime from Vietnamese email', () => {
      const email = `Chào bạn,
Phòng Tuyển dụng Shopee trân trọng mời bạn tham gia vòng phỏng vấn vị trí Backend Developer.
Thời gian: 14:00 ngày 28/11/2026.
Phòng họp trực tuyến Google Meet: https://meet.google.com/abc-defg-hij
Trân trọng,
Nguyễn Mai Phương
Email: phuong@shopee.vn
SĐT: 0987654321`;

      const extracted = parseEmailContent(email, 'Thư mời phỏng vấn Shopee', 'hr@shopee.vn');

      expect(extracted.category).toBe('interview_invitation');
      expect(extracted.company).toBe('Shopee');
      expect(extracted.position).toBe('Backend Developer');
      expect(extracted.targetStatus).toBe('Interview');
      expect(extracted.interviewSchedule?.format).toBe('Google Meet');
      expect(extracted.interviewSchedule?.meetingUrl).toBe('https://meet.google.com/abc-defg-hij');
      expect(extracted.recruiter?.name).toBe('Nguyễn Mai Phương');
      expect(extracted.recruiter?.email).toBe('phuong@shopee.vn');
      expect(extracted.recruiter?.phone).toBe('0987654321');
    });

    it('proposes create_application when pipeline does not have matching company', () => {
      const extracted = parseEmailContent('Chúng tôi đã nhận được hồ sơ tại VinGroup vị trí AI Engineer.');
      const existingApps = [
        { id: '1', company: 'FPT Software', position: 'Developer', status: 'Applied' }
      ];

      const proposal = generateIngestionProposal(extracted, existingApps);
      expect(proposal.actionType).toBe('create_application');
      expect(proposal.matchedApplicationId).toBeNull();
      expect(proposal.proposedApplication?.company).toBe('VinGroup');
      expect(proposal.proposedApplication?.position).toBe('AI Engineer');
    });

    it('proposes schedule_interview only when the company and full role match', () => {
      const extracted = parseEmailContent('Thư mời phỏng vấn tại FPT Software vị trí Senior React Developer. 14:00 ngày 25/12/2026 qua https://meet.google.com/xyz-123');
      const existingApps = [
        { id: 'fpt-app-1', company: 'FPT Software', position: 'Senior React Developer', status: 'Applied' }
      ];

      const proposal = generateIngestionProposal(extracted, existingApps);
      expect(proposal.actionType).toBe('schedule_interview');
      expect(proposal.matchedApplicationId).toBe('fpt-app-1');
      expect(proposal.proposedApplication?.status).toBe('Interview');
      expect(proposal.proposedInterview).toBeDefined();
      expect(proposal.proposedInterview?.format).toBe('Google Meet');
    });
  });

  describe('Web Repository Integration (Demo Mode)', () => {
    it('analysis and unresolved proposals leave storage unchanged and never invoke a mutation', async () => {
      const before = Array.from(storageMap.entries());
      const proposal = await emailIngestRepository.parseEmail('Thư mời phỏng vấn tại Shopee. https://meet.google.com/fixture');
      expect(proposal.actionType).toBe('no_op');
      expect(Array.from(storageMap.entries())).toEqual(before);
      const list = vi.spyOn(repository, 'list');
      const save = vi.spyOn(repository, 'save');
      const interview = vi.spyOn(repository, 'interview');
      await expect(emailIngestRepository.applyProposal(proposal)).rejects.toThrow(/xác nhận/);
      expect(list).not.toHaveBeenCalled();
      expect(save).not.toHaveBeenCalled();
      expect(interview).not.toHaveBeenCalled();
      expect(Array.from(storageMap.entries())).toEqual(before);
    });

    it('invalid calendar dates reject before reading or mutating the demo pipeline', async () => {
      const proposal = generateIngestionProposal(parseEmailContent('Interview invitation at Shopee for position Backend Developer. 2026-12-05 at 14:00.'), []);
      proposal.proposedInterview!.at = '2026-02-30T14:00:00Z';
      const list = vi.spyOn(repository, 'list');
      const save = vi.spyOn(repository, 'save');
      await expect(emailIngestRepository.applyProposal(proposal)).rejects.toThrow(/Ngày giờ/);
      expect(list).not.toHaveBeenCalled();
      expect(save).not.toHaveBeenCalled();
      expect(storageMap.size).toBe(0);
    });

    it('a renamed company or full role requires fresh analysis without writing', async () => {
      const target = (await repository.list())[0];
      const proposal: EmailIngestProposalDTO = {
        actionType: 'update_status', confidenceScore: 80, matchedApplicationId: target.id,
        proposedApplication: { company: target.company, position: target.position, status: 'Applied' },
        summary: 'Fixture update', changesSummary: []
      };
      for (const changed of [{ company: 'Renamed company' }, { position: `${target.position} I` }]) {
        await repository.save({ ...target, ...changed }, target.id);
        const before = Array.from(storageMap.entries());
        const save = vi.spyOn(repository, 'save');
        await expect(emailIngestRepository.applyProposal(proposal)).rejects.toMatchObject({ status: 409 });
        expect(save).not.toHaveBeenCalled();
        expect(Array.from(storageMap.entries())).toEqual(before);
        save.mockRestore();
      }
    });

    it('email acknowledgement cannot demote an Offer or revive a Rejected application', async () => {
      const target = (await repository.list())[0];
      for (const status of ['Offer', 'Rejected'] as const) {
        await repository.save({ ...target, status }, target.id);
        const proposal: EmailIngestProposalDTO = {
          actionType: 'update_status', confidenceScore: 80, matchedApplicationId: target.id,
          proposedApplication: { company: target.company, position: target.position, status: 'Applied' },
          summary: 'Fixture acknowledgement', changesSummary: []
        };
        await emailIngestRepository.applyProposal(proposal);
        expect((await repository.list()).find(app => app.id === target.id)?.status).toBe(status);
      }
    });

    it('an explicitly confirmed interview retains terminal status and supplied timezone', async () => {
      const target = (await repository.list())[0];
      await repository.save({ ...target, status: 'Rejected' }, target.id);
      const proposal: EmailIngestProposalDTO = {
        actionType: 'schedule_interview', confidenceScore: 80, matchedApplicationId: target.id,
        proposedApplication: { company: target.company, position: target.position, status: 'Interview' },
        summary: 'Fixture interview', changesSummary: [], proposedInterview: {
          title: 'Confirmed interview fixture', at: '2026-12-05T09:00:00+09:00', timezone: 'Asia/Tokyo', format: 'Online', location: 'Confirmed room'
        }
      };
      await emailIngestRepository.applyProposal(proposal);
      const updated = (await repository.list()).find(app => app.id === target.id)!;
      expect(updated.status).toBe('Rejected');
      expect(updated.interviews.find(round => round.title === 'Confirmed interview fixture')).toMatchObject({ at: proposal.proposedInterview!.at, timezone: 'Asia/Tokyo' });
    });

    it('parseEmail reports a nonmatching full role without selecting another role at that company', async () => {
      const email = `Chào bạn,
Chúng tôi gửi lời mời phỏng vấn vị trí Senior Fullstack Engineer tại VNG Corporation.
Thời gian: 10:00 ngày 20/12/2026.
Phòng họp trực tuyến Zoom: https://zoom.us/j/123456789`;

      const proposal = await emailIngestRepository.parseEmail(email, 'Thư mời phỏng vấn VNG');
      expect(proposal).toBeDefined();
      expect(proposal.proposedApplication?.company).toBe('VNG Corporation');
      expect(proposal.proposedApplication?.position).toBe('Senior Fullstack Engineer');
      expect(proposal.actionType).toBe('no_op');
      expect(proposal.matchedApplicationId).toBeNull();
      expect(proposal.confidenceScore).toBe(0);
      expect(proposal.changesSummary.join(' ')).toMatch(/không khớp đúng vị trí/);
    });

    it('applyProposal creates a new application in demoMode', async () => {
      const proposal: EmailIngestProposalDTO = {
        actionType: 'create_application',
        confidenceScore: 90,
        matchedApplicationId: null,
        matchedCompany: null,
        matchedPosition: null,
        summary: 'Tạo mới hồ sơ Momo',
        proposedApplication: {
          company: 'MoMo',
          position: 'Mobile Developer',
          status: 'Applied',
          notes: 'Nộp qua referral'
        },
        proposedInterview: {
          title: 'Vòng 1 - HR Screening',
          at: '2026-11-20T10:00:00.000Z',
          timezone: 'Asia/Ho_Chi_Minh',
          format: 'Online',
          location: 'https://meet.google.com/momo-meet'
        },
        changesSummary: ['Tạo mới hồ sơ tại MoMo']
      };

      const result = await emailIngestRepository.applyProposal(proposal);
      expect(result.success).toBe(true);
      expect(result.actionTaken).toBe('create_application');
      expect(result.applicationId).toBeDefined();

      const apps = await repository.list();
      const created = apps.find(a => a.id === result.applicationId);
      expect(created).toBeDefined();
      expect(created?.company).toBe('MoMo');
      expect(created?.interviews.length).toBe(1);
    });

    it('applyProposal updates status and schedules interview for existing application', async () => {
      const apps = await repository.list();
      const target = apps[0];
      expect(target).toBeDefined();

      const proposal: EmailIngestProposalDTO = {
        actionType: 'schedule_interview',
        confidenceScore: 95,
        matchedApplicationId: target.id,
        matchedCompany: target.company,
        matchedPosition: target.position,
        summary: `Lên lịch phỏng vấn ${target.company}`,
        proposedApplication: {
          company: target.company,
          position: target.position,
          status: 'Interview'
        },
        proposedInterview: {
          title: 'Vòng 2 - Technical Deep Dive',
          at: '2026-11-25T14:30:00.000Z',
          timezone: 'Asia/Ho_Chi_Minh',
          format: 'Online',
          location: 'https://meet.google.com/tech-v2'
        },
        changesSummary: ['Cập nhật trạng thái sang Interview']
      };

      const result = await emailIngestRepository.applyProposal(proposal);
      expect(result.success).toBe(true);
      expect(result.applicationId).toBe(target.id);

      const reloadedApps = await repository.list();
      const updated = reloadedApps.find(a => a.id === target.id);
      expect(updated?.status).toBe('Interview');
      expect(updated?.interviews.some(i => i.title.includes('Technical Deep Dive'))).toBe(true);
    });
  });
});
