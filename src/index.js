// The Forge side: reads the page, stores proposals and receipts, and writes the page once at merge.
// The panel does the reading; this file only moves data and enforces the two rules that must hold server-side:
// approvals bind to a revision, and a merge against a page that moved on is carried over only while every sentence it
// changes is still there, never an overwrite.
import ResolverModule from '@forge/resolver';
// The package is CommonJS without an __esModule flag, so under "type": "module" the default import is the whole exports object.
const Resolver = ResolverModule.default ?? ResolverModule;
import api, { getAppContext, route, webTrigger } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs'; // named: the default import is undefined once bundled
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { base32Encode, intentLine, otpauthUri, signingState, verifyCode, SIGN_ERRORS } from './signing.js';
import { applyChanges, blocksOf, diffBlocks, encode, issueKeysOn } from './storage-text.js';
import { canonicalJson, carriedOverLine, carriedOverReceipts, carryOverError, moneyLine, answer, approve, delegateActive, object, withdrawObjection, blame, inForce, fullDate, isOpen, isQueued, isStale, newProposal, outsideVersions, publishCalendar, queueFor, rebaseClean, receiptsFor, replaceReviewer, resolveClash, review, reviewerFor, delegateSelfApproval, allOk, objectionText, reviewProgress, reviewState, revise, selfApprovalBlocked, reminderDue, sentDays, waitingReport, withClashes, withdraw, sentBy, replaceEverywhere, mustReadSnapshot, dueDateResults, versionInForceAt, swapInList, mergeLists, newProposalId, receiptsPropertyState, cancelSchedule, revertOf, effectiveAudience, lockPlan, missingRequired, addMonths, periodicDue, newPeriodicReview, confirmPeriodic, signedHashes, receiptOnPage, sentenceChange, withoutEmail, draftDrift, driftLine } from './proposals.js';
import { headline, names, who } from './delivery.js';
import { evidencePack, packStorage, previousQuarter, quarterSoFar } from './evidence.js';
import { SAMPLE_PAGE } from './sample.js';
import { appendChain, chainState } from './chain.js';
import { approvalPage, EMAIL, linkProblem, newLink, newToken, stampOf, tokenHash } from './external.js';
import { channelSettings, commentAll, forgetSlackPairings, tellReadersAtPublish, homeUrl, isAdminSurface, issuePairCode, notify, pairSlack, pairedAccount, parseForm, rememberHome, respond, setChannels, siteLink, slackResponse, verifySlack } from './channels.js';

const resolver = new Resolver();
const APP_NAME = 'Policy Approvals for Confluence';
const proposalsKey = (pageId) => `proposals:${pageId}`;
const receiptsKey = (pageId) => `receipts:${pageId}`;
const acksKey = (pageId) => `acks:${pageId}`;
const audienceKey = (pageId) => `audience:${pageId}`; // who must read this page: [{ accountId, name }]
const sentenceAcksKey = (pageId) => `sentenceAcks:${pageId}`; // receiptId -> accountId -> { name, at }: who has read each changed sentence
const reviewKey = (pageId) => `review:${pageId}`; // { dueDate } the owner sets; ISO 27001 wants a review cycle, not a one-off approval
const audienceLogKey = (pageId) => `audienceLog:${pageId}`; // [{ at, by, byId, added, removed, dueDate }]: every edit to Must read, append-only
const usualKey = (pageId) => `usual:${pageId}`; // the approvers the last change on this page named; step 3 starts from them
const spaceUsualKey = (spaceId) => `usual:space:${spaceId}`; // the same for the space, for a page with no change yet
const SITE_USUAL_KEY = 'usual:site'; // the site default, for a page whose page and space lists are both empty
const requiredKey = (spaceId) => `requiredOn:space:${spaceId}`; // true: the space's usual approvers are required on every change
const cycleKey = (pageId) => `cycle:${pageId}`; // { months, next, by, byId, at }: the page's review cycle
const periodicKey = (pageId) => `periodic:${pageId}`; // the open periodic review, if any
const reviewsKey = (pageId) => `reviews:${pageId}`; // closed periodic reviews: the review receipts, append-only
const CYCLE_PAGES = 'cyclePages';
const decisionCheckKey = (pageId) => `decisionCheck:${pageId}`; // { version, at, by, byId }: someone confirmed this version against newer Jira decisions
const usualAtKey = (key) => `usualAt:${key}`; // when a usual list was last set; the newer of page and space wins in step 3
const snapshotKey = (pageId, dueDate) => `mustReadSnapshot:${pageId}:${dueDate}`; // Must read as of a due date: written once, never rewritten
const delegateKey = (accountId) => `delegate:${accountId}`; // { accountId, name, until }: who approves in this person's place, on every change, until the date
const controlKey = (pageId) => `control:${pageId}`; // the control ID an auditor maps this page to (SOC 2 CC5.3, ISO A.5.1)
const groupsKey = (pageId) => `audienceGroups:${pageId}`; // Must read groups, kept as groups: [{ id, name }]
const lockOnKey = (spaceId) => `lockOn:space:${spaceId}`; // true: lock pages in this space while a change is under review
const lockKey = (pageId) => `lock:${pageId}`; // { added, at }: the people this app added to the page's edit restriction
const signingOnKey = (spaceId) => `signingOn:space:${spaceId}`; // true: approvals in this space need a signing code
const signingSetupKey = (accountId) => `signingSetup:${accountId}`; // { at, expires, reset }: public facts about a person's setup
const signingSecretKey = (accountId) => `signing:${accountId}`; // secret storage: { secret, lastStep }, never sent to the panel
const signingPendingKey = (accountId) => `signingPending:${accountId}`; // secret storage: a secret shown once, until validated
const hmacSha1 = (key, msg) => new Uint8Array(createHmac('sha1', Buffer.from(key)).update(Buffer.from(msg)).digest());
const SCHEDULED = 'scheduled:merges'; // [{ pageId, proposalId }] waiting for their effective date
const SAMPLE_PAGE_KEY = 'sample:site'; // { pageId, title, url, at, by }: the one sample page the site's Create button made
const readList = async (key) => (await kvs.get(key)) ?? [];
// One record on a page's audit chain. Best effort: a failed append never blocks the action it records.
async function record(pageId, entry) {
  try { await appendChain(pageId, { ...entry, at: entry.at ?? new Date().toISOString() }); } catch (e) { console.warn(`chain ${pageId}: ${e.message}`); }
}
// Every stored entry under a key prefix, through the query cursor: a board past 50 pages is still read whole.
async function queryAll(prefix) {
  const out = [];
  let cursor;
  do {
    const q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(50);
    const { results = [], nextCursor } = await (cursor ? q.cursor(cursor) : q).getMany();
    out.push(...results);
    cursor = nextCursor;
  } while (cursor);
  return out;
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// A page's change list written without losing a write that landed since it was read: merge onto the fresh list, write,
// read back after a beat, and merge again if another writer got in between. Returns the list as written.
async function writeProposals(pageId, base, ours) {
  const key = proposalsKey(pageId);
  let merged = ours;
  for (let attempt = 0; attempt < 5; attempt++) {
    merged = mergeLists(base, ours, await readList(key));
    await kvs.set(key, merged);
    await pause(100 + Math.floor(Math.random() * 150));
    if (canonicalJson(await readList(key)) === canonicalJson(merged)) return merged; // storage sorts keys
  }
  return merged;
}
// A shared list or map that many people write at once (reads, Must read pages, logs): apply one person's change to the
// fresh value, read it back after a beat, and apply it again if another writer's save replaced it.
async function updateShared(key, change, landed, empty = {}) {
  let value;
  for (let attempt = 0; attempt < 5; attempt++) {
    value = change((await kvs.get(key)) ?? empty);
    await kvs.set(key, value);
    await pause(100 + Math.floor(Math.random() * 150));
    if (landed((await kvs.get(key)) ?? empty)) return value;
  }
  return value;
}
// The calendar date where the approver is: their timezone offset is stored with the schedule, so "1 December" means
// their 1 December, not UTC's. Offset is minutes behind UTC, as the browser reports it.
// One line per event for the Slack channel: the page, the proposal, who, and a link back. Posted after the write, never before.
const slackPage = (p, title) => siteLink(`/wiki/pages/viewpage.action?pageId=${p.pageId}`, title);
// The Slack post carries an Approve button; it works when the webhook belongs to a Slack app whose interactivity
// URL is this app's web trigger. Pressing it approves as the paired reviewer, bound to the revision like on the board.
// The button carries the revision it was posted for, so a press after the wording changed is refused, not applied.
// Slack shows at most five changes. Past that the post says how many are missing and sends the reviewer to the
// board instead of offering the button, so no one approves wording they have not seen.
const SHOWN_CHANGES = 5;
const approveBlocks = async (text, p) => {
  const hidden = Math.max(0, p.changes.length - SHOWN_CHANGES);
  const board = await boardLink(p.pageId, p.id);
  const money = moneyLine(p.changes); // an approver on a phone sees what the money does before the wording
  return [
    ...(money ? [{ type: 'section', text: { type: 'mrkdwn', text: `*Money:* ${money}` } }] : []),
    { type: 'section', text: { type: 'mrkdwn', text } },
    ...p.changes.slice(0, SHOWN_CHANGES).map((c) => ({ type: 'section', text: { type: 'mrkdwn', text: `• ${c.newText}${c.oldText ? `\n    _was: ${c.oldText}_` : ''}` } })),
    ...(hidden ? [{ type: 'section', text: { type: 'mrkdwn', text: `+${hidden} more · ${board ? `<${board}|Read all ${p.changes.length} on the board>` : `Read all ${p.changes.length} on the board`}` } }] : []),
    ...(hidden ? [] : [{ type: 'actions', elements: [{ type: 'button', text: { type: 'plain_text', text: 'Approve this wording' }, action_id: 'approve', value: `${p.pageId}|${p.id}|${p.revision}` }] }]),
  ];
};
// Real offsets run from UTC+14 (-840) to UTC-12 (720); anything else would hold a publish forever.
const clampTz = (minutes) => Math.min(720, Math.max(-840, Number(minutes) || 0));
const today = (tzOffsetMinutes = 0) => new Date(Date.now() - clampTz(tzOffsetMinutes) * 60000).toISOString().slice(0, 10);

async function readPage(pageId, client = api.asUser(), version = null) {
  const res = await client.requestConfluence(version ? route`/wiki/api/v2/pages/${pageId}?body-format=storage&version=${version}` : route`/wiki/api/v2/pages/${pageId}?body-format=storage`);
  if (!res.ok) throw Object.assign(new Error(`Confluence ${res.status} reading page ${pageId}`), { status: res.status });
  const page = await res.json();
  return { id: page.id, title: page.title, version: page.version?.number ?? 0, versionAt: page.version?.createdAt ?? null, versionMessage: page.version?.message ?? '', storage: page.body?.storage?.value ?? '', status: page.status, spaceId: page.spaceId ?? null, parentId: page.parentId ?? null, parentType: page.parentType ?? null };
}

// Only 403/404 mean the person cannot see the page; 429 and 5xx mean Confluence is busy and a retry may work.
const noAccess = (e) => e?.status === 403 || e?.status === 404;
const unreadableMessage = (e) => (noAccess(e) ? 'You cannot view that page.' : 'Confluence did not answer in time. Try again in a minute.');

// The person's unpublished draft of the page, read with get-draft=true (same scope as the page itself); null when none.
async function readDraft(pageId) {
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage&get-draft=true`);
  if (!res.ok) return null;
  const page = await res.json();
  const body = page.body?.storage?.value;
  return body == null ? null : { storage: body, version: page.version?.number ?? null };
}
// Draft-then-diff: the sentences of the draft that differ from the published page, the one diff every proposal is built from.
async function draftChanges(pageId) {
  const [page, draft] = await Promise.all([readPage(pageId), readDraft(pageId)]);
  return { page, draft, changes: changesInDraft(page, draft) };
}
const changesInDraft = (page, draft) => (draft === null || draft.storage === page.storage ? [] : diffBlocks(blocksOf(page.storage), blocksOf(draft.storage)));

// Every version in the page history, through the v2 versions API and its cursor; the caller orders them.
async function pageVersions(pageId, client = api.asUser()) {
  const versions = [];
  let cursor = '';
  do {
    const res = await client.requestConfluence(cursor ? route`/wiki/api/v2/pages/${pageId}/versions?limit=250&cursor=${cursor}` : route`/wiki/api/v2/pages/${pageId}/versions?limit=250`);
    if (!res.ok) throw new Error(`Confluence ${res.status} reading the versions of page ${pageId}`);
    const { results = [], _links = {} } = await res.json();
    versions.push(...results.map((v) => ({ version: v.number, at: v.createdAt ?? null, byId: v.authorId ?? null, message: v.message ?? '' })));
    cursor = _links.next ? (new URL(_links.next, 'https://confluence').searchParams.get('cursor') ?? '') : '';
  } while (cursor);
  return versions;
}

// Whether the person may edit the page: Confluence's own answer, so Must read follows page permissions, not a list of ours.
async function canEditPage(pageId) {
  try {
    const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}/operations`);
    if (!res.ok) return false;
    const { operations = [] } = await res.json();
    return operations.some((o) => o.operation === 'update');
  } catch { return false; }
}

// Whether another account may read or update the page, asked as the app: true, false, or null when Confluence won't say.
// Used where the app writes or records on someone's behalf without them in the request (scheduled publish, Slack approval).
async function accountCan(pageId, accountId, operation) {
  if (!accountId) return false;
  try {
    const res = await api.asApp().requestConfluence(route`/wiki/rest/api/content/${pageId}/permission/check`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subject: { type: 'user', identifier: accountId }, operation }) });
    if (!res.ok) return null;
    return Boolean((await res.json()).hasPermission);
  } catch { return null; }
}

// Who stands in for each reviewer today: the per-person delegate keys, read for the reviewers on hand.
async function standingFor(reviewers) {
  const today = new Date().toISOString().slice(0, 10);
  const ids = [...new Set(reviewers.map((r) => r.accountId))];
  const found = await Promise.all(ids.map((id) => kvs.get(delegateKey(id))));
  const out = {};
  ids.forEach((id, i) => { if (delegateActive(found[i], today)) out[id] = found[i]; });
  return out;
}
// The board link that opens on one change: the page and the change ride in the query string.
async function boardLink(pageId, proposalId) { const board = await homeUrl(); return board ? `${board}?page=${pageId}${proposalId ? `&change=${proposalId}` : ''}` : ''; }
const linkTo = (url, text) => (url ? ` · <a href="${encode(url).replace(/"/g, '&quot;')}">${text}</a>` : ''); // a raw & in ?page=…&change= makes Confluence refuse the whole comment

// A display name for an account id; the id itself when the lookup fails, never a guess.
async function displayName(accountId, client = api.asUser()) {
  if (!accountId) return 'unknown';
  try {
    const res = await client.requestConfluence(route`/wiki/rest/api/user?accountId=${accountId}`);
    return res.ok ? ((await res.json()).displayName ?? accountId) : accountId;
  } catch { return accountId; }
}

// One footer comment on the page, in storage format; mentions are ri:user links. Returns whether it landed.
async function postComment(pageId, value, client = api.asUser()) {
  const res = await client.requestConfluence(route`/wiki/api/v2/footer-comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pageId, body: { representation: 'storage', value } }),
  });
  if (!res.ok) { console.warn(`comment on page ${pageId} refused: ${res.status} ${(await res.text().catch(() => '')).slice(0, 300)}`); return false; }
  const created = await res.json().catch(() => ({}));
  return created.id ?? true; // the comment's id, so a reminder can point at the comment it posted
}
// A comment for an event nobody has to act on: posted only when the site asks for every event on the page.
// Otherwise the event stays on the change's own record on the board.
async function postEvent(pageId, value, client = api.asUser()) { return (await commentAll()) ? postComment(pageId, value, client) : false; }
const mention = (accountId) => `<ac:link><ri:user ri:account-id="${accountId}" /></ac:link>`;
// True for the one caller that claims `key` first; everyone after gets false.
async function claimOnce(key) {
  try { await kvs.set(`delivered:${key}`, new Date().toISOString(), { keyPolicy: 'FAIL_IF_EXISTS' }); return true; } catch { return false; }
}
// A comment for the people one event needs, posted once per event: a retry, a replay or a second press never posts it
// again. The mention is what makes Confluence notify them. A post that fails frees the key so the next try delivers.
export async function deliverOnce(key, pageId, value, client = api.asUser()) {
  if (!(await claimOnce(key))) return false;
  const ok = await postComment(pageId, value, client).catch(() => false);
  if (!ok) await kvs.delete(`delivered:${key}`);
  return Boolean(ok); // landed or not; the id is only kept for reminders
}
const eventKey = (p, event, extra = '') => `${p.pageId}:${p.id}:${event}:r${p.revision}${extra ? `:${extra}` : ''}`;
const withHead = (head, line) => `${head}\n${line}`;
// The SHA-256 of what each approver signed, the same hash the downloaded signed copy carries. It rides on the one
// "approved by everyone" comment and on the receipts kept on the page, so the proof exists without a comment per press.
const sha256Hex = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const signatureLines = (p) => signedHashes(p, sha256Hex).map((s) => `${encode(who(s))} signed SHA-256 ${s.sha256}`).join('<br/>');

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

// Decisions in Jira that someone picked as touching this page: Flora writes them as a page property.
const DECISIONS_PROPERTY = 'petal-decisions';
async function readDecisions(pageId) {
  try {
    const list = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}/properties?key=${DECISIONS_PROPERTY}`);
    if (!list.ok) return [];
    return (((await list.json()).results ?? [])[0]?.value?.decisions) ?? [];
  } catch { return []; }
}

