// Free tier: one space when Forge reports an inactive licence; no licence (dev, staging, free listing) or active means no limit.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');

const lim = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }];
const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const propose = (pageId, context) => handler.propose({ payload: { pageId, title: 'Raise the support fee', changes: [change], reviewers: lim, effectiveDate: null }, context });
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const REFUSED = "Policy Approvals is free on one space. This site's licence covers the space of “Fee policy”; ask your admin to subscribe for more.";

beforeEach(() => { reset(); addPage({ id: '1', spaceId: 'S1', title: 'Fee policy' }); addPage({ id: '2', spaceId: 'S2' }); as('nat', 'Natalie'); });

describe('no licence or an active one: no space limit', () => {
  it('no licence object proposes in two spaces', async () => {
    expect((await propose('1', {})).error).toBeUndefined();
    expect((await propose('2', {})).error).toBeUndefined();
    expect((await propose('2', undefined)).error).toBeUndefined();
    expect(state.plain['licence:firstSpace']).toBeUndefined();
  });
  it('an active licence proposes in two spaces', async () => {
    const context = { license: { active: true } };
    expect((await propose('1', context)).error).toBeUndefined();
    expect((await propose('2', context)).error).toBeUndefined();
  });
});

describe('an inactive licence: the first space keeps working, a second is refused', () => {
  const context = { license: { active: false } };
  it('first space proposes and approves; a second space is refused with one line', async () => {
    const { proposal, error } = await propose('1', context);
    expect(error).toBeUndefined();
    expect(state.plain['licence:firstSpace']).toEqual({ spaceId: 'S1', page: 'Fee policy' });
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision, index: 0, verdict: 'ok' }, context });
    expect((await handler.approve({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision }, context })).error).toBeUndefined();
    as('nat', 'Natalie');
    expect(await propose('2', context)).toEqual({ error: REFUSED });
    expect(state.plain['proposals:2']).toBeUndefined();
  });
  it('approving on a second space is refused; reading it still works', async () => {
    const { proposal } = await propose('2', {}); // made while unlicensed checks were off
    await propose('1', context); // S1 becomes the licensed space
    as('lim', 'Lim Wei');
    expect(await handler.approve({ payload: { pageId: '2', proposalId: proposal.id, revision: proposal.revision }, context })).toEqual({ error: REFUSED });
    const board = await handler.page({ payload: { pageId: '2' }, context });
    expect(board.error).toBeUndefined();
    expect(board.proposals.map((p) => p.id)).toEqual([proposal.id]);
  });
});
