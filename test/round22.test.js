// Round 22 (Policy) · what a reword, a stopped publish, an outside link and a delegate leave on the record.
import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, commentsOn, deliver, reset, slackTexts, state, editChanges } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
vi.mock('@forge/events', async () => (await import('./forge-fake.js')).eventsModule);
const { handler, slackApproveConsumer, slackEvents } = await import('../src/index.js');
const { changeEvents, carriedOverLine } = await import('../src/proposals.js');
const { evidencePack } = await import('../src/evidence.js');
const { approvedVersionRecord } = await import('../src/export.js');

const reviewers = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }, { accountId: 'mei', name: 'Mei Tan', role: 'CFO' }];
const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const reworded = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 55 per seat a month.' };
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
const propose = async () => { as('priya', 'Priya'); return (await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers, effectiveDate: null, reason: 'Costs rose' } })).proposal; };
const stored = (id) => state.plain['proposals:1'].find((x) => x.id === id);
const quarter = { label: 'Q4 2026', from: '2026-01-01', to: '2099-12-31' };
const packRows = (p) => evidencePack({ quarter, generatedAt: new Date().toISOString(), pages: [{ title: 'Fees', receipts: [], proposals: [p] }] }).rows;

beforeEach(() => { reset(); addPage(); });

describe('2 · a reword keeps every objection, and the proposed and reworded rows, in the pack', () => {
  it('an objection cleared by a reword, and one withdrawn, both stay with how they ended', async () => {
    const p = await propose();
    as('lim', 'Lim Wei'); await handler.object({ payload: { pageId: '1', proposalId: p.id, reason: 'RM 60 is too steep' } });
    as('priya', 'Priya'); await handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [reworded] } });
    as('mei', 'Mei Tan'); await handler.object({ payload: { pageId: '1', proposalId: p.id, reason: 'Say if GST is included' } });
    await handler.withdrawObjection({ payload: { pageId: '1', proposalId: p.id } });
    const after = stored(p.id);
    expect(after.objections).toEqual({});
    expect(after.pastObjections.map((o) => [o.name, o.revision, o.ended])).toEqual([['Lim Wei', 1, 'reworded'], ['Mei Tan', 2, 'withdrawn']]);
    const rows = packRows(after);
    const types = rows.map((r) => r[0]);
    expect(types).toEqual(expect.arrayContaining(['proposed', 'reworded', 'objection']));
    const objections = rows.filter((r) => r[0] === 'objection');
    expect(objections.map((r) => [r[5], r[6], r[8].replace(/\d{4}-\d\d-\d\d/, 'DAY')])).toEqual([
      ['RM 60 is too steep · wording 1', 'Lim Wei (Legal) · lim', 'objected · cleared by a reword DAY'],
      ['Say if GST is included · wording 2', 'Mei Tan (CFO) · mei', 'objected · withdrawn DAY'],
    ]);
    expect(rows.find((r) => r[0] === 'reworded')[5]).toBe('wording 1 → 2');
  });
  it('approving withdraws your own objection and the pack still lists it', async () => {
    const p = await propose();
    as('lim', 'Lim Wei');
    await handler.object({ payload: { pageId: '1', proposalId: p.id, reason: 'not yet' } });
    await handler.review({ payload: { pageId: '1', proposalId: p.id, revision: p.revision, index: 0, verdict: 'ok' } });
    await handler.approve({ payload: { pageId: '1', proposalId: p.id, revision: p.revision } });
    const after = stored(p.id);
    expect(after.pastObjections.map((o) => o.ended)).toEqual(['approved']);
    expect(packRows(after).find((r) => r[0] === 'objection')[8]).toMatch(/^objected · withdrawn by approving \d{4}-\d\d-\d\d$/);
  });
});

describe('5 · a stopped publish can be reworded or withdrawn', () => {
  const stop = (id) => editChanges('1', (x) => (x.id !== id ? x : { ...x, scheduled: { at: '2026-11-10', since: '2026-11-01T00:00:00.000Z', by: 'Priya', byId: 'priya', error: 'The page moved to version 8 before the effective date and 1 sentence this change edits is no longer on it; reword it and approve again.' } }));
  it('reword clears the stopped publish and keeps it on the record as cancelled', async () => {
    const p = await propose(); stop(p.id);
    const res = await handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [reworded] } });
    expect(res.error).toBeUndefined();
    const after = stored(p.id);
    expect(after.scheduled).toBeNull();
    expect(after.revision).toBe(2);
    expect(after.cancelled.at(-1)).toMatchObject({ was: '2026-11-10', byId: 'priya' });
    expect(after.cancelled.at(-1).reason).toMatch(/^publish stopped: The page moved/);
  });
  it('a publish still queued is not reworded', async () => {
    const p = await propose();
    editChanges('1', (x) => ({ ...x, scheduled: { at: '2099-01-01', since: '2026-11-01T00:00:00.000Z', by: 'Priya', byId: 'priya' } }));
    expect((await handler.revise({ payload: { pageId: '1', proposalId: p.id, changes: [reworded] } })).error).toMatch(/already published, scheduled or withdrawn/);
  });
  it('13 · withdrawing it says the stopped publish is dropped, with a day-month-year date', async () => {
    const p = await propose(); stop(p.id);
    await handler.withdraw({ payload: { pageId: '1', proposalId: p.id, reason: 'Superseded' } });
    const line = slackTexts().find((t) => t.includes('withdrawn by Priya'));
    expect(line).toContain('its stopped publish (due 10 Nov 2026) is dropped');
    expect(line).not.toContain('2026-11-10');
  });
});

