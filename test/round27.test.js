// Round 27 regression: a written page is always recorded as published; a refusal that never clears stops after a day;
// changes on one page publish in order; a wrong intent line never uses up the signing code; only people on a change remind.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { addPage, kvs, reset, state } from './forge-fake.js';
import { totp, base32Encode } from '../src/signing.js';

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
const proposeTo = async (pageId, effectiveDate, newText = 'The support fee is RM 60 per seat a month.') => {
  as('priya', 'Priya');
  return (await handler.propose({ payload: { pageId, title: 'Fee', changes: [{ oldText: OLD, newText }], reviewers: [lim], effectiveDate, reason: 'Costs' } })).proposal;
};
async function approvedOn(pageId, effectiveDate) {
  const p = await proposeTo(pageId, effectiveDate);
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId, proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId, proposalId: p.id, revision: p.revision } });
  as('priya', 'Priya');
  return handler.merge({ payload: { pageId, proposalId: p.id } });
}
const realSet = kvs.set;
const failOnce = (key) => { let once = true; kvs.set = async (k, v, o) => { if (k === key && once) { once = false; throw new Error('kvs 500'); } return realSet(k, v, o); }; };

beforeEach(() => { reset(); globalThis.failConfluence = null; kvs.set = realSet; vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z')); });
afterEach(() => { vi.useRealTimers(); globalThis.failConfluence = null; kvs.set = realSet; });

describe('a step failing after the page is written', () => {
  it('Publish: the change is recorded as published', async () => {
    addPage({ id: '1' });
    failOnce('receipts:1');
    const r = await approvedOn('1', null);
    expect(r.error).toBeUndefined();
    expect(state.pages['1'].version).toBe(8);
    expect(state.plain['proposals:1'][0].merged?.version).toBe(8);
  });
  it('hourly: page 1 is recorded as published and page 2 still publishes', async () => {
    addPage({ id: '1' }); addPage({ id: '2', title: 'Other' });
    await approvedOn('1', '2026-11-10'); await approvedOn('2', '2026-11-10');
    vi.setSystemTime(new Date('2026-11-10T09:00:00.000Z'));
    failOnce('receipts:1');
    await publishDue();
    expect(state.plain['proposals:1'][0].merged?.version).toBe(8);
    expect(state.pages['2'].version).toBe(8);
    expect(state.plain['scheduled:merges']).toEqual([]);
  });
});

describe('a refusal that never clears', () => {
  it('stops after a day with a reason, instead of waiting forever', async () => {
    addPage({ id: '1' });
    await approvedOn('1', '2026-11-10');
    globalThis.failConfluence = (p, i) => (i?.method === 'PUT' ? failed(409) : null);
    for (const h of [0, 1]) { vi.setSystemTime(new Date(Date.parse('2026-11-10T09:00:00.000Z') + h * 3600000)); await publishDue(); }
    expect(state.plain['scheduled:merges']).toHaveLength(1); // still trying within the day
    vi.setSystemTime(new Date(Date.parse('2026-11-10T09:00:00.000Z') + 25 * 3600000));
    await publishDue();
    expect(state.plain['proposals:1'][0].scheduled.error).toMatch(/kept refusing for a day/);
    expect(state.plain['scheduled:merges']).toEqual([]);
  });
});

describe('a signing code and a wrong intent line', () => {
  it('the code still works once the line is right', async () => {
    addPage({ id: '1' });
    const p = await proposeTo('1', null);
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
    const secret = base32Encode(new Uint8Array(20).fill(7));
    state.plain['signingOn:space:S1'] = true; state.plain['signingSetup:lim'] = { at: '2026-01-01', expires: '2099-01-01' }; state.secrets['signing:lim'] = { secret };
    const code = await totp(secret, Date.now(), (k, m) => new Uint8Array(createHmac('sha1', Buffer.from(k)).update(Buffer.from(m)).digest()));
    expect((await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, code, intent: 'I approve this wording as legal' } })).error).toMatch(/State/);
    expect((await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, code, intent: 'I approve this wording as Legal' } })).error).toBeUndefined();
  });
});

describe('remind', () => {
  it('is refused for someone not on the change', async () => {
    addPage({ id: '1' });
    const p = await proposeTo('1', null);
    vi.setSystemTime(new Date('2026-11-09T09:00:00.000Z'));
    as('ana', 'Ana'); state.readOnly = true; // round 28: a page editor may chase, so Ana only reads the page
    expect((await handler.remind({ payload: { pageId: '1', proposalId: p.id } })).error).toMatch(/Only the proposer, an approver or a page editor/);
  });
});
