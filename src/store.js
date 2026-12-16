// Where the app keeps data that grows with the number of readers: read receipts, Must read results at a due date and
// who the last publish comment reached. Each is split across keys so no single value nears Forge's 240 KiB limit.
// Key layout (see POLICY-STORAGE-PLAN.md §2):
//   ack:<page>:<version 6 digits>:<accountId>   one read, written once (FAIL_IF_EXISTS): the record of truth
//   ackShard:<page>:<0-f>                        { accountId: { n, v, a, pv, pa } } latest and previous read, an index
//   acks:<page>                                  the old one-map layout, read only, merged in (newer version wins)
//   mustReadSnapshot:<page>:<due>                the due-date result's header, also its commit marker
//   mrsPart:<page>:<due>:<runId>:<NNN>           its rows, up to 1,000 a part
//   readersTold:<page>:<0-f>                     { version, at, ids } who the publish comment reached, per shard
//   proposal:<page>:<id>                         one change
//   proposalIndex:<page>                         which changes are open, the newest closed ones, and what the board needs
//   receipt:<page>:<proposalId>                  { receipts } of one published change, written once
//   receipt:<page>:carried:<NNN>                 { receipts } carried over from another app, in parts
//   proposals:<page>, receipts:<page>            the old one-list layout: read until the page has an index, then mirrored
import { kvs, WhereConditions } from '@forge/kvs'; // named: the default import is undefined once bundled
import { createHash, randomBytes } from 'node:crypto';
import { canonicalJson, inCreationOrder, inForce, inReceiptOrder, isOpen, mergeProposal } from './proposals.js';

export const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

// Forge limits: 240 KiB a value, 25 keys and 4 MB a batch, 100 results a query page.
export const VALUE_GUARD_BYTES = 230 * 1024; // refuse before Forge does, with a message that names the key
const BATCH_MAX_KEYS = 25, BATCH_MAX_BYTES = 4 * 1000 * 1000;
const QUERY_PAGE = 100;

// ---- keys ----
export const SHARDS = '0123456789abcdef'.split('');
// The first hex character of the account id's SHA-256: 16 shards, the same shard for a person on every page.
export const shardOf = (accountId) => sha256(accountId)[0];
const paddedVersion = (version) => String(version).padStart(6, '0');
export const legacyAcksKey = (pageId) => `acks:${pageId}`;
export const ackKey = (pageId, version, accountId) => `ack:${pageId}:${paddedVersion(version)}:${accountId}`;
export const ackPrefix = (pageId) => `ack:${pageId}:`;
export const ackShardKey = (pageId, shard) => `ackShard:${pageId}:${shard}`;
export const snapshotKey = (pageId, dueDate) => `mustReadSnapshot:${pageId}:${dueDate}`;
// Not under mustReadSnapshot: so the header queries never pick up parts.
export const snapshotPartKey = (pageId, dueDate, runId, n) => `mrsPart:${pageId}:${dueDate}:${runId}:${String(n).padStart(3, '0')}`;
export const legacyReadersToldKey = (pageId) => `readersTold:${pageId}`;
export const readersToldKey = (pageId, shard) => `readersTold:${pageId}:${shard}`;

// ---- size guard and plain writes ----
export class ValueTooLargeError extends Error {
  constructor(key, bytes) {
    super(`Storage value for ${key} would be ${(bytes / 1024).toFixed(1)} KiB, over the ${VALUE_GUARD_BYTES / 1024} KiB the app allows (Forge refuses 240 KiB)`);
    this.name = 'ValueTooLargeError';
    this.code = 'VALUE_TOO_LARGE';
    this.key = key;
    this.bytes = bytes;
  }
}
export const valueBytes = (value) => Buffer.byteLength(JSON.stringify(value) ?? '', 'utf8');
export function assertFits(key, value) {
  const bytes = valueBytes(value);
  if (bytes > VALUE_GUARD_BYTES) throw new ValueTooLargeError(key, bytes);
}
export async function setChecked(key, value, options) {
  assertFits(key, value);
  return options ? kvs.set(key, value, options) : kvs.set(key, value);
}

// The settle pause before a read-back; a scale test sets both to 0 to drive thousands of writes.
export const settle = { minMs: 100, jitterMs: 150 };
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const settlePause = () => pause(settle.minMs + Math.floor(Math.random() * settle.jitterMs));

