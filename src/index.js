// The Forge side: reads the page, stores proposals and receipts, and writes the page once at merge.
// The panel does the reading; this file only moves data and enforces the two rules that must hold server-side:
// approvals bind to a revision, and a merge against a page that moved on is a conflict, not an overwrite.
import ResolverModule from '@forge/resolver';
// The package is CommonJS without an __esModule flag, so under "type": "module" the default import is the whole exports object.
const Resolver = ResolverModule.default ?? ResolverModule;
import api, { route, storage, startsWith } from '@forge/api';
import { applyChanges, blocksOf, diffBlocks, encode, issueKeysOn } from './storage-text.js';
import { approve, object, withdrawObjection, blame, isStale, newProposal, receiptsFor, reviewState, revise } from './proposals.js';
import { SAMPLE_PAGE } from './sample.js';
import { channelSettings, homeUrl, isAdminSurface, issuePairCode, notify, pairSlack, pairedAccount, parseForm, rememberHome, respond, setChannels, siteLink, slackResponse, verifySlack } from './channels.js';

const resolver = new Resolver();
const proposalsKey = (pageId) => `proposals:${pageId}`;
const receiptsKey = (pageId) => `receipts:${pageId}`;
const acksKey = (pageId) => `acks:${pageId}`;
const audienceKey = (pageId) => `audience:${pageId}`; // who must read this policy: [{ accountId, name }]
const reviewKey = (pageId) => `review:${pageId}`; // { dueDate } the owner sets; ISO 27001 wants a review cycle, not a one-off approval
const SCHEDULED = 'scheduled:merges'; // [{ pageId, proposalId }] waiting for their effective date
const readList = async (key) => (await storage.get(key)) ?? [];
// The calendar date where the approver is: their timezone offset is stored with the schedule, so "1 December" means
// their 1 December, not UTC's. Offset is minutes behind UTC, as the browser reports it.
// One line per event for the Slack channel: the page, the proposal, who, and a link back. Posted after the write, never before.
const names = (people) => people.map((r) => `${r.role} (${r.name})`).join(', ');
const slackPage = (p, title) => siteLink(`/wiki/pages/viewpage.action?pageId=${p.pageId}`, title);
const number = (p) => p.id.split('-')[1];
// The Slack post carries an Approve button; it works when the webhook belongs to a Slack app whose interactivity
// URL is this app's web trigger. Pressing it approves as the paired reviewer, bound to the revision like on the board.
// The button carries the revision it was posted for, so a press after the wording changed is refused, not applied.
// Slack shows at most five changes. Past that the post says how many are missing and sends the reviewer to the
// board instead of offering the button, so no one approves wording they have not seen.
const SHOWN_CHANGES = 5;
const approveBlocks = async (text, p) => {
  const hidden = Math.max(0, p.changes.length - SHOWN_CHANGES);
  const board = await homeUrl();
  return [
    { type: 'section', text: { type: 'mrkdwn', text } },
    ...p.changes.slice(0, SHOWN_CHANGES).map((c) => ({ type: 'section', text: { type: 'mrkdwn', text: `• ${c.newText}${c.oldText ? `\n    _was: ${c.oldText}_` : ''}` } })),
    hidden
      ? { type: 'section', text: { type: 'mrkdwn', text: `_+${hidden} more change${hidden === 1 ? '' : 's'} not shown here._ ${board ? `<${board}|Read all ${p.changes.length} on the board>` : 'Read all of them on the board'} before approving.` } }
      : { type: 'context', elements: [{ type: 'mrkdwn', text: `All ${p.changes.length} change${p.changes.length === 1 ? ' is' : 's are'} above. Approving here counts as having read ${p.changes.length === 1 ? 'it' : 'them'}, the same as scrolling past ${p.changes.length === 1 ? 'it' : 'them'} on the board.` }] },
    ...(hidden ? [] : [{ type: 'actions', elements: [{ type: 'button', text: { type: 'plain_text', text: `Approve revision ${p.revision}` }, action_id: 'approve', value: `${p.pageId}|${p.id}|${p.revision}` }] }]),
  ];
};
const today = (tzOffsetMinutes = 0) => new Date(Date.now() - tzOffsetMinutes * 60000).toISOString().slice(0, 10);

