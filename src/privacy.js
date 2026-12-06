// Personal data reporting. Once a week every Atlassian account the app stores is reported to Atlassian: a closed
// account is erased everywhere the app wrote it, an updated one gets its current display name.
// API: https://developer.atlassian.com/platform/forge/runtime-reference/privacy-api/
// Rules: https://developer.atlassian.com/platform/forge/user-privacy-guidelines/
import { privacy } from '@forge/api';
import { kvs } from '@forge/kvs'; // named: the default import is undefined once bundled
import { randomUUID } from 'node:crypto';

export const FORMER_USER = 'Former user';
const FORMER_ID_PREFIX = 'former-user-'; // stands in for a closed account's ID, so approvals still line up with approvers
export const isFormerUser = (accountId) => String(accountId ?? '').startsWith(FORMER_ID_PREFIX);
const SEEN_PREFIX = 'privacy:seen:'; // accountId → { updatedAt }: when the app last read this person's name from Atlassian
const seenKey = (accountId) => `${SEEN_PREFIX}${accountId}`;
const REPORT_BATCH = 90; // accounts per report call, the API's own batch size

// A field holding an account ID, and the field beside it holding the same person's name.
const ID_NAME_FIELDS = { accountId: 'name', authorId: 'author', byId: 'by', fromId: 'from', toId: 'to', sentById: 'sentBy', recordedById: 'recordedBy', mergedById: 'mergedBy', proposedById: 'proposedBy' };
const ID_LIST_FIELDS = new Set(['users', 'members', 'ids']); // lock lists, group members, readers told
const ID_MAP_FIELDS = new Set(['approvals', 'objections', 'verdicts', 'confirmations']); // accountId → { name?, … }
// Keys named after one person: erased whole when the account closes.
const PERSON_KEY_PREFIXES = ['delegate:', 'signingSetup:', 'lastPage:', 'slack:pair:'];
const PERSON_SECRET_KEYS = (accountId) => [`signing:${accountId}`, `signingPending:${accountId}`];
const NOT_A_PERSON = new Set(['', 'rovo', 'unknown']);

const isAccountId = (v) => typeof v === 'string' && !NOT_A_PERSON.has(v) && !isFormerUser(v);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Every account ID in one stored entry, with any names stored beside it. `into`: accountId → Set of names.
export function peopleIn(key, value, into = new Map()) {
  const add = (accountId, name) => {
    if (!isAccountId(accountId)) return;
    const names = into.get(accountId) ?? new Set();
    if (typeof name === 'string' && name) names.add(name);
    into.set(accountId, names);
  };
  const prefix = PERSON_KEY_PREFIXES.find((p) => key.startsWith(p));
  if (prefix) add(key.slice(prefix.length));
  const addMap = (map) => { if (isObject(map)) for (const [id, v] of Object.entries(map)) add(id, v?.name); };
  if (key.startsWith('acks:')) addMap(value); // accountId → { name, version, at }
  if (key.startsWith('sentenceAcks:') && isObject(value)) Object.values(value).forEach(addMap); // receiptId → accountId → { name, at }
  const walk = (v, field) => {
    if (Array.isArray(v)) {
      if (ID_LIST_FIELDS.has(field)) v.forEach((id) => add(id));
      if (field === 'people') v.forEach((row) => Array.isArray(row) && add(row[0])); // [accountId, state] in a due-date snapshot
      v.forEach((x) => walk(x));
      return;
    }
    if (!isObject(v)) return;
    for (const [idField, nameField] of Object.entries(ID_NAME_FIELDS)) if (idField in v) add(v[idField], v[nameField] ?? v.displayName);
    for (const [k, x] of Object.entries(v)) { if (ID_MAP_FIELDS.has(k)) addMap(x); walk(x, k); }
  };
  walk(value);
  return into;
}