// Frees a claim whose holder died, once: only the waiter that wins the takeover key deletes, and only if the dead
// owner still holds it. The takeover key outlives the call so a late waiter never frees its successor's claim.
export async function takeOverStale(key, held) {
  try { await kvs.set(`claimTakeover:${key}:${held.owner}`, { at: Date.now() }, { keyPolicy: 'FAIL_IF_EXISTS', ttl: { value: 1, unit: 'DAYS' } }); } catch { return; }
  if ((await kvs.get(key))?.owner === held.owner) await kvs.delete(key);
}

// A value many people write at once: apply one person's change to the fresh value, read it back after a beat, and
// apply it again if another writer's save replaced it.
export async function updateShared(key, change, landed, empty = {}) {
  let value;
  for (let attempt = 0; attempt < 5; attempt++) {
    value = change((await kvs.get(key)) ?? empty);
    await setChecked(key, value);
    await settlePause();
    if (landed((await kvs.get(key)) ?? empty)) return value;
  }
  return value;
}

// ---- batches and queries ----
// Batches of at most 25 keys and 4 MB, in order.
function batchesOf(items, bytesOf = () => 0) {
  const out = [];
  let batch = [], bytes = 0;
  for (const item of items) {
    const size = bytesOf(item);
    if (batch.length && (batch.length === BATCH_MAX_KEYS || bytes + size > BATCH_MAX_BYTES)) { out.push(batch); batch = []; bytes = 0; }
    batch.push(item); bytes += size;
  }
  if (batch.length) out.push(batch);
  return out;
}
// key -> value for every key that exists. A missing key may come back in failedKeys or not at all; any other failure
// is read again on its own, so a passing hiccup never reads as "nobody has read".
export async function batchGetAll(keys) {
  const found = new Map();
  await Promise.all(batchesOf([...new Set(keys)].map((key) => ({ key }))).map(async (batch) => {
    const { successfulKeys = [], failedKeys = [] } = await kvs.batchGet(batch);
    for (const { key, value } of successfulKeys) found.set(key, value);
    for (const { key, error } of failedKeys) {
      if (error?.code === 'KEY_NOT_FOUND') continue;
      const value = await kvs.get(key);
      if (value !== undefined) found.set(key, value);
    }
  }));
  return found;
}
// Every item written, or an error naming the keys that were not.
export async function batchSetAll(items) {
  for (const item of items) assertFits(item.key, item.value);
  for (const batch of batchesOf(items, (item) => valueBytes(item.value))) {
    const { failedKeys = [] } = await kvs.batchSet(batch);
    if (failedKeys.length) throw new Error(`storage refused ${failedKeys.map((f) => `${f.key} (${f.error?.code ?? 'error'})`).join(', ')}`);
  }
}
export async function batchDeleteAll(keys) {
  for (const batch of batchesOf([...new Set(keys)].map((key) => ({ key })))) await kvs.batchDelete(batch);
}
// One page of keys under a prefix, in key order. Query is eventually consistent: history and exports only.
export async function queryPage(prefix, cursor, limit = QUERY_PAGE) {
  const q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(limit);
  const { results = [], nextCursor } = await (cursor ? q.cursor(cursor) : q).getMany();
  return { results, cursor: nextCursor ?? null };
}
export async function queryAll(prefix) {
  const out = [];
  let cursor = null;
  do { const page = await queryPage(prefix, cursor); out.push(...page.results); cursor = page.cursor; } while (cursor);
  return out;
}

