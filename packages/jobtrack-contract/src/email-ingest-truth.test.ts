import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEmailContent, generateIngestionProposal, extractInterviewDateTime, validateEmailApplyInput, type EmailIngestProposalDTO } from './email-ingest.ts';

const applications = [
  { id: 'frontend', company: 'Shopee', position: 'Frontend Developer', status: 'Applied' },
  { id: 'backend', company: 'Shopee', position: 'Backend Developer', status: 'Screening' }
];
const invitation = 'Thư mời phỏng vấn tại Shopee vị trí Backend Developer.';

test('undated invitations and meeting links do not invent dates, company names or roles', () => {
  const extracted = parseEmailContent(`${invitation} https://meet.google.com/fixture-room`);
  assert.equal(extracted.interviewSchedule, null);
  assert.match(extracted.extractedNotes || '', /https:\/\/meet\.google\.com\/fixture-room/);
  const proposal = generateIngestionProposal(extracted, applications);
  assert.equal(proposal.actionType, 'no_op');
  assert.equal(proposal.matchedApplicationId, null);
  assert.equal(proposal.proposedInterview, null);
  assert.equal(validateEmailApplyInput(proposal).ok, false);
  const linkOnly = parseEmailContent('https://meet.google.com/fixture-room', '', 'hr@unknown-employer.example');
  assert.equal(linkOnly.company, '');
  assert.equal(linkOnly.position, '');
  assert.equal(linkOnly.category, 'general');
  assert.equal(linkOnly.interviewSchedule, null);
  assert.equal(generateIngestionProposal(linkOnly, applications).matchedApplicationId, null);
});

test('company and exact role identify a unique application independently of input order', () => {
  const extracted = parseEmailContent(`${invitation} 14:00 ngày 05/12/2026.`);
  for (const apps of [applications, [...applications].reverse()]) {
    const proposal = generateIngestionProposal(extracted, apps);
    assert.equal(proposal.actionType, 'schedule_interview');
    assert.equal(proposal.matchedApplicationId, 'backend');
    assert.equal(proposal.proposedInterview?.at, '2026-12-05T14:00:00+07:00');
    assert.equal(validateEmailApplyInput(proposal).ok, true);
  }
});

test('ambiguous, missing or mismatched identity never selects the first company application', () => {
  const cases = [
    parseEmailContent('Thư mời phỏng vấn tại Shopee 14:00 ngày 05/12/2026.'),
    parseEmailContent('Thư mời phỏng vấn tại Shopee vị trí Frontend Developer hoặc Backend Developer. 14:00 ngày 05/12/2026.'),
    { ...parseEmailContent(`${invitation} 14:00 ngày 05/12/2026.`), company: '' },
    { ...parseEmailContent(`${invitation} 14:00 ngày 05/12/2026.`), position: 'QA Engineer' }
  ];
  for (const extracted of cases) {
    const proposal = generateIngestionProposal(extracted, applications);
    assert.equal(proposal.actionType, 'no_op');
    assert.equal(proposal.matchedApplicationId, null);
    assert.equal(validateEmailApplyInput(proposal).ok, false);
  }
  const duplicate = generateIngestionProposal(parseEmailContent(`${invitation} 14:00 ngày 05/12/2026.`), [applications[1], { ...applications[1], id: 'duplicate' }]);
  assert.equal(duplicate.actionType, 'no_op');
});