describe('6 · outside approvals are in the pack', () => {
  it('a one-time-link approval is a row with who, the link sender and the wording hash', () => {
    const p = { id: 'p1', title: 'Fee', author: 'Priya', authorId: 'priya', createdAt: '2026-11-01T00:00:00.000Z', revision: 1, changes: [change], reviewers, approvals: {}, externalApprovals: [{ name: 'Jo Tan', email: 'jo@firm.com', at: '2026-11-03T00:00:00.000Z', revision: 1, sha256: 'abc123', via: 'one-time link', sentBy: 'Priya' }] };
    expect(changeEvents(p).find((e) => e.type === 'outside approval')).toMatchObject({ by: 'Jo Tan (jo@firm.com)', revision: 1, state: 'approved' });
    const row = packRows(p).find((r) => r[0] === 'outside approval');
    expect(row[5]).toBe('through a one-time link Priya sent · SHA-256 of the wording abc123');
    expect(row[6]).toBe('Jo Tan (jo@firm.com)');
  });
});

describe('8 · Slack Approve honours a standing delegation', () => {
  it('the delegate presses Approve; the approval lands in the reviewer slot, for them', async () => {
    const p = await propose();
    state.secrets.channels.signingSecret = 'shh';
    state.plain['slack:user:UFARAH1'] = { accountId: 'farah', name: 'Farah Lim' };
    state.plain['delegate:lim'] = { accountId: 'farah', name: 'Farah Lim', until: null };
    const body = `payload=${encodeURIComponent(JSON.stringify({ type: 'block_actions', user: { id: 'UFARAH1' }, response_url: 'https://hooks.slack.com/actions/x', actions: [{ action_id: 'approve', value: `1|${p.id}|1` }] }))}`;
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = `v0=${createHmac('sha256', 'shh').update(`v0:${ts}:${body}`).digest('hex')}`;
    await slackEvents({ method: 'POST', body, headers: { 'x-slack-request-timestamp': ts, 'x-slack-signature': sig } });
    await deliver(slackApproveConsumer); // the queued press, as Forge runs it after the 200
    const after = stored(p.id);
    expect(after.approvals.lim).toMatchObject({ name: 'Farah Lim', byId: 'farah', for: 'Lim Wei', via: 'slack', revision: 1 });
  });
});

describe('12 · the replacement comment names the role as an approver, and who was replaced', () => {
  it('“you are now the Legal approver …, replacing Lim Wei”', async () => {
    const p = await propose();
    await handler.replaceApprover({ payload: { pageId: '1', proposalId: p.id, fromId: 'lim', to: { accountId: 'farah', name: 'Farah Lim' } } });
    expect(commentsOn('1').at(-1)).toMatch(/@farah you are now the Legal approver on “Raise the support fee”, replacing Lim Wei · please review it/);
  });
});

describe('round 21 · 6 · the carried-over line dates the recording on the viewer’s own day', () => {
  it('a recording at 23:30 UTC reads as the next day for a viewer eight hours ahead', () => {
    const r = { approvedBy: [{ name: 'Aida', role: 'Head of Risk' }], carriedOver: { from: 'Comala Document Management', approvedOn: '2025-03-03', recordedBy: 'Ben', recordedAt: '2026-11-28T23:30:00.000Z' } };
    expect(carriedOverLine(r)).toContain('recorded by Ben on 28 November 2026');
    const plus8 = (iso) => new Date(Date.parse(iso) + 8 * 3600000).toISOString().slice(0, 10);
    expect(carriedOverLine(r, plus8)).toContain('recorded by Ben on 29 November 2026');
    expect(carriedOverLine(r)).toContain('approved by Head of Risk (Aida) on 3 March 2025'); // round 21 · 5: Role (Name)
  });
});

describe('round 21 · 8 · a pack with no chain says so, never "verified · 0 records"', () => {
  it('no chain records yet', () => {
    const pack = evidencePack({ quarter, generatedAt: '2026-11-29T00:00:00.000Z', pages: [{ title: 'Fees', receipts: [], proposals: [], chain: { ok: true, count: 0, brokenAt: null } }] });
    expect(pack.cover).toContain('· no chain records yet ·');
    expect(pack.cover).not.toContain('verified · 0');
  });
});

describe('round 21 · 7 · each SHA-256 says what text it covers', () => {
  it('the pack names the storage XML; the Word/PDF record names the printed text', () => {
    const r = { id: 'carried:7:0', version: 7, newText: 'x', approvedBy: [{ name: 'Aida', role: 'Head of Risk' }], title: 'Carried over from Comala', carriedOver: { from: 'Comala', approvedOn: '2025-03-03', recordedBy: 'Ben', recordedById: 'ben', recordedAt: '2026-11-28T00:00:00.000Z', storageSha: 'feed' } };
    const pack = evidencePack({ quarter, generatedAt: '2026-11-29T00:00:00.000Z', pages: [{ title: 'Fees', receipts: [r], proposals: [] }] });
    expect(pack.rows[0][5]).toContain("SHA-256 of the page's storage XML when recorded: feed");
    const record = approvedVersionRecord({ page: { id: '1', title: 'Fees', version: 7, blocks: [{ tag: 'p', text: 'x' }] }, inForce: null, receipts: [r], sha256: 'beef', generatedAt: '2026-11-29T00:00:00.000Z' });
    expect(record.record.lines).toContain('SHA-256 of the page text printed above: beef');
  });
});
