import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, basename } from 'node:path';
import { auditJsonText, applyJsonText, auditJsonFile, copyJsonFile } from './qa047-contact-dates.mjs';

const ck = 'jobtrack.contacts.v1';
const ik = 'jobtrack.contact_interactions.v1';
const owner = 'synthetic-owner-a';
const old = '2026-01-01T00:00:00Z';
const latest = '2026-11-28T13:00:00Z';
const contact = (id, date, user = owner) => ({ id, user_id: user, last_contacted_at: date,
  updated_at: '2026-01-02T00:00:00Z', name: 'DO_NOT_LEAK_NAME', notes: 'DO_NOT_LEAK_NOTE' });
const event = (id, contactId, date, user = owner) => ({ id, contact_id: contactId, user_id: user,
  date, summary: 'DO_NOT_LEAK_SUMMARY' });
const account = (contacts = [], interactions = []) => ({ version: 'jobtrack-export@1', exportedAt: '2026-12-02T00:00:00Z',
  account: { id: owner, email: 'synthetic@example.invalid', createdAt: null },
  counts: { contacts: contacts.length, contact_interactions: interactions.length },
  data: { contacts, contact_interactions: interactions, unrelated: [{ keep: 'DO_NOT_LEAK_OTHER' }] } });
const text = value => JSON.stringify(value);

await test('account export raises only older/missing dates and preserves full unrelated payload', () => {
  const data = account([contact('old', old), contact('missing', null), contact('manual', '2026-12-30T00:00:00Z'),
    contact('equal', latest), contact('empty-history', old)], [event('e1', 'old', latest), event('e2', 'missing', latest),
    event('e3', 'manual', latest), event('e4', 'equal', '2026-11-28T08:00:00-05:00')]);
  const raw = text(data);
  const plan = auditJsonText(raw);
  assert.deepEqual(plan.candidates.map(row => row.id), ['old', 'missing']);
  const corrected = applyJsonText(raw, plan);
  const expected = structuredClone(data);
  expected.data.contacts[0].last_contacted_at = latest;
  expected.data.contacts[1].last_contacted_at = latest;
  assert.deepEqual(JSON.parse(corrected), expected);
  assert.equal(text(data), raw);
  assert.equal(auditJsonText(corrected).candidates.length, 0);
  assert.doesNotMatch(text(plan), /DO_NOT_LEAK|synthetic@example/);
});

await test('nanosecond ordering is exact and offset-equivalent contact date is preserved', () => {
  const data = account([contact('advance', '2026-11-28T13:00:00.123456700Z'),
    contact('tie', '2026-11-28T13:00:00.123456789Z')], [event('a', 'advance', '2026-11-28T13:00:00.123456701Z'),
    event('b', 'tie', '2026-11-28T08:00:00.123456789-05:00')]);
  const plan = auditJsonText(text(data));
  assert.equal(plan.candidates.length, 1);
  assert.equal(plan.candidates[0].to, '2026-11-28T13:00:00.123456701Z');
  const corrected = JSON.parse(applyJsonText(text(data), plan));
  assert.deepEqual(corrected.data.contacts[1], data.data.contacts[1]);
});

await test('strict calendar, infinity, absent event date and ambiguous timestamps quarantine', () => {
  const data = account([contact('bad-contact', '2026-02-30T00:00:00Z'), contact('infinite', 'infinity'),
    contact('missing-event', old), contact('no-zone', old), contact('bad-event', old), contact('bad-offset', old)],
    [event('a', 'bad-contact', latest), event('b', 'infinite', latest), event('c', 'missing-event', undefined),
      event('d', 'no-zone', '2026-11-28T13:00:00'), event('e', 'bad-event', '2026-02-30T00:00:00Z'),
      event('f', 'bad-offset', '2026-11-28T13:00:00+24:00')]);
  const raw = text(data);
  const plan = auditJsonText(raw);
  assert.equal(plan.candidates.length, 0);
  assert.equal(plan.diagnostics.quarantinedIds.length, 6);
  assert.ok(plan.diagnostics.issues.some(row => row.code === 'invalid_contact_date'));
  assert.ok(plan.diagnostics.issues.some(row => row.code === 'invalid_interaction_date'));
  assert.equal(applyJsonText(raw, plan), raw);
});

await test('owner mismatches, orphans and duplicate identities cannot produce partial fixes', () => {
  const data = account([contact('foreign', old, 'synthetic-owner-b'), contact('wrong-event-owner', old),
    contact('duplicate', old), contact('duplicate', old), contact('event-duplicate-a', old), contact('event-duplicate-b', old)],
    [event('a', 'foreign', latest, 'synthetic-owner-b'), event('b', 'wrong-event-owner', latest, 'synthetic-owner-b'),
      event('c', 'duplicate', latest), event('d', 'absent-contact', latest),
      event('same-event-id', 'event-duplicate-a', latest), event('same-event-id', 'event-duplicate-b', latest)]);
  const plan = auditJsonText(text(data));
  assert.equal(plan.candidates.length, 0);
  const codes = new Set(plan.diagnostics.issues.map(row => row.code));
  for (const code of ['owner_mismatch', 'orphan_interaction', 'duplicate_contact', 'duplicate_interaction']) assert.ok(codes.has(code));
});

