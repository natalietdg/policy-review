import { describe, expect, it, vi } from 'vitest';

// The board's left list, through the real 'pages' resolver: one page with a named reader and one Must read group.
const store = new Map();
const defs = {};
const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const client = {
  requestConfluence: async (path) => {
    if (/\/wiki\/api\/v2\/pages\/1\?/.test(path)) return ok({ id: '1', title: 'Leave policy', version: { number: 4 }, body: { storage: { value: '' } }, status: 'current' });
    if (/\/user\/current/.test(path)) return ok({ accountId: 'me', displayName: 'Me' });
    if (/\/group\/g1\/membersByGroupId/.test(path)) return ok(/start=0/.test(path) ? { results: [{ accountId: 'ann', displayName: 'Ann' }, { accountId: 'bo', displayName: 'Bo' }, { accountId: 'cy', displayName: 'Cy' }], size: 3 } : { results: [], size: 0 });
    return ok({});
  },
};
vi.mock('@forge/resolver', () => ({ default: class { define(name, fn) { defs[name] = fn; } getDefinitions() { return {}; } } }));
const kvsStore = { query: () => ({ where: () => ({ limit: () => ({ getMany: async () => ({ results: [] }) }) }) }), get: async (k) => store.get(k) ?? null, batchGet: async (items) => ({ successfulKeys: items.filter(({ key }) => store.has(key)).map(({ key }) => ({ key, value: store.get(key) })), failedKeys: [] }), set: async (k, v) => { store.set(k, v); }, delete: async (k) => { store.delete(k); }, getSecret: async () => null, setSecret: async () => {} };
vi.mock('@forge/kvs', () => ({ default: kvsStore, kvs: kvsStore, WhereConditions: { beginsWith: (s) => s } }));
vi.mock('@forge/api', () => ({
  default: { asApp: () => client, asUser: () => client, fetch: vi.fn(async () => ({ ok: true })) },
  route: (strings, ...values) => strings.reduce((s, str, i) => s + str + (values[i] ?? ''), ''),
  webTrigger: { getUrl: async () => 'https://trigger.example/x' },
}));
await import('../src/index.js');

describe('board left list', () => {
  it('counts Must read group members in "N to read", once each alongside named readers', async () => {
    store.set('audiencePages', ['1']);
    store.set('audience:1', [{ accountId: 'ann', name: 'Ann' }, { accountId: 'dee', name: 'Dee' }]);
    store.set('audienceGroups:1', [{ id: 'g1', name: 'Finance' }]);
    store.set('acks:1', { bo: { version: 4 }, dee: { version: 3 } });
    const { pages } = await defs.pages({ payload: {} });
    // Ann (named and in Finance, once), Dee, Bo, Cy: four people; Bo has read version 4.
    expect(pages[0]).toMatchObject({ audience: 4, toRead: 3 });
  });
});
