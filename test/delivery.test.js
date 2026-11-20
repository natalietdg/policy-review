// Round 10 · outcome lens, item 2: each event reaches the person who must act, by a page mention Confluence notifies,
// and every channel post opens with what changed, what is needed and by when. Each test failed before its fix.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, commentsOn, reset, slackTexts, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, deliverOnce } = await import('../src/index.js');
const { headline, whatChanged } = await import('../src/delivery.js');

const reviewers = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }, { accountId: 'dana', name: 'Dana Ong', role: 'HR' }];
const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
async function propose(effectiveDate = '2099-12-01', extra = {}) {
  as('priya', 'Priya');
  const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers, effectiveDate, reason: 'Costs rose', ...extra } });
  return proposal;
}
async function approveAs(id, accountId, name) {
  as(accountId, name);
  await handler.review({ payload: { pageId: '1', proposalId: id, index: 0, verdict: 'ok' } });
  return handler.approve({ payload: { pageId: '1', proposalId: id } });
}

beforeEach(() => { reset(); addPage(); });

describe('the money line', () => {
  it('says the amounts that moved, or how many sentences changed', () => {
    expect(whatChanged([change, { oldText: null, newText: 'Premium seats are RM 90.' }])).toBe('RM 40 → RM 60 (+50%) · RM 90 new');
    expect(whatChanged([{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 14 days.' }])).toBe('1 sentence changed');
  });
  it('heads each event with what is needed and by when', () => {
    const p = { changes: [change], reviewers, approvals: {}, objections: {}, revision: 1, author: 'Priya', effectiveDate: '2026-12-01' };
    expect(headline('proposed', p)).toBe('RM 40 → RM 60 (+50%) · needs Legal (Lim Wei), HR (Dana Ong) · effective 2026-12-01');
    expect(headline('scheduled', p)).toBe('RM 40 → RM 60 (+50%) · approved by everyone · nothing needed · goes live 2026-12-01');
    expect(headline('published', p, { version: 8, audience: 3, dueDate: '2026-12-15' })).toBe('RM 40 → RM 60 (+50%) · now version 8 · 3 people must read by 2026-12-15');
    expect(headline('published', p, { version: 8 })).toBe('RM 40 → RM 60 (+50%) · now version 8 · nothing needed');
  });
});

describe('a new change reaches each approver', () => {
  it('mentions every approver on the page even when the proposer typed no message', async () => {
    await propose();
    const said = commentsOn('1');
    expect(said).toHaveLength(1);
    expect(said[0]).toContain('@lim'); expect(said[0]).toContain('@dana');
    expect(said[0]).toContain('RM 40 → RM 60 (+50%) · needs Legal (Lim Wei), HR (Dana Ong) · effective 2099-12-01');
  });
  it('opens the channel post with the money line', async () => {
    await propose();
    expect(slackTexts()[0].split('\n')[0]).toBe('RM 40 → RM 60 (+50%) · needs Legal (Lim Wei), HR (Dana Ong) · effective 2099-12-01');
  });
});

describe('approvals reach the signer and the proposer', () => {
  it('puts the signer\'s copy on the page with the SHA-256 of what they signed', async () => {
    const p = await propose();
    await approveAs(p.id, 'lim', 'Lim Wei');
    const copy = commentsOn('1').find((c) => c.includes('signed copy'));
    expect(copy).toContain('@lim');
    expect(copy).toContain('The support fee is RM 60 per seat a month.');
    expect(copy).toMatch(/SHA-256 [0-9a-f]{64}/);
  });
  it('tells the proposer once everyone approved, with the money line and what is needed', async () => {
    const p = await propose();
    await approveAs(p.id, 'lim', 'Lim Wei');
    await approveAs(p.id, 'dana', 'Dana Ong');
    const ready = commentsOn('1').filter((c) => c.startsWith('@priya'));
    expect(ready).toHaveLength(1);
    expect(ready[0]).toContain('RM 40 → RM 60 (+50%) · approved by everyone · needs Priya to press Publish');
    expect(slackTexts().at(-1).split('\n')[0]).toContain('approved by everyone');
  });
});

describe('scheduling and publishing reach the proposer and approvers', () => {
  it('a publish scheduled for a later date tells them it goes live with nothing to do', async () => {
    const p = await propose();
    await approveAs(p.id, 'lim', 'Lim Wei'); await approveAs(p.id, 'dana', 'Dana Ong');
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    const live = commentsOn('1').find((c) => c.includes('goes live 2099-12-01'));
    expect(live).toContain('@priya'); expect(live).toContain('@lim'); expect(live).toContain('@dana');
    expect(live).toContain('nothing needed');
    expect(slackTexts().at(-1).split('\n')[0]).toBe('RM 40 → RM 60 (+50%) · approved by everyone · nothing needed · goes live 2099-12-01');
  });
  it('a publish today tells them the new version', async () => {
    const p = await propose(null);
    await approveAs(p.id, 'lim', 'Lim Wei'); await approveAs(p.id, 'dana', 'Dana Ong');
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    const done = commentsOn('1').find((c) => c.includes('now version 8'));
    expect(done).toContain('@priya'); expect(done).toContain('@lim'); expect(done).toContain('@dana');
    expect(slackTexts().at(-1).split('\n')[0]).toBe('RM 40 → RM 60 (+50%) · now version 8 · nothing needed');
  });
});

describe('one delivery per event', () => {
  it('posts once for the same event, and again after a failed post', async () => {
    expect(await deliverOnce('1:p:x', '1', '<p>hi</p>')).toBe(true);
    expect(await deliverOnce('1:p:x', '1', '<p>hi</p>')).toBe(false);
    expect(commentsOn('1')).toEqual(['hi']);
    delete state.pages['1'];
    const failing = { requestConfluence: async () => ({ ok: false, status: 500, json: async () => ({}) }) };
    expect(await deliverOnce('1:p:y', '1', '<p>again</p>', failing)).toBe(false);
    expect(await deliverOnce('1:p:y', '1', '<p>again</p>')).toBe(true);
  });
  it('a second press after everyone approved does not tell the proposer twice', async () => {
    const p = await propose();
    await approveAs(p.id, 'lim', 'Lim Wei'); await approveAs(p.id, 'dana', 'Dana Ong');
    await approveAs(p.id, 'dana', 'Dana Ong');
    expect(commentsOn('1').filter((c) => c.startsWith('@priya'))).toHaveLength(1);
  });
});
