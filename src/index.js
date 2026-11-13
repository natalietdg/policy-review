// The Forge side: reads the page, stores proposals and receipts, and writes the page once at merge.
// The panel does the reading; this file only moves data and enforces the two rules that must hold server-side:
// approvals bind to a revision, and a merge against a page that moved on is a conflict, not an overwrite.
import Resolver from '@forge/resolver';
import api, { route, storage } from '@forge/api';
import { applyChanges, blocksOf, diffBlocks } from './storage-text.js';
import { approve, isStale, newProposal, receiptsFor, reviewState, revise } from './proposals.js';
import { SAMPLE_PAGE } from './sample.js';

const resolver = new Resolver();
const proposalsKey = (pageId) => `proposals:${pageId}`;
const receiptsKey = (pageId) => `receipts:${pageId}`;
const readList = async (key) => (await storage.get(key)) ?? [];

async function readPage(pageId) {
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`);
  if (!res.ok) throw new Error(`Confluence ${res.status} reading page ${pageId}`);
  const page = await res.json();
  return { id: page.id, title: page.title, version: page.version?.number ?? 0, storage: page.body?.storage?.value ?? '', status: page.status };
}

// The person's unpublished draft of the page, read with get-draft=true (same scope as the page itself); null when none.
async function readDraft(pageId) {
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage&get-draft=true`);
  if (!res.ok) return null;
  const page = await res.json();
  return page.body?.storage?.value ?? null;
}

