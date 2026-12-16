// Round 31 QA scratch tests. Each `it` asserts the correct behaviour; a failure is a reproduced bug on 7fe7c1f.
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
const { handler, publishDue, externalApproval } = await import('../src/index.js');
const { pairSlack, pairedAccount } = await import('../src/channels.js');

const as = (accountId, displayName = accountId) => { state.me = { accountId, displayName }; };
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const mei = { accountId: 'mei', name: 'Mei Tan', role: 'CFO' };
const OLD = 'The support fee is RM 40 per seat a month.';
const OLD2 = 'Invoices are payable within 30 days.';
const realSet = kvs.set;

async function propose(pageId, { changes = [{ oldText: OLD, newText: 'The support fee is RM 60 per seat a month.' }], reviewers = [lim], effectiveDate = null, by = 'priya' } = {}) {
  as(by, by);
  const r = await handler.propose({ payload: { pageId, title: 'Fee', changes, reviewers, effectiveDate, reason: 'Costs' } });
  if (r.error) throw new Error(r.error);
  return r.proposal;
}
async function approveAll(pageId, p, who = lim) {
  as(who.accountId, who.name);
  for (let index = 0; index < p.changes.length; index += 1) await handler.review({ payload: { pageId, proposalId: p.id, revision: p.revision, index, verdict: 'ok' } });
  return handler.approve({ payload: { pageId, proposalId: p.id, revision: p.revision } });
}

beforeEach(() => { reset(); globalThis.hookConfluence = null; kvs.set = realSet; vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z')); });
afterEach(() => { vi.useRealTimers(); globalThis.hookConfluence = null; kvs.set = realSet; });

describe('A: a change scheduled while the hourly publish is running', () => {
  it('stays in the publish queue', async () => {
    addPage({ id: '1' });
    addPage({ id: '2', title: 'Leave' });
    const p1 = await propose('1', { effectiveDate: '2026-11-10' });
    await approveAll('1', p1);
    as('priya'); await handler.merge({ payload: { pageId: '1', proposalId: p1.id } });
    const p2 = await propose('2', { effectiveDate: '2026-12-31' });
    await approveAll('2', p2);
    vi.setSystemTime(new Date('2026-11-10T09:00:00.000Z'));
    // While the job reads page 1, Priya presses Publish on page 2's change (effective 31 Dec): it is scheduled.
    let once = true;
    globalThis.hookConfluence = async (path, init) => {
      if (once && path.startsWith('/wiki/api/v2/pages/1?') && (init?.method ?? 'GET') === 'GET') {
        once = false; as('priya');
        const r = await handler.merge({ payload: { pageId: '2', proposalId: p2.id } });
        expect(r.proposal.scheduled.at).toBe('2026-12-31');
      }
      return null;
    };
    await publishDue();
    expect(state.plain['proposals:2'][0].scheduled?.at).toBe('2026-12-31'); // the change says it publishes on 31 Dec
    expect(state.plain['scheduled:merges'].map((q) => q.proposalId)).toContain(p2.id); // but the queue lost it
  });
});

describe('B: two people press “I have read” at the same moment', () => {
  it('both reads are kept', async () => {
    addPage({ id: '1' });
    // Both read the map before either writes: each read is held open 50 ms.
    const realGet = kvs.get;
    kvs.get = async (k) => { const v = await realGet(k); if (k.startsWith('ackShard:1:')) await new Promise((r) => setTimeout(r, 50)); return v; };
    try {
      as('dana'); const a = handler.ack({ payload: { pageId: '1', version: 7 } });
      await new Promise((r) => setTimeout(r, 10)); // dana is signed in for her call before grace's starts
      as('grace'); const b = handler.ack({ payload: { pageId: '1', version: 7 } });
      await Promise.all([a, b]);
    } finally { kvs.get = realGet; }
    expect(Object.keys((await handler.page({ payload: { pageId: '1' } })).acks).sort()).toEqual(['dana', 'grace']);
  });
  it('two pages given a Must read list at once both stay on the reminder list', async () => {
    addPage({ id: '1' }); addPage({ id: '2', title: 'Leave' });
    as('dana');
    await Promise.all([
      handler.audience({ payload: { pageId: '1', people: [{ accountId: 'grace', name: 'Grace' }] } }),
      handler.audience({ payload: { pageId: '2', people: [{ accountId: 'grace', name: 'Grace' }] } }),
    ]);
    expect([...state.plain.audiencePages].sort()).toEqual(['1', '2']);
  });
});

describe('C: a tick sent from a screen showing the earlier wording', () => {
  it('is refused once the proposer has reworded, not put on another sentence', async () => {
    addPage({ id: '1' });
    const A = { oldText: OLD, newText: 'The support fee is RM 60 per seat a month.' };
    const B = { oldText: OLD2, newText: 'Invoices are payable within 14 days.' };
    const p = await propose('1', { changes: [A, B] });
    // Lim opens revision 1: [A, B]. Priya rewords to [B, X]: A dropped, a new sentence X added.
    as('priya');
    const X = { oldText: '', newText: 'Late invoices carry a 2% fee.', after: OLD2 };
    const rw = await handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [B, X] } });
    expect(rw.proposal.revision).toBe(2);
    // Lim, still on revision 1, ticks sentence 2 (B on his screen) and sentence 1 (A on his screen).
    as('lim', 'Lim Wei');
    const t1 = await handler.review({ payload: { pageId: '1', proposalId: p.id, index: 1, verdict: 'ok', revision: 1 } });
    const t0 = await handler.review({ payload: { pageId: '1', proposalId: p.id, index: 0, verdict: 'ok', revision: 1 } });
    const ap = await handler.approve({ payload: { pageId: '1', proposalId: p.id } });
    // He never saw X, yet his approval of revision 2 (which contains X) stands.
    expect([t1.error, t0.error, ap.error].some(Boolean)).toBe(true);
  });
});

