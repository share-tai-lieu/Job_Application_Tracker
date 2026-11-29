import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'pg';
import { ResumeService } from './services/resume-service.ts';
import { DomainError } from './services/jobtrack-service.ts';

const owner = 'owner-fixture';
const jobDetails = { company: 'Target Co', position: 'Backend Engineer', description: 'Kubernetes and Rust experience required.', requiredSkills: ['Kubernetes', 'Rust', 'Leadership'] };

function source(id = 'selected-cv', userId = owner, master = false, updatedAt = '2026-01-01T00:00:00.000Z') {
  return {
    id, user_id: userId, name: 'Invoice support CV', target_role: 'Customer support', summary: 'Kiểm tra hóa đơn và hỗ trợ khách hàng.',
    experiences: [{ id: 'invoice-exp', company: 'Source Co', role: 'Hỗ trợ', period: '2024–2025', bulletPoints: ['Đối chiếu 20 hóa đơn mỗi ngày.'], technologies: ['Excel'] }],
    skill_groups: [{ category: 'Công cụ', skills: ['Excel', 'Giao tiếp'] }], is_master: master, created_at: updatedAt, updated_at: updatedAt
  };
}

function fixture(rows: Record<string, any>[] = []) {
  const reads: { sql: string; values: unknown[] }[] = [];
  const pool = {
    async query(sql: string, values: unknown[] = []) {
      if (sql.includes('CREATE TABLE IF NOT EXISTS user_resumes')) return { rows: [], rowCount: 0 };
      if (sql.includes('WHERE id = $1 AND user_id = $2')) {
        reads.push({ sql, values: [...values] });
        const matches = rows.filter(row => row.id === values[0] && row.user_id === values[1]);
        return { rows: matches, rowCount: matches.length };
      }
      if (sql.includes('WHERE user_id = $1 AND is_master = true')) {
        reads.push({ sql, values: [...values] });
        assert.match(sql, /ORDER BY updated_at DESC LIMIT 1/);
        const matches = rows.filter(row => row.user_id === values[0] && row.is_master === true).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))).slice(0, 1);
        return { rows: matches, rowCount: matches.length };
      }
      throw new Error('Unexpected SQL in isolated resume-tailor fixture');
    },
    async connect() { throw new Error('No external database connection permitted'); }
  } as unknown as Pool;
  return { service: new ResumeService(pool), reads };
}

const invalid = (error: unknown) => error instanceof DomainError && error.status === 422 && error.code === 'invalid_request';
const missing = (error: unknown) => error instanceof DomainError && error.status === 404 && error.code === 'not_found';

test('tailoring without an owned source fails instead of inventing candidate facts', async () => {
  const f = fixture();
  await assert.rejects(() => f.service.tailorResume(owner, { jobDetails }), error => invalid(error) && /CV nguồn/.test((error as Error).message));
  assert.equal(f.reads.length, 1);
  assert.deepEqual(f.reads[0].values, [owner]);
});

test('another owner master or an owned nonmaster cannot become an implicit source', async () => {
  const f = fixture([source('other-master', 'other-owner', true), source('owned-nonmaster')]);
  await assert.rejects(() => f.service.tailorResume(owner, { jobDetails }), invalid);
  assert.equal(f.reads.length, 1);
  assert.deepEqual(f.reads[0].values, [owner]);
});

for (const requestedId of ['missing-cv', 'other-owner-cv']) {
  test(`explicit ${requestedId} is rejected without falling back to the owned master`, async () => {
    const f = fixture([source('owned-master', owner, true), source('other-owner-cv', 'other-owner')]);
    await assert.rejects(() => f.service.tailorResume(owner, { resumeId: requestedId, jobDetails }), missing);
    assert.equal(f.reads.length, 1);
    assert.deepEqual(f.reads[0].values, [requestedId, owner]);
    assert.ok(!f.reads[0].sql.includes('is_master = true'));
  });
}

test('an explicit owned nonmaster takes precedence and preserves nested source facts', async () => {
  const selected = source();
  const rows = [selected, { ...source('owned-master', owner, true), summary: 'Different master source' }];
  const before = structuredClone(rows);
  const request = { resumeId: selected.id, jobDetails: structuredClone(jobDetails) };
  const requestBefore = structuredClone(request);
  const f = fixture(rows);
  const result = await f.service.tailorResume(owner, request);
  assert.equal(result.tailoredResume.id, selected.id);
  assert.equal(result.tailoredResume.userId, owner);
  assert.equal(result.tailoredResume.targetRole, jobDetails.position);
  assert.equal(result.tailoredResume.summary, selected.summary);
  assert.deepEqual(result.tailoredResume.experiences, selected.experiences);
  assert.deepEqual(result.tailoredResume.skillGroups, selected.skill_groups);
  assert.equal(result.diffs.length, 0);
  assert.ok(result.keywordCoverage.some(item => item.keyword === 'Rust' && !item.matched));
  result.tailoredResume.experiences[0].bulletPoints.push('Edited returned preview');
  result.tailoredResume.skillGroups[0].skills.push('Edited returned preview');
  assert.deepEqual(rows, before);
  assert.deepEqual(request, requestBefore);
  assert.deepEqual(f.reads.map(read => read.values), [[selected.id, owner]]);
});

test('omitted ID uses only the latest owned master without adding unrelated JD skills', async () => {
  const latest = source('latest-master', owner, true, '2026-02-01T00:00:00.000Z');
  const f = fixture([source('older-master', owner, true), latest, source('other-master', 'other-owner', true, '2026-03-01T00:00:00.000Z')]);
  const result = await f.service.tailorResume(owner, { jobDetails });
  assert.equal(result.tailoredResume.id, latest.id);
  assert.equal(result.tailoredResume.summary, latest.summary);
  assert.deepEqual(result.tailoredResume.experiences, latest.experiences);
  assert.deepEqual(result.tailoredResume.skillGroups, latest.skill_groups);
  assert.deepEqual(f.reads.map(read => read.values), [[owner]]);
});

test('explicit named inline CV with empty factual sections stays empty without reading another CV', async () => {
  const baseResume = { name: 'My verified empty CV', summary: '', experiences: [], skillGroups: [] };
  const before = structuredClone(baseResume);
  const f = fixture([source('unused-master', owner, true)]);
  const result = await f.service.tailorResume(owner, { baseResume, jobDetails });
  assert.equal(result.tailoredResume.summary, '');
  assert.deepEqual(result.tailoredResume.experiences, []);
  assert.deepEqual(result.tailoredResume.skillGroups, []);
  assert.ok(result.keywordCoverage.every(item => !item.matched));
  assert.deepEqual(baseResume, before);
  assert.equal(f.reads.length, 0);
});

test('invalid target details retain the existing rejection without selecting a CV', async () => {
  const f = fixture([source('unused-master', owner, true)]);
  await assert.rejects(() => f.service.tailorResume(owner, { jobDetails: { company: '', position: '' } }), invalid);
  assert.equal(f.reads.length, 0);
});