async function currentUser() {
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/user/current`);
  const me = await res.json();
  return { accountId: me.accountId, displayName: me.displayName };
}

// Everything the panel needs in one call.
resolver.define('page', async ({ payload }) => {
  const { pageId } = payload;
  const [page, proposals, receipts, me] = await Promise.all([readPage(pageId), readList(proposalsKey(pageId)), readList(receiptsKey(pageId)), currentUser()]);
  return { page: { ...page, blocks: blocksOf(page.storage) }, proposals: proposals.map((p) => ({ ...p, stale: isStale(p, page.version) })), receipts, me };
});

// Draft-then-diff: the proposer edits the page as usual and saves a draft; the proposal is the sentences that differ.
resolver.define('draft', async ({ payload }) => {
  const page = await readPage(payload.pageId);
  const draft = await readDraft(payload.pageId);
  if (draft === null || draft === page.storage) return { changes: [] };
  return { changes: diffBlocks(blocksOf(page.storage), blocksOf(draft)) };
});

// Reviewer search: real people with real account ids, so an approval can be matched to the person who clicks it.
resolver.define('users', async ({ payload }) => {
  const query = String(payload.query ?? '').trim();
  if (query.length < 2) return { users: [] };
  const cql = `user.fullname~"${query.replace(/"/g, '')}"`;
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/search/user?cql=${cql}&limit=8`);
  if (!res.ok) return { users: [], error: `Confluence ${res.status} searching for people` };
  const { results = [] } = await res.json();
  return { users: results.map((r) => ({ accountId: r.user?.accountId, displayName: r.user?.displayName })).filter((u) => u.accountId) };
});

resolver.define('propose', async ({ payload }) => {
  const { pageId, title, changes, reviewers, effectiveDate, reason } = payload;
  const [page, me, proposals] = await Promise.all([readPage(pageId), currentUser(), readList(proposalsKey(pageId))]);
  const proposal = newProposal({ id: `${pageId}-${proposals.length + 1}`, pageId, baseVersion: page.version, title, author: me.displayName, authorId: me.accountId, changes, reviewers, effectiveDate, reason, at: new Date().toISOString() });
  await storage.set(proposalsKey(pageId), [...proposals, proposal]);
  return { proposal };
});

async function update(pageId, proposalId, fn) {
  const proposals = await readList(proposalsKey(pageId));
  const i = proposals.findIndex((p) => p.id === proposalId);
  if (i < 0) return { error: 'That proposal no longer exists.' };
  const result = await fn(proposals[i]);
  if (result.error) return result;
  proposals[i] = result.proposal;
  await storage.set(proposalsKey(pageId), proposals);
  return result;
}

resolver.define('revise', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => ({ proposal: revise(p, payload.changes, new Date().toISOString()) })));

resolver.define('approve', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  const reviewer = p.reviewers.find((r) => r.accountId === me.accountId);
  if (!reviewer) return { error: 'Only a named reviewer can approve this proposal.' };
  return { proposal: approve(p, reviewer, new Date().toISOString()) };
}));

// Merge: every reviewer approved this revision, the page is still at the base version, every old sentence is still there.
// Then one page write, one receipt per change, and the proposal closes with the version it became.
resolver.define('merge', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const { ready } = reviewState(p);
  if (!ready) return { error: 'Not every reviewer has approved this revision.' };
  const [page, me] = await Promise.all([readPage(p.pageId), currentUser()]);
  if (page.version !== p.baseVersion) return { error: `The page moved to version ${page.version} since this proposal was written against version ${p.baseVersion}. Rebase it first.` };
  const { storage: body, conflicts } = applyChanges(page.storage, p.changes);
  if (conflicts.length) return { error: `${conflicts.length} sentence(s) in this proposal are no longer on the page.`, conflicts };
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${p.pageId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: p.pageId, status: 'current', title: page.title, body: { representation: 'storage', value: body }, version: { number: page.version + 1, message: `Proposal ${p.id} merged, effective ${p.effectiveDate ?? 'on merge'}` } }),
  });
  if (!res.ok) return { error: `Confluence ${res.status} writing the page` };
  const written = await res.json();
  const merged = { version: written.version?.number ?? page.version + 1, at: new Date().toISOString(), by: me.displayName, byId: me.accountId };
  const receipts = await readList(receiptsKey(p.pageId));
  await storage.set(receiptsKey(p.pageId), [...receipts, ...receiptsFor(p, merged)]);
  return { proposal: { ...p, merged } };
}));

// Rebase: a stale proposal re-reads the page; sentences still present carry over, missing ones are reported.
resolver.define('rebase', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const page = await readPage(p.pageId);
  const { conflicts } = applyChanges(page.storage, p.changes);
  if (conflicts.length) return { error: `${conflicts.length} sentence(s) changed under this proposal; edit them, then rebase.`, conflicts };
  return { proposal: revise({ ...p, baseVersion: page.version }, p.changes, new Date().toISOString()) };
}));

// One click from the panel: a sample policy page in this space, so the demo starts on a real page.
resolver.define('seedSample', async ({ payload }) => {
  const { spaceId } = payload;
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spaceId, status: 'current', title: SAMPLE_PAGE.title, body: { representation: 'storage', value: SAMPLE_PAGE.storage } }),
  });
  if (!res.ok) return { error: `Confluence ${res.status} creating the sample page` };
  const page = await res.json();
  return { id: page.id, url: page._links?.webui ?? null };
});

export const handler = resolver.getDefinitions();

// The Rovo action: a held draft. It never has reviewers approved and never merges on its own.
export async function draftProposal(payload) {
  const input = payload?.inputs ?? payload ?? {};
  const { pageId, oldText, newText, reason } = input;
  if (!pageId || !newText) return { error: 'pageId and newText are required' };
  const page = await readPage(pageId);
  const found = !oldText || blocksOf(page.storage).some((b) => b.text === oldText);
  if (!found) return { error: 'That sentence is not on the page exactly as given; quote it exactly.' };
  const proposals = await readList(proposalsKey(pageId));
  const proposal = newProposal({ id: `${pageId}-${proposals.length + 1}`, pageId, baseVersion: page.version, title: reason ? reason.slice(0, 80) : 'Draft from Rovo', author: 'Rovo', authorId: 'rovo', changes: [{ oldText: oldText ?? null, newText }], reviewers: [], effectiveDate: null, reason, held: true, at: new Date().toISOString() });
  await storage.set(proposalsKey(pageId), [...proposals, proposal]);
  return { id: proposal.id, held: true, message: `Draft ${proposal.id} is held for human review on page ${page.title}.` };
}
