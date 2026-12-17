// Round 38h: clash answers only on open changes, one writer at a time on a change's lifecycle, "approved by everyone"
// from the stored change, and an audit record for every setting, retitle, revoked approval, Rovo draft and stopped publish.
import { AsyncLocalStorage } from 'node:async_hooks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, commentsOn, kvs, reset, slackTexts, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, publishDue, draftProposal } = await import('../src/index.js');
const { isCalendarDate, newPeriodicReview } = await import('../src/proposals.js');

// Per-call identity: two calls racing each read their own caller, as two browsers would.
const als = new AsyncLocalStorage();
let fallback = { accountId: 'priya', displayName: 'Priya' };
const as = (accountId, displayName = accountId) => { fallback = { accountId, displayName }; };
const run = (accountId, displayName, fn) => als.run({ accountId, displayName }, fn);

const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const ana = { accountId: 'ana', name: 'Ana', role: 'Finance' };
const fee = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const days = { oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 14 days.' };
const list = () => state.plain['proposals:1'];
const find = (id) => list().find((x) => x.id === id);
const chainOf = (pageId) => Object.keys(state.plain).filter((k) => k.startsWith(`chain:${pageId}:r:`)).sort().map((k) => state.plain[k].entry);
const types = (pageId = '1') => chainOf(pageId).map((e) => e.type);

beforeEach(() => {
  reset();
  Object.defineProperty(state, 'me', { get: () => als.getStore() ?? fallback, set: (v) => { fallback = v; }, configurable: true });
  as('priya', 'Priya');
  addPage({ id: '1' });
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z'));
});
afterEach(() => vi.useRealTimers());

const propose = async (who, payload) => run(who.accountId, who.name, async () => (await handler.propose({ payload: { pageId: '1', reviewers: [lim], reason: 'Costs', ...payload } })).proposal);
const approveAll = async (p, reviewer = lim) => run(reviewer.accountId, reviewer.name, async () => {
  for (let i = 0; i < p.changes.length; i++) await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: i, verdict: 'ok' } });
  return handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
});
// A (Priya) and B (Bob) both change the invoice sentence; A is approved by Lim.
async function clashing(effectiveDate = null) {
  const a = await propose({ accountId: 'priya', name: 'Priya' }, { title: 'A', changes: [fee, days], effectiveDate });
  const b = await propose({ accountId: 'bob', name: 'Bob' }, { title: 'B', changes: [{ ...days, newText: 'Invoices are payable within 7 days.' }] });
  await approveAll(a);
  return { a, b };
}

describe('1 · a clash answer only on a change still under review', () => {
  it('refuses on a published change and leaves its record alone', async () => {
    const { a, b } = await clashing();
    expect((await handler.merge({ payload: { pageId: '1', proposalId: a.id, tzOffsetMinutes: 0 } })).error).toBeUndefined();
    const before = structuredClone(find(a.id));
    const r = await handler.resolveClash({ payload: { pageId: '1', proposalId: a.id, otherId: b.id, action: 'drop' } });
    expect(r.error).toBe('This change is already published, scheduled or withdrawn.');
    expect(find(a.id)).toEqual(before);
  });
  it('refuses on a scheduled change, so the schedule and the queue stay', async () => {
    const { a, b } = await clashing('2026-12-01');
    await handler.merge({ payload: { pageId: '1', proposalId: a.id, tzOffsetMinutes: 0 } });
    const r = await handler.resolveClash({ payload: { pageId: '1', proposalId: a.id, otherId: b.id, action: 'drop' } });
    expect(r.error).toBe('This change is already published, scheduled or withdrawn.');
    expect(find(a.id).scheduled).toMatchObject({ at: '2026-12-01' });
    expect(state.plain['scheduled:merges']).toEqual([{ pageId: '1', proposalId: a.id }]);
  });
  it('records a drop and a keep on the audit chain', async () => {
    const { a, b } = await clashing();
    await handler.resolveClash({ payload: { pageId: '1', proposalId: a.id, otherId: b.id, action: 'keep' } });
    await handler.resolveClash({ payload: { pageId: '1', proposalId: a.id, otherId: b.id, action: 'drop' } });
    const [kept, dropped] = chainOf('1').filter((e) => e.type.startsWith('conflict sentence'));
    expect(kept).toMatchObject({ type: 'conflict sentence kept', proposalId: a.id, otherId: b.id, sentence: days.oldText, revision: 1, by: 'Priya' });
    expect(dropped).toMatchObject({ type: 'conflict sentence dropped', proposalId: a.id, otherId: b.id, sentence: days.oldText, fromRevision: 1, revision: 2 });
  });
});

