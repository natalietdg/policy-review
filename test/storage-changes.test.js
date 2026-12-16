// Storage plan steps 5 to 9: one key per change and per published change's receipts, bounded page loads, page listing
// across both layouts, the migration sweep and the one-release mirror of the old keys. Sizes are the plan's: 1,000
// changes on one page and 10,000 readers.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, apiModule, kvs, reset, state, valueBytes, VALUE_LIMIT_BYTES, PROPERTY_LIMIT_BYTES } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const index = await import('../src/index.js');
const { handler, remindApprovers, publishDue, sentenceReceipt } = index;
const { settle, shardOf } = await import('../src/store.js');
const { approve, newProposal, receiptsFor, review } = await import('../src/proposals.js');

const as = (accountId, displayName = accountId) => { state.me = { accountId, displayName }; };
const LIM = { accountId: 'lim', name: 'Lim Wei', role: 'Legal' };
const DANA = { accountId: 'dana', name: 'Dana Ong', role: 'HR' };
const largestValue = () => Math.max(...Object.values(state.plain).map(valueBytes));
const keysUnder = (prefix) => Object.keys(state.plain).filter((k) => k.startsWith(prefix)).sort();
const clause = (n) => `Clause ${n}: the support fee for each seat is reviewed by Finance and Legal every quarter, and the rate in force is the one on this page.`;
const quickWrites = () => { settle.minMs = 0; settle.jitterMs = 0; };
const slowWrites = () => { settle.minMs = 100; settle.jitterMs = 150; };

async function propose(changes, { reviewers = [LIM], ...extra } = {}) {
  as('priya', 'Priya');
  const res = await handler.propose({ payload: { pageId: '1', title: 'Update the fee clause', changes, reviewers, effectiveDate: null, ...extra } });
  if (res.error) throw new Error(res.error);
  return res.proposal;
}
async function approveAs(p, reviewer) {
  as(reviewer.accountId, reviewer.name);
  for (let i = 0; i < p.changes.length; i++) await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: i, verdict: 'ok' } });
  const res = await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
  if (res.error) throw new Error(res.error);
}
async function publish(p, reviewers = [LIM]) {
  for (const r of reviewers) await approveAs(p, r);
  as('priya', 'Priya');
  const res = await handler.merge({ payload: { pageId: '1', proposalId: p.id } });
  if (res.error) throw new Error(res.error);
  return res.proposal;
}
// One page that is changed `n` times in a row: each change rewrites the one clause on it.
async function publishInARow(n) {
  for (let k = 0; k < n; k++) await publish(await propose([{ oldText: clause(k), newText: clause(k + 1) }], { title: `Fee clause ${k + 1}` }));
}
// The board as release N-1 read it: the old one-list keys, nothing else.
const oldLayoutOnly = () => { for (const k of Object.keys(state.plain)) if (/^(proposal|receipt|proposalIndex|migrating):/.test(k)) delete state.plain[k]; };

