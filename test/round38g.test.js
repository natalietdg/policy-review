// Round 38g: a stopped publish can be published again, cancelled or caught up; a replayed Slack refusal reads as plain
// text on the board; an approval with no ticks counts as ticked everywhere verdicts are read.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, kvs, reset, state, editChanges } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');
const { rememberHome, slackPlain } = await import('../src/channels.js');
const { approve, carryVerdicts, newProposal, receiptsFor, reviewState, revise, verdictsAt } = await import('../src/proposals.js');

const as = (accountId, displayName = accountId) => { state.me = { accountId, displayName }; };
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const changes = [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' }];
const STOP = 'Confluence kept refusing for a day (503); publish it by hand or schedule it again';
const stored = () => state.plain['proposals:1'][0];

// Proposed, approved by Lim, scheduled for tomorrow, then stopped after a day of refusals.
async function stoppedPublish() {
  as('priya', 'Priya');
  const p = (await handler.propose({ payload: { pageId: '1', title: 'Fee', changes, reviewers: [lim], effectiveDate: '2026-11-03', reason: 'Costs' } })).proposal;
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: 1 } });
  as('priya', 'Priya');
  await handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } });
  editChanges('1', (x) => ({ ...x, scheduled: { ...x.scheduled, error: STOP } }));
  return p;
}

beforeEach(() => { reset(); addPage({ id: '1' }); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z')); });
afterEach(() => vi.useRealTimers());

describe('1 · a stopped publish is not a dead end', () => {
  it('is ready again, while a publish still waiting in the queue is not', async () => {
    await stoppedPublish();
    expect(reviewState(stored()).ready).toBe(true);
    expect(reviewState({ ...stored(), scheduled: { ...stored().scheduled, error: undefined } }).ready).toBe(false);
  });
  it('publishes by hand, clears the stop and keeps it on the record', async () => {
    const p = await stoppedPublish();
    vi.setSystemTime(new Date('2026-11-04T09:00:00.000Z'));
    const r = await handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } });
    expect(r.error).toBeUndefined();
    expect(stored().merged).toBeTruthy();
    expect(stored().scheduled).toBeNull();
    expect(stored().cancelled.at(-1)).toMatchObject({ by: 'Priya', was: '2026-11-03', reason: `publish stopped: ${STOP} · published by hand` });
  });
  it('schedules again when the effective date is still ahead, with no error left on it', async () => {
    const p = await stoppedPublish();
    const r = await handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 0 } });
    expect(r.error).toBeUndefined();
    expect(stored().scheduled).toMatchObject({ at: '2026-11-03', by: 'Priya' });
    expect(stored().scheduled.error).toBeUndefined();
    expect(stored().cancelled.at(-1).reason).toMatch(/· scheduled again$/);
    expect(state.plain['scheduled:merges']).toEqual([{ pageId: '1', proposalId: p.id }]);
  });
  it('can be cancelled, after which it is ready to publish', async () => {
    const p = await stoppedPublish();
    expect((await handler.unschedule({ payload: { pageId: '1', proposalId: p.id, reason: 'Try again next week' } })).error).toBeUndefined();
    expect(stored().scheduled).toBeNull();
    expect(reviewState(stored()).ready).toBe(true);
  });
});

describe('2 · a stopped publish that fell behind the page can catch up', () => {
  it('rebase agrees with the panel: refused only while the publish waits in the queue', async () => {
    const p = await stoppedPublish();
    state.pages['1'] = { ...state.pages['1'], version: state.pages['1'].version + 1 };
    const r = await handler.rebase({ payload: { pageId: '1', proposalId: p.id } });
    expect(r.error).toBeUndefined();
    expect(stored().baseVersion).toBe(state.pages['1'].version);
    editChanges('1', (x) => ({ ...x, scheduled: { at: '2026-11-03', by: 'Priya', byId: 'priya' } }));
    expect((await handler.rebase({ payload: { pageId: '1', proposalId: p.id } })).error).toBe('This change is already published, scheduled or withdrawn.');
  });
});

describe('3 · a replayed Slack refusal reads as plain text on the board', () => {
  it('unwraps <url|label> to the label and <url> to the url', () => {
    expect(slackPlain('Read it <https://acme.atlassian.net/wiki/board|on the board> first.')).toBe('Read it on the board first.');
    expect(slackPlain('See <https://acme.atlassian.net/wiki/board>.')).toBe('See https://acme.atlassian.net/wiki/board.');
    expect(slackPlain('No links here.')).toBe('No links here.');
  });
  it('pairSlack returns the wording-changed refusal without Slack markup', async () => {
    await rememberHome('https://acme.atlassian.net/wiki/apps/x/y/board');
    as('priya', 'Priya');
    const p = (await handler.propose({ payload: { pageId: '1', title: 'Fee', changes, reviewers: [lim], effectiveDate: null, reason: 'Costs' } })).proposal;
    await handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [{ ...changes[0], newText: 'The support fee is RM 65 per seat a month.' }] } });
    await kvs.set('slack:code:ABCDEF', { slackUserId: 'U1', expires: Date.now() + 600000, pending: { pageId: '1', proposalId: p.id, revision: 1 } });
    as('lim', 'Lim Wei');
    const { replayed } = await handler.pairSlack({ payload: { slackUserId: 'ABCDEF' } });
    expect(replayed).toBe('The wording changed since this was posted. Read the current wording on the board before approving.');
  });
});

describe('4 · an approval with no ticks counts as every sentence ticked', () => {
  const two = [...changes, { oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 14 days.' }];
  // An older Slack press: an approval on record, no verdicts.
  const tickless = () => approve(newProposal({ id: '1-1', pageId: '1', baseVersion: 1, title: 'Fee', author: 'Priya', authorId: 'priya', changes: two, reviewers: [lim], at: 't0' }), lim, 't1');
  it('verdictsAt reads it as Looks right on each sentence', () => {
    expect(Object.values(verdictsAt(tickless(), 'lim')).map((v) => v.verdict)).toEqual(['ok', 'ok']);
  });
  it('a reword carries the ticks on the sentences it leaves alone', () => {
    const p = tickless();
    const next = [two[0], { ...two[1], newText: 'Invoices are payable within 21 days.' }];
    expect(carryVerdicts(p, next, 2)).toEqual({ lim: { revision: 2, sentences: { 0: { verdict: 'ok', at: 't1' } } } });
    expect(Object.keys(revise(p, next, 't2').verdicts.lim.sentences)).toEqual(['0']);
  });
  it('the receipt lists who reviewed each sentence', () => {
    const r = receiptsFor(tickless(), { version: 2, at: 't9', by: 'Priya', byId: 'priya' });
    expect(r.map((x) => x.reviewedBy)).toEqual([[{ name: 'Lim Wei', role: 'Legal', at: 't1' }], [{ name: 'Lim Wei', role: 'Legal', at: 't1' }]]);
  });
});
