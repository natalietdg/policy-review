import { describe, expect, it, vi } from 'vitest';
import { approve, clashesFor, newProposal, queueFor, rebaseClean, reviewState, revise, withClashes } from '../src/proposals.js';

const reviewers = [{ name: 'Lim Wei', accountId: 'lim', role: 'Legal' }, { name: 'Dana Ong', accountId: 'dana', role: 'HR' }];
const PAGE_V1 = '<h2>Claims</h2><p>Alpha one.</p><p>Beta two.</p><p>Gamma three.</p>';
const make = (id, oldText, newText, effectiveDate = null) => newProposal({ id, pageId: '1', baseVersion: 1, title: `Change ${id}`, author: 'Sam', authorId: 'sam', changes: [{ oldText, newText }], reviewers, effectiveDate, at: '2026-11-10T09:00:00.000Z' });
const approved = (p) => reviewers.reduce((q, r) => approve(q, r, '2026-11-11T09:00:00.000Z'), p);
const scheduled = (p, at, since) => ({ ...approved(p), scheduled: { at, since, by: 'Sam', byId: 'sam' } });

describe('rebaseClean', () => {
  it('moves the base onto the current page and keeps the revision and every approval when each sentence is still there', () => {
    const p = approved(make('1-1', 'Beta two.', 'Beta changed.'));
    const page = { version: 3, storage: PAGE_V1.replace('Alpha one.', 'Alpha moved.') };
    const { proposal, conflicts } = rebaseClean(p, page);
    expect(conflicts).toEqual([]);
    expect(proposal).toMatchObject({ baseVersion: 3, revision: 1 });
    expect(reviewState(proposal).ready).toBe(true);
  });
  it('reports the sentence that is gone and hands the proposal back untouched', () => {
    const p = approved(make('1-1', 'Alpha one.', 'Alpha changed.'));
    const page = { version: 3, storage: PAGE_V1.replace('Alpha one.', 'Alpha moved.') };
    const { proposal, conflicts } = rebaseClean(p, page);
    expect(conflicts).toEqual([{ oldText: 'Alpha one.', newText: 'Alpha changed.' }]);
    expect(proposal).toBe(p);
  });
});

describe('queueFor', () => {
  it('orders by effective date, then by when it was scheduled, and numbers the positions', () => {
    const list = [
      scheduled(make('1-3', 'Gamma three.', 'g', '2027-02-01'), '2027-02-01', '2026-11-01T00:00:00.000Z'),
      scheduled(make('1-2', 'Beta two.', 'b', '2027-01-01'), '2027-01-01', '2026-11-05T00:00:00.000Z'),
      scheduled(make('1-1', 'Alpha one.', 'a', '2027-01-01'), '2027-01-01', '2026-11-02T00:00:00.000Z'),
    ];
    expect(queueFor(list)).toEqual([
      { proposalId: '1-1', title: 'Change 1-1', effectiveDate: '2027-01-01', position: 1 },
      { proposalId: '1-2', title: 'Change 1-2', effectiveDate: '2027-01-01', position: 2 },
      { proposalId: '1-3', title: 'Change 1-3', effectiveDate: '2027-02-01', position: 3 },
    ]);
  });
  it('leaves out what is not waiting: open, merged, withdrawn, and a stopped publish', () => {
    const live = scheduled(make('1-1', 'Alpha one.', 'a', '2027-01-01'), '2027-01-01', 't');
    const list = [
      make('1-0', 'Gamma three.', 'g'),
      live,
      { ...scheduled(make('1-2', 'Beta two.', 'b', '2027-01-01'), '2027-01-01', 't'), merged: { version: 2 } },
      { ...scheduled(make('1-3', 'Beta two.', 'b', '2027-01-01'), '2027-01-01', 't'), withdrawn: { at: 't' } },
      { ...scheduled(make('1-4', 'Beta two.', 'b', '2027-01-01'), '2027-01-01', 't'), scheduled: { at: '2027-01-01', error: 'stopped' } },
    ];
    expect(queueFor(list).map((q) => q.proposalId)).toEqual(['1-1']);
  });
});

describe('clashes', () => {
  it('finds another live proposal on the same sentence and ignores merged ones', () => {
    const a = make('1-1', 'Alpha one.', 'a');
    const b = make('1-2', 'Alpha one.', 'b');
    const done = { ...make('1-3', 'Alpha one.', 'c'), merged: { version: 2 } };
    expect(clashesFor(a, [a, b, done])).toEqual([{ proposalId: '1-2', title: 'Change 1-2', sentence: 'Alpha one.' }]);
    expect(clashesFor(make('1-4', 'Beta two.', 'x'), [a, b])).toEqual([]);
  });
  it('writes the clash on both proposals at propose time, and rewrites both when one is reworded away from it', () => {
    const a = make('1-1', 'Alpha one.', 'a');
    const b = make('1-2', 'Alpha one.', 'b');
    let list = withClashes([a, b], '1-2');
    expect(list[0].clashes).toEqual([{ proposalId: '1-2', title: 'Change 1-2', sentence: 'Alpha one.' }]);
    expect(list[1].clashes).toEqual([{ proposalId: '1-1', title: 'Change 1-1', sentence: 'Alpha one.' }]);
    const reworded = revise(list[1], [{ oldText: 'Gamma three.', newText: 'g' }], 'later');
    list = withClashes(list.map((p) => (p.id === '1-2' ? reworded : p)), '1-2');
    expect(list[0].clashes).toEqual([]);
    expect(list[1].clashes).toEqual([]);
  });
});