// A realistic closed change, about 6 KB: three approvers, three sentences, a reword in its history, published at `version`.
function historicChange(n, version) {
  const reviewers = [LIM, DANA, { accountId: 'farah', name: 'Farah Lim', role: 'Finance' }];
  const at = new Date(Date.UTC(2024, 0, 1) + n * 3600000).toISOString();
  const changes = [0, 1, 2].map((i) => ({ oldText: `${clause(n)} Part ${i} before.`, newText: `${clause(n + 1)} Part ${i} after.` }));
  let p = newProposal({ id: `1-${n + 1}-h${String(n).padStart(4, '0')}`, pageId: '1', baseVersion: version - 1, title: `Fee clause ${n + 1}`, author: 'Priya', authorId: 'priya', changes, reviewers, effectiveDate: null, reason: 'Finance asked for the quarterly review to be written down.', at });
  p.history = [{ revision: 1, changes, at }];
  for (const r of reviewers) { for (let i = 0; i < 3; i++) p = review(p, r, i, { verdict: 'ok' }, at); p = approve(p, r, at); }
  return { ...p, merged: { version, at, by: 'Priya', byId: 'priya' } };
}
// `n` closed changes on page 1 in the old one-list layout, as a site that used the app for years would have them.
// Written straight into storage: under release N-1 the list would already have hit the 240 KiB limit.
function seedOldHistory(n) {
  const proposals = Array.from({ length: n }, (_, k) => historicChange(k, k + 2));
  state.plain['proposals:1'] = proposals;
  state.plain['receipts:1'] = proposals.flatMap((p) => receiptsFor(p, p.merged));
  state.pages['1'].storage = proposals.at(-1).changes.map((c) => `<p>${c.newText}</p>`).join('');
  state.pages['1'].version = n + 1;
  return proposals;
}
// 10,000 readers of the version in force, in the 16 ack shards.
function tenThousandReaders() {
  for (let i = 0; i < 10000; i++) {
    const id = `712020:${String(i).padStart(8, '0')}-aaaa-bbbb-cccc-0123456789ab`;
    const shard = (state.plain[`ackShard:1:${shardOf(id)}`] ??= {});
    shard[id] = { n: `Person Number ${i}`, v: state.pages['1'].version, a: '2026-11-02T09:00:00.000Z', pv: state.pages['1'].version - 1, pa: '2026-08-02T09:00:00.000Z' };
  }
}
// Two people pressing at once: each call reads who is signed in once, so the next person signs in only after the
// running call has asked Confluence who it is.
function whoAmIAsked() {
  const client = apiModule.default.asUser();
  const real = client.requestConfluence;
  return new Promise((resolve) => { client.requestConfluence = async (path, init) => { const res = real(path, init); if (String(path).includes('/user/current')) { client.requestConfluence = real; resolve(); } return res; }; });
}
// Every storage and Confluence call a load makes.
function countCalls() {
  const counts = { kvs: 0, confluence: 0 };
  const client = apiModule.default.asUser();
  const real = { get: kvs.get, batchGet: kvs.batchGet, query: kvs.query, confluence: client.requestConfluence };
  kvs.get = async (...a) => { counts.kvs++; return real.get(...a); };
  kvs.batchGet = async (...a) => { counts.kvs++; return real.batchGet(...a); };
  kvs.query = () => { const q = real.query(); const many = q.getMany; q.getMany = async () => { counts.kvs++; return many(); }; return q; };
  client.requestConfluence = async (...a) => { counts.confluence++; return real.confluence(...a); };
  return { counts, restore: () => { kvs.get = real.get; kvs.batchGet = real.batchGet; kvs.query = real.query; client.requestConfluence = real.confluence; } };
}
async function callsFor(load) {
  const { counts, restore } = countCalls();
  try { const out = await load(); return { out, ...counts }; } finally { restore(); }
}
// Every change or receipt the register pages through, in the order the board shows them.
async function fullHistory(kind) {
  const items = [];
  let cursor = null;
  do { const page = await handler.history({ payload: { pageId: '1', kind, cursor } }); items.push(...page.items); cursor = page.cursor; } while (cursor);
  return items;
}

beforeEach(() => {
  reset(); slowWrites();
  addPage({ storage: `<p>${clause(0)}</p><p>The support fee is RM 40 per seat a month.</p><p>Invoices are payable within 30 days.</p>` });
});