// ---- read receipts ----
// One person's entry in an ack shard after they read `version`: a higher version moves the latest read into pv/pa;
// the same or a lower version changes nothing, so the first press of a version keeps its time.
export function withRead(shard, accountId, { name, version, at }) {
  const before = shard[accountId];
  if (before && before.v >= version) return shard;
  const entry = before ? { n: name, v: version, a: at, pv: before.v, pa: before.a } : { n: name, v: version, a: at };
  return { ...shard, [accountId]: entry };
}
// Records a read: the per-version key first (the truth; a second press keeps the first), then the person's shard.
// Returns the read as kept, with the time of the first press.
export async function recordRead(pageId, { accountId, name, version, at }) {
  const key = ackKey(pageId, version, accountId);
  let kept = { name, at };
  try { await kvs.set(key, kept, { keyPolicy: 'FAIL_IF_EXISTS' }); } catch (e) {
    const earlier = await kvs.get(key);
    if (!earlier) throw e; // not a second press: a real storage failure
    kept = earlier;
  }
  const read = { name: kept.name ?? name, version, at: kept.at };
  await updateShared(ackShardKey(pageId, shardOf(accountId)), (shard) => withRead(shard, accountId, read), (shard) => (shard[accountId]?.v ?? 0) >= version);
  return read;
}
// A read in the shape the panel has always had: { name, version, at, history: [{ version, at }] }.
const fromShardEntry = (e) => ({ name: e.n, version: e.v, at: e.a, history: e.pv ? [{ version: e.pv, at: e.pa }] : [] });
// The old map's entry and the shard's entry for one person, joined: the newer version is the latest read, every other
// version read goes into history once, at its first time.
export function mergeReads(older, newer) {
  if (!older) return newer;
  if (!newer) return older;
  const firstAt = new Map();
  for (const r of [older, ...(older.history ?? []), newer, ...(newer.history ?? [])]) {
    const at = firstAt.get(r.version);
    if (!at || r.at < at) firstAt.set(r.version, r.at);
  }
  const latest = newer.version >= older.version ? newer : older;
  const history = [...firstAt].filter(([version]) => version !== latest.version).sort((a, b) => a[0] - b[0]).map(([version, at]) => ({ version, at }));
  return { name: latest.name, version: latest.version, at: firstAt.get(latest.version), history };
}
function mergeAcks(legacy, shards) {
  const out = { ...(legacy ?? {}) };
  for (const shard of shards) for (const [accountId, entry] of Object.entries(shard ?? {})) out[accountId] = mergeReads(out[accountId], fromShardEntry(entry));
  return out;
}
// Everyone's reads on a page: one batch of the 16 shards plus the old map.
export async function readAcks(pageId) {
  const [legacy, shards] = await Promise.all([kvs.get(legacyAcksKey(pageId)), batchGetAll(SHARDS.map((h) => ackShardKey(pageId, h)))]);
  return mergeAcks(legacy, [...shards.values()]);
}
// Only the viewer's read: their shard and their entry in the old map.
export async function readViewerAck(pageId, accountId) {
  if (!accountId) return {};
  const [legacy, shard] = await Promise.all([kvs.get(legacyAcksKey(pageId)), kvs.get(ackShardKey(pageId, shardOf(accountId)))]);
  return mergeAcks(legacy?.[accountId] ? { [accountId]: legacy[accountId] } : {}, shard?.[accountId] ? [{ [accountId]: shard[accountId] }] : []);
}
// Whether each person has a read of exactly `version` on record, from the per-version keys: the check a lost shard
// update or two reads since cannot fool. Returns accountId -> { name, at } for those who have one.
export async function readsOfVersion(pageId, version, accountIds) {
  const found = await batchGetAll(accountIds.map((id) => ackKey(pageId, version, id)));
  const out = new Map();
  for (const id of accountIds) { const v = found.get(ackKey(pageId, version, id)); if (v) out.set(id, v); }
  return out;
}
// Every read on record, a page of ack keys at a time, oldest version first: for the register.
export async function ackHistoryPage(pageId, cursor) {
  const page = await queryPage(ackPrefix(pageId), cursor);
  const reads = page.results.map(({ key, value }) => {
    const [version, ...rest] = key.slice(ackPrefix(pageId).length).split(':');
    return { accountId: rest.join(':'), name: value?.name ?? '', version: Number(version), at: value?.at ?? '' };
  });
  return { reads, cursor: page.cursor };
}