// Jira issues the page names (Jira macros) plus the ones the proposer listed. Each is told when the publish is
// scheduled, when it lands, and when it is cancelled: one comment, and one flag per proposal in a property Petal reads.
// The flag keeps the field names Flora matches on (pageId, version, title = the page title).
const POLICY_FLAGS = 'policy-review-flags';
const notifiedIssues = (p, page) => [...new Set([...issueKeysOn(page.storage), ...(p.notify ?? []).filter((n) => n.type === 'issue').map((n) => n.key)])];
const notifiedUsers = (p) => (p.notify ?? []).filter((n) => n.type === 'user');
// Every issue this page has told or will tell: the set Flora lists under "Changed under you" for the page.
const pageJiraIssues = (page, proposals) => [...new Set([...issueKeysOn(page.storage), ...proposals.flatMap((p) => notifiedIssues(p, page))])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
async function tellJira(p, page, { state, version, at, by }, client) {
  const when = p.effectiveDate ? `, effective ${p.effectiveDate}` : '';
  const approved = names(reviewState(p).approved) || 'nobody';
  const text = {
    scheduled: `Page “${page.title}” will change to version ${version}${when}: “${p.title}”. Approved by ${approved}. Confirm this issue still complies by then, or say what changes.`,
    published: `Page “${page.title}” changed to version ${version}${when}: “${p.title}”. Approved by ${approved}. Confirm this issue still complies, or say what changes.`,
    cancelled: `The scheduled change to page “${page.title}” (“${p.title}”, version ${version}) was cancelled by ${by}. Version ${page.version} stays in force.`,
  }[state];
  for (const key of notifiedIssues(p, page)) {
    try {
      await client.requestJira(route`/rest/api/3/issue/${key}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: { version: 1, type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } }) });
      const res = await client.requestJira(route`/rest/api/3/issue/${key}/properties/${POLICY_FLAGS}`);
      const flags = res.ok ? ((await res.json()).value?.flags ?? []) : [];
      const first = p.changes[0];
      // The flag for this proposal is replaced, not appended, so a publish supersedes its schedule; what Petal wrote on it stays.
      const previous = flags.find((f) => f.proposalId === p.id) ?? {};
      const flag = { ...previous, pageId: p.pageId, title: page.title, version, effectiveDate: p.effectiveDate ?? null, proposal: p.title, reason: p.reason ?? '', proposalId: p.id, state, change: first ? { newText: first.newText, oldText: first.oldText ?? null, more: p.changes.length - 1 } : null, at, by };
      await client.requestJira(route`/rest/api/3/issue/${key}/properties/${POLICY_FLAGS}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ flags: [...flags.filter((f) => f.proposalId !== p.id), flag] }) });
    } catch { /* the proposal moved on; telling Jira is best effort */ }
  }
}

async function currentUser() {
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/user/current`);
  const me = await res.json();
  return { accountId: me.accountId, displayName: me.displayName };
}

// This app's own id, read at runtime so the Marketplace copy (another app id) links to itself.
const runningAppId = () => { try { return getAppContext().appAri.appId; } catch { return null; } };
resolver.define('channelSettings', async ({ context }) => {
  const appId = runningAppId();
  if (appId && context?.siteUrl && context?.environmentId) await rememberHome(`${context.siteUrl}/wiki/apps/${appId}/${context.environmentId}/board`);
  return channelSettings((await currentUser()).accountId, APP_NAME);
});
resolver.define('channelSet', async ({ payload, context }) => (isAdminSurface(context) ? setChannels({ ...payload, appName: APP_NAME }) : { error: 'Channels are set by a Confluence admin under Settings → Policy review.' }));
// Linking replays the Approve press that Slack was holding, as the reviewer who just linked, and tells the channel.
resolver.define('pairSlack', async ({ payload }) => {
  const me = await currentUser();
  const paired = await pairSlack({ accountId: me.accountId, name: me.displayName, slackUserId: payload.slackUserId, appName: APP_NAME });
  if (paired.error || !paired.pending) return paired;
  const done = await approveFromSlack({ accountId: me.accountId, name: me.displayName }, paired.pending);
  if (done.error) return { slackUserId: paired.slackUserId, replayed: done.error };
  if (paired.pending.responseUrl) await respond(paired.pending.responseUrl, { response_type: 'in_channel', replace_original: false, text: done.line });
  return { slackUserId: paired.slackUserId, replayed: 'Linked, and your approval from Slack is recorded.' };
});

// The board's left column: every page with proposals, from storage keys, with its title and open count.
// Pages with a Must read list and no change yet are on the board too, with how many still have to read.
resolver.define('pages', async () => {
  const [results, audiencePages, me] = await Promise.all([queryAll('proposals:'), readList(AUDIENCE_PAGES), currentUser()]); // independent reads, at once
  const withChanges = new Map(results.map(({ key, value }) => [key.slice('proposals:'.length), Array.isArray(value) ? value : []]));
  const ids = [...new Set([...withChanges.keys(), ...audiencePages])];
  // Read while the pages load. The empty catch only marks them handled meanwhile; the awaits below still throw.
  const lastP = kvs.get(`lastPage:${me.accountId}`), snapshotsP = queryAll('mustReadSnapshot:');
  lastP.catch(() => {}); snapshotsP.catch(() => {});
  const groupReads = new Map(); // a group on many pages is read once per board open, not once per page
  const pages = await Promise.all(ids.map(async (pageId) => {
    const proposals = withChanges.get(pageId) ?? [];
    let page;
    try { page = await readPage(pageId); } catch (e) { return noAccess(e) ? null : { busy: true }; } // no access: left out; busy: counted so the board says so
    const [named, groups, acks, review, canEdit] = await Promise.all([readList(audienceKey(pageId)), groupsWithMembers(pageId, undefined, groupReads), kvs.get(acksKey(pageId)), kvs.get(reviewKey(pageId)), canEditPage(pageId)]);
    const audience = effectiveAudience(named, groups); // group members count too, once each
    const toRead = audience.filter((a) => acks?.[a.accountId]?.version !== page.version).length;
    // Whether the viewer is on Must read and has not read the version in force: the board's status line counts these.
    const meToRead = audience.some((a) => a.accountId === me.accountId) && acks?.[me.accountId]?.version !== page.version;
    return { pageId, title: page.title, proposals, open: proposals.filter((p) => isOpen(p) && !p.held && !isQueued(p)).length, queued: proposals.filter(isQueued).length, total: proposals.length, audience: audience.length, toRead, meToRead, dueDate: review?.dueDate ?? null, canEdit }; // canEdit: the report offers Remind
  }));
  const readable = pages.filter((row) => row && !row.busy);
  const busyPages = pages.filter((row) => row?.busy).length;
  const last = await lastP;
  const standing = await standingFor(readable.flatMap((pg) => pg.proposals.flatMap((p) => p.reviewers)));
  // Every open change still waiting on someone, across pages, oldest wait first; the left list carries each page's late count.
  const report = waitingReport(readable, new Date().toISOString(), 7, standing);
  // Must read at each due date, for the report: only pages the viewer can read.
  const titles = new Map(readable.map((pg) => [pg.pageId, pg.title]));
  const dueResults = (await snapshotsP).map(({ key, value }) => ({ pageId: key.split(':')[1], snapshot: value })).filter((x) => titles.has(x.pageId)).map((x) => ({ ...x, pageTitle: titles.get(x.pageId) }));
  return { pages: readable.map(({ proposals, ...row }) => ({ ...row, late: report.filter((r) => r.pageId === row.pageId && r.late).length })), report, calendar: publishCalendar(readable), sent: sentBy(readable, me.accountId), last: last ?? null, dueResults, busyPages };
});
// The byline popup remembers which page to open the board on.
resolver.define('openBoard', async ({ payload }) => { const me = await currentUser(); await kvs.set(`lastPage:${me.accountId}`, payload.pageId); return { ok: true }; });

// The byline popup shows the version in force, open changes, the viewer's read and Jira count: one round of reads.
// The viewer's id comes with the call; anonymous viewers carry none, so they are read from Confluence.
async function popupPage(pageId, accountId) {
  const meP = accountId ? Promise.resolve({ accountId }) : currentUser();
  const [page, proposals, receipts, me, acks, audience, review, decisions, audienceGroups, board] = await Promise.all([readPage(pageId), readList(proposalsKey(pageId)), readList(receiptsKey(pageId)), meP, kvs.get(acksKey(pageId)), readList(audienceKey(pageId)), kvs.get(reviewKey(pageId)), readDecisions(pageId), groupsWithViewer(pageId, meP), homeUrl()]);
  return { page: { ...page, blocks: blocksOf(page.storage) }, proposals: proposals.map((p) => ({ ...p, stale: isStale(p, page.version) })), receipts, me, acks: acks ?? {}, audience, audienceGroups, review: review ?? null, decisions, inForce: inForce(proposals), board }; // without board the popup's button fell back to a 404
}

// Usual approvers in step 3: the newer of page and space list; the site default only when both are empty.
function usualApproversFor({ pageUsual, pageAt, spaceUsual, spaceAt, siteUsual }) {
  const spaceWins = spaceUsual.length > 0 && (!pageUsual.length || (spaceAt && (!pageAt || spaceAt > pageAt)));
  if (spaceWins) return { usual: spaceUsual, usualFrom: 'space' };
  if (pageUsual.length) return { usual: pageUsual, usualFrom: 'page' };
  if (siteUsual.length) return { usual: siteUsual, usualFrom: 'site' };
  return { usual: [], usualFrom: null };
}

// Everything the panel needs in one call.
resolver.define('page', async ({ payload, context }) => {
  const { pageId } = payload;
  if (payload.view === 'popup') return popupPage(pageId, context?.accountId);
  const [page, proposals, storedReceipts, me, acks, audience, review, decisions, sentenceAcks, canEdit, pageUsual, audienceLog] = await Promise.all([readPage(pageId), readList(proposalsKey(pageId)), readList(receiptsKey(pageId)), currentUser(), kvs.get(acksKey(pageId)), readList(audienceKey(pageId)), kvs.get(reviewKey(pageId)), readDecisions(pageId), kvs.get(sentenceAcksKey(pageId)), canEditPage(pageId), readList(usualKey(pageId)), readList(audienceLogKey(pageId))]);
  const receipts = await restoreReceipts(pageId, proposals, storedReceipts).catch(() => storedReceipts); // a failed repair retries next load
  // Usual approvers: this page's last change, or the space's when the page has none or the space list was set later.
  // Everything else needs only the page's space, the viewer or the list read above: one round, not five in a row.
  const space = (keyOf) => (page.spaceId ? kvs.get(keyOf(page.spaceId)) : null);
  const [spaceUsual, pageAt, spaceAt, siteUsual, requiredOn, cycle, periodic, reviews, decisionCheck, signingOn, mySetup, controlId, audienceGroups, lockOn, lock, standing, mine, snapshots, board] = await Promise.all([
    page.spaceId ? readList(spaceUsualKey(page.spaceId)) : [], kvs.get(usualAtKey(usualKey(pageId))), page.spaceId ? kvs.get(usualAtKey(spaceUsualKey(page.spaceId))) : null, readList(SITE_USUAL_KEY),
    space(requiredKey), kvs.get(cycleKey(pageId)), kvs.get(periodicKey(pageId)), readList(reviewsKey(pageId)), kvs.get(decisionCheckKey(pageId)),
    space(signingOnKey), kvs.get(signingSetupKey(me.accountId)),
    kvs.get(controlKey(pageId)), groupsWithMembers(pageId), space(lockOnKey), kvs.get(lockKey(pageId)),
    standingFor(proposals.flatMap((p) => p.reviewers)), kvs.get(delegateKey(me.accountId)), queryAll(`mustReadSnapshot:${pageId}:`).then((r) => r.map((x) => x.value), () => []),
    homeUrl(),
  ]);
  const { usual, usualFrom } = usualApproversFor({ pageUsual, pageAt, spaceUsual, spaceAt, siteUsual });
  return { page: { ...page, blocks: blocksOf(page.storage) }, proposals: proposals.map((p) => ({ ...p, stale: isStale(p, page.version) })), queue: queueFor(proposals), receipts, me, acks: acks ?? {}, audience, review: review ?? null, decisions, jiraIssues: pageJiraIssues(page, proposals), inForce: inForce(proposals), board, sentenceAcks: sentenceAcks ?? {}, canEdit, usual, usualFrom, audienceLog, standing, myDelegate: mine ?? null, mustReadSnapshots: snapshots, required: requiredOn ? spaceUsual : [], cycle: cycle ?? null, periodic: periodic ?? null, reviews, decisionCheck: decisionCheck ?? null, controlId: controlId ?? null, audienceGroups, lock: { on: Boolean(lockOn), locked: Boolean(lock && !lock.error), error: lock?.error ?? null }, signing: { required: Boolean(signingOn), state: signingState(mySetup, today()), expires: mySetup?.expires ?? null } };
});

// Draft-then-diff: the proposer edits the page as usual and saves a draft; the proposal is the sentences that differ.
resolver.define('draft', async ({ payload }) => ({ changes: (await draftChanges(payload.pageId)).changes }));

// A draft that survived a merge (older app versions, or a failed discard) would republish the old wording; the board warns.
resolver.define('draftStatus', async ({ payload }) => {
  const { page, draft, changes } = await draftChanges(payload.pageId);
  return { stale: changes.length > 0, changes: changes.length, sentences: changes, basedOnVersion: draft?.version ?? null, version: page.version };
});

// Jira issues already named on the page, so the proposal form can show what is covered before adding more.
resolver.define('pageIssues', async ({ payload }) => ({ keys: issueKeysOn((await readPage(payload.pageId)).storage) }));

// Versions in the page history that no merge produced: edited around the app, so the register can show them.
// The receipts property on the page against the app's own copy: a page editor can rewrite the property through the
// REST API (it needs only edit permission on the page), so the register says whether the two still agree.
resolver.define('receiptsProperty', async ({ payload }) => {
  const [stored, res] = await Promise.all([readList(receiptsKey(payload.pageId)), api.asUser().requestConfluence(route`/wiki/api/v2/pages/${payload.pageId}/properties?key=${RECEIPTS_PROPERTY}`)]);
  const property = res.ok ? (((await res.json()).results ?? [])[0] ?? null) : null;
  return receiptsPropertyState({ stored, ok: res.ok, property });
});
// The audit chain re-hashed record by record: verified, or the first record that breaks it.
resolver.define('chain', async ({ payload }) => { await readPage(payload.pageId); const { records: _records, ...check } = await chainState(payload.pageId); return check; });
resolver.define('integrity', async ({ payload }) => {
  const { pageId } = payload;
  const [versions, receipts, proposals] = await Promise.all([pageVersions(pageId), readList(receiptsKey(pageId)), readList(proposalsKey(pageId))]);
  const outside = outsideVersions(versions, receipts, proposals);
  const authorIds = [...new Set(outside.map((v) => v.byId))];
  const people = new Map(await Promise.all(authorIds.map(async (id) => [id, await displayName(id)]))); // one name lookup per author, at once
  return { outside: outside.map((v) => ({ ...v, by: people.get(v.byId) })) };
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

// Groups for Must read: a group is expanded to its members at save time, so the record stays per person.
resolver.define('groups', async ({ payload }) => {
  const query = String(payload.query ?? '').trim();
  if (query.length < 2) return { groups: [] };
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/group/picker?query=${query}&limit=8`);
  if (!res.ok) return { groups: [], error: `Confluence ${res.status} searching for groups` };
  const { results = [] } = await res.json();
  return { groups: results.map((g) => ({ id: g.id, name: g.name })).filter((g) => g.id) };
});
resolver.define('groupMembers', async ({ payload }) => groupMembers(payload.groupId));
// A group's people now; null when the read fails, so a failure is never mistaken for an empty group.
async function groupMembers(groupId, client = api.asUser()) {
  const members = [];
  let start = 0;
  do {
    const res = await client.requestConfluence(route`/wiki/rest/api/group/${groupId}/membersByGroupId?limit=200&start=${start}`);
    if (!res.ok) return { members: null, error: `Confluence ${res.status} reading the group` };
    const { results = [], size = 0 } = await res.json();
    members.push(...results.filter((u) => u.accountId && u.accountType !== 'app').map((u) => ({ accountId: u.accountId, name: u.displayName ?? '' })));
    start += size; if (!size) break;
  } while (members.length < 2000);
  return { members };
}
// Must read groups with their people now, read live so the list follows the group.
// `memo` (group id -> pending read) lets a caller over many pages read each group once.
const groupsWithMembers = async (pageId, client, memo = new Map()) => Promise.all((await readList(groupsKey(pageId))).map(async (g) => {
  if (!memo.has(g.id)) memo.set(g.id, groupMembers(g.id, client).catch(() => ({ members: null })));
  return { ...g, members: (await memo.get(g.id)).members };
}));
// The popup only asks whether the viewer is in a group: one memberof read, not every member page of every group.
// Each group lists the viewer alone, or nobody; null when Confluence would not answer, as groupsWithMembers does.
async function groupsWithViewer(pageId, meP) {
  const groups = await readList(groupsKey(pageId));
  if (!groups.length) return [];
  const me = await meP;
  const mine = await viewerGroupIds(me.accountId).catch(() => null);
  return groups.map((g) => ({ ...g, members: mine ? (mine.has(g.id) ? [{ accountId: me.accountId, name: me.displayName ?? '' }] : []) : null }));
}
async function viewerGroupIds(accountId) {
  const ids = new Set();
  let start = 0;
  do {
    const res = await api.asUser().requestConfluence(route`/wiki/rest/api/user/memberof?accountId=${accountId}&limit=200&start=${start}`);
    if (!res.ok) throw new Error(`Confluence ${res.status} reading group memberships`);
    const { results = [], size = 0, _links: links } = await res.json();
    for (const g of results) ids.add(g.id);
    if (!size || !links?.next) break; // the last page carries no next link
    start += size;
  } while (start < 2000);
  return ids;
}
resolver.define('audienceGroups', async ({ payload }) => {
  if (!(await canEditPage(payload.pageId))) return { error: MUST_READ_ERROR };
  const groups = (payload.groups ?? []).filter((g) => g?.id).map((g) => ({ id: String(g.id), name: String(g.name ?? '') }));
  const [before, me] = await Promise.all([readList(groupsKey(payload.pageId)), currentUser()]);
  await kvs.set(groupsKey(payload.pageId), groups);
  await rememberAudiencePage(payload.pageId);
  const added = groups.filter((g) => !before.some((b) => b.id === g.id)).map((g) => `group ${g.name}`);
  const removed = before.filter((b) => !groups.some((g) => g.id === b.id)).map((g) => `group ${g.name}`);
  const entry = { at: new Date().toISOString(), by: me.displayName, byId: me.accountId, added, removed };
  await logAudience(payload.pageId, entry);
  await record(payload.pageId, { type: 'must read changed', by: me.displayName, byId: me.accountId, added, removed });
  return { groups: await groupsWithMembers(payload.pageId), logged: entry };
});
// ---- Signing codes. The secret is made here, shown once as an otpauth URI for the QR, and kept in secret storage.
async function checkSigningCode(accountId, code) {
  const state = signingState(await kvs.get(signingSetupKey(accountId)), today());
  if (state !== 'active') return { error: state === 'expired' ? 'Your signing code setup has expired · set it up again.' : SIGN_ERRORS['not set up'] };
  const held = await kvs.getSecret(signingSecretKey(accountId));
  const result = await verifyCode({ secret: held?.secret ?? null, code: String(code ?? '').trim(), now: Date.now(), lastStep: held?.lastStep ?? null }, hmacSha1);
  if (!result.ok) return { error: SIGN_ERRORS[result.reason] };
  await kvs.setSecret(signingSecretKey(accountId), { ...held, lastStep: result.step });
  return { ok: true };
}
resolver.define('signingStart', async () => {
  const me = await currentUser();
  const secret = base32Encode(randomBytes(20));
  await kvs.setSecret(signingPendingKey(me.accountId), { secret, at: new Date().toISOString() });
  return { uri: otpauthUri({ secret, account: me.displayName, issuer: APP_NAME }), secret };
});
resolver.define('signingValidate', async ({ payload }) => {
  const me = await currentUser();
  const pending = await kvs.getSecret(signingPendingKey(me.accountId));
  if (!pending) return { error: 'Start the setup again · the code to scan has gone.' };
  const result = await verifyCode({ secret: pending.secret, code: String(payload.code ?? '').trim(), now: Date.now(), lastStep: null }, hmacSha1);
  if (!result.ok) return { error: SIGN_ERRORS[result.reason] };
  await kvs.setSecret(signingSecretKey(me.accountId), { secret: pending.secret, lastStep: result.step });
  await kvs.deleteSecret(signingPendingKey(me.accountId));
  const before = await kvs.get(signingSetupKey(me.accountId));
  const setup = { at: new Date().toISOString(), expires: before && !before.reset ? before.expires ?? null : null };
  await kvs.set(signingSetupKey(me.accountId), setup);
  return { state: signingState(setup, today()), expires: setup.expires };
});
resolver.define('signingSpace', async ({ payload }) => {
  const page = await readPage(payload.pageId);
  if (!page.spaceId) return { error: 'This page has no space.' };
  if (typeof payload.on === 'boolean') {
    if (!(await canEditPage(payload.pageId))) return { error: 'Only someone who can edit this page sets signing codes.' };
    await kvs.set(signingOnKey(page.spaceId), payload.on);
  }
  return { required: Boolean(await kvs.get(signingOnKey(page.spaceId))) };
});
// Admin, on the settings page: reset a person's setup (their next approval asks them to set up again), or set an expiry.
resolver.define('signingAdmin', async ({ payload, context }) => {
  if (!isAdminSurface(context)) return { error: 'Signing codes are reset by a Confluence admin under Settings.' };
  const id = payload.accountId;
  if (!id) return { error: 'Pick a person first.' };
  const before = await kvs.get(signingSetupKey(id));
  if (payload.action === 'reset') {
    await kvs.deleteSecret(signingSecretKey(id)); await kvs.deleteSecret(signingPendingKey(id));
    await kvs.set(signingSetupKey(id), { reset: new Date().toISOString() });
    return { state: 'none' };
  }
  if (payload.action === 'expires') {
    if (!before || before.reset) return { error: 'That person has no signing code set up.' };
    const next = { ...before, expires: payload.expires || null };
    await kvs.set(signingSetupKey(id), next);
    return { state: signingState(next, today()), expires: next.expires };
  }
  return { state: signingState(before, today()), expires: before?.expires ?? null };
});
// A control ID per page, for the auditor's control matrix; editors set it, everyone reads it.
resolver.define('controlId', async ({ payload }) => {
  if (!(await canEditPage(payload.pageId))) return { error: 'Only someone who can edit this page sets its control ID.' };
  const id = String(payload.controlId ?? '').trim().slice(0, 40);
  const me = await currentUser();
  if (id) await kvs.set(controlKey(payload.pageId), id); else await kvs.delete(controlKey(payload.pageId));
  await record(payload.pageId, { type: 'control id', value: id || 'cleared', by: me.displayName, byId: me.accountId });
  return { controlId: id || null };
});