describe('step 5 · one key per change', () => {
  it('an old-layout page is moved on its first write, and the board reads the same before and after', async () => {
    quickWrites();
    const first = await publish(await propose([{ oldText: clause(0), newText: clause(1) }]));
    await propose([{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 45 days.' }], { notify: [{ type: 'issue', key: 'FIN-12' }] });
    as('priya', 'Priya');
    await handler.withdraw({ payload: { pageId: '1', proposalId: (await propose([{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 45 per seat a month.' }])).id, reason: 'Wrong amount' } });
    oldLayoutOnly();
    const before = await handler.page({ payload: { pageId: '1' } });
    expect(before.proposals).toHaveLength(3);
    await index.migrateOldPages();
    expect(state.plain['proposalIndex:1']).toMatchObject({ open: [expect.any(String)], closedCount: 2, versions: [first.merged.version] });
    expect(keysUnder('proposal:1:')).toHaveLength(3);
    expect(await handler.page({ payload: { pageId: '1' } })).toEqual(before);
    // The first write after the move lands beside the old ones, on its own key.
    oldLayoutOnly();
    const added = await propose([{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 50 per seat a month.' }]);
    expect(keysUnder('proposal:1:')).toHaveLength(4);
    expect((await handler.page({ payload: { pageId: '1' } })).proposals.map((p) => p.id)).toEqual([...before.proposals.map((p) => p.id), added.id]);
  });
  it('an approval and an answer on one change at the same moment both land', async () => {
    const p = await propose([{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 45 days.' }], { reviewers: [LIM, DANA] });
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'ask', reason: 'Why 45?' } });
    as('dana', 'Dana Ong');
    await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'ok' } });
    const real = kvs.get;
    kvs.get = async (k) => { const v = await real(k); if (k.startsWith('proposal')) await new Promise((r) => setTimeout(r, 30)); return v; }; // reads held open, so the writes overlap
    try {
      as('dana', 'Dana Ong'); const asked = whoAmIAsked(); const approving = handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: 1 } });
      await asked;
      as('priya', 'Priya'); const answering = handler.answer({ payload: { pageId: '1', proposalId: p.id, index: 0, text: 'Clients asked for 45.' } });
      expect((await approving).error).toBeUndefined();
      expect((await answering).error).toBeUndefined();
    } finally { kvs.get = real; }
    const stored = (await handler.page({ payload: { pageId: '1' } })).proposals.find((x) => x.id === p.id);
    expect(stored.approvals.dana).toMatchObject({ revision: 1 });
    expect(stored.answers[0]).toMatchObject({ text: 'Clients asked for 45.' });
  });
  it('two changes proposed at the same moment are both open in the index', async () => {
    const real = kvs.get;
    kvs.get = async (k) => { const v = await real(k); if (k.startsWith('proposal')) await new Promise((r) => setTimeout(r, 30)); return v; };
    let a, b;
    try {
      as('priya', 'Priya'); const asked = whoAmIAsked(); a = handler.propose({ payload: { pageId: '1', title: 'Forty-five days', changes: [{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 45 days.' }], reviewers: [LIM] } });
      await asked;
      as('sam', 'Sam Lee'); b = handler.propose({ payload: { pageId: '1', title: 'Fifty ringgit', changes: [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 50 per seat a month.' }], reviewers: [LIM] } });
      [a, b] = await Promise.all([a, b]);
    } finally { kvs.get = real; }
    expect(state.plain['proposalIndex:1'].open.sort()).toEqual([a.proposal.id, b.proposal.id].sort());
    as('priya', 'Priya');
    expect((await handler.page({ payload: { pageId: '1' } })).proposals).toHaveLength(2);
  });
  it('a clash written onto a change while it is being approved keeps the approval and the clash', async () => {
    const p = await propose([{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 45 days.' }]);
    as('lim', 'Lim Wei');
    await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: 1, index: 0, verdict: 'ok' } });
    const real = kvs.get;
    kvs.get = async (k) => { const v = await real(k); if (k.startsWith('proposal')) await new Promise((r) => setTimeout(r, 30)); return v; };
    let other;
    try {
      as('lim', 'Lim Wei'); const asked = whoAmIAsked(); const approving = handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: 1 } });
      await asked;
      as('sam', 'Sam Lee'); other = (await handler.propose({ payload: { pageId: '1', title: 'Sixty days', changes: [{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 60 days.' }], reviewers: [DANA] } })).proposal;
      expect((await approving).error).toBeUndefined();
    } finally { kvs.get = real; }
    as('priya', 'Priya');
    const stored = (await handler.page({ payload: { pageId: '1' } })).proposals.find((x) => x.id === p.id);
    expect(stored.approvals.lim).toMatchObject({ revision: 1 });
    expect(stored.clashes.map((c) => c.proposalId)).toEqual([other.id]);
  });
  it('1,000 changes published on one page: no stored value passes 240 KiB, and the old list stops at 200 KiB', async () => {
    quickWrites();
    await publishInARow(1000);
    expect(largestValue()).toBeLessThanOrEqual(VALUE_LIMIT_BYTES);
    expect(valueBytes(state.plain['proposals:1'])).toBeLessThanOrEqual(200 * 1024); // the release N mirror, while it fits
    expect(state.plain['proposalIndex:1']).toMatchObject({ open: [], closedCount: 1000, inForce: { version: 1007 } });
    expect(state.plain['proposalIndex:1'].versions).toHaveLength(1000);
    const board = await handler.page({ payload: { pageId: '1' } });
    expect(board.inForce).toMatchObject({ version: 1007, title: 'Fee clause 1000' });
    expect(board.pastCount).toBe(1000);
    expect(board.proposals.length).toBeLessThanOrEqual(21);
  }, 300000);
  it('a change too big to store is refused with a plain message, not a storage error', async () => {
    const huge = Array.from({ length: 160 }, (_, i) => ({ oldText: null, newText: `${'Clause text that goes on and on about the fee. '.repeat(20)}${i}`, after: clause(0) }));
    as('priya', 'Priya');
    const res = await handler.propose({ payload: { pageId: '1', title: 'Rewrite everything', changes: huge, reviewers: [LIM] } });
    expect(res.error).toMatch(/^This change is too big to store/);
    expect(keysUnder('proposal:1:')).toEqual([]);
  });
});

describe('step 6 · receipts per published change', () => {
  it('40 published paragraphs: the copy on the page is split under 32 KB a property, and the check says it matches', async () => {
    quickWrites();
    state.pages['1'].storage = Array.from({ length: 40 }, (_, i) => `<p>${clause(i * 2)}</p>`).join('');
    for (let i = 0; i < 40; i++) await publish(await propose([{ oldText: clause(i * 2), newText: clause(i * 2 + 1) }]));
    const kept = Object.values(state.pageProperties['1']).filter((p) => p.key.startsWith('policy-review-receipts'));
    expect(kept.length).toBeGreaterThan(1);
    for (const p of kept) expect(valueBytes(p.value)).toBeLessThanOrEqual(PROPERTY_LIMIT_BYTES);
    expect(kept.flatMap((p) => p.value.receipts)).toHaveLength(40);
    expect(await handler.receiptsProperty({ payload: { pageId: '1' } })).toEqual({ state: 'match', differing: [] });
  }, 60000);
  it('a receipt whose sentence was edited away outside the app is dropped from the live set on the next load', async () => {
    const p = await publish(await propose([{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 45 days.' }]));
    expect(state.plain['proposalIndex:1'].live).toEqual([`${p.id}:0`]);
    state.pages['1'].storage = state.pages['1'].storage.replace('within 45 days', 'within 50 days');
    state.pages['1'].version += 1;
    await handler.page({ payload: { pageId: '1' } });
    expect(state.plain['proposalIndex:1'].live).toEqual([]);
    expect(keysUnder('receipt:1:')).toEqual([`receipt:1:${p.id}`]); // the receipt itself stays: it is history
  });
  it('where a sentence came from: the same answer on the old layout and after the move', async () => {
    quickWrites();
    await publish(await propose([{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 45 days.' }]));
    await publish(await propose([{ oldText: clause(0), newText: clause(1) }]));
    oldLayoutOnly();
    const asks = ['Invoices are payable within 45 days.', clause(1), 'The support fee is RM 40 per seat a month.', 'Not on the page.'];
    as('priya', 'Priya');
    const before = await Promise.all(asks.map((text) => sentenceReceipt({ pageId: '1', text })));
    await index.migrateOldPages();
    expect(await Promise.all(asks.map((text) => sentenceReceipt({ pageId: '1', text })))).toEqual(before);
    expect(before[0].receipt).toMatchObject({ newText: 'Invoices are payable within 45 days.' });
  });
});

describe('step 7 · page loads read what the page shows, not its history', () => {
  it('the board and the popup make the same number of storage calls at 10 and at 1,000 changes', async () => {
    seedOldHistory(10);
    await index.migrateOldPages();
    const small = { board: await callsFor(() => handler.page({ payload: { pageId: '1' } })), popup: await callsFor(() => handler.page({ payload: { pageId: '1', view: 'popup' }, context: { accountId: 'priya' } })) };
    reset(); addPage(); seedOldHistory(1000);
    await index.migrateOldPages();
    const big = { board: await callsFor(() => handler.page({ payload: { pageId: '1' } })), popup: await callsFor(() => handler.page({ payload: { pageId: '1', view: 'popup' }, context: { accountId: 'priya' } })) };
    console.log(`page loads · board: ${small.board.kvs} storage calls at 10 changes, ${big.board.kvs} at 1,000 · popup: ${small.popup.kvs} and ${big.popup.kvs}`);
    expect(big.board.kvs).toBe(small.board.kvs);
    expect(big.popup.kvs).toBe(small.popup.kvs);
    expect(big.board.confluence).toBe(small.board.confluence);
  }, 60000);
  it('the board’s answer stays under Forge’s 5 MB at 1,000 changes and 10,000 readers', async () => {
    seedOldHistory(1000);
    tenThousandReaders();
    await index.migrateOldPages();
    const board = await handler.page({ payload: { pageId: '1' } });
    const bytes = valueBytes(board);
    console.log(`board answer at 1,000 changes and 10,000 readers: ${(bytes / 1024 / 1024).toFixed(2)} MB`);
    expect(bytes).toBeLessThan(5 * 1000 * 1000);
    expect(Object.keys(board.acks)).toHaveLength(10000);
    expect(board.inForce).toMatchObject({ version: 1001 });
  }, 60000);
  it('page loads carry each due-date result’s counts, not its people; the register asks for the rows', async () => {
    const people = Array.from({ length: 900 }, (_, i) => ({ accountId: `p${i}`, name: `Person ${i}`, state: 'not read', readVersion: null, readAt: null }));
    state.plain['mustReadSnapshot:1:2026-10-01'] = { dueDate: '2026-10-01', version: 7, takenAt: '2026-10-02T00:00:00.000Z', total: 900, onTime: 0, notRead: people.slice(0, 100).map((p) => p.name), notReadCount: 900, groups: [], parts: 1, runId: 'r1', peopleSha256: 'x', people };
    state.plain['mrsPart:1:2026-10-01:r1:001'] = { rows: people };
    state.plain['audience:1'] = [{ accountId: 'p0', name: 'Person 0' }];
    state.plain.audiencePages = ['1'];
    const board = await handler.page({ payload: { pageId: '1' } });
    expect(board.mustReadSnapshots[0]).toMatchObject({ total: 900, notReadCount: 900 });
    expect(board.mustReadSnapshots[0].people).toBeUndefined();
    expect((await handler.pages({})).dueResults[0].snapshot.people).toBeUndefined();
    expect((await handler.mustReadSnapshot({ payload: { pageId: '1', dueDate: '2026-10-01' } })).people).toHaveLength(900);
  });
  it('the register’s inputs: history pages every change and receipt, and on a small page they are the old lists exactly', async () => {
    quickWrites();
    await publish(await propose([{ oldText: clause(0), newText: clause(1) }]));
    const open = await propose([{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 45 days.' }]);
    await publish(await propose([{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 45 per seat a month.' }]));
    as('priya', 'Priya');
    await handler.withdraw({ payload: { pageId: '1', proposalId: open.id, reason: 'Not now' } });
    const board = await handler.page({ payload: { pageId: '1' } });
    expect(await fullHistory('proposals')).toEqual(state.plain['proposals:1']);
    expect(await fullHistory('receipts')).toEqual(state.plain['receipts:1']);
    expect(board.proposals).toEqual(state.plain['proposals:1'].map((p) => ({ ...p, stale: expect.any(Boolean) })));
    expect(board.receipts).toEqual(state.plain['receipts:1']);
  });
  it('history pages 25 changes at a time, so one answer never nears 5 MB', async () => {
    seedOldHistory(60);
    await index.migrateOldPages();
    const first = await handler.history({ payload: { pageId: '1', kind: 'proposals' } });
    expect(first.items).toHaveLength(25);
    expect(first.cursor).toBeTruthy();
    expect(await fullHistory('proposals')).toHaveLength(60);
    expect(await fullHistory('receipts')).toHaveLength(180);
  });
});

describe('step 8 · every page with changes is listed once, whichever layout it is in', () => {
  it('a moved page, an old-layout page and a moved page whose old list stopped are each listed once and reminded once', async () => {
    const eightDaysAgo = new Date(Date.now() - 8 * 86400000).toISOString();
    const waiting = (pageId, n) => ({ ...newProposal({ id: `${pageId}-${n}-w`, pageId, baseVersion: 7, title: `Waiting ${pageId}`, author: 'Priya', authorId: 'priya', changes: [{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 45 days.' }], reviewers: [LIM], at: eightDaysAgo }) });
    addPage({ id: '2', title: 'Leave policy' }); addPage({ id: '3', title: 'Travel policy' });
    for (const id of ['1', '2', '3']) state.plain[`proposals:${id}`] = [waiting(id, 1)];
    await index.migrateOldPages();
    delete state.plain['proposals:2']; delete state.plain['proposals:3']; // moved; their old lists stopped (over 200 KiB)
    state.plain['proposals:4'] = [waiting('4', 1)]; addPage({ id: '4', title: 'Expense policy' }); // never moved
    const { pages } = await handler.pages({});
    expect(pages.map((p) => p.pageId).sort()).toEqual(['1', '2', '3', '4']);
    expect(pages.every((p) => p.open === 1 && p.total === 1)).toBe(true);
    await remindApprovers();
    for (const id of ['1', '2', '3', '4']) expect(state.comments.filter((c) => c.pageId === id)).toHaveLength(1);
  });
});

describe('step 9 · the sweep and the mirror for one release', () => {
  it('the hourly sweep moves pages nobody writes to and carries on after running out of time', async () => {
    for (const id of ['1', '2', '3']) { addPage({ id, title: `Page ${id}` }); state.plain[`proposals:${id}`] = [historicChange(0, 2)].map((p) => ({ ...p, pageId: id })); }
    const realNow = Date.now;
    Date.now = () => realNow() + (keysUnder('proposalIndex:').length >= 1 ? 3600000 : 0); // out of time once one page is moved
    try { await index.migrateOldPages(realNow() + 60000); } finally { Date.now = realNow; }
    expect(keysUnder('proposalIndex:')).toEqual(['proposalIndex:1']);
    expect(state.plain['job:migrate:after']).toBe('1');
    await publishDue(); // the next hour picks up where it stopped
    expect(keysUnder('proposalIndex:')).toEqual(['proposalIndex:1', 'proposalIndex:2', 'proposalIndex:3']);
    expect(state.plain['job:migrate:after']).toBeUndefined();
  });
  it('release N-1 reading only the old keys sees every change and receipt release N wrote on a small page', async () => {
    quickWrites();
    const p1 = await publish(await propose([{ oldText: clause(0), newText: clause(1) }]));
    const p2 = await propose([{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 45 days.' }], { reviewers: [LIM, DANA] });
    await approveAs(p2, DANA);
    const now = await handler.page({ payload: { pageId: '1' } });
    expect(state.plain['proposals:1'].map((p) => p.id)).toEqual([p1.id, p2.id]);
    expect(state.plain['proposals:1']).toEqual(now.proposals.map(({ stale: _s, ...p }) => p));
    expect(state.plain['receipts:1']).toEqual(now.receipts);
    oldLayoutOnly(); // roll back: only the old keys are read
    const rolledBack = await handler.page({ payload: { pageId: '1' } });
    expect(rolledBack.proposals).toEqual(now.proposals);
    expect(rolledBack.receipts).toEqual(now.receipts);
  });
});
