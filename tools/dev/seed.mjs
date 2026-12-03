import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import pg from '../../apps/api/node_modules/pg/lib/index.js';
const { Pool } = pg;

export function validateDevelopmentTarget(env, confirmed) {
  assert.equal(confirmed, true, 'Pass --confirm-local-dev');
  assert.notEqual(env.NODE_ENV, 'production', 'Never seed production');
  const url = new URL(env.DATABASE_URL || '');
  assert.ok(['postgres:', 'postgresql:'].includes(url.protocol), 'A PostgreSQL URL is required');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Only a loopback database is allowed');
  assert.equal(url.search, '', 'Connection query overrides are not allowed');
  assert.equal(decodeURIComponent(url.pathname), '/jobtrack_dev', 'Database must be named jobtrack_dev');
  assert.match(env.DEV_ACCOUNT_EMAIL || '', /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  return env.DEV_ACCOUNT_EMAIL.trim().toLowerCase();
}

export async function seedDevelopmentAccount(env, confirmed) {
  const email = validateDevelopmentTarget(env, confirmed);
  const pool = new Pool({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const database = await client.query('SELECT current_database() AS name');
    assert.equal(database.rows[0].name, 'jobtrack_dev');
    const account = await client.query('SELECT id FROM users WHERE email_normalized=$1 FOR UPDATE', [email]);
    assert.equal(account.rows.length, 1, 'First create your own local account in the Web app');
    const userId = account.rows[0].id;
    const existing = await client.query('SELECT count(*)::integer AS count FROM applications WHERE user_id=$1', [userId]);
    assert.equal(existing.rows[0].count, 0, 'Refusing to mix fixtures into an account that already has applications');
    const statuses = ['Saved', 'Applied', 'Screening', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
    let interviews = 0;
    for (const [index, status] of statuses.entries()) {
      for (let variant = 0; variant < 3; variant++) {
        const id = randomUUID();
        await client.query(
          `INSERT INTO applications (id,user_id,company,position,status,location,notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [id,userId,`Công ty mẫu ${index + 1}-${variant + 1}`,'Frontend Developer',status,'Hồ Chí Minh','Dữ liệu tổng hợp dành riêng cho phát triển, không lấy từ tài khoản thật.']
        );
        if (status === 'Interview') {
          await client.query(
            `INSERT INTO interviews (id,application_id,title,at,timezone,format,status)
             VALUES ($1,$2,$3,CURRENT_TIMESTAMP + INTERVAL '7 days','Asia/Ho_Chi_Minh','Online','Scheduled')`,
            [randomUUID(),id,'Phỏng vấn kỹ thuật mẫu']
          );
          interviews++;
        }
      }
    }
    await client.query(
      `INSERT INTO user_memberships(user_id,tier,pro_expires_at)
       VALUES ($1,'elite',CURRENT_TIMESTAMP + INTERVAL '365 days') ON CONFLICT(user_id) DO NOTHING`,
      [userId]
    );
    await client.query('COMMIT');
    return { applications: 21, interviews, synthetic: true };
  } catch (error) {
    await client?.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client?.release();
    await pool.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  console.log(JSON.stringify(await seedDevelopmentAccount(process.env, process.argv.includes('--confirm-local-dev'))));
}