async function readPage(pageId, client = api.asUser()) {
  const res = await client.requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`);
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

// One footer comment on the page, in storage format; mentions are ri:user links. Returns whether it landed.
async function postComment(pageId, value, client = api.asUser()) {
  const res = await client.requestConfluence(route`/wiki/api/v2/footer-comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pageId, body: { representation: 'storage', value } }),
  });
  return res.ok;
}
const mention = (accountId) => `<ac:link><ri:user ri:account-id="${accountId}" /></ac:link>`;

// The receipts, copied onto the page as a content property, so they stay with the page if the app is uninstalled.
const RECEIPTS_PROPERTY = 'policy-review-receipts';
async function writeReceiptsProperty(pageId, receipts, client = api.asUser()) {
  try {
    const list = await client.requestConfluence(route`/wiki/api/v2/pages/${pageId}/properties?key=${RECEIPTS_PROPERTY}`);
    const existing = list.ok ? ((await list.json()).results ?? [])[0] : null;
    const body = { key: RECEIPTS_PROPERTY, value: { receipts } };
    const res = existing
      ? await client.requestConfluence(route`/wiki/api/v2/pages/${pageId}/properties/${existing.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, version: { number: (existing.version?.number ?? 0) + 1 } }) })
      : await client.requestConfluence(route`/wiki/api/v2/pages/${pageId}/properties`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.ok;
  } catch { return false; }
}

// Decisions in Jira that someone picked as touching this page: Petal for Jira writes them as a page property.
const DECISIONS_PROPERTY = 'petal-decisions';
async function readDecisions(pageId) {
  try {
    const list = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}/properties?key=${DECISIONS_PROPERTY}`);
    if (!list.ok) return [];
    return (((await list.json()).results ?? [])[0]?.value?.decisions) ?? [];
  } catch { return []; }
}

// Jira issues the page names (Jira macros). After a merge each one is told, once, and gets a property Petal reads.
const POLICY_FLAGS = 'policy-review-flags';
async function tellJira(p, page, merged, client) {
  for (const key of issueKeysOn(page.storage)) {
    try {
      const text = `Policy “${page.title}” changed to version ${merged.version}${p.effectiveDate ? `, effective ${p.effectiveDate}` : ''}: “${p.title}”. Approved by ${names(reviewState(p).approved) || 'nobody'}. Confirm this issue still complies, or say what changes.`;
      await client.requestJira(route`/rest/api/3/issue/${key}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: { version: 1, type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } }) });
      const res = await client.requestJira(route`/rest/api/3/issue/${key}/properties/${POLICY_FLAGS}`);
      const flags = res.ok ? ((await res.json()).value?.flags ?? []) : [];
      const first = p.changes[0];
      flags.push({ pageId: p.pageId, title: page.title, version: merged.version, effectiveDate: p.effectiveDate ?? null, proposal: p.title, proposalId: p.id, change: first ? { newText: first.newText, oldText: first.oldText ?? null, more: p.changes.length - 1 } : null, at: merged.at, by: merged.by });
      await client.requestJira(route`/rest/api/3/issue/${key}/properties/${POLICY_FLAGS}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ flags }) });
    } catch { /* the page is merged; telling Jira is best effort */ }
  }
}

