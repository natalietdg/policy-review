// Round 10 · outcome lens, item 5: Must read readers hear at publish by default, with a site opt-out.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, commentsOn, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');
const { channelSettings, setChannels } = await import('../src/channels.js');

const change = { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' };
const as = (accountId, displayName) => { state.me = { accountId, displayName }; };
// A change with one approver, approved and published today, on a page whose Must read list is Sam.
async function publishWithReaders() {
  state.plain['audience:1'] = [{ accountId: 'sam', name: 'Sam Lee' }];
  as('priya', 'Priya');
  const { proposal } = await handler.propose({ payload: { pageId: '1', title: 'Raise the support fee', changes: [change], reviewers: [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }], effectiveDate: null } });
  as('lim', 'Lim Wei');
  await handler.review({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision, index: 0, verdict: 'ok' } });
  await handler.approve({ payload: { pageId: '1', proposalId: proposal.id, revision: proposal.revision } });
  as('priya', 'Priya');
  return handler.merge({ payload: { pageId: '1', proposalId: proposal.id } });
}

beforeEach(() => { reset(); addPage(); });

describe('Must read at publish', () => {
  it('mentions every reader when the version goes live, with no site setting', async () => {
    await publishWithReaders();
    const told = commentsOn('1').find((c) => c.includes('@sam'));
    expect(told).toContain('version 8 of “Service fee schedule” is in force');
  });
  it('stays quiet for readers when the site opts out', async () => {
    await setChannels({ tellReaders: false, appName: 'x' });
    await publishWithReaders();
    expect(commentsOn('1').some((c) => c.includes('@sam'))).toBe(false);
  });
  it('reports the setting as on until someone turns it off', async () => {
    expect((await channelSettings('priya')).tellReaders).toBe(true);
    await setChannels({ tellReaders: false, appName: 'x' });
    expect((await channelSettings('priya')).tellReaders).toBe(false);
  });
});

describe('the board knows what the viewer still has to read', () => {
  it('flags a page whose Must read lists the viewer and whose version they have not read', async () => {
    state.plain.audiencePages = ['1'];
    state.plain['audience:1'] = [{ accountId: 'sam', name: 'Sam Lee' }];
    state.plain['review:1'] = { dueDate: '2026-12-01', by: 'Dana Ong', byId: 'dana' };
    as('sam', 'Sam Lee');
    expect((await handler.pages({})).pages[0]).toMatchObject({ pageId: '1', meToRead: true, dueDate: '2026-12-01' });
    state.plain['acks:1'] = { sam: { name: 'Sam Lee', version: 7, at: '2026-11-20T09:00:00.000Z' } };
    expect((await handler.pages({})).pages[0].meToRead).toBe(false);
    as('lim', 'Lim Wei');
    state.plain['acks:1'] = {};
    expect((await handler.pages({})).pages[0].meToRead).toBe(false);
  });
});

describe('the "soon" reminder after a fresh publish', () => {
  it('skips readers the publish comment reached in the last 3 days, and still reminds the others', async () => {
    const { remindAudiences } = await import('../src/index.js');
    const due = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    state.plain['review:1'] = { dueDate: due, by: 'Dana Ong', byId: 'dana' };
    state.plain.audiencePages = ['1'];
    await publishWithReaders(); // Sam told at publish, version 8
    state.plain['audience:1'] = [{ accountId: 'sam', name: 'Sam Lee' }, { accountId: 'kim', name: 'Kim Ho' }]; // Kim added after
    const before = commentsOn('1').length;
    await remindAudiences();
    const soon = commentsOn('1').slice(before);
    expect(soon).toHaveLength(1);
    expect(soon[0]).toContain('@kim'); expect(soon[0]).not.toContain('@sam');
  });
});