// One stored value with closed accounts erased and updated names refreshed. Returns the same value when nothing changed.
// closed: accountId → { formerId, names }: the ID becomes `formerId` anywhere, each stored name "Former user".
// updated: accountId → { names, name }: a name stored beside the ID (or under it, in a map) becomes `name`.
export function rewritePeople(value, { closed = new Map(), updated = new Map() }) {
  const closedNames = new Map([...closed.values()].flatMap(({ names }) => [...names].map((n) => [n, FORMER_USER])));
  const rename = (text, names, to) => {
    for (const old of names) {
      if (text === old) return to;
      if (text.startsWith(`${old} (`)) return `${to}${text.slice(old.length)}`; // "Lim Wei (on the effective date)"
    }
    return text;
  };
  const refreshName = (text, accountId) => (typeof text === 'string' && updated.has(accountId) ? rename(text, updated.get(accountId).names, updated.get(accountId).name) : text);
  const walk = (v) => {
    if (typeof v === 'string') {
      if (closed.has(v)) return closed.get(v).formerId;
      return closedNames.size ? rename(v, closedNames.keys(), FORMER_USER) : v;
    }
    if (Array.isArray(v)) {
      const next = v.map(walk);
      return next.some((x, i) => x !== v[i]) ? next : v;
    }
    if (!isObject(v)) return v;
    let changed = false;
    const next = {};
    for (const [k, x] of Object.entries(v)) {
      let out = walk(x);
      if (isObject(out) && updated.has(k) && 'name' in out) { const name = refreshName(out.name, k); if (name !== out.name) out = { ...out, name }; } // a map keyed by account ID
      const key = closed.has(k) ? closed.get(k).formerId : k;
      if (out !== x || key !== k) changed = true;
      next[key] = out;
    }
    for (const [idField, nameField] of Object.entries(ID_NAME_FIELDS)) {
      const id = v[idField];
      if (!updated.has(id)) continue;
      for (const field of [nameField, 'displayName']) {
        const name = refreshName(next[field], id);
        if (name !== next[field]) { next[field] = name; changed = true; }
      }
    }
    return changed ? next : v;
  };
  return walk(value);
}

async function everyEntry() {
  const out = [];
  let cursor;
  do {
    const q = kvs.query().limit(100);
    const { results = [], nextCursor } = await (cursor ? q.cursor(cursor) : q).getMany();
    out.push(...results);
    cursor = nextCursor;
  } while (cursor);
  return out;
}

const CHAIN_RECORD = /^chain:([^:]+)(:r:\d+)?$/; // a page's chain: the legacy list, or one record per key
const RECEIPTS = /^receipts:(.+)$/;