async function currentUser() {
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/user/current`);
  const me = await res.json();
  return { accountId: me.accountId, displayName: me.displayName };
}

const APP_ID = '03d8c463-ecf3-4653-a460-343157c75f5d'; // manifest app.id; the board lives at /wiki/apps/{appId}/{envId}/board
resolver.define('channelSettings', async ({ context }) => {
  if (context?.siteUrl && context?.environmentId) await rememberHome(`${context.siteUrl}/wiki/apps/${APP_ID}/${context.environmentId}/board`);
  return channelSettings((await currentUser()).accountId, 'Policy review');
});
resolver.define('channelSet', async ({ payload, context }) => (isAdminSurface(context) ? setChannels({ ...payload, appName: 'Policy review' }) : { error: 'Channels are set by a Confluence admin under Settings → Policy review.' }));
// Linking replays the Approve press that Slack was holding, as the reviewer who just linked, and tells the channel.
resolver.define('pairSlack', async ({ payload }) => {
  const me = await currentUser();
  const paired = await pairSlack({ accountId: me.accountId, name: me.displayName, slackUserId: payload.slackUserId, appName: 'Policy review' });
  if (paired.error || !paired.pending) return paired;
  const done = await approveFromSlack({ accountId: me.accountId, name: me.displayName }, paired.pending);
  if (done.error) return { slackUserId: paired.slackUserId, replayed: done.error };
  if (paired.pending.responseUrl) await respond(paired.pending.responseUrl, { response_type: 'in_channel', replace_original: false, text: done.line });
  return { slackUserId: paired.slackUserId, replayed: 'Linked, and your approval from Slack is recorded.' };
});

// The board's left column: every page with proposals, from storage keys, with its title and open count.
resolver.define('pages', async () => {
  const { results = [] } = await storage.query().where('key', startsWith('proposals:')).limit(50).getMany();
  const pages = await Promise.all(results.map(async ({ key, value }) => {
    const pageId = key.slice('proposals:'.length);
    const proposals = Array.isArray(value) ? value : [];
    let title = `Page ${pageId}`;
    try { title = (await readPage(pageId)).title; } catch { /* a page the user cannot read keeps its id */ }
    return { pageId, title, open: proposals.filter((p) => !p.merged && !p.held).length, total: proposals.length };
  }));
  const me = await currentUser();
  const last = await storage.get(`lastPage:${me.accountId}`);
  return { pages, last: last ?? null };
});
// The byline popup remembers which page to open the board on.
resolver.define('openBoard', async ({ payload }) => { const me = await currentUser(); await storage.set(`lastPage:${me.accountId}`, payload.pageId); return { ok: true }; });

// Everything the panel needs in one call.
resolver.define('page', async ({ payload }) => {
  const { pageId } = payload;
  const [page, proposals, receipts, me, acks, audience, review, decisions] = await Promise.all([readPage(pageId), readList(proposalsKey(pageId)), readList(receiptsKey(pageId)), currentUser(), storage.get(acksKey(pageId)), readList(audienceKey(pageId)), storage.get(reviewKey(pageId)), readDecisions(pageId)]);
  return { page: { ...page, blocks: blocksOf(page.storage) }, proposals: proposals.map((p) => ({ ...p, stale: isStale(p, page.version) })), receipts, me, acks: acks ?? {}, audience, review: review ?? null, decisions };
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
  const seen = new Set();
  return { users: results.map((r) => ({ accountId: r.user?.accountId, displayName: r.user?.displayName, type: r.user?.accountType })).filter((u) => u.accountId && u.type !== 'app' && !seen.has(u.accountId) && seen.add(u.accountId)).map(({ accountId, displayName }) => ({ accountId, displayName })) };
});

resolver.define('propose', async ({ payload }) => {
  const { pageId, title, changes, reviewers, effectiveDate, reason, message } = payload;
  const [page, me, proposals] = await Promise.all([readPage(pageId), currentUser(), readList(proposalsKey(pageId))]);
  // A proposer may review their own change only when nobody else is named: a one-person team, not a shortcut past others.
  if (reviewers.length > 1 && reviewers.some((r) => r.accountId === me.accountId)) return { error: 'You are a reviewer on your own proposal. Either review it alone, or name only other people.' };
  const proposal = newProposal({ id: `${pageId}-${proposals.length + 1}`, pageId, baseVersion: page.version, title, author: me.displayName, authorId: me.accountId, changes, reviewers, effectiveDate, reason, at: new Date().toISOString() });
  await storage.set(proposalsKey(pageId), [...proposals, proposal]);
  // Reviewers are told once, in the proposer's words, by a footer comment on the page that mentions each of them.
  let notified = false;
  if (message?.trim() && reviewers.length) {
    const mentions = reviewers.map((r) => mention(r.accountId)).join(' ');
    notified = await postComment(pageId, `<p>${encode(message.trim())}</p><p>Reviewers: ${mentions}</p><p>Proposal ${proposal.id.split('-')[1]}: ${encode(title)} · ${changes.length} change${changes.length === 1 ? '' : 's'} · open Proposals under the page title.</p>`);
  }
  const line = `${await slackPage(proposal, page.title)} · proposal ${number(proposal)} “${title}” by ${me.displayName} · ${changes.length} change${changes.length === 1 ? '' : 's'} · waiting on ${names(reviewers)}${effectiveDate ? ` · effective ${effectiveDate}` : ''}`;
  await notify(line, { blocks: await approveBlocks(line, proposal) });
  return { proposal, notified };
});

// The audience: the people who must read this policy, picked by name. "Who has not read version N" is only
// answerable against a list someone set; nothing is inferred from groups or views.
// Pages with a Must read list, so the hourly job can remind whoever has not read by the due date.
const AUDIENCE_PAGES = 'audiencePages';
async function rememberAudiencePage(pageId) { const list = await readList(AUDIENCE_PAGES); if (!list.includes(pageId)) await storage.set(AUDIENCE_PAGES, [...list, pageId]); }
resolver.define('audience', async ({ payload }) => { await storage.set(audienceKey(payload.pageId), payload.people ?? []); await rememberAudiencePage(payload.pageId); return { audience: payload.people ?? [] }; });
// Review cycle: a due date the owner sets; the board shows it and says when it is overdue.
resolver.define('reviewDue', async ({ payload }) => { const review = payload.dueDate ? { dueDate: payload.dueDate, by: (await currentUser()).displayName } : null; if (review) await storage.set(reviewKey(payload.pageId), review); else await storage.delete(reviewKey(payload.pageId)); return { review }; });

// Read receipts: a person says they read the version in force; stored per person with the version, so a later
// version shows who last read an older one. Nothing is inferred from page views.
resolver.define('ack', async ({ payload }) => {
  const { pageId, version } = payload;
  const me = await currentUser();
  const acks = (await storage.get(acksKey(pageId))) ?? {};
  acks[me.accountId] = { name: me.displayName, version, at: new Date().toISOString() };
  await storage.set(acksKey(pageId), acks);
  return { acks };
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

resolver.define('revise', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const next = revise(p, payload.changes, new Date().toISOString());
  // The wording changed, so every approval dropped; the channel gets the new sentences and a button for this revision.
  const page = await readPage(p.pageId);
  const line = `${await slackPage(p, page.title)} · proposal ${number(p)} “${p.title}” reworded (revision ${next.revision}) · approvals reset · waiting on ${names(next.reviewers)}`;
  await notify(line, { blocks: await approveBlocks(line, next) });
  return { proposal: next };
}));

// A reviewer's no. One line of reason, posted on the page mentioning the proposer, and the merge waits until the
// objection is withdrawn or the wording is revised. Approving later withdraws it.
resolver.define('object', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  const reviewer = p.reviewers.find((r) => r.accountId === me.accountId);
  if (!reviewer) return { error: 'Only a named reviewer can object to this proposal.' };
  const reason = (payload.reason ?? '').trim();
  if (!reason) return { error: 'Say why, in one line.' };
  if (p.merged || p.scheduled) return { error: 'This proposal is already merged or scheduled.' };
  const next = object(p, reviewer, reason, new Date().toISOString());
  if (p.authorId && p.authorId !== 'rovo') await postComment(p.pageId, `<p>${mention(p.authorId)} ${encode(reviewer.role)} (${encode(reviewer.name)}) objects to “${encode(p.title)}”: ${encode(reason)}. The merge waits until it is withdrawn or the wording is revised.</p>`);
  await notify(`${await slackPage(p, (await readPage(p.pageId)).title)} · proposal ${number(p)} “${p.title}” · objection from ${names([reviewer])}: ${reason}`);
  return { proposal: next };
}));
resolver.define('withdrawObjection', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  if (!p.objections?.[me.accountId]) return { error: 'You have no objection on this proposal.' };
  const next = withdrawObjection(p, me.accountId);
  await notify(`${await slackPage(p, (await readPage(p.pageId)).title)} · proposal ${number(p)} “${p.title}” · objection withdrawn by ${me.displayName}`);
  return { proposal: next };
}));
resolver.define('approve', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  const reviewer = p.reviewers.find((r) => r.accountId === me.accountId);
  if (!reviewer) return { error: 'Only a named reviewer can approve this proposal.' };
  const next = approve(p, reviewer, new Date().toISOString());
  // The last approval is the moment the proposer waits for; say so on the page, once, mentioning them.
  const state = reviewState(next);
  if (state.ready && p.authorId && p.authorId !== 'rovo') await postComment(p.pageId, `<p>${mention(p.authorId)} every reviewer has approved “${encode(p.title)}”. It can be merged${p.effectiveDate ? `, effective ${p.effectiveDate}` : ''}.</p>`);
  await notify(`${await slackPage(p, (await readPage(p.pageId)).title)} · proposal ${number(p)} “${p.title}” approved by ${names([reviewer])} · ${state.ready ? `ready to merge${p.effectiveDate ? `, effective ${p.effectiveDate}` : ''}` : `still waiting on ${names(state.pending)}`}`);
  return { proposal: next };
}));

// Merge: every reviewer approved this revision, the page is still at the base version, every old sentence is still there.
// Then one page write, one receipt per change, and the proposal closes with the version it became.
// If the effective date is still ahead, the approval is recorded and the write waits for publishDue on that date.
// The Must read audience hears about each merge where they read: a page comment that mentions them. Without this
// the audience list had no trigger and "who has not read version N" stayed at everyone.
async function tellAudience(p, page, merged, client) {
  const audience = await readList(audienceKey(p.pageId));
  if (!audience.length) return [];
  try {
    await postComment(p.pageId, `<p>${audience.map((a) => mention(a.accountId)).join(' ')} version ${merged.version} of “${encode(page.title)}” is in force${p.effectiveDate ? ` from ${p.effectiveDate}` : ''}: “${encode(p.title)}”. Please read it, then press “I've read version ${merged.version}” in the byline popup on this page, or on the Policy review board.</p>`, client);
  } catch { /* the merge is done; telling the audience is best effort */ }
  return audience;
}
async function writeMerge(p, page, by, client) {
  const { storage: body, conflicts } = applyChanges(page.storage, p.changes);
  if (conflicts.length) return { error: `${conflicts.length} sentence(s) in this proposal are no longer on the page.`, conflicts };
  const res = await client.requestConfluence(route`/wiki/api/v2/pages/${p.pageId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: p.pageId, status: 'current', title: page.title, body: { representation: 'storage', value: body }, version: { number: page.version + 1, message: `${p.title}${p.reason ? ` · ${p.reason}` : ''} · proposal ${p.id.split('-')[1]}, approved by ${reviewState(p).approved.map((r) => `${r.role} (${r.name})`).join(', ') || 'nobody'}, effective ${p.effectiveDate ?? 'on merge'}` } }),
  });
  if (!res.ok) return { error: `Confluence ${res.status} writing the page` };
  const written = await res.json();
  const merged = { version: written.version?.number ?? page.version + 1, at: new Date().toISOString(), by: by.displayName, byId: by.accountId };
  const receipts = [...(await readList(receiptsKey(p.pageId))), ...receiptsFor(p, merged)];
  await storage.set(receiptsKey(p.pageId), receipts);
  await writeReceiptsProperty(p.pageId, receipts, client);
  await tellJira(p, page, merged, client);
  const audience = await tellAudience(p, page, merged, client);
  await notify(`${await slackPage(p, page.title)} is now version ${merged.version} · “${p.title}” · approved by ${names(reviewState(p).approved)} · effective ${p.effectiveDate ?? 'now'} · merged by ${by.displayName}${audience.length ? ` · must read: ${audience.map((a) => a.name).join(', ')}` : ''}`);
  return { proposal: { ...p, scheduled: null, merged } };
}

resolver.define('merge', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const { ready } = reviewState(p);
  if (!ready) return { error: 'Not every reviewer has approved this revision.' };
  const [page, me] = await Promise.all([readPage(p.pageId), currentUser()]);
  if (page.version !== p.baseVersion) return { error: `The page moved to version ${page.version} since this proposal was written against version ${p.baseVersion}. Rebase it first.` };
  const tz = Number(payload.tzOffsetMinutes) || 0;
  if (p.effectiveDate && p.effectiveDate > today(tz)) {
    const queue = await readList(SCHEDULED);
    await storage.set(SCHEDULED, [...queue.filter((q) => q.proposalId !== p.id), { pageId: p.pageId, proposalId: p.id }]);
    await notify(`${await slackPage(p, page.title)} · proposal ${number(p)} “${p.title}” approved by everyone · publishes ${p.effectiveDate} · version ${page.version} stays until then`);
    return { proposal: { ...p, scheduled: { at: p.effectiveDate, by: me.displayName, byId: me.accountId, tzOffsetMinutes: tz } } };
  }
  return writeMerge(p, page, me, api.asUser());
}));

// Cancel a scheduled merge before its date: the approvals stand, the proposal goes back to "ready", nothing was written.
resolver.define('unschedule', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  if (!p.scheduled || p.merged) return { error: 'Nothing is scheduled for this proposal.' };
  const queue = await readList(SCHEDULED);
  await storage.set(SCHEDULED, queue.filter((q) => q.proposalId !== p.id));
  return { proposal: { ...p, scheduled: null } };
}));

// The hourly trigger: every scheduled merge whose effective date has arrived is written by the app, with the same
// checks a person's merge gets. A page that moved in the meantime stops the publish and says so on the proposal.
// Must read reminders: three days before the due date and on the day, one page comment mentioning whoever has not
// read the version in force, plus one channel line. Once per page per due date per stage.
const DAY = 24 * 60 * 60 * 1000;
export async function remindAudiences() {
  for (const pageId of await readList(AUDIENCE_PAGES)) {
    try {
      const [review, audience, acks] = await Promise.all([storage.get(reviewKey(pageId)), readList(audienceKey(pageId)), storage.get(acksKey(pageId))]);
      if (!review?.dueDate || !audience.length) continue;
      const daysLeft = Math.ceil((Date.parse(review.dueDate) - Date.now()) / DAY);
      const stage = daysLeft <= 0 ? 'due' : daysLeft <= 3 ? 'soon' : null;
      if (!stage) continue;
      const stageKey = `reminded:${pageId}:${review.dueDate}:${stage}`;
      if (await storage.get(stageKey)) continue;
      const page = await readPage(pageId, api.asApp());
      const unread = audience.filter((p) => acks?.[p.accountId]?.version !== page.version);
      if (!unread.length) { await storage.set(stageKey, true); continue; }
      const whenText = stage === 'due' ? 'is due today' : `is due ${review.dueDate}`;
      await postComment(pageId, `<p>${unread.map((p) => mention(p.accountId)).join(' ')} reading version ${page.version} of “${encode(page.title)}” ${whenText}. Press “I've read version ${page.version}” in the byline popup or on the Policy review board.</p>`, api.asApp());
      await notify(`${await siteLink(`/wiki/pages/viewpage.action?pageId=${pageId}`, page.title)} · must read ${whenText} · still to read: ${unread.map((p) => p.name).join(', ')}`);
      await storage.set(stageKey, true);
    } catch { /* one page's reminder failing must not stop the others */ }
  }
}

