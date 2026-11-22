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
const popupLoad = () => handler.page({ payload: { pageId: '1', view: 'popup' }, context: { accountId: 'priya' } }); // Forge passes the viewer's id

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
  // Round 13 · item 1: cold open took 8.4 s live. Must read groups fanned out into every member page, after a storage hop.
  it('asks Confluence once whether the viewer is in a Must read group, however many groups and members', async () => {
    state.plain['audienceGroups:1'] = [{ id: 'g1', name: 'Sales' }, { id: 'g2', name: 'Finance' }];
    const people = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ accountId: `u${from + i}`, displayName: `U${from + i}` }));
    const members = { g1: people(250), g2: [...people(9, 300), { accountId: 'priya', displayName: 'Priya' }] };
    const routes = [];
    const fake = client.requestConfluence;
    client.requestConfluence = async (path, init) => {
      const p = String(path); routes.push(p.replace(/\?.*/, ''));
      let m;
      if ((m = /\/group\/(\w+)\/membersByGroupId\?limit=200&start=(\d+)/.exec(p))) { calls.confluence++; await hold(); const page = members[m[1]].slice(+m[2], +m[2] + 200); return { ok: true, status: 200, json: async () => ({ results: page, size: page.length }) }; }
      if (/\/user\/memberof\?accountId=priya/.test(p)) { calls.confluence++; await hold(); return { ok: true, status: 200, json: async () => ({ results: [{ type: 'group', id: 'g2', name: 'Finance' }], size: 1 }) }; }
      return fake(path, init);
    };
    const { out, ...counts } = await measure(() => handler.page({ payload: { pageId: '1', view: 'popup' }, context: { accountId: 'priya' } }));
    console.log(`popup with 2 Must read groups (250 and 10 members) · ${counts.calls} remote calls (${counts.kvs} storage, ${counts.confluence} Confluence), ${counts.ms} ms · ${LATENCY} ms per call`);
    // The viewer is still found in Finance, so the popup still offers the read button.
    expect(out.audienceGroups.find((g) => g.id === 'g2').members.map((u) => u.accountId)).toContain('priya');
    expect(out.audienceGroups.find((g) => g.id === 'g1').members).toEqual([]);
    expect(routes.filter((r) => r.includes('membersByGroupId'))).toEqual([]);
    expect(routes.filter((r) => r.includes('user/current'))).toEqual([]); // the viewer's id comes with the call
    expect(counts.confluence).toBeLessThanOrEqual(3); // page, decisions, memberof
    expect(counts.ms).toBeLessThan(LATENCY * 3);
  });
  // Round 13: without the board link the popup's button fell back to /wiki/apps, a 404 on the live site.
  it('carries the board link, so "Open the board" never falls back to /wiki/apps', async () => {
    state.secrets.channels = { homeUrl: 'https://x.atlassian.net/wiki/apps/app/env/board' };
    const out = await popupLoad();
    expect(out.board).toBe('https://x.atlassian.net/wiki/apps/app/env/board');
  });
});