// Free tier: one space. Forge sends `license` only for paid production installs, so dev, staging and free listings never hit this.
const LICENSED_SPACE_KEY = 'licence:firstSpace'; // { spaceId, page }: the first space that proposed or approved, named by its page (no space scope needed)
// Null when the write may go ahead; { error } when an inactive licence meets a second space. Reads are never checked.
async function licenceRefusal(pageId, context) {
  if (context?.license?.active !== false) return null;
  const { spaceId, title } = await readPage(pageId);
  if (!spaceId) return null;
  const first = await kvs.get(LICENSED_SPACE_KEY);
  if (!first) { await kvs.set(LICENSED_SPACE_KEY, { spaceId, page: title ?? null }); return null; }
  if (first.spaceId === spaceId) return null;
  const where = first.page ? `the space of “${first.page}”` : 'the first space it was used in';
  return { error: `Policy Approvals is free on one space. This site's licence covers ${where}; ask your admin to subscribe for more.` };
}

resolver.define('propose', async ({ payload, context }) => {
  const refused = await licenceRefusal(payload.pageId, context);
  if (refused) return refused;
  const { pageId, reviewers, effectiveDate, reason, message } = payload;
  let { title, changes } = payload;
  // Who else is told, never asked to approve: Jira issues by key, people by account id. Anything else is dropped.
  const notifyList = (payload.notify ?? []).flatMap((n) => (n?.type === 'issue' && /^[A-Z][A-Z0-9]+-\d+$/.test(n.key ?? '') ? [{ type: 'issue', key: n.key }] : n?.type === 'user' && n.accountId ? [{ type: 'user', accountId: n.accountId, name: n.name ?? '' }] : []));
  if (!(await canEditPage(pageId))) return { error: 'Only someone who can edit this page proposes a change to it.' }; // the app publishes it later as itself
  const [page, me, proposals] = await Promise.all([readPage(pageId), currentUser(), readList(proposalsKey(pageId))]);
  // Revert: the server diffs the page in force against the version before the change, so the reverse change is exact.
  const revert = payload.reverts ? revertOf(proposals, payload.reverts.proposalId, page.version, reason) : null;
  if (revert?.error) return { error: revert.error };
  if (revert) {
    const before = await readPage(pageId, api.asUser(), revert.beforeVersion);
    title = revert.title;
    changes = diffBlocks(blocksOf(page.storage), blocksOf(before.storage));
    if (!changes.length) return { error: `Version ${page.version} already reads the same as version ${revert.beforeVersion}.` };
  }
  if (!reviewers?.length) return { error: 'Name at least one approver.' }; // a change nobody approved never publishes
  // A proposer may review their own change only when nobody else is named: a one-person team, not a shortcut past others.
  if (reviewers.length > 1 && reviewers.some((r) => r.accountId === me.accountId)) return { error: 'You are an approver on your own change. Either approve it alone, or name only other people.' };
  // A space with required approvers refuses a change that leaves any of them out.
  const required = page.spaceId && (await kvs.get(requiredKey(page.spaceId))) ? await readList(spaceUsualKey(page.spaceId)) : [];
  const missing = missingRequired(required, reviewers, me.accountId);
  if (missing.length) return { error: `Required for this space: ${missing.map(who).join(', ')}.` };
  // Picking approvers for a held AI draft keeps its slot: the id and the Rovo origin stay on the record.
  const adopted = payload.adoptId ? proposals.find((p) => p.id === payload.adoptId && p.held && !p.merged) : null;
  const base = structuredClone(proposals);
  const created = { ...newProposal({ id: adopted ? adopted.id : newProposalId(pageId, proposals.length), pageId, baseVersion: page.version, title, author: me.displayName, authorId: me.accountId, changes, reviewers, effectiveDate, reason, notify: notifyList, at: new Date().toISOString() }), ...(required.length ? { required: required.map((r) => ({ accountId: r.accountId, name: r.name, role: r.role ?? '' })) } : {}), ...(adopted ? { draftedBy: adopted.author } : {}), ...(revert ? { reverts: revert.reverts } : {}) };
  // A sentence another live proposal also changes is a clash, said now on both proposals rather than found at publish.
  const list = withClashes(adopted ? proposals.map((p) => (p.id === adopted.id ? created : p)) : [...proposals, created], created.id);
  const proposal = list.find((p) => p.id === created.id);
  await writeProposals(pageId, base, list);
  await record(pageId, { type: 'proposed', proposalId: proposal.id, revision: proposal.revision, sentences: changes.map((c) => c.newText), by: me.displayName, byId: me.accountId });
  await syncLock(pageId, list, page.spaceId, api.asUser());
  // The approvers named this time are the page's usual approvers next time: step 3 starts from them.
  // The page remembers its last approvers; the space default is set once, by the first change in it, and never overwritten by a later one.
  if (reviewers.length) { const usual = reviewers.map((r) => ({ accountId: r.accountId, name: r.name, role: r.role ?? '' })); await kvs.set(usualKey(pageId), usual); await kvs.set(usualAtKey(usualKey(pageId)), new Date().toISOString()); if (page.spaceId && !(await readList(spaceUsualKey(page.spaceId))).length) await kvs.set(spaceUsualKey(page.spaceId), usual); }
  // Every approver is mentioned on the page, so Confluence notifies each of them; the proposer's words ride along when typed.
  // The why rides with it: "what changed and why" is answered where the approver first meets the change.
  const head = headline('proposed', proposal);
  let notified = false;
  if (reviewers.length) {
    const mentions = reviewers.map((r) => mention(r.accountId)).join(' ');
    const told = notifiedUsers(proposal).map((n) => mention(n.accountId)).join(' ');
    const link = await boardLink(pageId, proposal.id);
    notified = await deliverOnce(eventKey(proposal, 'proposed'), pageId, `<p>${mentions} ${encode(head)}</p>${message?.trim() ? `<p>${encode(message.trim())}</p>` : ''}${told ? `<p>Also notified: ${told}</p>` : ''}<p>“${encode(title)}” · ${changes.length} change${changes.length === 1 ? '' : 's'}${reason?.trim() ? ` · Why: ${encode(reason.trim())}` : ''}${linkTo(link, 'Open the change')}</p>`);
  }
  const line = withHead(head, `${await slackPage(proposal, page.title)} · “${title}” by ${me.displayName} · ${changes.length} change${changes.length === 1 ? '' : 's'} · waiting on ${names(reviewers)}${effectiveDate ? ` · effective ${effectiveDate}` : ''}`);
  await notify(line, { blocks: await approveBlocks(line, proposal) });
  return { proposal, notified };
});

// The audience: the people who must read this page, picked by name. "Who has not read version N" is only
// answerable against a list someone set; nothing is inferred from groups or views.
// Pages with a Must read list, so the hourly job can remind whoever has not read by the due date.
const AUDIENCE_PAGES = 'audiencePages';
async function rememberAudiencePage(pageId) {
  if ((await readList(AUDIENCE_PAGES)).includes(pageId)) return;
  await updateShared(AUDIENCE_PAGES, (list) => (list.includes(pageId) ? list : [...list, pageId]), (list) => list.includes(pageId), []);
}
// Only someone who may edit the page edits its list and date, and every edit is appended to a log the register exports.
const MUST_READ_ERROR = 'Only someone who can edit this page changes Must read.';
async function logAudience(pageId, entry) {
  const mine = (e) => e.at === entry.at && e.byId === entry.byId;
  await updateShared(audienceLogKey(pageId), (list) => (list.some(mine) ? list : [...list, entry]), (list) => list.some(mine), []);
}
resolver.define('audience', async ({ payload }) => {
  const { pageId } = payload;
  if (!(await canEditPage(pageId))) return { error: MUST_READ_ERROR };
  const people = payload.people ?? [];
  const [before, me] = await Promise.all([readList(audienceKey(pageId)), currentUser()]);
  await kvs.set(audienceKey(pageId), people);
  await rememberAudiencePage(pageId);
  const added = people.filter((p) => !before.some((b) => b.accountId === p.accountId)).map((p) => p.name);
  const removed = before.filter((b) => !people.some((p) => p.accountId === b.accountId)).map((p) => p.name);
  const entry = { at: new Date().toISOString(), by: me.displayName, byId: me.accountId, added, removed };
  await logAudience(pageId, entry);
  await record(pageId, { type: 'must read changed', added, removed, by: me.displayName, byId: me.accountId });
  return { audience: people, logged: entry };
});
// Review cycle: a due date the owner sets; the board shows it and says when it is overdue.
resolver.define('reviewDue', async ({ payload }) => {
  const { pageId } = payload;
  if (!(await canEditPage(pageId))) return { error: MUST_READ_ERROR };
  const me = await currentUser();
  const review = payload.dueDate ? { dueDate: payload.dueDate, by: me.displayName, byId: me.accountId } : null;
  if (review) await kvs.set(reviewKey(pageId), review); else await kvs.delete(reviewKey(pageId));
  const entry = { at: new Date().toISOString(), by: me.displayName, byId: me.accountId, added: [], removed: [], dueDate: payload.dueDate || 'cleared' };
  await logAudience(pageId, entry);
  await record(pageId, { type: 'must read changed', dueDate: entry.dueDate, by: me.displayName, byId: me.accountId });
  return { review, logged: entry };
});

// Read receipts: a person says they read the version in force; stored per person with the version, so a later
// version shows who last read an older one. Nothing is inferred from page views.
resolver.define('ack', async ({ payload }) => {
  const { pageId } = payload;
  // The version read is the page's own, never the client's; an earlier read is kept, not overwritten.
  const [me, page] = await Promise.all([currentUser(), readPage(pageId)]);
  // The reader saw one version; a publish since then is not what they read.
  if (Number(payload.version) !== page.version) return { error: `The page is now version ${page.version}. Read it, then press “I've read version ${page.version}”.` };
  const at = new Date().toISOString();
  const readNow = (acks) => {
    const before = acks[me.accountId];
    if (before?.at === at) return acks;
    const history = before ? [...(before.history ?? []), { version: before.version, at: before.at }] : [];
    return { ...acks, [me.accountId]: { name: me.displayName, version: page.version, at, history } };
  };
  const acks = await updateShared(acksKey(pageId), readNow, (acks) => acks[me.accountId]?.at === at);
  return { acks };
});

// The screen a verdict was given on: its revision, and the sentence it showed, must still be the change's.
const WORDING_CHANGED = 'The wording changed since you opened this change · reload to see the new wording.';
// No revision at all is an old cached panel, so it is told to reload too.
const staleScreen = (p, payload) => payload.revision === undefined || payload.revision === null || Number(payload.revision) !== p.revision
  || (payload.text !== undefined && p.changes[Number(payload.index)]?.newText !== payload.text);

// Every reviewer said yes; the next press is the proposer's, so the comment names the button. Once per wording.
const deliverReady = async (p, client) => deliverOnce(eventKey(p, 'ready'), p.pageId, `<p>${mention(p.authorId)} “${encode(p.title)}” · ${encode(headline('approved', p))}${linkTo(await boardLink(p.pageId, p.id), 'Open the change')}</p><p>${signatureLines(p)}</p>`, client);

async function update(pageId, proposalId, fn) {
  const proposals = await readList(proposalsKey(pageId));
  const base = structuredClone(proposals);
  const i = proposals.findIndex((p) => p.id === proposalId);
  if (i < 0) return { error: 'That change no longer exists.' };
  const result = await fn(proposals[i], proposals);
  if (result.error) return result;
  // A step that also rewrote other proposals on the page (clash lists) hands back the whole list, same order.
  const list = [...(result.proposals ?? proposals)];
  list[i] = result.proposal;
  const written = await writeProposals(pageId, base, list);
  return { ...result, proposal: written.find((p) => p.id === proposalId) ?? result.proposal };
}

