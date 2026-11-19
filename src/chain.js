// A page's audit chain in Forge app storage, out of reach of page editors. One record per key, so two events at once
// each take a slot instead of one overwriting the other's whole list.
// @forge/api 5 storage has no fail-if-exists write, so a slot is claimed by read, write, re-read: this narrows the race
// to two writes landing between each other's re-reads, it cannot close it. @forge/kvs FAIL_IF_EXISTS would.
import { storage, startsWith } from '@forge/api';
import { createHash, randomUUID } from 'node:crypto';
import { chainAppend, verifyChain } from './proposals.js';

const MAX_CLAIMS = 50; // an append that loses this many races in a row gives up loudly
const legacyKey = (pageId) => `chain:${pageId}`; // records[] written before each record had its own key
const headKey = (pageId) => `chain:${pageId}:head`; // { count }: a hint where the end is, and how many there should be
const recordPrefix = (pageId) => `chain:${pageId}:r:`;
const recordKey = (pageId, n) => `${recordPrefix(pageId)}${String(n).padStart(7, '0')}`;
export const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

// The last record before the first free slot, starting from the head's hint.
async function endOf(pageId) {
  const legacy = (await storage.get(legacyKey(pageId))) ?? [];
  let last = legacy.at(-1) ?? null;
  const hint = (await storage.get(headKey(pageId)))?.count ?? 0;
  if (hint > legacy.length) last = (await storage.get(recordKey(pageId, hint))) ?? last;
  for (;;) {
    const next = await storage.get(recordKey(pageId, (last?.n ?? 0) + 1));
    if (!next) return last;
    last = next;
  }
}

// Write the slot if it is empty, then read it back: someone else's record there means we lost and chain onto theirs.
async function claim(pageId, record) {
  const key = recordKey(pageId, record.n);
  const taken = await storage.get(key);
  if (taken) return taken;
  await storage.set(key, record);
  const back = await storage.get(key);
  return back?.claim === record.claim ? null : back;
}

export async function appendChain(pageId, entry) {
  let last = await endOf(pageId);
  for (let tries = 0; ; tries += 1) {
    if (tries >= MAX_CLAIMS) throw new Error(`audit chain on page ${pageId} is busy`);
    const [record] = (await chainAppend(last ? [last] : [], entry, sha256)).slice(-1);
    const winner = await claim(pageId, { ...record, claim: randomUUID() });
    if (!winner) { last = record; break; }
    last = winner;
  }
  await storage.set(headKey(pageId), { count: last.n }); // a stale hint only costs a few extra reads
}

// Every record in order, re-hashed. A missing record breaks the chain where it was; a missing newest one shows as
// fewer records than the head counted.
export async function chainState(pageId) {
  const legacy = (await storage.get(legacyKey(pageId))) ?? [];
  const keyed = await queryAll(recordPrefix(pageId));
  const records = [...legacy, ...keyed.sort((a, b) => a.key.localeCompare(b.key)).map(({ value }) => stripClaim(value))];
  const check = await verifyChain(records, sha256);
  const counted = (await storage.get(headKey(pageId)))?.count ?? 0;
  if (check.ok && counted > records.length) return { ok: false, count: records.length, brokenAt: records.length + 1, records };
  return { ...check, records };
}

const stripClaim = ({ claim: _claim, ...record }) => record;

async function queryAll(prefix) {
  const out = [];
  let cursor;
  do {
    const q = storage.query().where('key', startsWith(prefix)).limit(50);
    const { results = [], nextCursor } = await (cursor ? q.cursor(cursor) : q).getMany();
    out.push(...results);
    cursor = nextCursor;
  } while (cursor);
  return out;
}
