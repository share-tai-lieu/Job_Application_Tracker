import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from '../../apps/api/node_modules/pg/lib/index.js';
const { Pool } = pg;
import { seedDevelopmentAccount, validateDevelopmentTarget } from './seed.mjs';

test('Synthetic fixtures create 21 applications atomically and refuse to overwrite them', async () => {
  const email = `fixture-${randomUUID()}@example.invalid`;
  const env = { ...process.env, DEV_ACCOUNT_EMAIL: email };
  validateDevelopmentTarget(env, true);
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const id = randomUUID();
  try {
    await pool.query('INSERT INTO users(id,email,email_normalized,password_hash) VALUES($1,$2,$2,NULL)', [id,email]);
    assert.deepEqual(await seedDevelopmentAccount(env, true), { applications: 21, interviews: 3, synthetic: true });
    const before = (await pool.query('SELECT id,company,notes FROM applications WHERE user_id=$1 ORDER BY id', [id])).rows;
    assert.equal(before.length, 21);
    assert.ok(before.every(row => row.company.startsWith('Công ty mẫu ') && row.notes.includes('không lấy từ tài khoản thật')));
    assert.equal((await pool.query('SELECT tier FROM user_memberships WHERE user_id=$1', [id])).rows[0].tier, 'elite');
    await assert.rejects(seedDevelopmentAccount(env, true), /Refusing to mix fixtures/);
    assert.deepEqual((await pool.query('SELECT id,company,notes FROM applications WHERE user_id=$1 ORDER BY id', [id])).rows, before);
  } finally {
    await pool.query('DELETE FROM users WHERE id=$1', [id]);
    await pool.end();
  }
});
