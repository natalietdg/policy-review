// Round 15 · A4: no evidence pack page could exist before January, because the job packs only a finished quarter.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { savePackSoFar } = await import('../src/index.js');
const { quarterSoFar } = await import('../src/evidence.js');

beforeEach(() => {
  reset(); addPage();
  state.plain['proposals:1'] = [{ id: '1-1-a', pageId: '1', title: 'Travel meals', author: 'Priya', authorId: 'priya', reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], approvals: { lim: { name: 'Lim Wei', byId: 'lim', revision: 1, at: '2026-11-14T09:00:00.000Z' } }, objections: {}, revision: 1, changes: [{ oldText: 'a', newText: 'b' }], merged: { version: 8, at: '2026-11-15T09:00:00.000Z' }, createdAt: '2026-11-10T09:00:00.000Z' }];
  state.plain['receipts:1'] = [{ id: '1-1-a:0', version: 8, proposalId: '1-1-a', title: 'Travel meals', newText: 'b', oldText: 'a', proposedBy: 'Priya', proposedById: 'priya', approvedBy: [{ name: 'Lim Wei', role: 'Legal', accountId: 'lim', at: '2026-11-14T09:00:00.000Z' }], mergedBy: 'Priya', mergedById: 'priya', mergedAt: '2026-11-15T09:00:00.000Z', effectiveDate: null }];
  state.versions['1'] = [{ number: 8, createdAt: '2026-11-15T09:00:00.000Z' }];
});

describe('A4 · this quarter so far, saved on demand', () => {
  it('runs from the quarter start to today', () => {
    expect(quarterSoFar('2026-11-26T05:00:00.000Z')).toEqual({ label: 'Q4 2026 to 26 Nov', from: '2026-10-01', to: '2026-11-26' });
  });
  it('saves the page\'s space pack so far as a page and returns its id', async () => {
    const res = await savePackSoFar('1', '2026-11-26T05:00:00.000Z');
    expect(res.error).toBeUndefined();
    expect(state.created).toHaveLength(1);
    expect(state.created[0].title).toBe('Evidence pack Q4 2026 to 26 Nov · Policy Approvals');
    expect(state.created[0].body.value).toContain('<td>receipt</td>');
    expect(res.pageId).toBeTruthy();
  });
  it('says so when the quarter has nothing yet, and writes nothing', async () => {
    state.plain['proposals:1'] = []; state.plain['receipts:1'] = []; state.versions['1'] = [];
    expect((await savePackSoFar('1', '2026-11-26T05:00:00.000Z')).error).toBe('Nothing recorded in Q4 2026 to 26 Nov yet.');
    expect(state.created).toHaveLength(0);
  });
});
