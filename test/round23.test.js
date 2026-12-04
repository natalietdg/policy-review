// Round 23 (Wei Jie, Rashid): the app publishes as itself on the effective date, so only an editor may propose or schedule.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, publishDue, savePackSoFar, sentenceReceipt, draftProposal } = await import('../src/index.js');
const { chainState } = await import('../src/chain.js');
const { evidencePack } = await import('../src/evidence.js');
const at = (iso) => vi.setSystemTime(new Date(iso));
const change = [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 0.' }];
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const mei = { accountId: 'mei', name: 'Mei Tan', role: 'CFO' };
const propose = async (pageId, reviewers, changes = change) => { as('priya', 'Priya'); return (await handler.propose({ payload: { pageId, title: 'Fee change', changes, reviewers, effectiveDate: null, reason: 'Costs' } })).proposal; };
const chainTypes = async (pageId) => (await chainState(pageId)).records.map((r) => r.entry.type);
// A change approved by Lim and published, so page 1 carries a receipt for its paragraph.
async function published(newText) {
  const p = await propose('1', [lim], [{ oldText: 'The support fee is RM 40 per seat a month.', newText }]);
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
  as('priya', 'Priya');
  return handler.merge({ payload: { pageId: '1', proposalId: p.id } });
}
beforeEach(() => { reset(); addPage(); vi.useFakeTimers({ toFake: ['Date'] }); at('2026-11-02T09:00:00.000Z'); });
afterEach(() => vi.useRealTimers());

describe('round 23 · only an editor gets a page rewritten', () => {
  it('a view-only reader can neither propose nor publish', async () => {
    state.readOnly = true;
    state.me = { accountId: 'sam', displayName: 'Sam' };
    const r = await handler.propose({ payload: { pageId: '1', title: 'x', changes: change, reviewers: [{ accountId: 'sam', name: 'Sam', role: 'Self' }], effectiveDate: '2026-11-03' } });
    expect(r.error).toBe('Only someone who can edit this page proposes a change to it.');
  });
});

describe('2 · the saved evidence pack leaves out restricted pages', () => {
  const seedPage = (id) => {
    addPage({ id, title: `Page ${id}` });
    state.plain[`receipts:${id}`] = [{ id: `${id}-1:0`, version: 8, proposalId: `${id}-1`, title: `Secret ${id}`, newText: `Sentence on ${id}`, oldText: null, proposedBy: 'Priya', approvedBy: [], mergedAt: '2026-11-01T09:00:00.000Z' }];
    state.plain[`proposals:${id}`] = [];
  };
  it('a page restricted itself, or under a restricted parent, is not in the pack; the cover says how many', async () => {
    seedPage('1'); seedPage('2'); seedPage('3');
    state.pages['3'].parentId = '2';
    state.readRestricted = ['2'];
    const res = await savePackSoFar('1', '2026-11-26T05:00:00.000Z');
    expect(res.error).toBeUndefined();
    const body = state.created[0].body.value;
    expect(body).toContain('Sentence on 1');
    expect(body).not.toContain('Sentence on 2');
    expect(body).not.toContain('Sentence on 3');
    expect(body).toContain('1 page (2 restricted pages left out)');
  });
});

describe('3 + 4 · Replace someone everywhere skips an objector and records each swap', () => {
  it('replaces on page 2, skips page 1 where Lim objected, and writes a chain record', async () => {
    addPage({ id: '2', title: 'Leave policy' });
    const p1 = await propose('1', [lim, mei]);
    const p2 = await propose('2', [lim], [{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 14 days.' }]);
    as('lim', 'Lim Wei');
    await handler.object({ payload: { pageId: '1', proposalId: p1.id, reason: 'No' } });
    as('dana', 'Dana Ong');
    const r = await handler.replaceEverywhere({ payload: { fromId: 'lim', to: { accountId: 'farah', name: 'Farah Lim' } } });
    expect(r).toMatchObject({ replaced: 1, skipped: 1 });
    expect(state.plain['proposals:2'].find((x) => x.id === p2.id).reviewers.map((x) => x.accountId)).toEqual(['farah']);
    expect(state.plain['proposals:1'].find((x) => x.id === p1.id).reviewers.map((x) => x.accountId)).toEqual(['lim', 'mei']);
    const records = (await chainState('2')).records.map((x) => x.entry);
    expect(records.at(-1)).toMatchObject({ type: 'approver replaced', proposalId: p2.id, from: 'Lim Wei', fromId: 'lim', to: 'Farah Lim', toId: 'farah', by: 'Dana Ong', byId: 'dana' });
    expect(await chainTypes('1')).not.toContain('approver replaced');
  });
});

describe('5 · "I\'ve read version N" records only the version the reader saw', () => {
  it('refuses when the page moved on, records when it matches', async () => {
    as('sam', 'Sam');
    const stale = await handler.ack({ payload: { pageId: '1', version: 3 } });
    expect(stale.error).toMatch(/now version 7/);
    expect(state.plain['acks:1']).toBeUndefined();
    const ok = await handler.ack({ payload: { pageId: '1', version: 7 } });
    expect(ok.acks.sam.version).toBe(7);
  });
});

describe('6 + 7 · sentence receipts follow the page as it reads now', () => {
  it('one sentence of an approved paragraph finds its receipt', async () => {
    await published('The support fee is RM 60 per seat a month. Premium seats are RM 90.');
    const r = await sentenceReceipt({ inputs: { pageId: '1', text: 'Premium seats are RM 90.' } });
    expect(r.receipt?.newText).toBe('The support fee is RM 60 per seat a month. Premium seats are RM 90.');
  });
  it('a sentence an outside edit removed says it is no longer on the page', async () => {
    await published('The support fee is RM 60 per seat a month.');
    state.pages['1'].storage = '<p>The support fee is RM 70 per seat a month.</p>'; state.pages['1'].version = 9; // edited outside the app
    const r = await sentenceReceipt({ inputs: { pageId: '1', text: 'The support fee is RM 60 per seat a month.' } });
    expect(r.receipt).toBeNull();
    expect(r.message).toMatch(/not on version 9 of the page/);
  });
  it('a sentence with no receipt still says it predates the app', async () => {
    const r = await sentenceReceipt({ inputs: { pageId: '1', text: 'Invoices are payable within 30 days.' } });
    expect(r.message).toMatch(/predates the app/);
  });
});

describe('8 · Rovo can draft a change to one sentence inside a paragraph', () => {
  it('swaps the sentence in place and keeps the paragraph as the change', async () => {
    state.pages['1'].storage = '<p>The support fee is RM 40 per seat a month. It is billed monthly.</p>';
    const r = await draftProposal({ inputs: { pageId: '1', oldText: 'It is billed monthly.', newText: 'It is billed each quarter.' } });
    expect(r.error).toBeUndefined();
    expect(state.plain['proposals:1'][0].changes).toEqual([{ oldText: 'The support fee is RM 40 per seat a month. It is billed monthly.', newText: 'The support fee is RM 40 per seat a month. It is billed each quarter.' }]);
  });
  it('a sentence in two paragraphs asks for the whole paragraph', async () => {
    state.pages['1'].storage = '<p>A. It is billed monthly.</p><p>B. It is billed monthly.</p>';
    expect((await draftProposal({ inputs: { pageId: '1', oldText: 'It is billed monthly.', newText: 'x' } })).error).toMatch(/quote the whole paragraph/);
  });
});

describe('9 · the Rovo agent can answer where a sentence came from', () => {
  it('the agent lists get-sentence-receipt and its prompt says when to use it', () => {
    const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
    const agent = manifest.slice(manifest.indexOf('rovo:agent:'), manifest.indexOf('\n  action:'));
    expect(agent).toMatch(/actions:\n\s+- draft-proposal\n\s+- get-sentence-receipt/);
    expect(agent).toMatch(/use the get-sentence-receipt action/);
  });
});

describe('10 · a sentence tick needs the page and returns only the caller', () => {
  it('a page the caller cannot read, or a receipt not on it, is refused', async () => {
    as('wei', 'Wei Jie');
    expect((await handler.ackSentence({ payload: { pageId: '999', receiptId: 'x' } })).error).toBe('You cannot view that page.');
    expect((await handler.ackSentence({ payload: { pageId: '1', receiptId: 'nope' } })).error).toMatch(/no receipt/);
  });
  it('another reader\'s tick is not returned', async () => {
    await published('The support fee is RM 60 per seat a month.');
    const receiptId = state.plain['receipts:1'][0].id;
    as('farah', 'Farah'); await handler.ackSentence({ payload: { pageId: '1', receiptId } });
    as('wei', 'Wei Jie');
    const r = await handler.ackSentence({ payload: { pageId: '1', receiptId } });
    expect(Object.keys(r.sentenceAcks[receiptId])).toEqual(['wei']);
    expect(Object.keys(state.plain['sentenceAcks:1'][receiptId]).sort()).toEqual(['farah', 'wei']);
  });
});

describe('11 · "Still correct" against Jira needs edit rights', () => {
  it('a view-only reader is refused and nothing is saved', async () => {
    state.readOnly = true; as('sam', 'Sam');
    expect((await handler.decisionStillCorrect({ payload: { pageId: '1' } })).error).toMatch(/can edit this page/);
    expect(state.plain['decisionCheck:1']).toBeUndefined();
  });
});

describe('14 · the board reads each Must read group once', () => {
  it('two pages sharing a group read its members once', async () => {
    addPage({ id: '2', title: 'Leave policy' });
    state.groups.g1 = [{ accountId: 'ann', displayName: 'Ann' }];
    for (const id of ['1', '2']) { state.plain[`audienceGroups:${id}`] = [{ id: 'g1', name: 'Staff' }]; }
    state.plain.audiencePages = ['1', '2'];
    const r = await handler.pages({});
    expect(r.pages.map((pg) => pg.toRead)).toEqual([1, 1]);
    expect(state.groupReads).toBe(1);
  });
});

describe('16 · a delegation names only a page the caller can see', () => {
  it('a page id the caller cannot read gets no chain record', async () => {
    as('wei', 'Wei Jie');
    const r = await handler.delegate({ payload: { pageId: '999', to: { accountId: 'lim', name: 'Lim' } } });
    expect(r.error).toBe('You cannot view that page.');
    expect(Object.keys(state.plain).some((k) => k.startsWith('chain') && k.includes('999'))).toBe(false);
  });
});

describe('17 · a timezone offset outside the real range is clamped', () => {
  it('a huge offset still publishes on the effective date', async () => {
    const p = await propose('1', [lim]);
    state.plain['proposals:1'] = state.plain['proposals:1'].map((x) => ({ ...x, effectiveDate: '2026-11-03' }));
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
    as('priya', 'Priya');
    const r = await handler.merge({ payload: { pageId: '1', proposalId: p.id, tzOffsetMinutes: 10000000 } });
    expect(r.proposal.scheduled.tzOffsetMinutes).toBe(720);
    at('2026-11-03T13:00:00.000Z');
    await publishDue();
    expect(state.pages['1'].version).toBe(8);
  });
});

describe('26 · outside versions in the saved pack carry a name', () => {
  it('the row says who, as well as the account id', () => {
    const pack = evidencePack({ quarter: { label: 'Q4', from: '2026-01-01', to: '2026-12-31' }, generatedAt: '2026-11-02T00:00:00.000Z', pages: [{ title: 'Fees', outside: [{ version: 6, byId: 'acc-1', by: 'Sam Lee', at: '2026-11-01T00:00:00.000Z', message: 'typo' }] }] });
    expect(pack.rows[0][6]).toBe('Sam Lee · acc-1');
  });
  it('savePackSoFar looks the name up', async () => {
    state.plain['receipts:1'] = [{ id: '1-1:0', version: 7, proposalId: '1-1', newText: 'x', approvedBy: [], mergedAt: '2026-10-02T00:00:00.000Z' }];
    state.versions['1'] = [{ number: 8, createdAt: '2026-11-01T00:00:00.000Z', authorId: 'acc-9' }];
    state.names = { 'acc-9': 'Sam Lee' }; state.plain['proposals:1'] = [];
    await savePackSoFar('1', '2026-11-26T05:00:00.000Z');
    expect(state.created[0].body.value).toContain('<td>Sam Lee · acc-9</td>');
  });
});

describe('round 23 recheck · a receipt only for text that was approved', () => {
  it('a fragment, or a sentence also in an unapproved paragraph, gets no receipt; a whole approved sentence does', async () => {
    const { receiptOnPage } = await import('../src/proposals.js');
    const approved = 'The support fee is RM 40. It is billed monthly.';
    const receipts = [{ newText: approved, version: 7 }];
    expect(receiptOnPage(receipts, [approved], 'It is billed monthly.').receipt?.version).toBe(7);
    expect(receiptOnPage(receipts, [approved], 'RM').receipt).toBeNull();
    expect(receiptOnPage(receipts, [approved, 'Draft only. It is billed monthly.'], 'It is billed monthly.').receipt).toBeNull();
    expect(receiptOnPage(receipts, [approved], 'Gone sentence.').gone).toBe(true);
  });
});
