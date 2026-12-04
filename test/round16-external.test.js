// Round 16 · B: someone without a Confluence login approves the exact wording through a one-time link.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, externalApproval } = await import('../src/index.js');
const { linkProblem } = await import('../src/external.js');

const reviewers = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }];
const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const tokenOf = (url) => new URL(url).searchParams.get('t');
const open = (t, method = 'GET', body = '') => externalApproval({ method, queryParameters: t ? { t: [t] } : {}, body });

async function sentChange() {
  as('priya', 'Priya');
  const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers, effectiveDate: null, reason: 'Costs rose' } });
  return proposal;
}

beforeEach(() => { reset(); addPage(); });

describe('B · making the link', () => {
  it('the proposer makes a one-time link; only its hash is stored, and the URL carries nothing else', async () => {
    const p = await sentChange();
    const { url, expires, error } = await handler.externalLink({ payload: { pageId: '1', proposalId: p.id, name: 'Jo Tan', email: 'Jo@Firm.com' } });
    expect(error).toBeUndefined();
    expect(url).toMatch(/^https:\/\/trigger\.example\/x\?t=[A-Za-z0-9_-]{43}$/);
    expect(Object.keys(state.plain).some((k) => k.includes(tokenOf(url)))).toBe(false);
    expect(Object.values(state.plain).some((v) => JSON.stringify(v).includes(tokenOf(url)))).toBe(false);
    expect(expires > new Date().toISOString()).toBe(true);
  });
  it('refuses a bad email', async () => {
    const p = await sentChange();
    expect((await handler.externalLink({ payload: { pageId: '1', proposalId: p.id, name: 'Jo', email: 'not-an-email' } })).error).toMatch(/valid email/);
  });
});

describe('B · the outside page', () => {
  let p; let t;
  beforeEach(async () => { p = await sentChange(); t = tokenOf((await handler.externalLink({ payload: { pageId: '1', proposalId: p.id, name: 'Jo Tan', email: 'jo@firm.com' } })).url); });
  it('shows the exact sentences, escaped, with one button; no store, no index', async () => {
    const res = await open(t);
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('The support fee is RM 60 per seat a month.');
    expect(res.body).toContain('Was: The support fee is RM 40 per seat a month.');
    expect(res.body).toContain('I approve this wording');
    expect(res.headers['Cache-Control']).toEqual(['no-store']);
    expect(res.body).not.toContain('<script');
  });
  it('approves once, with name, email, time and the wording hash on the change', async () => {
    expect((await open(t, 'POST', '')).statusCode).toBe(400); // the confirm box is required
    const ok = await open(t, 'POST', 'confirm=yes');
    expect(ok.statusCode).toBe(200);
    expect(ok.body).toContain('Thank you');
    const stamp = state.plain['proposals:1'].find((x) => x.id === p.id).externalApprovals[0];
    expect(stamp).toMatchObject({ name: 'Jo Tan', email: 'jo@firm.com', revision: 1, via: 'one-time link', sentBy: 'Priya' });
    expect(stamp.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect((await open(t, 'POST', 'confirm=yes')).statusCode).toBe(410); // single use
  });
  it('a reworded change refuses the old link; it never approves different words', async () => {
    as('priya', 'Priya');
    await handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [{ ...change, newText: 'The support fee is RM 65 per seat a month.' }] } });
    const res = await open(t);
    expect(res.statusCode).toBe(410);
    expect(res.body).toContain('The wording changed after this link was sent');
  });
  it('a bad or missing token names nothing', async () => {
    const res = await open('nope');
    expect(res.statusCode).toBe(404);
    expect(res.body).not.toContain('support fee');
    expect((await open('')).statusCode).toBe(404);
  });
});

describe('B · expiry', () => {
  it('an expired link says when it expired and who to ask', () => {
    const link = { sentBy: 'Priya', expires: '2026-11-20T00:00:00.000Z', revision: 1 };
    expect(linkProblem(link, { revision: 1 }, '2026-11-26T00:00:00.000Z')).toBe('This link expired on 20 Nov 2026. Ask Priya for a new one.');
  });
});