// Reword: the proposer's current draft against the live page, diffed exactly as a new proposal is (or the changes the
// caller sends). The revision bumps and every approval drops, so each reviewer is asked again on the page and in the channel.
resolver.define('revise', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p, proposals) => {
  const me = await currentUser();
  if (p.authorId !== me.accountId) return { error: 'Only the proposer can reword this change.' };
  if (p.merged || isQueued(p) || p.withdrawn) return { error: 'This change is already published, scheduled or withdrawn.' }; // a stopped publish can be reworded
  const { page, changes } = payload.changes ? { page: await readPage(p.pageId), changes: payload.changes } : await draftChanges(p.pageId);
  if (!changes.length) return { error: 'No unpublished changes to reword from.' };
  // The proposer confirms the title and reason with the new sentences, so neither goes stale; left out, both stay.
  const title = payload.title === undefined ? p.title : String(payload.title).trim().slice(0, 200);
  if (!title) return { error: 'Give the change a title.' };
  const reason = payload.reason === undefined ? (p.reason ?? '') : String(payload.reason).trim().slice(0, 300);
  if (canonicalJson(changes) === canonicalJson(p.changes)) {
    // The same wording again would reset every approval for nothing. A new title or reason alone is saved as it is:
    // approvals bind to the sentences, so they stand, and the words replaced stay on the change.
    if (title === p.title && reason === (p.reason ?? '')) return { error: 'Same wording as now · nothing to reword' };
    return { proposal: { ...p, title, reason, retitles: [...(p.retitles ?? []), { at: new Date().toISOString(), by: me.displayName, byId: me.accountId, title: p.title, reason: p.reason ?? '' }] } };
  }
  // A reword from the page draft was diffed against the page as it is now, so the change is no longer behind it.
  const reworded = { ...revise(p, changes, new Date().toISOString(), { title, reason }), ...(payload.changes ? {} : { baseVersion: page.version }) };
  // New sentences, new clashes: this proposal's list from scratch, and its entry on the others replaced.
  const list = withClashes(proposals.map((x) => (x.id === p.id ? reworded : x)), p.id);
  const next = list.find((x) => x.id === p.id);
  // A reword clears every objection: the chain keeps who objected and why, so a "no" never vanishes without a trace.
  const objectionsCleared = Object.entries(p.objections ?? {}).map(([id, o]) => ({ byId: id, by: p.reviewers.find((r) => r.accountId === id)?.name ?? '', reason: o?.reason ?? '' }));
  await record(p.pageId, { type: 'reworded', proposalId: p.id, revision: next.revision, fromRevision: p.revision, objectionsCleared, by: me.displayName, byId: me.accountId });
  const head = headline('reworded', next);
  if (next.reviewers.length) {
    await deliverOnce(eventKey(next, 'reworded'), p.pageId, `<p>${next.reviewers.map((r) => mention(r.accountId)).join(' ')} “${encode(next.title)}” was reworded · ${encode(head)} · please approve again${linkTo(await boardLink(p.pageId, p.id), 'Open the change')}</p>`);
  }
  const line = withHead(head, `${await slackPage(p, page.title)} · “${next.title}” reworded · waiting on ${names(next.reviewers)}`);
  if (await claimOnce(`${eventKey(next, 'reworded')}:channel`)) await notify(line, { blocks: await approveBlocks(line, next) }); // two presses at once post once
  return { proposal: next, proposals: list };
}));

// The proposer takes it back: out of the publish queue if it was there, closed in the list, said once on the page.
resolver.define('withdraw', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  // An AI draft has no person behind it, so a page editor may withdraw it.
  const mayWithdraw = p.authorId === me.accountId || (p.held && (await canEditPage(p.pageId)));
  if (!mayWithdraw) return { error: 'Only the proposer can withdraw this change.' };
  if (p.merged || p.withdrawn) return { error: 'This change is already published or withdrawn.' };
  const at = new Date().toISOString();
  let next;
  try { next = withdraw(p, { at, by: me.displayName, byId: me.accountId, reason: payload.reason }); } catch (e) { return { error: e.message }; }
  const page = await readPage(p.pageId);
  if (p.scheduled) {
    const queue = await readList(SCHEDULED);
    await kvs.set(SCHEDULED, queue.filter((q) => q.proposalId !== p.id));
    await tellJira(p, page, { state: 'cancelled', version: page.version + 1, at, by: me.displayName }, api.asUser());
  }
  await postEvent(p.pageId, `<p>${mention(me.accountId)} withdrew “${encode(p.title)}”: ${encode(next.withdrawn.reason)}</p>`);
  await record(p.pageId, { type: 'withdrawn', proposalId: p.id, revision: p.revision, reason: next.withdrawn.reason, by: me.displayName, byId: me.accountId, at });
  await syncLockAfter(p.pageId, next);
  const publish = !p.scheduled ? '' : p.scheduled.error ? ` · its stopped publish (due ${fullDate(p.scheduled.at)}) is dropped` : ` · the publish on ${fullDate(p.scheduled.at)} is cancelled`;
  await notify(`${await slackPage(p, page.title)} · “${p.title}” withdrawn by ${me.displayName}${publish}`);
  return { proposal: next };
}));

// A reviewer's no. One line of reason, posted on the page mentioning the proposer, and the merge waits until the
// objection is withdrawn or the wording is revised. Approving later withdraws it.
resolver.define('object', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  const reviewer = reviewerFor(p, me.accountId, await standingFor(p.reviewers))?.reviewer;
  if (!reviewer) return { error: 'Only a named approver can object to this change.' };
  // No reason typed: the per-sentence reasons and suggested wordings are the objection.
  const reason = (payload.reason ?? '').trim() || objectionText(p, reviewer.accountId);
  if (!reason) return { error: 'Say why, in one line.' };
  if (p.merged || p.scheduled || p.withdrawn) return { error: 'This change is already published, scheduled or withdrawn.' };
  const next = object(p, reviewer, reason, new Date().toISOString());
  await record(p.pageId, { type: 'objection', proposalId: p.id, revision: p.revision, reason, by: me.displayName, byId: me.accountId });
  const head = headline('objection', next);
  if (p.authorId && p.authorId !== 'rovo') await deliverOnce(eventKey(p, 'objection', reviewer.accountId), p.pageId, `<p>${mention(p.authorId)} ${encode(reviewer.role)} (${encode(reviewer.name)}) objects to “${encode(p.title)}”: ${encode(reason)} · ${encode(head)}</p>`);
  await notify(withHead(head, `${await slackPage(p, (await readPage(p.pageId)).title)} · “${p.title}” · objection from ${names([reviewer])}: ${reason}`));
  return { proposal: next };
}));
resolver.define('withdrawObjection', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  // A delegate's objection sits in the approver's slot, as object stores it.
  const slot = reviewerFor(p, me.accountId, await standingFor(p.reviewers))?.reviewer.accountId ?? me.accountId;
  if (!p.objections?.[slot]) return { error: 'You have no objection on this change.' };
  const next = withdrawObjection(p, slot, new Date().toISOString());
  await record(p.pageId, { type: 'objection withdrawn', proposalId: p.id, revision: p.revision, reason: p.objections[slot]?.reason ?? '', by: me.displayName, byId: me.accountId });
  await notify(`${await slackPage(p, (await readPage(p.pageId)).title)} · “${p.title}” · objection withdrawn by ${me.displayName}`);
  return { proposal: next };
}));
resolver.define('approve', async ({ payload, context }) => (await licenceRefusal(payload.pageId, context)) ?? update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  const found = reviewerFor(p, me.accountId, await standingFor(p.reviewers));
  if (!found) return { error: 'Only a named approver can approve this change.' };
  const { reviewer } = found;
  if (selfApprovalBlocked(p, me.accountId)) return { error: 'You proposed this change; the other approvers decide.' };
  if (delegateSelfApproval(p, me.accountId, found)) return { error: 'You proposed this change, so you cannot approve it for the person you stand in for. They approve it themselves.' };
  // The same guard as object and the Slack button: an approval cannot land on a change that is already decided.
  if (p.merged || p.scheduled || p.withdrawn) return { error: 'This change is already published, scheduled or withdrawn.' };
  if (staleScreen(p, payload)) return { error: WORDING_CHANGED };
  if (!allOk(p, reviewer.accountId)) return { error: 'Tick every sentence first.' };
  // A space that needs signing codes: the code is checked here, with its step stored first so it cannot be used twice.
  const page = await readPage(p.pageId);
  let signature = null;
  if (page.spaceId && (await kvs.get(signingOnKey(page.spaceId)))) {
    const intent = intentLine(reviewer);
    if (payload.intent !== intent) return { error: `State “${intent}” to sign.` }; // checked first: a wrong line never uses up the code
    const signed = await checkSigningCode(me.accountId, payload.code);
    if (signed.error) return signed;
    signature = { method: 'signing code', intent };
  }
  const next = approve(p, reviewer, new Date().toISOString(), { accountId: me.accountId, name: me.displayName }, signature);
  await record(p.pageId, { type: 'approval', proposalId: p.id, revision: p.revision, for: reviewer.accountId, signedWith: signature?.method ?? null, intent: signature?.intent ?? null, by: me.displayName, byId: me.accountId });
  // The last approval is the moment the proposer waits for, said once to them; an approval before it is quiet.
  const state = reviewState(next);
  if (state.ready && p.authorId && p.authorId !== 'rovo') await deliverReady(next);
  await notify(withHead(headline('approved', next), `${await slackPage(p, page.title)} · “${p.title}” approved by ${names([reviewer])} · ${state.ready ? `ready to publish${p.effectiveDate ? `, effective ${p.effectiveDate}` : ''}` : `still waiting on ${names(state.pending)}`}`));
  return { proposal: next };
}));

