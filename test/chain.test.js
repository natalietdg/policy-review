import { describe, expect, it, vi } from 'vitest';

// A store that yields between every call, so two appends really interleave the way two Forge invocations do.
// Forge KVS hands objects back with their keys in alphabetical order (seen live on 2026-11-21), so this store does too.
const plain = {};
const sortedKeys = (v) => (Array.isArray(v) ? v.map(sortedKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortedKeys(v[k])])) : v);
const tick = () => new Promise((r) => setTimeout(r, 0));
let slowSecondWrite = false; // the second write to a key lands after the first writer has already read its record back
const writesTo = {};
const store = {
  get: async (k) => { await tick(); return plain[k] === undefined ? undefined : structuredClone(plain[k]); },
  set: async (k, v, options) => {
    writesTo[k] = (writesTo[k] ?? 0) + 1;
    await (slowSecondWrite && writesTo[k] > 1 ? new Promise((r) => setTimeout(r, 30)) : tick());
    if (options?.keyPolicy === 'FAIL_IF_EXISTS' && plain[k] !== undefined) { const e = new Error('key exists'); e.code = 'KEY_ALREADY_EXISTS'; throw e; }
    plain[k] = sortedKeys(structuredClone(v));
  },
  delete: async (k) => { await tick(); delete plain[k]; },
  query: () => {
    let prefix = '';
    const q = { where: (_f, p) => { prefix = p; return q; }, limit: () => q, cursor: () => q, getMany: async () => { await tick(); return { results: Object.keys(plain).filter((k) => k.startsWith(prefix)).map((key) => ({ key, value: structuredClone(plain[key]) })) }; } };
    return q;
  },
};
vi.mock('@forge/api', () => ({}));
vi.mock('@forge/kvs', () => ({ default: store, kvs: store, WhereConditions: { beginsWith: (s) => s } }));
const { appendChain, chainState, sha256 } = await import('../src/chain.js');
const { chainAppend } = await import('../src/proposals.js');
const event = (n) => ({ type: 'approval', by: `p${n}`, at: '2026-11-19T09:00:00.000Z' });
const recordKeys = (pageId) => Object.keys(plain).filter((k) => k.startsWith(`chain:${pageId}:r:`)).sort();

describe('audit chain storage', () => {
  it('keeps every record when two events are appended at the same moment', async () => {
    await Promise.all([appendChain('7', event(0)), appendChain('7', event(1)), appendChain('7', event(2))]);
    const state = await chainState('7');
    expect(state).toMatchObject({ ok: true, count: 3, brokenAt: null });
    expect(state.records.map((r) => r.entry.by).sort()).toEqual(['p0', 'p1', 'p2']);
  });
  it('keeps both records when two writes land between each other\'s read-backs', async () => {
    slowSecondWrite = true;
    try { await Promise.all([appendChain('11', event(0)), appendChain('11', event(1))]); } finally { slowSecondWrite = false; }
    const state = await chainState('11');
    expect(state).toMatchObject({ ok: true, count: 2, brokenAt: null });
    expect(state.records.map((r) => r.entry.by).sort()).toEqual(['p0', 'p1']);
  });
  it('shows a break when a stored record is deleted behind the app', async () => {
    for (let n = 0; n < 4; n += 1) await appendChain('8', event(n));
    delete plain[recordKeys('8')[1]];
    expect(await chainState('8')).toMatchObject({ ok: false, brokenAt: 2 });
    // The newest record gone: only the head's count can tell.
    for (let n = 0; n < 3; n += 1) await appendChain('9', event(n));
    delete plain[recordKeys('9').at(-1)];
    expect(await chainState('9')).toMatchObject({ ok: false, count: 2, brokenAt: 3 });
  });
  it('carries on from a chain stored before records had their own keys', async () => {
    plain['chain:10'] = await chainAppend([], event(0), sha256);
    await appendChain('10', event(1));
    expect(await chainState('10')).toMatchObject({ ok: true, count: 2, brokenAt: null });
  });
  // The two records on the live Expense policy page, exactly as Forge storage returned them on 2026-11-21: written
  // by the app with the hash over the entry's own key order, read back with the keys sorted.
  const LIVE = [
    { entry: { at: '2026-11-20T08:45:11.348Z', type: 'page locked', users: ['712020:45ff8212-e20c-464a-88fb-8655d7f7d8e8', '70121:c271c7c6-90ba-4a96-9879-5f6fc1f6bf03'] }, hash: 'd8635cb6f976345e68dc555428534bd3ef33360c23d52cb86347dea1dcb69dde', n: 1, prev: null },
    { entry: { at: '2026-11-20T08:45:29.022Z', type: 'page unlocked', users: ['712020:45ff8212-e20c-464a-88fb-8655d7f7d8e8', '70121:c271c7c6-90ba-4a96-9879-5f6fc1f6bf03'] }, hash: '53106aa5b45fc57433836999762a39dbe14d38081367bb00dd9f89d5061af26c', n: 2, prev: 'd8635cb6f976345e68dc555428534bd3ef33360c23d52cb86347dea1dcb69dde' },
  ];
  it('verifies the live Expense policy records under the rule they were written with, and continues the chain', async () => {
    plain['chain:294942:r:0000001'] = LIVE[0]; plain['chain:294942:r:0000002'] = LIVE[1]; plain['chain:294942:head'] = { count: 2 };
    expect(await chainState('294942')).toMatchObject({ ok: true, count: 2, brokenAt: null, earlier: 2 });
    await appendChain('294942', { type: 'approval', proposalId: '294942-6', by: 'Natalie', at: '2026-11-21T09:00:00.000Z' });
    expect(await chainState('294942')).toMatchObject({ ok: true, count: 3, brokenAt: null, earlier: 2 });
  });
  it('still breaks on a live record whose words were changed', async () => {
    plain['chain:294943:r:0000001'] = { ...LIVE[0], entry: { ...LIVE[0].entry, type: 'page unlocked' } };
    plain['chain:294943:r:0000002'] = LIVE[1];
    expect(await chainState('294943')).toMatchObject({ ok: false, brokenAt: 1 });
  });
});
