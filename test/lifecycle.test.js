// The attention budget over one policy's whole life: 3 approvers, 40 Must read readers, scheduled, published,
// reminded and closed. Only people who must act are mentioned, once per thing they must do.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, commentsOn, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, publishDue } = await import('../src/index.js');

const approvers = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }, { accountId: 'dana', name: 'Dana Ong', role: 'HR' }, { accountId: 'mei', name: 'Mei Tan', role: 'CFO' }];
const readers = Array.from({ length: 40 }, (_, i) => ({ accountId: `r${i}`, name: `Reader ${i}` }));
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const at = (iso) => vi.setSystemTime(new Date(iso));
const mentionsOf = (id) => commentsOn('1').filter((c) => c.split(/\s+/).includes(`@${id}`)).length;

beforeEach(() => { reset(); addPage(); vi.useFakeTimers({ toFake: ['Date'] }); });
afterEach(() => vi.useRealTimers());

describe('a 3-approver, 40-reader policy from proposal to closed Must read', () => {
  it('costs about 7 comments, and 1 action mention per approver', async () => {
    at('2026-11-02T09:00:00.000Z');
    state.plain.audiencePages = ['1'];
    state.plain['audience:1'] = readers;
    state.plain['review:1'] = { dueDate: '2026-11-14', by: 'Priya', byId: 'priya' };
    as('priya', 'Priya');
    const { proposal: p } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' }], reviewers: approvers, effectiveDate: '2026-11-12' } });
    for (const a of approvers) {
      as(a.accountId, a.name);
      await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
      await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
    }
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    // The hourly job on the effective date publishes; readers are told; the due date is two days out.
    at('2026-11-12T09:00:00.000Z'); await publishDue();
    state.versions['1'] = [{ number: 8, createdAt: '2026-11-12T09:00:00.000Z' }];
    // 30 of 40 read before the due date.
    state.plain['acks:1'] = Object.fromEntries(readers.slice(0, 30).map((r) => [r.accountId, { name: r.name, version: 8, at: '2026-11-13T09:00:00.000Z', history: [] }]));
    for (const day of ['2026-11-14T09:00:00.000Z', '2026-11-15T09:00:00.000Z', '2026-11-21T09:00:00.000Z', '2026-11-22T09:00:00.000Z']) { at(day); await publishDue(); }
    const total = commentsOn('1').length;
    const perApprover = approvers.map((a) => mentionsOf(a.accountId));
    console.log(`lifecycle: ${total} comments · approver mentions ${perApprover.join(', ')} · proposer mentions ${mentionsOf('priya')} · reader r35 mentions ${mentionsOf('r35')}`);
    expect(total).toBeLessThanOrEqual(7);
    expect(perApprover).toEqual([1, 1, 1]);
  });
});
