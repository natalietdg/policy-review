// Round 38i: approve, object, review, replace approver, catch up and the Slack button take the change's claim; the
// scheduler re-checks approvals on the date; a delegation expires on its own timezone; space-wide records fan out ten
// at a time; a dead claim is taken over by one waiter only.
import { AsyncLocalStorage } from 'node:async_hooks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, apiModule, commentsOn, kvs, reset, state, editChanges } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, publishDue } = await import('../src/index.js');
const { delegateActive, reviewerFor, waitingReport } = await import('../src/proposals.js');

// Per-call identity: two calls racing each read their own caller, as two browsers would.
const als = new AsyncLocalStorage();
let fallback = { accountId: 'priya', displayName: 'Priya' };
const run = (accountId, displayName, fn) => als.run({ accountId, displayName }, fn);

const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const ana = { accountId: 'ana', name: 'Ana', role: 'Finance' };
const fee = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const WORDING_CHANGED = 'The wording changed since you opened this change · reload to see the new wording.';
const SETTLED = 'This change is already published, scheduled or withdrawn.';
const list = () => state.plain['proposals:1'];
const find = (id) => list().find((x) => x.id === id);
const types = (pageId = '1') => Object.keys(state.plain).filter((k) => k.startsWith(`chain:${pageId}:r:`)).sort().map((k) => state.plain[k].entry.type);
const claimsLeft = () => Object.keys(state.plain).filter((k) => k.startsWith('publishing:'));

beforeEach(() => {
  reset();
  Object.defineProperty(state, 'me', { get: () => als.getStore() ?? fallback, set: (v) => { fallback = v; }, configurable: true });
  fallback = { accountId: 'priya', displayName: 'Priya' };
  addPage({ id: '1' });
});
afterEach(() => vi.useRealTimers());

const propose = (payload) => run('priya', 'Priya', async () => (await handler.propose({ payload: { pageId: '1', title: 'Fee', changes: [fee], reviewers: [lim, ana], reason: 'Costs', ...payload } })).proposal);
const tickAndApprove = (p, r) => run(r.accountId, r.name, async () => {
  await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
  return handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
});
async function readyTwo(extra = {}) {
  const p = await propose(extra);
  for (const r of [lim, ana]) await tickAndApprove(p, r);
  return p;
}
const publishNow = (p) => run('bob', 'Bob', () => handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } }));

describe('C1–C3 · a reviewer action racing Publish waits for it, then is refused', () => {
  it('C1 an objection never lands on the change Publish just merged', async () => {
    const p = await readyTwo();
    const [m, o] = await Promise.all([publishNow(p), run('ana', 'Ana', () => handler.object({ payload: { pageId: '1', proposalId: p.id, reason: 'Too steep' } }))]);
    expect(m.error).toBeUndefined();
    expect(o.error).toBe(SETTLED);
    expect(find(p.id).merged.version).toBe(8);
    expect(find(p.id).objections ?? {}).toEqual({});
    expect(types()).not.toContain('objection');
    expect(commentsOn('1').filter((c) => c.includes('objects'))).toEqual([]);
    expect(state.plain['receipts:1'][0].approvedBy.map((a) => a.name ?? a)).toEqual(['Lim Wei', 'Ana']);
    expect(claimsLeft()).toEqual([]);
  }, 30000);
  it('C2 an untick never takes back an approval after Publish', async () => {
    const p = await readyTwo();
    const [m, r] = await Promise.all([publishNow(p), run('ana', 'Ana', () => handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'no', reason: 'wait' } }))]);
    expect(m.error).toBeUndefined();
    expect(r.error).toBe('This change is not under review.');
    expect(Object.keys(find(p.id).approvals).sort()).toEqual(['ana', 'lim']);
    expect(types()).not.toContain('approval withdrawn');
  }, 30000);
  it('C3 an approver is never replaced on a published change', async () => {
    const p = await readyTwo();
    const [m, r] = await Promise.all([publishNow(p), run('priya', 'Priya', () => handler.replaceApprover({ payload: { pageId: '1', proposalId: p.id, fromId: 'ana', to: { accountId: 'zed', name: 'Zed' } } }))]);
    expect(m.error).toBeUndefined();
    expect(r.error).toBe(SETTLED);
    expect(find(p.id).reviewers.map((x) => x.accountId)).toEqual(['lim', 'ana']);
  }, 30000);
  it('catch up racing Publish is refused once it published', async () => {
    const p = await readyTwo();
    const [m, r] = await Promise.all([publishNow(p), run('priya', 'Priya', () => handler.rebase({ payload: { pageId: '1', proposalId: p.id } }))]);
    expect(m.error).toBeUndefined();
    // Catch up ran first (nothing to carry) or second (refused): never a write over the merged record.
    if (r.error) expect(r.error).toBe(SETTLED);
    expect(find(p.id).merged.version).toBe(8);
  }, 30000);
});

