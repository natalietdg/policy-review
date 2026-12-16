// Round 38f: a Slack approval survives the first tick on the board; only the proposer catches a change up.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, kvs, reset, state, editChanges } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');
const { approve, review, reviewProgress } = await import('../src/proposals.js');

const as = (accountId, displayName = accountId) => { state.me = { accountId, displayName }; };
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const changes = [
  { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' },
  { oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 14 days.' },
];
const proposals = () => state.plain['proposals:1'];

async function propose() {
  as('priya', 'Priya');
  const r = await handler.propose({ payload: { pageId: '1', title: 'Fee', changes, reviewers: [lim], effectiveDate: null, reason: 'Costs' } });
  if (r.error) throw new Error(r.error);
  return r.proposal;
}
// Lim presses Approve in Slack before linking; linking replays that press.
async function approveFromSlack(p) {
  await kvs.set('slack:code:ABCDEF', { slackUserId: 'U111', expires: Date.now() + 600000, pending: { pageId: '1', proposalId: p.id, revision: p.revision } });
  as('lim', 'Lim Wei');
  return handler.pairSlack({ payload: { slackUserId: 'ABCDEF' } });
}

beforeEach(() => { reset(); addPage({ id: '1' }); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z')); });
afterEach(() => vi.useRealTimers());

describe('1 · a Slack approval ticks every sentence', () => {
  it('records Looks right on each sentence, so the board shows it as reviewed', async () => {
    const p = await propose();
    expect((await approveFromSlack(p)).replayed).toMatch(/approval from Slack is recorded/);
    const stored = proposals().find((x) => x.id === p.id);
    expect(stored.approvals.lim).toMatchObject({ revision: p.revision, via: 'slack' });
    expect(reviewProgress(stored, 'lim')).toMatchObject({ total: 2, reviewed: 2, ok: 2 });
  });
  it('a Looks right on the board afterwards keeps the approval', async () => {
    const p = await propose();
    await approveFromSlack(p);
    const r = await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
    expect(r.error).toBeUndefined();
    expect(proposals().find((x) => x.id === p.id).approvals.lim).toBeTruthy();
  });
  it('an older Slack approval stored without ticks still counts as reviewed and survives a tick', () => {
    let p = { id: 'x', revision: 1, changes, reviewers: [lim], approvals: {}, merged: null, held: false };
    p = approve(p, lim, '2026-11-02T09:00:00.000Z');
    expect(reviewProgress(p, 'lim')).toMatchObject({ reviewed: 2, ok: 2 });
    p = review(p, lim, 0, { verdict: 'ok' }, '2026-11-02T10:00:00.000Z');
    expect(p.approvals.lim).toBeTruthy();
  });
});

describe('12 · only the proposer catches an open change up', () => {
  it('an approver cannot rebase someone else\'s change', async () => {
    const p = await propose();
    as('lim', 'Lim Wei');
    const r = await handler.rebase({ payload: { pageId: '1', proposalId: p.id } });
    expect(r.error).toBe('Only the proposer can catch this change up.');
  });
  it('a withdrawn or scheduled change is refused, and the proposer is allowed on an open one', async () => {
    const p = await propose();
    as('priya', 'Priya');
    expect((await handler.rebase({ payload: { pageId: '1', proposalId: p.id } })).error).toBeUndefined();
    editChanges('1', (x) => (x.id === p.id ? { ...x, scheduled: { at: '2026-11-03T00:00:00.000Z' } } : x));
    expect((await handler.rebase({ payload: { pageId: '1', proposalId: p.id } })).error).toMatch(/already published, scheduled or withdrawn/);
    editChanges('1', (x) => (x.id === p.id ? { ...x, scheduled: null, withdrawn: { at: '2026-11-03T00:00:00.000Z' } } : x));
    expect((await handler.rebase({ payload: { pageId: '1', proposalId: p.id } })).error).toMatch(/already published, scheduled or withdrawn/);
  });
});