// The weekly run. `displayNameOf(accountId)` reads a name as the app (null when it cannot);
// `rewriteChain(pageId, fn)` re-seals a page's audit chain; `receiptsChanged(pageId, receipts)` copies receipts to the page.
export async function reportPersonalData({ displayNameOf, rewriteChain, receiptsChanged, recordOnChain, now = () => new Date().toISOString() }) {
  const entries = (await everyEntry()).filter(({ key }) => !key.startsWith(SEEN_PREFIX));
  const people = new Map();
  for (const { key, value } of entries) peopleIn(key, value, people);

  // A person seen for the first time has their name read now, so updatedAt is when the app last read it.
  const seen = new Map();
  const updated = new Map();
  for (const accountId of people.keys()) {
    let record = await kvs.get(seenKey(accountId));
    if (!record) {
      const name = await displayNameOf(accountId);
      if (name && !people.get(accountId).has(name)) updated.set(accountId, { names: people.get(accountId), name });
      record = { updatedAt: now() };
      await kvs.set(seenKey(accountId), record);
    }
    seen.set(accountId, record);
  }

  const closed = new Map();
  const ids = [...seen.keys()];
  for (let i = 0; i < ids.length; i += REPORT_BATCH) {
    const batch = ids.slice(i, i + REPORT_BATCH).map((accountId) => ({ accountId, updatedAt: seen.get(accountId).updatedAt }));
    for (const { accountId, status } of (await privacy.reportPersonalData(batch)) ?? []) {
      if (!people.has(accountId)) continue;
      if (status === 'closed') closed.set(accountId, { formerId: `${FORMER_ID_PREFIX}${randomUUID().slice(0, 8)}`, names: people.get(accountId) });
      if (status === 'updated') {
        const name = await displayNameOf(accountId);
        if (name) updated.set(accountId, { names: people.get(accountId), name });
      }
    }
  }
  for (const accountId of closed.keys()) updated.delete(accountId);

  const failed = (closed.size || updated.size) ? await rewriteEverywhere(entries, { closed, updated }, { rewriteChain, receiptsChanged, recordOnChain }) : 0;
  if (!failed) {
    for (const accountId of closed.keys()) await kvs.delete(seenKey(accountId));
    for (const accountId of updated.keys()) await kvs.set(seenKey(accountId), { updatedAt: now() });
  } // on a failure the seen records stay, so next week's report names the same accounts and the run tries again
  const stale = (await everyEntry()).filter(({ key }) => key.startsWith(SEEN_PREFIX) && !people.has(key.slice(SEEN_PREFIX.length)));
  for (const { key } of stale) await kvs.delete(key); // the app no longer stores this person anywhere
  return { reported: ids.length, closed: closed.size, updated: updated.size, failed };
}

// A key that names a closed account as one of its segments ("delivered:…:objection:r2:<accountId>") gets the stand-in ID.
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function keyWithoutClosed(key, closed) {
  let out = key;
  for (const [accountId, { formerId }] of closed) out = out.replace(new RegExp(`(^|:)${escapeRegExp(accountId)}(?=:|$)`, 'g'), `$1${formerId}`);
  return out;
}

// Applies one week's changes to every stored entry. Returns how many places failed.
async function rewriteEverywhere(entries, change, { rewriteChain, receiptsChanged, recordOnChain }) {
  let failed = 0;
  const attempt = async (where, fn) => { try { await fn(); } catch (e) { failed += 1; console.warn(`personal data: ${where} not rewritten: ${e.message}`); } };
  const chainPages = new Set();
  const deleted = new Set(); // the Slack side of a closed account's pairing, already gone when the loop reaches it
  for (const { key, value } of entries) {
    if (deleted.has(key)) continue;
    const chain = CHAIN_RECORD.exec(key);
    if (chain) { chainPages.add(chain[1]); continue; }
    const prefix = PERSON_KEY_PREFIXES.find((p) => key.startsWith(p));
    if (prefix && change.closed.has(key.slice(prefix.length))) {
      await attempt(key, async () => {
        if (prefix === 'slack:pair:') { await kvs.delete(`slack:user:${value}`); deleted.add(`slack:user:${value}`); }
        await kvs.delete(key);
      });
      continue;
    }
    const next = rewritePeople(value, change);
    const nextKey = keyWithoutClosed(key, change.closed);
    if (next === value && nextKey === key) continue;
    await attempt(key, async () => {
      await kvs.set(nextKey, next);
      if (nextKey !== key) await kvs.delete(key);
      const receipts = RECEIPTS.exec(key);
      if (receipts && !(await receiptsChanged(receipts[1], next))) throw new Error('receipts property not written');
    });
  }
  for (const accountId of change.closed.keys()) {
    for (const key of PERSON_SECRET_KEYS(accountId)) await attempt(key, () => kvs.deleteSecret(key));
  }
  for (const pageId of chainPages) {
    await attempt(`chain ${pageId}`, async () => {
      const records = await rewriteChain(pageId, (entry) => rewritePeople(entry, change));
      if (records) await recordOnChain(pageId, { type: 'personal data rewritten', records, closed: change.closed.size, updated: change.updated.size });
    });
  }
  return failed;
}