// publishDue against a fake Confluence: two due items on one page, listed out of order, publish in queue order; the
// second is carried onto the version the first wrote; a third that clashes with the first stops; a future one stays queued.
const store = new Map();
const page = { id: '1', title: 'Expense policy', version: 1, storage: PAGE_V1 };
const writes = [];
const client = {
  requestConfluence: async (path, opts = {}) => {
    const m = /\/wiki\/api\/v2\/pages\/(\d+)(\?|$)/.exec(path);
    if (m && !opts.method) return { ok: true, status: 200, json: async () => ({ id: page.id, title: page.title, version: { number: page.version }, body: { storage: { value: page.storage } }, status: 'current' }) };
    if (m && opts.method === 'PUT') { const body = JSON.parse(opts.body); page.version = body.version.number; page.storage = body.body.value; writes.push(body); return { ok: true, status: 200, json: async () => ({ version: { number: page.version } }) }; }
    if (/\/properties/.test(path) && !opts.method) return { ok: true, status: 200, json: async () => ({ results: [] }) };
    if (/\/permission\/check/.test(path)) return { ok: true, status: 200, json: async () => ({ hasPermission: true }) }; // Sam can still edit
    return { ok: true, status: 200, json: async () => ({}) };
  },
  requestJira: async () => ({ ok: true, status: 200, json: async () => ({ value: { flags: [] } }) }),
};
vi.mock('@forge/resolver', () => ({ default: class { define() {} getDefinitions() { return {}; } } }));
// A small store with the calls the app makes: one-key reads and writes, batches, prefix queries and first-write-wins.
const kvsStore = {
  query: () => { let prefix = ''; const q = { where: (_f, p) => { prefix = p; return q; }, limit: () => q, cursor: () => q, getMany: async () => ({ results: [...store.entries()].filter(([k]) => k.startsWith(prefix)).map(([key, value]) => ({ key, value })) }) }; return q; },
  get: async (k) => store.get(k) ?? null,
  set: async (k, v, o) => { if (o?.keyPolicy === 'FAIL_IF_EXISTS' && store.has(k)) throw Object.assign(new Error('key exists'), { code: 'KEY_ALREADY_EXISTS' }); store.set(k, v); },
  delete: async (k) => { store.delete(k); },
  batchGet: async (items) => ({ successfulKeys: items.filter(({ key }) => store.has(key)).map(({ key }) => ({ key, value: store.get(key) })), failedKeys: [] }),
  batchSet: async (items) => { for (const { key, value } of items) store.set(key, value); return { successfulKeys: items.map(({ key }) => ({ key })), failedKeys: [] }; },
  batchDelete: async (items) => { for (const { key } of items) store.delete(key); return { successfulKeys: items, failedKeys: [] }; },
  getSecret: async (k) => store.get(`secret:${k}`) ?? null,
  setSecret: async (k, v) => { store.set(`secret:${k}`, v); },
};
vi.mock('@forge/kvs', () => ({ default: kvsStore, kvs: kvsStore, WhereConditions: { beginsWith: (s) => s } }));
vi.mock('@forge/api', () => ({
  default: { asApp: () => client, asUser: () => client, fetch: vi.fn(async () => ({ ok: true })) },
  route: (strings, ...values) => strings.reduce((s, str, i) => s + str + (values[i] ?? ''), ''),
  webTrigger: { getUrl: async () => 'https://trigger.example/x' },
}));

describe('publishDue', () => {
  it('publishes two due items on one page in queue order, re-basing the second onto the first, and stops a clashing third', async () => {
    const { publishDue } = await import('../src/index.js');
    const a = scheduled(make('1-1', 'Alpha one.', 'Alpha changed.', '2020-01-01'), '2020-01-01', '2019-12-01T00:00:00.000Z');
    const b = scheduled(make('1-2', 'Beta two.', 'Beta changed.', '2020-01-01'), '2020-01-01', '2019-12-02T00:00:00.000Z');
    const c = scheduled(make('1-3', 'Alpha one.', 'Alpha other.', '2020-01-02'), '2020-01-02', '2019-12-03T00:00:00.000Z');
    const d = scheduled(make('1-4', 'Gamma three.', 'Gamma later.', '2099-01-01'), '2099-01-01', '2019-12-04T00:00:00.000Z');
    store.set('proposals:1', [a, b, c, d]);
    store.set('scheduled:merges', [b, c, d, a].map((p) => ({ pageId: '1', proposalId: p.id })));
    await publishDue();
    expect(writes.map((w) => w.version.number)).toEqual([2, 3]);
    expect(writes[0].body.value).toContain('Alpha changed.');
    expect(writes[1].body.value).toContain('Alpha changed.');
    expect(writes[1].body.value).toContain('Beta changed.');
    const after = Object.fromEntries(store.get('proposals:1').map((p) => [p.id, p]));
    expect(after['1-1'].merged.version).toBe(2);
    expect(after['1-2'].merged.version).toBe(3);
    expect(after['1-2']).toMatchObject({ baseVersion: 2, revision: 1 });
    expect(after['1-3'].merged).toBeNull();
    expect(after['1-3'].scheduled.error).toMatch(/moved to version 3 .* no longer on it/);
    expect(after['1-4'].scheduled.error).toBeUndefined();
    expect(store.get('scheduled:merges')).toEqual([{ pageId: '1', proposalId: '1-4' }]);
    expect(store.get('receipts:1').map((r) => r.version)).toEqual([2, 3]);
  });
});