export async function publishDue() {
  await remindAudiences();
  const queue = await readList(SCHEDULED);
  const remaining = [];
  for (const entry of queue) {
    const proposals = await readList(proposalsKey(entry.pageId));
    const i = proposals.findIndex((p) => p.id === entry.proposalId);
    const p = proposals[i];
    if (!p || p.merged || !p.scheduled) continue;
    if (p.scheduled.at > today(p.scheduled.tzOffsetMinutes ?? 0)) { remaining.push(entry); continue; }
    const page = await readPage(p.pageId, api.asApp());
    const result = page.version !== p.baseVersion
      ? { error: `The page moved to version ${page.version} before the effective date; rebase and approve again.` }
      : await writeMerge(p, page, { displayName: `${p.scheduled.by} (on the effective date)`, accountId: p.scheduled.byId }, api.asApp());
    if (result.error) {
      await postComment(p.pageId, `<p>${mention(p.scheduled.byId)} the scheduled publish of “${encode(p.title)}” did not run: ${encode(result.error)}</p>`, api.asApp());
      await notify(`${await slackPage(p, page.title)} · the scheduled publish of “${p.title}” did not run: ${result.error}`);
    }
    proposals[i] = result.error ? { ...p, scheduled: { ...p.scheduled, error: result.error } } : result.proposal;
    await storage.set(proposalsKey(entry.pageId), proposals);
  }
  await storage.set(SCHEDULED, remaining);
}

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