// ---- Must read result at a due date ----
const ROWS_PER_PART = 1000;
const PART_BUDGET_BYTES = 200 * 1024;
const INLINE_PEOPLE_MAX = 1000; // the old layout's full list stays in the header up to this, so a rollback still reads it
const INLINE_HEADER_BUDGET = 200 * 1024;
// Rows in parts of at most 1,000 and about 200 KiB each.
export function partsOf(rows) {
  const parts = [];
  let part = [], bytes = 0;
  for (const row of rows) {
    const size = valueBytes(row) + 1;
    if (part.length && (part.length === ROWS_PER_PART || bytes + size > PART_BUDGET_BYTES)) { parts.push(part); part = []; bytes = 0; }
    part.push(row); bytes += size;
  }
  if (part.length) parts.push(part);
  return parts;
}
// Writes a due-date result once: parts first, then the header with FAIL_IF_EXISTS as the commit. A run that loses
// to another deletes its own parts. Returns the header now stored (ours or the winner's).
export async function commitSnapshot(pageId, header, rows, runId = randomBytes(6).toString('hex')) {
  const parts = partsOf(rows);
  const partKeys = parts.map((_, i) => snapshotPartKey(pageId, header.dueDate, runId, i + 1));
  await batchSetAll(parts.map((part, i) => ({ key: partKeys[i], value: { rows: part } })));
  const stored = { ...header, runId, parts: parts.length };
  const inline = rows.length <= INLINE_PEOPLE_MAX ? { ...stored, people: rows.map(({ g: _g, ...row }) => row) } : null;
  const value = inline && valueBytes(inline) <= INLINE_HEADER_BUDGET ? inline : stored;
  try {
    await setChecked(snapshotKey(pageId, header.dueDate), value, { keyPolicy: 'FAIL_IF_EXISTS' });
    return value;
  } catch (e) {
    const winner = await kvs.get(snapshotKey(pageId, header.dueDate));
    await batchDeleteAll(partKeys).catch(() => {}); // orphans cost storage only: nothing reads parts the header does not name
    if (!winner) throw e;
    return winner;
  }
}
// A due-date result's rows: from its parts, or from the header itself for a result written before parts.
export async function snapshotRows(pageId, header) {
  if (!header) return [];
  if (!header.parts) return header.people ?? [];
  const keys = Array.from({ length: header.parts }, (_, i) => snapshotPartKey(pageId, header.dueDate, header.runId, i + 1));
  const found = await batchGetAll(keys);
  const missing = keys.filter((k) => !found.has(k));
  if (missing.length) throw new Error(`Must read result ${pageId} ${header.dueDate}: ${missing.length} part(s) missing`);
  return keys.flatMap((k) => found.get(k).rows);
}

// ---- who the publish comment reached ----
export async function writeReadersTold(pageId, { version, at, ids }) {
  const byShard = new Map();
  for (const id of ids) byShard.set(shardOf(id), [...(byShard.get(shardOf(id)) ?? []), id]);
  await batchSetAll([...byShard].map(([shard, shardIds]) => ({ key: readersToldKey(pageId, shard), value: { version, at, ids: shardIds } })));
}
// The ids told about `version` within `withinMs`; shards from an older publish do not count.
export async function readReadersTold(pageId, version, withinMs, now = Date.now()) {
  const found = await batchGetAll([legacyReadersToldKey(pageId), ...SHARDS.map((h) => readersToldKey(pageId, h))]);
  const fresh = new Set();
  for (const told of found.values()) if (told?.version === version && now - Date.parse(told.at) < withinMs) for (const id of told.ids ?? []) fresh.add(id);
  return fresh;
}

// ---- changes and their receipts ----
export const legacyProposalsKey = (pageId) => `proposals:${pageId}`;
export const legacyReceiptsKey = (pageId) => `receipts:${pageId}`;
export const proposalKey = (pageId, id) => `proposal:${pageId}:${id}`;
export const proposalIndexKey = (pageId) => `proposalIndex:${pageId}`;
export const receiptKey = (pageId, proposalId) => `receipt:${pageId}:${proposalId}`;
export const carriedKey = (pageId, n) => `receipt:${pageId}:carried:${String(n).padStart(3, '0')}`;
const migratingKey = (pageId) => `migrating:${pageId}`;
const same = (a, b) => canonicalJson(a) === canonicalJson(b); // storage sorts keys

