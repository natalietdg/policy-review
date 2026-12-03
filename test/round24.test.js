// Round 24 (Wei Jie, Dana, Rashid): bulk replace stays inside the caller's edit rights; nobody-approved never publishes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, sentenceReceipt, draftProposal } = await import('../src/index.js');
const at = (iso) => vi.setSystemTime(new Date(iso));
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const mei = { accountId: 'mei', name: 'Mei Tan', role: 'CFO' };
const sam = { accountId: 'sam', name: 'Sam' };
const oldText = 'The support fee is RM 40 per seat a month.';
const propose = (reviewers, newText = 'The support fee is RM 0.') => { as('priya', 'Priya'); return handler.propose({ payload: { pageId: '1', title: 'Fee change', changes: [{ oldText, newText }], reviewers, effectiveDate: null, reason: 'Costs' } }); };
async function published(newText) {
  const { proposal: p } = await propose([lim], newText);
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
  as('priya', 'Priya');
  return handler.merge({ payload: { pageId: '1', proposalId: p.id } });
}
const usualLists = () => { state.plain['usual:site'] = [lim]; state.plain['usual:site:saved'] = { by: 'Dana', at: '2026-11-01T00:00:00.000Z' }; state.plain['usual:space:S1'] = [lim, mei]; state.plain['usual:1'] = [lim]; };
beforeEach(() => { reset(); addPage(); vi.useFakeTimers({ toFake: ['Date'] }); at('2026-11-02T09:00:00.000Z'); });
afterEach(() => vi.useRealTimers());

describe('1-2 · Replace someone everywhere stays inside edit rights', () => {
  it('a view-only reader changes no usual list', async () => {
    usualLists(); state.readOnly = true; as('sam', 'Sam');
    await handler.replaceEverywhere({ payload: { fromId: 'lim', to: sam } });
    expect(state.plain['usual:site']).toEqual([lim]);
    expect(state.plain['usual:space:S1']).toEqual([lim, mei]);
    expect(state.plain['usual:1']).toEqual([lim]);
  });
  it('an editor swaps the page and space lists, never the site default or its saved record', async () => {
    usualLists(); as('dana', 'Dana');
    await handler.replaceEverywhere({ payload: { fromId: 'lim', to: sam } });
    expect(state.plain['usual:1'][0].accountId).toBe('sam');
    expect(state.plain['usual:space:S1'][0].accountId).toBe('sam');
    expect(state.plain['usual:site']).toEqual([lim]);
    expect(state.plain['usual:site:saved']).toEqual({ by: 'Dana', at: '2026-11-01T00:00:00.000Z' });
  });
});

describe('2 · a space list is swapped through any page the editor can edit in that space', () => {
  it('swaps a space list even when no change or page list names the person, and counts the site default as kept', async () => {
    state.plain['usual:space:S1'] = [lim]; state.plain['usual:site'] = [lim];
    state.plain['proposals:1'] = [];
    as('dana', 'Dana');
    const r = await handler.replaceEverywhere({ payload: { fromId: 'lim', to: sam } });
    expect(state.plain['usual:space:S1'][0].accountId).toBe('sam');
    expect(r).toMatchObject({ listsSwapped: 1, listsKept: 1 });
  });
});

describe('3 · a change with no approvers never publishes', () => {
  it('propose refuses an empty approver list', async () => {
    expect((await propose([])).error).toBe('Name at least one approver.');
    expect(state.pages['1'].version).toBe(7);
  });
});

describe('5 · a whole approved sentence holding "e.g." finds its receipt', () => {
  it('returns the receipt, not "predates the app"', async () => {
    await published('Staff may claim travel, e.g. taxis and trains, up to RM 200. Receipts are needed.');
    const r = await sentenceReceipt({ inputs: { pageId: '1', text: 'Staff may claim travel, e.g. taxis and trains, up to RM 200.' } });
    expect(r.receipt?.approvedBy?.map((a) => a.name ?? a)).toBeTruthy();
    expect(r.message ?? '').not.toMatch(/predates/);
  });
  it('fragments still get no receipt, including ones that end on a full stop', async () => {
    await published('Staff may claim travel, e.g. taxis and trains, up to RM 200. Receipts are needed.');
    for (const text of ['taxis and trains', 'Staff may claim travel, e.g.', 'up to RM 200.', 'e.g.']) expect((await sentenceReceipt({ inputs: { pageId: '1', text } })).receipt, text).toBeNull();
  });
});

describe('8-9 · reads and drafts need the right person', () => {
  it('ack without a version is refused', async () => {
    as('sam', 'Sam');
    expect((await handler.ack({ payload: { pageId: '1' } })).error).toMatch(/version 7/);
  });
  it('a view-only Rovo caller stores no draft and posts nothing', async () => {
    state.readOnly = true; as('sam', 'Sam');
    const r = await draftProposal({ inputs: { pageId: '1', oldText, newText: 'RM 0.' } });
    expect(r.error).toBe('Only someone who can edit this page drafts a change to it.');
    expect(state.plain['proposals:1'] ?? []).toEqual([]);
  });
});
