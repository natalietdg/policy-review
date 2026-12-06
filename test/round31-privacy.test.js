// Round 31 privacy review: PB1, Slack pairings go on uninstall; PB2, a page owner removes an outside approver's email.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const index = await import('../src/index.js');
const { handler, externalApproval } = index;
const { jira } = await import('../src/channels.js');
const { chainState } = await import('../src/chain.js');

const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const pairingCode = (code, slackUserId) => { state.plain[`slack:code:${code}`] = { slackUserId, expires: Date.now() + 60_000, pending: null }; };

beforeEach(() => { reset(); addPage(); });

describe('PB1 · Slack pairings on uninstall', () => {
  beforeEach(() => { jira.calls = true; }); // the listing copy has Jira off; this covers the shared Jira pairing
  afterEach(() => { jira.calls = false; });
  it('uninstall clears the Slack pairing it wrote', async () => {
    as('priya', 'Priya');
    pairingCode('ABCD23', 'U0PRIYA01');
    expect((await handler.pairSlack({ payload: { slackUserId: 'ABCD23' } })).slackUserId).toBe('U0PRIYA01');
    state.userProperties.lim = { slackUserId: 'U0LIMWEI1', from: 'Flora for Jira' }; // Flora's pairing: not ours to remove
    state.plain['slack:pair:lim'] = 'U0LIMWEI1';
    state.plain['slack:user:U0LIMWEI1'] = { accountId: 'lim', name: 'Lim Wei' };
    pairingCode('ZZZZ99', 'U0UNUSED1'); // handed out in Slack, never typed
    expect(state.userProperties.priya).toEqual({ slackUserId: 'U0PRIYA01', from: 'Policy Approvals for Confluence' });

    const counts = await index.cleanupBeforeUninstall();

    expect(Object.keys(state.plain).filter((k) => k.startsWith('slack:'))).toEqual([]);
    expect(state.userProperties.priya).toBeUndefined();
    expect(state.userProperties.lim).toEqual({ slackUserId: 'U0LIMWEI1', from: 'Flora for Jira' });
    expect(counts).toEqual({ pairings: 2, sharedRemoved: 1, sharedKept: 1, codes: 1, stoppedEarly: false });
  });
});

describe('PB2 · an outside approver\'s email', () => {
  it('a page owner removes an outside approver\'s email from receipts, and the receipt keeps the name and date', async () => {
    as('priya', 'Priya');
    const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
    const { proposal: p } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], effectiveDate: null } });
    const { url } = await handler.externalLink({ payload: { pageId: '1', proposalId: p.id, name: 'Jo Tan', email: 'jo@firm.com' } });
    await externalApproval({ method: 'POST', queryParameters: { t: [new URL(url).searchParams.get('t')] }, body: 'confirm=yes' });
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
    as('priya', 'Priya');
    await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
    const [before] = state.plain['receipts:1'];
    expect(before.external[0]).toMatchObject({ name: 'Jo Tan', email: 'jo@firm.com' });

    state.readOnly = true; // a viewer who cannot edit the page is refused
    expect((await handler.removeOutsideEmail({ payload: { pageId: '1', email: 'jo@firm.com' } })).error).toMatch(/edit this page/);
    state.readOnly = false;
    const res = await handler.removeOutsideEmail({ payload: { pageId: '1', email: 'Jo@Firm.com' } });
    expect(res.error).toBeUndefined();

    const [after] = state.plain['receipts:1'];
    expect(after.external[0]).toMatchObject({ name: 'Jo Tan', email: '', at: before.external[0].at, sha256: before.external[0].sha256, emailRemoved: { by: 'Priya', byId: 'priya' } });
    expect(after.newText).toBe(change.newText);
    // Nowhere on the page's records: receipts, the change, the used link, the receipts property, the audit chain.
    const everywhere = JSON.stringify([state.plain, state.properties]);
    expect(everywhere).not.toContain('jo@firm.com');
    expect(everywhere).toContain('Jo Tan');
    expect(state.properties['1'].value.receipts[0].external[0].email).toBe('');
    const pack = await handler.savePackSoFar({ payload: { pageId: '1' } });
    expect(pack.error).toBeUndefined();
    expect(JSON.stringify(state.created)).toContain('Jo Tan (email removed)');
    expect(JSON.stringify(state.created)).not.toContain('jo@firm.com');
  });

  it('erasing the name too leaves only the date and wording hash, and the audit chain still verifies', async () => {
    as('priya', 'Priya');
    const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
    const { proposal: p } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], effectiveDate: null } });
    const { url } = await handler.externalLink({ payload: { pageId: '1', proposalId: p.id, name: 'Jo Tan', email: 'jo@firm.com' } });
    await externalApproval({ method: 'POST', queryParameters: { t: [new URL(url).searchParams.get('t')] }, body: 'confirm=yes' });
    const [stamp] = state.plain['proposals:1'][0].externalApprovals;

    expect((await handler.removeOutsideEmail({ payload: { pageId: '1', email: 'jo@firm.com', eraseName: true } })).error).toBeUndefined();

    const everywhere = JSON.stringify([state.plain, state.properties]);
    expect(everywhere).not.toContain('jo@firm.com');
    expect(everywhere).not.toContain('Jo Tan');
    expect(state.plain['proposals:1'][0].externalApprovals[0]).toMatchObject({ name: 'Outside approver (name erased)', email: '', at: stamp.at, sha256: stamp.sha256 });
    const chain = await chainState('1');
    expect(chain.ok).toBe(true);
    expect(chain.records.at(-1).entry).toMatchObject({ type: 'outside name and email removed', chainRecords: 2 });
  });

  it('a name whose email was already removed is erased by name', async () => {
    as('priya', 'Priya');
    const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
    const { proposal: p } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], effectiveDate: null } });
    const { url } = await handler.externalLink({ payload: { pageId: '1', proposalId: p.id, name: 'Jo Tan', email: 'jo@firm.com' } });
    await externalApproval({ method: 'POST', queryParameters: { t: [new URL(url).searchParams.get('t')] }, body: 'confirm=yes' });
    await handler.removeOutsideEmail({ payload: { pageId: '1', email: 'jo@firm.com' } });
    expect(JSON.stringify(state.plain)).toContain('Jo Tan');

    expect((await handler.removeOutsideEmail({ payload: { pageId: '1', name: 'Jo Tan', eraseName: true } })).error).toBeUndefined();
    expect(JSON.stringify(state.plain)).not.toContain('Jo Tan');
    expect((await chainState('1')).ok).toBe(true);
  });
});
