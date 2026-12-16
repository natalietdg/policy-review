// Storage at the reviewer's sizes: every value the app writes stays under Forge's 240 KiB per-value limit, which the
// fake now enforces on every suite. The first block checks the fake itself against @forge/kvs 2.1.2's types.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, batchGetMissing, commentsOn, kvs, reset, state, valueBytes, VALUE_LIMIT_BYTES } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, remindAudiences } = await import('../src/index.js');
const { settle, sha256, snapshotPartKey } = await import('../src/store.js');
const { chainAppend } = await import('../src/proposals.js');

const as = (accountId, displayName = accountId) => { state.me = { accountId, displayName }; };
const accountId = (i) => `712020:${String(i).padStart(8, '0')}-aaaa-bbbb-cccc-0123456789ab`; // the real Atlassian id shape, 43 characters
const person = (i) => ({ accountId: accountId(i), name: `Person Number ${i}` });
const largestValue = () => Math.max(...Object.values(state.plain).map(valueBytes));
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
// Five Must read groups of 2,000 (Confluence group reads stop at 2,000 members): 10,000 people.
function tenThousandInGroups() {
  const groups = Array.from({ length: 5 }, (_, g) => ({ id: `g${g}`, name: `Group ${g}` }));
  state.plain['audienceGroups:1'] = groups;
  for (const [g, { id }] of groups.entries()) state.groups[id] = Array.from({ length: 2000 }, (_, i) => ({ accountId: accountId(g * 2000 + i), displayName: `Person Number ${g * 2000 + i}` }));
}
const chainRecords = () => Object.entries(state.plain).filter(([k]) => /^chain:1:r:/.test(k)).sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);

beforeEach(() => { reset(); addPage(); });

describe('the fake enforces Forge KVS limits', () => {
  it('refuses a value over 240 KiB on set and reports it in failedKeys on batchSet', async () => {
    const big = 'x'.repeat(VALUE_LIMIT_BYTES);
    await expect(kvs.set('big', big)).rejects.toMatchObject({ code: 'VALUE_TOO_LARGE' });
    const res = await kvs.batchSet([{ key: 'ok', value: 1 }, { key: 'big', value: big }]);
    expect(res).toEqual({ successfulKeys: [{ key: 'ok' }], failedKeys: [{ key: 'big', error: { code: 'VALUE_TOO_LARGE', message: expect.any(String) } }] });
    expect(state.plain.ok).toBe(1);
    expect(state.plain.big).toBeUndefined();
  });
  it('fails a whole batch over 25 keys or naming a key twice', async () => {
    await expect(kvs.batchSet(Array.from({ length: 26 }, (_, i) => ({ key: `k${i}`, value: i })))).rejects.toMatchObject({ code: 'BATCH_TOO_LARGE' });
    await expect(kvs.batchGet([{ key: 'a' }, { key: 'a' }])).rejects.toMatchObject({ code: 'DUPLICATE_KEYS' });
    expect(Object.keys(state.plain).filter((k) => k.startsWith('k'))).toEqual([]);
  });
  it('batchGet returns found keys with values; a missing key is left out or listed as KEY_NOT_FOUND', async () => {
    state.plain.a = { n: 1 };
    expect(await kvs.batchGet([{ key: 'a' }, { key: 'gone' }])).toEqual({ successfulKeys: [{ key: 'a', value: { n: 1 } }], failedKeys: [] });
    batchGetMissing.as = 'failed';
    expect((await kvs.batchGet([{ key: 'gone' }])).failedKeys).toEqual([{ key: 'gone', error: { code: 'KEY_NOT_FOUND', message: expect.any(String) } }]);
  });
  it('batchSet honours FAIL_IF_EXISTS per item; batchDelete removes every key named', async () => {
    state.plain.a = 1;
    const res = await kvs.batchSet([{ key: 'a', value: 2, options: { keyPolicy: 'FAIL_IF_EXISTS' } }, { key: 'b', value: 3 }]);
    expect(res.failedKeys.map((f) => f.error.code)).toEqual(['KEY_ALREADY_EXISTS']);
    expect(state.plain).toMatchObject({ a: 1, b: 3 });
    expect(await kvs.batchDelete([{ key: 'a' }, { key: 'b' }])).toEqual({ successfulKeys: [{ key: 'a' }, { key: 'b' }], failedKeys: [] });
    expect(state.plain.a).toBeUndefined();
  });
  it('query returns 10 by default, at most 100, in key order, with a cursor to the next page', async () => {
    for (let i = 0; i < 230; i++) state.plain[`p:${String(229 - i).padStart(3, '0')}`] = i;
    const first = await kvs.query().where('key', 'p:').getMany();
    expect(first.results).toHaveLength(10);
    expect(() => kvs.query().limit(101)).toThrow(/over 100/);
    const keys = [];
    let cursor;
    do { const q = kvs.query().where('key', 'p:').limit(100); const page = await (cursor ? q.cursor(cursor) : q).getMany(); keys.push(...page.results.map((r) => r.key)); cursor = page.nextCursor; } while (cursor);
    expect(keys).toHaveLength(230);
    expect(keys).toEqual([...keys].sort());
  });
});

