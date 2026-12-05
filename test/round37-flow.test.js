// Round 37: Publish names a differing draft before writing (P13), and History keeps every approval and ends on what is next.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, kvs, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => {
  const m = await import('./forge-fake.js');
  const inner = m.apiModule.default.asUser();
  const client = { requestConfluence: async (p, i) => (await globalThis.hookConfluence?.(String(p), i)) ?? inner.requestConfluence(p, i), requestJira: inner.requestJira };
  return { ...m.apiModule, default: { ...m.apiModule.default, asUser: () => client, asApp: () => client } };
});
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');
const { approve, object, revise, newProposal, historySteps, draftDrift, driftLine, differingWords } = await import('../src/proposals.js');

const as = (accountId, displayName = accountId) => { state.me = { accountId, displayName }; };
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const dana = { accountId: 'dana', name: 'Dana Ong', role: 'HR' };
const OLD = 'Invoices are payable within 30 days.';
const APPROVED = 'Invoices are payable within 45 days.';
const PAGE = `<p>The support fee is RM 40 per seat a month.</p><p>${OLD}</p>`;
const realSet = kvs.set;
// The viewer's unpublished draft of page 1, served the way Confluence answers get-draft=true.
const serveDraft = (storage) => { globalThis.hookConfluence = async (path) => (path.includes('get-draft=true') ? { ok: true, status: 200, json: async () => ({ version: { number: 7 }, body: { storage: { value: storage } } }) } : null); };

async function approvedChange() {
  addPage({ id: '1', storage: PAGE });
  as('priya', 'Priya');
  const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Payment terms', changes: [{ oldText: OLD, newText: APPROVED }], reviewers: [lim], effectiveDate: null, reason: 'Cash flow' } });
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId: '1', proposalId: proposal.id, revision: 1, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId: '1', proposalId: proposal.id, revision: 1 } });
  return proposal;
}