// Merge: every reviewer approved this revision, the page is still at the base version, every old sentence is still there.
// Then one page write, one receipt per change, and the proposal closes with the version it became.
// If the effective date is still ahead, the approval is recorded and the write waits for publishDue on that date.
// The Must read audience hears about each merge where they read: a page comment that mentions them, so "on time"
// counts from the day the version went live. On by default; a site admin can turn it off.
const readersToldKey = (pageId) => `readersTold:${pageId}`; // { version, at, ids }: who the last publish comment reached
async function tellAudience(p, page, merged, client) {
  const audience = effectiveAudience(await readList(audienceKey(p.pageId)), await groupsWithMembers(p.pageId, client));
  const named = notifiedUsers(p).filter((n) => !audience.some((a) => a.accountId === n.accountId));
  // People the proposer named to be told always hear; the Must read list unless the site opted out.
  const heard = [...((await tellReadersAtPublish()) ? audience : []), ...named];
  if (!heard.length) return audience;
  try {
    const told = await deliverOnce(`${p.pageId}:readers:v${merged.version}`, p.pageId, `<p>${heard.map((a) => mention(a.accountId)).join(' ')} version ${merged.version} of “${encode(page.title)}” is in force${p.effectiveDate ? ` from ${p.effectiveDate}` : ''}: “${encode(p.title)}” · press “I've read version ${merged.version}” on this page</p>`, client);
    if (told) await kvs.set(readersToldKey(p.pageId), { version: merged.version, at: new Date().toISOString(), ids: heard.map((a) => a.accountId) });
  } catch { /* the merge is done; telling the audience is best effort */ }
  return audience;
}
// The editor's draft was written against the old wording; left behind, a later Publish would put it back.
async function discardDraft(pageId, client) {
  try {
    const v2 = await client.requestConfluence(route`/wiki/api/v2/pages/${pageId}?draft=true`, { method: 'DELETE' });
    if (v2.ok) return true;
    const v1 = await client.requestConfluence(route`/wiki/rest/api/content/${pageId}?status=draft`, { method: 'DELETE' });
    if (v1.ok) return true;
    console.warn(`discardDraft ${pageId}: v2 ${v2.status}, v1 ${v1.status}`);
    return false;
  } catch (e) { console.warn(`discardDraft ${pageId}: ${e.message}`); return false; }
}
// A revert publishes the earlier version's own storage, so tables, lists, layouts and repeated sentences come back
// exactly as they were. Only while the version it reverts is still the one in force; otherwise it would undo more.
async function revertBody(p, page, client) {
  if (page.version !== p.reverts.version) return { error: `The page moved on to version ${page.version} since this revert was sent. Send a new revert from the version in force.` };
  return { storage: (await readPage(p.pageId, client, p.reverts.version - 1)).storage, conflicts: [] };
}
// The version message opens with the full proposal id, so a write whose record was lost is recognised, never repeated.
// Only the opening counts: a title or reason that quotes another tag never matches.
const proposalTag = (p) => `proposal ${p.id} · `;
// The version this proposal wrote, if it already did: the current one, or one since its base when someone edited after.
async function writtenVersion(p, page, client) {
  if (page.versionMessage.startsWith(proposalTag(p))) return page.version;
  if (!(page.version > (p.baseVersion ?? page.version))) return null;
  const ours = (await pageVersions(p.pageId, client)).find((v) => v.version > p.baseVersion && v.message.startsWith(proposalTag(p)));
  return ours?.version ?? null;
}
async function writeMerge(p, page, by, client) {
  const written = await writtenVersion(p, page, client);
  if (written) return afterWrite(p, page, written, by, client);
  const restored = p.reverts ? await revertBody(p, page, client) : null;
  if (restored?.error) return { error: restored.error };
  const { storage: body, conflicts } = restored ?? applyChanges(page.storage, p.changes);
  if (conflicts.length) return { error: conflictError(conflicts) ?? `${conflicts.length} sentence${conflicts.length === 1 ? ' in this change is' : 's in this change are'} no longer on the page.`, conflicts };
  const res = await client.requestConfluence(route`/wiki/api/v2/pages/${p.pageId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: p.pageId, status: 'current', title: page.title, body: { representation: 'storage', value: body }, version: { number: page.version + 1, message: `${proposalTag(p)}${p.title}${p.reason ? ` · ${p.reason}` : ''} · approved by ${names(reviewState(p).approved) || 'nobody'}, effective ${p.effectiveDate ?? 'on publish'}` } }),
  });
  if (!res.ok) return { error: `Confluence ${res.status} writing the page`, retry: res.status === 409 || res.status === 429 || res.status >= 500 };
  const saved = await res.json().catch(() => ({}));
  return afterWrite(p, page, saved.version?.number ?? page.version + 1, by, client);
}
// One receipt per sentence of a published change, added to the page's list once.
async function saveReceipts(p, merged) {
  const signed = signedHashes(p, sha256Hex).map(({ for: id, name, role, sha256 }) => ({ for: id, name, role, sha256 }));
  const kept = await readList(receiptsKey(p.pageId));
  const all = [...kept, ...receiptsFor(p, merged).filter((r) => !kept.some((k) => k.id === r.id)).map((r) => ({ ...r, signed }))];
  await kvs.set(receiptsKey(p.pageId), all);
  return all;
}
// A published change whose receipts save failed gets them on the next page load or publish press.
async function restoreReceipts(pageId, proposals, receipts) {
  const missing = proposals.filter((p) => p.merged && p.changes?.length && !receipts.some((r) => r.proposalId === p.id));
  if (!missing.length) return receipts;
  let all = receipts;
  for (const p of missing) all = await saveReceipts(p, p.merged);
  await writeReceiptsProperty(pageId, all);
  return all;
}
// Everything after the page write: receipts, record, Jira, readers, lock. Safe to run again for the same version.
async function afterWrite(p, page, version, by, client) {
  const merged = { version, at: new Date().toISOString(), by: by.displayName, byId: by.accountId };
  // The page is written: from here a failed step is logged and skipped, never turned into "did not publish".
  const step = async (what, fn) => { try { return await fn(); } catch (e) { console.warn(`after publishing ${p.pageId} v${merged.version}: ${what} failed: ${e.message}`); return null; } };
  merged.draftDiscarded = await step('discard draft', () => discardDraft(p.pageId, client));
  const receipts = await step('save receipts', () => saveReceipts(p, merged));
  // The record and the announcements go out once per publish, even when a lost record makes this run again.
  const firstTime = await claimOnce(`${p.pageId}:${p.id}:published:v${version}`);
  if (firstTime) await step('audit record', () => record(p.pageId, { type: 'published', proposalId: p.id, revision: p.revision, version: merged.version, receipts: receiptsFor(p, merged).map((r) => r.id), by: merged.by, byId: merged.byId, at: merged.at }));
  if (receipts) await step('receipts property', () => writeReceiptsProperty(p.pageId, receipts, client));
  if (firstTime) await step('Jira comments', () => tellJira(p, page, { state: 'published', version: merged.version, at: merged.at, by: merged.by }, client));
  const audience = (await step('must read', () => tellAudience(p, page, merged, client))) ?? [];
  if (firstTime) await step('page comment and channels', async () => {
    const head = headline('published', p, { version: merged.version, audience: audience.length, dueDate: (await kvs.get(reviewKey(p.pageId)))?.dueDate ?? null });
    await postEvent(p.pageId, `<p>“${encode(p.title)}” · ${encode(head)} · effective ${encode(p.effectiveDate ?? 'now')}</p>`, client); // nothing needed: quiet path
    await notify(withHead(head, `${await slackPage(p, page.title)} is now version ${merged.version} · “${p.title}” · approved by ${names(reviewState(p).approved)} · effective ${p.effectiveDate ?? 'now'} · published by ${by.displayName}${audience.length ? ` · must read: ${audience.map((a) => a.name).join(', ')}` : ''}`));
  });
  await step('page lock', () => syncLockAfter(p.pageId, { ...p, merged }, client));
  return { proposal: { ...p, scheduled: null, merged }, draftDiscarded: merged.draftDiscarded };
}
// ---- Page lock (space setting): edit rights narrowed to the app and the proposers while a change is under review.
// Needs write:content.restriction:confluence; without the upgrade the call fails and the lock records the error.
async function appAccountId(client = api.asApp()) {
  try { const res = await client.requestConfluence(route`/wiki/rest/api/user/current`); return res.ok ? (await res.json()).accountId ?? null : null; } catch { return null; }
}
async function editRestricted(pageId, client) {
  const res = await client.requestConfluence(route`/wiki/rest/api/content/${pageId}/restriction/byOperation/update`);
  if (!res.ok) return [];
  const body = await res.json();
  return (body.restrictions?.user?.results ?? []).map((u) => u.accountId).filter(Boolean);
}
async function syncLock(pageId, proposals, spaceId, client = api.asApp()) {
  try {
    const on = spaceId ? Boolean(await kvs.get(lockOnKey(spaceId))) : false;
    const lock = await kvs.get(lockKey(pageId));
    if (!on && !lock) return;
    const live = lock && !lock.error ? lock : null;
    const plan = lockPlan({ on, proposals, lock: live, appId: live ? null : await appAccountId(), before: live ? [] : await editRestricted(pageId, client) });
    if (plan.action === 'lock') {
      const res = await client.requestConfluence(route`/wiki/rest/api/content/${pageId}/restriction`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ results: [{ operation: 'update', restrictions: { user: { results: plan.users.map((accountId) => ({ accountId })) } } }] }) });
      await kvs.set(lockKey(pageId), res.ok ? { added: plan.added, at: new Date().toISOString() } : { error: `Confluence ${res.status} locking the page${res.status === 403 || res.status === 401 ? ' · the app needs its latest permissions approved by an admin' : ''}`, at: new Date().toISOString() });
      if (res.ok) await record(pageId, { type: 'page locked', users: plan.users });
    } else if (plan.action === 'unlock' || (!on && lock?.error)) {
      // A removal that fails stays on the lock record, so the next event retries it instead of leaving the page locked silently.
      const left = [];
      for (const accountId of plan.remove ?? []) { const res = await client.requestConfluence(route`/wiki/rest/api/content/${pageId}/restriction/byOperation/update/user?accountId=${accountId}`, { method: 'DELETE' }); if (!res.ok && res.status !== 404) left.push(accountId); }
      if (left.length) await kvs.set(lockKey(pageId), { added: left, at: new Date().toISOString(), unlockError: `Confluence refused to unlock for ${left.length} ${left.length === 1 ? 'person' : 'people'}` });
      else await kvs.delete(lockKey(pageId));
      if (plan.action === 'unlock') await record(pageId, { type: 'page unlocked', users: (plan.remove ?? []).filter((id) => !left.includes(id)) });
    } else if (on && lock?.error && plan.action === 'none') {
      await kvs.delete(lockKey(pageId)); // retry the lock on the next event
    }
  } catch (e) { console.warn(`syncLock ${pageId}: ${e.message}`); }
}
async function syncLockAfter(pageId, changed, client = api.asUser()) {
  const proposals = (await readList(proposalsKey(pageId))).map((x) => (x.id === changed.id ? changed : x));
  const page = await readPage(pageId, client).catch(() => null);
  await syncLock(pageId, proposals, page?.spaceId ?? null, client);
}
resolver.define('spaceLock', async ({ payload }) => {
  const page = await readPage(payload.pageId);
  if (!page.spaceId) return { error: 'This page has no space.' };
  if (typeof payload.on === 'boolean') {
    if (!(await canEditPage(payload.pageId))) return { error: 'Only someone who can edit this page sets the lock.' };
    await kvs.set(lockOnKey(page.spaceId), payload.on);
    await syncLock(payload.pageId, await readList(proposalsKey(payload.pageId)), page.spaceId, api.asUser());
  }
  const lock = await kvs.get(lockKey(payload.pageId));
  return { on: Boolean(await kvs.get(lockOnKey(page.spaceId))), locked: Boolean(lock && !lock.error), lockError: lock?.error ?? null };
});

// The page moved since the proposal was written; the same wording is carried onto the current version when every
// changed sentence is still there. Only a sentence that is gone stops the merge.
// A paragraph that now appears twice cannot be placed; the proposer rewords so the app knows which one.
const conflictError = (conflicts) => { const twice = conflicts.find((c) => c.reason === 'ambiguous'); return twice ? `“${twice.oldText}” appears more than once on the page · reword it from your edits so the app knows which one.` : null; };
const movedError = (p, page, conflicts) => conflictError(conflicts) ?? `The page moved to version ${page.version} since this proposal was written against version ${p.baseVersion}, and ${conflicts.length} sentence${conflicts.length === 1 ? '' : 's'} it changes ${conflicts.length === 1 ? 'is' : 'are'} no longer there. Reword it from your draft.`;
resolver.define('merge', async ({ payload }) => update(payload.pageId, payload.proposalId, async (stored, proposals) => {
  if (stored.merged) {
    await restoreReceipts(stored.pageId, proposals, await readList(receiptsKey(stored.pageId)));
    return { error: `Already published as version ${stored.merged.version}.` };
  }
  const { ready } = reviewState(stored);
  if (!ready) return { error: 'Not every approver has approved this wording.' };
  if (!(await canEditPage(stored.pageId))) return { error: 'Only someone who can edit this page publishes a change to it.' };
  const [page, me, pageDraft] = await Promise.all([readPage(stored.pageId), currentUser(), readDraft(stored.pageId)]);
  if (await writtenVersion(stored, page, api.asUser())) return writeMerge(stored, page, me, api.asUser()); // written before, record lost: record it now
  // A draft that says something else is named before Publish writes over it; the panel resends once the person has seen it.
  const drift = payload.publishApprovedWording ? [] : draftDrift(stored.changes, changesInDraft(page, pageDraft));
  if (drift.length) return { error: driftLine(drift), drift };
  const { proposal: p, conflicts } = rebaseClean(stored, page);
  if (conflicts.length) return { error: movedError(stored, page, conflicts), conflicts };
  const tz = clampTz(payload.tzOffsetMinutes);
  if (p.effectiveDate && p.effectiveDate > today(tz)) {
    const at = new Date().toISOString();
    const queue = await readList(SCHEDULED);
    await kvs.set(SCHEDULED, [...queue.filter((q) => q.proposalId !== p.id), { pageId: p.pageId, proposalId: p.id }]);
    // Jira hears now, not on the date: the version it will become is the next one, unless the page moves first.
    await tellJira(p, page, { state: 'scheduled', version: page.version + 1, at, by: me.displayName }, api.asUser());
    const head = headline('scheduled', p);
    await postEvent(p.pageId, `<p>“${encode(p.title)}” · ${encode(head)}${linkTo(await boardLink(p.pageId, p.id), 'Open the change')}</p>`); // nothing needed: quiet path
    await notify(withHead(head, `${await slackPage(p, page.title)} · “${p.title}” approved by everyone · publishes ${p.effectiveDate}`));
    await record(p.pageId, { type: 'scheduled', proposalId: p.id, revision: p.revision, effective: p.effectiveDate, by: me.displayName, byId: me.accountId, at });
    return { proposal: { ...p, scheduled: { at: p.effectiveDate, since: at, by: me.displayName, byId: me.accountId, tzOffsetMinutes: tz } } };
  }
  return writeMerge(p, page, me, api.asUser());
}));

// Cancel a scheduled merge before its date: the approvals stand, the proposal goes back to "ready", nothing was written.
// Only the proposer or a named approver cancels; the cancel is kept on the record, so the register can show it.
resolver.define('unschedule', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  if (!p.scheduled || p.merged) return { error: 'Nothing is scheduled for this change.' };
  const me = await currentUser();
  if (p.authorId !== me.accountId && !reviewerFor(p, me.accountId, await standingFor(p.reviewers))) return { error: 'Only the proposer or an approver can cancel this publish.' };
  const at = new Date().toISOString();
  let next;
  try { next = cancelSchedule(p, { at, by: me.displayName, byId: me.accountId, reason: payload.reason }); } catch (e) { return { error: e.message }; }
  const queue = await readList(SCHEDULED);
  await kvs.set(SCHEDULED, queue.filter((q) => q.proposalId !== p.id));
  const page = await readPage(p.pageId);
  await tellJira(p, page, { state: 'cancelled', version: page.version + 1, at, by: me.displayName }, api.asUser());
  await record(p.pageId, { type: 'publish cancelled', proposalId: p.id, was: p.scheduled.at, reason: next.cancelled.at(-1).reason, by: me.displayName, byId: me.accountId, at });
  return { proposal: next };
}));

// The proposer's reply to a question on one sentence: kept on the change and posted on the page to whoever asked.
resolver.define('answer', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  if (p.authorId !== me.accountId) return { error: 'Only the proposer answers questions on this change.' };
  const index = Number(payload.index);
  const text = String(payload.text ?? '').trim();
  let next;
  try { next = answer(p, index, text, { by: me.displayName, byId: me.accountId }, new Date().toISOString()); } catch (e) { return { error: e.message }; }
  await record(p.pageId, { type: 'answer', proposalId: p.id, revision: p.revision, sentence: index + 1, text, by: me.displayName, byId: me.accountId });
  const askers = p.reviewers.filter((r) => { const v = p.verdicts?.[r.accountId]; const s = v && v.revision === p.revision ? v.sentences[index] : null; return s && (s.verdict === 'ask' || s.question); });
  await postComment(p.pageId, `<p>${askers.map((r) => mention(r.accountId)).join(' ')} ${encode(me.displayName)} answers on sentence ${index + 1} of “${encode(p.title)}”: ${encode(text)}</p>`);
  return { proposal: next };
}));

// A person hands their approvals to someone else until a date: every change that names them, now and later.
resolver.define('delegate', async ({ payload }) => {
  const me = await currentUser();
  const to = payload.to && payload.to.accountId ? { accountId: payload.to.accountId, name: payload.to.name ?? '', until: payload.until || null } : null;
  if (to && to.accountId === me.accountId) return { error: 'That is you.' };
  if (to && to.until && to.until < new Date().toISOString().slice(0, 10)) return { error: 'That date is past.' };
  if (payload.pageId) { try { await readPage(payload.pageId); } catch (e) { return { error: unreadableMessage(e) }; } } // its chain and comment are written below
  if (to) await kvs.set(delegateKey(me.accountId), to); else await kvs.delete(delegateKey(me.accountId));
  if (payload.pageId) await record(payload.pageId, { type: to ? 'delegated' : 'delegation ended', to: to?.name ?? null, toId: to?.accountId ?? null, until: to?.until ?? null, by: me.displayName, byId: me.accountId });
  if (to && payload.pageId) await postComment(payload.pageId, `<p>${mention(to.accountId)} ${encode(me.displayName)} asks you to approve in their place${to.until ? ` until ${to.until}` : ''}</p>`);
  return { myDelegate: to };
});

// The proposer, or someone who can edit the page, swaps an approver who cannot answer; the other approvals stand.
resolver.define('replaceApprover', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  if (p.authorId !== me.accountId && !(await canEditPage(p.pageId))) return { error: 'Only the proposer or someone who can edit this page replaces an approver.' };
  if (p.merged || p.scheduled || p.withdrawn) return { error: 'This change is already published, scheduled or withdrawn.' };
  const to = { accountId: payload.to?.accountId, name: payload.to?.name ?? '' };
  if (!to.accountId) return { error: 'Pick a person first.' };
  let next;
  try { next = replaceReviewer(p, payload.fromId, to); } catch (e) { return { error: e.message }; }
  const role = next.reviewers.find((r) => r.accountId === to.accountId)?.role;
  const from = p.reviewers.find((r) => r.accountId === payload.fromId);
  await record(p.pageId, { type: 'approver replaced', proposalId: p.id, revision: p.revision, role: role ?? null, from: from?.name ?? '', fromId: payload.fromId, to: to.name, toId: to.accountId, by: me.displayName, byId: me.accountId });
  await postComment(p.pageId, `<p>${mention(to.accountId)} you are now the ${encode(role ? `${role} approver` : 'approver')} on “${encode(p.title)}”, replacing ${encode(from?.name || 'the previous approver')} · please review it${linkTo(await boardLink(p.pageId, p.id), 'Open the change')}</p>`);
  return { proposal: next };
}));

// The space's usual approvers: the list a new change in the space starts from. Anyone reads it; an editor of the page sets it.
resolver.define('spaceUsual', async ({ payload }) => {
  const page = await readPage(payload.pageId);
  if (!page.spaceId) return { usual: [], canEdit: false };
  const [usual, canEdit, required] = await Promise.all([readList(spaceUsualKey(page.spaceId)), canEditPage(payload.pageId), kvs.get(requiredKey(page.spaceId))]);
  return { usual, canEdit, required: Boolean(required) };
});
resolver.define('setSpaceUsual', async ({ payload }) => {
  if (!(await canEditPage(payload.pageId))) return { error: 'Only someone who can edit this page sets the usual approvers.' };
  const page = await readPage(payload.pageId);
  if (!page.spaceId) return { error: 'This page has no space.' };
  const usual = (payload.usual ?? []).filter((r) => r?.accountId).map((r) => ({ accountId: r.accountId, name: r.name ?? '', role: r.role ?? '' }));
  await kvs.set(spaceUsualKey(page.spaceId), usual);
  await kvs.set(usualAtKey(spaceUsualKey(page.spaceId)), new Date().toISOString());
  if (typeof payload.required === 'boolean') await kvs.set(requiredKey(page.spaceId), payload.required && usual.length > 0);
  return { usual, required: Boolean(payload.required && usual.length) };
});
// Carried over: a page editor records who approved the current version in another app, once, before any Policy history.
resolver.define('carryOver', async ({ payload }) => {
  const { pageId } = payload;
  if (!(await canEditPage(pageId))) return { error: 'Only someone who can edit this page can record where it was approved.' };
  const [page, receipts, proposals, me] = await Promise.all([readPage(pageId), readList(receiptsKey(pageId)), readList(proposalsKey(pageId)), currentUser()]);
  const approvers = (payload.approvers ?? []).filter((a) => a?.accountId).map((a) => ({ accountId: a.accountId, name: a.name ?? '', role: a.role ?? '' }));
  // The viewer's own today (sent from the browser), allowed up to a day ahead of UTC: 7am in Kuala Lumpur is yesterday in UTC.
  const tomorrowUtc = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const today = /^\d{4}-\d\d-\d\d$/.test(payload.today ?? '') && payload.today <= tomorrowUtc ? payload.today : new Date().toISOString().slice(0, 10);
  const error = carryOverError({ receipts, proposals, source: payload.source, approvers, approvedOn: payload.approvedOn, today });
  if (error) return { error };
  if (payload.version && page.version !== payload.version) return { error: `The page is now version ${page.version}, not ${payload.version}. Reload and check it before recording.` };
  if (!blocksOf(page.storage).length) return { error: 'This page has no text to carry over.' };
  const at = new Date().toISOString();
  const carried = carriedOverReceipts({ pageId, version: page.version, blocks: blocksOf(page.storage), source: payload.source, approvers, approvedOn: payload.approvedOn, link: payload.link, by: me.displayName, byId: me.accountId, at, storageSha: sha256Hex(page.storage) });
  await kvs.set(receiptsKey(pageId), carried);
  const c = carried[0]?.carriedOver ?? { from: payload.source.trim(), storageSha: sha256Hex(page.storage) };
  await record(pageId, { type: 'carried-over', version: page.version, from: c.from, approvedOn: payload.approvedOn, approvers, link: c.link ?? '', storageSha: c.storageSha, by: me.displayName, byId: me.accountId, at });
  if (!(await writeReceiptsProperty(pageId, carried))) console.warn(`carry-over ${pageId}: receipts copy on the page not written`); // app storage and the chain still hold them
  return { receipts: carried };
});
// The site default approvers: read and set only on the admin page, like the channels.
const SITE_USUAL_SAVED_KEY = 'usual:site:saved'; // { by, at }: who last saved the site list, shown on the admin page
resolver.define('siteUsualApprovers', async ({ context }) => (isAdminSurface(context) ? { usual: await readList(SITE_USUAL_KEY), saved: (await kvs.get(SITE_USUAL_SAVED_KEY)) ?? null } : { error: 'The site default approvers are set by a Confluence admin under Settings.' }));
resolver.define('setSiteUsualApprovers', async ({ payload, context }) => {
  if (!isAdminSurface(context)) return { error: 'The site default approvers are set by a Confluence admin under Settings.' };
  const usual = (payload.usual ?? []).filter((r) => r?.accountId).map((r) => ({ accountId: r.accountId, name: r.name ?? '', role: r.role ?? '' }));
  await kvs.set(SITE_USUAL_KEY, usual);
  const at = new Date().toISOString();
  await kvs.set(usualAtKey(SITE_USUAL_KEY), at);
  const saved = { by: (await currentUser()).displayName, at };
  await kvs.set(SITE_USUAL_SAVED_KEY, saved);
  return { usual, saved };
});
// A departed approver, swapped on every open, unscheduled change on the board; each page is gated by its own edit right.
resolver.define('replaceEverywhere', async ({ payload }) => {
  const to = { accountId: payload.to?.accountId, name: payload.to?.name ?? '' };
  if (!to.accountId || !payload.fromId) return { error: 'Pick a person first.' };
  const results = await queryAll('proposals:');
  const pages = results.map(({ key, value }) => ({ pageId: key.slice('proposals:'.length), proposals: Array.isArray(value) ? value : [] }));
  const touched = pages.filter((pg) => pg.proposals.some((p) => p.reviewers.some((r) => r.accountId === payload.fromId)));
  const editable = new Set((await Promise.all(touched.map(async (pg) => ((await canEditPage(pg.pageId)) ? pg.pageId : null)))).filter(Boolean));
  const { pages: next, replaced, skipped } = replaceEverywhere(pages, payload.fromId, to, (id) => editable.has(id));
  for (const pg of next) if (replaced.some((r) => r.pageId === pg.pageId)) await writeProposals(pg.pageId, pages.find((x) => x.pageId === pg.pageId).proposals, pg.proposals);
  // The usual lists follow, so the next change does not bring the person back: a page's list where the caller edits
  // that page, a space's where they edit a page in it. The site default and its "saved" record are the admin page's.
  const lists = (await queryAll('usual:')).filter(({ key, value }) => key !== SITE_USUAL_KEY && Array.isArray(value) && value.some((r) => r.accountId === payload.fromId));
  const spaceOfList = (key) => (key.startsWith('usual:space:') ? key.slice('usual:space:'.length) : null);
  const pageOfList = (key) => (spaceOfList(key) ? null : key.slice('usual:'.length));
  for (const { key } of lists) { const id = pageOfList(key); if (id && !editable.has(id) && (await canEditPage(id))) editable.add(id); }
  const spaceOfPage = new Map(await Promise.all([...new Set([...editable, ...pages.map((pg) => pg.pageId)])].map(async (id) => [id, await readPage(id).then((pg) => pg.spaceId, () => null)])));
  const editableSpaces = new Set([...editable].map((id) => spaceOfPage.get(id)).filter(Boolean));
  // A space whose list names the person but none of whose pages came up yet: one page the caller can edit is enough.
  for (const space of new Set(lists.map(({ key }) => spaceOfList(key)).filter((s) => s && !editableSpaces.has(s)))) {
    for (const [id, sp] of spaceOfPage) if (sp === space && (await canEditPage(id))) { editableSpaces.add(space); break; }
  }
  let listsSwapped = 0;
  for (const { key, value } of lists) {
    const allowed = pageOfList(key) ? editable.has(pageOfList(key)) : editableSpaces.has(spaceOfList(key));
    if (allowed) { await kvs.set(key, swapInList(value, payload.fromId, to)); listsSwapped++; }
  }
  const siteKept = (await readList(SITE_USUAL_KEY)).some((r) => r.accountId === payload.fromId) ? 1 : 0; // only Settings changes the site default
  const listsKept = lists.length - listsSwapped + siteKept;
  const me = replaced.length ? await currentUser() : null;
  for (const r of replaced) await record(r.pageId, { type: 'approver replaced', proposalId: r.proposalId, revision: r.revision, role: r.role || null, from: r.from, fromId: payload.fromId, to: to.name, toId: to.accountId, by: me.displayName, byId: me.accountId });
  for (const r of replaced) await postComment(r.pageId, `<p>${mention(to.accountId)} you are now the ${encode(r.role || 'approver')} on “${encode(r.title)}” · please review it${linkTo(await boardLink(r.pageId, r.proposalId), 'Open the change')}</p>`);
  return { replaced: replaced.length, skipped, authors: [...new Set(replaced.map((r) => r.author))], listsSwapped, listsKept };
});

// "Still correct" against a Jira decision newer than the version in force: kept per version, so the next publish resets it.
resolver.define('decisionStillCorrect', async ({ payload }) => {
  if (!(await canEditPage(payload.pageId))) return { error: 'Only someone who can edit this page confirms it against Jira.' };
  const [me, page] = await Promise.all([currentUser(), readPage(payload.pageId)]);
  const check = { version: page.version, at: new Date().toISOString(), by: me.displayName, byId: me.accountId };
  await kvs.set(decisionCheckKey(payload.pageId), check);
  return { decisionCheck: check };
});
// A review cycle: every N months the page's approvers confirm its wording still holds. Editors set it; 0 clears it.
resolver.define('reviewCycle', async ({ payload }) => {
  if (!(await canEditPage(payload.pageId))) return { error: 'Only someone who can edit this page sets the review cycle.' };
  const months = Number(payload.months) || 0;
  if (!months) { await kvs.delete(cycleKey(payload.pageId)); return { cycle: null }; }
  const me = await currentUser();
  const at = new Date().toISOString();
  const cycle = { months, next: addMonths(at.slice(0, 10), months), by: me.displayName, byId: me.accountId, at };
  await kvs.set(cycleKey(payload.pageId), cycle);
  const pages = await readList(CYCLE_PAGES); if (!pages.includes(payload.pageId)) await kvs.set(CYCLE_PAGES, [...pages, payload.pageId]);
  return { cycle };
});
// One approver's "Still correct" on the open periodic review; the last one closes it into a review receipt.
resolver.define('confirmReview', async ({ payload }) => {
  const [open, me] = await Promise.all([kvs.get(periodicKey(payload.pageId)), currentUser()]);
  if (!open || open.closedAt) return { error: 'No periodic review is open on this page.' };
  let next;
  try { next = confirmPeriodic(open, { accountId: me.accountId, name: me.displayName }, new Date().toISOString()); } catch (e) { return { error: e.message }; }
  if (next.closedAt) { await kvs.set(reviewsKey(payload.pageId), [...(await readList(reviewsKey(payload.pageId))), next]); await kvs.delete(periodicKey(payload.pageId)); }
  else await kvs.set(periodicKey(payload.pageId), next);
  return { periodic: next.closedAt ? null : next, closed: Boolean(next.closedAt) };
});
// The hourly job opens a periodic review when a page's cycle comes due: required approvers if the space has them,
// otherwise the page's usual approvers. One page comment mentions them. Nothing about the wording is proposed.
export async function startReviews(deadline = Date.now() + JOB_BUDGET_MS) {
  await eachResumable('reviews', await readList(CYCLE_PAGES), deadline, async (pageId) => {
    {
      const cycle = await kvs.get(cycleKey(pageId));
      if (!periodicDue(cycle, today()) || (await kvs.get(periodicKey(pageId)))) return;
      const page = await readPage(pageId, api.asApp());
      const required = page.spaceId && (await kvs.get(requiredKey(page.spaceId))) ? await readList(spaceUsualKey(page.spaceId)) : [];
      const reviewers = required.length ? required : await readList(usualKey(pageId));
      await kvs.set(cycleKey(pageId), { ...cycle, next: addMonths(cycle.next, cycle.months) });
      if (!reviewers.length) return;
      await kvs.set(periodicKey(pageId), newPeriodicReview({ pageId, version: page.version, reviewers, at: new Date().toISOString() }));
      await postComment(pageId, `<p>${reviewers.map((r) => mention(r.accountId)).join(' ')} periodic review of “${encode(page.title)}” version ${page.version} · press “Still correct” on the board if it still holds${linkTo(await boardLink(pageId), 'Open the board')}</p>`, api.asApp());
    }
  });
}

// One nudge, by hand, from the report: the pending approvers are mentioned on the page; once a day per change.
resolver.define('remind', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  if (!isOpen(p) || p.held || p.scheduled) return { error: 'This change is not waiting on anyone.' };
  if (p.remindedAt && Date.now() - Date.parse(p.remindedAt) < DAY) return { error: 'Reminded today already.' };
  const me = await currentUser();
  // The space owner chasing late approvers is on the page's editors, not on the change.
  if (p.authorId !== me.accountId && !reviewerFor(p, me.accountId, await standingFor(p.reviewers)) && !(await canEditPage(p.pageId))) return { error: 'Only the proposer, an approver or a page editor sends a reminder for this change.' };
  const page = await readPage(p.pageId);
  const next = await remindProposal(p, page, api.asUser());
  if (next.remindedAt === p.remindedAt) return { error: 'The reminder comment could not be posted on the page. Try again in a minute.' };
  // With an objection standing, the proposer is the one reminded.
  const { pending, objected } = reviewState(p);
  return { proposal: next, reminded: objected.length && p.authorId && p.authorId !== 'rovo' ? [p.author] : pending.map((r) => r.name) };
}));
// With an objection standing the ball is with the proposer, so they are the one reminded. Otherwise each pending
// approver hears how many sentences are left for them: the ticks they already gave were kept.
async function remindProposal(p, page, client) {
  const { pending, objected } = reviewState(p);
  const at = new Date().toISOString();
  const days = sentDays(p, at); // the same count as the report's Days column
  const link = linkTo(await boardLink(p.pageId, p.id), 'Open the change');
  if (objected.length && p.authorId && p.authorId !== 'rovo') {
    const posted = await postComment(p.pageId, `<p>${mention(p.authorId)} “${encode(p.title)}” · objection from ${encode(names(objected))} · ${days} days · your move${link}</p>`, client);
    if (!posted) return reminderFailed(p);
    await notify(`${await slackPage(p, page.title)} · “${p.title}” · reminder sent to ${p.author} · objection from ${names(objected)} · ${days} days`);
    return remembered(p, { at, to: p.author, days, commentId: typeof posted === 'string' ? posted : null });
  }
  const standing = await standingFor(pending);
  const parts = pending.map((r) => { const left = reviewProgress(p, r.accountId).unreviewed; return `${mention(standing[r.accountId]?.accountId ?? r.accountId)} ${left} sentence${left === 1 ? '' : 's'} left for you`; });
  const posted = await postComment(p.pageId, `<p>“${encode(p.title)}” on “${encode(page.title)}” · ${days} days · ${parts.join(' · ')}${link}</p>`, client);
  if (!posted) return reminderFailed(p);
  await notify(`${await slackPage(p, page.title)} · “${p.title}” · reminder sent to ${names(pending)} · waiting ${days} days`);
  return remembered(p, { at, to: names(pending), days, commentId: typeof posted === 'string' ? posted : null });
}
// Every reminder that landed goes on the page's audit chain and stays on the change (newest 20), so the evidence pack
// can show each chase with the comment it posted, not only the last one.
const REMINDERS_KEPT = 20;
async function remembered(p, reminder) {
  await record(p.pageId, { type: 'reminded', proposalId: p.id, revision: p.revision, to: reminder.to, days: reminder.days, commentId: reminder.commentId, by: 'Policy Approvals', at: reminder.at });
  return { ...p, remindedAt: reminder.at, remindedCommentId: reminder.commentId, reminders: [reminder, ...(p.reminders ?? [])].slice(0, REMINDERS_KEPT) };
}
// The comment did not land: not marked reminded, so the next hourly run tries again; the failure is kept on the
// change so the report says the chase is failing instead of looking silent.
function reminderFailed(p) {
  console.warn('reminder comment failed', p.pageId, p.id);
  return { ...p, reminderFailedAt: new Date().toISOString() };
}

// The hourly trigger: every scheduled merge whose effective date has arrived is written by the app, with the same
// checks a person's merge gets. A page that moved in the meantime stops the publish and says so on the proposal.
// Must read reminders: three days before the due date and on the day, one page comment mentioning whoever has not
// read the version in force, plus one channel line. Once per page per due date per stage.
const DAY = 24 * 60 * 60 * 1000;
// The hourly trigger has 900 s (manifest timeoutSeconds); each job stops a minute early and leaves a cursor, so a big
// site is worked through over several hours instead of being cut off mid-write.
const JOB_BUDGET_MS = 840 * 1000;
async function eachResumable(job, ids, deadline, fn) {
  const key = `job:${job}:after`;
  const after = await kvs.get(key);
  const start = after ? ids.indexOf(after) + 1 : 0; // a page gone from the list restarts the pass from the top
  for (let k = start; k < ids.length; k++) {
    if (Date.now() > deadline) { if (k > 0) await kvs.set(key, ids[k - 1]); return false; }
    try { await fn(ids[k]); } catch { /* one page failing must not stop the others */ }
  }
  await kvs.delete(key);
  return true;
}
export async function remindAudiences(deadline = Date.now() + JOB_BUDGET_MS) {
  await eachResumable('audiences', await readList(AUDIENCE_PAGES), deadline, async (pageId) => {
    {
      const [review, audience, acks] = await Promise.all([kvs.get(reviewKey(pageId)), readList(audienceKey(pageId)), kvs.get(acksKey(pageId))]);
      const groupList = await readList(groupsKey(pageId));
      if (!review?.dueDate || (!audience.length && !groupList.length)) return;
      // Groups are read as they are now: on the day after the due date, that is the population the auditor tests against.
      const groups = groupList.length ? await groupsWithMembers(pageId, api.asApp()) : [];
      const everyone = effectiveAudience(audience, groups);
      // Once the due date is over (UTC), the list and each verdict as of that day are written once; a later edit never touches it.
      if (today() > review.dueDate && !(await kvs.get(snapshotKey(pageId, review.dueDate)))) {
        // The version in force when the due date ended, not when the job ran: a publish after midnight does not count.
        const versions = await pageVersions(pageId, api.asApp()).catch(() => []);
        const version = versionInForceAt(versions, review.dueDate) ?? (await readPage(pageId, api.asApp())).version;
        const snap = mustReadSnapshot({ audience: everyone, acks: acks ?? {}, version, dueDate: review.dueDate, takenAt: new Date().toISOString(), groups });
        await kvs.set(snapshotKey(pageId, review.dueDate), snap);
        await record(pageId, { type: 'must read at due date', dueDate: review.dueDate, version, people: snap.people.map((x) => [x.accountId, x.state]), groups: snap.groups });
      }
      await postDueResults(pageId, review);
      const daysLeft = Math.ceil((Date.parse(review.dueDate) - Date.now()) / DAY);
      // A week past the date, one more mention, and the person who set the date hears it too.
      const stage = daysLeft <= -7 ? 'overdue' : daysLeft <= 0 ? 'due' : daysLeft <= 3 ? 'soon' : null;
      if (!stage) return;
      const stageKey = `reminded:${pageId}:${review.dueDate}:${stage}`;
      if (await kvs.get(stageKey)) return;
      const page = await readPage(pageId, api.asApp());
      // "Soon" skips anyone the publish comment reached in the last 3 days: they were just told, with the same ask.
      const told = stage === 'soon' ? await kvs.get(readersToldKey(pageId)) : null;
      const fresh = told && told.version === page.version && Date.now() - Date.parse(told.at) < 3 * DAY ? new Set(told.ids) : new Set();
      const unread = everyone.filter((p) => acks?.[p.accountId]?.version !== page.version && !fresh.has(p.accountId));
      if (!unread.length) { await kvs.set(stageKey, true); return; }
      const dueText = stage === 'due' ? 'today' : stage === 'overdue' ? `overdue since ${review.dueDate}` : review.dueDate;
      const owner = stage === 'overdue' && review.byId ? ` ${mention(review.byId)}` : '';
      await postComment(pageId, `<p>${unread.map((p) => mention(p.accountId)).join(' ')}${owner} “${encode(page.title)}” version ${page.version} · ${stage === 'overdue' ? `${unread.length} still to read · overdue` : `read by ${dueText}`} · press “I've read version ${page.version}” on this page</p>`, api.asApp());
      await notify(`${await siteLink(`/wiki/pages/viewpage.action?pageId=${pageId}`, page.title)} · must read ${stage === 'overdue' ? 'is overdue' : `is due ${dueText}`} · still to read: ${unread.map((p) => p.name).join(', ')}`);
      await kvs.set(stageKey, true);
    }
  });
}

