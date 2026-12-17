// Five permission gaps where the app acted as itself without asking about the person (AUDIT #91).
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, deliver, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
vi.mock('@forge/events', async () => (await import('./forge-fake.js')).eventsModule);
const { handler, slackApproveConsumer, slackEvents, publishDue } = await import('../src/index.js');
const { chainState } = await import('../src/chain.js');

const change = [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 0.' }];
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const at = (iso) => vi.setSystemTime(new Date(iso));
const stored = (id) => Object.entries(state.plain).filter(([k]) => k.startsWith('proposal:1:')).map(([, v]) => v).find((x) => x.id === id) ?? state.plain['proposals:1']?.find((x) => x.id === id);
const propose = async (extra = {}) => { as('priya', 'Priya'); return handler.propose({ payload: { pageId: '1', title: 'Fee change', changes: change, reviewers: [lim], effectiveDate: null, reason: 'Costs', ...extra } }); };
const slackReplies = () => state.posts.filter((p) => p.url === 'https://hooks.slack.com/actions/x').map((p) => p.body.text);
async function pressApprove(p, slackUser = 'ULIM0001') {
  const body = `payload=${encodeURIComponent(JSON.stringify({ type: 'block_actions', user: { id: slackUser }, response_url: 'https://hooks.slack.com/actions/x', actions: [{ action_id: 'approve', value: `1|${p.id}|${p.revision}`, action_ts: String(Math.random()) }] }))}`;
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = `v0=${createHmac('sha256', 'shh').update(`v0:${ts}:${body}`).digest('hex')}`;
  await slackEvents({ method: 'POST', body, headers: { 'x-slack-request-timestamp': ts, 'x-slack-signature': sig } });
  await deliver(slackApproveConsumer);
}
// A change Lim approved on the board, scheduled by Priya for 2026-11-03.
async function scheduled(extra = {}) {
  const { proposal: p } = await propose({ effectiveDate: '2026-11-03', ...extra });
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
  as('priya', 'Priya');
  const m = await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
  expect(m.proposal.scheduled.byId).toBe('priya');
  return p;
}

beforeEach(() => { reset(); addPage(); vi.useFakeTimers({ toFake: ['Date'] }); at('2026-11-02T09:00:00.000Z'); });
afterEach(() => vi.useRealTimers());

describe('1 · Slack Approve checks the person can still see the page', () => {
  beforeEach(() => { state.secrets.channels.signingSecret = 'shh'; state.plain['slack:user:ULIM0001'] = { accountId: 'lim', name: 'Lim Wei' }; });
  it('an approver who lost view rights records nothing and is told why', async () => {
    const { proposal: p } = await propose();
    state.cannotView = ['lim'];
    await pressApprove(p);
    expect(stored(p.id).approvals?.lim).toBeUndefined();
    expect(slackReplies().at(-1)).toBe("You can't see this page anymore, so your approval wasn't recorded.");
    expect(state.permissionChecks).toContainEqual({ pageId: '1', accountId: 'lim', operation: 'read' });
  });
  it('an approver who can see the page still approves from Slack', async () => {
    const { proposal: p } = await propose();
    await pressApprove(p);
    expect(stored(p.id).approvals.lim).toMatchObject({ via: 'slack', revision: 1 });
  });
  it('when Confluence will not answer the check, nothing is recorded', async () => {
    const { proposal: p } = await propose();
    state.permissionCheckFails = true;
    await pressApprove(p);
    expect(stored(p.id).approvals?.lim).toBeUndefined();
    expect(slackReplies().at(-1)).toMatch(/approval wasn't recorded/);
  });
});

describe('2 · Save pack so far needs create rights in the space', () => {
  const seed = () => {
    state.plain['receipts:1'] = [{ id: '1-1:0', version: 8, proposalId: '1-1', title: 'Fee', newText: 'Sentence on 1', oldText: null, proposedBy: 'Priya', approvedBy: [], mergedAt: '2026-11-01T09:00:00.000Z' }];
    state.plain['proposals:1'] = [];
  };
  it('an editor of the page who cannot create pages in the space gets a plain error and no page', async () => {
    seed();
    state.cannotCreateIn = ['S1'];
    const res = await handler.savePackSoFar({ payload: { pageId: '1' } });
    expect(res.error).toBe("You can't create pages in this space, so the pack wasn't saved.");
    expect(state.created).toHaveLength(0);
  });
  it('someone who can create pages there saves it', async () => {
    seed();
    const res = await handler.savePackSoFar({ payload: { pageId: '1' } });
    expect(res.error).toBeUndefined();
    expect(state.created).toHaveLength(1);
  });
});

describe('3 · approver account ids are checked and escaped', () => {
  it('an approver id outside the Atlassian format is refused at propose', async () => {
    const r = await propose({ reviewers: [{ accountId: 'x" /><ac:structured-macro', name: 'Mallory', role: '' }] });
    expect(r.error).toBe('One of the people picked is not a valid Atlassian account.');
    expect(state.comments).toHaveLength(0);
  });
  it('a notified person with a bad id is refused too', async () => {
    const r = await propose({ notify: [{ type: 'user', accountId: 'a'.repeat(129), name: 'Long' }] });
    expect(r.error).toBe('One of the people picked is not a valid Atlassian account.');
  });
  it('a real account id format passes', async () => {
    const r = await propose({ reviewers: [{ accountId: '712020:3f2a-bc_9', name: 'Lim', role: 'Legal' }] });
    expect(r.error).toBeUndefined();
  });
  it('an id already in storage is escaped inside the mention', async () => {
    const { proposal: p } = await propose();
    state.plain['audience:1'] = [{ accountId: 'bad"id<x>', name: 'Odd' }];
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    const told = state.comments.map((c) => c.body.value).find((v) => v.includes('is in force'));
    expect(told).toContain('ri:account-id="bad&quot;id&lt;x&gt;"');
    expect(told).not.toContain('bad"id');
  });
  it('delegate and replace refuse a bad id', async () => {
    const { proposal: p } = await propose();
    expect((await handler.replaceApprover({ payload: { pageId: '1', proposalId: p.id, fromId: 'lim', to: { accountId: 'a b', name: 'X' } } })).error).toBe('One of the people picked is not a valid Atlassian account.');
    expect((await handler.replaceEverywhere({ payload: { fromId: 'lim', to: { accountId: '<x>', name: 'X' } } })).error).toBe('One of the people picked is not a valid Atlassian account.');
    expect((await handler.delegate({ payload: { to: { accountId: 'x"y', name: 'X' } } })).error).toBe('One of the people picked is not a valid Atlassian account.');
  });
});

describe('5 · the scheduled publish checks the proposer again on the date', () => {
  it('a proposer who lost edit rights stops the publish, and the stop is told and recorded', async () => {
    const p = await scheduled();
    state.cannotEdit = ['priya'];
    const before = state.pages['1'].version;
    at('2026-11-03T09:00:00.000Z'); await publishDue();
    expect(state.pages['1'].version).toBe(before);
    expect(stored(p.id).scheduled.error).toBe('the proposer can no longer edit this page');
    expect(state.comments.at(-1).body.value).toContain('did not run: the proposer can no longer edit this page');
    expect((await chainState('1')).records.map((r) => r.entry).at(-1)).toMatchObject({ type: 'publish stopped', reason: 'the proposer can no longer edit this page' });
    expect(state.permissionChecks).toContainEqual({ pageId: '1', accountId: 'priya', operation: 'update' });
  });
  it('a proposer who can still edit gets the page published', async () => {
    await scheduled();
    const before = state.pages['1'].version;
    at('2026-11-03T09:00:00.000Z'); await publishDue();
    expect(state.pages['1'].version).toBe(before + 1);
  });
  it('a check Confluence will not answer waits for the next hour instead of publishing', async () => {
    const p = await scheduled();
    state.permissionCheckFails = true;
    const before = state.pages['1'].version;
    at('2026-11-03T09:00:00.000Z'); await publishDue();
    expect(state.pages['1'].version).toBe(before);
    expect(stored(p.id).scheduled.error).toBeUndefined();
    expect(stored(p.id).scheduled.retryingSince).toBeTruthy();
  });
  it('Jira issues the proposer cannot browse are skipped and named in the publish record', async () => {
    await scheduled({ notify: [{ type: 'issue', key: 'KAN-7' }, { type: 'issue', key: 'KAN-8' }] });
    state.cannotBrowse = { priya: ['KAN-7'] };
    state.jiraComments = []; state.jiraFlags = {}; // the scheduling run told both, as the proposer
    at('2026-11-03T09:00:00.000Z'); await publishDue();
    expect(state.jiraComments.map((c) => c.key)).toEqual(['KAN-8']);
    expect(state.jiraFlags['KAN-7']).toBeUndefined();
    const published = (await chainState('1')).records.map((r) => r.entry).find((e) => e.type === 'published');
    expect(published.jiraSkipped).toEqual(['KAN-7']);
  });
});