describe('the reviewer’s sizes (1,100 readers and more)', () => {
  it('1,100 readers on file and 20 of them read the new version: every read is kept, no stored value passes 240 KiB', async () => {
    // 1,100 people who read versions 4, 5 and 6, in the old one-map layout (about 239 KiB, as size.mjs measured).
    state.plain['acks:1'] = Object.fromEntries(Array.from({ length: 1100 }, (_, i) => [accountId(i), { name: `Person Number ${i}`, version: 6, at: '2026-11-02T09:00:00.000Z', history: [{ version: 5, at: '2026-08-02T09:00:00.000Z' }, { version: 4, at: '2026-05-02T09:00:00.000Z' }] }]));
    for (let i = 0; i < 20; i++) {
      as(accountId(i), `Person Number ${i}`);
      const res = await handler.ack({ payload: { pageId: '1', version: 7 } });
      expect(res.error).toBeUndefined();
    }
    as('priya', 'Priya');
    const { acks } = await handler.page({ payload: { pageId: '1' } });
    expect(Object.keys(acks)).toHaveLength(1100);
    expect(Object.values(acks).filter((a) => a.version === 7)).toHaveLength(20);
    expect(acks[accountId(0)].history).toContainEqual({ version: 6, at: '2026-11-02T09:00:00.000Z' });
    expect(largestValue()).toBeLessThanOrEqual(VALUE_LIMIT_BYTES);
  });
  it('a 1,500-person Must read group still gets its due-date result frozen', async () => {
    const due = day(-1);
    state.plain.audiencePages = ['1'];
    state.plain['audienceGroups:1'] = [{ id: 'all-staff', name: 'all-staff' }];
    state.groups['all-staff'] = Array.from({ length: 1500 }, (_, i) => ({ accountId: accountId(i), displayName: `Person Number ${i}` }));
    state.plain['review:1'] = { dueDate: due, by: 'Dana Ong', byId: 'dana' };
    state.versions['1'] = [{ number: 7, createdAt: `${day(-30)}T09:00:00.000Z` }];
    await remindAudiences();
    expect(state.plain[`mustReadSnapshot:1:${due}`]).toMatchObject({ dueDate: due, version: 7, total: 1500, onTime: 0 });
    expect(largestValue()).toBeLessThanOrEqual(VALUE_LIMIT_BYTES);
  });
  it('6,000 readers told at publish are not mentioned again by the “soon” reminder', async () => {
    const due = day(2);
    state.plain.audiencePages = ['1'];
    state.plain['audience:1'] = Array.from({ length: 6000 }, (_, i) => person(i));
    state.plain['review:1'] = { dueDate: due, by: 'Dana Ong', byId: 'dana' };
    as('priya', 'Priya');
    const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' }], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], effectiveDate: null } });
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision } });
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: proposal.id } });
    state.plain['audience:1'] = [...state.plain['audience:1'], { accountId: 'kim', name: 'Kim Ho' }]; // added after the publish
    const before = commentsOn('1').length;
    await remindAudiences();
    const soon = commentsOn('1').slice(before);
    expect(soon).toHaveLength(1);
    expect(soon[0]).toContain('@kim');
    expect(soon[0]).not.toContain(`@${accountId(0)}`);
  });
});