// After the due date the result goes where people work: one comment to whoever set the date, one channel line. Once each.
async function postDueResults(pageId, review) {
  const snapshot = await kvs.get(snapshotKey(pageId, review.dueDate));
  if (!snapshot || Date.now() - Date.parse(snapshot.takenAt) > 7 * DAY) return; // a result frozen long ago is on the board, not news
  const sent = `posted:${pageId}:mustread-results:${review.dueDate}`;
  if ((await kvs.get(sent)) && (!review.byId || (await kvs.get(`delivered:${pageId}:mustread-results:${review.dueDate}`)))) return;
  const page = await readPage(pageId, api.asApp());
  const [r] = dueDateResults([{ pageId, pageTitle: page.title, snapshot }]);
  const line = `Must read for version ${r.version} of “${r.pageTitle}” closed ${r.dueDate}: ${r.onTime} of ${r.total} read on time${r.notRead.length ? ` · not read: ${r.notRead.join(', ')}` : ''}`;
  if (review.byId) await deliverOnce(`${pageId}:mustread-results:${review.dueDate}`, pageId, `<p>${mention(review.byId)} ${encode(line)}</p>`, api.asApp());
  if (await claim(sent)) await notify(withHead(line, await siteLink(`/wiki/pages/viewpage.action?pageId=${pageId}`, page.title)));
}
// True the first time a key is claimed, false after: a channel line that must go out once.
async function claim(key) { try { await kvs.set(key, new Date().toISOString(), { keyPolicy: 'FAIL_IF_EXISTS' }); return true; } catch { return false; } }

// Late approvers: a change waiting seven days gets one page mention of whoever has not answered, then one a week.
export async function remindApprovers(deadline = Date.now() + JOB_BUDGET_MS) {
  const lists = new Map((await queryAll('proposals:')).map(({ key, value }) => [key.slice('proposals:'.length), value]));
  await eachResumable('approvers', [...lists.keys()], deadline, async (pageId) => {
    const value = lists.get(pageId);
    const proposals = Array.isArray(value) ? value : [];
    const now = new Date().toISOString();
    const due = proposals.filter((p) => reminderDue(p, now));
    if (!due.length) return;
    try {
      const page = await readPage(pageId, api.asApp());
      const next = [];
      for (const p of proposals) next.push(due.includes(p) ? await remindProposal(p, page, api.asApp()) : p);
      const posted = next.filter((p, i) => due.includes(proposals[i]) && p.remindedAt !== proposals[i].remindedAt).length;
      console.log(`reminders on page ${pageId}: ${due.length} due, ${posted} posted, ${due.length - posted} failed`); // the chase leaves a trace either way
      await writeProposals(pageId, proposals, next);
    } catch (err) { console.warn('remindApprovers failed', pageId, err?.message); } // one page failing must not stop the others
  });
}

