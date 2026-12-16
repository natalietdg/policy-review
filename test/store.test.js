// src/store.js: key builders, shards, the size guard, batches, read receipts, due-date parts and readersTold shards.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { batchGetMissing, kvs, reset, state, valueBytes, VALUE_LIMIT_BYTES } from './forge-fake.js';

vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
const store = await import('../src/store.js');
const { ackKey, ackPrefix, ackShardKey, assertFits, commitSnapshot, batchDeleteAll, batchGetAll, legacyAcksKey, mergeReads, queryAll, readAcks, readersToldKey, readReadersTold, readViewerAck, recordRead, setChecked, batchSetAll, shardOf, SHARDS, snapshotKey, snapshotPartKey, snapshotRows, updateShared, ValueTooLargeError, withRead, writeReadersTold } = store;

const FORGE_KEY = /^(?!\s+$)[a-zA-Z0-9:._\s\-#]+$/; // developer.atlassian.com/platform/forge/limits-kvs-ce
const accountId = (i) => `712020:${String(i).padStart(8, '0')}-aaaa-bbbb-cccc-0123456789ab`;
beforeEach(() => { reset(); });

describe('keys', () => {
  it('pads the version to 6 digits so ack keys sort by version, and every key passes Forge’s key rule', () => {
    expect(ackKey('123', 7, accountId(1))).toBe(`ack:123:000007:${accountId(1)}`);
    for (const key of [ackKey('1', 7, accountId(1)), ackShardKey('1', 'a'), snapshotKey('1', '2026-11-30'), snapshotPartKey('1', '2026-11-30', 'ab12', 3), readersToldKey('1', 'f')]) expect(key).toMatch(FORGE_KEY);
    expect(snapshotPartKey('1', '2026-11-30', 'ab12', 3)).toBe('mrsPart:1:2026-11-30:ab12:003');
  });
  it('no new prefix is caught by an older one: parts are not under mustReadSnapshot:, ack: is not acks: or ackShard:', () => {
    expect(snapshotPartKey('1', 'd', 'r', 1).startsWith('mustReadSnapshot:')).toBe(false);
    expect(legacyAcksKey('1').startsWith(ackPrefix('1'))).toBe(false);
    expect(ackShardKey('1', '0').startsWith(ackPrefix('1'))).toBe(false);
    expect(ackKey('12', 1, 'x').startsWith(ackPrefix('1'))).toBe(false); // page 1 never reads page 12's reads
  });
  it('shardOf gives one of 16 hex shards, always the same for a person, spread evenly over 10,000 people', () => {
    expect(shardOf(accountId(1))).toBe(shardOf(accountId(1)));
    const counts = new Map();
    for (let i = 0; i < 10000; i++) counts.set(shardOf(accountId(i)), (counts.get(shardOf(accountId(i))) ?? 0) + 1);
    expect([...counts.keys()].sort()).toEqual(SHARDS);
    expect(Math.max(...counts.values())).toBeLessThan((10000 / 16) * 1.25);
  });
});

describe('size guard', () => {
  it('refuses a value over 230 KiB with a named error before Forge is asked, and writes nothing', async () => {
    const big = 'x'.repeat(231 * 1024);
    expect(() => assertFits('k', big)).toThrow(ValueTooLargeError);
    await expect(setChecked('k', big)).rejects.toMatchObject({ name: 'ValueTooLargeError', code: 'VALUE_TOO_LARGE', key: 'k' });
    expect(state.plain.k).toBeUndefined();
    await setChecked('k', 'x'.repeat(229 * 1024));
    expect(state.plain.k).toHaveLength(229 * 1024);
  });
});

describe('updateShared', () => {
  it('two writers interleaving on one key both land', async () => {
    const add = (id) => updateShared('shared', (m) => ({ ...m, [id]: true }), (m) => m[id] === true);
    await Promise.all([add('a'), add('b'), add('c')]);
    expect(Object.keys(state.plain.shared).sort()).toEqual(['a', 'b', 'c']);
  });
  it('the same change applied twice leaves one entry', async () => {
    const add = () => updateShared('shared', (m) => ({ ...m, a: 1 }), (m) => m.a === 1);
    await add(); await add();
    expect(state.plain.shared).toEqual({ a: 1 });
  });
});

describe('batches and queries', () => {
  it('batchGetAll reads 60 keys in batches of at most 25, names each key once, and skips missing ones either way Forge reports them', async () => {
    const sizes = [];
    const real = kvs.batchGet;
    kvs.batchGet = async (items) => { sizes.push(items.length); return real(items); };
    try {
      for (let i = 0; i < 50; i++) state.plain[`k${i}`] = i;
      const keys = [...Array.from({ length: 60 }, (_, i) => `k${i}`), 'k0'];
      expect((await batchGetAll(keys)).size).toBe(50);
      expect(sizes).toEqual([25, 25, 10]);
      batchGetMissing.as = 'failed';
      expect((await batchGetAll(keys)).size).toBe(50);
    } finally { kvs.batchGet = real; }
  });
  it('batchGetAll reads a key that failed for any other reason on its own', async () => {
    state.plain.a = 1;
    const real = kvs.batchGet;
    kvs.batchGet = async () => ({ successfulKeys: [], failedKeys: [{ key: 'a', error: { code: 'RATE_LIMIT', message: 'slow down' } }] });
    try { expect(await batchGetAll(['a'])).toEqual(new Map([['a', 1]])); } finally { kvs.batchGet = real; }
  });
  it('batchSetAll keeps each batch under 25 keys and 4 MB, and throws naming any key storage refused', async () => {
    const batches = [];
    const real = kvs.batchSet;
    kvs.batchSet = async (items) => { batches.push({ keys: items.length, bytes: items.reduce((n, i) => n + valueBytes(i.value), 0) }); return real(items); };
    try {
      await batchSetAll(Array.from({ length: 30 }, (_, i) => ({ key: `p${i}`, value: 'x'.repeat(200 * 1024) })));
      expect(batches.every((b) => b.keys <= 25 && b.bytes <= 4 * 1000 * 1000)).toBe(true);
      expect(Object.keys(state.plain).filter((k) => k.startsWith('p'))).toHaveLength(30);
      state.plain.taken = 1;
      await expect(batchSetAll([{ key: 'taken', value: 2, options: { keyPolicy: 'FAIL_IF_EXISTS' } }])).rejects.toThrow(/taken \(KEY_ALREADY_EXISTS\)/);
    } finally { kvs.batchSet = real; }
  });
  it('batchDeleteAll removes every key named; queryAll follows the cursor past 100', async () => {
    for (let i = 0; i < 250; i++) state.plain[`q:${String(i).padStart(3, '0')}`] = i;
    expect(await queryAll('q:')).toHaveLength(250);
    await batchDeleteAll(Array.from({ length: 250 }, (_, i) => `q:${String(i).padStart(3, '0')}`));
    expect(await queryAll('q:')).toEqual([]);
  });
});

describe('read receipts', () => {
  it('withRead: a first read, a newer version moves the latest into pv/pa, the same or older version changes nothing', () => {
    let shard = withRead({}, 'sam', { name: 'Sam', version: 6, at: 't6' });
    expect(shard).toEqual({ sam: { n: 'Sam', v: 6, a: 't6' } });
    shard = withRead(shard, 'sam', { name: 'Sam', version: 7, at: 't7' });
    expect(shard).toEqual({ sam: { n: 'Sam', v: 7, a: 't7', pv: 6, pa: 't6' } });
    expect(withRead(shard, 'sam', { name: 'Sam', version: 7, at: 'later' })).toBe(shard);
    expect(withRead(shard, 'sam', { name: 'Sam', version: 5, at: 'old' })).toBe(shard);
  });
  it('mergeReads: the newer version is the latest read; every other version is in history once, at its first time', () => {
    const legacy = { name: 'Sam', version: 6, at: '2026-08-01', history: [{ version: 5, at: '2026-05-01' }, { version: 6, at: '2026-07-01' }] };
    const shard = { name: 'Sam', version: 7, at: '2026-11-01', history: [{ version: 6, at: '2026-09-01' }] };
    expect(mergeReads(legacy, shard)).toEqual({ name: 'Sam', version: 7, at: '2026-11-01', history: [{ version: 5, at: '2026-05-01' }, { version: 6, at: '2026-07-01' }] });
    expect(mergeReads(undefined, shard)).toBe(shard);
    expect(mergeReads(legacy, undefined)).toBe(legacy);
  });
  it('recordRead writes the per-version key once and the shard; a second press keeps the first time', async () => {
    const first = await recordRead('1', { accountId: 'sam', name: 'Sam', version: 7, at: '2026-11-01T09:00:00.000Z' });
    const again = await recordRead('1', { accountId: 'sam', name: 'Sam', version: 7, at: '2026-11-02T09:00:00.000Z' });
    expect(again).toEqual(first);
    expect(state.plain[ackKey('1', 7, 'sam')]).toEqual({ name: 'Sam', at: '2026-11-01T09:00:00.000Z' });
    expect(state.plain[ackShardKey('1', shardOf('sam'))]).toEqual({ sam: { n: 'Sam', v: 7, a: '2026-11-01T09:00:00.000Z' } });
  });
  it('readAcks joins the 16 shards and the old map; readViewerAck returns only the viewer', async () => {
    state.plain[legacyAcksKey('1')] = { lim: { name: 'Lim', version: 6, at: 'a6', history: [] }, sam: { name: 'Sam', version: 6, at: 's6', history: [] } };
    await recordRead('1', { accountId: 'sam', name: 'Sam', version: 7, at: 's7' });
    expect(await readAcks('1')).toEqual({ lim: { name: 'Lim', version: 6, at: 'a6', history: [] }, sam: { name: 'Sam', version: 7, at: 's7', history: [{ version: 6, at: 's6' }] } });
    expect(await readViewerAck('1', 'sam')).toEqual({ sam: { name: 'Sam', version: 7, at: 's7', history: [{ version: 6, at: 's6' }] } });
    expect(await readViewerAck('1', 'nobody')).toEqual({});
  });
});

describe('due-date result in parts', () => {
  const rows = (n) => Array.from({ length: n }, (_, i) => ({ accountId: accountId(i), name: `Person Number ${i}`, state: i % 3 ? 'read on time' : 'not read', readVersion: 7, readAt: '2026-11-02T09:00:00.000Z', g: ['all-staff'] }));
  const header = { dueDate: '2026-11-30', version: 7, takenAt: 't', total: 0, onTime: 0, notRead: [], notReadCount: 0, groups: [], peopleSha256: 'x' };
  it('10,000 rows: every part under 240 KiB, the header is the commit, and the rows read back in order', async () => {
    const stored = await commitSnapshot('1', header, rows(10000), 'run1');
    expect(stored.parts).toBeGreaterThanOrEqual(10);
    expect(stored.people).toBeUndefined(); // over 1,000 people: no inline copy
    for (const [k, v] of Object.entries(state.plain)) if (k.startsWith('mrsPart:')) expect(valueBytes(v)).toBeLessThanOrEqual(VALUE_LIMIT_BYTES);
    expect((await snapshotRows('1', stored)).map((r) => r.accountId)).toEqual(rows(10000).map((r) => r.accountId));
  });
  it('up to 1,000 people the header also keeps the list in the old shape, so a rollback still reads it', async () => {
    const stored = await commitSnapshot('1', { ...header, groups: [{ id: 'all-staff', name: 'all-staff', read: true, count: 2 }] }, rows(2), 'run1');
    expect(stored.people).toEqual(rows(2).map(({ g: _g, ...row }) => row));
  });
  it('two overlapping runs end with one header and only the winner’s parts', async () => {
    const [a, b] = await Promise.all([commitSnapshot('1', header, rows(1500), 'runA'), commitSnapshot('1', header, rows(1500), 'runB')]);
    expect(a.runId).toBe(b.runId);
    const partRuns = new Set(Object.keys(state.plain).filter((k) => k.startsWith('mrsPart:')).map((k) => k.split(':')[3]));
    expect([...partRuns]).toEqual([a.runId]);
  });
  it('a missing part is an error, not a shorter list', async () => {
    const stored = await commitSnapshot('1', header, rows(1500), 'run1');
    delete state.plain[snapshotPartKey('1', '2026-11-30', 'run1', 2)];
    await expect(snapshotRows('1', stored)).rejects.toThrow(/1 part\(s\) missing/);
  });
  it('a result stored before parts reads its rows from the header', async () => {
    expect(await snapshotRows('1', { dueDate: 'd', people: [{ accountId: 'a' }] })).toEqual([{ accountId: 'a' }]);
  });
});

describe('who the publish comment reached', () => {
  it('10,000 ids in 16 shards, each well under the limit; an older version or an old tell does not count', async () => {
    const ids = Array.from({ length: 10000 }, (_, i) => accountId(i));
    await writeReadersTold('1', { version: 8, at: new Date().toISOString(), ids });
    const shards = Object.entries(state.plain).filter(([k]) => k.startsWith('readersTold:1:'));
    expect(shards).toHaveLength(16);
    expect(Math.max(...shards.map(([, v]) => valueBytes(v)))).toBeLessThan(40 * 1024);
    expect((await readReadersTold('1', 8, 3 * 86400000)).size).toBe(10000);
    expect((await readReadersTold('1', 9, 3 * 86400000)).size).toBe(0);
    expect((await readReadersTold('1', 8, 3 * 86400000, Date.now() + 4 * 86400000)).size).toBe(0);
  });
  it('still reads the one-key layout written before shards', async () => {
    state.plain['readersTold:1'] = { version: 8, at: new Date().toISOString(), ids: ['sam'] };
    expect([...(await readReadersTold('1', 8, 86400000))]).toEqual(['sam']);
  });
});
