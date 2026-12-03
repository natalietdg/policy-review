// Round 26 regression: the hourly publish survives an unreadable or busy page; a busy read is never called "no access";
// the proposer cannot approve their own change while standing in for its approver.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => {
  const m = await import('./forge-fake.js');
  const inner = m.apiModule.default.asUser();
  // globalThis.failConfluence(path, init) returns a failed response to inject, or null to pass through.
  const client = { requestConfluence: async (p, i) => (globalThis.failConfluence?.(String(p), i)) ?? inner.requestConfluence(p, i), requestJira: inner.requestJira };
  return { ...m.apiModule, default: { ...m.apiModule.default, asUser: () => client, asApp: () => client } };
});
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, publishDue, sentenceReceipt } = await import('../src/index.js');

const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const failed = (status) => ({ ok: false, status, json: async () => ({}), text: async () => '' });
const OLD = 'The support fee is RM 40 per seat a month.';

async function approvedOn(pageId, effectiveDate) {
  as('priya', 'Priya');
  const { proposal: p } = await handler.propose({ payload: { pageId, title: 'Fee', changes: [{ oldText: OLD, newText: 'The support fee is RM 60 per seat a month.' }], reviewers: [lim], effectiveDate, reason: 'Costs' } });
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId, proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId, proposalId: p.id, revision: p.revision } });
  as('priya', 'Priya');
  return (await handler.merge({ payload: { pageId, proposalId: p.id } })).proposal;
}

beforeEach(() => { reset(); globalThis.failConfluence = null; vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z')); });
afterEach(() => { vi.useRealTimers(); globalThis.failConfluence = null; });

describe('H1 · a page the app can no longer read does not block the queue', () => {
  it('page 1 trashed: page 2 still publishes, page 1 is stopped with a reason', async () => {
    addPage({ id: '1' }); addPage({ id: '2', title: 'Other' });
    await approvedOn('1', '2026-11-10');
    await approvedOn('2', '2026-11-10');
    delete state.pages['1'];
    vi.setSystemTime(new Date('2026-11-10T09:00:00.000Z'));
    await publishDue();
    expect(state.pages['2'].version).toBe(8);
    expect(state.plain['proposals:1'][0].scheduled.error).toMatch(/can no longer read the page/);
    expect(state.plain['scheduled:merges']).toEqual([]);
  });
  it('a busy read (429) keeps the change queued for the next hour', async () => {
    addPage({ id: '1' });
    await approvedOn('1', '2026-11-10');
    vi.setSystemTime(new Date('2026-11-10T09:00:00.000Z'));
    globalThis.failConfluence = (p, i) => (!i?.method && /^\/wiki\/api\/v2\/pages\/1\?/.test(p) ? failed(429) : null);
    await publishDue();
    expect(state.plain['scheduled:merges']).toHaveLength(1);
    expect(state.plain['proposals:1'][0].scheduled.error).toBeUndefined();
  });
});

describe('H4 · a one-off 503 on the effective date is retried, not stopped', () => {
  it('PUT 503 once, then the next hour publishes', async () => {
    addPage({ id: '1' });
    await approvedOn('1', '2026-11-10');
    vi.setSystemTime(new Date('2026-11-10T09:00:00.000Z'));
    globalThis.failConfluence = (p, i) => (i?.method === 'PUT' && /^\/wiki\/api\/v2\/pages\/1$/.test(p) ? failed(503) : null);
    await publishDue();
    expect(state.plain['scheduled:merges']).toHaveLength(1);
    globalThis.failConfluence = null;
    vi.setSystemTime(new Date('2026-11-10T10:00:00.000Z'));
    await publishDue();
    expect(state.pages['1'].version).toBe(8);
    expect(state.plain['scheduled:merges']).toEqual([]);
  });
});

describe('H3 · busy is not "no access"', () => {
  it('the board counts a 429 page instead of dropping it silently; Rovo says Confluence is busy on 503', async () => {
    addPage({ id: '1' }); addPage({ id: '2', title: 'Other' });
    await approvedOn('1', null); await approvedOn('2', null);
    as('priya', 'Priya');
    globalThis.failConfluence = (p) => (/^\/wiki\/api\/v2\/pages\/2\?body-format=storage$/.test(p) ? failed(429) : null);
    const board = await handler.pages({});
    expect(board.busyPages).toBe(1);
    globalThis.failConfluence = (p) => (/^\/wiki\/api\/v2\/pages\/1\?/.test(p) ? failed(503) : null);
    const r = await sentenceReceipt({ inputs: { pageId: '1', text: 'The support fee is RM 60 per seat a month.' } });
    expect(r.error).toMatch(/did not answer in time/);
    globalThis.failConfluence = (p) => (/^\/wiki\/api\/v2\/pages\/1\?/.test(p) ? failed(404) : null);
    expect((await sentenceReceipt({ inputs: { pageId: '1', text: 'x' } })).error).toBe('You cannot view that page.');
  });
});

describe('H2 · the proposer cannot approve as the delegate of the only approver', () => {
  it('Lim delegates to Priya; Priya proposes naming Lim; her approval is refused', async () => {
    addPage({ id: '1' });
    as('lim', 'Lim Wei');
    await handler.delegate({ payload: { to: { accountId: 'priya', name: 'Priya' }, until: '2026-12-31' } });
    as('priya', 'Priya');
    const { proposal: p } = await handler.propose({ payload: { pageId: '1', title: 'Fee', changes: [{ oldText: OLD, newText: 'The support fee is RM 400 per seat a month.' }], reviewers: [lim], effectiveDate: null, reason: 'x' } });
    await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
    const a = await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
    expect(a.error).toMatch(/cannot approve it for the person you stand in for/);
  });
});
