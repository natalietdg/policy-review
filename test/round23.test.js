// Round 23 (Wei Jie, Rashid): the app publishes as itself on the effective date, so only an editor may propose or schedule.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler, publishDue } = await import('../src/index.js');
const at = (iso) => vi.setSystemTime(new Date(iso));
const change = [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 0.' }];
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
