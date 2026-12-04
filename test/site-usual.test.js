// Site default approvers: one list for the whole site, used only when the page and its space have none.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, reset, state } from './forge-fake.js';

vi.mock('@forge/api', async () => (await import('./forge-fake.js')).apiModule);
vi.mock('@forge/kvs', async () => (await import('./forge-fake.js')).kvsModule);
vi.mock('@forge/resolver', async () => (await import('./forge-fake.js')).resolverModule);
const { handler } = await import('../src/index.js');

const ADMIN = { extension: { type: 'confluence:globalSettings' } };
const PAGE_PANEL = { extension: { type: 'confluence:contentBylineItem' } };
const siteApprovers = [{ accountId: 'cfo', name: 'Chen CFO', role: 'Finance' }];
const spaceApprovers = [{ accountId: 'hr', name: 'Hana HR', role: 'HR' }];
const pageApprovers = [{ accountId: 'lim', name: 'Lim Wei', role: 'Legal' }];

const setSite = (usual, context = ADMIN) => handler.setSiteUsualApprovers({ payload: { usual }, context });
const setSpace = (usual) => handler.setSpaceUsual({ payload: { pageId: '1', usual } });
const proposeTo = (reviewers) => handler.propose({ payload: { pageId: '1', title: 'Raise the fee', changes: [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month.' }], reviewers, effectiveDate: null, reason: 'Costs rose' } });
const usualOnPage = async () => { const d = await handler.page({ payload: { pageId: '1' } }); return { from: d.usualFrom, ids: d.usual.map((r) => r.accountId) }; };
const tick = () => new Promise((r) => setTimeout(r, 5)); // usualAt timestamps are ISO strings: keep the order strict

beforeEach(() => { reset(); addPage(); });

describe('usual approvers fall back page → space → site', () => {
  it('nothing set anywhere: no usual approvers', async () => {
    expect(await usualOnPage()).toEqual({ from: null, ids: [] });
  });
  it('only the site list: the page starts from the site default', async () => {
    await setSite(siteApprovers);
    expect(await usualOnPage()).toEqual({ from: 'site', ids: ['cfo'] });
  });
  it('a space list set before the site list still beats it', async () => {
    await setSpace(spaceApprovers); await tick(); await setSite(siteApprovers);
    expect(await usualOnPage()).toEqual({ from: 'space', ids: ['hr'] });
  });
  it('the page list beats an older space list and the site list', async () => {
    await setSite(siteApprovers); await setSpace(spaceApprovers); await tick(); await proposeTo(pageApprovers);
    expect(await usualOnPage()).toEqual({ from: 'page', ids: ['lim'] });
  });
  it('a space list set after the page list wins, as before', async () => {
    await setSite(siteApprovers); await proposeTo(pageApprovers); await tick(); await setSpace(spaceApprovers);
    expect(await usualOnPage()).toEqual({ from: 'space', ids: ['hr'] });
  });
});

describe('the site list is set only from the admin page', () => {
  it('saves with its own timestamp and reads back', async () => {
    const res = await setSite(siteApprovers);
    expect(res.usual).toEqual(siteApprovers);
    expect(state.plain['usualAt:usual:site']).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect((await handler.siteUsualApprovers({ context: ADMIN })).usual).toEqual(siteApprovers);
  });
  it('is refused from the page panel and leaves the list unset', async () => {
    expect((await setSite(siteApprovers, PAGE_PANEL)).error).toMatch(/Confluence admin/);
    expect((await handler.siteUsualApprovers({ context: PAGE_PANEL })).error).toMatch(/Confluence admin/);
    expect(await usualOnPage()).toEqual({ from: null, ids: [] });
  });
});