describe('step 2 · read receipts, one key per person per version', () => {
  it('10,000 readers press “I’ve read”: no value over 240 KiB, and the board counts all of them', async () => {
    settle.minMs = 0; settle.jitterMs = 0; // sequential presses: nothing to wait out
    try {
      for (let i = 0; i < 10000; i++) {
        as(accountId(i), `Person Number ${i}`);
        await handler.ack({ payload: { pageId: '1', version: 7 } });
      }
    } finally { settle.minMs = 100; settle.jitterMs = 150; }
    expect(largestValue()).toBeLessThanOrEqual(VALUE_LIMIT_BYTES);
    as('priya', 'Priya');
    expect(Object.values((await handler.page({ payload: { pageId: '1' } })).acks).filter((a) => a.version === 7)).toHaveLength(10000);
  }, 120000);
  it('50 people pressing at the same moment all land', async () => {
    const real = kvs.get;
    kvs.get = async (k) => { const v = await real(k); if (k.startsWith('ackShard:')) await new Promise((r) => setTimeout(r, 20)); return v; }; // every shard read held open, so writes overlap
    try {
      const presses = [];
      for (let i = 0; i < 50; i++) { as(accountId(i), `Person Number ${i}`); presses.push(handler.ack({ payload: { pageId: '1', version: 7 } })); await new Promise((r) => setTimeout(r, 1)); }
      await Promise.all(presses);
    } finally { kvs.get = real; }
    as('priya', 'Priya');
    expect(Object.keys((await handler.page({ payload: { pageId: '1' } })).acks)).toHaveLength(50);
    expect(Object.keys(state.plain).filter((k) => k.startsWith('ack:1:000007:'))).toHaveLength(50);
  });
  it('a second press of the same version keeps the first time', async () => {
    as('sam', 'Sam Lee');
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z')); await handler.ack({ payload: { pageId: '1', version: 7 } });
      vi.setSystemTime(new Date('2026-11-05T09:00:00.000Z'));
      const again = await handler.ack({ payload: { pageId: '1', version: 7 } });
      expect(again.acks.sam.at).toBe('2026-11-02T09:00:00.000Z');
    } finally { vi.useRealTimers(); }
    expect((await handler.page({ payload: { pageId: '1' } })).acks.sam).toEqual({ name: 'Sam Lee', version: 7, at: '2026-11-02T09:00:00.000Z', history: [] });
  });
  it('reads kept in the old one-map layout still show, the newer version winning, in the shape the panel reads', async () => {
    state.plain['acks:1'] = { sam: { name: 'Sam Lee', version: 6, at: '2026-08-02T09:00:00.000Z', history: [{ version: 5, at: '2026-05-02T09:00:00.000Z' }] }, lim: { name: 'Lim Wei', version: 7, at: '2026-11-01T09:00:00.000Z', history: [] } };
    as('sam', 'Sam Lee');
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-03T09:00:00.000Z'));
    try { await handler.ack({ payload: { pageId: '1', version: 7 } }); } finally { vi.useRealTimers(); }
    const { acks } = await handler.page({ payload: { pageId: '1' } });
    // sinceLastRead (main.ts) takes the highest history version below the page's: 6, as with the old map.
    expect(acks).toEqual({
      sam: { name: 'Sam Lee', version: 7, at: '2026-11-03T09:00:00.000Z', history: [{ version: 5, at: '2026-05-02T09:00:00.000Z' }, { version: 6, at: '2026-08-02T09:00:00.000Z' }] },
      lim: { name: 'Lim Wei', version: 7, at: '2026-11-01T09:00:00.000Z', history: [] },
    });
    const popup = await handler.page({ payload: { pageId: '1', view: 'popup' }, context: { accountId: 'sam' } });
    expect(Object.keys(popup.acks)).toEqual(['sam']); // the popup reads only the viewer's shard
    expect((await handler.pages({})).pages).toEqual([]); // no Must read list: not on the board, as before
  });
  it('ackHistory pages every read for the register, the old map’s reads on the first page', async () => {
    state.plain['acks:1'] = { lim: { name: 'Lim Wei', version: 6, at: 'l6', history: [{ version: 5, at: 'l5' }] } };
    for (let i = 0; i < 150; i++) state.plain[`ack:1:000007:${accountId(i)}`] = { name: `Person Number ${i}`, at: 't' };
    as('priya', 'Priya');
    const first = await handler.ackHistory({ payload: { pageId: '1' } });
    expect(first.reads.slice(0, 2)).toEqual([{ accountId: 'lim', name: 'Lim Wei', version: 6, at: 'l6' }, { accountId: 'lim', name: 'Lim Wei', version: 5, at: 'l5' }]);
    expect(first.reads).toHaveLength(102);
    expect(first.reads[2]).toEqual({ accountId: accountId(0), name: 'Person Number 0', version: 7, at: 't' });
    const second = await handler.ackHistory({ payload: { pageId: '1', cursor: first.cursor } });
    expect(second.reads).toHaveLength(50);
    expect(second.cursor).toBeNull();
  });
});