describe('2 · clashes clear when a change publishes or is withdrawn', () => {
  it('publishing clears them on both changes', async () => {
    const { a, b } = await clashing();
    expect(find(b.id).clashes).toHaveLength(1);
    await handler.merge({ payload: { pageId: '1', proposalId: a.id, tzOffsetMinutes: 0 } });
    expect(find(a.id).clashes).toEqual([]);
    expect(find(b.id).clashes).toEqual([]);
  });
  it('a publish on its date clears them too', async () => {
    const { a, b } = await clashing('2026-11-03');
    await handler.merge({ payload: { pageId: '1', proposalId: a.id, tzOffsetMinutes: 0 } });
    vi.setSystemTime(new Date('2026-11-03T01:00:00.000Z'));
    await publishDue();
    expect(find(a.id).merged).toBeTruthy();
    expect(find(b.id).clashes).toEqual([]);
  });
  it('withdrawing clears them', async () => {
    const { a, b } = await clashing();
    await handler.withdraw({ payload: { pageId: '1', proposalId: a.id, reason: 'not now' } });
    expect(find(a.id).clashes).toEqual([]);
    expect(find(b.id).clashes).toEqual([]);
  });
});

describe('3 · publish, reword and withdraw never both win', () => {
  beforeEach(() => vi.useRealTimers()); // writes pause between write and read-back
  it('publish against a reword: the page and the record say the same', async () => {
    const p = await propose({ accountId: 'priya', name: 'Priya' }, { title: 'Fee', changes: [fee] });
    await approveAll(p);
    const [m, r] = await Promise.all([
      run('bob', 'Bob', () => handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } })),
      run('priya', 'Priya', () => handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [{ ...fee, newText: 'The support fee is RM 99 per seat a month.' }] } })),
    ]);
    expect([m.error, r.error].filter(Boolean)).toHaveLength(1); // exactly one wins
    const after = list()[0];
    if (after.merged) {
      expect(state.pages['1'].storage).toContain('RM 60');
      expect(after.revision).toBe(1);
      expect(state.plain['receipts:1'].map((x) => x.revision)).toEqual([1]);
    } else {
      expect(state.pages['1'].version).toBe(7);
      expect(after.revision).toBe(2);
    }
    expect(Object.keys(state.plain).filter((k) => k.startsWith('publishing:'))).toEqual([]); // the claim is let go
  }, 30000);
  it('the publish job against a withdraw: withdrawn and published never both', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z'));
    const p = await propose({ accountId: 'priya', name: 'Priya' }, { title: 'Fee', changes: [fee], effectiveDate: '2026-11-03' });
    await approveAll(p);
    await handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } });
    vi.setSystemTime(new Date('2026-11-03T01:00:00.000Z'));
    vi.useRealTimers();
    const [, w] = await Promise.all([publishDue(), run('priya', 'Priya', () => handler.withdraw({ payload: { pageId: '1', proposalId: p.id, reason: 'not now' } }))]);
    const after = list()[0];
    expect(Boolean(after.withdrawn) && Boolean(after.merged)).toBe(false);
    if (after.withdrawn) expect(state.pages['1'].version).toBe(7);
    else expect(w.error).toBe('This change is already published or withdrawn.');
  }, 30000);
  it('a claim left by a call that died is taken over', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z'));
    const p = await propose({ accountId: 'priya', name: 'Priya' }, { title: 'Fee', changes: [fee] });
    await approveAll(p);
    state.plain[`publishing:1:${p.id}`] = { at: Date.now() - 3 * 60 * 1000, owner: 'gone' };
    vi.useRealTimers();
    expect((await handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } })).error).toBeUndefined();
    expect(state.plain[`publishing:1:${p.id}`]).toBeUndefined();
  }, 30000);
});

describe('4 · two approvals at once still say "approved by everyone"', () => {
  beforeEach(() => vi.useRealTimers());
  it('posts the ready comment once and the channel says ready', async () => {
    const p = await propose({ accountId: 'priya', name: 'Priya' }, { title: 'Fee', changes: [fee], reviewers: [lim, ana] });
    for (const r of [lim, ana]) await run(r.accountId, r.name, () => handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'ok' } }));
    state.comments = []; state.posts = [];
    await Promise.all([lim, ana].map((r) => run(r.accountId, r.name, () => handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: 1 } }))));
    expect(Object.keys(list()[0].approvals).sort()).toEqual(['ana', 'lim']);
    expect(commentsOn('1').filter((c) => c.includes('approved by everyone'))).toHaveLength(1);
    expect(slackTexts().some((t) => t.includes('ready to publish'))).toBe(true);
  }, 30000);
});

