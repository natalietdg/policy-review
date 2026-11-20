// Round 10 · outcome lens, item 4: due-date results are posted where people work, and each quarter's evidence pack is
// saved as a Confluence page without anyone pressing Download. Each test failed before its fix.
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, commentsOn, reset, slackTexts, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { remindAudiences, saveEvidencePacks } = await import('../src/index.js');
const { previousQuarter, evidencePack } = await import('../src/evidence.js');

const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
beforeEach(() => { reset(); addPage(); });

describe('Must read results after the due date', () => {
  const setUp = () => {
    const due = day(-1);
    state.plain.audiencePages = ['1'];
    state.plain['audience:1'] = [{ accountId: 'lim', name: 'Lim Wei' }, { accountId: 'sam', name: 'Sam Lee' }];
    state.plain['review:1'] = { dueDate: due, by: 'Dana Ong', byId: 'dana' };
    state.plain['acks:1'] = { lim: { name: 'Lim Wei', version: 7, at: `${day(-3)}T09:00:00.000Z`, history: [] } };
    state.versions['1'] = [{ number: 7, createdAt: `${day(-30)}T09:00:00.000Z` }];
    return due;
  };
  it('posts the result to the owner on the page and to the channel, once', async () => {
    const due = setUp();
    await remindAudiences();
    await remindAudiences();
    const results = commentsOn('1').filter((c) => c.includes('closed'));
    expect(results).toEqual([`@dana Must read for version 7 of “Service fee schedule” closed ${due}: 1 of 2 read on time · not read: Sam Lee`]);
    expect(slackTexts().filter((t) => t.startsWith('Must read for version 7'))).toHaveLength(1);
    expect(slackTexts().find((t) => t.startsWith('Must read for version 7')).split('\n')[0]).toBe(`Must read for version 7 of “Service fee schedule” closed ${due}: 1 of 2 read on time · not read: Sam Lee`);
  });
  it('does not post a result frozen more than a week ago, so a deploy does not replay old due dates', async () => {
    const due = setUp();
    state.plain[`mustReadSnapshot:1:${due}`] = { dueDate: due, version: 7, takenAt: `${day(-10)}T00:00:00.000Z`, groups: [], people: [{ accountId: 'sam', name: 'Sam Lee', state: 'not read' }] };
    await remindAudiences();
    expect(commentsOn('1').filter((c) => c.includes('closed'))).toEqual([]);
  });
});

describe('the quarter a pack covers', () => {
  it('is the quarter before the one we are in, across a year end', () => {
    expect(previousQuarter('2026-10-01T05:00:00.000Z')).toEqual({ label: 'Q3 2026', from: '2026-07-01', to: '2026-09-30' });
    expect(previousQuarter('2027-01-15T00:00:00.000Z')).toEqual({ label: 'Q4 2026', from: '2026-10-01', to: '2026-12-31' });
    expect(previousQuarter('2026-05-31T23:00:00.000Z')).toEqual({ label: 'Q1 2026', from: '2026-01-01', to: '2026-03-31' });
  });
  it('keeps only rows dated inside the quarter, with a SHA-256 over them', () => {
    const pack = evidencePack({ quarter: { label: 'Q3 2026', from: '2026-07-01', to: '2026-09-30' }, generatedAt: '2026-10-01T05:00:00.000Z', pages: [{ title: 'Fees', controlId: 'CC5.3', receipts: [{ version: 8, proposalId: 'p1', title: 'Raise', newText: 'RM 60', proposedBy: 'Priya', approvedBy: [{ name: 'Lim Wei', role: 'Legal', at: '2026-08-01T00:00:00.000Z' }], mergedAt: '2026-08-02T00:00:00.000Z', effectiveDate: null }, { version: 9, proposalId: 'p2', title: 'Later', newText: 'x', proposedBy: 'Priya', approvedBy: [], mergedAt: '2026-10-02T00:00:00.000Z' }], proposals: [], snapshots: [], audienceLog: [], outside: [], chain: { ok: true, count: 4 } }] });
    expect(pack.rows.map((r) => r[0])).toEqual(['receipt']);
    expect(pack.cover).toMatch(/^# Evidence pack · Q3 2026 · 1 page · period 2026-07-01 to 2026-09-30 · generated 2026-10-01T05:00:00.000Z by Policy Approvals \(scheduled\) · 1 rows: 1 receipt · chain verified · 4 records · SHA-256 of the rows below: [0-9a-f]{64}$/);
    expect(pack.cover.slice(-64)).toBe(createHash('sha256').update(pack.body, 'utf8').digest('hex'));
  });
});

describe('the quarterly evidence pack page', () => {
  const published = () => {
    state.plain['proposals:1'] = [{ id: '1-1-a', pageId: '1', title: 'Raise the support fee', author: 'Priya', authorId: 'priya', reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], approvals: { lim: { name: 'Lim Wei', byId: 'lim', revision: 1, at: '2026-08-05T09:00:00.000Z' } }, objections: {}, revision: 1, changes: [{ oldText: 'a', newText: 'b' }], merged: { version: 8, at: '2026-08-10T09:00:00.000Z' }, createdAt: '2026-08-01T09:00:00.000Z' }];
    state.plain['receipts:1'] = [{ id: '1-1-a:0', version: 8, proposalId: '1-1-a', title: 'Raise the support fee', newText: 'b', oldText: 'a', proposedBy: 'Priya', approvedBy: [{ name: 'Lim Wei', role: 'Legal', accountId: 'lim', at: '2026-08-05T09:00:00.000Z' }], mergedBy: 'Priya', mergedById: 'priya', mergedAt: '2026-08-10T09:00:00.000Z', effectiveDate: null }];
    state.versions['1'] = [{ number: 8, createdAt: '2026-08-10T09:00:00.000Z' }];
  };
  it('saves last quarter\'s pack as a page in the space, once', async () => {
    published();
    await saveEvidencePacks(Date.now() + 60000, '2026-10-01T05:00:00.000Z');
    await saveEvidencePacks(Date.now() + 60000, '2026-10-01T06:00:00.000Z');
    expect(state.created).toHaveLength(1);
    const page = state.created[0];
    expect(page.spaceId).toBe('S1');
    expect(page.title).toBe('Evidence pack Q3 2026 · Policy Approvals');
    expect(page.body.value).toContain('# Evidence pack · Q3 2026 · 1 page');
    expect(page.body.value).toMatch(/SHA-256 of the rows below: [0-9a-f]{64}/);
    expect(page.body.value).toContain('<td>receipt</td>');
    expect(page.body.value).toContain('<td>approval</td>');
  });
  it('writes nothing for a space with no rows in the quarter', async () => {
    published();
    await saveEvidencePacks(Date.now() + 60000, '2026-08-15T05:00:00.000Z'); // Q2 2026 has nothing on this page
    expect(state.created).toHaveLength(0);
  });
});