// The index: what a page load needs without reading history. About 1 KB plus a few bytes per publish.
//   open: [id]                    changes not yet published or withdrawn, in the order they were proposed
//   recent: [[id, version|null]]  the newest closed changes, oldest first; version is null for a withdrawn one
//   closedCount, versions         how many changes closed, and every version a publish produced
//   inForce: { id, version }      the change behind the newest published version
//   live: [receiptId]             receipts whose sentence was on the page when last checked
//   carried: n                    parts of receipts carried over from another app
//   issues: [key]                 Jira issues any change named, so the board lists them without reading history
const RECENT_KEPT = 50;
export const emptyIndex = () => ({ v: 1, open: [], recent: [], closedCount: 0, versions: [], inForce: null, live: [], carried: 0, issues: [] });
const closedIds = (index) => index.recent.map(([id]) => id);
const issuesOf = (p) => (p.notify ?? []).filter((n) => n.type === 'issue').map((n) => n.key);
export function withOpened(index, p) {
  const known = index.open.includes(p.id) || closedIds(index).includes(p.id);
  const issues = [...new Set([...index.issues, ...issuesOf(p)])].sort();
  if (known && issues.length === index.issues.length) return index;
  return { ...index, open: known ? index.open : [...index.open, p.id], issues };
}
// Closing twice counts once: an id already among the recent closed is only taken off open.
export function withClosed(index, id, version) {
  if (closedIds(index).includes(id)) return index.open.includes(id) ? { ...index, open: index.open.filter((x) => x !== id) } : index;
  const versions = version == null ? index.versions : [...new Set([...index.versions, version])].sort((a, b) => a - b);
  const inForce = version != null && version > (index.inForce?.version ?? 0) ? { id, version } : index.inForce;
  return { ...index, open: index.open.filter((x) => x !== id), recent: [...index.recent, [id, version ?? null]].slice(-RECENT_KEPT), closedCount: index.closedCount + 1, versions, inForce };
}
const updateIndex = (pageId, change, landed) => updateShared(proposalIndexKey(pageId), change, landed, emptyIndex());
const changeOf = (receiptId) => (receiptId.startsWith('carried:') ? null : receiptId.slice(0, receiptId.lastIndexOf(':')));

// A page's changes and receipts as a load needs them. Old layout: both whole lists, as before. New layout: the open
// changes, the newest `recent` closed ones, the one in force when asked, and `extra` ids; with `receipts`, the receipts
// behind the live set, behind those closed changes and the carried-over parts. Two batches, whatever the history.
export async function readPageRecord(pageId, { recent = 0, extra = [], withInForce = false, receipts = false } = {}) {
  const index = await kvs.get(proposalIndexKey(pageId));
  if (!index) {
    const [all, kept] = await Promise.all([kvs.get(legacyProposalsKey(pageId)), receipts ? kvs.get(legacyReceiptsKey(pageId)) : null]);
    const proposals = all ?? [];
    return { index: null, proposals, receipts: kept ?? [], total: proposals.length, pastCount: proposals.filter((p) => !isOpen(p)).length, issues: [] };
  }
  const shownClosed = recent ? index.recent.slice(-recent) : [];
  const ids = [...new Set([...index.open, ...shownClosed.map(([id]) => id), ...(withInForce && index.inForce ? [index.inForce.id] : []), ...extra.filter(Boolean)])];
  const withReceipts = receipts ? [...new Set([...index.live.map(changeOf).filter(Boolean), ...shownClosed.filter(([, v]) => v != null).map(([id]) => id), ...(withInForce && index.inForce ? [index.inForce.id] : []), ...extra.filter(Boolean)])] : [];
  const carried = receipts ? Array.from({ length: index.carried }, (_, i) => carriedKey(pageId, i + 1)) : [];
  const [found, foundReceipts] = await Promise.all([batchGetAll(ids.map((id) => proposalKey(pageId, id))), batchGetAll([...withReceipts.map((id) => receiptKey(pageId, id)), ...carried])]);
  const proposals = inCreationOrder(ids.map((id) => found.get(proposalKey(pageId, id))).filter(Boolean)); // an id whose write failed points at nothing
  await closeLostOnes(pageId, index, proposals);
  return { index, proposals, receipts: inReceiptOrder([...foundReceipts.values()].flatMap((v) => v?.receipts ?? [])), total: index.open.length + index.closedCount, pastCount: index.closedCount, issues: index.issues };
}
// A change that closed but whose index update was lost still sits under open: closed now, best effort.
async function closeLostOnes(pageId, index, proposals) {
  const lost = proposals.filter((p) => index.open.includes(p.id) && !isOpen(p));
  if (!lost.length) return;
  await updateIndex(pageId, (idx) => lost.reduce((i, p) => withClosed(i, p.id, p.merged?.version ?? null), idx), (idx) => lost.every((p) => !idx.open.includes(p.id))).catch((e) => console.warn(`index ${pageId}: ${e.message}`));
}
// The open changes plus the ones named: what a writer needs to judge clashes and the queue.
export const readOpenChanges = async (pageId, extra = []) => (await readPageRecord(pageId, { extra })).proposals;

