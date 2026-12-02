import { createHash } from 'node:crypto';

const version = 'qa047-db-plan@1';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail = message => { throw new Error(message); };

function scope(userId, targetId) {
  if (!uuid.test(userId || '')) fail('Explicit scoped user UUID required');
  if (typeof targetId !== 'string' || !targetId.trim()) fail('Explicit target identity required');
  return userId.toLowerCase();
}

const activeClients = new WeakSet();

async function transaction(client, readOnly, action) {
  if (!client || typeof client.query !== 'function' || typeof client.getTransactionStatus !== 'function' ||
      client.getTransactionStatus() !== 'I' || activeClients.has(client)) fail('Exclusive connected idle client required');
  activeClients.add(client);
  let begun = false;
  try {
    await client.query(readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN');
    begun = true;
    await client.query("SET LOCAL TIME ZONE 'UTC'");
    await client.query("SET LOCAL datestyle = 'ISO, YMD'");
    await client.query("SET LOCAL statement_timeout = '10s'");
    await client.query("SET LOCAL lock_timeout = '1s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '10s'");
    const result = await action();
    await client.query('COMMIT');
    return result;
  } catch (error) {
    if (begun) try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    activeClients.delete(client);
  }
}

async function identity(client, targetId) {
  const result = await client.query(`
    SELECT current_database() AS database, current_user AS role,
           inet_server_addr()::text AS address, inet_server_port() AS port,
           current_setting('server_version_num') AS version,
           pg_postmaster_start_time()::text AS started,
           to_regclass('public.contacts')::oid::text AS contacts,
           to_regclass('public.contact_interactions')::oid::text AS interactions
  `);
  const value = result.rows[0];
  return { fingerprint: hash({ targetId, ...value }), available: Boolean(value.contacts && value.interactions) };
}

async function readRows(client, userId, ids = null) {
  const result = await client.query(`
    SELECT c.id::text AS id, c.last_contacted_at::text AS "oldDate",
           isfinite(c.last_contacted_at) AS "oldFinite",
           c.updated_at::text AS "updatedAt", c.xmin::text AS "rowVersion",
           h.latest::text AS "newDate", h."badDates", h."wrongOwners", h.history,
           (h.latest IS NOT NULL AND
             (c.last_contacted_at IS NULL OR c.last_contacted_at < h.latest)) AS "needsRepair"
    FROM public.contacts c
    CROSS JOIN LATERAL (
      SELECT max(i.date) FILTER (WHERE i.user_id = c.user_id AND isfinite(i.date)) AS latest,
             count(*) FILTER (WHERE i.user_id = c.user_id AND
               (i.date IS NULL OR NOT isfinite(i.date)))::int AS "badDates",
             count(*) FILTER (WHERE i.user_id IS DISTINCT FROM c.user_id)::int AS "wrongOwners",
             coalesce(jsonb_agg(jsonb_build_array(i.id::text, i.user_id = c.user_id, i.date::text)
               ORDER BY i.id), '[]'::jsonb)::text AS history
      FROM public.contact_interactions i WHERE i.contact_id = c.id
    ) h
    WHERE c.user_id = $1 AND ($2::uuid[] IS NULL OR c.id = ANY($2::uuid[]))
    ORDER BY c.id
  `, [userId, ids]);
  return result.rows.map(({ history, ...row }) => ({ ...row, historyFingerprint: hash(history) }));
}

const safe = row => (row.oldDate === null || row.oldFinite === true) && row.badDates === 0 && row.wrongOwners === 0;
const candidate = row => ({ id: row.id, oldDate: row.oldDate, newDate: row.newDate,
  updatedAt: row.updatedAt, rowVersion: row.rowVersion, historyFingerprint: row.historyFingerprint });

export async function auditDatabase(client, { userId, targetId }) {
  userId = scope(userId, targetId);
  return transaction(client, true, async () => {
    const target = await identity(client, targetId);
    const rows = target.available ? await readRows(client, userId) : [];
    let orphaned = 0;
    let foreignContacts = 0;
    if (target.available) {
      const result = await client.query(`
        SELECT count(*) FILTER (WHERE c.id IS NULL)::int AS orphaned,
               count(*) FILTER (WHERE c.id IS NOT NULL AND c.user_id <> $1)::int AS foreign
        FROM public.contact_interactions i
        LEFT JOIN public.contacts c ON c.id = i.contact_id WHERE i.user_id = $1
      `, [userId]);
      orphaned = result.rows[0].orphaned;
      foreignContacts = result.rows[0].foreign;
    }
    const body = { version, userId, targetFingerprint: target.fingerprint,
      status: target.available ? 'ready' : 'no-crm-tables',
      candidates: rows.filter(row => safe(row) && row.needsRepair).map(candidate),
      diagnostics: { scanned: rows.length, quarantined: rows.filter(row => !safe(row)).map(row => row.id),
        invalidContactDates: rows.filter(row => row.oldDate !== null && !row.oldFinite).length,
        invalidInteractionDates: rows.reduce((sum, row) => sum + row.badDates, 0),
        mismatchedOwners: rows.reduce((sum, row) => sum + row.wrongOwners, 0), orphaned, foreignContacts }
    };
    return { ...body, digest: hash(body) };
  });
}

export async function applyDatabasePlan(client, plan, { userId, targetId }) {
  userId = scope(userId, targetId);
  if (!plan || typeof plan !== 'object' || !Array.isArray(plan.candidates) ||
      !plan.candidates.every(row => row && typeof row === 'object' && !Array.isArray(row))) fail('Invalid plan');
  const { digest, ...body } = plan;
  if (plan.version !== version || plan.userId !== userId || plan.status !== 'ready' || digest !== hash(body)) fail('Invalid plan');
  const ids = plan.candidates.map(row => row.id);
  if (ids.some(id => !uuid.test(id || '')) || new Set(ids).size !== ids.length) fail('Invalid candidate IDs');
  return transaction(client, false, async () => {
    const target = await identity(client, targetId);
    if (!target.available || target.fingerprint !== plan.targetFingerprint) fail('Target changed; run a fresh audit');
    if (ids.length === 0) return { updated: 0, alreadySatisfied: 0, receipts: [] };
    const locked = await client.query(`
      SELECT c.id FROM public.contacts c
      WHERE c.user_id = $1 AND c.id = ANY($2::uuid[])
      ORDER BY c.id FOR UPDATE OF c
    `, [userId, ids]);
    if (locked.rows.length !== ids.length) fail('Plan stale: contact missing or owner changed');
    await client.query(`
      SELECT i.id FROM public.contact_interactions i
      JOIN public.contacts c ON c.id = i.contact_id
      WHERE c.user_id = $1 AND c.id = ANY($2::uuid[])
      ORDER BY i.id FOR SHARE OF i
    `, [userId, ids]);
    const fk = await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint k
        JOIN pg_catalog.pg_attribute a ON a.attrelid = k.conrelid AND a.attname = 'contact_id'
        JOIN pg_catalog.pg_attribute p ON p.attrelid = k.confrelid AND p.attname = 'id'
        WHERE k.contype = 'f' AND k.conrelid = 'public.contact_interactions'::regclass
          AND k.confrelid = 'public.contacts'::regclass
          AND k.conkey = ARRAY[a.attnum]::smallint[]
          AND k.confkey = ARRAY[p.attnum]::smallint[]
          AND k.convalidated AND NOT k.condeferrable
      ) AS present
    `);
    if (fk.rows[0]?.present !== true) fail('Expected validated immediate contact FK missing; apply refused');
    const current = await readRows(client, userId, ids);
    if (current.every(row => safe(row) && !row.needsRepair)) {
      const satisfied = await client.query(`
        SELECT count(*)::int AS satisfied FROM public.contacts c
        JOIN unnest($2::uuid[], $3::timestamptz[]) AS p(id, planned_date) ON p.id = c.id
        WHERE c.user_id = $1 AND c.last_contacted_at >= p.planned_date
      `, [userId, ids, plan.candidates.map(row => row.newDate)]);
      if (satisfied.rows[0]?.satisfied === ids.length) return { updated: 0, alreadySatisfied: ids.length, receipts: [] };
    }
    const expected = current.filter(row => safe(row) && row.needsRepair).map(candidate);
    if (hash(expected) !== hash(plan.candidates)) fail('Plan stale; run a fresh audit');
    const receipts = [];
    for (const row of plan.candidates) {
      const result = await client.query(`
        UPDATE public.contacts SET last_contacted_at = $6::timestamptz
        WHERE id = $1 AND user_id = $2
          AND last_contacted_at IS NOT DISTINCT FROM $3::timestamptz
          AND updated_at IS NOT DISTINCT FROM $4::timestamptz AND xmin::text = $5
          AND ($3::timestamptz IS NULL OR $3::timestamptz < $6::timestamptz)
        RETURNING id::text, last_contacted_at::text AS "newDate", xmin::text AS "rowVersion"
      `, [row.id, userId, row.oldDate, row.updatedAt, row.rowVersion, row.newDate]);
      if (result.rows.length !== 1) fail('Plan stale during update');
      receipts.push({ ...row, newRowVersion: result.rows[0].rowVersion });
    }
    const after = await readRows(client, userId, ids);
    for (const row of after) {
      const before = plan.candidates.find(item => item.id === row.id);
      if (!safe(row) || row.needsRepair || row.oldDate !== before.newDate ||
          row.updatedAt !== before.updatedAt || row.historyFingerprint !== before.historyFingerprint) fail('Post-update verification failed');
    }
    return { updated: receipts.length, alreadySatisfied: 0, receipts };
  });
}