describe('C4 · approve racing a reword', () => {
  it('approve never says ok for wording that changed under it', async () => {
    const p = await propose({ reviewers: [lim] });
    await run('lim', 'Lim Wei', () => handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'ok' } }));
    const [a, r] = await Promise.all([
      run('lim', 'Lim Wei', () => handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: 1 } })),
      run('priya', 'Priya', () => handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [{ ...fee, newText: 'The support fee is RM 99 per seat a month.' }] } })),
    ]);
    expect(r.error).toBeUndefined();
    expect(find(p.id).revision).toBe(2);
    // Either the approval landed first and the reword then cleared it, or the approve saw the reword and refused.
    if (a.error) expect(a.error).toBe(WORDING_CHANGED);
    else expect(types().indexOf('approval')).toBeLessThan(types().indexOf('reworded'));
    expect(find(p.id).approvals.lim?.revision === 2).toBe(false);
  }, 30000);
  it('the Slack button racing a reword takes the claim and never approves the new wording', async () => {
    const p = await propose({ reviewers: [lim] });
    await kvs.set('slack:code:LIMLIM', { slackUserId: 'U111', expires: Date.now() + 600000, pending: { pageId: '1', proposalId: p.id, revision: 1 } });
    const claimed = [];
    const set = kvs.set;
    kvs.set = async (k, v, o) => { if (k.startsWith('publishing:')) claimed.push(k); return set(k, v, o); };
    try {
      await Promise.all([
        run('lim', 'Lim Wei', () => handler.pairSlack({ payload: { slackUserId: 'LIMLIM' } })),
        run('priya', 'Priya', () => handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [{ ...fee, newText: 'The support fee is RM 99 per seat a month.' }] } })),
      ]);
    } finally { kvs.set = set; }
    expect(claimed.filter((k) => k === `publishing:1:${p.id}`).length).toBeGreaterThanOrEqual(2); // the reword's and the press's
    expect(find(p.id).revision).toBe(2);
    expect(find(p.id).approvals.lim?.revision === 2).toBe(false);
    expect(claimsLeft()).toEqual([]);
  }, 30000);
});

describe('C5 · no claimed path waits on itself', () => {
  it('the last approval (ready comment and channel line under the claim) finishes quickly and frees the claim', async () => {
    const p = await propose({ reviewers: [lim] });
    const t = Date.now();
    const a = await tickAndApprove(p, lim);
    expect(a.error).toBeUndefined();
    expect(Date.now() - t).toBeLessThan(5000); // a self-wait would hit the 12 s claim timeout
    expect(commentsOn('1').some((c) => c.includes('approved by everyone'))).toBe(true);
    expect(claimsLeft()).toEqual([]);
  }, 30000);
});