// Drops from the live set the receipts whose sentence is no longer on the page. Best effort: a load never fails on it.
export async function pruneLive(pageId, record, paragraphs) {
  if (!record.index) return;
  const onPage = new Set(paragraphs);
  const byId = new Map(record.receipts.map((r) => [r.id, r]));
  const gone = record.index.live.filter((id) => byId.has(id) && !onPage.has(byId.get(id).newText));
  if (!gone.length) return;
  await updateIndex(pageId, (idx) => ({ ...idx, live: idx.live.filter((id) => !gone.includes(id)) }), (idx) => !gone.some((id) => idx.live.includes(id))).catch((e) => console.warn(`live receipts ${pageId}: ${e.message}`));
}

// What the version history needs: every published version and the carried-over receipts. Old layout: both lists.
export async function readPublished(pageId) {
  const index = await kvs.get(proposalIndexKey(pageId));
  if (!index) {
    const [proposals, receipts] = await Promise.all([kvs.get(legacyProposalsKey(pageId)), kvs.get(legacyReceiptsKey(pageId))]);
    return { proposals: proposals ?? [], receipts: receipts ?? [] };
  }
  const carried = await batchGetAll(Array.from({ length: index.carried }, (_, i) => carriedKey(pageId, i + 1)));
  return { proposals: [], receipts: [...[...carried.values()].flatMap((v) => v.receipts), ...index.versions.map((version) => ({ version }))] };
}
// The receipts of the changes named, from either layout.
export async function readChangeReceipts(pageId, proposalIds) {
  const index = await kvs.get(proposalIndexKey(pageId));
  if (!index) return ((await kvs.get(legacyReceiptsKey(pageId))) ?? []).filter((r) => proposalIds.includes(r.proposalId));
  return [...(await batchGetAll(proposalIds.map((id) => receiptKey(pageId, id)))).values()].flatMap((v) => v.receipts);
}

// Every change, or every receipt, a page at a time: for the register, exports and the evidence pack only. 25 a page,
// so 25 changes at the 230 KiB a value may hold stay under Forge's 5 MB response.
const HISTORY_PAGE = 25;
export async function historyPage(pageId, kind, cursor = null) {
  const index = await kvs.get(proposalIndexKey(pageId));
  if (!index) return { items: (await kvs.get(kind === 'receipts' ? legacyReceiptsKey(pageId) : legacyProposalsKey(pageId))) ?? [], cursor: null };
  const page = await queryPage(kind === 'receipts' ? `receipt:${pageId}:` : `proposal:${pageId}:`, cursor, HISTORY_PAGE);
  return { items: kind === 'receipts' ? page.results.flatMap(({ value }) => value?.receipts ?? []) : page.results.map(({ value }) => value), cursor: page.cursor };
}
export async function readAllChanges(pageId) {
  const all = async (kind) => { const items = []; let cursor = null; do { const page = await historyPage(pageId, kind, cursor); items.push(...page.items); cursor = page.cursor; } while (cursor); return items; };
  const [proposals, receipts] = await Promise.all([all('proposals'), all('receipts')]);
  return { proposals: inCreationOrder(proposals), receipts: inReceiptOrder(receipts) };
}

