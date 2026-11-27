// Round 17 · what three personas said would make them pick Policy Approvals over everything else.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');
const { moneyMoves } = await import('../src/money.js');
const { evidencePack } = await import('../src/evidence.js');

const reviewers = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }];
const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const propose = (changes = [change]) => { as('priya', 'Priya'); return handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes, reviewers, effectiveDate: null, reason: 'Costs rose' } }); };

beforeEach(() => { reset(); addPage(); });

describe('Marcus · the Slack card leads with what the money does', () => {
  it('reads amounts with a currency, paired by position, with the percentage', () => {
    expect(moneyMoves([change])).toEqual(['RM 40 → RM 60 (+50%)']);
    expect(moneyMoves([{ oldText: 'Refunds up to USD 1,200.50 or £300.', newText: 'Refunds up to USD 1,000 or £300.' }])).toEqual(['USD 1,200.50 → USD 1,000 (-17%)']);
  });
  it('guesses nothing: new sentences, bare numbers, changed currencies or a different count give no line', () => {
    expect(moneyMoves([{ oldText: null, newText: 'A fee of RM 10 applies.' }])).toEqual([]);
    expect(moneyMoves([{ oldText: 'Within 30 days.', newText: 'Within 45 days.' }])).toEqual([]);
    expect(moneyMoves([{ oldText: 'RM 40 a seat.', newText: 'USD 10 a seat.' }])).toEqual([]);
    expect(moneyMoves([{ oldText: 'RM 40 a seat.', newText: 'RM 40 a seat, RM 5 setup.' }])).toEqual([]);
  });
  it('the posted card puts the money first; wording with no amounts posts as before', async () => {
    await propose();
    const card = state.posts.find((p) => p.url.includes('hooks.slack.com') && p.body.blocks);
    expect(card.body.blocks[0].text.text).toBe('*Money:* RM 40 → RM 60 (+50%)');
    reset(); addPage();
    await propose([{ oldText: 'Claims within 30 days.', newText: 'Claims within 45 days.' }]);
    const plain = state.posts.find((p) => p.url.includes('hooks.slack.com') && p.body.blocks);
    expect(plain.body.blocks[0].text.text).not.toContain('Money');
  });
});

describe('Grace · every reminder is on the audit chain and in the evidence pack', () => {
  it('two reminders: two chain records, both kept on the change with their comments, two pack rows', async () => {
    const { proposal } = await propose();
    await handler.remind({ payload: { pageId: '1', proposalId: proposal.id } });
    const stored = state.plain['proposals:1'].find((x) => x.id === proposal.id);
    stored.remindedAt = new Date(Date.now() - 25 * 3600 * 1000).toISOString(); // one reminder a day: yesterday's
    const { proposal: after } = await handler.remind({ payload: { pageId: '1', proposalId: proposal.id } });
    expect(after.reminders.map((r) => r.commentId)).toEqual([String(state.comments.length), String(state.comments.length - 1)]);
    const chained = Object.entries(state.plain).filter(([k, v]) => k.startsWith('chain:1:r:') && v.entry?.type === 'reminded');
    expect(chained.length).toBe(2);
    expect(chained[0][1].entry).toMatchObject({ proposalId: proposal.id, to: 'Legal (Lim Wei)', by: 'Policy Approvals' });
    const pack = evidencePack({ quarter: { label: 'Q4 2026', from: '2026-10-01', to: '2026-12-31' }, generatedAt: new Date().toISOString(), pages: [{ title: 'Fees', receipts: [], proposals: [after] }] });
    const rows = pack.rows.filter((r) => r[0] === 'reminder');
    expect(rows.length).toBe(2);
    expect(rows[0][5]).toMatch(/^waiting \d+ days · page comment \d+$/);
  });
});
