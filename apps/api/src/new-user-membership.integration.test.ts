import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Pool } from 'pg';
import { app, pool } from './server.ts';
import { upsertGoogleUser } from './services/google-oauth.ts';
import { grantNewUserEliteYear } from './services/new-user-membership.ts';

const previousFlag = process.env.NEW_USER_ELITE_YEAR_ENABLED;
const previousPaymentMode = process.env.PAYMENT_MODE;
const userIds = new Set<string>();
const password = 'Independent developer password 2026!';
const origin = process.env.APP_ORIGIN || 'http://127.0.0.1:64364';
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
if (!address || typeof address === 'string') throw Error('Test server did not start');
const base = `http://127.0.0.1:${address.port}/api`;
let ip = 1;

async function request(path: string, body: unknown, cookie = '') {
  const response = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json', 'X-Forwarded-For': `127.37.0.${ip++}` },
    body: JSON.stringify(body)
  });
  return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] || '' };
}

async function register() {
  const email = `elite-welcome-${randomUUID()}@example.invalid`;
  const result = await request('/auth/register', { email, password });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  userIds.add(result.body.id);
  return { ...result, email, userId: result.body.id as string };
}

async function membership(userId: string) {
  const result = await pool.query(
    `SELECT tier, pro_expires_at::text AS expiry,
      EXTRACT(EPOCH FROM (pro_expires_at-created_at))/86400 AS duration
     FROM user_memberships WHERE user_id=$1`, [userId]
  );
  return result.rows[0];
}

test.after(async () => {
  if (previousFlag === undefined) delete process.env.NEW_USER_ELITE_YEAR_ENABLED;
  else process.env.NEW_USER_ELITE_YEAR_ENABLED = previousFlag;
  if (previousPaymentMode === undefined) delete process.env.PAYMENT_MODE;
  else process.env.PAYMENT_MODE = previousPaymentMode;
  for (const id of userIds) await pool.query('DELETE FROM users WHERE id=$1', [id]);
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await pool.end();
});

test('New registration stays free while the welcome policy is disabled', async () => {
  delete process.env.NEW_USER_ELITE_YEAR_ENABLED;
  const account = await register();
  assert.equal(await membership(account.userId), undefined);
});

test('Email registration grants Elite for exactly 365 days and never refreshes it on login or duplicate signup', async () => {
  process.env.NEW_USER_ELITE_YEAR_ENABLED = 'true';
  const account = await register();
  const initial = await membership(account.userId);
  assert.equal(initial.tier, 'elite');
  assert.equal(Number(initial.duration), 365);
  assert.equal((await request('/auth/login', { email: account.email, password })).status, 200);
  assert.equal((await request('/auth/register', { email: account.email, password })).status, 409);
  assert.equal((await membership(account.userId)).expiry, initial.expiry);
  const client = await pool.connect();
  try {
    await grantNewUserEliteYear(client, account.userId, 'true');
  } finally { client.release(); }
  assert.equal((await membership(account.userId)).expiry, initial.expiry);
});

test('New Google identity grants Elite once and repeated Google login cannot revive an expired gift', async () => {
  process.env.NEW_USER_ELITE_YEAR_ENABLED = 'true';
  const identity = { subject: randomUUID(), email: `google-elite-${randomUUID()}@example.invalid`, emailVerified: true, name: null };
  const created = await upsertGoogleUser(pool, identity);
  userIds.add(created.userId);
  assert.equal(created.created, true);
  assert.equal((await membership(created.userId)).tier, 'elite');
  assert.equal(Number((await membership(created.userId)).duration), 365);
  await pool.query("UPDATE user_memberships SET pro_expires_at=CURRENT_TIMESTAMP-INTERVAL '1 day' WHERE user_id=$1", [created.userId]);
  const expired = await membership(created.userId);
  const repeated = await upsertGoogleUser(pool, identity);
  assert.equal(repeated.userId, created.userId);
  assert.equal(repeated.created, false);
  assert.equal((await membership(created.userId)).expiry, expired.expiry);
});

test('Linking Google to an existing free account does not grant the new-account gift', async () => {
  delete process.env.NEW_USER_ELITE_YEAR_ENABLED;
  const account = await register();
  process.env.NEW_USER_ELITE_YEAR_ENABLED = 'true';
  const linked = await upsertGoogleUser(pool, { subject: randomUUID(), email: account.email, emailVerified: true, name: null });
  assert.equal(linked.created, false);
  assert.equal(linked.userId, account.userId);
  assert.equal(await membership(account.userId), undefined);
});

test('A membership failure rolls back the Google user and identity together', async () => {
  process.env.NEW_USER_ELITE_YEAR_ENABLED = 'true';
  const identity = { subject: randomUUID(), email: `rollback-elite-${randomUUID()}@example.invalid`, emailVerified: true, name: null };
  const realClient = await pool.connect();
  const failingPool = { connect: async () => ({
    query: async (sql: string, values?: unknown[]) => {
      if (sql.includes('INSERT INTO user_memberships')) throw Error('injected welcome failure');
      return realClient.query(sql, values);
    },
    release: () => realClient.release()
  }) } as unknown as Pool;
  await assert.rejects(upsertGoogleUser(failingPool, identity), /injected welcome failure/);
  assert.equal((await pool.query('SELECT id FROM users WHERE email_normalized=$1', [identity.email])).rowCount, 0);
  assert.equal((await pool.query('SELECT id FROM oauth_identities WHERE subject=$1', [identity.subject])).rowCount, 0);
});

test('Active Elite blocks a lower-tier checkout without creating an order; expired Elite can buy normally', async () => {
  process.env.NEW_USER_ELITE_YEAR_ENABLED = 'true';
  process.env.PAYMENT_MODE = 'test';
  const account = await register();
  const blocked = await request('/pro/checkout', { plan: 'monthly' }, account.cookie);
  assert.equal(blocked.status, 409);
  assert.equal(blocked.body.code, 'elite_membership_active');
  assert.equal((await pool.query('SELECT id FROM payment_orders WHERE user_id=$1', [account.userId])).rowCount, 0);
  await pool.query("UPDATE user_memberships SET pro_expires_at=CURRENT_TIMESTAMP-INTERVAL '1 day' WHERE user_id=$1", [account.userId]);
  const allowed = await request('/pro/checkout', { plan: 'monthly' }, account.cookie);
  assert.equal(allowed.status, 200, JSON.stringify(allowed.body));
  assert.equal(allowed.body.mode, 'test');
});
