import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'pg';
import { PortfolioService } from './portfolio-service.ts';

test('new portfolios keep optional fields private until token creation explicitly enables sharing', async () => {
  const statements: string[] = [];
  const now = new Date('2026-11-30T00:00:00.000Z');
  const fakePool = {
    query: async (sql: string, values: unknown[] = []) => {
      statements.push(sql);
      if (sql.includes('CREATE TABLE IF NOT EXISTS candidate_portfolios')) return { rows: [], rowCount: 0 };
      if (sql.includes('WHERE p.user_id = $1')) return { rows: [], rowCount: 0 };
      if (sql.includes('INSERT INTO candidate_portfolios')) {
        const displaySettings = JSON.parse(String(values[8]));
        return {
          rows: [{
            id: values[0], user_id: values[1], slug: values[2], title: values[3], bio: values[4],
            location: values[5], salary_expectation: values[6], target_roles: values[7],
            display_settings: displaySettings, is_public: false, share_token: null,
            token_expires_at: null, access_count: 0, last_accessed_at: null,
            created_at: now, updated_at: now
          }],
          rowCount: 1
        };
      }
      if (sql.includes('SET share_token = $1')) return { rows: [], rowCount: 1 };
      throw new Error(`Unexpected portfolio query: ${sql}`);
    }
  } as unknown as Pool;

  const service = new PortfolioService(fakePool);
  const portfolio = await service.getPortfolio('user-id');
  const schemaStatement = statements.find(statement => statement.includes('CREATE TABLE IF NOT EXISTS candidate_portfolios'));
  assert.ok(schemaStatement?.includes('is_public BOOLEAN NOT NULL DEFAULT false'));
  assert.equal(portfolio.isPublic, false);
  assert.equal(portfolio.displaySettings.showTopSkills, false);
  assert.equal(portfolio.displaySettings.showSalaryExpectation, false);
  assert.equal(portfolio.displaySettings.anonymizeCandidateName, true);
  assert.equal(portfolio.shareToken, null);

  const token = await service.generateToken('user-id', 30);
  assert.equal(token.isActive, true);
  const shareUpdate = statements.find(statement => statement.includes('SET share_token = $1'));
  assert.ok(shareUpdate?.includes('is_public = true'));
});

test('public dossier omits legacy heuristic fields when every stored display toggle is enabled', async () => {
  const statements: string[] = [];
  const now = new Date('2026-11-30T00:00:00.000Z');
  const row = {
    id: 'portfolio-id',
    user_id: 'user-id',
    slug: 'candidate-one',
    title: 'Software Engineer',
    bio: 'User supplied bio',
    location: 'Hanoi',
    salary_expectation: 'User supplied salary range',
    target_roles: ['Software Engineer'],
    display_settings: {
      showInterviews: true,
      showSalaryExpectation: true,
      showRoadmapProgress: true,
      showTopSkills: true,
      showSimulationScore: true,
      anonymizeCandidateName: true
    },
    is_public: true,
    share_token: 'share-token',
    token_expires_at: null,
    access_count: 0,
    last_accessed_at: null,
    created_at: now,
    updated_at: now,
    user_email: 'candidate@example.test'
  };
  const fakePool = {
    query: async (sql: string) => {
      statements.push(sql);
      if (sql.includes('WHERE p.share_token = $1')) return { rows: [row], rowCount: 1 };
      if (sql.includes('INSERT INTO portfolio_access_logs')) return { rows: [], rowCount: 1 };
      if (sql.includes("to_regclass('public.candidate_profiles')")) return { rows: [{ exists: true }], rowCount: 1 };
      if (sql.includes('SELECT skills FROM candidate_profiles')) return { rows: [{ skills: ['TypeScript'] }], rowCount: 1 };
      if (sql.includes("to_regclass('public.user_resumes')")) return { rows: [{ exists: false }], rowCount: 1 };
      if (sql.includes('CREATE TABLE IF NOT EXISTS candidate_portfolios')) return { rows: [], rowCount: 0 };
      throw new Error(`Unexpected portfolio query: ${sql}`);
    }
  } as unknown as Pool;

  const dossier = await new PortfolioService(fakePool).getPublicDossier('share-token');

  assert.ok(dossier);
  assert.deepEqual(dossier.topSkills, [{ name: 'TypeScript', category: 'Kỹ năng' }]);
  const publicSelect = statements.find(sql => sql.includes('WHERE p.share_token = $1')) || '';
  assert.doesNotMatch(publicSelect, /SELECT\s+p\.\*/i);
  assert.doesNotMatch(publicSelect, /p\.share_token\s*(?:,|\n|FROM)/i);
  assert.match(publicSelect, /CASE WHEN p\.display_settings ->> 'anonymizeCandidateName' = 'false'\s+THEN \(SELECT email FROM users WHERE id = p\.user_id\)/i);
  assert.doesNotMatch(publicSelect, /JOIN users/i);
  for (const field of ['roadmapProgress', 'simulationReadiness', 'activeInterviewsCount', 'verificationFingerprint', 'verifiedAt', 'isVerified']) {
    assert.equal(Object.hasOwn(dossier, field), false, `${field} must not be returned`);
  }
  assert.equal(statements.some(sql => /interviews|career_roadmaps|interview_simulation_sessions/i.test(sql)), false);
});

