// Round 15 · D1: a reverse pull request. Revert opens a proposal back to the previous wording, through approvers.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');
const { inForce } = await import('../src/proposals.js');

const reviewers = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }];
const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
async function mergedChange() {
  as('priya', 'Priya');
  const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers, effectiveDate: null, reason: 'Costs rose' } });
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId: '1', proposalId: proposal.id, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId: '1', proposalId: proposal.id } });
  as('priya', 'Priya');
  await handler.merge({ payload: { pageId: '1', proposalId: proposal.id } });
  return proposal;
}
const revert = (proposalId, reason = 'Breaks the accrual rule') => handler.propose({ payload: { pageId: '1', reverts: { proposalId }, reason, reviewers, changes: [], title: '' } });

beforeEach(() => { reset(); addPage(); });

describe('D1 · Revert is a reverse proposal', () => {
  it('proposes the previous wording, names what it reverts, and waits on approvers', async () => {
    const original = await mergedChange();
    const before = inForce(state.plain['proposals:1']).version;
    as('dana', 'Dana Ong');
    const { proposal, error } = await revert(original.id);
    expect(error).toBeUndefined();
    expect(proposal.changes).toEqual([{ oldText: change.newText, newText: change.oldText }]);
    expect(proposal.reverts).toEqual({ proposalId: original.id, version: before, title: 'Raise the support fee' });
    expect(proposal.title).toBe('Revert “Raise the support fee”');
    expect(proposal.merged).toBeFalsy();
  });
  it('needs a reason', async () => {
    const original = await mergedChange();
    as('dana', 'Dana Ong');
    expect((await revert(original.id, '  ')).error).toBe('Say why this version is being reverted.');
  });
  it('only reverts the version in force', async () => {
    const original = await mergedChange();
    state.pages['1'].version += 1; // someone published another version since
    as('dana', 'Dana Ong');
    expect((await revert(original.id)).error).toMatch(/^Only the version in force can be reverted/);
  });
});

// Round 15 personas: a removed sentence came back at the end of the page, and a repeated sentence was refused.
describe('D1 · a revert restores the page as it was', () => {
  const removeAndMerge = async (removed) => {
    as('priya', 'Priya');
    const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Drop a sentence', changes: [{ oldText: removed, newText: '' }], reviewers, effectiveDate: null, reason: 'Tidy' } });
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: proposal.id, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: proposal.id } });
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: proposal.id } });
    return proposal;
  };
  const publishRevert = async (id) => {
    as('dana', 'Dana Ong');
    const { proposal, error } = await revert(id);
    expect(error).toBeUndefined();
    as('lim', 'Lim Wei');
    for (let i = 0; i < proposal.changes.length; i++) await handler.review({ payload: { pageId: '1', proposalId: proposal.id, index: i, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: proposal.id } });
    as('dana', 'Dana Ong');
    const merged = await handler.merge({ payload: { pageId: '1', proposalId: proposal.id } });
    expect(merged.error).toBeUndefined();
  };
  it('puts a removed middle sentence back where it was', async () => {
    reset(); addPage({ storage: '<p>One.</p><p>Two.</p><p>Three.</p>' });
    await publishRevert((await removeAndMerge('Two.')).id);
    expect(state.pages['1'].storage).toBe('<p>One.</p><p>Two.</p><p>Three.</p>');
  });
  it('puts a removed first sentence back at the top', async () => {
    reset(); addPage({ storage: '<p>One.</p><p>Two.</p>' });
    await publishRevert((await removeAndMerge('One.')).id);
    expect(state.pages['1'].storage).toBe('<p>One.</p><p>Two.</p>');
  });
  it('restores one of two identical sentences without refusing', async () => {
    reset(); addPage({ storage: '<p>Same.</p><p>Middle.</p><p>Same.</p>' });
    as('priya', 'Priya');
    const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Change the second', changes: [{ oldText: 'Same.', newText: 'Different.', occurrence: 1 }], reviewers, effectiveDate: null, reason: 'x' } });
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: proposal.id, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: proposal.id } });
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: proposal.id } });
    expect(state.pages['1'].storage).toBe('<p>Same.</p><p>Middle.</p><p>Different.</p>');
    await publishRevert(proposal.id);
    expect(state.pages['1'].storage).toBe('<p>Same.</p><p>Middle.</p><p>Same.</p>');
  });
});

describe('D1 · the record links the revert to what it undid', () => {
  it('the receipt and the quarterly pack say which version was reverted', async () => {
    const { receiptsFor } = await import('../src/proposals.js');
    const { evidencePack } = await import('../src/evidence.js');
    const p = { id: '1-2', title: 'Revert “Raise the support fee”', author: 'Dana Ong', authorId: 'dana', revision: 1, reviewers, approvals: { lim: { revision: 1, at: '2026-11-26T09:00:00.000Z', name: 'Lim Wei' } }, objections: {}, changes: [{ oldText: change.newText, newText: change.oldText }], reverts: { proposalId: '1-1', version: 8, title: 'Raise the support fee' }, effectiveDate: null };
    const receipts = receiptsFor(p, { version: 9, at: '2026-11-26T10:00:00.000Z', by: 'Dana Ong', byId: 'dana' });
    expect(receipts[0].reverts).toEqual({ proposalId: '1-1', version: 8, title: 'Raise the support fee' });
    const pack = evidencePack({ quarter: { label: 'Q4 2026', from: '2026-10-01', to: '2026-12-31' }, generatedAt: '2026-11-26T11:00:00.000Z', pages: [{ title: 'Fees', receipts, proposals: [] }] });
    expect(pack.rows[0][5]).toContain('reverts version 8 “Raise the support fee”');
  });
});

// Round 15 personas: a reminder whose page comment failed was still recorded as sent, so it never retried.
describe('a failed reminder is not recorded as sent', () => {
  it('keeps the change unreminded and says so; the next try posts', async () => {
    as('priya', 'Priya');
    const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers, effectiveDate: null, reason: 'Costs rose' } });
    state.commentsFail = true;
    const failed = await handler.remind({ payload: { pageId: '1', proposalId: proposal.id } });
    expect(failed.error).toMatch(/could not be posted/);
    expect(state.plain['proposals:1'].find((p) => p.id === proposal.id).remindedAt).toBeUndefined();
    state.commentsFail = false;
    const sent = await handler.remind({ payload: { pageId: '1', proposalId: proposal.id } });
    expect(sent.error).toBeUndefined();
    expect(sent.proposal.remindedAt).toBeTruthy();
  });
});
