import test from 'node:test';
import assert from 'node:assert/strict';
import type { PoolClient } from 'pg';
import { grantNewUserEliteYear } from './new-user-membership.ts';

test('Elite welcome policy only accepts an explicit true switch', async () => {
  const client = { query: async () => { throw Error('unexpected query'); } } as unknown as PoolClient;
  for (const value of [undefined, '', 'false', 'TRUE', ' true', 'true ']) {
    await grantNewUserEliteYear(client, 'user-id', value);
  }
});

test('Elite welcome insert uses a fixed duration and cannot overwrite an entitlement', async () => {
  const calls: unknown[][] = [];
  const client = { query: async (...args: unknown[]) => { calls.push(args); } } as unknown as PoolClient;
  await grantNewUserEliteYear(client, 'user-id', 'true');
  assert.equal(calls.length, 1);
  assert.match(String(calls[0][0]), /'elite'.*CURRENT_TIMESTAMP \+ INTERVAL '365 days'/s);
  assert.match(String(calls[0][0]), /ON CONFLICT \(user_id\) DO NOTHING/);
  assert.deepEqual(calls[0][1], ['user-id']);
});

test('Elite welcome database failures propagate to the registration transaction', async () => {
  const client = { query: async () => { throw Error('membership unavailable'); } } as unknown as PoolClient;
  await assert.rejects(grantNewUserEliteYear(client, 'user-id', 'true'), /membership unavailable/);
});