describe('D: Slack pairing', () => {
  it('a mistyped code keeps the existing Slack link', async () => {
    await kvs.set('slack:code:ABCDEF', { slackUserId: 'U111', expires: Date.now() + 600000, pending: null });
    expect((await pairSlack({ accountId: 'lim', name: 'Lim Wei', slackUserId: 'ABCDEF' })).slackUserId).toBe('U111');
    expect(await pairedAccount('U111')).toMatchObject({ accountId: 'lim' });
    const wrong = await pairSlack({ accountId: 'lim', name: 'Lim Wei', slackUserId: 'ZZZZZZ' });
    expect(wrong.error).toMatch(/unknown/);
    expect(await pairedAccount('U111')).toMatchObject({ accountId: 'lim' }); // lost: Slack now says "not linked"
  });
});

describe('E: a delegate who objected', () => {
  it('can withdraw the objection they raised', async () => {
    addPage({ id: '1' });
    const p = await propose('1', { reviewers: [lim, mei] });
    state.plain['delegate:lim'] = { accountId: 'farah', name: 'Farah', until: null };
    as('farah', 'Farah');
    const o = await handler.object({ payload: { pageId: '1', proposalId: p.id, reason: 'Too high' } });
    expect(o.error).toBeUndefined();
    const w = await handler.withdrawObjection({ payload: { pageId: '1', proposalId: p.id } });
    expect(w.error).toBeUndefined();
  });
});

describe('F: an outside approval when storage fails mid-write', () => {
  it('does not burn the one-time link without recording the approval', async () => {
    addPage({ id: '1' });
    const p = await propose('1');
    as('priya');
    const { url } = await handler.externalLink({ payload: { pageId: '1', proposalId: p.id, name: 'Jo', email: 'jo@firm.com' } });
    const t = new URL(url).searchParams.get('t');
    let once = true;
    kvs.set = async (k, v, o) => { if (k.startsWith('proposal:1:') && once) { once = false; throw new Error('kvs 500'); } return realSet(k, v, o); };
    const req = { method: 'POST', queryParameters: { t: [t] }, body: 'confirm=yes' };
    await externalApproval(req).catch(() => {});
    const again = await externalApproval(req);
    expect(state.plain['proposals:1'][0].externalApprovals?.length ?? 0).toBe(1);
    expect(again.statusCode).toBe(200);
  });
});

describe('G: two changes due the same day, approvers in different timezones', () => {
  it('publish in queue order', async () => {
    addPage({ id: '1' });
    const first = await propose('1', { effectiveDate: '2026-11-10' });
    const second = await propose('1', { effectiveDate: '2026-11-10', changes: [{ oldText: OLD2, newText: 'Invoices are payable within 14 days.' }] });
    await approveAll('1', first); await approveAll('1', second);
    as('priya');
    await handler.merge({ payload: { pageId: '1', proposalId: first.id, tzOffsetMinutes: 300 } }); // New York, scheduled first
    vi.setSystemTime(new Date('2026-11-02T10:00:00.000Z'));
    await handler.merge({ payload: { pageId: '1', proposalId: second.id, tzOffsetMinutes: -480 } }); // Kuala Lumpur, scheduled second
    // 10 Nov 01:00 UTC: already 10 Nov in KL, still 9 Nov in New York.
    vi.setSystemTime(new Date('2026-11-10T01:00:00.000Z'));
    await publishDue();
    const byId = Object.fromEntries(state.plain['proposals:1'].map((p) => [p.id, p]));
    expect(byId[second.id].merged).toBeFalsy(); // position 2 must not publish ahead of position 1
  });
});