export async function publishDue() {
  const deadline = Date.now() + JOB_BUDGET_MS;
  // Publishing comes first: a reminder must never starve a change due today.
  await publishScheduled(deadline);
  await startReviews(deadline);
  await remindAudiences(deadline);
  await remindApprovers(deadline);
  await saveEvidencePacks(deadline);
}

// Each quarter, once per space: the quarter's evidence pack saved as a page in the space, so an auditor is given one
// page to read instead of waiting for someone to download a file. A space with nothing in the quarter gets no page.
// A failed save is retried once a day, not every hour.
const packKey = (spaceId, label) => `evidencePack:${spaceId}:${label}`;
export async function saveEvidencePacks(deadline = Date.now() + JOB_BUDGET_MS, now = new Date().toISOString()) {
  const quarter = previousQuarter(now);
  const pass = `evidencePack:pass:${quarter.label}`; // every space handled this quarter: the hourly job stops reading pages
  if (await kvs.get(pass)) return;
  let complete = true;
  const ids = [...new Set([...(await queryAll('proposals:')).map(({ key }) => key.slice('proposals:'.length)), ...(await readList(AUDIENCE_PAGES))])];
  const bySpace = new Map();
  for (const pageId of ids) {
    const page = await readPage(pageId, api.asApp()).catch(() => null);
    if (page?.spaceId) bySpace.set(page.spaceId, [...(bySpace.get(page.spaceId) ?? []), page]);
  }
  for (const [spaceId, pages] of bySpace) {
    if (Date.now() > deadline) return;
    const done = await kvs.get(packKey(spaceId, quarter.label));
    if (done?.error) complete = false;
    if (done && (!done.error || Date.parse(now) - Date.parse(done.at) < DAY)) continue;
    const { open, restricted } = await openPages(pages);
    const pack = evidencePack({ quarter, generatedAt: now, pages: await Promise.all(open.map(packPage)), restricted });
    if (!pack.rows.length) continue;
    const res = await api.asApp().requestConfluence(route`/wiki/api/v2/pages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spaceId, status: 'current', title: `Evidence pack ${quarter.label} · Policy Approvals`, body: { representation: 'storage', value: packStorage(pack) } }) });
    const saved = res.ok ? { pageId: String((await res.json()).id), sha: pack.sha, at: now } : { error: `Confluence ${res.status} saving the pack`, at: now };
    if (!res.ok) { complete = false; console.warn(`evidence pack ${spaceId} ${quarter.label}: ${saved.error}`); }
    await kvs.set(packKey(spaceId, quarter.label), saved);
  }
  if (complete) await kvs.set(pass, now);
}
// On demand, this quarter so far for the page's space: the scheduled pack waits for the quarter to end.
export async function savePackSoFar(pageId, now = new Date().toISOString(), savedBy = null) {
  const quarter = quarterSoFar(now);
  const here = await readPage(pageId, api.asApp());
  const ids = [...new Set([...(await queryAll('proposals:')).map(({ key }) => key.slice('proposals:'.length)), ...(await readList(AUDIENCE_PAGES))])];
  const pages = (await Promise.all(ids.map((id) => readPage(id, api.asApp()).catch(() => null)))).filter((pg) => pg?.spaceId === here.spaceId);
  const { open, restricted } = await openPages(pages);
  const pack = evidencePack({ quarter, generatedAt: now, pages: await Promise.all(open.map(packPage)), savedBy, restricted });
  if (!pack.rows.length) return { error: `Nothing recorded in ${quarter.label} yet.` };
  const res = await api.asApp().requestConfluence(route`/wiki/api/v2/pages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spaceId: here.spaceId, status: 'current', title: `Evidence pack ${quarter.label} · Policy Approvals`, body: { representation: 'storage', value: packStorage(pack) } }) });
  if (!res.ok) return { error: res.status === 400 ? `A pack for ${quarter.label} is already saved in this space.` : `Confluence ${res.status} saving the pack.` };
  return { pageId: String((await res.json()).id), label: quarter.label, rows: pack.rows.length };
}
resolver.define('savePackSoFar', async ({ payload }) => {
  if (!(await canEditPage(payload.pageId))) return { error: 'Only someone who can edit this page saves its evidence pack.' };
  const me = await currentUser();
  return savePackSoFar(payload.pageId, new Date().toISOString(), me.displayName);
});
// The pack is saved as a page everyone in the space reads, so a page with a read restriction, on itself or on a page
// above it, is left out. A restriction that cannot be read counts as one.
async function readRestricted(pageId, client) {
  try {
    const res = await client.requestConfluence(route`/wiki/rest/api/content/${pageId}/restriction/byOperation/read`);
    if (!res.ok) return true;
    const { restrictions = {} } = await res.json();
    return Boolean(restrictions.user?.results?.length || restrictions.group?.results?.length);
  } catch { return true; }
}
async function openToSpace(page, client, seen) {
  for (let pg = page, depth = 0; depth < 25; depth++) {
    if (!seen.has(pg.id)) seen.set(pg.id, readRestricted(pg.id, client));
    if (await seen.get(pg.id)) return false;
    if (!pg.parentId || pg.parentType !== 'page') return true;
    pg = await readPage(pg.parentId, client).catch(() => null);
    if (!pg) return false;
  }
  return true;
}
async function openPages(pages, client = api.asApp()) {
  const seen = new Map(); // one restriction read per page, shared by siblings walking up to the same parent
  const open = [];
  for (const pg of pages) if (await openToSpace(pg, client, seen)) open.push(pg);
  return { open, restricted: pages.length - open.length };
}
// What one page contributes to the pack: everything the app stored for it, its outside versions and its chain check.
async function packPage(page) {
  const pageId = page.id;
  const [receipts, proposals, audienceLog, controlId, snapshots, chain, versions] = await Promise.all([readList(receiptsKey(pageId)), readList(proposalsKey(pageId)), readList(audienceLogKey(pageId)), kvs.get(controlKey(pageId)), queryAll(`mustReadSnapshot:${pageId}:`).then((r) => r.map((x) => x.value)), chainState(pageId).catch(() => null), pageVersions(pageId, api.asApp()).catch(() => [])]);
  const outside = outsideVersions(versions, receipts, proposals);
  const people = new Map(await Promise.all([...new Set(outside.map((v) => v.byId))].map(async (id) => [id, await displayName(id, api.asApp())]))); // one lookup per author, as the integrity check does
  return { title: page.title, controlId, receipts, proposals: proposals.filter((p) => !p.held), snapshots, audienceLog, outside: outside.map((v) => ({ ...v, by: people.get(v.byId) })), chain };
}
// A scheduled publish that stopped: the person who scheduled it is mentioned on the page, and the channel gets the page link.
// Each half is best effort, since the page may be the thing that can't be reached.
async function tellNotRun(p, error, title = p.title) {
  await postComment(p.pageId, `<p>${mention(p.scheduled.byId)} the scheduled publish of “${encode(p.title)}” did not run: ${encode(error)}</p>`, api.asApp()).catch(() => {});
  await (async () => notify(`${await slackPage(p, title)} · the scheduled publish of “${p.title}” did not run: ${error}`))().catch(() => {});
}
async function publishScheduled(deadline) {
  const queue = await readList(SCHEDULED);
  console.log(`publishDue: ${queue.length} scheduled`);   // the hourly tick leaves a line in the logs, due or not
  const remaining = [];
  // One page at a time, in queue order, with the page re-read before each write: the second due item on a page is
  // carried onto the version the first one just wrote, not refused for it.
  for (const pageId of new Set(queue.map((q) => q.pageId))) {
    // Out of time: this page's entries wait for the next hour, untouched.
    if (Date.now() > deadline) { remaining.push(...queue.filter((q) => q.pageId === pageId)); continue; }
    const listed = new Set(queue.filter((q) => q.pageId === pageId).map((q) => q.proposalId));
    const proposals = await readList(proposalsKey(pageId));
    const base = structuredClone(proposals);
    const due = queueFor(proposals).filter(({ proposalId }) => listed.has(proposalId));
    // From change k on, everything on this page waits for the next hour: later changes never publish ahead of it.
    const waitFrom = (k) => remaining.push(...due.slice(k).map(({ proposalId }) => ({ pageId, proposalId })));
    for (let k = 0; k < due.length; k += 1) {
      const { proposalId } = due[k];
      const i = proposals.findIndex((p) => p.id === proposalId);
      const stored = proposals[i];
      // Confluence busy or the page moved mid-write: retried hourly for a day, then stopped with a message.
      const retryLater = async (reason) => {
        const since = stored.scheduled.retryingSince ?? new Date().toISOString();
        if (Date.now() - Date.parse(since) < DAY) {
          proposals[i] = { ...stored, scheduled: { ...stored.scheduled, retryingSince: since } };
          await writeProposals(pageId, base, proposals);
          waitFrom(k);
          return;
        }
        const error = `Confluence kept refusing for a day (${reason}); publish it by hand or schedule it again`;
        await tellNotRun(stored, error);
        proposals[i] = { ...stored, scheduled: { ...stored.scheduled, error } };
        await writeProposals(pageId, base, proposals);
        waitFrom(k + 1);
      };
      try {
        if (stored.scheduled.at > today(stored.scheduled.tzOffsetMinutes ?? 0)) { waitFrom(k); break; }
        let page;
        try { page = await readPage(pageId, api.asApp()); } catch (e) {
          if (!noAccess(e)) { await retryLater(e.message); break; }
          // The app can no longer see the page (trashed or restricted): stop this change and say so where it still can.
          const error = `the app can no longer read the page (Confluence ${e.status})`;
          await tellNotRun(stored, error);
          proposals[i] = { ...stored, scheduled: { ...stored.scheduled, error } };
          await writeProposals(pageId, base, proposals);
          continue;
        }
        // The app writes as itself on the date, so the person it publishes for must still be able to edit the page.
        const canEdit = await accountCan(pageId, stored.scheduled.byId, 'update');
        if (canEdit === null) { await retryLater('Confluence did not answer the edit-permission check'); break; }
        if (!canEdit) {
          const error = `${stored.scheduled.by} can no longer edit this page, so it was not published on their behalf`;
          await tellNotRun(stored, error, page.title);
          proposals[i] = { ...stored, scheduled: { ...stored.scheduled, error } };
          await writeProposals(pageId, base, proposals);
          continue;
        }
        const { proposal: p, conflicts } = (await writtenVersion(stored, page, api.asApp())) ? { proposal: stored, conflicts: [] } : rebaseClean(stored, page);
        const result = conflicts.length
          ? { error: conflictError(conflicts) ?? `The page moved to version ${page.version} before the effective date and ${conflicts.length} sentence${conflicts.length === 1 ? '' : 's'} this change edits ${conflicts.length === 1 ? 'is' : 'are'} no longer on it; reword it and approve again.` }
          : await writeMerge(p, page, { displayName: `${p.scheduled.by} (on the effective date)`, accountId: p.scheduled.byId }, api.asApp());
        if (result.retry) { await retryLater(result.error); break; }
        if (result.error) await tellNotRun(p, result.error, page.title);
        proposals[i] = result.error ? { ...stored, scheduled: { ...stored.scheduled, error: result.error } } : result.proposal;
        await writeProposals(pageId, base, proposals);
      } catch (e) {
        // Anything unexpected: this page waits for the next hour (a day at most), and the other pages still publish now.
        console.warn(`publishDue ${pageId}/${proposalId}: ${e.message}`);
        await retryLater(e.message).catch(() => waitFrom(k));
        break;
      }
    }
  }
  // Re-read before writing: a change scheduled or cancelled while this run worked keeps that state.
  const entry = (q) => `${q.pageId}|${q.proposalId}`;
  const seen = new Set(queue.map(entry));
  const waiting = new Set(remaining.map(entry));
  const now = await readList(SCHEDULED);
  await kvs.set(SCHEDULED, now.filter((q) => !seen.has(entry(q)) || waiting.has(entry(q))));
}

// Rebase: a stale proposal re-reads the page. Sentences still present carry over with the revision and every approval
// intact; a missing one is reported, and the author rewords from the draft (which is the step that bumps the revision).
// The proposer answers a clash: drop the sentence (a new revision, approvals cleared by the reword) or keep it.
resolver.define('resolveClash', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p, proposals) => {
  const me = await currentUser();
  if (p.authorId !== me.accountId) return { error: 'Only the proposer can answer a conflict on this change.' };
  if (!['drop', 'keep'].includes(payload.action)) return { error: 'Unknown answer.' };
  const next = resolveClash(p, payload.otherId, payload.action, new Date().toISOString());
  if (payload.action === 'drop' && !next.changes.length) return { error: 'That is the only sentence in this change; withdraw it instead.' };
  const list = payload.action === 'drop' ? withClashes(proposals.map((x) => (x.id === p.id ? next : x)), p.id) : null;
  return { proposal: list ? list.find((x) => x.id === p.id) : next, ...(list ? { proposals: list } : {}) };
}));

// One verdict on one sentence: Looks right, Not this, Suggest wording, Ask, or clear. The no, the suggestion and the
// question are mirrored as a page comment that mentions the proposer; a tick and a clear are silent. A verdict changed
// after approving takes the approval back, and the channel hears that.
resolver.define('review', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const me = await currentUser();
  const found = reviewerFor(p, me.accountId, await standingFor(p.reviewers));
  const reviewer = found?.reviewer;
  if (!reviewer) return { error: 'Only a named approver can review this change.' };
  if (delegateSelfApproval(p, me.accountId, found)) return { error: 'You proposed this change, so you cannot review it for the person you stand in for. They review it themselves.' };
  if (!isOpen(p) || p.held || p.scheduled) return { error: 'This change is not under review.' };
  if (staleScreen(p, payload)) return { error: WORDING_CHANGED };
  const index = Number(payload.index);
  let next;
  try { next = review(p, reviewer, index, { verdict: payload.verdict, reason: (payload.reason ?? '').trim(), wording: (payload.wording ?? '').trim() }, new Date().toISOString()); }
  catch (e) { return { error: e.message }; }
  // A question asks the proposer to act, so it is always a comment; a no or a wording is on the record and in the objection.
  if (['no', 'wording', 'ask'].includes(payload.verdict) && p.authorId && p.authorId !== 'rovo') {
    const said = payload.verdict === 'no' ? `not this${payload.reason ? `: ${encode(payload.reason)}` : ''}` : payload.verdict === 'wording' ? `suggests “${encode(payload.wording ?? '')}”` : `asks: ${encode(payload.reason ?? '')}`;
    await (payload.verdict === 'ask' ? postComment : postEvent)(p.pageId, `<p>${mention(p.authorId)} ${encode(reviewer.role || reviewer.name)} (${encode(reviewer.name)}) on sentence ${index + 1} of “${encode(p.title)}” · ${said}</p>`);
  }
  const revoked = p.approvals[reviewer.accountId]?.revision === p.revision && !next.approvals[reviewer.accountId];
  if (revoked) await notify(`${await slackPage(p, (await readPage(p.pageId)).title)} · “${p.title}” · ${names([reviewer])} took back their approval · waiting on ${names(reviewState(next).pending)}`);
  return { proposal: next, revoked };
}));

// Anyone reading the page can ask about a published sentence: one page comment, mentioning its proposer when known.
resolver.define('askSentence', async ({ payload }) => {
  const { pageId } = payload;
  const text = String(payload.text ?? '').trim();
  const question = String(payload.question ?? '').trim();
  if (!text || !question) return { error: 'Type the question first.' };
  if (question.length > 500) return { error: 'Keep the question under 500 characters.' };
  const [me, proposals, receipts] = await Promise.all([currentUser(), readList(proposalsKey(pageId)), readList(receiptsKey(pageId))]);
  const receipt = blame(receipts, text);
  // A proposed sentence has no receipt yet; its question goes to that change's proposer.
  const authorId = payload.proposalId ? proposals.find((p) => p.id === payload.proposalId)?.authorId : receipt ? proposals.find((p) => p.id === receipt.proposalId)?.authorId : null;
  const to = authorId && authorId !== 'rovo' && authorId !== me.accountId ? `${mention(authorId)} ` : '';
  const posted = await postComment(pageId, `<p>${to}${encode(me.displayName)} asks about “${encode(text)}”${receipt ? ` (version ${receipt.version})` : ''}: ${encode(question)}</p>`);
  return posted ? { posted: true } : { error: 'The comment did not post · ask on the page instead.' };
});

// "I read this sentence": one tick per person per changed sentence, so a new wording has its own readers, not the page's.
resolver.define('ackSentence', async ({ payload }) => {
  const { pageId, receiptId } = payload;
  try { await readPage(pageId); } catch (e) { return { error: unreadableMessage(e) }; }
  const [me, receipts] = await Promise.all([currentUser(), readList(receiptsKey(pageId))]);
  if (!receipts.some((r) => r.id === receiptId)) return { error: 'That sentence has no receipt on this page.' };
  const mine = { name: me.displayName, at: new Date().toISOString() };
  const tick = (acks) => ({ ...acks, [receiptId]: { ...(acks[receiptId] ?? {}), [me.accountId]: mine } });
  await updateShared(sentenceAcksKey(pageId), tick, (acks) => acks[receiptId]?.[me.accountId]?.at === mine.at);
  return { sentenceAcks: { [receiptId]: { [me.accountId]: mine } } }; // only the caller's tick: other readers are not this call's to list
});

resolver.define('rebase', async ({ payload }) => update(payload.pageId, payload.proposalId, async (p) => {
  const page = await readPage(p.pageId);
  const { proposal, conflicts } = rebaseClean(p, page);
  if (conflicts.length) return { error: `${conflicts.length} sentence${conflicts.length === 1 ? '' : 's'} changed under this change; edit ${conflicts.length === 1 ? 'it' : 'them'}, then reword from your edits.`, conflicts };
  return { proposal };
}));

