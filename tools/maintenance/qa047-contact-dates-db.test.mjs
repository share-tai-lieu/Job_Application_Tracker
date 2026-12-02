import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { auditDatabase, applyDatabasePlan } from './qa047-contact-dates-db.mjs';

async function ownedRuntime() {
  const path = process.env.JOBTRACK_QA047_OWNED_RUNTIME;
  assert.ok(path, 'Explicit JOBTRACK_QA047_OWNED_RUNTIME required; no default DB');
  const m = JSON.parse(await readFile(path, 'utf8'));
  assert.match(m.id, /^[0-9a-f]{64}$/);
  assert.equal(m.createdThisTask, true);
  assert.equal(m.ready, true);
  assert.equal(m.removed, false);
  assert.equal(m.host, '127.0.0.1');
  assert.ok(Number.isInteger(m.port) && m.port > 0 && m.port <= 65535);
  assert.match(m.name, /^jobtrack-test-/);
  assert.match(m.ownerLabel, /^followthrough-/);
  assert.equal(m.database, 'jobtrack_qa_test');
  const names = ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'ComSpec', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP', 'PATHEXT'];
  const env = Object.fromEntries(names.filter(name => process.env[name]).map(name => [name, process.env[name]]));
  const inspected = spawnSync('docker', ['inspect', m.id], { encoding: 'utf8', env, timeout: 10000 });
  assert.equal(inspected.status, 0, 'Exact owned container must still exist');
  const [c] = JSON.parse(inspected.stdout);
  assert.equal(c.Id, m.id);
  assert.equal(c.Name, '/' + m.name);
  assert.equal(c.Image, m.imageId);
  assert.equal(c.State.Running, true);
  assert.equal(c.Config.Labels?.['jobtrack.owner'], m.ownerLabel);
  assert.ok(c.Config.Env.includes('POSTGRES_DB=' + m.database));
  assert.equal(c.HostConfig.AutoRemove, true);
  assert.deepEqual(c.HostConfig.Binds || [], []);
  assert.equal(Object.keys(c.HostConfig.Tmpfs || {}).length, 1);
  assert.equal(c.HostConfig.Tmpfs['/var/lib/postgresql/data'], 'rw,size=256m');
  assert.ok((c.Mounts || []).every(mount => mount.Type === 'tmpfs'));
  assert.deepEqual(Object.keys(c.NetworkSettings.Ports), ['5432/tcp']);
  assert.deepEqual(c.NetworkSettings.Ports['5432/tcp'], [{ HostIp: '127.0.0.1', HostPort: String(m.port) }]);
  return m;
}