describe('C9 · on the date the scheduler re-checks approvals', () => {
  const schedule = async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00Z'));
    const p = await readyTwo({ effectiveDate: '2026-11-03' });
    const m = await run('priya', 'Priya', () => handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } }));
    expect(m.proposal.scheduled.at).toBe('2026-11-03');
    return p;
  };
  const runOnTheDate = async () => { vi.setSystemTime(new Date('2026-11-03T01:00:00Z')); vi.useRealTimers(); await publishDue(); };
  it('an object on a scheduled change is refused; one already stored stops the publish', async () => {
    const p = await schedule();
    expect((await run('ana', 'Ana', () => handler.object({ payload: { pageId: '1', proposalId: p.id, reason: 'Too steep' } }))).error).toBe(SETTLED);
    // An objection stored on the scheduled change anyway (an older build, a write that slipped past): never published over.
    editChanges('1', (x) => { x.objections = { ana: { reason: 'Too steep', at: '2026-11-02T10:00:00Z' } }; });
    await runOnTheDate();
    const after = find(p.id);
    expect(after.merged).toBeFalsy();
    expect(state.pages['1'].storage).toContain('RM 40');
    expect(after.scheduled.error).toBe('an approver objected after it was scheduled');
    expect(types().at(-1)).toBe('publish stopped');
    expect(commentsOn('1').at(-1)).toContain('did not run: an approver objected after it was scheduled');
  }, 30000);
  it('an untick on a scheduled change is refused; a missing approval stops the publish', async () => {
    const p = await schedule();
    expect((await run('ana', 'Ana', () => handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'no', reason: 'wait' } }))).error).toBe('This change is not under review.');
    editChanges('1', (x) => { delete x.approvals.ana; });
    await runOnTheDate();
    const after = find(p.id);
    expect(after.merged).toBeFalsy();
    expect(state.pages['1'].storage).toContain('RM 40');
    expect(after.scheduled.error).toBe('not every approver has approved this wording');
  }, 30000);
  it('the stopped publish can be set aside, which reopens review', async () => {
    const p = await schedule();
    editChanges('1', (x) => { delete x.approvals.ana; });
    await runOnTheDate();
    const u = await run('priya', 'Priya', () => handler.unschedule({ payload: { pageId: '1', proposalId: p.id, reason: 'Ana to look again' } }));
    expect(u.error).toBeUndefined();
    expect((await tickAndApprove(find(p.id), ana)).error).toBeUndefined();
    expect(find(p.id).approvals.ana.revision).toBe(1);
  }, 30000);
});

describe('C8 · a delegation runs to the end of its last day where it was set', () => {
  it('until 2026-12-08 at UTC-5: Ana reviews for Lim at 21:00 local on the 8th (02:00 UTC on the 9th)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-08T12:00:00Z'));
    const p = await propose({ reviewers: [lim] });
    expect((await run('lim', 'Lim Wei', () => handler.delegate({ payload: { to: { accountId: 'ana', name: 'Ana' }, until: '2026-12-08', tzOffsetMinutes: 300 } }))).error).toBeUndefined();
    vi.setSystemTime(new Date('2026-12-09T02:00:00Z'));
    const pg = await run('ana', 'Ana', () => handler.page({ payload: { pageId: '1' }, context: {} }));
    expect(pg.standing.lim.accountId).toBe('ana');
    expect((await run('ana', 'Ana', () => handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'ok' } }))).error).toBeUndefined();
    vi.setSystemTime(new Date('2026-12-09T05:01:00Z')); // 00:01 on the 9th in UTC-5: over
    expect((await run('ana', 'Ana', () => handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'ok' } }))).error).toBe('Only a named approver can review this change.');
  });
  it('the panel helper and the waiting report use the same offset', () => {
    const d = { accountId: 'ana', name: 'Ana', until: '2026-12-08', tzOffsetMinutes: 300 };
    const p = { id: 'x', revision: 1, reviewers: [lim], approvals: {}, changes: [fee], createdAt: '2026-12-01T00:00:00Z' };
    const at = Date.parse('2026-12-09T02:00:00Z');
    expect(delegateActive(d, at)).toBe(true);
    expect(reviewerFor(p, 'ana', { lim: d }, at)?.reviewer.accountId).toBe('lim');
    const [row] = waitingReport([{ pageId: '1', title: 'Page', proposals: [p] }], '2026-12-09T02:00:00.000Z', 7, { lim: d });
    expect(row.pending[0].delegate).toBe('ana');
    expect(delegateActive(d, Date.parse('2026-12-09T05:01:00Z'))).toBe(false);
  });
});

