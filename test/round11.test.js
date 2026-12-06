// Round 11 · live findings on the development site, 2026-11-21. Each test failed before its fix.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');
const { jira: jiraSwitch } = await import('../src/channels.js');

const jira = (key) => `<ac:structured-macro ac:name="jira" ac:schema-version="1"><ac:parameter ac:name="server">System Jira</ac:parameter><ac:parameter ac:name="key">${key}</ac:parameter></ac:structured-macro>`;

beforeEach(() => { reset(); });

describe('item 5 · the Jira count agrees with Flora', () => {
  beforeEach(() => { jiraSwitch.calls = true; }); // the listing copy has Jira off; this covers the Jira path
  afterEach(() => { jiraSwitch.calls = false; });
  // Runtime Fee policy names KAN-11, KAN-12 and KAN-13 in Jira macros; Flora lists all three under "Changed under you"
  // because Policy told them at each publish. The board said "Jira decisions · 0": decisions are a different list.
  it('the page sends the issues it names and the ones a change told, beside the decisions', async () => {
    addPage({ storage: `<p>The fee is charged per install.</p><p>${jira('KAN-11')}</p><p>${jira('KAN-12')}</p><p>${jira('KAN-13')}</p>` });
    state.plain['proposals:1'] = [{ id: '1-1', pageId: '1', title: 'Dispute window', changes: [], reviewers: [], approvals: {}, revision: 1, notify: [{ type: 'issue', key: 'KAN-12' }, { type: 'issue', key: 'KAN-20' }, { type: 'user', accountId: 'x' }] }];
    const data = await handler.page({ payload: { pageId: '1' } });
    expect(data.jiraIssues).toEqual(['KAN-11', 'KAN-12', 'KAN-13', 'KAN-20']);
    expect(data.decisions).toEqual([]);
  });
});

describe('item 6 · the Waiting table shows the money line in Amount', () => {
  it('a change whose sentences carry no amount still says what moved', async () => {
    const { waitingReport } = await import('../src/proposals.js');
    // The live row's Amount cell was empty: its changed sentences moved hours, not money. Money, or the sentence count.
    const p = { id: '294942-6', title: 'Raise the meal allowance to RM 60', author: 'Natalie', authorId: 'n', revision: 2, sentAt: '2026-11-14T03:44:00.000Z', reviewers: [{ accountId: 'n2', name: 'Natalie', role: 'HR' }], approvals: {}, objections: {}, changes: [{ oldText: 'Staff may claim meals while travelling for work.', newText: 'Staff may claim meals while travelling for work of more than four hours.' }, { oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 60 per day.' }] };
    const [row] = waitingReport([{ pageId: '294942', title: 'Expense policy', proposals: [p] }], '2026-11-21T09:00:00.000Z');
    expect(row.what).toBe('RM 40 → RM 60 (+50%)');
    const [hours] = waitingReport([{ pageId: '294942', title: 'Expense policy', proposals: [{ ...p, changes: [p.changes[0]] }] }], '2026-11-21T09:00:00.000Z');
    expect(hours.what).toBe('1 sentence changed');
  });
});
