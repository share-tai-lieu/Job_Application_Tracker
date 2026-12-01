import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  synthesizePublicDossier,
  type PortfolioConfigDTO,
  DEFAULT_DISPLAY_SETTINGS
} from './domain';
import { portfolioRepository } from './data';

const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, value: string) => { storageMap.set(key, String(value)); },
  removeItem: (key: string) => { storageMap.delete(key); },
  clear: () => { storageMap.clear(); },
  get length() { return storageMap.size; },
  key: (index: number) => Array.from(storageMap.keys())[index] ?? null
};

describe('Career Search Portfolio & Public Dossier', () => {
  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('localStorage', localStorageMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('Pure Algorithms', () => {
    it('keeps profile details while omitting verification and heuristic metrics', () => {
      const config: PortfolioConfigDTO = {
        id: 'port-1',
        slug: 'nhat-tan-architect',
        title: 'Lead Architect',
        bio: 'Bio text',
        targetRoles: ['Lead Architect'],
        displaySettings: { ...DEFAULT_DISPLAY_SETTINGS, showTopSkills: true },
        isPublic: true,
        createdAt: '2026-10-25T00:00:00.000Z',
        updatedAt: '2026-10-25T00:00:00.000Z'
      };

      const dossier = synthesizePublicDossier(
        config,
        'Nhật Tân',
        [{ name: 'Go', category: 'Backend' }, { name: 'Kubernetes', category: 'DevOps' }]
      );

      expect(dossier.topSkills).toEqual([{ name: 'Go', category: 'Backend' }, { name: 'Kubernetes', category: 'DevOps' }]);
      expect(dossier).not.toHaveProperty('verificationFingerprint');
      expect(dossier).not.toHaveProperty('verifiedAt');
      expect(dossier).not.toHaveProperty('isVerified');
      expect(dossier).not.toHaveProperty('roadmapProgress');
      expect(dossier).not.toHaveProperty('simulationReadiness');
      expect(dossier).not.toHaveProperty('activeInterviewsCount');
    });

    it('honors privacy settings and anonymizes candidate name when configured', () => {
      const config: PortfolioConfigDTO = {
        id: 'port-2',
        slug: 'discreet-dev',
        title: 'Staff Engineer',
        bio: 'Senior developer looking for stealth transition',
        salaryExpectation: '70M - 90M VNĐ',
        targetRoles: ['Staff Backend Engineer'],
        displaySettings: {
          showInterviews: false,
          showSalaryExpectation: false,
          showRoadmapProgress: false,
          showTopSkills: true,
          showSimulationScore: false,
          anonymizeCandidateName: true
        },
        isPublic: true,
        createdAt: '2026-10-25T00:00:00.000Z',
        updatedAt: '2026-10-25T00:00:00.000Z'
      };

      const dossier = synthesizePublicDossier(
        config,
        'Trần Văn Bảo',
        [{ name: 'Distributed Systems', category: 'Architecture' }]
      );

      expect(dossier.candidateName).toContain('Kỹ sư T***');
      expect(dossier.salaryExpectation).toBeNull();
      expect(dossier.topSkills).toHaveLength(1);
      expect(dossier).not.toHaveProperty('activeInterviewsCount');
      expect(dossier).not.toHaveProperty('roadmapProgress');
      expect(dossier).not.toHaveProperty('simulationReadiness');
    });
  });

  describe('portfolioRepository in demoMode', () => {
    it('returns default portfolio configuration', async () => {
      const port = await portfolioRepository.getPortfolio();
      expect(port.id).toBeDefined();
      expect(port.title).toContain('Lead Software Architect');
      expect(port.slug).toBe('nhat-tan-lead');
      expect(port.displaySettings.showTopSkills).toBe(false);
      expect(port.displaySettings.showSalaryExpectation).toBe(false);
      expect(port.displaySettings.anonymizeCandidateName).toBe(true);
      expect(port.isPublic).toBe(false);
      expect(port.shareToken).toBeNull();
    });

    it('revokes the legacy demo share token and restores private defaults', async () => {
      storageMap.set('jobtrack_candidate_portfolio', JSON.stringify({
        id: 'legacy-demo',
        slug: 'legacy-demo',
        title: 'Legacy demo profile',
        bio: 'Stored demo content',
        targetRoles: ['Engineer'],
        displaySettings: {
          showInterviews: true,
          showSalaryExpectation: true,
          showRoadmapProgress: true,
          showTopSkills: true,
          showSimulationScore: true,
          anonymizeCandidateName: false
        },
        isPublic: true,
        shareToken: 'demo-share-token-12345',
        tokenExpiresAt: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z'
      }));

      const port = await portfolioRepository.getPortfolio();
      expect(port.isPublic).toBe(false);
      expect(port.shareToken).toBeNull();
      expect(port.displaySettings).toEqual(DEFAULT_DISPLAY_SETTINGS);
      await expect(portfolioRepository.getPublicDossier('demo-share-token-12345')).resolves.toBeNull();
    });

    it('updates portfolio configuration and persists to storage', async () => {
      const updated = await portfolioRepository.updatePortfolio({
        title: 'Chief Technology Officer',
        location: 'Đà Nẵng',
        salaryExpectation: '120.000.000 VNĐ'
      });

      expect(updated.title).toBe('Chief Technology Officer');
      expect(updated.location).toBe('Đà Nẵng');

      const reloaded = await portfolioRepository.getPortfolio();
      expect(reloaded.title).toBe('Chief Technology Officer');
    });

    it('generates share token and retrieves public dossier view', async () => {
      const privateDossier = await portfolioRepository.getPublicDossier('demo-tok-never-issued');
      expect(privateDossier).toBeNull();

      const tokenInfo = await portfolioRepository.generateToken(14);
      expect(tokenInfo.token).toBeDefined();
      expect(tokenInfo.publicUrl).toContain(tokenInfo.token);
      expect(tokenInfo.expiresAt).toBeDefined();

      const publicDossier = await portfolioRepository.getPublicDossier(tokenInfo.token);
      expect(publicDossier).not.toBeNull();
      expect(publicDossier?.title).toBeDefined();
      expect(publicDossier).not.toHaveProperty('verificationFingerprint');
      expect(publicDossier).not.toHaveProperty('isVerified');
      expect(publicDossier).not.toHaveProperty('simulationReadiness');
      expect(publicDossier).not.toHaveProperty('activeInterviewsCount');
    });

    it('revokes share token immediately', async () => {
      const tokenInfo = await portfolioRepository.generateToken(7);
      const res = await portfolioRepository.getPublicDossier(tokenInfo.token);
      expect(res).not.toBeNull();

      await portfolioRepository.revokeToken();

      const expiredRes = await portfolioRepository.getPublicDossier(tokenInfo.token);
      expect(expiredRes).toBeNull();
    });
  });
});
