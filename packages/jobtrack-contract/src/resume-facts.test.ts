import test from 'node:test';
import assert from 'node:assert/strict';
import { tailorResumeForJob, type ResumeVariantDTO } from './resume.ts';
import { rewriteBulletPointsXyz, synthesizeOptimizedResume } from './resume-optimizer.ts';

const baseResume: ResumeVariantDTO = {
  id: 'facts-fixture', name: 'CV gốc', summary: 'Hỗ trợ khách hàng và kiểm tra hóa đơn.',
  targetRole: 'Nhân viên hỗ trợ', isMaster: true,
  experiences: [{ id: 'experience-1', company: 'Fixture Co', role: 'Hỗ trợ', period: '2023–2025', technologies: ['Excel'], bulletPoints: ['Đối chiếu 20 hóa đơn mỗi ngày.', 'Phối hợp với nhóm hỗ trợ.'] }],
  skillGroups: [{ category: 'Công cụ', skills: ['Excel', 'Giao tiếp'] }],
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
};

test('tailoring does not turn unrelated JD requirements into candidate facts or mutate its source', () => {
  const before = structuredClone(baseResume);
  const result = tailorResumeForJob(baseResume, { company: 'Target Co', position: 'Backend Engineer', description: 'React, AWS, Docker and Kubernetes required.', requiredSkills: ['Rust', 'Leadership'] });
  assert.deepEqual(baseResume, before);
  assert.equal(result.tailoredResume.summary, before.summary);
  assert.deepEqual(result.tailoredResume.experiences, before.experiences);
  assert.deepEqual(result.tailoredResume.skillGroups, before.skillGroups);
  assert.equal(result.tailoredResume.targetRole, 'Backend Engineer');
  assert.ok(result.keywordCoverage.some(item => item.keyword === 'Rust' && !item.matched));
  assert.equal(result.diffs.length, 0);
  result.tailoredResume.experiences[0].bulletPoints.push('Edited draft');
  assert.deepEqual(baseResume, before);
});

test('empty CV sections stay empty even when the JD has many requirements', () => {
  const result = tailorResumeForJob({ ...baseResume, summary: '', experiences: [], skillGroups: [] }, { company: 'Target Co', position: 'Java Architect', description: 'Java and AWS', requiredSkills: ['Java', 'AWS'] });
  assert.equal(result.tailoredResume.summary, '');
  assert.deepEqual(result.tailoredResume.experiences, []);
  assert.deepEqual(result.tailoredResume.skillGroups, []);
  assert.ok(result.keywordCoverage.every(item => !item.matched));
});

test('rewriting preserves multilingual, negated and quantified source claims with or without JD keywords', () => {
  const bullets = ['Chưa sử dụng Docker trong công việc.', 'Supported 12 customers; did not lead the team.', 'Kiểm tra hóa đơn bằng Excel.'];
  for (const keywords of [[], ['Kubernetes', 'Architecture', 'Leadership']]) {
    const proposals = rewriteBulletPointsXyz(bullets, keywords);
    assert.equal(proposals.length, bullets.length);
    for (const [index, proposal] of proposals.entries()) {
      assert.ok(proposal.variants.every(variant => variant.rewrittenText === bullets[index]));
    }
    const formerlyAutomatic = Object.fromEntries(proposals.map(proposal => [proposal.originalBullet, proposal.variants[0].rewrittenText]));
    const source = bullets.join('\n');
    assert.equal(synthesizeOptimizedResume(source, formerlyAutomatic, keywords), source);
  }
});

test('keyword hints never become skills or create a skills section', () => {
  for (const source of ['No Docker experience.', '## Skills\n- Excel\n\n## Experience\n- Checked invoices.']) {
    assert.equal(synthesizeOptimizedResume(source, {}, ['Docker', 'AWS']), source);
  }
});

test('explicit edits are literal, affect only original text and keep unrelated content', () => {
  const source = 'Built A.\nBuilt B.\nBuilt A.\nSkills: Excel';
  const result = synthesizeOptimizedResume(source, { '': 'NEVER', 'Built A.': 'Built B.', 'Built B.': 'Cost $& $$ $` $\' and [verified] metrics.', missing: 'NEVER' }, ['Docker']);
  assert.equal(result, 'Built B.\nCost $& $$ $` $\' and [verified] metrics.\nBuilt A.\nSkills: Excel');
});
