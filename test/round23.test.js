// Round 23 (Wei Jie, Rashid): the app publishes as itself on the effective date, so it checks edit rights itself.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, publishDue } = await import('../src/index.js');
const at = (iso) => vi.setSystemTime(new Date(iso));
const change = [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 0.' }];
beforeEach(() => { reset(); addPage(); vi.useFakeTimers({ toFake: ['Date'] }); at('2026-11-02T09:00:00.000Z'); });
afterEach(() => vi.useRealTimers());

describe('round 23 · only an editor gets a page rewritten', () => {
  it('a view-only reader can neither propose nor publish', async () => {
    state.readOnly = true;
    state.me = { accountId: 'sam', displayName: 'Sam' };
    const r = await handler.propose({ payload: { pageId: '1', title: 'x', changes: change, reviewers: [{ accountId: 'sam', name: 'Sam', role: 'Self' }], effectiveDate: '2026-11-03' } });
    expect(r.error).toBe('Only someone who can edit this page proposes a change to it.');
  });
  it('a scheduled publish does not run for someone who lost edit rights before the date', async () => {
    const r = await handler.propose({ payload: { pageId: '1', title: 'x', changes: change, reviewers: [{ accountId: 'dana', name: 'Dana', role: 'HR' }], effectiveDate: '2026-11-03' } });
    state.me = { accountId: 'dana', displayName: 'Dana' };
    await handler.review({ payload: { pageId: '1', proposalId: r.proposal.id, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: r.proposal.id } });
    state.me = { accountId: 'priya', displayName: 'Priya' };
    const m = await handler.merge({ payload: { pageId: '1', proposalId: r.proposal.id } });
    expect(m.proposal.scheduled.byId).toBe('priya');
    state.cannotEdit = ['priya'];
    const before = state.pages['1'].version;
    at('2026-11-03T09:00:00.000Z'); await publishDue();
    expect(state.pages['1'].version).toBe(before);
    expect(JSON.stringify(state.comments.at(-1))).toMatch(/can no longer edit this page/);
  });
});
