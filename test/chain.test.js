import { describe, expect, it, vi } from 'vitest';

// A store that yields between every call, so two appends really interleave the way two Forge invocations do.
const plain = {};
const tick = () => new Promise((r) => setTimeout(r, 0));
let slowSecondWrite = false; // the second write to a key lands after the first writer has already read its record back
const writesTo = {};
const store = {
  get: async (k) => { await tick(); return plain[k] === undefined ? undefined : structuredClone(plain[k]); },
  set: async (k, v, options) => {
    writesTo[k] = (writesTo[k] ?? 0) + 1;
    await (slowSecondWrite && writesTo[k] > 1 ? new Promise((r) => setTimeout(r, 30)) : tick());
    if (options?.keyPolicy === 'FAIL_IF_EXISTS' && plain[k] !== undefined) { const e = new Error('key exists'); e.code = 'KEY_ALREADY_EXISTS'; throw e; }
    plain[k] = structuredClone(v);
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
});
