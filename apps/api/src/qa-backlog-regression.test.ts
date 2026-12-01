import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { app, pool } from './server.ts';

const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
if (!address || typeof address === 'string') throw Error('Test server did not start');
const base = 'http://127.0.0.1:' + address.port + '/api';
const origin = process.env.APP_ORIGIN || 'http://127.0.0.1:64364';
const users: string[] = [];

async function call(path: string, method = 'GET', body?: unknown, cookie = '', headers: Record<string, string> = {}) {
  const response = await fetch(base + path, {
    method, headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, value: response.status === 204 ? null : await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] || '' };
}

async function register() {
  await pool.query("DELETE FROM rate_limits WHERE key LIKE 'auth-%'");
  const result = await call('/auth/register', 'POST', { email: 'synthetic-qa-' + randomUUID() + '@example.com', password: randomUUID() + 'Aa1!' });
  assert.equal(result.status, 201);
  users.push(result.value.id);
  return { id: result.value.id as string, cookie: result.cookie };
}

async function createApplication(cookie: string, status: string) {
  const result = await call('/applications', 'POST', { company: 'Synthetic ' + randomUUID(), position: 'Engineer', status }, cookie, { 'Idempotency-Key': randomUUID() });
  assert.equal(result.status, 201);
  return result.value;
}

async function createContact(cookie: string, lastContactedAt?: string) {
  const result = await call('/contacts', 'POST', { name: 'Synthetic Contact', company: 'Synthetic QA', lastContactedAt }, cookie);
  assert.equal(result.status, 201);
  return result.value;
}

test.after(async () => {
  for (const id of users) await pool.query('DELETE FROM users WHERE id=$1', [id]);
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await pool.end();
});

test('QA002 bulk refuses unconfirmed reopening while legal rows advance and foreign/noop rows stay intact', async () => {
  const owner = await register();
  const other = await register();
  const rows = [];
  for (const status of ['Saved', 'Rejected', 'Withdrawn', 'Offer', 'Applied']) rows.push(await createApplication(owner.cookie, status));
  const foreign = await createApplication(other.cookie, 'Saved');
  const result = await call('/applications/bulk-status', 'POST', { ids: [...rows.map(row => row.id), rows[0].id, foreign.id, randomUUID()], status: 'Applied' }, owner.cookie);
  assert.equal(result.status, 200);
  assert.equal(result.value.affectedCount, 1);
  assert.deepEqual(result.value.ids, [rows[0].id]);
  assert.equal(result.value.rejected.length, 3);
  for (const row of rows.slice(1, 4)) {
    const refusal = result.value.rejected.find((r: { id: string }) => r.id === row.id);
    assert.ok(refusal);
    assert.equal(refusal.from, row.status);
    assert.equal(refusal.to, 'Applied');
    assert.ok(refusal.reason.length > 0);
  }
  for (const [cookie, row] of [...rows.slice(1).map(row => [owner.cookie, row]), [other.cookie, foreign]]) {
    const after = await call('/applications/' + row.id, 'GET', undefined, cookie);
    assert.equal(after.status, 200);
    assert.equal(after.value.status, row.status);
    assert.equal(after.value.version, row.version);
    assert.equal(after.value.statusUpdatedAt, row.statusUpdatedAt);
    assert.equal(after.value.updatedAt, row.updatedAt);
  }
  for (const row of rows.slice(1, 3)) {
    const unconfirmed = await call('/applications/' + row.id, 'PATCH', { status: 'Applied' }, owner.cookie, { 'If-Match': '"app:' + row.id + ':v' + row.version + '"' });
    assert.equal(unconfirmed.status, 409);
    assert.equal(unconfirmed.value.code, 'reapply_confirmation_required');
    const confirmed = await call('/applications/' + row.id, 'PATCH', { status: 'Applied', confirmReapply: true }, owner.cookie, { 'If-Match': '"app:' + row.id + ':v' + row.version + '"' });
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.value.status, 'Applied');
  }
});

test('QA047 first older interaction preserves explicit contact date and list/detail health through a notes edit', async context => {
  const owner = await register();
  context.mock.method(Date, 'now', () => Date.parse('2026-12-01T12:00:00Z'));
  const latest = '2026-11-28T12:00:00.000Z';
  const contact = await createContact(owner.cookie, latest);
  const before = await call('/contacts/' + contact.id, 'GET', undefined, owner.cookie);
  const event = await call('/contacts/' + contact.id + '/interactions', 'POST', { channel: 'email', summary: 'Backfilled first event', date: '2026-01-01T12:00:00Z' }, owner.cookie);
  assert.equal(event.status, 201);
  const note = await call('/contacts/' + contact.id, 'PATCH', { name: contact.name, company: contact.company, notes: 'Independent note edit' }, owner.cookie);
  assert.equal(note.status, 200);
  const detail = await call('/contacts/' + contact.id, 'GET', undefined, owner.cookie);
  const list = await call('/contacts', 'GET', undefined, owner.cookie);
  assert.equal(detail.value.contact.lastContactedAt, latest);
  assert.equal(detail.value.contact.notes, 'Independent note edit');
  assert.deepEqual(detail.value.health, before.value.health);
  assert.deepEqual(detail.value.health, list.value.find((row: { id: string }) => row.id === contact.id).health);
  assert.equal(detail.value.health.daysSinceLastContact, 3);
});

test('QA047 null contact date initializes and later events win in either order with UTC offsets and owner isolation', async () => {
  const owner = await register();
  const other = await register();
  const contact = await createContact(owner.cookie);
  const foreign = await createContact(other.cookie, '2026-11-29T00:00:00Z');
  await pool.query('UPDATE contacts SET last_contacted_at=NULL WHERE id=$1 AND user_id=$2', [contact.id, owner.id]);
  const dates = ['2026-11-20T12:00:00Z', '2026-11-01T12:00:00Z', '2026-11-28T08:00:00-05:00', '2026-11-28T14:00:00+02:00'];
  for (const [index, date] of dates.entries()) {
    const event = await call('/contacts/' + contact.id + '/interactions', 'POST', { channel: 'email', summary: 'Synthetic event', date }, owner.cookie);
    assert.equal(event.status, 201);
    const detail = await call('/contacts/' + contact.id, 'GET', undefined, owner.cookie);
    assert.equal(Date.parse(detail.value.contact.lastContactedAt), Math.max(...dates.slice(0, index + 1).map(Date.parse)));
  }
  const denied = await call('/contacts/' + foreign.id + '/interactions', 'POST', { channel: 'email', summary: 'Must not write', date: '2026-12-01T00:00:00Z' }, owner.cookie);
  assert.equal(denied.status, 404);
  const foreignAfter = await call('/contacts/' + foreign.id, 'GET', undefined, other.cookie);
  assert.equal(foreignAfter.value.contact.lastContactedAt, foreign.lastContactedAt);
  assert.equal(foreignAfter.value.interactions.length, 0);
  const detail = await call('/contacts/' + contact.id, 'GET', undefined, owner.cookie);
  const times = detail.value.interactions.map((event: { date: string }) => Date.parse(event.date));
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
  const list = await call('/contacts', 'GET', undefined, owner.cookie);
  assert.deepEqual(detail.value.health, list.value.find((row: { id: string }) => row.id === contact.id).health);
});