// Writes the changes in `ours` that differ from `base`, one key each, each merged onto what is stored now as the old
// list writer merged a whole list: per person inside approvals, verdicts, objections and answers; append-only lists
// unioned. A new change is put on the index before it is written, a closing one taken off after. Returns id -> stored.
export async function saveChanges(pageId, base, ours) {
  const before = new Map(base.map((p) => [p.id, p]));
  const touched = ours.filter((p) => !before.has(p.id) || !same(p, before.get(p.id)));
  const added = touched.filter((p) => !before.has(p.id) && isOpen(p));
  if (added.length) await updateIndex(pageId, (idx) => added.reduce(withOpened, idx), (idx) => added.every((p) => idx.open.includes(p.id) || closedIds(idx).includes(p.id)));
  const written = new Map(await Promise.all(touched.map(async (p) => [p.id, await saveChange(pageId, before.get(p.id), p)])));
  const closing = touched.filter((p) => (!before.has(p.id) || isOpen(before.get(p.id))) && !isOpen(written.get(p.id))).map((p) => written.get(p.id));
  if (closing.length) await updateIndex(pageId, (idx) => closing.reduce((i, p) => withClosed(i, p.id, p.merged?.version ?? null), idx), (idx) => closing.every((p) => closedIds(idx).includes(p.id) && !idx.open.includes(p.id)));
  return written;
}
async function saveChange(pageId, base, ours) {
  const key = proposalKey(pageId, ours.id);
  if (!base) {
    try { await setChecked(key, ours, { keyPolicy: 'FAIL_IF_EXISTS' }); return ours; } catch (e) {
      const theirs = await kvs.get(key);
      if (!theirs) throw e;
      return theirs; // the same new change written twice: the first one stands, as the old list writer kept it
    }
  }
  let merged = ours;
  for (let attempt = 0; attempt < 5; attempt++) {
    const theirs = await kvs.get(key);
    merged = !theirs || same(theirs, base) ? ours : mergeProposal(base, ours, theirs);
    await setChecked(key, merged);
    await settlePause();
    if (same(await kvs.get(key), merged)) return merged;
  }
  return merged;
}

// One published change's receipts, written once: a second save keeps the first. They join the live set.
export async function saveChangeReceipts(pageId, proposalId, receipts) {
  const key = receiptKey(pageId, proposalId);
  let kept = receipts;
  try { await setChecked(key, { receipts }, { keyPolicy: 'FAIL_IF_EXISTS' }); } catch (e) {
    const earlier = await kvs.get(key);
    if (!earlier) throw e;
    kept = earlier.receipts;
  }
  await addLive(pageId, kept.map((r) => r.id));
  return kept;
}
const addLive = (pageId, ids) => updateIndex(pageId, (idx) => ({ ...idx, live: [...new Set([...idx.live, ...ids])] }), (idx) => ids.every((id) => idx.live.includes(id)));
// Receipts carried over from another app: in parts, since a long page's sentences can pass one value.
const PART_BYTES = 150 * 1024;
export const chunked = (items, budget = PART_BYTES) => items.reduce((parts, item) => {
  const last = parts.at(-1);
  if (last && valueBytes([...last, item]) <= budget) last.push(item); else parts.push([item]);
  return parts;
}, []);
export async function saveCarried(pageId, receipts) {
  const parts = chunked(receipts);
  await batchSetAll(parts.map((part, i) => ({ key: carriedKey(pageId, i + 1), value: { receipts: part } })));
  await updateIndex(pageId, (idx) => ({ ...idx, carried: parts.length, live: [...new Set([...idx.live, ...receipts.map((r) => r.id)])] }), (idx) => idx.carried === parts.length);
}
// Rewrites receipts that changed (an outside approver's email removed): each change's key, and the carried parts.
export async function replaceReceipts(pageId, before, after) {
  const was = new Map(before.map((r) => [r.id, r]));
  const changed = after.filter((r) => !same(r, was.get(r.id)));
  const changes = new Set(changed.map((r) => r.proposalId).filter(Boolean));
  await batchSetAll([...changes].map((id) => ({ key: receiptKey(pageId, id), value: { receipts: after.filter((r) => r.proposalId === id) } })));
  if (changed.some((r) => !r.proposalId)) await saveCarried(pageId, after.filter((r) => !r.proposalId));
}

