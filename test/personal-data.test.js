// Personal data reporting: the weekly run reports every stored account, erases closed ones and refreshes changed names.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, reportPersonalData } = await import('../src/index.js');
const { chainState } = await import('../src/chain.js');
const { reviewState } = await import('../src/proposals.js');
const { peopleIn } = await import('../src/privacy.js');

const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const RFC3339 = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;

// Lim approves a published change, reads the page, delegates, pairs Slack and sets up a signing code.
async function limEverywhere() {
  as('priya', 'Priya');
  await handler.audience({ payload: { pageId: '1', people: [{ accountId: 'lim', name: 'Lim Wei' }] } });
  const { proposal: p } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], effectiveDate: null } });
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
  as('priya', 'Priya');
  await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
  as('lim', 'Lim Wei');
  await handler.ack({ payload: { pageId: '1', version: state.pages['1'].version } });
  await handler.delegate({ payload: { to: { accountId: 'grace', name: 'Grace Ho' } } });
  state.plain['slack:pair:lim'] = 'U0LIMWEI1';
  state.plain['slack:user:U0LIMWEI1'] = { accountId: 'lim', name: 'Lim Wei' };
  state.secrets['signing:lim'] = { secret: 'x', lastStep: 1 };
  as('priya', 'Priya');
}

beforeEach(() => { reset(); addPage(); });

describe('what the weekly run reports', () => {
  it('every account the app stores, once, each with an RFC 3339 updatedAt', async () => {
    await limEverywhere();
    await reportPersonalData();
    const reported = state.privacyCalls.flat();
    expect(reported.map((a) => a.accountId).sort()).toEqual(['grace', 'lim', 'priya']);
    for (const a of reported) expect(a.updatedAt).toMatch(RFC3339);
    expect(state.plain['privacy:seen:lim'].updatedAt).toMatch(RFC3339);
  });

  it('finds accounts in maps, lists and per-person keys, never page or proposal ids', () => {
    const found = peopleIn('acks:1', { lim: { name: 'Lim Wei', at: 'x' } });
    peopleIn('lock:1', { added: ['grace'], users: ['app1'] }, found);
    peopleIn('delegate:sam', { accountId: 'grace', name: 'Grace Ho' }, found);
    peopleIn('proposals:1', [{ id: 'p1', pageId: '1', authorId: 'rovo', author: 'Rovo', approvals: { jo: { name: 'Jo' } } }], found);
    expect([...found.keys()].sort()).toEqual(['app1', 'grace', 'jo', 'lim', 'sam']);
    expect([...found.get('lim')]).toEqual(['Lim Wei']);
  });

  it('no closed or updated account changes nothing stored', async () => {
    await limEverywhere();
    await reportPersonalData();
    const before = JSON.stringify(state.plain);
    const result = await reportPersonalData();
    expect(result).toMatchObject({ closed: 0, updated: 0, failed: 0 });
    expect(JSON.stringify(state.plain)).toBe(before);
  });
});

describe('a closed account', () => {
  it('is erased everywhere: storage, the receipts property and the chain, which still verifies', async () => {
    await limEverywhere();
    state.privacyStatus.lim = 'closed';

    const result = await reportPersonalData();

    expect(result).toMatchObject({ closed: 1, failed: 0 });
    const stored = JSON.stringify([state.plain, state.secrets, state.properties]);
    expect(stored).not.toContain('Lim Wei');
    expect(stored).not.toMatch(/"lim"|:lim[":]/);
    expect(Object.keys(state.plain).filter((k) => /(^|:)lim($|:)/.test(k))).toEqual([]);
    expect(state.secrets['signing:lim']).toBeUndefined();
    expect(state.plain['slack:user:U0LIMWEI1']).toBeUndefined();
    expect(state.plain['privacy:seen:lim']).toBeUndefined();
    expect(state.properties['1'].value.receipts[0].approvedBy[0].name).toBe('Former user');
    const chain = await chainState('1');
    expect(chain.ok).toBe(true);
    expect(chain.records.at(-1).entry).toMatchObject({ type: 'personal data rewritten', closed: 1 });
    // The approval still lines up with its approver, now under a stand-in ID.
    const [p] = state.plain['proposals:1'];
    expect(reviewState(p).approved.map((r) => r.name)).toEqual(['Former user']);
    expect(p.reviewers[0].accountId).toMatch(/^former-user-/);
  });

  it('a stand-in ID is never mentioned in a comment', async () => {
    await limEverywhere();
    state.privacyStatus.lim = 'closed';
    await reportPersonalData();
    const formerId = state.plain['proposals:1'][0].reviewers[0].accountId;
    const { proposal: p } = await handler.propose({ payload: { pageId: '1', title: 'Shorter payment terms', changes: [{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 14 days.' }], reviewers: [{ accountId: formerId, name: 'Former user', role: 'Legal' }], effectiveDate: null } });
    expect(p).toBeDefined();
    expect(JSON.stringify(state.comments)).not.toContain(`ri:account-id=\\"${formerId}\\"`);
  });
});

describe('an updated account', () => {
  it('a changed display name replaces the stored one beside the account ID', async () => {
    await limEverywhere();
    await reportPersonalData(); // first sighting: names read, nothing differs
    state.names.lim = 'Lim Wei Ling';
    state.privacyStatus.lim = 'updated';
    const seenBefore = state.plain['privacy:seen:lim'].updatedAt;

    const result = await reportPersonalData();

    expect(result).toMatchObject({ updated: 1, failed: 0 });
    const [p] = state.plain['proposals:1'];
    expect(p.reviewers[0]).toMatchObject({ accountId: 'lim', name: 'Lim Wei Ling' });
    expect(p.approvals.lim.name).toBe('Lim Wei Ling');
    expect(state.plain['acks:1'].lim.name).toBe('Lim Wei Ling');
    expect(state.properties['1'].value.receipts[0].approvedBy[0].name).toBe('Lim Wei Ling');
    expect((await chainState('1')).ok).toBe(true);
    expect(state.plain['privacy:seen:lim'].updatedAt >= seenBefore).toBe(true);
  });

  it('a name already changed when the app first sees the account is refreshed on that first run', async () => {
    await limEverywhere();
    state.names.lim = 'Lim Wei Ling';
    const result = await reportPersonalData();
    expect(result.updated).toBe(1);
    expect(state.plain['proposals:1'][0].reviewers[0].name).toBe('Lim Wei Ling');
  });
});
