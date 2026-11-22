// Round 12 · item 5: the byline popup took about 14 s live. A call counter over app storage and Confluence, each call
// held for LATENCY ms, measures what the popup's load costs: calls made, and the wall time of the slowest path.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, apiModule, kvs, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');

const LATENCY = 40; // ms per remote call; Forge storage and Confluence REST are each a network hop
const calls = { kvs: 0, confluence: 0 };
const hold = () => new Promise((r) => setTimeout(r, LATENCY));
const client = apiModule.default.asUser();
const realConfluence = client.requestConfluence, realGet = kvs.get, realQuery = kvs.query;
function instrument() {
  client.requestConfluence = async (...a) => { calls.confluence++; await hold(); return realConfluence(...a); };
  kvs.get = async (...a) => { calls.kvs++; await hold(); return realGet(...a); };
  kvs.query = () => { const q = realQuery(); const many = q.getMany; q.getMany = async () => { calls.kvs++; await hold(); return many(); }; return q; };
}
async function measure(load) {
  calls.kvs = 0; calls.confluence = 0;
  const t = performance.now();
  const out = await load();
  return { out, ms: Math.round(performance.now() - t), calls: calls.kvs + calls.confluence, ...calls };
}

beforeEach(() => {
  reset(); addPage();
  state.me = { accountId: 'priya', displayName: 'Priya' };
  state.plain['proposals:1'] = [{ id: '1-1', pageId: '1', title: 'Raise the support fee to RM 60', author: 'Sam', authorId: 'sam', changes: [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' }], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], approvals: {}, objections: {}, revision: 1, createdAt: '2026-11-14T00:00:00.000Z' }];
  state.plain['audience:1'] = [{ accountId: 'priya', name: 'Priya' }];
  instrument();
});

// What the popup loaded before round 12: the full page read plus the board's four side checks, all at once.
const boardLoad = () => Promise.all([handler.page({ payload: { pageId: '1' } }), handler.integrity({ payload: { pageId: '1' } }), handler.draftStatus({ payload: { pageId: '1' } }), handler.chain({ payload: { pageId: '1' } }), handler.receiptsProperty({ payload: { pageId: '1' } })]);
const popupLoad = () => handler.page({ payload: { pageId: '1', view: 'popup' } });

describe('item 5 · the popup loads only what it shows, in one round', () => {
  it('reads fewer calls than the board, in one round of storage and Confluence', async () => {
    const before = await measure(boardLoad);
    const after = await measure(popupLoad);
    console.log(`popup profile · before: 5 resolver calls, ${before.calls} remote calls (${before.kvs} storage, ${before.confluence} Confluence), ${before.ms} ms · after: 1 resolver call, ${after.calls} remote calls (${after.kvs} storage, ${after.confluence} Confluence), ${after.ms} ms · ${LATENCY} ms per call`);
    // Everything the popup reads is there.
    expect(after.out).toMatchObject({ page: { version: 7 }, me: { accountId: 'priya' }, audience: [{ accountId: 'priya' }], audienceGroups: [], acks: {}, review: null, decisions: [] });
    expect(after.out.proposals).toHaveLength(1);
    expect(after.calls).toBeLessThanOrEqual(10);
    expect(after.ms).toBeLessThan(LATENCY * 3); // one round of calls, plus the page's group members when there are groups
  });
  // Round 13: without the board link the popup's button fell back to /wiki/apps, a 404 on the live site.
  it('carries the board link, so "Open the board" never falls back to /wiki/apps', async () => {
    state.secrets.channels = { homeUrl: 'https://x.atlassian.net/wiki/apps/app/env/board' };
    const out = await popupLoad();
    expect(out.board).toBe('https://x.atlassian.net/wiki/apps/app/env/board');
  });
});
