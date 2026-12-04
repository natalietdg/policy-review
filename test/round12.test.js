// Round 12 · live findings on the development site, 2026-11-21. Each test failed before its fix.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');
const P = await import('../src/proposals.js');

beforeEach(() => { reset(); });

// The live Expense policy change, 21 Nov: titled for RM 60, its sentences reworded to hours.
const live = () => ({
  id: '294942-6', pageId: '294942', title: 'Raise the meal allowance to RM 60', reason: 'Meal prices rose; RM 40 no longer covers a working lunch.',
  author: 'Natalie', authorId: 'nat', revision: 2, createdAt: '2026-11-14T03:44:00.000Z', revisedAt: '2026-11-21T02:00:00.000Z',
  reviewers: [{ accountId: 'nat', name: 'Natalie', role: 'HR' }], approvals: {}, objections: {},
  changes: [
    { oldText: 'Staff may claim meals while travelling for work.', newText: 'Staff may claim meals while travelling for work of more than four hours.' },
    { oldText: 'Economy class applies to flights under eight hours.', newText: 'Economy class applies to flights under six hours.' },
  ],
});

describe('item 1 · a title naming an amount none of its sentences carry is flagged', () => {
  it('flags RM 60 on the live change and nothing on a coherent one', () => {
    expect(P.titleAmountMismatch(live())).toEqual(['RM 60']);
    const coherent = { ...live(), changes: [{ oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 60 per day.' }] };
    expect(P.titleAmountMismatch(coherent)).toEqual([]);
    expect(P.titleAmountMismatch({ ...live(), title: 'Meals only on trips over four hours' })).toEqual([]);
  });
});

describe('item 1 · a reword can set the title and reason it is sent with', () => {
  it('takes the confirmed title and reason, and keeps the old ones on the record', async () => {
    addPage();
    state.me = { accountId: 'priya', displayName: 'Priya' };
    const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee to RM 60', reason: 'Costs rose', changes: [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' }], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], effectiveDate: '2099-12-01' } });
    const res = await handler.revise({ payload: { pageId: '1', proposalId: proposal.id, changes: [{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 14 days.' }], title: '  Invoices within 14 days ', reason: 'Late payers cost us interest.' } });
    expect(res.error).toBeUndefined();
    expect(res.proposal).toMatchObject({ title: 'Invoices within 14 days', reason: 'Late payers cost us interest.', revision: 2 });
    expect(res.proposal.history.at(-1)).toMatchObject({ revision: 1, title: 'Raise the support fee to RM 60', reason: 'Costs rose' });
    expect(await handler.revise({ payload: { pageId: '1', proposalId: proposal.id, changes: [{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 10 days.' }], title: '   ' } })).toMatchObject({ error: 'Give the change a title.' });
  });
});

describe('item 1 · the seeded sample agrees with itself', () => {
  it('every seeded change names only amounts its sentences carry, and the waiting one names the amount it sets', async () => {
    state.me = { accountId: 'nat', displayName: 'Natalie' };
    const seeded = await handler.seedSample({ payload: { spaceId: 'S1' } });
    expect(seeded.error).toBeUndefined();
    const list = state.plain[`proposals:${seeded.id}`];
    expect(list).toHaveLength(3);
    for (const p of list) expect(P.titleAmountMismatch(p), p.title).toEqual([]);
    const waiting = list.find((p) => !p.merged && !p.scheduled);
    expect(waiting.title).toMatch(/RM 60/);
  });
});

describe('item 2 · Show mine counts the approver slots I hold', () => {
  it('a change I sent and am the only approver on waits on me', () => {
    const [row] = P.waitingReport([{ pageId: '294942', title: 'Expense policy', proposals: [live()] }], '2026-11-21T09:00:00.000Z');
    expect(P.waitsOn(row, 'nat')).toBe(true);
  });
  it('a change I sent beside other approvers waits on them, not on me', () => {
    const two = { ...live(), reviewers: [{ accountId: 'nat', name: 'Natalie', role: 'HR' }, { accountId: 'lim', name: 'Lim Wei', role: 'Legal' }] };
    const [row] = P.waitingReport([{ pageId: '294942', title: 'Expense policy', proposals: [two] }], '2026-11-21T09:00:00.000Z');
    expect(P.waitsOn(row, 'nat')).toBe(false);
    expect(P.waitsOn(row, 'lim')).toBe(true);
  });
});

describe('item 2 · Days counts from the first send, as the row does', () => {
  it('a change reworded today, first sent 7 days ago, shows 7 days and is late', () => {
    const [row] = P.waitingReport([{ pageId: '294942', title: 'Expense policy', proposals: [live()] }], '2026-11-21T09:00:00.000Z');
    expect(row).toMatchObject({ days: 7, late: true, since: '2026-11-14T03:44:00.000Z' });
  });
});

describe('item 3 · the board says the chain verified, with its count', () => {
  it('one line for verified, broken and unread', () => {
    expect(P.chainLine({ ok: true, count: 2, brokenAt: null })).toBe('Audit chain verified · 2 records');
    expect(P.chainLine({ ok: true, count: 1, brokenAt: null, earlier: 1 })).toBe('Audit chain verified · 1 record · 1 in the older format');
    expect(P.chainLine({ ok: false, count: 5, brokenAt: 3 })).toBe('Audit chain broken at record 3 of 5');
    expect(P.chainLine({ ok: true, count: 0, brokenAt: null })).toBeNull();
    expect(P.chainLine(null)).toBeNull();
  });
});

describe('item 2 · the status line counts my own change once', () => {
  it('a change I sent and must approve is said as mine, not again as one to approve', () => {
    const [row] = P.waitingReport([{ pageId: '294942', title: 'Expense policy', proposals: [live()] }], '2026-11-21T09:00:00.000Z');
    const mine = P.sentBy([{ pageId: '294942', title: 'Expense policy', proposals: [live()] }], 'nat');
    const parts = P.statusLine({ waiting: [row], mine, today: '2026-11-21' });
    expect(parts.join(' · ')).not.toMatch(/to approve/);
    expect(parts.join(' · ')).toMatch(/Raise the meal allowance to RM 60/);
  });
});

describe('item 1 · a stale title can be fixed without new sentences', () => {
  // The live Expense change: its draft already matches its sentences, so a reword was refused and the title stuck.
  it('same sentences with a new title saves the title and reason, keeps the revision and every approval', async () => {
    addPage();
    state.me = { accountId: 'priya', displayName: 'Priya' };
    const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
    const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee to RM 75', reason: 'Costs rose', changes: [change], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], effectiveDate: '2099-12-01' } });
    state.me = { accountId: 'lim', displayName: 'Lim Wei' };
    await handler.review({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision } });
    state.me = { accountId: 'priya', displayName: 'Priya' };
    const res = await handler.revise({ payload: { pageId: '1', proposalId: proposal.id, changes: [{ ...change }], title: 'Raise the support fee to RM 60', reason: 'Costs rose by half' } });
    expect(res.error).toBeUndefined();
    expect(res.proposal).toMatchObject({ title: 'Raise the support fee to RM 60', reason: 'Costs rose by half', revision: 1 });
    expect(res.proposal.approvals.lim).toMatchObject({ revision: 1 });
    expect(res.proposal.retitles).toEqual([expect.objectContaining({ by: 'Priya', title: 'Raise the support fee to RM 75', reason: 'Costs rose' })]);
  });
});