describe('S · a space-wide record reaches every page in the space, ten at a time', () => {
  it('300 pages at 30 ms storage and 150 ms Confluence: well inside the resolver limit, a failed read retried then listed', async () => {
    const N = 300;
    for (let i = 2; i <= N; i++) { addPage({ id: String(i), spaceId: state.pages['1'].spaceId }); state.plain[`chain:${i}:head`] = { count: 0 }; state.plain[`proposals:${i}`] = []; }
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const orig = { get: kvs.get, set: kvs.set, delete: kvs.delete };
    for (const k of Object.keys(orig)) kvs[k] = async (...a) => { await sleep(30); return orig[k](...a); };
    let inFlight = 0, peak = 0;
    const flaky = { '7': 1, '9': 2 }; // page 7 fails once (retried), page 9 fails twice (listed)
    const { asUser, asApp } = apiModule.default;
    const wrap = (c) => ({ ...c, requestConfluence: async (path, init) => {
      inFlight++; peak = Math.max(peak, inFlight);
      try {
        await sleep(150);
        const id = String(path).match(/pages\/(\d+)\?body-format/)?.[1];
        if (id && flaky[id] > 0) { flaky[id] -= 1; return { ok: false, status: 503, json: async () => ({}) }; }
        return await c.requestConfluence(path, init);
      } finally { inFlight--; }
    } });
    apiModule.default.asUser = () => wrap(asUser()); apiModule.default.asApp = () => wrap(asApp());
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const t = Date.now();
      const r = await run('priya', 'Priya', () => handler.spaceLock({ payload: { pageId: '1', on: true } }));
      const ms = Date.now() - t;
      expect(r.error).toBeUndefined();
      expect(ms).toBeLessThan(20000);
      expect(peak).toBeLessThanOrEqual(10);
      const recorded = Object.keys(state.plain).filter((k) => /^chain:\d+:r:/.test(k)).map((k) => k.split(':')[1]);
      expect(new Set(recorded).size).toBe(N - 1); // every page but 9
      expect(recorded).toContain('7');
      expect(recorded).not.toContain('9');
      expect(warn.mock.calls.some(([m]) => /not reached: 9$/.test(m))).toBe(true);
    } finally {
      Object.assign(kvs, orig); apiModule.default.asUser = asUser; apiModule.default.asApp = asApp; warn.mockRestore();
    }
  }, 60000);
});

describe('C7 · a dead claim is taken over by one waiter only', () => {
  it('two waiters at once: the dead claim is freed once and the two run one after the other', async () => {
    const p = await readyTwo({ effectiveDate: '2099-01-01' });
    await run('priya', 'Priya', () => handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } }));
    const key = `publishing:1:${p.id}`;
    state.plain[key] = { at: Date.now() - 5 * 60 * 1000, owner: 'dead' };
    // Who set each claim and who freed it, by the caller's own identity: a live claim is only ever freed by its holder.
    const holderOf = { dead: 'nobody' }, freed = [];
    const { set, delete: del } = kvs;
    kvs.set = async (k, v, o) => { const r = await set(k, v, o); if (k === key) holderOf[v.owner] = als.getStore()?.accountId; return r; };
    let deletes = 0;
    // The second delete is slowed, the window in which a second waiter used to free the winner's live claim.
    kvs.delete = async (k) => { if (k === key) { deletes += 1; if (deletes === 2) await new Promise((r) => setTimeout(r, 30)); const owner = state.plain[k]?.owner; freed.push({ owner, holder: holderOf[owner], by: als.getStore()?.accountId }); } return del(k); };
    let u, w;
    try {
      [u, w] = await Promise.all([
        run('lim', 'Lim Wei', () => handler.unschedule({ payload: { pageId: '1', proposalId: p.id, reason: 'later' } })),
        run('priya', 'Priya', () => handler.withdraw({ payload: { pageId: '1', proposalId: p.id, reason: 'gone' } })),
      ]);
    } finally { kvs.set = set; kvs.delete = del; }
    expect(freed.filter((f) => f.owner === 'dead')).toHaveLength(1);
    expect(freed.filter((f) => f.owner !== 'dead' && f.by !== f.holder)).toEqual([]);
    expect([u.error, w.error].filter(Boolean).length).toBeLessThanOrEqual(1);
    expect(find(p.id).withdrawn).toBeTruthy();
    expect(claimsLeft()).toEqual([]);
  }, 30000);
});
