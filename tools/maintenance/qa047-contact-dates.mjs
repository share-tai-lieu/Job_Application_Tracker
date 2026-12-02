import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const contactsKey = 'jobtrack.contacts.v1';
const interactionsKey = 'jobtrack.contact_interactions.v1';
const version = 'qa047-json-plan@1';
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const has = (value, key) => Object.hasOwn(value, key);
const hash = value => createHash('sha256').update(value).digest('hex');
const digest = value => hash(JSON.stringify(value));
const fail = message => { throw new Error(message); };

function timestamp(value) {
  if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) return { kind: 'missing' };
  if (typeof value !== 'string') return { kind: 'invalid' };
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!m) return { kind: 'invalid' };
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const zone = m[8];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || hour > 23 || minute > 59 || second > 59 ||
      (zone !== 'Z' && (Number(zone.slice(1, 3)) > 23 || Number(zone.slice(4)) > 59)) || zone === '-00:00') return { kind: 'invalid' };
  const whole = m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + zone;
  const ms = Date.parse(whole);
  if (!Number.isFinite(ms)) return { kind: 'invalid' };
  return { kind: 'valid', order: BigInt(ms) * 1000000n + BigInt((m[7] || '').padEnd(9, '0')), value };
}

function decode(text) {
  if (typeof text !== 'string') fail('JSON source text required');
  const document = JSON.parse(text.replace(/^\uFEFF/, ''));
  if (!record(document)) fail('Expected an export object');
  const demoLike = has(document, contactsKey) || has(document, interactionsKey);
  const accountLike = has(document, 'account') || has(document, 'data') || String(document.version || '').startsWith('jobtrack-export@');
  if (demoLike && accountLike) fail('Ambiguous account export and demo storage envelope');
  if (document.version === 'jobtrack-export@1') {
    if (!record(document.account) || typeof document.account.id !== 'string' || !document.account.id || !record(document.data)) fail('Invalid account export');
    const contacts = has(document.data, 'contacts') ? document.data.contacts : [];
    const interactions = has(document.data, 'contact_interactions') ? document.data.contact_interactions : [];
    if (!Array.isArray(contacts) || !Array.isArray(interactions)) fail('Invalid account CRM arrays');
    return { document, contacts, edges: interactions.map(event => ({ event })), format: 'account-export', ownerId: document.account.id,
      dateField: 'last_contacted_at', ownerField: 'user_id', contactField: 'contact_id', encodedContacts: false };
  }
  if (has(document, contactsKey) || has(document, interactionsKey)) {
    if (!has(document, contactsKey) || !has(document, interactionsKey)) fail('Both explicit demo storage keys required');
    const contacts = typeof document[contactsKey] === 'string' ? JSON.parse(document[contactsKey]) : document[contactsKey];
    const interactions = typeof document[interactionsKey] === 'string' ? JSON.parse(document[interactionsKey]) : document[interactionsKey];
    if (!Array.isArray(contacts) || !record(interactions)) fail('Invalid demo CRM storage shape');
    const edges = [];
    for (const [mapKey, events] of Object.entries(interactions)) {
      if (!Array.isArray(events)) fail('Invalid demo interaction array');
      for (const event of events) edges.push({ event, mapKey });
    }
    return { document, contacts, edges, format: 'demo-storage', ownerId: null,
      dateField: 'lastContactedAt', ownerField: 'userId', contactField: 'contactId', encodedContacts: typeof document[contactsKey] === 'string' };
  }
  fail('Unsupported export: normal demo download contains no CRM rows; explicit storage JSON is required');
}

