// Round 25 regression: a sentence ending in "etc." keeps its receipt; a fragment is told it is a fragment.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, sentenceReceipt } = await import('../src/index.js');
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const lim = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const oldText = 'The support fee is RM 40 per seat a month.';
async function published(newText) {
  as('priya', 'Priya');
  const { proposal: p } = await handler.propose({ payload: { pageId: '1', title: 'Fee change', changes: [{ oldText, newText }], reviewers: [lim], effectiveDate: null, reason: 'Costs' } });
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId: '1', proposalId: p.id, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId: '1', proposalId: p.id } });
  as('priya', 'Priya');
  return handler.merge({ payload: { pageId: '1', proposalId: p.id } });
}
const receiptFor = (text) => sentenceReceipt({ inputs: { pageId: '1', text } });
beforeEach(() => { reset(); addPage(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-02T09:00:00.000Z')); });
afterEach(() => vi.useRealTimers());

describe('P1 · a sentence that ends in "etc." or "no." finds its receipt', () => {
  it('"etc." then a capital starts a new sentence', async () => {
    await published('Staff may claim taxis, trains, etc. Receipts are needed.');
    expect((await receiptFor('Staff may claim taxis, trains, etc.')).receipt).toBeTruthy();
    expect((await receiptFor('Receipts are needed.')).receipt).toBeTruthy();
  });
  it('"no." at the end of a sentence', async () => {
    await published('Claims after 30 days: no. Ask Finance first.');
    expect((await receiptFor('Claims after 30 days: no.')).receipt).toBeTruthy();
  });
  it('"e.g." mid-sentence and "Dr." before a name still never cut a sentence', async () => {
    await published('Staff may claim travel, e.g. taxis, up to RM 200. Dr. Lim signs off.');
    expect((await receiptFor('Staff may claim travel, e.g. taxis, up to RM 200.')).receipt).toBeTruthy();
    expect((await receiptFor('Dr. Lim signs off.')).receipt).toBeTruthy();
    for (const text of ['Staff may claim travel, e.g.', 'Dr.']) expect((await receiptFor(text)).receipt, text).toBeNull();
  });
});

describe('P2 · a fragment is told it is a fragment, never "predates the app"', () => {
  it('says to quote the whole sentence', async () => {
    await published('Staff may claim taxis, trains, etc. Receipts are needed.');
    const r = await receiptFor('taxis, trains');
    expect(r.receipt).toBeNull();
    expect(r.message).toBe('No receipt: that is only part of a sentence. Quote the whole sentence or paragraph.');
  });
});
