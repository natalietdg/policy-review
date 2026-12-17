// Round 38k: Slack's Approve press is answered at once and approved in the background, through the slack-approve queue.
import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, deliver, eventsModule, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
vi.mock('@forge/events', async () => (await import('./forge-fake.js')).eventsModule);
const { handler, slackApproveConsumer, slackEvents } = await import('../src/index.js');

const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const ana = { accountId: 'ana', name: 'Ana', role: 'Finance' };
const fee = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const RESPONSE_URL = 'https://hooks.slack.com/actions/x';
let actionTs = 0;
const press = (user, value) => {
  const body = `payload=${encodeURIComponent(JSON.stringify({ type: 'block_actions', user: { id: user }, trigger_id: `t${actionTs}`, response_url: RESPONSE_URL, actions: [{ action_id: 'approve', value, action_ts: `1765000000.${++actionTs}` }] }))}`;
  const ts = String(Math.floor(Date.now() / 1000));
  return { method: 'POST', body, headers: { 'x-slack-request-timestamp': ts, 'x-slack-signature': `v0=${createHmac('sha256', 'shh').update(`v0:${ts}:${body}`).digest('hex')}` } };
};
const replies = () => state.posts.filter((x) => x.url === RESPONSE_URL).map((x) => x.body);
const approvals = () => Object.keys(state.plain).filter((k) => k.startsWith('chain:1:r:')).map((k) => state.plain[k].entry).filter((e) => e.type === 'approval');
const stored = () => state.plain['proposals:1'][0];

beforeEach(() => {
  reset();
  addPage({ id: '1' });
  state.secrets.channels.signingSecret = 'shh';
  state.plain['slack:user:ULIM'] = { accountId: 'lim', name: 'Lim Wei' };
});
const propose = async () => (await handler.propose({ payload: { pageId: '1', title: 'Fee', changes: [fee], reviewers: [lim, ana], reason: 'Costs' } })).proposal;

describe('the trigger answers Slack before the approval runs', () => {
  it('returns 200 at once while the change is claimed, queues the press and records nothing yet', async () => {
    const p = await propose();
    state.posts = [];
    state.plain[`publishing:1:${p.id}`] = { at: Date.now(), owner: 'board' }; // an approval now would wait ~12 s
    const started = Date.now();
    const res = await slackEvents(press('ULIM', `1|${p.id}|1`));
    expect(Date.now() - started).toBeLessThan(500);
    expect(res.statusCode).toBe(200);
    expect(state.queued).toHaveLength(1);
    expect(state.queued[0]).toMatchObject({ queueName: 'slack-approve', body: { kind: 'approve', slackUserId: 'ULIM', pending: { pageId: '1', proposalId: p.id, revision: 1, responseUrl: RESPONSE_URL } } });
    expect(approvals()).toEqual([]);
    expect(replies()).toEqual([]);
  });

  it('an unsigned press queues nothing', async () => {
    const p = await propose();
    const req = press('ULIM', `1|${p.id}|1`);
    req.headers['x-slack-signature'] = 'v0=bad';
    expect((await slackEvents(req)).statusCode).not.toBe(200);
    expect(state.queued).toEqual([]);
  });

  it('a press the queue refuses tells the presser to press again, and still answers 200', async () => {
    const p = await propose();
    state.posts = [];
    const push = vi.spyOn(eventsModule.Queue.prototype, 'push').mockRejectedValueOnce(new Error('rate limited'));
    const res = await slackEvents(press('ULIM', `1|${p.id}|1`));
    push.mockRestore();
    expect(res.statusCode).toBe(200);
    expect(replies()).toEqual([{ response_type: 'ephemeral', replace_original: false, text: 'Your approval was not recorded. Press Approve again in a minute.' }]);
  });
});