describe('H: an AI draft nobody wants', () => {
  it('can be withdrawn by a page editor', async () => {
    addPage({ id: '1' });
    const { draftProposal } = await import('../src/index.js');
    as('dana');
    const d = await draftProposal({ pageId: '1', oldText: OLD, newText: 'The support fee is RM 99.', reason: 'test' });
    const w = await handler.withdraw({ payload: { pageId: '1', proposalId: d.id, reason: 'Not wanted' } });
    expect(w.error).toBeUndefined();
  });
});

describe('J: a space whose usual approvers are required', () => {
  it('a required approver cannot be swapped out after the change is sent', async () => {
    addPage({ id: '1' });
    state.plain['usual:space:S1'] = [lim];
    state.plain['requiredOn:space:S1'] = true;
    const p = await propose('1', { reviewers: [lim] });
    as('priya');
    const r = await handler.replaceApprover({ payload: { pageId: '1', proposalId: p.id, fromId: 'lim', to: { accountId: 'mei', name: 'Mei Tan' } } });
    expect(r.error).toBeDefined(); // Legal is required for every change in this space
  });
  it('and the change then publishes without them', async () => {
    addPage({ id: '1' });
    state.plain['usual:space:S1'] = [lim];
    state.plain['requiredOn:space:S1'] = true;
    const p = await propose('1', { reviewers: [lim] });
    as('priya');
    await handler.replaceApprover({ payload: { pageId: '1', proposalId: p.id, fromId: 'lim', to: { accountId: 'mei', name: 'Mei Tan' } } });
    await approveAll('1', p, mei);
    as('priya');
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    const receipt = state.plain['receipts:1']?.[0];
    expect(receipt?.approvedBy?.some((a) => a.name === 'Lim Wei') ?? true).toBe(true);
  });
});

describe('K: the “Use it” Slack link offered from the sister app', () => {
  // The panel no longer offers the bare ID (e2e 99f-round31); the round 29 guard stays: a member ID alone never links.
  it('a raw member ID is still refused, and says how to get a code', async () => {
    const r = await pairSlack({ accountId: 'lim', name: 'Lim Wei', slackUserId: 'U02ABCDEF' });
    expect(r.error).toMatch(/6-character code/);
  });
});

describe('L: the receipts write fails after the page is written', () => {
  it('the published sentence still gets its receipt (now or on a retry)', async () => {
    addPage({ id: '1' });
    const p = await propose('1');
    await approveAll('1', p);
    let once = true;
    kvs.set = async (k, v, o) => { if (k.startsWith('receipt:1:') && once) { once = false; throw new Error('kvs 500'); } return realSet(k, v, o); };
    as('priya');
    const r = await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    expect(r.proposal?.merged?.version).toBe(8);
    // A second press, as a user would retry, is refused as already published; nothing writes the receipt.
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    expect((state.plain['receipts:1'] ?? []).filter((x) => x.proposalId === p.id)).toHaveLength(1);
  });
});

describe('Follow-up: an old cached panel sends no revision', () => {
  it('cannot tick or approve a reworded sentence, and is told to reload', async () => {
    addPage({ id: '1' });
    const A = { oldText: OLD, newText: 'The support fee is RM 60 per seat a month.' };
    const B = { oldText: OLD2, newText: 'Invoices are payable within 14 days.' };
    const p = await propose('1', { changes: [A, B] });
    as('priya');
    const X = { oldText: '', newText: 'Late invoices carry a 2% fee.', after: OLD2 };
    expect((await handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [B, X] } })).proposal.revision).toBe(2);
    as('lim', 'Lim Wei');
    const t1 = await handler.review({ payload: { pageId: '1', proposalId: p.id, index: 1, verdict: 'ok' } });
    const t0 = await handler.review({ payload: { pageId: '1', proposalId: p.id, index: 0, verdict: 'ok' } });
    const ap = await handler.approve({ payload: { pageId: '1', proposalId: p.id } });
    for (const r of [t1, t0, ap]) expect(r.error).toMatch(/reload to see the new wording/);
    expect(state.plain['proposals:1'].find((x) => x.id === p.id).approvals.lim).toBeUndefined();
  });
});
