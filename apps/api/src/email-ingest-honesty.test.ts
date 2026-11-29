import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'pg';
import { generateIngestionProposal, parseEmailContent, type EmailIngestProposalDTO } from '@jobtrack/contract';
import { EmailIngestService } from './services/email-ingest-service.ts';
import { DomainError } from './services/jobtrack-service.ts';

const ownerId = 'owner-fixture';
const applications = [
  { id: 'frontend', company: 'Shopee', position: 'Frontend Developer', status: 'Applied', version: 1 },
  { id: 'backend', company: 'Shopee', position: 'Backend Developer', status: 'Screening', version: 1 }
];
const emailContent = 'Interview invitation at Shopee for position Backend Developer. 2026-12-05 at 14:00.';

function createFixture(rows = applications, owned = true) {
  const queries: { sql: string; values: unknown[] }[] = [];
  let connections = 0;
  let released = false;
  const client = {
    async query(sql: string, values: unknown[] = []) {
      queries.push({ sql, values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
      if (sql.includes('SELECT') && sql.includes('FOR UPDATE')) {
        assert.match(sql, /WHERE id = \$1 AND user_id = \$2 AND deleted_at IS NULL/);
        const row = owned && values[1] === ownerId ? rows.find(item => item.id === values[0]) : undefined;
        return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
      }
      if (sql.includes('UPDATE applications')) {
        assert.match(sql, /WHERE id = \$3 AND user_id = \$4/);
        assert.equal(values[3], ownerId);
        assert.ok(rows.some(item => item.id === values[2]));
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('INSERT INTO interviews')) return { rows: [], rowCount: 1 };
      throw new Error('Unexpected SQL in isolated email fixture');
    },
    release() { released = true; }
  };
  const pool = {
    async query(sql: string, values: unknown[] = []) {
      assert.match(sql, /WHERE user_id = \$1 AND deleted_at IS NULL/);
      assert.deepEqual(values, [ownerId]);
      return { rows, rowCount: rows.length };
    },
    async connect() { connections += 1; return client; }
  } as unknown as Pool;
  return { service: new EmailIngestService(pool), queries, get connections() { return connections; }, get released() { return released; } };
}

function proposal(): EmailIngestProposalDTO {
  return generateIngestionProposal(parseEmailContent(emailContent), applications);
}

test('email service matches the complete owned role in either application order', async () => {
  for (const rows of [applications, [...applications].reverse()]) {
    const fixture = createFixture(rows);
    const result = await fixture.service.parseAndPropose(ownerId, { emailContent });
    assert.equal(result.actionType, 'schedule_interview');
    assert.equal(result.matchedApplicationId, 'backend');
    assert.equal(fixture.connections, 0);
  }
});

test('email service rejects no-op and invalid schedules before opening a transaction', async () => {
  const valid = proposal();
  const invalid = [
    { ...valid, actionType: 'no_op' },
    { ...valid, proposedInterview: null },
    { ...valid, proposedInterview: { ...valid.proposedInterview, at: '2026-02-30T10:00:00Z' } },
    { ...valid, proposedInterview: { ...valid.proposedInterview, timezone: 'Not/A_Zone' } }
  ];
  for (const input of invalid) {
    const fixture = createFixture();
    await assert.rejects(() => fixture.service.applyProposal(ownerId, input as EmailIngestProposalDTO), (error: unknown) => error instanceof DomainError && error.status === 422);
    assert.equal(fixture.connections, 0);
    assert.equal(fixture.queries.length, 0);
  }
});

test('email service preserves confirmed date and timezone and binds updates to the owner', async () => {
  const fixture = createFixture();
  const input = proposal();
  input.proposedInterview = { ...input.proposedInterview!, at: '2026-12-05T09:00:00+09:00', timezone: 'Asia/Tokyo' };
  const result = await fixture.service.applyProposal(ownerId, input);
  assert.equal(result.success, true);
  assert.equal(result.applicationId, 'backend');
  const update = fixture.queries.find(item => item.sql.includes('UPDATE applications'))!;
  assert.deepEqual(update.values.slice(2), ['backend', ownerId]);
  const interview = fixture.queries.find(item => item.sql.includes('INSERT INTO interviews'))!;
  assert.equal(interview.values[1], 'backend');
  assert.equal(interview.values[3], input.proposedInterview.at);
  assert.equal(interview.values[4], 'Asia/Tokyo');
  assert.equal(fixture.queries.at(-1)?.sql, 'COMMIT');
  assert.equal(fixture.released, true);
});

test('email service rejects another owner without mutating an application or interview', async () => {
  const fixture = createFixture(applications, false);
  await assert.rejects(() => fixture.service.applyProposal(ownerId, proposal()), (error: unknown) => error instanceof DomainError && error.status === 404);
  assert.equal(fixture.queries.filter(item => /UPDATE|INSERT/.test(item.sql) && !item.sql.includes('FOR UPDATE')).length, 0);
  assert.equal(fixture.queries.at(-1)?.sql, 'ROLLBACK');
  assert.equal(fixture.released, true);
});

test('email service requires fresh analysis if the locked company or role changed', async () => {
  for (const changed of [{ company: 'Other company' }, { position: 'Backend Developer I' }]) {
    const fixture = createFixture(applications.map(item => item.id === 'backend' ? { ...item, ...changed } : item));
    await assert.rejects(() => fixture.service.applyProposal(ownerId, proposal()), (error: unknown) => error instanceof DomainError && error.status === 409);
    assert.equal(fixture.queries.filter(item => /^(?:UPDATE|INSERT)/.test(item.sql.trim())).length, 0);
    assert.equal(fixture.queries.at(-1)?.sql, 'ROLLBACK');
    assert.equal(fixture.released, true);
  }
});

test('email service accepts only insignificant case, whitespace and Unicode identity differences', async () => {
  const rows = applications.map(item => item.id === 'backend' ? { ...item, company: '  SHOPEE ', position: ' Backend   Develöpér '.normalize('NFD') } : item);
  const fixture = createFixture(rows);
  const input = proposal();
  input.proposedApplication!.position = 'backend develöpér';
  assert.equal((await fixture.service.applyProposal(ownerId, input)).success, true);
});

test('email service retains existing status progression and terminal status rules', async () => {
  for (const [status, requested, scheduled] of [['Offer', 'Applied', false], ['Rejected', 'Interview', true]] as const) {
    const fixture = createFixture(applications.map(item => item.id === 'backend' ? { ...item, status } : item));
    const input = proposal();
    input.proposedApplication!.status = requested;
    if (!scheduled) { input.actionType = 'update_status'; input.proposedInterview = null; }
    await fixture.service.applyProposal(ownerId, input);
    assert.equal(fixture.queries.find(item => item.sql.includes('UPDATE applications'))?.values[0], status);
    assert.equal(fixture.queries.filter(item => item.sql.includes('INSERT INTO interviews')).length, scheduled ? 1 : 0);
  }
});