describe('step 3 · the due-date result in parts, with a hash on the audit chain', () => {
  const setUpDue = () => {
    const due = day(-1);
    state.plain.audiencePages = ['1'];
    state.plain['review:1'] = { dueDate: due, by: 'Dana Ong', byId: 'dana' };
    state.versions['1'] = [{ number: 7, createdAt: `${day(-30)}T09:00:00.000Z` }];
    return due;
  };
  it('10,000 people: parts under 240 KiB, header committed, chain record small, and the rows match it', async () => {
    const due = setUpDue();
    tenThousandInGroups();
    for (let i = 0; i < 10000; i += 2) state.plain[`ack:1:000007:${accountId(i)}`] = { name: `Person Number ${i}`, at: `${day(-3)}T09:00:00.000Z` }; // half read on time
    await remindAudiences();
    const header = state.plain[`mustReadSnapshot:1:${due}`];
    expect(header).toMatchObject({ total: 10000, onTime: 5000, notReadCount: 5000, parts: expect.any(Number) });
    expect(header.notRead).toHaveLength(100);
    expect(header.groups.map((g) => g.count)).toEqual([2000, 2000, 2000, 2000, 2000]);
    expect(largestValue()).toBeLessThanOrEqual(VALUE_LIMIT_BYTES);
    const [entry] = chainRecords().map((r) => r.entry).filter((e) => e.type === 'must read at due date');
    expect(entry).toMatchObject({ dueDate: due, version: 7, total: 10000, onTime: 5000, people: { count: 10000, sha256: header.peopleSha256, parts: header.parts } });
    expect(valueBytes(entry)).toBeLessThan(4 * 1024);
    as('priya', 'Priya');
    expect(await handler.chain({ payload: { pageId: '1' } })).toMatchObject({ ok: true });
    const result = await handler.mustReadSnapshot({ payload: { pageId: '1', dueDate: due } });
    expect(result.people).toHaveLength(10000);
    expect(result.auditRecord).toBe('matches');
    expect(commentsOn('1').find((c) => c.includes('closed'))).toMatch(/5000 of 10000 read on time · not read: .* and 4900 more$/);
  });
  it('a part edited after the fact no longer matches its audit record', async () => {
    const due = setUpDue();
    tenThousandInGroups();
    await remindAudiences();
    const header = state.plain[`mustReadSnapshot:1:${due}`];
    const key = snapshotPartKey('1', due, header.runId, 2);
    state.plain[key] = { rows: state.plain[key].rows.map((r, i) => (i === 0 ? { ...r, state: 'read on time' } : r)) };
    as('priya', 'Priya');
    expect((await handler.mustReadSnapshot({ payload: { pageId: '1', dueDate: due } })).auditRecord).toBe('differs');
    delete state.plain[snapshotPartKey('1', due, header.runId, 3)]; // a part gone: reported, not a failed load
    expect(await handler.mustReadSnapshot({ payload: { pageId: '1', dueDate: due } })).toMatchObject({ auditRecord: 'differs', people: [] });
  });
  it('a result and chain record written before parts (full list) still verify and still match', async () => {
    const due = setUpDue();
    const people = [{ accountId: 'lim', name: 'Lim Wei', state: 'read on time', readVersion: 7, readAt: 'x' }, { accountId: 'sam', name: 'Sam Lee', state: 'not read', readVersion: null, readAt: null }];
    state.plain[`mustReadSnapshot:1:${due}`] = { dueDate: due, version: 7, takenAt: `${day(-10)}T00:00:00.000Z`, groups: [], people };
    const [old] = await chainAppend([], { type: 'must read at due date', dueDate: due, version: 7, people: people.map((p) => [p.accountId, p.state]), groups: [], at: `${day(-10)}T00:00:00.000Z` }, async (t) => sha256(t));
    state.plain['chain:1:r:0000001'] = old;
    state.plain['chain:1:head'] = { count: 1 };
    await remindAudiences(); // an old result is not recorded again
    as('priya', 'Priya');
    expect(await handler.chain({ payload: { pageId: '1' } })).toMatchObject({ ok: true, count: 1 });
    expect((await handler.mustReadSnapshot({ payload: { pageId: '1', dueDate: due } })).auditRecord).toBe('matches');
    expect((await handler.pages({})).dueResults[0].snapshot.people).toHaveLength(2);
  });
  it('a reader whose shard no longer shows the due version (read 7, then 8, then 9) still counts as on time', async () => {
    const due = setUpDue();
    state.plain['audience:1'] = [{ accountId: 'sam', name: 'Sam Lee' }];
    for (const [v, d] of [[7, -3], [8, -2], [9, -1]]) { state.plain[`ack:1:00000${v}:sam`] = { name: 'Sam Lee', at: `${day(d)}T00:00:00.000Z` }; }
    state.plain[`ackShard:1:${(await import('../src/store.js')).shardOf('sam')}`] = { sam: { n: 'Sam Lee', v: 9, a: `${day(-1)}T00:00:00.000Z`, pv: 8, pa: `${day(-2)}T00:00:00.000Z` } };
    await remindAudiences();
    expect(state.plain[`mustReadSnapshot:1:${due}`]).toMatchObject({ total: 1, onTime: 1 });
  });
  it('an audit record that failed to append is written by the next run, once', async () => {
    const due = setUpDue();
    state.plain['audience:1'] = [{ accountId: 'sam', name: 'Sam Lee' }];
    const real = kvs.set;
    let failNext = true;
    kvs.set = async (k, v, o) => { if (failNext && k.startsWith('chain:1:r:')) { failNext = false; throw new Error('storage unavailable'); } return real(k, v, o); };
    try { await remindAudiences(); } finally { kvs.set = real; }
    expect(state.plain[`mustReadSnapshot:1:${due}`]).toBeDefined();
    expect(chainRecords().filter((r) => r.entry.type === 'must read at due date')).toHaveLength(0);
    await remindAudiences();
    await remindAudiences();
    expect(chainRecords().filter((r) => r.entry.type === 'must read at due date')).toHaveLength(1);
  });
});

describe('step 4 · who the publish comment reached, in 16 shards', () => {
  it('10,000 readers told at publish: the “soon” reminder skips every one of them', async () => {
    const due = day(2);
    state.plain.audiencePages = ['1'];
    tenThousandInGroups();
    state.plain['review:1'] = { dueDate: due, by: 'Dana Ong', byId: 'dana' };
    as('priya', 'Priya');
    const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' }], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], effectiveDate: null } });
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision } });
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: proposal.id } });
    expect(Object.keys(state.plain).filter((k) => k.startsWith('readersTold:1:'))).toHaveLength(16);
    expect(largestValue()).toBeLessThanOrEqual(VALUE_LIMIT_BYTES);
    const before = commentsOn('1').length;
    await remindAudiences();
    expect(commentsOn('1').slice(before)).toEqual([]);
    expect(state.plain[`reminded:1:${due}:soon`]).toBe(true);
  });
});