// Moves a page from the old one-list layout to one key per change and per published change, once. The index is
// written last: it is the commit point, and until it exists every reader serves the old lists as before. One mover at
// a time; a writer that finds someone else moving waits for the index. `paragraphs` reads the page's text now.
const MIGRATION_STALE_MS = 2 * 60 * 1000, MIGRATION_WAIT_MS = 200, MIGRATION_TRIES = 60;
export const MIGRATION_BUSY = 'Someone else is moving this page’s changes to the new storage right now · try again in a minute.';
export async function ensureMigrated(pageId, paragraphs) {
  if (await kvs.get(proposalIndexKey(pageId))) return;
  const claimKey = migratingKey(pageId);
  const mine = { at: Date.now(), owner: randomBytes(8).toString('hex') };
  for (let tries = 0; ; tries++) {
    try { await kvs.set(claimKey, mine, { keyPolicy: 'FAIL_IF_EXISTS' }); break; } catch {
      if (await kvs.get(proposalIndexKey(pageId))) return; // the other mover finished
      const held = await kvs.get(claimKey);
      if (held && Date.now() - held.at > MIGRATION_STALE_MS) await takeOverStale(claimKey, held);
      else if (tries >= MIGRATION_TRIES) throw new Error(MIGRATION_BUSY);
      else await pause(MIGRATION_WAIT_MS);
    }
  }
  try {
    if (await kvs.get(proposalIndexKey(pageId))) return; // finished between the first look and the claim
    const [proposals, receipts] = await Promise.all([kvs.get(legacyProposalsKey(pageId)), kvs.get(legacyReceiptsKey(pageId))]);
    const carried = chunked((receipts ?? []).filter((r) => !r.proposalId));
    const byChange = new Map();
    for (const r of (receipts ?? []).filter((x) => x.proposalId)) byChange.set(r.proposalId, [...(byChange.get(r.proposalId) ?? []), r]);
    await batchSetAll([
      ...new Map((proposals ?? []).map((p) => [p.id, { key: proposalKey(pageId, p.id), value: p }])).values(),
      ...[...byChange].map(([id, list]) => ({ key: receiptKey(pageId, id), value: { receipts: list } })),
      ...carried.map((part, i) => ({ key: carriedKey(pageId, i + 1), value: { receipts: part } })),
    ]);
    const onPage = await paragraphs().catch(() => null); // unread: every receipt stays live, and the next load prunes
    await setChecked(proposalIndexKey(pageId), indexOf(proposals ?? [], receipts ?? [], onPage, carried.length));
  } finally {
    if ((await kvs.get(claimKey))?.owner === mine.owner) await kvs.delete(claimKey);
  }
}
function indexOf(proposals, receipts, onPage, carried) {
  const closedAt = (p) => p.merged?.at ?? p.withdrawn?.at ?? '';
  const closed = proposals.filter((p) => !isOpen(p)).sort((a, b) => closedAt(a).localeCompare(closedAt(b)));
  const last = inForce(proposals);
  const paragraphs = onPage ? new Set(onPage) : null;
  return {
    ...emptyIndex(),
    open: inCreationOrder(proposals.filter(isOpen)).map((p) => p.id),
    recent: closed.slice(-RECENT_KEPT).map((p) => [p.id, p.merged?.version ?? null]),
    closedCount: closed.length,
    versions: [...new Set(proposals.filter((p) => p.merged).map((p) => p.merged.version))].sort((a, b) => a - b),
    inForce: last ? { id: last.proposalId, version: last.version } : null,
    live: receipts.filter((r) => !paragraphs || paragraphs.has(r.newText)).map((r) => r.id),
    carried,
    issues: [...new Set(proposals.flatMap(issuesOf))].sort(),
  };
}

// Release N only: the old one-list keys kept up to date while they fit, so rolling back to release N-1 loses nothing
// on any page that worked under it. One read and one write per save; the next release drops this.
const MIRROR_BYTES = 200 * 1024;
export async function mirrorLegacy(key, entries) {
  if (!entries.length) return;
  const list = (await kvs.get(key)) ?? [];
  const byId = new Map(entries.map((e) => [e.id, e]));
  const next = [...list.map((x) => byId.get(x.id) ?? x), ...entries.filter((e) => !list.some((x) => x.id === e.id))];
  if (valueBytes(next) <= MIRROR_BYTES) await kvs.set(key, next);
}

// Every page with changes, each once: moved pages by their index, the rest by the old list.
export async function changePageIds() {
  const [moved, old] = await Promise.all([queryAll('proposalIndex:'), queryAll('proposals:')]);
  return [...new Set([...moved.map(({ key }) => key.slice('proposalIndex:'.length)), ...old.map(({ key }) => key.slice('proposals:'.length))])].sort();
}