// The judges' path: one click makes a real sample page and walks it through the app for real, so every screen has
// something on it. A first change is approved by the person seeding (the sole approver) and published, which writes a
// genuine receipt; then one change waits for review, one is approved and scheduled, and a Must read list is set.
// The stored sample while its page still exists; a deleted or trashed page clears it so the next press makes a new one.
async function existingSamplePage() {
  const stored = await kvs.get(SAMPLE_PAGE_KEY);
  if (!stored?.pageId) return null;
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${stored.pageId}`);
  const page = res.ok ? await res.json() : null;
  if (res.status === 404 || page?.status === 'trashed') { await kvs.delete(SAMPLE_PAGE_KEY); return null; }
  return page?.title ? { ...stored, title: page.title } : stored; // 403 or a busy Confluence: still there, keep it
}
resolver.define('samplePage', async () => ({ sample: await existingSamplePage() }));
resolver.define('seedSample', async ({ payload }) => {
  const existing = await existingSamplePage();
  if (existing) return { ...existing, id: existing.pageId, existing: true };
  const me = await currentUser();
  const sampleTitle = `${SAMPLE_PAGE.title} (sample ${new Date().toISOString().slice(0, 16).replace('T', ' ')})`; // minutes too: Confluence refuses a second page with the same title in a space
  const create = async (spaceId) => api.asUser().requestConfluence(route`/wiki/api/v2/pages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spaceId, status: 'current', title: sampleTitle, body: { representation: 'storage', value: SAMPLE_PAGE.storage.replace('on working days, 9am to 6pm', 'on weekdays, 9am to 5pm') } }) });
  let res = payload?.spaceId ? await create(payload.spaceId) : null;
  if (!res?.ok) {
    // No space named: the spaces of pages this person recently changed, first one they can add a page to (no space scope needed).
    const recent = await api.asUser().requestConfluence(route`/wiki/api/v2/pages?limit=25&sort=-modified-date`);
    const spaceIds = [...new Set((recent.ok ? (await recent.json()).results ?? [] : []).map((pg) => pg.spaceId).filter(Boolean))];
    for (const id of spaceIds) { res = await create(id); if (res.ok) break; }
  }
  if (!res?.ok) return { error: `Confluence ${res?.status ?? ''} creating the sample page · you need a space you can add pages to` };
  const created = await res.json();
  const pageId = String(created.id);
  const meReviewer = (role) => [{ accountId: me.accountId, name: me.displayName, role }];
  const at = new Date().toISOString();
  const later = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  // 1. A first change, approved and published now: a real version 2 and a real receipt.
  let first = newProposal({ id: newProposalId(pageId, 0), pageId, baseVersion: 1, title: 'Support until 6pm on working days', author: me.displayName, authorId: me.accountId, changes: [{ oldText: 'Support is available on weekdays, 9am to 5pm.', newText: 'Support is available on working days, 9am to 6pm.' }], reviewers: meReviewer('Owner'), effectiveDate: null, reason: 'Clients asked for help after 5pm.', at });
  first = review(first, first.reviewers[0], 0, { verdict: 'ok' }, at);
  first = approve(first, first.reviewers[0], at);
  await writeProposals(pageId, [], [first]);
  const merged = await writeMerge(first, await readPage(pageId), me, api.asUser());
  if (merged.error) return { error: merged.error };
  // 2. Waiting for review, and 3. approved, effective on publish: pressing Publish writes version 3 now.
  const open = newProposal({ id: newProposalId(pageId, 1), pageId, baseVersion: 2, title: 'Raise the support fee to RM 60', author: me.displayName, authorId: me.accountId, changes: [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month, or RM 90 for premium seats.' }], reviewers: meReviewer('Finance'), effectiveDate: later(14), reason: 'Support costs rose; RM 40 no longer covers a seat, and premium seats need their own rate.', at });
  // No date, not today's: a server date can be tomorrow in the viewer's timezone, which would schedule it instead.
  let ready = newProposal({ id: newProposalId(pageId, 2), pageId, baseVersion: 2, title: 'Premium tickets within two hours', author: me.displayName, authorId: me.accountId, changes: [{ oldText: 'Urgent tickets are answered within six hours.', newText: 'Urgent tickets are answered within six hours, and premium tickets within two.' }], reviewers: meReviewer('Finance'), effectiveDate: null, reason: 'Premium seats pay for a faster answer.', at });
  ready = approve(review(ready, ready.reviewers[0], 0, { verdict: 'ok' }, at), ready.reviewers[0], at);
  await writeProposals(pageId, [first], [merged.proposal, open, ready]);
  // 4. Must read: the person seeding, due in two weeks.
  await kvs.set(audienceKey(pageId), [{ accountId: me.accountId, name: me.displayName }]);
  await rememberAudiencePage(pageId);
  await kvs.set(reviewKey(pageId), { dueDate: later(14), by: me.displayName, byId: me.accountId });
  await logAudience(pageId, { at, by: me.displayName, byId: me.accountId, added: [me.displayName], removed: [], dueDate: later(14) });
  await kvs.set(`lastPage:${me.accountId}`, pageId);
  const sample = { pageId, title: created.title ?? `${SAMPLE_PAGE.title} (sample ${at.slice(0, 10)})`, url: created._links?.webui ?? null, at, by: me.displayName };
  await kvs.set(SAMPLE_PAGE_KEY, sample);
  return { ...sample, id: pageId };
});

// Outside approval: the proposer or a page editor makes a one-time link for someone without a Confluence login.
// Only the token's hash is stored; the link carries nothing else (no email, page or name in the URL).
const linkKey = (hash) => `ext-link:${hash}`;
resolver.define('externalLink', async ({ payload }) => {
  const { pageId, proposalId } = payload;
  const name = String(payload.name ?? '').trim().slice(0, 120);
  const email = String(payload.email ?? '').trim().toLowerCase();
  if (!name || !EMAIL.test(email)) return { error: 'Give their name and a valid email address.' };
  const [me, proposals] = await Promise.all([currentUser(), readList(proposalsKey(pageId))]);
  const proposal = proposals.find((p) => p.id === proposalId);
  if (!proposal || !isOpen(proposal)) return { error: 'This change is not waiting for approval.' };
  if (proposal.authorId !== me.accountId && !(await canEditPage(pageId))) return { error: 'Only the proposer or a page editor can ask someone outside Confluence.' };
  const token = newToken();
  const now = new Date().toISOString();
  const link = newLink({ pageId, proposal, name, email, by: me, now });
  await kvs.set(linkKey(tokenHash(token)), link); // expiry is checked on every open (linkProblem)
  await record(pageId, { type: 'external-link', proposalId, revision: proposal.revision, toSha256: sha256Hex(email), name, by: me.displayName, byId: me.accountId, at: now, expires: link.expires });
  return { url: `${await webTrigger.getUrl('external-approval')}?t=${token}`, expires: link.expires };
});

// A page owner removes an outside approver's email from this page's receipts, change records, unused links and the
// receipts property. The name, date and wording hash stay: the approval itself is the audit record.
resolver.define('removeOutsideEmail', async ({ payload }) => {
  const { pageId } = payload;
  const email = String(payload.email ?? '').trim().toLowerCase();
  if (!email) return { error: 'Which email? Pick an outside approver.' };
  if (!(await canEditPage(pageId))) return { error: 'Only someone who can edit this page removes an outside approver’s email.' };
  const [me, receipts, proposals, links] = await Promise.all([currentUser(), readList(receiptsKey(pageId)), readList(proposalsKey(pageId)), queryAll('ext-link:')]);
  const removed = { at: new Date().toISOString(), by: me.displayName, byId: me.accountId };
  const nextReceipts = receipts.map((r) => (r.external ? { ...r, external: withoutEmail(r.external, email, removed) } : r));
  const nextProposals = proposals.map((p) => (p.externalApprovals ? { ...p, externalApprovals: withoutEmail(p.externalApprovals, email, removed) } : p));
  const found = canonicalJson(nextReceipts) !== canonicalJson(receipts) || canonicalJson(nextProposals) !== canonicalJson(proposals);
  const ourLinks = links.filter(({ value }) => value.pageId === pageId && value.email === email);
  if (!found && !ourLinks.length) return { error: 'That email is not on this page’s records.' };
  await kvs.set(receiptsKey(pageId), nextReceipts);
  await writeProposals(pageId, proposals, nextProposals);
  for (const { key, value } of ourLinks) await kvs.set(key, { ...value, email: '', emailRemoved: removed });
  const property = await writeReceiptsProperty(pageId, nextReceipts);
  await record(pageId, { type: 'outside email removed', emailSha256: sha256Hex(email), by: me.displayName, byId: me.accountId, at: removed.at });
  return { removed, property };
});

export const handler = resolver.getDefinitions();

// The outside person's page: GET shows the exact sentences, POST approves them once. Answers as the app; the token
// is the only key, so every refusal says what to do next and never names the page to someone with a bad link.
const html = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': ['text/html; charset=utf-8'], 'Cache-Control': ['no-store'], 'X-Robots-Tag': ['noindex'], 'Referrer-Policy': ['no-referrer'] }, body });
export async function externalApproval(request) {
  const token = String(request.queryParameters?.t?.[0] ?? '');
  const hash = tokenHash(token);
  const link = token ? await kvs.get(linkKey(hash)) : null;
  const proposals = link ? await readList(proposalsKey(link.pageId)) : [];
  const proposal = proposals.find((p) => p.id === link?.proposalId) ?? null;
  const now = new Date().toISOString();
  const problem = linkProblem(link, proposal, now);
  if (problem) return html(problem.startsWith('This link is not valid') ? 404 : 410, approvalPage({ problem }));
  const page = await readPage(link.pageId, api.asApp()).catch(() => ({ title: 'a Confluence page' }));
  if (request.method !== 'POST') return html(200, approvalPage({ pageTitle: page.title, proposal, link, action: `?t=${token}` }));
  if (!/(^|&)confirm=yes(&|$)/.test(String(request.body ?? ''))) return html(400, approvalPage({ pageTitle: page.title, proposal, link, action: `?t=${token}`, problem: 'Tick the box to confirm you read the sentences.' }));
  // Single use even if two presses race: the first claim wins.
  try { await kvs.set(`ext-used:${hash}`, { at: now }, { keyPolicy: 'FAIL_IF_EXISTS' }); } catch { return html(410, approvalPage({ problem: 'This link was already used.' })); }
  const stamp = stampOf(link, proposal, now);
  const next = proposals.map((p) => (p.id === proposal.id ? { ...p, externalApprovals: [...(p.externalApprovals ?? []), stamp] } : p));
  try { await writeProposals(link.pageId, proposals, next); } catch (e) {
    await kvs.delete(`ext-used:${hash}`); // not recorded, so the link still works
    console.warn(`external approval ${link.proposalId}: ${e.message}`);
    return html(503, approvalPage({ problem: 'Your approval was not saved. Press Approve again in a minute.' }));
  }
  await kvs.set(linkKey(hash), { ...link, usedAt: now });
  await record(link.pageId, { type: 'external-approval', proposalId: proposal.id, revision: proposal.revision, name: link.name, emailSha256: sha256Hex(link.email), sha256: stamp.sha256, sentBy: link.sentBy, at: now });
  return html(200, approvalPage({ pageTitle: page.title, proposal, done: stamp }));
}

// Forge pre-uninstall trigger: remove the Slack pairings before the app's storage goes. Counts only in the log.
export async function cleanupBeforeUninstall() {
  const counts = await forgetSlackPairings(APP_NAME);
  console.log(`uninstall clean-up: ${JSON.stringify(counts)}`);
  return counts;
}

// Slack → Confluence. The Approve button on a proposal post. The press is signed by Slack, the presser must be
// paired and must be a named reviewer, and the approval binds to the revision exactly as on the board.
const plain = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': ['text/plain'] }, body });
export async function slackEvents(request) {
  const check = await verifySlack(request);
  if (!check.ok) return plain(check.status, check.reason);
  const form = parseForm(request.body);
  if (!form.payload) return slackResponse('This app only answers the Approve button.');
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
    const where = board ? `<${board}|the ${APP_NAME} board → Channels>` : `the ${APP_NAME} board, under Channels`;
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
  const base = structuredClone(proposals);
  const i = proposals.findIndex((q) => q.id === proposalId);
  const p = proposals[i];
  if (!p) return { error: 'That change no longer exists.' };
  // A standing delegate approves for the reviewer, as on the board; the record keeps both names.
  const found = reviewerFor(p, person.accountId, await standingFor(p.reviewers));
  if (!found) return { error: `Only a named approver can approve. Approvers: ${names(p.reviewers)}.` };
  const { reviewer } = found;
  // Slack approvals are recorded by the app, so the approver must still be able to see the page in Confluence.
  const canView = await accountCan(pageId, person.accountId, 'read');
  if (canView === null) return { error: 'Confluence did not answer the access check; try again in a minute.' };
  if (!canView) return { error: 'You no longer have access to this page in Confluence, so your approval was not recorded.' };
  if (selfApprovalBlocked(p, person.accountId)) return { error: 'You proposed this change; the other approvers decide.' };
  if (delegateSelfApproval(p, person.accountId, found)) return { error: 'You proposed this change, so you cannot approve it for the person you stand in for. They approve it themselves.' };
  if (p.merged || p.scheduled || p.withdrawn) return { error: 'This change is already published, scheduled or withdrawn.' };
  const space = (await readPage(pageId, api.asApp())).spaceId;
  if (space && (await kvs.get(signingOnKey(space)))) return { error: 'Approvals on this page need a signing code · approve on the board.' };
  // One press from Slack approves without per-sentence ticks; the approval says so, so the two standards stay visible.
  if (revision !== p.revision) {
    const board = await homeUrl();
    return { error: `The wording changed since this was posted. Read the current wording ${board ? `<${board}|on the board>` : 'on the board'} before approving.` };
  }
  const next = approve(p, reviewer, new Date().toISOString(), { accountId: person.accountId, name: person.name ?? reviewer.name });
  next.approvals[reviewer.accountId].via = 'slack';
  await record(pageId, { type: 'approval', proposalId: p.id, revision: p.revision, for: reviewer.accountId, signedAs: null, via: 'slack', by: person.name ?? reviewer.name, byId: person.accountId });
  proposals[i] = next;
  await writeProposals(pageId, base, proposals);
  const state = reviewState(next);
  const page = await readPage(pageId, api.asApp());
  if (state.ready && p.authorId && p.authorId !== 'rovo') await deliverReady(next, api.asApp());
  const line = withHead(headline('approved', next), `${await slackPage(p, page.title)} · “${p.title}” approved by ${found.delegate ? `${person.name ?? found.delegate.name} for ${names([reviewer])}` : names([reviewer])} from Slack · ${state.ready ? `ready to publish${p.effectiveDate ? `, effective ${p.effectiveDate}` : ''}` : `still waiting on ${names(state.pending)}`}`);
  await notify(line, { skipSlack: true });
  return { line };
}

// The Rovo action and MCP tool behind "where did this sentence come from": the receipt, or nothing.
export async function sentenceReceipt(payload) {
  const input = payload?.inputs ?? payload ?? {};
  const { pageId, text } = input;
  if (!pageId || !text) return { error: 'pageId and text are required' };
  // Receipts are read from app storage, so the caller's own view permission on the page is checked first.
  let page;
  try { page = await readPage(pageId); } catch (e) { return { error: unreadableMessage(e) }; }
  const { receipt, gone, partOfSentence } = receiptOnPage(await readList(receiptsKey(pageId)), blocksOf(page.storage).map((b) => b.text), text.trim().replace(/\s+/g, ' '));
  if (gone) return { receipt: null, message: `That text is not on version ${page.version} of the page: an edit removed it, or it is not quoted exactly.` };
  if (receipt?.carriedOver) return { receipt, message: carriedOverLine(receipt) }; // approved in another app: never say Policy approved it
  if (partOfSentence) return { receipt: null, message: 'No receipt: that is only part of a sentence. Quote the whole sentence or paragraph.' };
  return receipt ? { receipt } : { receipt: null, message: 'No receipt: this sentence predates the app or was edited outside a proposal.' };
}

// The Rovo action: a held draft. It never has reviewers approved and never merges on its own.
export async function draftProposal(payload) {
  const input = payload?.inputs ?? payload ?? {};
  const { pageId, oldText, newText, reason } = input;
  if (!pageId || !newText) return { error: 'pageId and newText are required' };
  if (!(await canEditPage(pageId))) return { error: 'Only someone who can edit this page drafts a change to it.' };
  const page = await readPage(pageId);
  // A sentence inside a longer paragraph is swapped in place: the change is always a whole paragraph.
  const found = oldText ? sentenceChange(blocksOf(page.storage).map((b) => b.text), oldText, newText) : { change: { oldText: null, newText } };
  if (found.error) return { error: found.error };
  const proposals = await readList(proposalsKey(pageId));
  const proposal = newProposal({ id: newProposalId(pageId, proposals.length), pageId, baseVersion: page.version, title: reason ? reason.slice(0, 80) : 'Draft from Rovo', author: 'Rovo', authorId: 'rovo', changes: [found.change], reviewers: [], effectiveDate: null, reason, held: true, at: new Date().toISOString() });
  await writeProposals(pageId, proposals, [...proposals, proposal]);
  await notify(`${await slackPage(proposal, page.title)} · AI draft${reason ? ` “${reason.slice(0, 80)}”` : ''} · no approvers yet`);
  return { id: proposal.id, held: true, message: `Draft ${proposal.id} is held for human review on page ${page.title}.` };
}