await test('QA047 owned synthetic PostgreSQL recovery', { timeout: 60000 }, async t => {
  const m = await ownedRuntime();
  const require = createRequire(new URL('../../apps/api/package.json', import.meta.url));
  const { Pool } = require('pg');
  const pool = new Pool({ host: m.host, port: m.port, database: m.database, user: 'postgres', password: '', ssl: false, max: 3, connectionTimeoutMillis: 10000, statement_timeout: 10000 });
  const client = await pool.connect();
  const users = [];
  const opts = userId => ({ userId, targetId: m.id });
  async function user() {
    const id = randomUUID();
    const email = 'qa047-' + id + '@example.invalid';
    await client.query('INSERT INTO public.users (id,email,email_normalized,password_hash) VALUES ($1,$2,$2,$3)', [id, email, '$argon2id$qa047-fixture-not-for-auth']);
    users.push(id);
    return id;
  }
  async function contact(userId, date) {
    const id = randomUUID();
    await client.query(`INSERT INTO public.contacts (id,user_id,name,company,last_contacted_at,updated_at)
      VALUES ($1,$2,'Synthetic QA047','Synthetic QA047',$3::timestamptz,'2026-12-01T00:00:00Z')`, [id, userId, date]);
    return id;
  }
  async function event(contactId, userId, date) {
    const id = randomUUID();
    await client.query(`INSERT INTO public.contact_interactions (id,contact_id,user_id,channel,summary,date)
      VALUES ($1,$2,$3,'email','Synthetic QA047',$4::timestamptz)`, [id, contactId, userId, date]);
    return id;
  }
  async function state(id) {
    return (await client.query('SELECT last_contacted_at::text AS date, updated_at::text AS updated, xmin::text AS version, notes FROM public.contacts WHERE id=$1', [id])).rows[0];
  }
  async function states(ids) {
    const rows = [];
    for (const id of ids) rows.push(await state(id));
    return rows;
  }
  async function dateEquals(id, value) {
    assert.equal((await client.query('SELECT last_contacted_at IS NOT DISTINCT FROM $2::timestamptz AS same FROM public.contacts WHERE id=$1', [id, value])).rows[0].same, true);
  }
  try {
    const identity = (await client.query("SELECT current_database() AS database, current_setting('server_version_num')::int AS version")).rows[0];
    assert.equal(identity.database, m.database);
    assert.equal(Math.floor(identity.version / 10000), 16);
    await t.test('audit is a native READ ONLY transaction and contains no data/schema writes', async () => {
      const owner = await user();
      await contact(owner, null);
      const seen = [];
      const tracked = { getTransactionStatus: () => client.getTransactionStatus(), query: async (sql, params) => {
        seen.push(sql);
        const result = await client.query(sql, params);
        if (sql.startsWith('BEGIN')) assert.equal((await client.query('SHOW transaction_read_only')).rows[0].transaction_read_only, 'on');
        return result;
      } };
      const plan = await auditDatabase(tracked, opts(owner));
      assert.equal(plan.candidates.length, 0);
      assert.match(seen[0], /^BEGIN.*READ ONLY$/);
      assert.equal(seen.some(sql => /^\s*(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE)\b/i.test(sql)), false);
    });
    await t.test('pool, caller transactions and overlapping helper calls are refused without consuming caller work', async () => {
      const owner = await user();
      const id = await contact(owner, '2026-01-01T00:00:00Z');
      await event(id, owner, '2026-11-28T00:00:00Z');
      const plan = await auditDatabase(client, opts(owner));
      await assert.rejects(auditDatabase(pool, opts(owner)), /Exclusive connected idle client/);
      await assert.rejects(applyDatabasePlan(pool, plan, opts(owner)), /Exclusive connected idle client/);
      await client.query('BEGIN');
      const pending = await contact(owner, null);
      await assert.rejects(auditDatabase(client, opts(owner)), /Exclusive connected idle client/);
      await assert.rejects(applyDatabasePlan(client, plan, opts(owner)), /Exclusive connected idle client/);
      assert.equal(client.getTransactionStatus(), 'T');
      assert.equal((await client.query('SELECT count(*)::int AS count FROM public.contacts WHERE id=$1', [pending])).rows[0].count, 1);
      await client.query('ROLLBACK');
      assert.equal((await client.query('SELECT count(*)::int AS count FROM public.contacts WHERE id=$1', [pending])).rows[0].count, 0);
      const first = auditDatabase(client, opts(owner));
      await assert.rejects(auditDatabase(client, opts(owner)), /Exclusive connected idle client/);
      await first;
      assert.equal(client.getTransactionStatus(), 'I');
    });
    await t.test('parent lock prevents a concurrent same-contact history insertion', async () => {
      const owner = await user();
      const id = await contact(owner, null);
      await event(id, owner, '2026-11-28T00:00:00Z');
      const plan = await auditDatabase(client, opts(owner));
      const other = await pool.connect();
      let blocked = false;
      const guarded = { getTransactionStatus: () => client.getTransactionStatus(), query: async (sql, params) => {
        const result = await client.query(sql, params);
        if (sql.includes('ORDER BY c.id FOR UPDATE OF c')) {
          await other.query('BEGIN');
          await other.query("SET LOCAL lock_timeout = '100ms'");
          try {
            await assert.rejects(other.query(`INSERT INTO public.contact_interactions (id,contact_id,user_id,channel,summary,date)
              VALUES ($1,$2,$3,'email','Synthetic blocked insert','2026-12-01T00:00:00Z')`, [randomUUID(), id, owner]), error => error.code === '55P03');
            blocked = true;
          } finally { await other.query('ROLLBACK'); }
        }
        return result;
      } };
      try { assert.equal((await applyDatabasePlan(guarded, plan, opts(owner))).updated, 1); }
      finally { other.release(); }
      assert.equal(blocked, true);
      assert.equal((await client.query('SELECT count(*)::int AS count FROM public.contact_interactions WHERE contact_id=$1', [id])).rows[0].count, 1);
    });
    await t.test('native precision, null initialization, manual date, offset ties and metadata preservation', async () => {
      const owner = await user();
      const older = await contact(owner, '2026-11-28T13:00:00.123456Z');
      const missing = await contact(owner, null);
      const manual = await contact(owner, '2026-12-30T13:00:00Z');
      const equal = await contact(owner, '2026-11-28T13:00:00Z');
      const empty = await contact(owner, '2026-01-01T00:00:00Z');
      await event(older, owner, '2026-11-28T13:00:00.123457Z');
      await event(missing, owner, '2026-11-20T00:00:00Z');
      await event(manual, owner, '2026-11-01T00:00:00Z');
      await event(equal, owner, '2026-11-28T08:00:00-05:00');
      const ids = [older, missing, manual, equal, empty];
      const before = await states(ids);
      const plan = await auditDatabase(client, opts(owner));
      assert.deepEqual(new Set(plan.candidates.map(row => row.id)), new Set([older, missing]));
      assert.equal((await applyDatabasePlan(client, plan, opts(owner))).updated, 2);
      await dateEquals(older, '2026-11-28T13:00:00.123457Z');
      await dateEquals(missing, '2026-11-20T00:00:00Z');
      const after = await states(ids);
      for (let i = 0; i < ids.length; i++) assert.equal(after[i].updated, before[i].updated);
      for (let i = 2; i < ids.length; i++) assert.deepEqual(after[i], before[i]);
      assert.equal((await auditDatabase(client, opts(owner))).candidates.length, 0);
      assert.deepEqual(await applyDatabasePlan(client, plan, opts(owner)), { updated: 0, alreadySatisfied: 2, receipts: [] });
      await client.query("UPDATE public.contacts SET last_contacted_at='2027-01-01T00:00:00Z' WHERE id=$1", [older]);
      const later = await state(older);
      assert.equal((await applyDatabasePlan(client, plan, opts(owner))).updated, 0);
      assert.deepEqual(await state(older), later);
    });
    await t.test('xmin, added history and deleted planned maximum all reject stale plans', async () => {
      for (const kind of ['xmin', 'history', 'deleted-maximum']) {
        const owner = await user();
        const id = await contact(owner, '2026-01-01T00:00:00Z');
        const interaction = await event(id, owner, '2026-11-28T00:00:00Z');
        const plan = await auditDatabase(client, opts(owner));
        if (kind === 'xmin') await client.query("UPDATE public.contacts SET notes='Synthetic concurrent edit' WHERE id=$1", [id]);
        if (kind === 'history') await event(id, owner, '2026-11-28T00:00:00Z');
        if (kind === 'deleted-maximum') await client.query('DELETE FROM public.contact_interactions WHERE id=$1 AND user_id=$2', [interaction, owner]);
        const before = await state(id);
        await assert.rejects(applyDatabasePlan(client, plan, opts(owner)), /stale/i);
        assert.deepEqual(await state(id), before);
      }
    });
    await t.test('scope, target identity and plan tampering fail without changing contact', async () => {
      const owner = await user();
      const other = await user();
      const id = await contact(owner, '2026-01-01T00:00:00Z');
      await event(id, owner, '2026-11-28T00:00:00Z');
      const plan = await auditDatabase(client, opts(owner));
      const before = await state(id);
      await assert.rejects(applyDatabasePlan(client, plan, opts(other)), /Invalid plan/);
      await assert.rejects(applyDatabasePlan(client, plan, { userId: owner, targetId: m.id + '-different' }), /Target changed/);
      const changed = structuredClone(plan);
      changed.candidates[0].newDate = '2027-01-01T00:00:00Z';
      await assert.rejects(applyDatabasePlan(client, changed, opts(owner)), /Invalid plan/);
      assert.deepEqual(await state(id), before);
    });
    await t.test('infinities and ownership inconsistencies quarantine; foreign contact remains untouched', async () => {
      const owner = await user();
      const other = await user();
      const badContact = await contact(owner, 'infinity');
      const badEvent = await contact(owner, '2026-01-01T00:00:00Z');
      const wrongOwner = await contact(owner, '2026-01-01T00:00:00Z');
      const foreign = await contact(other, '2026-01-01T00:00:00Z');
      await event(badContact, owner, '2026-11-28T00:00:00Z');
      await event(badEvent, owner, '-infinity');
      await event(wrongOwner, other, '2026-11-28T00:00:00Z');
      await event(foreign, owner, '2026-11-28T00:00:00Z');
      const before = await state(foreign);
      const plan = await auditDatabase(client, opts(owner));
      assert.equal(plan.candidates.length, 0);
      assert.equal(plan.diagnostics.invalidContactDates, 1);
      assert.equal(plan.diagnostics.invalidInteractionDates, 1);
      assert.equal(plan.diagnostics.mismatchedOwners, 1);
      assert.equal(plan.diagnostics.foreignContacts, 1);
      assert.equal(plan.diagnostics.orphaned, 0);
      assert.deepEqual(new Set(plan.diagnostics.quarantined), new Set([badContact, badEvent, wrongOwner]));
      assert.equal((await applyDatabasePlan(client, plan, opts(owner))).updated, 0);
      assert.deepEqual(await state(foreign), before);
    });
    await t.test('forced failure on second real UPDATE rolls back the first', async () => {
      const owner = await user();
      const ids = [await contact(owner, '2026-01-01T00:00:00Z'), await contact(owner, null)];
      for (const id of ids) await event(id, owner, '2026-11-28T00:00:00Z');
      const plan = await auditDatabase(client, opts(owner));
      const before = await states(ids);
      let updates = 0;
      const failing = { getTransactionStatus: () => client.getTransactionStatus(), query: (sql, params) => {
        if (/^\s*UPDATE public\.contacts SET last_contacted_at/.test(sql) && ++updates === 2) throw new Error('Synthetic second-update failure');
        return client.query(sql, params);
      } };
      await assert.rejects(applyDatabasePlan(failing, plan, opts(owner)), /Synthetic second-update failure/);
      assert.equal(updates, 2);
      assert.deepEqual(await states(ids), before);
    });
    await t.test('missing immediate FK guard refuses all updates and rolls back', async () => {
      const owner = await user();
      const id = await contact(owner, '2026-01-01T00:00:00Z');
      await event(id, owner, '2026-11-28T00:00:00Z');
      const plan = await auditDatabase(client, opts(owner));
      const before = await state(id);
      const seen = [];
      const missing = { getTransactionStatus: () => client.getTransactionStatus(), query: (sql, params) => {
        seen.push(sql);
        return sql.includes('FROM pg_catalog.pg_constraint') ? Promise.resolve({ rows: [{ present: false }] }) : client.query(sql, params);
      } };
      await assert.rejects(applyDatabasePlan(missing, plan, opts(owner)), /FK missing/);
      assert.equal(seen.some(sql => /^\s*UPDATE\b/.test(sql)), false);
      assert.equal(seen.at(-1), 'ROLLBACK');
      assert.deepEqual(await state(id), before);
    });
  } finally {
    try {
      if (users.length) await client.query('DELETE FROM public.users WHERE id=ANY($1::uuid[])', [users]);
    } finally { client.release(); await pool.end(); }
  }
});
