import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'pg';
import { diagnoseAtsKeywordGaps, type BulletOptimizationProposalDTO } from '@jobtrack/contract';
import { ResumeOptimizerService } from './services/resume-optimizer-service.ts';

const source = '  # Candidate\r\n## Experience\r\n- Checked 20 invoices per day.\r\n## Skills\r\n- Excel\r\n';
const jobDescription = 'Backend engineer using Kubernetes and Docker for distributed services.';

function createFixture() {
  const writes: { sql: string; values: unknown[] }[] = [];
  let row: Record<string, unknown> | undefined;
  const pool = {
    async query(sql: string, values: unknown[] = []) {
      if (sql.includes('CREATE TABLE')) return { rows: [], rowCount: 0 };
      if (sql.includes('INSERT INTO resume_optimizations')) {
        writes.push({ sql, values });
        row = {
          id: values[0], user_id: values[1], application_id: values[2], job_title: values[3], company: values[4],
          original_resume: values[5], target_job_text: values[6], diagnostic_result: values[7], proposals: values[8],
          synthesized_resume: values[9], created_at: values[10], updated_at: values[10]
        };
        return { rows: [row], rowCount: 1 };
      }
      if (sql.includes('SELECT * FROM resume_optimizations')) {
        const owned = row && row.id === values[0] && row.user_id === values[1];
        return { rows: owned ? [row] : [], rowCount: owned ? 1 : 0 };
      }
      if (sql.includes('UPDATE resume_optimizations')) {
        assert.ok(row);
        assert.equal(values[4], row.id);
        assert.equal(values[5], row.user_id);
        writes.push({ sql, values });
        row = { ...row, diagnostic_result: values[0], proposals: values[1], synthesized_resume: values[2], updated_at: values[3] };
        return { rows: [row], rowCount: 1 };
      }
      throw new Error('Unexpected SQL in isolated fixture');
    }
  } as unknown as Pool;
  return { service: new ResumeOptimizerService(pool), writes };
}

for (const provenance of ['llm', 'rules'] as const) {
  test(`optimizer ${provenance} analysis stores the original CV before any explicit acceptance`, async () => {
    const { service, writes } = createFixture();
    const diagnostic = diagnoseAtsKeywordGaps(source, jobDescription);
    const proposals: BulletOptimizationProposalDTO[] = [{
      id: 'bullet-1', originalBullet: 'Checked 20 invoices per day.',
      detectedWeakness: 'Synthetic fixture', variants: [{
        variantType: 'metric_driven', variantLabel: 'Unreviewed suggestion',
        rewrittenText: 'Led Kubernetes architecture with 99.9% uptime.', highlightedKeywords: ['Kubernetes'],
        xyzBreakdown: { accomplishmentX: 'Unreviewed', metricY: '99.9%', actionZ: 'Kubernetes' }
      }]
    }];
    const saved = await service.saveAnalysis('owner-fixture', { resumeText: source, jobDescription }, { diagnostic, proposals, provenance });
    assert.equal(writes.length, 1);
    assert.equal(writes[0].values[5], source);
    assert.equal(writes[0].values[9], source);
    assert.equal(saved.originalResume, source);
    assert.equal(saved.synthesizedResume, source);
    assert.deepEqual(saved.proposals, proposals);
    assert.deepEqual(saved.diagnosticResult, JSON.parse(JSON.stringify(diagnostic)));
  });
}

test('optimizer rules diagnosis preserves exact source and still returns missing-keyword guidance', async () => {
  const { service } = createFixture();
  const saved = await service.diagnoseAndOptimize('owner-fixture', { resumeText: source, jobDescription });
  assert.equal(saved.synthesizedResume, source);
  assert.equal(saved.originalResume, source);
  assert.ok(saved.proposals.length > 0);
  assert.ok(saved.diagnosticResult.keywordGaps.some(item => item.keyword === 'Kubernetes' && !item.matched));
  assert.ok(saved.proposals.every(proposal => proposal.variants.every(variant => variant.rewrittenText === proposal.originalBullet)));
});

test('optimizer saves only explicit edits and never converts keyword hints into skills', async () => {
  const { service, writes } = createFixture();
  const saved = await service.diagnoseAndOptimize('owner-fixture', { resumeText: source, jobDescription });
  const original = 'Checked 20 invoices per day.';
  const replacement = 'Checked 20 invoices per day using the verified Excel checklist; cost $& remained unchanged.';
  const updated = await service.applyRewrites('owner-fixture', saved.id, { acceptedBullets: { [original]: replacement }, injectedKeywords: ['Kubernetes', 'Docker'] });
  assert.equal(updated.originalResume, source);
  assert.equal(updated.synthesizedResume, source.replace(original, () => replacement));
  assert.doesNotMatch(updated.synthesizedResume, /Kubernetes|Docker/);
  assert.equal(writes.length, 2);
  await assert.rejects(() => service.applyRewrites('other-owner', saved.id, { acceptedBullets: {} }), /not found/);
  assert.equal(writes.length, 2);
});
