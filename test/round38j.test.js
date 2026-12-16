// Round 38j: a second Slack press records nothing; withdraw objection and Remind take the change's claim; concurrent
// writers keep every entry of a change's history lists; the hourly reminder reads each page when it reaches it.
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, commentsOn, kvs, deliver, reset, state, editChanges } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
vi.mock('@forge/events', async () => (await import('./forge-fake.js')).eventsModule);
const { handler, remindApprovers, slackApproveConsumer, slackEvents } = await import('../src/index.js');
const { changeEvents, mergeProposal, REMINDERS_KEPT } = await import('../src/proposals.js');

// Per-call identity: two calls racing each read their own caller, as two browsers would.
const als = new AsyncLocalStorage();
let fallback = { accountId: 'priya', displayName: 'Priya' };
const run = (accountId, displayName, fn) => als.run({ accountId, displayName }, fn);

const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const ana = { accountId: 'ana', name: 'Ana', role: 'Finance' };
const fee = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const stored = (pageId = '1') => state.plain[`proposals:${pageId}`][0];
const chain = (pageId = '1') => Object.keys(state.plain).filter((k) => k.startsWith(`chain:${pageId}:r:`)).sort().map((k) => state.plain[k].entry);
const objectionRows = () => changeEvents(stored()).filter((e) => e.type === 'objection').map((e) => e.byId).sort();
const claimsLeft = () => Object.keys(state.plain).filter((k) => k.startsWith('publishing:'));
const reminderComments = (pageId) => commentsOn(pageId).filter((c) => /left for you|your move/.test(c));

beforeEach(() => {
  reset();
  Object.defineProperty(state, 'me', { get: () => als.getStore() ?? fallback, set: (v) => { fallback = v; }, configurable: true });
  fallback = { accountId: 'priya', displayName: 'Priya' };
  addPage({ id: '1' });
});

const propose = (pageId = '1', extra = {}) => run('priya', 'Priya', async () => (await handler.propose({ payload: { pageId, title: `Fee ${pageId}`, changes: [fee], reviewers: [lim, ana], reason: 'Costs', ...extra } })).proposal);
async function twoObjections() {
  const p = await propose();
  await run('lim', 'Lim Wei', () => handler.object({ payload: { pageId: '1', proposalId: p.id, reason: 'Too steep' } }));
  await run('ana', 'Ana', () => handler.object({ payload: { pageId: '1', proposalId: p.id, reason: 'Budget' } }));
  return p;
}
const withdraw = (p, r) => run(r.accountId, r.name, () => handler.withdrawObjection({ payload: { pageId: '1', proposalId: p.id } }));

describe('finding 2 · a second Slack press on the same revision', () => {
  const press = (value) => {
    const body = `payload=${encodeURIComponent(JSON.stringify({ type: 'block_actions', user: { id: 'ULIM' }, response_url: 'https://hooks.slack.com/actions/x', actions: [{ action_id: 'approve', value }] }))}`;
    const ts = String(Math.floor(Date.now() / 1000));
    return { method: 'POST', body, headers: { 'x-slack-request-timestamp': ts, 'x-slack-signature': `v0=${createHmac('sha256', 'shh').update(`v0:${ts}:${body}`).digest('hex')}` } };
  };
  it('records the approval once, says "Already approved" only to the presser, and posts nothing else', async () => {
    state.secrets.channels.signingSecret = 'shh';
    state.secrets.channels.teamsUrl = 'https://x.webhook.office.com/a';
    state.plain['slack:user:ULIM'] = { accountId: 'lim', name: 'Lim Wei' };
    const p = await propose();
    state.posts = [];
    await slackEvents(press(`1|${p.id}|1`));
    await deliver(slackApproveConsumer);
    await slackEvents(press(`1|${p.id}|1`));
    await deliver(slackApproveConsumer);
    expect(chain().filter((e) => e.type === 'approval')).toHaveLength(1);
    const replies = state.posts.filter((x) => x.url.includes('/actions/'));
    expect(replies.filter((x) => x.body.response_type === 'in_channel')).toHaveLength(1);
    const second = replies.filter((x) => x.body.response_type === 'ephemeral');
    expect(second).toHaveLength(1);
    expect(second[0].body.text).toMatch(/^Already approved/);
    expect(state.posts.filter((x) => x.url.includes('office.com'))).toHaveLength(1);
    expect(stored().approvals.lim.revision).toBe(1);
    expect(claimsLeft()).toEqual([]);
  }, 30000);
});