describe('4b · two Slack approvals at once still say "approved by everyone"', () => {
  beforeEach(() => vi.useRealTimers());
  it('posts the ready comment once', async () => {
    const p = await propose({ accountId: 'priya', name: 'Priya' }, { title: 'Fee', changes: [fee], reviewers: [lim, ana] });
    const pending = { pageId: '1', proposalId: p.id, revision: p.revision };
    await kvs.set('slack:code:LIMLIM', { slackUserId: 'U111', expires: Date.now() + 600000, pending });
    await kvs.set('slack:code:ANAANA', { slackUserId: 'U222', expires: Date.now() + 600000, pending });
    state.comments = []; state.posts = [];
    await Promise.all([[lim, 'LIMLIM'], [ana, 'ANAANA']].map(([r, code]) => run(r.accountId, r.name, () => handler.pairSlack({ payload: { slackUserId: code } }))));
    expect(Object.keys(list()[0].approvals).sort()).toEqual(['ana', 'lim']);
    expect(commentsOn('1').filter((c) => c.includes('approved by everyone'))).toHaveLength(1);
  }, 30000);
});

describe('5 · an approval taken back by unticking is on the audit chain', () => {
  it('records approval withdrawn with the verdict and reason', async () => {
    const p = await propose({ accountId: 'priya', name: 'Priya' }, { title: 'Fee', changes: [fee] });
    await approveAll(p);
    const t = await run('lim', 'Lim Wei', () => handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'no', reason: 'too high' } }));
    expect(t.revoked).toBe(true);
    expect(chainOf('1').at(-1)).toMatchObject({ type: 'approval withdrawn', proposalId: p.id, revision: 1, for: 'lim', sentence: 1, verdict: 'no', reason: 'too high', by: 'Lim Wei' });
  });
});

describe('6 · settings are on the audit chain, space-wide ones on every page of the space', () => {
  beforeEach(() => {
    addPage({ id: '2', spaceId: 'S1' }); addPage({ id: '3', spaceId: 'S2' });
    for (const id of ['2', '3']) state.plain[`chain:${id}:head`] = { count: 0 }; // both already have a chain
    state.plain['proposals:2'] = []; state.plain['proposals:3'] = [];
  });
  it('signing codes, required approvers and the page lock: who, before and after', async () => {
    as('bob', 'Bob');
    await handler.signingSpace({ payload: { pageId: '1', on: true } });
    await handler.signingSpace({ payload: { pageId: '1', on: true } }); // no change, no record
    await handler.setSpaceUsual({ payload: { pageId: '1', usual: [lim], required: true } });
    await handler.spaceLock({ payload: { pageId: '1', on: true } });
    for (const pageId of ['1', '2']) {
      expect(chainOf(pageId).map((e) => [e.type, e.before, e.after, e.by])).toEqual([
        ['signing codes setting', false, true, 'Bob'],
        ['space approvers setting', { approvers: [], required: false }, { approvers: [lim], required: true }, 'Bob'],
        ['page lock setting', false, true, 'Bob'],
      ]);
    }
    expect(chainOf('3')).toEqual([]); // another space
  });
  it('review cycle, still correct after Jira and a periodic confirmation', async () => {
    await handler.reviewCycle({ payload: { pageId: '1', months: 6 } });
    await handler.reviewCycle({ payload: { pageId: '1', months: 0 } });
    await handler.decisionStillCorrect({ payload: { pageId: '1' } });
    state.plain['periodic:1'] = newPeriodicReview({ pageId: '1', version: 7, reviewers: [lim], at: '2026-11-01T00:00:00.000Z' });
    await run('lim', 'Lim Wei', () => handler.confirmReview({ payload: { pageId: '1' } }));
    expect(chainOf('1')).toEqual([
      expect.objectContaining({ type: 'review cycle setting', before: null, after: 6, by: 'Priya' }),
      expect.objectContaining({ type: 'review cycle setting', before: 6, after: null, by: 'Priya' }),
      expect.objectContaining({ type: 'still correct after Jira decisions', version: 7, by: 'Priya' }),
      expect.objectContaining({ type: 'periodic review confirmed', version: 7, closed: true, by: 'Lim Wei' }),
    ]);
    expect(chainOf('2')).toEqual([]); // page settings stay on their page
  });
});