// Slack → Confluence. The Approve button on a proposal post. The press is signed by Slack, the presser must be
// paired and must be a named reviewer, and the approval binds to the revision exactly as on the board.
const plain = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': ['text/plain'] }, body });
export async function slackEvents(request) {
  const check = await verifySlack(request);
  if (!check.ok) return plain(check.status, check.reason);
  const form = parseForm(request.body);
  if (!form.payload) return slackResponse('Policy review listens for the Approve button; a proposal starts from a page draft in Confluence.');
  const payload = JSON.parse(form.payload);
  const action = payload.actions?.[0];
  if (payload.type !== 'block_actions' || action?.action_id !== 'approve') return plain(200, '');
  const [pageId, proposalId, revision] = String(action.value).split('|');
  const pending = { pageId, proposalId, revision: Number(revision), responseUrl: payload.response_url };
  const say = (text) => respond(payload.response_url, { response_type: 'ephemeral', replace_original: false, text });
  const person = await pairedAccount(payload.user?.id);
  if (!person) {
    const code = await issuePairCode(payload.user?.id, pending);
    const board = await homeUrl();
    const where = board ? `<${board}|the Policy review board → Channels>` : 'the Policy review board, under Channels';
    await say(`Your Slack is not linked to a Confluence account yet. Your code is *${code}* (15 minutes). Type it under ${where} and this approval is recorded for you, no second press.`);
    return plain(200, '');
  }
  const done = await approveFromSlack(person, pending);
  if (done.error) await say(done.error);
  // A new line, not a replacement: the post with its button stays for the reviewers still pending.
  else await respond(payload.response_url, { response_type: 'in_channel', replace_original: false, text: done.line });
  return plain(200, '');
}