test('complete explicit identities are never shortened or overridden by a customer mentioned in the email', () => {
  for (const text of [
    'Interview invitation at Shopee for position Senior Backend Developer. 2026-12-05 at 14:00.',
    'Interview invitation at Shopee for position Backend Developer I. 2026-12-05 at 14:00.',
    'Interview invitation at Shopee for position Backend Developer A. 2026-12-05 at 14:00.',
    'Interview invitation at Shopee for position Principal Engineer. Collaborates with a Backend Developer. 2026-12-05 at 14:00.',
    'Interview invitation at Acme. Position: Backend Developer. You will work with our customer Shopee. 2026-12-05 at 14:00.'
  ]) {
    const proposal = generateIngestionProposal(parseEmailContent(text), applications);
    assert.equal(proposal.actionType, 'no_op', text);
    assert.equal(proposal.matchedApplicationId, null, text);
  }
  const senior = parseEmailContent('Interview invitation at Shopee for position Senior Backend Developer. 2026-12-05 at 14:00.');
  assert.equal(senior.position, 'Senior Backend Developer');
  for (const suffix of ['I', 'A']) {
    const extracted = parseEmailContent(`Interview invitation at Shopee for position Backend Developer ${suffix}. 2026-12-05 at 14:00.`);
    assert.equal(extracted.position, `Backend Developer ${suffix}`);
  }
});

test('fully dated new applications retain source facts and supplied schedules retain their timezone', () => {
  const extracted = parseEmailContent(`${invitation} 14:00 ngày 05/12/2026.`);
  const created = generateIngestionProposal(extracted, []);
  assert.equal(created.actionType, 'create_application');
  assert.equal(created.proposedApplication?.company, 'Shopee');
  assert.equal(created.proposedApplication?.position, 'Backend Developer');
  assert.equal(created.proposedInterview?.at, '2026-12-05T14:00:00+07:00');
  assert.equal(validateEmailApplyInput(created).ok, true);
  const supplied = generateIngestionProposal({ ...extracted, interviewSchedule: { date: '2026-12-05T09:00:00+09:00', timezone: 'Asia/Tokyo', format: 'Online' } }, applications);
  assert.equal(supplied.proposedInterview?.timezone, 'Asia/Tokyo');
  assert.equal(supplied.proposedInterview?.at, '2026-12-05T09:00:00+09:00');
});

test('supported explicit dates keep their instant, including past dates; unsupported dates stay unknown', () => {
  assert.equal(extractInterviewDateTime('14:00 ngày 28/11/2026'), '2026-11-28T14:00:00+07:00');
  assert.equal(extractInterviewDateTime('2026-12-05 lúc 09:30'), '2026-12-05T09:30:00+07:00');
  for (const text of ['14:00 ngày 28/11', '28/11/2026', '14:00', '14:00 ngày 29/02/2026', '2026-12-05 at 09:30 UTC', '2026-12-05 at 09:30 America/New_York', '2026-12-05 at 09:30 +09:00', '2026-12-05 at 09:30 +0900', '2026-12-05 at 09:30 SGT', '2026-12-05 at 09:30 PM']) {
    assert.equal(extractInterviewDateTime(text), null, text);
  }
});

test('apply validation rejects incomplete targets and invalid schedules before mutation', () => {
  const valid = generateIngestionProposal(parseEmailContent(`${invitation} 14:00 ngày 05/12/2026.`), applications);
  const invalid: unknown[] = [
    { ...valid, proposedApplication: [] },
    { ...valid, proposedApplication: { ...valid.proposedApplication, company: '' } },
    { ...valid, proposedApplication: { ...valid.proposedApplication, position: ' ' } },
    { ...valid, proposedApplication: { ...valid.proposedApplication, status: ['Interview'] } },
    { ...valid, matchedApplicationId: '' },
    { ...valid, proposedInterview: null },
    { ...valid, proposedInterview: { ...valid.proposedInterview, at: '2026-02-30T10:00:00Z' } },
    { ...valid, proposedInterview: { ...valid.proposedInterview, timezone: 'Not/A_Zone' } },
    { ...valid, proposedInterview: { ...valid.proposedInterview, title: '' } }
  ];
  for (const proposal of invalid) assert.equal(validateEmailApplyInput(proposal).ok, false);
  assert.equal(validateEmailApplyInput(valid as EmailIngestProposalDTO).ok, true);
});