describe('the consumer approves and replies through response_url', () => {
  it('records the approval and posts the approved line in the channel', async () => {
    const p = await propose();
    state.posts = [];
    await slackEvents(press('ULIM', `1|${p.id}|1`));
    expect(await deliver(slackApproveConsumer)).toBe(1);
    expect(stored().approvals.lim).toMatchObject({ revision: 1, via: 'slack' });
    expect(replies()).toHaveLength(1);
    expect(replies()[0]).toMatchObject({ response_type: 'in_channel', replace_original: false });
    expect(replies()[0].text).toMatch(/approved by Legal \(Lim Wei\) from Slack · still waiting on Finance \(Ana\)/);
  });

  it('a press delivered twice records once and replies once', async () => {
    const p = await propose();
    state.posts = [];
    await slackEvents(press('ULIM', `1|${p.id}|1`));
    await deliver(slackApproveConsumer, { times: 2 });
    expect(approvals()).toHaveLength(1);
    expect(replies()).toHaveLength(1);
    expect(replies()[0].response_type).toBe('in_channel');
  });

  it('a second press (new action) still gets "Already approved", only to the presser', async () => {
    const p = await propose();
    await slackEvents(press('ULIM', `1|${p.id}|1`));
    await slackEvents(press('ULIM', `1|${p.id}|1`));
    state.posts = [];
    await deliver(slackApproveConsumer);
    expect(approvals()).toHaveLength(1);
    expect(replies().map((r) => r.response_type)).toEqual(['in_channel', 'ephemeral']);
    expect(replies()[1].text).toMatch(/^Already approved/);
  });

  it('waits for a claim another action holds, then approves', async () => {
    const p = await propose();
    state.posts = [];
    await slackEvents(press('ULIM', `1|${p.id}|1`));
    state.plain[`publishing:1:${p.id}`] = { at: Date.now(), owner: 'board' };
    setTimeout(() => { delete state.plain[`publishing:1:${p.id}`]; }, 1000);
    const started = Date.now();
    await deliver(slackApproveConsumer);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(stored().approvals.lim.revision).toBe(1);
    expect(replies().map((r) => r.response_type)).toEqual(['in_channel']);
  }, 20000);

  it('an unlinked presser gets their pair code privately, and the press is held for it', async () => {
    const p = await propose();
    state.posts = [];
    await slackEvents(press('UNOBODY', `1|${p.id}|1`));
    await deliver(slackApproveConsumer);
    expect(replies()).toHaveLength(1);
    expect(replies()[0]).toMatchObject({ response_type: 'ephemeral', replace_original: false });
    const code = /\*([A-Z0-9]{6})\*/.exec(replies()[0].text)[1];
    expect(state.plain[`slack:code:${code}`]).toMatchObject({ slackUserId: 'UNOBODY', pending: { proposalId: p.id, responseUrl: RESPONSE_URL } });
    expect(approvals()).toEqual([]);
  });

  it('a refusal (not a named approver) is ephemeral', async () => {
    const p = await propose();
    state.plain['slack:user:UGRACE'] = { accountId: 'grace', name: 'Grace' };
    state.posts = [];
    await slackEvents(press('UGRACE', `1|${p.id}|1`));
    await deliver(slackApproveConsumer);
    expect(replies()).toHaveLength(1);
    expect(replies()[0]).toMatchObject({ response_type: 'ephemeral', replace_original: false, text: expect.stringMatching(/^Only a named approver can approve/) });
  });

  it('a failure inside the consumer is logged and reaches the presser, ephemeral', async () => {
    const p = await propose();
    state.posts = [];
    await slackEvents(press('ULIM', `1|${p.id}|1`));
    delete state.pages['1']; // the page read inside the approval now fails
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    await deliver(slackApproveConsumer);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining(`slack approve ${p.id}:`));
    logged.mockRestore();
    expect(replies()).toEqual([{ response_type: 'ephemeral', replace_original: false, text: 'Your approval was not recorded: something went wrong on our side. Press Approve again in a minute.' }]);
    expect(approvals()).toEqual([]);
  });
});