describe('finding 3 · objections withdrawn at once all stay in the register', () => {
  it('W1 two approvers withdraw their objections at once', async () => {
    const p = await twoObjections();
    const [a, b] = await Promise.all([withdraw(p, lim), withdraw(p, ana)]);
    expect(a.error).toBeUndefined();
    expect(b.error).toBeUndefined();
    expect(stored().objections).toEqual({});
    expect(objectionRows()).toEqual(['ana', 'lim']);
    expect(stored().pastObjections.map((o) => o.accountId).sort()).toEqual(['ana', 'lim']);
    expect(chain().filter((e) => e.type === 'objection withdrawn').map((e) => e.byId).sort()).toEqual(['ana', 'lim']);
    expect(claimsLeft()).toEqual([]);
  }, 30000);
  it('W2 Lim withdraws while the proposer rewords; both objections stay on the record', async () => {
    const p = await twoObjections();
    const [r, w] = await Promise.all([
      run('priya', 'Priya', () => handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [{ ...fee, newText: 'The support fee is RM 50 per seat a month.' }] } })),
      withdraw(p, lim),
    ]);
    expect(r.error).toBeUndefined();
    // Withdraw ran first, or found the reword had already ended Lim's objection.
    if (w.error) expect(w.error).toBe('You have no objection on this change.');
    expect(stored().revision).toBe(2);
    expect(objectionRows()).toEqual(['ana', 'lim']);
  }, 30000);
  it('W3 Ana approves (ending her objection) while Lim withdraws his', async () => {
    const p = await twoObjections();
    await run('ana', 'Ana', () => handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'ok' } }));
    const [a, w] = await Promise.all([
      run('ana', 'Ana', () => handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: 1 } })),
      withdraw(p, lim),
    ]);
    expect(a.error).toBeUndefined();
    expect(w.error).toBeUndefined();
    expect(stored().objections).toEqual({});
    expect(Object.keys(stored().approvals)).toEqual(['ana']);
    expect(objectionRows()).toEqual(['ana', 'lim']);
  }, 30000);
  it('mergeProposal keeps both writers’ new entries in every append-only list, each once', () => {
    const e = (accountId, at) => ({ accountId, at, endedAt: at, ended: 'withdrawn' });
    const base = { id: 'x', pastObjections: [e('old', '1')], pastApprovals: [], cancelled: [], retitles: [], history: [{ revision: 1 }], externalApprovals: [], reminders: [{ at: '2026-01-01' }] };
    const ours = { ...base, pastObjections: [...base.pastObjections, e('lim', '2')], pastApprovals: [e('lim', '2')], cancelled: [{ at: '2', byId: 'lim' }], retitles: [{ at: '2', byId: 'lim' }], history: [...base.history, { revision: 2 }], externalApprovals: [{ at: '2', email: 'a@x', sha256: 'h' }], reminders: [{ at: '2026-01-02' }, ...base.reminders] };
    const theirs = { ...base, pastObjections: [...base.pastObjections, e('ana', '3')], pastApprovals: [e('ana', '3')], cancelled: [{ at: '3', byId: 'ana' }], retitles: [{ at: '3', byId: 'ana' }], history: [...base.history, { revision: 2 }], externalApprovals: [{ at: '3', email: 'b@x', sha256: 'h' }], reminders: [{ at: '2026-01-03' }, ...base.reminders] };
    const out = mergeProposal(base, ours, theirs);
    expect(out.pastObjections.map((o) => o.accountId)).toEqual(['old', 'ana', 'lim']);
    expect(out.pastApprovals.map((o) => o.accountId)).toEqual(['ana', 'lim']);
    expect(out.cancelled.map((o) => o.byId)).toEqual(['ana', 'lim']);
    expect(out.retitles.map((o) => o.byId)).toEqual(['ana', 'lim']);
    expect(out.history.map((h) => h.revision)).toEqual([1, 2]); // one entry per revision, never two
    expect(out.externalApprovals.map((s) => s.email)).toEqual(['b@x', 'a@x']);
    expect(out.reminders.map((r) => r.at)).toEqual(['2026-01-03', '2026-01-02', '2026-01-01']); // newest first
    const many = Array.from({ length: REMINDERS_KEPT }, (_, k) => ({ at: `2026-02-${String(k + 1).padStart(2, '0')}` })).reverse();
    expect(mergeProposal({ reminders: many }, { reminders: [{ at: '2026-03-01' }, ...many] }, { reminders: many }).reminders).toHaveLength(REMINDERS_KEPT);
  });
});

describe('finding 4 · reminders', () => {
  it('M1 two Remind presses at once post one comment', async () => {
    const p = await propose();
    const [a, b] = await Promise.all([run('priya', 'Priya', () => handler.remind({ payload: { pageId: '1', proposalId: p.id } })), run('priya', 'Priya', () => handler.remind({ payload: { pageId: '1', proposalId: p.id } }))]);
    expect([a.error, b.error].filter(Boolean)).toEqual(['Reminded today already.']);
    expect(reminderComments('1')).toHaveLength(1);
    expect(stored().reminders).toHaveLength(1);
    expect(claimsLeft()).toEqual([]);
  }, 30000);
  it('M2 the hourly job never mentions an approver who approved after the job started', async () => {
    addPage({ id: '2' });
    const old = new Date(Date.now() - 9 * 86400000).toISOString();
    const age = (pageId) => editChanges(pageId, (x) => ({ ...x, createdAt: old }));
    await propose('1', { reviewers: [lim] }); age('1');
    const p2 = await propose('2', { reviewers: [lim] }); age('2');
    await run('lim', 'Lim Wei', () => handler.review({ payload: { pageId: '2', proposalId: p2.id, revision: 1, index: 0, verdict: 'ok' } }));
    // Lim approves page 2 while the job is still on page 1: the job's first write lands only after page 1's comment.
    const set = kvs.set;
    let approved = null;
    kvs.set = async (k, v, o) => {
      const out = await set(k, v, o);
      if (k.startsWith('proposal:1:') && !approved) approved = await run('lim', 'Lim Wei', () => handler.approve({ payload: { pageId: '2', proposalId: p2.id, revision: 1 } }));
      return out;
    };
    try { await remindApprovers(); } finally { kvs.set = set; }
    expect(approved?.error).toBeUndefined();
    expect(reminderComments('1')).toHaveLength(1);
    expect(stored('2').approvals.lim.revision).toBe(1);
    expect(reminderComments('2')).toEqual([]);
    expect(claimsLeft()).toEqual([]);
  }, 30000);
});