describe('7 · retitle, Rovo draft and a stopped publish are on the audit chain', () => {
  it('a title-only change keeps both wordings', async () => {
    const p = await propose({ accountId: 'priya', name: 'Priya' }, { title: 'Fee', changes: [fee] });
    await handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [fee], title: 'Fee rise', reason: 'Costs up' } });
    expect(chainOf('1').at(-1)).toMatchObject({ type: 'retitled', proposalId: p.id, revision: 1, titleBefore: 'Fee', titleAfter: 'Fee rise', reasonBefore: 'Costs', reasonAfter: 'Costs up', by: 'Priya' });
  });
  it('a Rovo draft names who asked for it', async () => {
    const d = await draftProposal({ inputs: { pageId: '1', oldText: days.oldText, newText: days.newText, reason: 'faster' } });
    expect(chainOf('1')).toEqual([expect.objectContaining({ type: 'drafted by Rovo', proposalId: d.id, sentences: [days.newText], askedBy: 'Priya', by: 'Rovo' })]);
  });
  it('a publish stopped on its date', async () => {
    const p = await propose({ accountId: 'priya', name: 'Priya' }, { title: 'Fee', changes: [fee], effectiveDate: '2026-11-03' });
    await approveAll(p);
    await handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } });
    Object.assign(state.pages['1'], { storage: '<p>Something else entirely.</p>', version: 8 });
    vi.setSystemTime(new Date('2026-11-03T01:00:00.000Z'));
    await publishDue();
    expect(chainOf('1').at(-1)).toMatchObject({ type: 'publish stopped', proposalId: p.id, was: '2026-11-03', by: 'Policy Approvals for Confluence' });
    expect(chainOf('1').at(-1).reason).toBe(find(p.id).scheduled.error);
  });
});

describe('8 · a delegation date is the person’s own date', () => {
  it('Honolulu at 20:00 on 8 December: until 8 December is today, and still active', async () => {
    vi.setSystemTime(new Date('2026-12-09T06:00:00.000Z'));
    const r = await run('lim', 'Lim Wei', () => handler.delegate({ payload: { to: { accountId: 'ana', name: 'Ana' }, until: '2026-12-08', tzOffsetMinutes: 600 } }));
    expect(r.error).toBeUndefined();
    await propose({ accountId: 'priya', name: 'Priya' }, { title: 'Fee', changes: [fee] });
    expect((await handler.page({ payload: { pageId: '1' } })).standing.lim).toMatchObject({ accountId: 'ana', until: '2026-12-08' });
    vi.setSystemTime(new Date('2026-12-09T10:00:00.000Z')); // midnight in Honolulu: over
    expect((await handler.page({ payload: { pageId: '1' } })).standing.lim).toBeUndefined();
  });
  it('a past date or a non-date is refused', async () => {
    vi.setSystemTime(new Date('2026-12-09T06:00:00.000Z'));
    const call = (until, tzOffsetMinutes) => run('lim', 'Lim Wei', () => handler.delegate({ payload: { to: { accountId: 'ana', name: 'Ana' }, until, tzOffsetMinutes } }));
    expect((await call('2026-12-08', 0)).error).toBe('That date is past.');
    expect((await call('next week', 600)).error).toBe('Pick a real date, like 2026-12-31.');
  });
});

describe('9 · an effective date must be a real calendar date', () => {
  it('isCalendarDate', () => {
    expect(['2026-12-01', '2028-02-29'].map(isCalendarDate)).toEqual([true, true]);
    expect(['2026-1-5', '2026-02-30', '2026-13-01', 'tomorrow', '', null].map(isCalendarDate)).toEqual([false, false, false, false, false, false]);
  });
  it('propose refuses a malformed or impossible date and stores nothing', async () => {
    for (const effectiveDate of ['2026-1-5', '2026-02-30']) {
      const r = await handler.propose({ payload: { pageId: '1', title: 'Fee', changes: [fee], reviewers: [lim], reason: 'x', effectiveDate } });
      expect(r.error).toBe('Pick a real effective date, like 2026-12-01.');
    }
    expect(list()).toBeUndefined();
    expect((await handler.propose({ payload: { pageId: '1', title: 'Fee', changes: [fee], reviewers: [lim], reason: 'x', effectiveDate: '2026-12-01' } })).error).toBeUndefined();
  });
});