beforeEach(() => { reset(); globalThis.hookConfluence = null; kvs.set = realSet; vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z')); });
afterEach(() => { vi.useRealTimers(); globalThis.hookConfluence = null; });

describe('P13: Publish with a draft that differs from the approved wording', () => {
  it('stops and names the difference instead of publishing', async () => {
    const p = await approvedChange();
    serveDraft(PAGE.replace(OLD, 'Invoices are payable within 60 days.'));
    as('priya', 'Priya');
    const r = await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    expect(r.error).toBe('Your draft says 60; the approved wording says 45. Publish the approved wording, or propose your edits.');
    expect(r.drift).toEqual([{ kind: 'differs', oldText: OLD, approved: APPROVED, draft: 'Invoices are payable within 60 days.' }]);
    expect(state.pages['1'].version).toBe(7); // nothing written
  });

  it('publishes the approved wording once the person has seen the warning', async () => {
    const p = await approvedChange();
    serveDraft(PAGE.replace(OLD, 'Invoices are payable within 60 days.'));
    as('priya', 'Priya');
    const r = await handler.merge({ payload: { pageId: '1', proposalId: p.id, publishApprovedWording: true } });
    expect(r.error).toBeUndefined();
    expect(state.pages['1'].version).toBe(8);
    expect(state.pages['1'].storage).toContain(APPROVED);
  });

  it('publishes without a warning when the draft is the approved wording, or there is no draft', async () => {
    const p = await approvedChange();
    serveDraft(PAGE.replace(OLD, APPROVED));
    as('priya', 'Priya');
    expect((await handler.merge({ payload: { pageId: '1', proposalId: p.id } })).error).toBeUndefined();
    expect(state.pages['1'].version).toBe(8);
  });

  it('draftStatus hands the panel the draft sentences it compares', async () => {
    addPage({ id: '1', storage: PAGE });
    serveDraft(PAGE.replace(OLD, 'Invoices are payable within 60 days.'));
    const r = await handler.draftStatus({ payload: { pageId: '1' } });
    expect(r.sentences).toEqual([{ oldText: OLD, newText: 'Invoices are payable within 60 days.' }]);
  });

  it('names a sentence the draft adds and one it leaves out', () => {
    const drift = draftDrift([{ oldText: OLD, newText: APPROVED }], [{ oldText: null, newText: 'Training is RM 200 an hour.', after: 'x' }]);
    expect(drift.map((d) => d.kind)).toEqual(['missing', 'extra']);
    expect(driftLine(drift)).toBe(`Your draft still says “${OLD}”; the approved wording is “${APPROVED}”. Your draft also adds “Training is RM 200 an hour.”, which nobody approved. Publish the approved wording, or propose your edits.`);
    expect(differingWords('Pay within 60 days.', 'Pay within 45 days.')).toEqual(['60', '45']);
    expect(draftDrift([{ oldText: OLD, newText: APPROVED }], [])).toEqual([]);
  });

  it('says "removes" instead of quoting an empty sentence', () => {
    expect(driftLine([{ kind: 'missing', oldText: OLD, approved: '' }])).toBe(`Your draft still says “${OLD}”; the approved wording removes it. Publish the approved wording, or propose your edits.`);
    expect(driftLine([{ kind: 'differs', draft: '', approved: APPROVED }])).toBe(`Your draft removes “${APPROVED}”, which was approved. Publish the approved wording, or propose your edits.`);
  });
});

describe('History keeps every approval and ends on what is next', () => {
  const base = () => newProposal({ id: '1-1', pageId: '1', baseVersion: 7, title: 'Payment terms', author: 'Priya', authorId: 'priya', changes: [{ oldText: OLD, newText: APPROVED }], reviewers: [lim, dana], effectiveDate: '2026-12-18', reason: 'Cash flow', at: '2026-11-01T09:00:00.000Z' });

  it('a re-approval keeps the earlier one as "earlier wording, no longer counts"', () => {
    let p = approve(base(), lim, '2026-11-02T09:00:00.000Z');
    p = revise(p, [{ oldText: OLD, newText: 'Invoices are payable within 40 days.' }], '2026-11-03T09:00:00.000Z');
    p = approve(p, lim, '2026-11-04T09:00:00.000Z');
    expect(p.pastApprovals).toEqual([{ accountId: 'lim', name: 'Lim Wei', byId: 'lim', revision: 1, at: '2026-11-02T09:00:00.000Z', ended: 'approved again', endedAt: '2026-11-04T09:00:00.000Z' }]);
    const steps = historySteps(p, { now: '2026-11-10T09:00:00.000Z' });
    expect(steps.filter((s) => s.type === 'approved').map((s) => s.detail)).toEqual(['wording 1 · earlier wording, no longer counts', 'wording 2']);
    expect(steps.at(-1)).toMatchObject({ type: 'now', open: true, detail: 'waiting on HR (Dana Ong) · 9 days' });
  });

  it('an objection after approving keeps the approval it replaced', () => {
    const p = object(approve(base(), lim, '2026-11-02T09:00:00.000Z'), lim, 'Too long', '2026-11-03T09:00:00.000Z');
    expect(p.pastApprovals[0]).toMatchObject({ accountId: 'lim', revision: 1, ended: 'objected' });
    expect(historySteps(p, { now: '2026-11-04T09:00:00.000Z' }).at(-1).detail).toBe('waiting on Priya to answer the objection from Legal (Lim Wei)');
  });

  it('dates read like the card, and a ready change says when it publishes', () => {
    let p = approve(approve(base(), lim, '2026-11-02T09:00:00.000Z'), dana, '2026-11-03T09:00:00.000Z');
    expect(historySteps(p, { now: '2026-11-04T09:00:00.000Z' }).at(-1).detail).toBe('ready to publish on 18 Dec 2026');
    p = { ...p, scheduled: { at: '2026-12-18', since: '2026-11-04T09:00:00.000Z', by: 'Priya', byId: 'priya' } };
    const steps = historySteps(p, { now: '2026-11-05T09:00:00.000Z' });
    expect(steps.find((s) => s.type === 'scheduled').detail).toBe('to publish 18 Dec 2026 · scheduled');
    expect(steps.find((s) => s.type === 'proposed').when).toBe('1 Nov 2026');
    expect(steps.at(-1).detail).toBe('publishes 18 Dec 2026');
    expect(steps.map((s) => `${s.when} ${s.detail}`).join(' ')).not.toMatch(/\d{4}-\d\d-\d\d/); // no raw ISO date anywhere
  });

  it('a withdrawn-by-approving objection shows a readable date', () => {
    let p = object(base(), lim, 'Too long', '2026-11-02T09:00:00.000Z');
    p = approve(p, lim, '2026-11-03T09:00:00.000Z');
    expect(historySteps(p, { now: '2026-11-04T09:00:00.000Z' }).find((s) => s.type === 'objection').detail).toBe('Too long · withdrawn by approving 3 Nov 2026');
  });

  it('a published change has no open step', () => {
    const p = { ...approve(approve(base(), lim, '2026-11-02T09:00:00.000Z'), dana, '2026-11-03T09:00:00.000Z'), merged: { version: 8, at: '2026-11-04T09:00:00.000Z', by: 'Priya' } };
    expect(historySteps(p, { now: '2026-11-05T09:00:00.000Z' }).some((s) => s.open)).toBe(false);
  });
});