await test('explicit demo storage quarantines both map mismatch endpoints and preserves interaction bytes', () => {
  const rows = [{ id: 'a', lastContactedAt: old }, { id: 'b', lastContactedAt: old },
    { id: 'c', lastContactedAt: old }, { id: 'manual', lastContactedAt: '2026-12-30T00:00:00Z' }];
  const history = JSON.stringify({ a: [{ id: 'misplaced', contactId: 'b', date: latest }],
    b: [{ id: 'valid-but-ambiguous', contactId: 'b', date: latest }],
    c: [{ id: 'valid', contactId: 'c', date: latest }],
    manual: [{ id: 'older', contactId: 'manual', date: old }] }, null, 2);
  const data = { [ck]: JSON.stringify(rows), [ik]: history, unrelated: 'DO_NOT_LEAK_KEEP' };
  const plan = auditJsonText(text(data));
  assert.deepEqual(plan.candidates.map(row => row.id), ['c']);
  assert.ok(plan.diagnostics.quarantinedIds.includes('a'));
  assert.ok(plan.diagnostics.quarantinedIds.includes('b'));
  const corrected = JSON.parse(applyJsonText(text(data), plan));
  assert.equal(corrected[ik], history);
  assert.equal(corrected.unrelated, data.unrelated);
  const expected = structuredClone(rows);
  expected[2].lastContactedAt = latest;
  assert.deepEqual(JSON.parse(corrected[ck]), expected);
});

await test('empty API tables may be omitted, while unsupported/malformed/ambiguous formats fail closed', () => {
  const empty = account();
  delete empty.data.contacts;
  delete empty.data.contact_interactions;
  assert.equal(auditJsonText(text(empty)).candidates.length, 0);
  assert.throws(() => auditJsonText(text({ note: 'Demo contains no real data' })), /Unsupported export/);
  assert.throws(() => auditJsonText(text({ ...account(), [ck]: [], [ik]: {} })), /Ambiguous/);
  assert.throws(() => auditJsonText(text({ [ck]: [] })), /Both explicit/);
  assert.throws(() => auditJsonText(text({ ...account(), data: { contacts: null } })), /CRM arrays/);
  assert.throws(() => auditJsonText('{'), SyntaxError);
});

await test('any exact-source or plan drift refuses copying', () => {
  const data = account([contact('a', old)], [event('e', 'a', latest)]);
  const raw = text(data);
  const plan = auditJsonText(raw);
  assert.throws(() => applyJsonText(raw + '\n', plan), /source stale/);
  const changed = structuredClone(data);
  changed.data.contacts[0].notes = 'Changed fixture note';
  assert.throws(() => applyJsonText(text(changed), plan), /source stale/);
  const tampered = structuredClone(plan);
  tampered.candidates[0].to = '2027-01-01T00:00:00Z';
  assert.throws(() => applyJsonText(raw, tampered), /Plan changed/);
});

await test('file audit and corrected copy create only new artifacts, preserve source and refuse stale inputs', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jobtrack-qa047-json-'));
  try {
    const input = join(dir, 'synthetic-input.json');
    const planPath = join(dir, 'new-plan.json');
    const output = join(dir, 'new-corrected.json');
    const staleOutput = join(dir, 'must-not-exist.json');
    const raw = text(account([contact('a', old)], [event('e', 'a', latest)]));
    await writeFile(input, raw, { flag: 'wx' });
    const plan = await auditJsonFile(input, planPath);
    assert.equal(plan.candidates.length, 1);
    assert.equal(await readFile(input, 'utf8'), raw);
    assert.equal((await copyJsonFile(input, planPath, output)).updated, 1);
    assert.equal(await readFile(input, 'utf8'), raw);
    assert.equal(auditJsonText(await readFile(output, 'utf8')).candidates.length, 0);
    await assert.rejects(copyJsonFile(input, planPath, output), { code: 'EEXIST' });
    await assert.rejects(auditJsonFile(input, planPath), { code: 'EEXIST' });
    await assert.rejects(copyJsonFile(input, planPath, input), /new path/);
    await assert.rejects(copyJsonFile(input, planPath, planPath), /new path/);
    await assert.rejects(auditJsonFile(input, input), /new path/);
    await writeFile(input, raw + '\n');
    await assert.rejects(copyJsonFile(input, planPath, staleOutput), /source stale/);
    await assert.rejects(readFile(staleOutput), { code: 'ENOENT' });
  } finally {
    assert.equal(dirname(resolve(dir)), resolve(tmpdir()));
    assert.ok(basename(dir).startsWith('jobtrack-qa047-json-'));
    await rm(dir, { recursive: true, force: true });
  }
});