// The approval itself: named reviewer only, not after merge, bound to the revision the button was posted for.
async function approveFromSlack(person, { pageId, proposalId, revision }) {
  const proposals = await readList(proposalsKey(pageId));
  const i = proposals.findIndex((q) => q.id === proposalId);
  const p = proposals[i];
  if (!p) return { error: 'That proposal no longer exists.' };
  const reviewer = p.reviewers.find((r) => r.accountId === person.accountId);
  if (!reviewer) return { error: `Only a named reviewer can approve. Reviewers: ${names(p.reviewers)}.` };
  if (p.merged || p.scheduled) return { error: 'This proposal is already merged or scheduled.' };
  if (revision !== p.revision) {
    const board = await homeUrl();
    return { error: `The wording changed since this was posted (now revision ${p.revision}). Read the current proposal ${board ? `<${board}|on the board>` : 'on the board'} before approving.` };
  }
  const next = approve(p, reviewer, new Date().toISOString());
  proposals[i] = next;
  await storage.set(proposalsKey(pageId), proposals);
  const state = reviewState(next);
  const page = await readPage(pageId, api.asApp());
  if (state.ready && p.authorId && p.authorId !== 'rovo') await postComment(pageId, `<p>${mention(p.authorId)} every reviewer has approved “${encode(p.title)}”. It can be merged${p.effectiveDate ? `, effective ${p.effectiveDate}` : ''}.</p>`, api.asApp());
  const line = `${await slackPage(p, page.title)} · proposal ${number(p)} “${p.title}” approved by ${names([reviewer])} from Slack · ${state.ready ? `ready to merge${p.effectiveDate ? `, effective ${p.effectiveDate}` : ''}` : `still waiting on ${names(state.pending)}`}`;
  await notify(line, { skipSlack: true });
  return { line };
}

// The Rovo action and MCP tool behind "where did this sentence come from": the receipt, or nothing.
export async function sentenceReceipt(payload) {
  const input = payload?.inputs ?? payload ?? {};
  const { pageId, text } = input;
  if (!pageId || !text) return { error: 'pageId and text are required' };
  const receipt = blame(await readList(receiptsKey(pageId)), text.trim());
  return receipt ? { receipt } : { receipt: null, message: 'No receipt: this sentence predates the app or was edited outside a proposal.' };
}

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
  await notify(`${await slackPage(proposal, page.title)} · Rovo drafted proposal ${number(proposal)}${reason ? ` “${reason.slice(0, 80)}”` : ''} · held until a person edits it and names reviewers`);
  return { id: proposal.id, held: true, message: `Draft ${proposal.id} is held for human review on page ${page.title}.` };
}