function inspect(text) {
  const ctx = decode(text);
  const byId = new Map();
  const blocked = new Set();
  const latest = new Map();
  const seenEvents = new Map();
  const issues = [];
  const issue = (code, contactId, interactionId) => {
    issues.push({ code, ...(contactId ? { contactId } : {}), ...(interactionId ? { interactionId } : {}) });
    if (contactId) blocked.add(contactId);
  };
  for (const contact of ctx.contacts) {
    if (!record(contact) || typeof contact.id !== 'string' || !contact.id) fail('Invalid contact identity');
    if (byId.has(contact.id)) issue('duplicate_contact', contact.id);
    else byId.set(contact.id, contact);
    if (ctx.format === 'account-export' && contact[ctx.ownerField] !== ctx.ownerId) issue('owner_mismatch', contact.id);
    if (timestamp(contact[ctx.dateField]).kind === 'invalid') issue('invalid_contact_date', contact.id);
  }
  for (const { event, mapKey } of ctx.edges) {
    if (!record(event) || typeof event.id !== 'string' || !event.id || typeof event[ctx.contactField] !== 'string' || !event[ctx.contactField]) fail('Invalid interaction identity');
    const id = event[ctx.contactField];
    if (seenEvents.has(event.id)) {
      issue('duplicate_interaction', seenEvents.get(event.id), event.id);
      issue('duplicate_interaction', id, event.id);
    } else seenEvents.set(event.id, id);
    if (mapKey !== undefined && mapKey !== id) {
      issue('map_contact_mismatch', mapKey, event.id);
      issue('map_contact_mismatch', id, event.id);
      continue;
    }
    const contact = byId.get(id);
    if (!contact) { issue('orphan_interaction', id, event.id); continue; }
    const owner = contact[ctx.ownerField] ?? null;
    const eventOwner = event[ctx.ownerField] ?? null;
    if (owner !== eventOwner || (ctx.format === 'account-export' && eventOwner !== ctx.ownerId)) {
      issue('owner_mismatch', id, event.id);
      continue;
    }
    const date = timestamp(event.date);
    if (date.kind !== 'valid') { issue('invalid_interaction_date', id, event.id); continue; }
    if (!latest.has(id) || date.order > latest.get(id).order) latest.set(id, date);
  }
  const candidates = [];
  for (const [index, contact] of ctx.contacts.entries()) {
    const next = latest.get(contact.id);
    if (blocked.has(contact.id) || !next) continue;
    const previous = timestamp(contact[ctx.dateField]);
    if (previous.kind === 'missing' || next.order > previous.order) candidates.push({ index, id: contact.id,
      field: ctx.dateField, from: contact[ctx.dateField] ?? null, to: next.value });
  }
  const body = { version, format: ctx.format, ownerId: ctx.ownerId, sourceSha256: hash(text), candidates,
    diagnostics: { contactsScanned: ctx.contacts.length, interactionsScanned: ctx.edges.length,
      quarantinedIds: [...blocked].sort(), issues } };
  return { ctx, plan: { ...body, digest: digest(body) } };
}

export function auditJsonText(text) { return inspect(text).plan; }

export function applyJsonText(text, suppliedPlan) {
  const { ctx, plan } = inspect(text);
  if (!record(suppliedPlan)) fail('Invalid plan');
  const { digest: suppliedDigest, ...body } = suppliedPlan;
  if (digest(body) !== suppliedDigest || suppliedDigest !== plan.digest) fail('Plan changed or source stale; run a fresh audit');
  for (const row of plan.candidates) ctx.contacts[row.index][ctx.dateField] = row.to;
  if (ctx.encodedContacts && plan.candidates.length) ctx.document[contactsKey] = JSON.stringify(ctx.contacts);
  return plan.candidates.length ? JSON.stringify(ctx.document, null, 2) + '\n' : text;
}

async function source(path) {
  const bytes = await readFile(path);
  const text = bytes.toString('utf8');
  if (!Buffer.from(text, 'utf8').equals(bytes)) fail('Source must be valid UTF-8');
  return text;
}

export async function auditJsonFile(input, planOutput) {
  if (resolve(input) === resolve(planOutput)) fail('Plan output must be a new path');
  const plan = auditJsonText(await source(input));
  await writeFile(planOutput, JSON.stringify(plan, null, 2) + '\n', { flag: 'wx' });
  return plan;
}

export async function copyJsonFile(input, planPath, output) {
  if ([resolve(input), resolve(planPath)].includes(resolve(output))) fail('Corrected output must be a new path');
  const text = await source(input);
  const plan = JSON.parse(await source(planPath));
  const corrected = applyJsonText(text, plan);
  await writeFile(output, corrected, { flag: 'wx' });
  return { updated: plan.candidates.length, output: resolve(output) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [mode, ...args] = process.argv.slice(2);
    if (mode === 'audit' && args.length === 2) {
      const plan = await auditJsonFile(args[0], args[1]);
      console.log(JSON.stringify({ format: plan.format, candidates: plan.candidates.length, quarantined: plan.diagnostics.quarantinedIds.length, plan: resolve(args[1]) }));
    } else if (mode === 'copy' && args.length === 3) console.log(JSON.stringify(await copyJsonFile(...args)));
    else fail('Usage: audit <input.json> <new-plan.json> | copy <input.json> <plan.json> <new-output.json>');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
