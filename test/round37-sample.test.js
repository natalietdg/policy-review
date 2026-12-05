// Round 37 walkthrough part 2 · Policy 1 and 7: the sample page is stored, shown after reload, and reused.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');

beforeEach(() => { reset(); state.me = { accountId: 'nat', displayName: 'Natalie' }; });

describe('Policy 1 · the made sample is findable after reload', () => {
  it('stores the page id, title and url, and samplePage returns it', async () => {
    expect(await handler.samplePage({ payload: {} })).toEqual({ sample: null });
    const seeded = await handler.seedSample({ payload: { spaceId: 'S1' } });
    expect(seeded.error).toBeUndefined();
    expect(seeded).toMatchObject({ id: seeded.pageId, url: `/spaces/x/pages/${seeded.pageId}`, by: 'Natalie' });
    expect(seeded.title).toMatch(/\(sample \d{4}-\d{2}-\d{2}\)$/);
    const { sample } = await handler.samplePage({ payload: {} });
    expect(sample).toMatchObject({ pageId: seeded.pageId, url: seeded.url });
  });
});

describe('Policy 7 · a second press reuses the sample', () => {
  it('returns the existing page and creates nothing while it still exists', async () => {
    const first = await handler.seedSample({ payload: { spaceId: 'S1' } });
    const second = await handler.seedSample({ payload: { spaceId: 'S2' } });
    expect(second).toMatchObject({ existing: true, id: first.id, pageId: first.pageId });
    expect(state.created).toHaveLength(1);
  });
  it('makes a new sample when the stored page was deleted, and stores the new one', async () => {
    const first = await handler.seedSample({ payload: { spaceId: 'S1' } });
    delete state.pages[first.pageId]; // Confluence now answers 404
    expect(await handler.samplePage({ payload: {} })).toEqual({ sample: null });
    const second = await handler.seedSample({ payload: { spaceId: 'S1' } });
    expect(second.error).toBeUndefined();
    expect(second.existing).toBeUndefined();
    expect(second.pageId).not.toBe(first.pageId);
    expect(state.created).toHaveLength(2);
    expect((await handler.samplePage({ payload: {} })).sample.pageId).toBe(second.pageId);
  });
});

describe('the sample\'s approved change publishes on the first press', () => {
  it('has no date and no schedule, and Publish writes version 3 now', async () => {
    const seeded = await handler.seedSample({ payload: { spaceId: 'S1' } });
    const ready = state.plain[`proposals:${seeded.pageId}`].find((p) => p.title === 'Premium tickets within two hours');
    expect(ready).toMatchObject({ effectiveDate: null, scheduled: null, merged: null });
    expect(state.plain['scheduled:merges'] ?? []).toEqual([]);
    const result = await handler.merge({ payload: { pageId: seeded.pageId, proposalId: ready.id, tzOffsetMinutes: -480 } });
    expect(result.error).toBeUndefined();
    expect(result.proposal.merged.version).toBe(3);
    expect(state.pages[seeded.pageId].version).toBe(3);
    expect(state.versions[seeded.pageId][0].message).toMatch(/Premium tickets within two hours.*effective on publish/);
  });
});
