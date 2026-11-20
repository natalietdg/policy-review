// A page's audit chain in Forge app storage, out of reach of page editors. One record per key, claimed with
// FAIL_IF_EXISTS: two events at once never share a slot, the later one chains onto the earlier and moves on.
import { kvs, WhereConditions } from '@forge/kvs'; // named: the default import is undefined once bundled
import { createHash } from 'node:crypto';
import { chainAppend, verifyChain } from './proposals.js';

const MAX_CLAIMS = 50; // an append that loses this many races in a row gives up loudly
const legacyKey = (pageId) => `chain:${pageId}`; // records[] written before each record had its own key
const headKey = (pageId) => `chain:${pageId}:head`; // { count }: a hint where the end is, and how many there should be
const recordPrefix = (pageId) => `chain:${pageId}:r:`;
const recordKey = (pageId, n) => `${recordPrefix(pageId)}${String(n).padStart(7, '0')}`;
export const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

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
  const check = await verifyChain(records, sha256);
  const counted = (await kvs.get(headKey(pageId)))?.count ?? 0;
  if (check.ok && counted > records.length) return { ok: false, count: records.length, brokenAt: records.length + 1, records };
  return { ...check, records };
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
