// Round 28 regression: a page written but not recorded is recorded on the next try, never written twice; a stand-in
// proposer can't tick sentences; a page editor reminds; a stopped publish mentions its scheduler on the page.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, kvs, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => {
  const m = await import('./forge-fake.js');
  const inner = m.apiModule.default.asUser();
  const client = { requestConfluence: async (p, i) => (globalThis.failConfluence?.(String(p), i)) ?? inner.requestConfluence(p, i), requestJira: inner.requestJira };
  return { ...m.apiModule, default: { ...m.apiModule.default, asUser: () => client, asApp: () => client } };
});
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, publishDue } = await import('../src/index.js');

const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const failed = (status) => ({ ok: false, status, json: async () => ({}), text: async () => '' });
const OLD = 'The support fee is RM 40 per seat a month.';
const ADDED = 'Purchase orders are required above RM 5,000.';
const realSet = kvs.set;
const failOnce = (key) => { let once = true; kvs.set = async (k, v, o) => { if (k.startsWith(key) && once) { once = false; throw new Error('kvs 500'); } return realSet(k, v, o); }; };
const count = (s, sub) => s.split(sub).length - 1;

async function approvedOn(pageId, effectiveDate, changes = [{ oldText: OLD, newText: 'The support fee is RM 60 per seat a month.' }]) {
  as('priya', 'Priya');
  const p = (await handler.propose({ payload: { pageId, title: 'Fee', changes, reviewers: [lim], effectiveDate, reason: 'Costs' } })).proposal;
  as('lim', 'Lim Wei');
  for (let index = 0; index < changes.length; index += 1) await handler.review({ payload: { pageId, proposalId: p.id, revision: p.revision, index, verdict: 'ok' } });
  await handler.approve({ payload: { pageId, proposalId: p.id, revision: p.revision } });
  as('priya', 'Priya');
  return p;
}

beforeEach(() => { reset(); globalThis.failConfluence = null; kvs.set = realSet; vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z')); });
afterEach(() => { vi.useRealTimers(); globalThis.failConfluence = null; kvs.set = realSet; });

describe('the change list fails to save after the page is written', () => {
  it('hourly: the next hour records it as published, and a replaced sentence is not called missing', async () => {
    addPage({ id: '1' });
    const p = await approvedOn('1', '2026-11-10');
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    vi.setSystemTime(new Date('2026-11-10T09:00:00.000Z'));
    failOnce('proposal:1:');
    await publishDue();
    vi.setSystemTime(new Date('2026-11-10T10:00:00.000Z'));
    await publishDue();
    expect(state.pages['1'].version).toBe(8);
    expect(state.plain['proposals:1'][0].merged?.version).toBe(8);
    expect(state.plain['proposals:1'][0].scheduled?.error).toBeUndefined();
  });
  it('Publish pressed again: an added sentence is on the page once, with one receipt', async () => {
    addPage({ id: '1' });
    const p = await approvedOn('1', null, [{ oldText: '', newText: ADDED, after: OLD }]);
    failOnce('proposal:1:');
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } }).catch(() => {});
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    expect(state.pages['1'].version).toBe(8);
    expect(count(state.pages['1'].storage, ADDED)).toBe(1);
    expect(state.plain['receipts:1'].filter((r) => r.proposalId === p.id)).toHaveLength(1);
  });
});

describe('the proposer standing in for the only approver', () => {
  it('cannot tick sentences for them', async () => {
    addPage({ id: '1' });
    as('priya', 'Priya');
    const p = (await handler.propose({ payload: { pageId: '1', title: 'Fee', changes: [{ oldText: OLD, newText: 'The support fee is RM 60 per seat a month.' }], reviewers: [lim], effectiveDate: null, reason: 'Costs' } })).proposal;
    state.plain['delegate:lim'] = { accountId: 'priya', name: 'Priya', until: null };
    const r = await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
    expect(r.error).toMatch(/stand in for/);
  });
});

describe('remind', () => {
  it('a page editor who is not on the change can chase it', async () => {
    addPage({ id: '1' });
    as('priya', 'Priya');
    const p = (await handler.propose({ payload: { pageId: '1', title: 'Fee', changes: [{ oldText: OLD, newText: 'The support fee is RM 60 per seat a month.' }], reviewers: [lim], effectiveDate: null, reason: 'Costs' } })).proposal;
    vi.setSystemTime(new Date('2026-11-09T09:00:00.000Z'));
    as('dana', 'Dana');
    expect((await handler.remind({ payload: { pageId: '1', proposalId: p.id } })).error).toBeUndefined();
  });
});

describe('a publish stopped after a day of refusals', () => {
  it('mentions the person who scheduled it on the page', async () => {
    addPage({ id: '1' });
    await approvedOn('1', '2026-11-10');
    await handler.merge({ payload: { pageId: '1', proposalId: state.plain['proposals:1'][0].id } });
    globalThis.failConfluence = (p, i) => (i?.method === 'PUT' ? failed(503) : null);
    for (const h of [0, 1, 25]) { vi.setSystemTime(new Date(Date.parse('2026-11-10T09:00:00.000Z') + h * 3600000)); await publishDue(); }
    expect(state.plain['proposals:1'][0].scheduled.error).toMatch(/kept refusing for a day/);
    expect(state.comments.map((c) => JSON.stringify(c)).some((c) => /did not run/.test(c) && /priya/.test(c))).toBe(true);
  });
});

describe('round 29: the published marker', () => {
  it('two changes made at once never pass for each other', async () => {
    addPage({ id: '1' });
    as('priya', 'Priya');
    const make = (newText) => handler.propose({ payload: { pageId: '1', title: 'Fee', changes: [{ oldText: '', newText, after: OLD }], reviewers: [lim], effectiveDate: null, reason: 'Costs' } });
    const [a, b] = (await Promise.all([make('Refunds take 14 days.'), make(ADDED)])).map((r) => r.proposal);
    for (const p of [a, b]) {
      as('lim', 'Lim Wei');
      await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
      await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
    }
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: a.id } });
    await handler.merge({ payload: { pageId: '1', proposalId: b.id } });
    const merged = state.plain['proposals:1'].filter((p) => p.merged);
    for (const p of merged) expect(state.pages['1'].storage).toContain(p.changes[0].newText);
  });
  it('a lost record found after someone else edited the page is not written again', async () => {
    addPage({ id: '1' });
    const p = await approvedOn('1', null, [{ oldText: '', newText: ADDED, after: OLD }]);
    failOnce('proposal:1:');
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } }).catch(() => {});
    const page = state.pages['1'];
    page.version += 1; page.message = 'typo fix'; page.storage += '<p>Footnote.</p>'; page.bodies[page.version] = page.storage;
    state.versions['1'].unshift({ number: page.version, message: page.message });
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    expect(count(state.pages['1'].storage, ADDED)).toBe(1);
    expect(state.plain['proposals:1'][0].merged?.version).toBe(8);
  });
});