test('public dossier does not read skill sources unless the owner enables them', async () => {
  const statements: string[] = [];
  const now = new Date('2026-11-30T00:00:00.000Z');
  const row = {
    id: 'portfolio-id',
    user_id: 'user-id',
    slug: 'candidate-one',
    title: 'Software Engineer',
    bio: 'User supplied bio',
    location: 'Hanoi',
    salary_expectation: 'User supplied salary range',
    target_roles: ['Software Engineer'],
    display_settings: {},
    is_public: true,
    share_token: 'share-token',
    token_expires_at: null,
    access_count: 0,
    last_accessed_at: null,
    created_at: now,
    updated_at: now,
    user_email: 'candidate@example.test'
  };
  const fakePool = {
    query: async (sql: string) => {
      statements.push(sql);
      if (sql.includes('WHERE p.share_token = $1')) return { rows: [row], rowCount: 1 };
      if (sql.includes('INSERT INTO portfolio_access_logs')) return { rows: [], rowCount: 1 };
      if (sql.includes('CREATE TABLE IF NOT EXISTS candidate_portfolios')) return { rows: [], rowCount: 0 };
      throw new Error(`Unexpected portfolio query: ${sql}`);
    }
  } as unknown as Pool;

  const dossier = await new PortfolioService(fakePool).getPublicDossier('share-token');

  assert.ok(dossier);
  assert.deepEqual(dossier.topSkills, []);
  assert.equal(statements.some(sql => /candidate_profiles|user_resumes/.test(sql)), false);
  const publicSelect = statements.find(sql => sql.includes('WHERE p.share_token = $1')) || '';
  assert.match(publicSelect, /CASE WHEN p\.display_settings ->> 'showTopSkills' = 'true' THEN p\.user_id ELSE NULL END/i);
});

test('expired public dossier tokens are rejected before access logging', async () => {
  const statements: string[] = [];
  const row = {
    id: 'portfolio-id',
    user_id: null,
    slug: 'candidate-one',
    title: 'Software Engineer',
    bio: 'User supplied bio',
    location: null,
    salary_expectation: null,
    target_roles: [],
    display_settings: {},
    token_expires_at: new Date('2020-01-01T00:00:00.000Z')
  };
  const fakePool = {
    query: async (sql: string) => {
      statements.push(sql);
      if (sql.includes('WHERE p.share_token = $1')) return { rows: [row], rowCount: 1 };
      if (sql.includes('CREATE TABLE IF NOT EXISTS candidate_portfolios')) return { rows: [], rowCount: 0 };
      throw new Error(`Unexpected portfolio query: ${sql}`);
    }
  } as unknown as Pool;

  const dossier = await new PortfolioService(fakePool).getPublicDossier('expired-token');

  assert.equal(dossier, null);
  assert.equal(statements.some(sql => sql.includes('INSERT INTO portfolio_access_logs')), false);
});

test('legacy empty display settings inherit private defaults and retain stored choices', async () => {
  const now = new Date('2026-11-30T00:00:00.000Z');
  const row = {
    id: 'portfolio-id',
    user_id: 'user-id',
    slug: 'candidate-one',
    title: 'Software Engineer',
    bio: 'User supplied bio',
    location: 'Hanoi',
    salary_expectation: 'User supplied salary range',
    target_roles: ['Software Engineer'],
    display_settings: {},
    is_public: true,
    share_token: 'share-token',
    token_expires_at: null,
    access_count: 0,
    last_accessed_at: null,
    created_at: now,
    updated_at: now,
    user_email: 'candidate@example.test'
  };
  const fakePool = {
    query: async (sql: string) => {
      if (sql.includes('WHERE p.share_token = $1')) return { rows: [row], rowCount: 1 };
      if (sql.includes('INSERT INTO portfolio_access_logs')) return { rows: [], rowCount: 1 };
      if (sql.includes("to_regclass('public.candidate_profiles')")) return { rows: [{ exists: false }], rowCount: 1 };
      if (sql.includes("to_regclass('public.user_resumes')")) return { rows: [{ exists: false }], rowCount: 1 };
      if (sql.includes('CREATE TABLE IF NOT EXISTS candidate_portfolios')) return { rows: [], rowCount: 0 };
      throw new Error(`Unexpected portfolio query: ${sql}`);
    }
  } as unknown as Pool;

  const dossier = await new PortfolioService(fakePool).getPublicDossier('share-token');
  assert.ok(dossier);
  assert.equal(dossier.candidateName, 'Kỹ sư C*** (Software Engineer)');
  assert.deepEqual(dossier.topSkills, []);
  assert.equal(dossier.salaryExpectation, null);

  row.display_settings = { showTopSkills: true, anonymizeCandidateName: false };
  const configPool = {
    query: async (sql: string) => {
      if (sql.includes('WHERE p.user_id = $1')) return { rows: [row], rowCount: 1 };
      if (sql.includes('CREATE TABLE IF NOT EXISTS candidate_portfolios')) return { rows: [], rowCount: 0 };
      throw new Error(`Unexpected portfolio query: ${sql}`);
    }
  } as unknown as Pool;
  const config = await new PortfolioService(configPool).getPortfolio('user-id');
  assert.equal(config.displaySettings.showTopSkills, true);
  assert.equal(config.displaySettings.anonymizeCandidateName, false);
  assert.equal(config.displaySettings.showSalaryExpectation, false);
  assert.equal(config.displaySettings.showInterviews, false);
});
