// A page's audit chain in Forge app storage, out of reach of page editors. One record per key, claimed with
// FAIL_IF_EXISTS: two events at once never share a slot, the later one chains onto the earlier and moves on.
import { kvs, WhereConditions } from '@forge/kvs'; // named: the default import is undefined once bundled
import { createHash } from 'node:crypto';
import { chainAppend, chainReseal, verifyChain } from './proposals.js';

const MAX_CLAIMS = 50; // an append that loses this many races in a row gives up loudly
const legacyKey = (pageId) => `chain:${pageId}`; // records[] written before each record had its own key
const headKey = (pageId) => `chain:${pageId}:head`; // { count }: a hint where the end is, and how many there should be
const recordPrefix = (pageId) => `chain:${pageId}:r:`;
const recordKey = (pageId, n) => `${recordPrefix(pageId)}${String(n).padStart(7, '0')}`;
export const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

// Before format 2 a record's hash covered its entry in the order record() was called with, plus `at` last. Storage
// sorts keys on the way back, so each order the code ever wrote is listed here and tried: the values must still match.
const EARLIER_ORDERS = [
  ['type', 'by', 'byId', 'added', 'removed', 'at'], // must read changed, from the audience setter
  ['type', 'added', 'removed', 'by', 'byId', 'at'], // must read changed, from propose
  ['type', 'dueDate', 'by', 'byId', 'at'],
  ['type', 'value', 'by', 'byId', 'at'], // control id
  ['type', 'proposalId', 'revision', 'sentences', 'by', 'byId', 'at'],
  ['type', 'proposalId', 'revision', 'reason', 'by', 'byId', 'at'], // withdrawn, objection
  ['type', 'proposalId', 'revision', 'for', 'signedWith', 'intent', 'by', 'byId', 'at'],
  ['type', 'proposalId', 'revision', 'for', 'signedAs', 'by', 'byId', 'at'],
  ['type', 'proposalId', 'revision', 'for', 'signedAs', 'via', 'by', 'byId', 'at'], // approval from Slack
  ['type', 'proposalId', 'revision', 'version', 'receipts', 'by', 'byId', 'at'],
  ['type', 'users', 'at'], // page locked, page unlocked
  ['type', 'proposalId', 'revision', 'effective', 'by', 'byId', 'at'],
  ['type', 'proposalId', 'was', 'reason', 'by', 'byId', 'at'],
  ['type', 'dueDate', 'version', 'people', 'groups', 'at'],
];
const GROUP_ORDER = ['id', 'name', 'members', 'read']; // a due-date snapshot's groups
const inOrder = (obj, order) => Object.fromEntries(order.filter((k) => k in obj).map((k) => [k, obj[k]]));
export function earlierEntries(entry) {
  const keys = Object.keys(entry).sort().join();
  return EARLIER_ORDERS.filter((order) => [...order].sort().join() === keys).map((order) => {
    const out = inOrder(entry, order);
    if (Array.isArray(out.groups)) out.groups = out.groups.map((g) => inOrder(g, GROUP_ORDER));
    return out;
  });
}

// The last record before the first free slot, starting from the head's hint.
async function endOf(pageId) {
  const legacy = (await kvs.get(legacyKey(pageId))) ?? [];
  let last = legacy.at(-1) ?? null;
  const hint = (await kvs.get(headKey(pageId)))?.count ?? 0;
  if (hint > legacy.length) last = (await kvs.get(recordKey(pageId, hint))) ?? last;
  for (;;) {
    const next = await kvs.get(recordKey(pageId, (last?.n ?? 0) + 1));
    if (!next) return last;
    last = next;
  }
}

// Claim one slot; a refusal means someone else wrote it first, so their record is the one we chain onto.
async function claim(pageId, record) {
  const key = recordKey(pageId, record.n);
  try {
    await kvs.set(key, record, { keyPolicy: 'FAIL_IF_EXISTS' });
    return null;
  } catch (e) {
    const taken = await kvs.get(key);
    if (!taken) throw e; // not a conflict: a real storage failure
    return taken;
  }
}

export async function appendChain(pageId, entry) {
  let last = await endOf(pageId);
  for (let tries = 0; ; tries += 1) {
    if (tries >= MAX_CLAIMS) throw new Error(`audit chain on page ${pageId} is busy`);
    const [record] = (await chainAppend(last ? [last] : [], entry, sha256)).slice(-1);
    const winner = await claim(pageId, record);
    if (!winner) { last = record; break; }
    last = winner;
  }
  await kvs.set(headKey(pageId), { count: last.n }); // a stale hint only costs a few extra reads
}

// Every record in order, re-hashed. A missing record breaks the chain where it was; a missing newest one shows as
// fewer records than the head counted.
export async function chainState(pageId) {
  const legacy = (await kvs.get(legacyKey(pageId))) ?? [];
  const keyed = await queryAll(recordPrefix(pageId));
  const records = [...legacy, ...keyed.sort((a, b) => a.key.localeCompare(b.key)).map(({ value }) => value)];
  const check = await verifyChain(records, sha256, earlierEntries);
  const counted = (await kvs.get(headKey(pageId)))?.count ?? 0;
  if (check.ok && counted > records.length) return { ok: false, count: records.length, brokenAt: records.length + 1, earlier: check.earlier, records };
  return { ...check, records };
}

// Personal data erasure: `rewriteEntry` returns the same entry when it has nothing to change. Each changed record, and
// every record after it, is re-hashed; a link that was already broken stays broken. Returns how many entries changed.
export async function rewriteChain(pageId, rewriteEntry) {
  const legacy = (await kvs.get(legacyKey(pageId))) ?? [];
  const keyed = (await queryAll(recordPrefix(pageId))).sort((a, b) => a.key.localeCompare(b.key)).map(({ value }) => value);
  let changed = 0;
  let resealedHash = null; // the previous record's new hash, once a record has been re-sealed
  let previousHash = null; // the previous record's stored hash, to tell an intact link from a broken one
  const out = [];
  for (const record of [...legacy, ...keyed]) {
    const entry = rewriteEntry(record.entry);
    if (entry !== record.entry) changed += 1;
    const linked = record.prev === previousHash;
    previousHash = record.hash;
    if (entry === record.entry && resealedHash === null) { out.push(record); continue; }
    const next = await chainReseal(record, entry, resealedHash !== null && linked ? resealedHash : record.prev, sha256);
    out.push(next);
    resealedHash = next.hash;
  }
  if (!changed) return 0;
  if (legacy.length) await kvs.set(legacyKey(pageId), out.slice(0, legacy.length));
  for (const record of out.slice(legacy.length)) await kvs.set(recordKey(pageId, record.n), record);
  return changed;
}

async function queryAll(prefix) {
  const out = [];
  let cursor;
  do {
    const q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(50);
    const { results = [], nextCursor } = await (cursor ? q.cursor(cursor) : q).getMany();
    out.push(...results);
    cursor = nextCursor;
  } while (cursor);
  return out;
}
