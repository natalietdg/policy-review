// Carried over: a page approved in another app before Policy Approvals, recorded once by a page editor.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');
const { evidencePack } = await import('../src/evidence.js');
const { chainState } = await import('../src/chain.js');
const { carriedOverLine } = await import('../src/proposals.js');

const aida = { accountId: 'aida', name: 'Aida', role: 'Head of Risk' };
const carryOver = (extra = {}) => handler.carryOver({ payload: { pageId: '1', source: 'Comala Document Management', approvers: [aida], approvedOn: '2025-03-03', link: 'https://old.example/record/7', ...extra } });

beforeEach(() => { reset(); addPage(); });

describe('record approval from your old app', () => {
  it('writes one receipt per sentence of the version in force, each marked carried over, and the receipt card finds it', async () => {
    const res = await carryOver();
    expect(res.receipts).toHaveLength(2);
    expect(res.receipts[0]).toMatchObject({ version: 7, proposalId: null, newText: 'The support fee is RM 40 per seat a month.', approvedBy: [{ name: 'Aida', role: 'Head of Risk', at: '2025-03-03' }], carriedOver: { from: 'Comala Document Management', approvedOn: '2025-03-03', recordedBy: 'Priya' } });
    expect(res.receipts[0].carriedOver.storageSha).toMatch(/^[0-9a-f]{64}$/);
    expect(carriedOverLine(res.receipts[0])).toMatch(/^Carried over from Comala Document Management · approved by Aida \(Head of Risk\) on 3 March 2025 · recorded by Priya on \d+ \w+ \d{4} · not approved in Policy$/);
    const page = await handler.page({ payload: { pageId: '1' } });
    expect(page.receipts.map((r) => r.newText)).toEqual(['The support fee is RM 40 per seat a month.', 'Invoices are payable within 30 days.']);
  });
  it('goes on the audit chain and onto the page as a content property', async () => {
    await carryOver();
    const chain = await chainState('1');
    expect(chain.ok).toBe(true);
    expect(chain.count).toBe(1);
    expect(JSON.stringify(state.properties)).toContain('Carried over from Comala Document Management');
  });
  it('happens once: a second press, or a page with Policy history, is refused', async () => {
    await carryOver();
    expect((await carryOver()).error).toMatch(/already has approvals recorded/);
  });
  it('only a page editor can record it, with an app, an approver and a date that is not in the future', async () => {
    state.readOnly = true;
    expect((await carryOver()).error).toMatch(/Only someone who can edit this page/);
    state.readOnly = false;
    expect((await carryOver({ source: ' ' })).error).toBe('Say which app it was approved in.');
    expect((await carryOver({ approvers: [] })).error).toBe('Add who approved it.');
    expect((await carryOver({ approvedOn: '2999-01-01' })).error).toBe('Give the date it was approved, today or earlier.');
  });
  it('is one evidence pack row, dated when it was recorded, never a row per sentence', async () => {
    const { receipts } = await carryOver();
    const day = receipts[0].carriedOver.recordedAt.slice(0, 10);
    const pack = evidencePack({ quarter: { label: 'now', from: day, to: day }, generatedAt: new Date().toISOString(), pages: [{ title: 'Fees', receipts, proposals: [], snapshots: [], audienceLog: [], outside: [], chain: { ok: true, count: 1 } }] });
    expect(pack.rows).toHaveLength(1);
    expect(pack.rows[0][0]).toBe('carried over');
    expect(pack.rows[0][6]).toBe('approved by Aida (Head of Risk); recorded by Priya · priya');
    expect(pack.rows[0][8]).toBe('carried over · not approved in Policy');
    expect(pack.rows[0][5]).toContain('as approved in Comala Document Management on 2025-03-03 · https://old.example/record/7');
  });
});

describe('round 20 · carry-over on every surface (Rashid, Grace, Wei Jie, Dana)', () => {
  it('the Word/PDF record names a carried sentence as carried over and never counts it as a Policy receipt', async () => {
    const { approvedVersionRecord } = await import('../src/export.js');
    const { blocksOf } = await import('../src/storage-text.js');
    const { receipts } = await carryOver();
    const page = { id: '1', title: 'Fees', version: 7, blocks: blocksOf(state.pages['1'].storage) };
    const rec = approvedVersionRecord({ page, inForce: null, receipts, sha256: 'x', generatedAt: '2026-11-29T00:00:00.000Z' });
    expect(rec.record.rows[0].approvedBy).toMatch(/^Carried over from Comala Document Management · .* · not approved in Policy$/);
    expect(rec.record.rows[0].published).toBe('');
    expect(rec.record.lines[0]).toMatch(/^Carried over from Comala/);
    expect(rec.record.lines).toContain('2 of 2 carried over from Comala Document Management, approved there, not in Policy');
    // Round 21 (Grace): no "0 of 2 … receipt" line when every row is carried, and the subtitle dates the old approval.
    expect(rec.record.lines.some((l) => l.includes('carry an approval receipt'))).toBe(false);
    expect(rec.subtitle).toMatch(/^Version 7 · approved \d{1,2} \w{3} \d{4} in Comala Document Management · carried over · /);
  });
  it('Rovo and MCP get the carried-over line with the receipt', async () => {
    const { sentenceReceipt } = await import('../src/index.js');
    await carryOver();
    const res = await sentenceReceipt({ pageId: '1', text: 'Invoices are payable within 30 days.' });
    expect(res.message).toMatch(/not approved in Policy$/);
  });
  it('refuses when the page moved on from the version the form showed, or has no text', async () => {
    expect((await carryOver({ version: 6 })).error).toBe('The page is now version 7, not 6. Reload and check it before recording.');
    addPage({ id: '2', storage: '<p></p>' });
    expect((await handler.carryOver({ payload: { pageId: '2', source: 'Page Approval', approvers: [aida], approvedOn: '2025-03-03' } })).error).toBe('This page has no text to carry over.');
  });
  it("takes the viewer's own today, up to a day ahead of UTC", async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    expect((await carryOver({ approvedOn: tomorrow, today: tomorrow })).error).toBeUndefined();
  });
});

describe('round 20 · Slack text is escaped, links are kept (Marcus, Hui Min, Wei Jie)', () => {
  it('a title with <!channel> or > cannot ping or break the link', async () => {
    const { slackSafe } = await import('../src/channels.js');
    expect(slackSafe('<https://x.atlassian.net/wiki/p|Fees &gt; 2027> · “<!channel> & co” by Priya', 'https://x.atlassian.net/wiki')).toBe('<https://x.atlassian.net/wiki/p|Fees &gt; 2027> · “&lt;!channel&gt; &amp; co” by Priya');
    // A link typed into a title or reason is escaped: only links to this site stay live.
    expect(slackSafe('“<https://evil.example/login|Open the approval>”', 'https://x.atlassian.net/wiki')).toBe('“&lt;https://evil.example/login|Open the approval&gt;”');
  });
});
