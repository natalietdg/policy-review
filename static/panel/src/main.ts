// Policy review: a proposal is a pull request for a page. The current version stays in force while the proposal is
// reviewed; approvals bind to the exact wording; the merge writes the page once, with a receipt and an effective date.
// Rule for every screen: the context for the next action is already there on arrival.
import './panel.css';
import { blame as blameUntyped, queueFor as queueForUntyped, reviewState as reviewStateUntyped, waitingReport as waitingReportUntyped, withClashes as withClashesUntyped } from '../../../src/proposals.js';
const reviewState = reviewStateUntyped as (p: Proposal) => { approved: Reviewer[]; pending: Reviewer[]; ready: boolean };
const blame = blameUntyped as (receipts: Receipt[], text: string) => Receipt | null;
const queueFor = queueForUntyped as (proposals: Proposal[]) => QueueItem[];
const withClashes = withClashesUntyped as (proposals: Proposal[], id: string) => Proposal[];
const waitingReport = waitingReportUntyped as (pages: { pageId: string; title: string; proposals: Proposal[] }[], now: string) => ReportRow[];
// One open change still waiting on someone, from the pages resolver; late after seven days.
interface ReportRow { pageId: string; pageTitle: string; proposalId: string; title: string; author: string; pending: { name: string; role: string }[]; since: string; days: number; late: boolean }
import { blocksOf as blocksOfUntyped, diffBlocks as diffBlocksUntyped } from '../../../src/storage-text.js';
const blocksOf = blocksOfUntyped as (storage: string) => Block[];
const diffBlocks = diffBlocksUntyped as (before: Block[], after: Block[]) => Change[];

interface Block { tag: string; text: string; heading: string; index: number }
interface Reviewer { name: string; accountId: string; role: string }
interface Change { oldText: string | null; newText: string; after?: string }
// A clash: another live proposal changes the same sentence, so whichever publishes second will stop.
interface Clash { proposalId: string; title: string; sentence: string; kept?: string }
// The page's publish queue, in the order the app will write it.
interface QueueItem { proposalId: string; title: string; effectiveDate: string; position: number }
interface Proposal { id: string; pageId: string; baseVersion: number; title: string; author: string; authorId: string; reason: string; changes: Change[]; reviewers: Reviewer[]; effectiveDate: string | null; revision: number; approvals: Record<string, { name: string; revision: number; at: string }>; objections?: Record<string, { name: string; role: string; reason: string; at: string }>; held: boolean; createdAt: string; merged: { version: number; at: string; by: string } | null; scheduled?: { at: string; since?: string; by: string; byId: string; error?: string } | null; clashes?: Clash[]; stale?: boolean; draftedBy?: string; withdrawn?: { at: string; by: string; byId: string } | null }
interface Receipt { id: string; proposalId: string; version: number; oldText: string | null; newText: string; proposedBy: string; approvedBy: { name: string; role: string; at: string }[]; mergedBy: string; mergedAt: string; effectiveDate: string | null; title?: string; reason?: string }
interface Page { id: string; title: string; version: number; storage: string; blocks: Block[] }
interface Ack { name: string; version: number; at: string }
interface Person { accountId: string; name: string }
interface Decision { issueKey: string; commentId: string; text: string; by: string; at: string }
// The version in force and the sign-offs that put it there; null when the page has no merge on record.
interface InForce { version: number; approvals: { name: string; role: string; at: string }[]; effectiveDate: string | null; title: string }
interface Data { page: Page; proposals: Proposal[]; queue?: QueueItem[]; receipts: Receipt[]; me: { accountId: string; displayName: string }; acks: Record<string, Ack>; audience?: Person[]; review?: { dueDate: string; by: string } | null; decisions?: Decision[]; inForce?: InForce | null; board?: string; sentenceAcks?: Record<string, Record<string, { name: string; at: string }>> }
// A page version written outside a proposal: no receipt, no sign-offs, so the board says so.
interface Outside { version: number; by: string; at: string; message?: string }
type Notify = { type: 'issue'; key: string } | { type: 'user'; accountId: string; name: string }
const ISSUE_KEY = /^[A-Z][A-Z0-9]+-\d+$/;

type Bridge = { invoke: (key: string, payload?: Record<string, unknown>) => Promise<unknown>; view: { getContext: () => Promise<unknown> }; router: { navigate: (url: string) => Promise<void>; open: (url: string) => Promise<void> } };
let bridge: Bridge | null = null;
const invoke = async (key: string, payload?: Record<string, unknown>): Promise<unknown> => (bridge ??= (await import('@forge/bridge')) as unknown as Bridge).invoke(key, payload);
const getContext = async (): Promise<unknown> => (bridge ??= (await import('@forge/bridge')) as unknown as Bridge).view.getContext();

const panel = document.getElementById('panel') as HTMLElement;
let pageId = '';
let data: Data | null = null;
// Surfaces: the byline popup (a summary that opens the board) and the board itself (a global page the app owns).
let surface: 'popup' | 'board' | 'admin' = 'board';
let integrity: Outside[] = []; // versions published outside a proposal, newest first
let draftStatus: { stale: boolean; basedOnVersion: number } | null = null; // null: unknown, nothing shown
let pageIssues: string[] = []; // Jira keys already on the page; the propose form shows them as covered
const discarded = new Set<string>(); // proposal ids whose merge also discarded the old draft
let jumpAt = 0; // "Show me the change" walks the marked changes in order
let siteUrl = ''; // https://site.atlassian.net, for the links in Slack posts
let appPath = ''; // /wiki/apps/{appId}/{envId}, parsed from the extension id, for the popup to open the board
interface PageRow { pageId: string; title: string; open: number; queued?: number; total: number; late?: number }
let report: ReportRow[] = []; // every open change across pages still waiting on someone
let pagesList: PageRow[] = [];
let boardMode: { kind: 'read' } | { kind: 'proposal'; id: string } | { kind: 'propose' } | { kind: 'report' } = { kind: 'read' };
let picked: Block | null = null;
let searchSeq = 0; // the newest people search wins; older responses are dropped // the sentence clicked on the board, for its receipt
const seen = new Set<string>(); // `${proposalId}:${changeIndex}` once the change has been on screen
let watcher: IntersectionObserver | null = null;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const when = (iso: string | null): string => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '');
const isFuture = (date: string | null): boolean => Boolean(date && date > new Date().toISOString().slice(0, 10));
const longDate = (iso: string | null): string => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) : 'on publish');
const button = (text: string, onClick: () => void, className = 'button'): HTMLButtonElement => { const b = el('button', className, text); b.type = 'button'; b.addEventListener('click', onClick); return b; };
const initials = (name: string): string => name.split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase();
const avatar = (name: string): HTMLElement => el('span', 'avatar', initials(name));

// Outside Confluence the panel shows the expense-policy demo page: one proposal under review at revision 2 (Legal approved
// revision 1, the CFO revision 2), one held draft, two approved proposals queued for January and February (the second
// clashes with the held draft on one sentence), and four receipts so any sentence answers where it came from.
const DEMO_STORAGE = '<p>This policy covers expenses claimed by staff while working away from their usual place of work.</p><h2>Meals</h2><p>Staff may claim meals while travelling for work.</p><p>The allowance is RM 40 per day.</p><h2>Receipts</h2><p>Claims are submitted in the expenses tool within 30 days.</p><p>A card statement line is accepted as proof of payment.</p><h2>Travel</h2><p>Economy class applies to flights under six hours.</p>';
const demoBlocks = (): Block[] => { const out: Block[] = []; let heading = ''; for (const m of DEMO_STORAGE.matchAll(/<(p|h2)>([^<]*)<\/\1>/g)) { if (m[1] === 'h2') heading = m[2]; out.push({ tag: m[1], text: m[2], heading, index: m.index ?? 0 }); } return out; };
const REVIEWERS: Reviewer[] = [{ name: 'Lim Wei', accountId: 'lim', role: 'Legal' }, { name: 'Dana Ong', accountId: 'dana', role: 'HR' }, { name: 'Mei Tan', accountId: 'mei', role: 'CFO' }];
// A second demo page with one change waiting three weeks, so the report has a late row from another page.
const DEMO_LEAVE: Proposal[] = [{ id: '2-1', pageId: '2', baseVersion: 3, title: 'Count public holidays in leave', author: 'Priya', authorId: 'priya', reason: 'Payroll asked for one rule.', revision: 1, held: false, createdAt: '2026-10-24T09:00:00.000Z', merged: null, effectiveDate: '2027-01-01', changes: [{ oldText: 'Leave is counted in working days.', newText: 'Leave is counted in working days; public holidays inside a leave period are not deducted.' }], reviewers: REVIEWERS, approvals: { mei: { name: 'Mei Tan', revision: 1, at: '2026-10-25T09:00:00.000Z' } } }];
const DEMO: Data = {
  me: { accountId: 'dana', displayName: 'Dana Ong' },
  page: { id: '1', title: 'Expense policy', version: 7, storage: DEMO_STORAGE, blocks: demoBlocks() },
  proposals: [
    { id: '1-3', pageId: '1', baseVersion: 7, title: 'Raise the meal allowance and require itemised receipts', author: 'Priya', authorId: 'priya', reason: 'Meal prices rose; card lines were being claimed without receipts.', revision: 2, held: false, createdAt: '2026-11-10T09:00:00.000Z', merged: null, effectiveDate: '2026-12-01',
      changes: [
        { oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 60 per day, or RM 90 in Singapore.' },
        { oldText: 'A card statement line is accepted as proof of payment.', newText: 'Any single claim above RM 50 needs an itemised receipt. A card statement line is not a receipt.' },
      ],
      // Legal approved revision 1; Priya reworded it; the CFO approved revision 2. Legal's sign-off is for the old wording.
      reviewers: REVIEWERS, approvals: { lim: { name: 'Lim Wei', revision: 1, at: '2026-11-11T10:00:00.000Z' }, mei: { name: 'Mei Tan', revision: 2, at: '2026-11-12T08:30:00.000Z' } } },
    { id: '1-4', pageId: '1', baseVersion: 7, title: 'Align travel class with the new budget', author: 'Rovo', authorId: 'rovo', reason: 'Drafted from the budget page', revision: 1, held: true, createdAt: '2026-11-11T12:00:00.000Z', merged: null, effectiveDate: null,
      changes: [{ oldText: 'Economy class applies to flights under six hours.', newText: 'Economy class applies to flights under eight hours.' }], reviewers: [], approvals: {},
      clashes: [{ proposalId: '1-6', title: 'Allow premium economy beyond eight hours', sentence: 'Economy class applies to flights under six hours.' }] },
    // Two approved proposals waiting for their dates. The first publishes as version 8; the second is carried onto 8 and publishes as 9.
    { id: '1-5', pageId: '1', baseVersion: 7, title: 'Answer disputed claims within 10 days', author: 'Sam Lee', authorId: 'sam', reason: 'Finance asked for a deadline on disputed claims.', revision: 1, held: false, createdAt: '2026-11-08T09:00:00.000Z', merged: null, effectiveDate: '2027-01-01',
      changes: [{ oldText: 'Claims are submitted in the expenses tool within 30 days.', newText: 'Claims are submitted in the expenses tool within 30 days; a disputed claim is answered within 10 working days.' }],
      reviewers: REVIEWERS, approvals: { lim: { name: 'Lim Wei', revision: 1, at: '2026-11-09T10:00:00.000Z' }, dana: { name: 'Dana Ong', revision: 1, at: '2026-11-09T11:00:00.000Z' }, mei: { name: 'Mei Tan', revision: 1, at: '2026-11-09T14:00:00.000Z' } },
      scheduled: { at: '2027-01-01', since: '2026-11-09T15:00:00.000Z', by: 'Sam Lee', byId: 'sam' } },
    { id: '1-6', pageId: '1', baseVersion: 7, title: 'Allow premium economy beyond eight hours', author: 'Sam Lee', authorId: 'sam', reason: 'Eight-hour flights are the new budget line.', revision: 1, held: false, createdAt: '2026-11-12T09:00:00.000Z', merged: null, effectiveDate: '2027-02-01',
      changes: [{ oldText: 'Economy class applies to flights under six hours.', newText: 'Economy class applies to flights under eight hours, and premium economy beyond that.' }],
      reviewers: REVIEWERS, approvals: { lim: { name: 'Lim Wei', revision: 1, at: '2026-11-13T10:00:00.000Z' }, dana: { name: 'Dana Ong', revision: 1, at: '2026-11-13T11:00:00.000Z' }, mei: { name: 'Mei Tan', revision: 1, at: '2026-11-13T14:00:00.000Z' } },
      scheduled: { at: '2027-02-01', since: '2026-11-13T15:00:00.000Z', by: 'Sam Lee', byId: 'sam' },
      clashes: [{ proposalId: '1-4', title: 'Align travel class with the new budget', sentence: 'Economy class applies to flights under six hours.' }] },
  ],
  acks: { lim: { name: 'Lim Wei', version: 7, at: '2026-10-02T09:00:00.000Z' }, sam: { name: 'Sam Lee', version: 6, at: '2026-08-14T09:00:00.000Z' } },
  decisions: [{ issueKey: 'PAY-512', commentId: 'c4', text: 'Decided: retries use the payout budget; meal claims over RM 60 need a receipt', by: 'Arjun', at: '2026-11-04T10:12:00.000Z' }],
  audience: [{ accountId: 'lim', name: 'Lim Wei' }, { accountId: 'sam', name: 'Sam Lee' }, { accountId: 'dana', name: 'Dana Ong' }, { accountId: 'priya', name: 'Priya' }],
  review: { dueDate: '2027-05-01', by: 'Dana Ong' },
  receipts: [
    { id: '1-0:0', proposalId: '1-0', version: 4, oldText: 'Staff may claim meals when travelling overnight.', newText: 'Staff may claim meals while travelling for work.', proposedBy: 'Dana Ong', approvedBy: [{ name: 'Mei Tan', role: 'CFO', at: '2026-03-10T09:00:00.000Z' }], mergedBy: 'Dana Ong', mergedAt: '2026-03-12T09:00:00.000Z', effectiveDate: '2026-04-01', title: 'Day trips count as travel', reason: 'Staff on day trips were paying for their own lunches.' },
    { id: '1-1:0', proposalId: '1-1', version: 5, oldText: 'Claims are submitted on paper within 60 days.', newText: 'Claims are submitted in the expenses tool within 30 days.', proposedBy: 'Sam Lee', approvedBy: [{ name: 'Mei Tan', role: 'CFO', at: '2026-05-30T09:00:00.000Z' }, { name: 'Lim Wei', role: 'Legal', at: '2026-06-01T09:00:00.000Z' }], mergedBy: 'Sam Lee', mergedAt: '2026-06-02T09:00:00.000Z', effectiveDate: '2026-07-01', title: 'Move claims into the expenses tool', reason: 'Paper claims went missing; the tool keeps the receipt with the claim.' },
    { id: '1-1:1', proposalId: '1-1', version: 5, oldText: null, newText: 'A card statement line is accepted as proof of payment.', proposedBy: 'Sam Lee', approvedBy: [{ name: 'Mei Tan', role: 'CFO', at: '2026-05-30T09:00:00.000Z' }, { name: 'Lim Wei', role: 'Legal', at: '2026-06-01T09:00:00.000Z' }], mergedBy: 'Sam Lee', mergedAt: '2026-06-02T09:00:00.000Z', effectiveDate: '2026-07-01', title: 'Move claims into the expenses tool', reason: 'Paper claims went missing; the tool keeps the receipt with the claim.' },
    { id: '1-2:0', proposalId: '1-2', version: 7, oldText: 'Economy class applies to flights under four hours.', newText: 'Economy class applies to flights under six hours.', proposedBy: 'Sam Lee', approvedBy: [{ name: 'Lim Wei', role: 'Legal', at: '2026-09-27T09:00:00.000Z' }, { name: 'Mei Tan', role: 'CFO', at: '2026-09-28T09:00:00.000Z' }], mergedBy: 'Sam Lee', mergedAt: '2026-09-30T09:00:00.000Z', effectiveDate: '2026-10-01', title: 'Six-hour flights in economy', reason: 'The four-hour rule put most regional flights in business class.' },
  ],
  inForce: { version: 7, approvals: [{ name: 'Lim Wei', role: 'Legal', at: '2026-09-27T09:00:00.000Z' }, { name: 'Mei Tan', role: 'CFO', at: '2026-09-28T09:00:00.000Z' }], effectiveDate: '2026-10-01', title: 'Six-hour flights in economy' },
  board: 'https://acme.atlassian.net/wiki/apps/policy-review/board', // the link the reviewers' comment carries
  sentenceAcks: { '1-2:0': { lim: { name: 'Lim Wei', at: '2026-10-02T09:00:00.000Z' }, sam: { name: 'Sam Lee', at: '2026-10-03T09:00:00.000Z' } } },
};
const DEMO_ISSUES = ['PAY-512']; // the key the pinned decision came from, so it shows as already covered
const demo = (): boolean => data === DEMO;
// The demo's unpublished draft: the allowance edited in the page editor, and one sentence added under Meals.
const DEMO_DRAFT_STORAGE = DEMO_STORAGE.replace('The allowance is RM 40 per day.', 'The allowance is RM 60 per day, or RM 90 in Singapore.').replace('</p><h2>Receipts</h2>', '</p><p>Breakfast is not claimable when the hotel includes it.</p><h2>Receipts</h2>');

// The proposer's draft, read once per visit to Propose a change; null until read.
let draft: { changes: Change[]; error?: string } | null = null;
const demoDraftChanges = (): Change[] => diffBlocks(blocksOf(DEMO_STORAGE), blocksOf(DEMO_DRAFT_STORAGE));
async function loadDraft(): Promise<void> {
  if (demo()) { draft = { changes: demoDraftChanges() }; pageIssues = DEMO_ISSUES; render(); return; }
  [draft, pageIssues] = await Promise.all([
    invoke('draft', { pageId }) as Promise<{ changes: Change[]; error?: string }>,
    invoke('pageIssues', { pageId }).then((r) => (r as { keys?: string[] }).keys ?? [], () => [] as string[]),
  ]);
  render();
}
// Side facts the board shows when they exist; a missing resolver or an error means unknown, and unknown shows nothing.
async function loadSideFacts(): Promise<void> {
  if (demo() || !data) return;
  const [outside, status, inForce] = await Promise.all([
    invoke('integrity', { pageId }).then((r) => (r as { outside?: Outside[] }).outside ?? [], () => [] as Outside[]),
    invoke('draftStatus', { pageId }).then((r) => (r as { stale?: boolean; basedOnVersion?: number }), () => null),
    data.inForce === undefined ? invoke('inForce', { pageId }).then((r) => (r as { inForce?: InForce | null }).inForce ?? null, () => null) : Promise.resolve(data.inForce),
  ]);
  integrity = [...outside].sort((a, b) => b.version - a.version);
  draftStatus = status && typeof status.stale === 'boolean' ? { stale: status.stale, basedOnVersion: status.basedOnVersion ?? 0 } : null;
  data.inForce = inForce;
}

async function load(): Promise<void> {
  const params = new URLSearchParams(location.search);
  // Published as a Claude artifact: a global marks demo mode and the hash picks the surface (#popup; anything else is the board).
  const host = window as unknown as { __PETAL_DEMO__?: string };
  if (host.__PETAL_DEMO__) document.body.classList.add('demo');
  if (host.__PETAL_DEMO__ && !params.has('demo')) { params.set('demo', '1'); params.set('view', location.hash.slice(1) === 'popup' ? 'popup' : 'board'); }
  const theme = params.get('theme');
  if (theme) document.documentElement.dataset.theme = theme;
  if (params.has('demo')) {
    data = DEMO; pageId = '1';
    if (params.get('view') === 'popup') { surface = 'popup'; render(); return; }
    // Every other demo link lands on the board; the old modal views are gone.
    surface = 'board'; pagesList = [{ pageId: '1', title: 'Expense policy', open: 1, queued: 2, total: 4 }, { pageId: '2', title: 'Leave policy', open: 0, total: 3 }]; boardMode = { kind: 'proposal', id: '1-3' };
    // ?demo&propose=N opens the propose form on step N; from step 3 on, the earlier steps are filled so they fold.
    const at = Number(params.get('propose'));
    if (at >= 1 && at <= 4) {
      boardMode = { kind: 'propose' }; draft = { changes: demoDraftChanges() }; pageIssues = DEMO_ISSUES;
      compose = { ...composeState(), step: at, reached: at, ...(at >= 3 ? { title: 'Breakfast and the meal allowance', why: 'Meal prices rose; hotel breakfasts were double-claimed.', effective: '2026-12-01', reviewers: REVIEWERS.filter((r) => r.accountId !== DEMO.me.accountId).map((r) => ({ ...r })) } : {}) };
    }
    // ?demo&mine opens the open proposal as its author and HR reviewer on a page that moved on, with a clash: the busiest rail.
    // ?demo&mine: the viewer proposed the open change (others decide), the page moved on, one conflict: the proposer's rail.
    if (params.has('mine')) { const p = DEMO.proposals[0]; p.authorId = DEMO.me.accountId; p.author = DEMO.me.displayName; p.stale = true; p.baseVersion = 6; p.clashes = [{ proposalId: '1-5', title: 'Answer disputed claims within 10 days', sentence: 'Claims are submitted in the expenses tool within 30 days.' }]; }
    report = waitingReport([{ pageId: '1', title: 'Expense policy', proposals: DEMO.proposals }, { pageId: '2', title: 'Leave policy', proposals: DEMO_LEAVE }], new Date().toISOString());
    pagesList = pagesList.map((r) => ({ ...r, late: report.filter((x) => x.pageId === r.pageId && x.late).length }));
    if (params.has('report')) boardMode = { kind: 'report' };
    // ?demo&sentence: a published sentence picked, so its record and its readers show.
    if (params.has('sentence')) { boardMode = { kind: 'read' }; const b = DEMO.page.blocks.find((x) => x.text.startsWith('Economy class')); if (b) picked = { ...b }; }
    render(); return;
  }
  const context = (await getContext()) as { localId?: string; siteUrl?: string; extension?: { type?: string; content?: { id?: string }; space?: { id?: string } } };
  siteUrl = context.siteUrl ?? '';
  if (context.extension?.type === 'confluence:globalSettings') { surface = 'admin'; panel.replaceChildren(el('p', 'crumbs', 'Policy review'), el('h1', 'title', 'Channels'), channelsAdmin()); return; }
  const m = /extension\/([^/]+)\/([^/]+)\//.exec(context.localId ?? '');
  if (m) appPath = `/wiki/apps/${m[1]}/${m[2]}`;
  pageId = context.extension?.content?.id ?? '';
  if (!pageId) { surface = 'board'; await loadBoard(); return; }
  surface = 'popup';
  await reload();
}
// The board: every page with proposals on the left, the chosen page in the middle, its rail on the right.
async function loadBoard(): Promise<void> {
  const result = (await invoke('pages')) as { pages: PageRow[]; report?: ReportRow[]; last: string | null };
  pagesList = result.pages; report = result.report ?? [];
  // The page the person came from opens even with no proposal yet: decisions pinned from Jira live there too.
  if (result.last && !pagesList.some((p) => p.pageId === result.last)) pagesList = [{ pageId: result.last, title: 'This page', open: 0, total: 0 }, ...pagesList];
  pageId = result.last ?? (pagesList[0]?.pageId ?? '');
  if (!pageId) { data = null; render(); return; }
  await reload();
  const placeholder = pagesList.find((r) => r.pageId === pageId && r.title === 'This page');
  if (placeholder && data) placeholder.title = data.page.title;
  const open = data!.proposals.find(isOpen);
  boardMode = open ? { kind: 'proposal', id: open.id } : { kind: 'read' };
  render();
}
async function openBoard(): Promise<void> {
  if (demo()) { surface = 'board'; pagesList = [{ pageId: '1', title: 'Expense policy', open: 1, queued: 2, total: 4 }]; boardMode = { kind: 'proposal', id: '1-3' }; render(); return; }
  await invoke('openBoard', { pageId });
  const b = (bridge ??= (await import('@forge/bridge')) as unknown as Bridge);
  const board = data?.board ?? (appPath ? `${appPath}/board` : '/wiki/apps');
  await b.router.open(board); // a new tab: the page you were reading stays put
}

async function reload(): Promise<void> {
  if (demo()) { render(); return; }
  data = (await invoke('page', { pageId })) as Data;
  await loadSideFacts();
  render();
}

// Open: still under review. Merged, scheduled, withdrawn and held drafts are not.
const isOpen = (p: Proposal): boolean => !p.merged && !p.held && !p.withdrawn;
const roleOf = (r: { role: string; name: string }): string => r.role || r.name; // a reviewer with no role is named instead

type ActResult = { error?: string; [key: string]: unknown };
async function actResult(key: string, payload: Record<string, unknown>, local: () => void): Promise<ActResult> {
  if (demo()) { local(); render(); return {}; }
  const result = (await invoke(key, { pageId, ...payload })) as ActResult;
  if (result.error) return result;
  await reload();
  return result;
}
async function act(key: string, payload: Record<string, unknown>, local: () => void): Promise<string | null> {
  return (await actResult(key, payload, local)).error ?? null;
}

// Read receipts: "I read version 8", kept per person with the version, so the owner sees who last read an older one.
function readReceipts(): HTMLElement {
  const v = data!.page.version;
  const acks = data!.acks ?? {};
  const mine = acks[data!.me.accountId];
  const current = Object.values(acks).filter((a) => a.version === v);
  const older = Object.values(acks).filter((a) => a.version < v);
  const box = el('section', 'acks');
  const left = el('div');
  left.append(el('p', 'label', `Version ${v} is in force`));
  left.append(el('p', 'small', `Read by ${current.length}${older.length ? ` · older version: ${older.map((a) => `${a.name} (v${a.version})`).join(', ')}` : ''}`));
  box.append(left);
  const note = el('p', 'small');
  if (mine?.version === v) box.append(el('span', 'small ok', `✓ You read version ${v} on ${when(mine.at)}`));
  else box.append(button(`I’ve read version ${v}`, async () => { const err = await act('ack', { version: v }, () => { data!.acks[data!.me.accountId] = { name: data!.me.displayName, version: v, at: new Date().toISOString() }; }); if (err) note.textContent = err; }));
  box.append(note);
  return box;
}

// ---- The board. The page is read as it will read after the change: changed sentences marked in place, with what they
// replace underneath. No red/green columns. Clicking any sentence shows where it came from, in the rail.
const changesFor = (): Change[] => {
  if (!data) return [];
  if (boardMode.kind === 'proposal') { const id = boardMode.id; return data.proposals.find((p) => p.id === id)?.changes ?? []; }
  if (boardMode.kind === 'propose') return draft?.changes ?? [];
  return [];
};
// Which words changed inside a sentence: a token diff, so a 70-word paragraph with one number swapped shows that number.
function wordDiff(oldText: string, newText: string): { added: Set<number>; removed: Set<number> } {
  const a = oldText.split(/(\s+)/), b = newText.split(/(\s+)/);
  const n = a.length, m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const added = new Set<number>(), removed = new Set<number>();
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { i++; j++; }
    else if (j < m && (i >= n || lcs[i][j + 1] >= lcs[i + 1][j])) { added.add(j); j++; }
    else { removed.add(i); i++; }
  }
  return { added, removed };
}
// A word diff that flips between kept and changed more than a few times reads as garbage ("aepghties"); then the
// honest rendering is the whole new sentence marked and the whole old one struck.
function readableDiff(oldText: string, newText: string): { added: Set<number>; removed: Set<number> } {
  const d = wordDiff(oldText, newText);
  const runs = (marked: Set<number>, n: number): number => { let r = 0, inRun = false; for (let k = 0; k < n; k++) { const m = marked.has(k); if (m && !inRun) r++; inRun = m; } return r; };
  const nb = newText.split(/(\s+)/).length, na = oldText.split(/(\s+)/).length;
  if (runs(d.added, nb) > 3 || runs(d.removed, na) > 3) return { added: new Set(Array.from({ length: nb }, (_, k) => k)), removed: new Set(Array.from({ length: na }, (_, k) => k)) };
  return d;
}
function withMarks(text: string, marked: Set<number>, tag: 'mark' | 's'): HTMLElement {
  const span = el('span');
  text.split(/(\s+)/).forEach((tok, k) => { if (marked.has(k) && tok.trim()) span.append(el(tag, undefined, tok)); else span.append(document.createTextNode(tok)); });
  return span;
}
function docView(page: Page, changes: Change[], ticks?: Set<number>): HTMLElement {
  const doc = el('article', 'doc');
  doc.append(el('h1', 'doc-title', page.title));
  const count = (re: RegExp): number => (page.storage.match(re) ?? []).length;
  const hidden = [[count(/<table\b/g), 'table'], [count(/<ac:image\b/g), 'image'], [count(/<ac:structured-macro\b/g), 'macro']].filter(([n]) => (n as number) > 0) as [number, string][];
  if (hidden.length) {
    const note = el('p', 'doc-note');
    note.append(document.createTextNode(`Text only · ${hidden.map(([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`).join(', ')} not shown · `));
    const a = el('a', undefined, 'open the page'); a.href = `/wiki/pages/viewpage.action?pageId=${page.id}`; a.target = '_blank'; a.rel = 'noopener';
    note.append(a);
    doc.append(note);
  }
  // The one affordance the page needs: every sentence answers "where did this come from" on a click.
  if (boardMode.kind === 'read' && data?.receipts.length) doc.append(el('p', 'doc-note', 'Click a sentence to see who approved it'));
  const byOld = new Map<string, { c: Change; i: number }>();
  const additions = new Map<string, { c: Change; i: number }[]>();
  changes.forEach((c, i) => { if (c.oldText) byOld.set(c.oldText, { c, i }); else { const k = c.after ?? ''; additions.set(k, [...(additions.get(k) ?? []), { c, i }]); } });
  const tagOf = (b: Block): 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'li' | 'p' => (/^h[1-6]$/.test(b.tag) ? (b.tag as 'h2') : b.tag === 'li' ? 'li' : 'p');
  const sentence = (b: Block, text: string): HTMLElement => {
    const node = el(tagOf(b), 'sentence', text);
    if (b.tag === 'li') node.classList.add('li');
    node.addEventListener('click', () => { picked = { ...b, text }; render(); });
    if (picked && picked.text === text) node.classList.add('picked');
    return node;
  };
  const mark = (node: HTMLElement, c: Change, i: number): HTMLElement => {
    const wrap = el('div', `changed${c.oldText && !c.newText ? ' removed' : ''}`);
    wrap.id = `change-${i}`;
    if (ticks) { const t = el('input'); t.type = 'checkbox'; t.checked = ticks.has(i); t.className = 'tick'; t.addEventListener('change', () => { if (t.checked) ticks.add(i); else ticks.delete(i); render(); }); wrap.append(t); }
    if (c.oldText && c.newText) { const d = readableDiff(c.oldText, c.newText); node.replaceChildren(withMarks(c.newText, d.added, 'mark')); wrap.append(node); const was = el('p', 'was'); was.append(document.createTextNode('was: '), withMarks(c.oldText, d.removed, 's')); wrap.append(was); }
    else wrap.append(node);
    if (!c.oldText) wrap.append(el('p', 'was', 'new sentence'));
    if (c.oldText && !c.newText) wrap.append(el('p', 'was', 'removed'));
    return wrap;
  };
  // A change whose old sentence is gone but whose new sentence is on the page (merged, or merged by another proposal)
  // is shown against that sentence; one with neither is listed at the end as no longer matching the page.
  const onPage = new Set(page.blocks.map((b) => b.text));
  const byNew = new Map<string, { c: Change; i: number }>();
  changes.forEach((c, i) => { if (c.oldText && !onPage.has(c.oldText) && c.newText && onPage.has(c.newText)) byNew.set(c.newText, { c, i }); });
  const shown = new Set<number>();
  for (const block of page.blocks) {
    const hit = byOld.get(block.text) ?? byNew.get(block.text);
    if (hit) { doc.append(mark(sentence(block, hit.c.newText || block.text), hit.c, hit.i)); shown.add(hit.i); }
    else doc.append(sentence(block, block.text));
    for (const { c, i } of additions.get(block.text) ?? []) { doc.append(mark(sentence(block, c.newText), c, i)); shown.add(i); }
  }
  for (const { c, i } of additions.get('') ?? []) { doc.append(mark(el('p', 'sentence', c.newText), c, i)); shown.add(i); }
  const gone = changes.map((c, i) => ({ c, i })).filter(({ i }) => !shown.has(i));
  if (gone.length) {
    doc.append(el('h2', undefined, 'No longer on this page'));
    for (const { c, i } of gone) { const w = el('div', 'changed removed'); w.id = `change-${i}`; w.append(el('p', 'sentence', c.oldText ?? c.newText), el('p', 'was', `Not on version ${page.version}`)); doc.append(w); }
  }
  return doc;
}
function receiptCard(): HTMLElement | null {
  if (!picked || !data) return null;
  const card = el('div', 'rail-block');
  card.append(el('p', 'label', 'This sentence'), el('q', 'picked-q', picked.text));
  const r = blame(data.receipts, picked.text);
  if (!r) card.append(el('p', 'small', 'No approval on record'));
  else {
    if (r.title) card.append(el('p', 'receipt-title', r.title));
    card.append(el('p', undefined, `Version ${r.version}, published ${when(r.mergedAt)} by ${r.mergedBy}, effective ${longDate(r.effectiveDate)}.`));
    if (r.reason) card.append(el('p', 'small', `Why: ${r.reason}`));
    card.append(el('p', 'small', `Proposed by ${r.proposedBy}. Approved by ${r.approvedBy.map((a) => `${a.name} (${a.role}, ${when(a.at)})`).join(', ') || 'nobody on record'}.`));
    if (r.oldText) card.append(el('p', 'small', `Replaced: “${r.oldText}”`));
    // Readers of this wording, not of the page: a new sentence starts with nobody.
    const readers = data.sentenceAcks?.[r.id] ?? {};
    const who = Object.values(readers);
    const audience = data.audience?.length ?? 0;
    card.append(el('p', 'small ok', `Read by ${who.length}${audience ? ` of ${audience}` : ''}${who.length ? `: ${who.map((a) => a.name).join(', ')}` : ''}`));
    const mineRead = readers[data.me.accountId];
    const rnote = el('p', 'small');
    if (mineRead) card.append(el('p', 'small ok', `✓ You read it ${when(mineRead.at)}`));
    else card.append(button('I’ve read this sentence', async () => { const err = await act('ackSentence', { receiptId: r.id }, () => { data!.sentenceAcks = { ...(data!.sentenceAcks ?? {}), [r.id]: { ...readers, [data!.me.accountId]: { name: data!.me.displayName, at: new Date().toISOString() } } }; }); if (err) rnote.textContent = err; }), rnote);
  }
  card.append(button('Close', () => { picked = null; render(); }, 'link'));
  return card;
}
function boardView(): HTMLElement[] {
  const board = el('div', 'board');
  const nav = el('nav', 'board-nav');
  nav.append(el('p', 'label', 'Pages with changes'));
  for (const row of pagesList) {
    const b = button(row.title, async () => { pageId = row.pageId; picked = null; if (!demo()) await reload(); const open = data?.proposals.find(isOpen); boardMode = open ? { kind: 'proposal', id: open.id } : { kind: 'read' }; render(); }, `nav-row${row.pageId === pageId ? ' on' : ''}`);
    b.append(el('span', 'small', `${row.open ? `${row.open} open` : 'none open'}${row.queued ? ` · ${row.queued} queued` : ''}`));
    if (row.late) b.append(el('span', 'late', `${row.late} late`));
    nav.append(b);
  }
  if (report.length) nav.append(button(`Waiting on someone · ${report.length}`, () => { boardMode = { kind: 'report' }; picked = null; render(); }, `nav-row report-row${boardMode.kind === 'report' ? ' on' : ''}`));
  if (!pagesList.length) nav.append(el('p', 'small muted', 'No changes yet'));
  board.append(nav);
  if (boardMode.kind === 'report') { board.append(reportView()); return [board]; }
  if (!data) { board.append(el('div', 'doc-wrap'), el('div', 'rail')); return [board]; }
  const page = data.page;
  const wrap = el('div', 'doc-wrap');
  const ticks = boardMode.kind === 'propose' && draft ? composeState().ticks : undefined;
  const warning = integrityBanner();
  if (warning) wrap.append(warning);
  wrap.append(docView(page, changesFor(), ticks));
  board.append(wrap);
  // Watch the marked changes; the Approve button counts them as they pass through the viewport.
  if (boardMode.kind === 'proposal') {
    const pid = boardMode.id;
    watcher?.disconnect();
    // A change counts as read once it has sat in view for a moment; a fast scroll past it does not count.
    const dwell = new Map<string, number>();
    watcher = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const key = `${pid}:${e.target.id.replace('change-', '')}`;
        if (e.isIntersecting && !seen.has(key) && !dwell.has(key)) dwell.set(key, window.setTimeout(() => { dwell.delete(key); seen.add(key); render(); }, 800));
        if (!e.isIntersecting && dwell.has(key)) { window.clearTimeout(dwell.get(key)); dwell.delete(key); }
      }
    }, { threshold: 0.6 });
    setTimeout(() => wrap.querySelectorAll('.changed').forEach((n) => watcher?.observe(n)), 0);
  }
  const rail = el('div', 'rail');
  const railWarning = integrityBanner();
  if (railWarning) rail.append(railWarning);
  const picker = el('div', 'rail-block');
  picker.append(el('p', 'label', `${page.title} · version ${page.version} in force`));
  // The rail head in three groups: the page as it stands, the proposals that are still moving, and the action.
  // Published and withdrawn proposals fold under Past so their titles do not read as features.
  const modes = el('div', 'modes');
  modes.append(button('Current', () => { boardMode = { kind: 'read' }; render(); }, `tab${boardMode.kind === 'read' ? ' on' : ''}`));
  const viewing = boardMode.kind === 'proposal' ? boardMode.id : '';
  const tabFor = (p: Proposal, suffix: string): HTMLButtonElement => button(`“${p.title}” · ${p.author}${suffix ? ` · ${suffix}` : ''}`, () => { boardMode = { kind: 'proposal', id: p.id }; picked = null; render(); }, `tab${boardMode.kind === 'proposal' && boardMode.id === p.id ? ' on' : ''}`);
  const stateWord = (p: Proposal): string => p.scheduled ? `effective ${longDate(p.scheduled.at)}` : p.held ? 'AI draft' : reviewState(p).ready ? 'ready to publish' : `waiting on ${reviewState(p).pending.map(roleOf).join(', ')}`;
  const live = data.proposals.filter((x) => isOpen(x));
  const drafts = data.proposals.filter((x) => x.held && !x.merged && !x.withdrawn);
  const past = data.proposals.filter((x) => !isOpen(x));
  if (live.length || drafts.length) modes.append(el('p', 'modes-label', 'Under review'));
  for (const p of live) modes.append(tabFor(p, stateWord(p)));
  // A Rovo draft sits in the same list; opening it is picking its approvers.
  for (const p of drafts) modes.append(button(`“${p.title}” · ${p.author} · AI draft · pick approvers`, () => adoptDraft(p), 'tab draft'));
  if (past.length) {
    const fold = el('details', 'past'); if (past.some((p) => p.id === viewing)) fold.open = true;
    fold.append(el('summary', undefined, `Past · ${past.length}`));
    for (const p of past) fold.append(tabFor(p, p.merged ? `published as version ${p.merged.version}` : 'withdrawn'));
    modes.append(fold);
  }
  modes.append(button('Propose a change', () => { boardMode = { kind: 'propose' }; picked = null; draft = null; compose = null; render(); }, `tab propose${boardMode.kind === 'propose' ? ' on' : ''}`));
  picker.append(modes);
  rail.append(picker);
  const receipt = receiptCard();
  if (receipt) rail.append(receipt);
  if (boardMode.kind === 'proposal') {
    const id = boardMode.id;
    const p = data.proposals.find((x) => x.id === id);
    if (p) rail.append(...proposalRail(p));
  } else if (boardMode.kind === 'propose') {
    rail.append(...proposeRail());
  } else {
    rail.append(readReceipts(), decisionsBlock(), audienceBlock(), exportBlock(), channelsMine());
  }
  board.append(rail);
  return [board];
}
// The page's publish queue: approved proposals in the order the app will write them, each onto the version before it.
// The demo computes it from its proposals so a local schedule shows up; Confluence sends it with the page.
const queueOf = (): QueueItem[] => (demo() ? queueFor(data!.proposals) : data!.queue ?? []);
// Versions written past the proposals, newest first: the page changed with no sign-off and no receipt.
function integrityBanner(): HTMLElement | null {
  if (!integrity.length) return null;
  const box = el('div', 'rail-block warn');
  box.append(el('p', 'label', 'Published without approval'));
  for (const o of integrity) box.append(el('p', undefined, `Version ${o.version} · ${when(o.at)} · ${o.by}`));
  box.append(button('Audit register', downloadRegister, 'link'));
  return box;
}
// Must read: the owner names who has to read this page; the block then says who has, and who has not.
// Decisions made in Jira that someone picked as touching this page. Petal for Jira wrote them; nothing is inferred.
function decisionsBlock(): HTMLElement {
  const block = el('div', 'rail-block');
  const list = data!.decisions ?? [];
  block.append(el('p', 'label', `Decisions touching this page · ${list.length}`));
  if (!list.length) block.append(el('p', 'small', 'None yet'));
  for (const d of list.slice(-5).reverse()) {
    const p = el('p', 'small');
    const a = el('a', undefined, d.issueKey); a.href = `${siteUrl}/browse/${d.issueKey}`; a.target = '_blank'; a.rel = 'noopener';
    p.append(a, document.createTextNode(` · ${d.text} · ${d.by} · ${longDate(d.at.slice(0, 10))}`));
    block.append(p);
  }
  return block;
}
function audienceBlock(): HTMLElement {
  const block = el('div', 'rail-block');
  const v = data!.page.version;
  const people = data!.audience ?? [];
  const acks = data!.acks ?? {};
  const read = people.filter((p) => acks[p.accountId]?.version === v);
  const notRead = people.filter((p) => acks[p.accountId]?.version !== v);
  const r = data!.review;
  const today = new Date().toISOString().slice(0, 10);
  block.append(el('p', 'label', `Must read · ${people.length}${r ? ` · by ${longDate(r.dueDate)}` : ''}`));
  if (r && r.dueDate < today && notRead.length) block.append(el('p', 'error', `Overdue since ${longDate(r.dueDate)} · ${notRead.length} still to read`));
  if (people.length) {
    block.append(el('p', 'small ok', `${read.length} read version ${v}${read.length ? `: ${read.map((p) => p.name).join(', ')}` : ''}`));
    block.append(el('p', 'small', notRead.length ? `${notRead.length} have not: ${notRead.map((p) => `${p.name}${acks[p.accountId] ? ` (last read v${acks[p.accountId].version})` : ''}`).join(', ')}` : 'Everyone has read it.'));
  } else block.append(el('p', 'small', 'Nobody named yet'));
  const search = el('input'); search.placeholder = 'Add a person by name';
  const results = el('div', 'results');
  const save = async (next: Person[]): Promise<void> => { if (demo()) { data!.audience = next; render(); return; } await invoke('audience', { pageId, people: next }); data!.audience = next; render(); };
  search.addEventListener('input', async () => {
    const q = search.value.trim(); results.replaceChildren(); if (q.length < 2) return;
    const seq = ++searchSeq;
    const found = demo() ? REVIEWERS.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => ({ accountId: r.accountId, displayName: r.name })) : ((await invoke('users', { query: q })) as { users: { accountId: string; displayName: string }[] }).users;
    if (seq !== searchSeq) return; results.replaceChildren();
    for (const u of found) results.append(button(u.displayName, () => { if (!people.some((p) => p.accountId === u.accountId)) void save([...people, { accountId: u.accountId, name: u.displayName }]); }, 'link'));
    if (!found.length) results.append(el('span', 'small', 'Nobody found by that name'));
  });
  block.append(search, results);
  if (people.length) { const chips = el('div', 'reviewers'); for (const p of people) { const c = el('span', 'chip'); c.append(document.createTextNode(p.name + ' '), button('×', () => void save(people.filter((x) => x.accountId !== p.accountId)), 'link')); chips.append(c); } block.append(chips); }
  // The date they must have read it by. Three days before, and on the day, the app reminds whoever has not.
  const dueInput = el('input'); dueInput.type = 'date'; dueInput.value = r?.dueDate ?? '';
  const dueSave = button(r ? 'Change date' : 'Set a date', async () => { if (demo()) { data!.review = dueInput.value ? { dueDate: dueInput.value, by: data!.me.displayName } : null; render(); return; } const res = (await invoke('reviewDue', { pageId, dueDate: dueInput.value || null })) as { review: Data['review'] }; data!.review = res.review; render(); }, 'link');
  const dueRow = el('div', 'compose-actions'); dueRow.append(dueInput, dueSave);
  block.append(dueRow);
  return block;
}
// Review cycle: a date the page must be reviewed by, shown plainly, overdue when past.
// The audit register: every receipt, every read, the audience and the review date, as a CSV the auditor keeps.
function downloadRegister(): void {
  const q = (s: unknown): string => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const rows: string[][] = [['type', 'page', 'version', 'title', 'why', 'sentence', 'replaced', 'proposed by', 'approved by', 'published by', 'published at', 'effective', 'person', 'read version', 'read at']];
  for (const r of data!.receipts) rows.push(['receipt', data!.page.title, String(r.version), r.title ?? '', r.reason ?? '', r.newText, r.oldText ?? '', r.proposedBy, r.approvedBy.map((a) => `${a.name} (${a.role}, ${a.at})`).join('; '), r.mergedBy, r.mergedAt, r.effectiveDate ?? 'on merge', '', '', '']);
  for (const [id, a] of Object.entries(data!.acks ?? {})) rows.push(['read', data!.page.title, String(data!.page.version), '', '', '', '', '', '', '', '', '', `${a.name} (${id})`, String(a.version), a.at]);
  for (const p of data!.audience ?? []) rows.push(['must read', data!.page.title, String(data!.page.version), '', '', '', '', '', '', '', '', '', p.name, (data!.acks ?? {})[p.accountId] ? String((data!.acks ?? {})[p.accountId].version) : 'never', '']);
  if (data!.review) rows.push(['review due', data!.page.title, String(data!.page.version), '', '', '', '', '', '', '', '', data!.review.dueDate, data!.review.by, '', '']);
  const csv = rows.map((r) => r.map(q).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `${data!.page.title.replace(/[^\w]+/g, '-')}-audit-register.csv`; a.click();
}
function exportBlock(): HTMLElement {
  const block = el('div', 'rail-block');
  block.append(el('p', 'label', 'Audit register'));
  block.append(button('Download CSV', downloadRegister, 'link'));
  return block;
}
// Channels, two halves. Site half (admin page only): the Slack and Teams webhooks and the Slack signing secret.
// Person half (board / My focus): link my Slack with the code Slack gave me. Nothing about who-is-who is inferred.
interface ChannelSettings { slack: boolean; teams: boolean; signing: boolean; inbound: string | null; slackUserId: string | null; suggested?: { slackUserId: string; from: string } | null }
const field = (placeholder: string, type = 'url'): HTMLInputElement => { const i = el('input'); i.type = type; i.placeholder = placeholder; i.autocomplete = 'off'; return i; };
const linkButton = (text: string, onClick: () => void): HTMLButtonElement => { const b = el('button', 'link', text); b.type = 'button'; b.addEventListener('click', onClick); return b; };
function channelsAdmin(): HTMLElement {
  const block = el('div', 'rail-block');
  block.append(el('p', 'label', 'Channels · site'));
  const status = el('p', 'small', demo() ? 'Slack connected · Teams connected.' : 'Checking…');
  const slack = field('Slack incoming webhook · https://hooks.slack.com/services/…');
  const teams = field('Teams workflow webhook · https://….webhook.office.com/…');
  const signing = field('Slack signing secret', 'password');
  const inbound = el('p', 'small muted', '');
  const show = (s: ChannelSettings): void => {
    status.textContent = `${s.slack ? 'Slack connected' : 'Slack not connected'} · ${s.teams ? 'Teams connected' : 'Teams not connected'} · ${s.signing ? 'signing secret set' : 'no signing secret'}.`;
    inbound.textContent = s.inbound ? `Interactivity request URL: ${s.inbound}` : '';
  };
  const refresh = async (): Promise<void> => { if (!demo()) show((await invoke('channelSettings')) as ChannelSettings); };
  const save = linkButton('Save', async () => {
    if (demo()) { status.textContent = 'Saved.'; return; }
    const payload: Record<string, unknown> = { siteUrl };
    if (slack.value.trim()) payload.slackUrl = slack.value.trim();
    if (teams.value.trim()) payload.teamsUrl = teams.value.trim();
    if (signing.value.trim()) payload.signingSecret = signing.value.trim();
    if (Object.keys(payload).length === 1) return;
    const r = (await invoke('channelSet', payload)) as { error?: string; delivered?: { slack?: boolean; teams?: boolean } };
    if (r.error) { status.textContent = r.error; return; }
    const failed = Object.entries(r.delivered ?? {}).filter(([, ok]) => !ok).map(([k]) => k);
    if (failed.length) { status.textContent = `Test post to ${failed.join(' and ')} failed · check the URL`; return; }
    slack.value = teams.value = signing.value = '';
    await refresh();
  });
  const disconnect = linkButton('Disconnect all', async () => { if (demo()) return; await invoke('channelSet', { slackUrl: '', teamsUrl: '', signingSecret: '' }); await refresh(); });
  const row = el('div', 'compose-actions'); row.append(save, disconnect);
  block.append(status, slack, teams, signing, row, inbound);
  void refresh();
  return block;
}
// Collapsed by default: pairing is done once, and the rail is for the page.
function channelsMine(): HTMLElement {
  const block = el('details', 'rail-block');
  block.append(el('summary', 'label', 'Slack pairing'));
  const status = el('p', 'small', demo() ? 'Linked as U02ABCDEF' : 'Checking…');
  const code = field('Pairing code from Slack, or your member ID', 'text');
  const found = el('p', 'small'); found.hidden = true;
  const show = (s: ChannelSettings): void => {
    status.textContent = s.slackUserId ? `Linked as ${s.slackUserId}` : 'Your Slack is not linked';
    found.replaceChildren(); found.hidden = !s.suggested;
    if (s.suggested) {
      const id = s.suggested.slackUserId;
      const use = linkButton('Use it', () => { void (async () => { const r = (await invoke('pairSlack', { slackUserId: id })) as { error?: string }; if (r.error) status.textContent = r.error; await refresh(); })(); });
      found.append(document.createTextNode(`Found your Slack link from ${s.suggested.from}: ${id} · `), use);
    }
  };
  const refresh = async (): Promise<void> => { if (!demo()) show((await invoke('channelSettings')) as ChannelSettings); };
  const link = linkButton('Link', async () => {
    if (demo()) { status.textContent = 'Linked.'; return; }
    if (!code.value.trim()) return;
    const r = (await invoke('pairSlack', { slackUserId: code.value.trim() })) as { error?: string; replayed?: string };
    if (r.error) { status.textContent = r.error; return; }
    code.value = '';
    await refresh();
    if (r.replayed) status.textContent = `${r.replayed} ${status.textContent}`;
  });
  const unlink = linkButton('Unlink me', async () => { if (demo()) return; await invoke('pairSlack', { slackUserId: '' }); await refresh(); });
  const row = el('div', 'compose-actions'); row.append(link, unlink);
  block.append(status, found, code, row, el('p', 'small muted', 'Press Approve in Slack, then paste the code here.'));
  block.addEventListener('toggle', () => { if (block.open) void refresh(); }, { once: true });
  return block;
}

// The rail for one change, in the order its reader asks: an approver meets their own approval first, the proposer the
// state and their moves, anyone else the facts. Then conflicts, every approval, and the publish.
function proposalRail(p: Proposal): HTMLElement[] {
  const page = data!.page;
  const me = data!.me;
  const { approved, pending, ready, objected } = reviewState(p) as { approved: Reviewer[]; pending: Reviewer[]; ready: boolean; objected: Reviewer[] };
  const isAuthor = p.authorId === me.accountId;
  const mine = p.reviewers.find((r) => r.accountId === me.accountId);
  const selfBlocked = isAuthor && p.reviewers.length > 1;   // the proposer approves alone or not at all
  const stateText = p.merged ? `Published as version ${p.merged.version}`
    : p.withdrawn ? `Withdrawn by ${p.withdrawn.by} · ${when(p.withdrawn.at)}`
    : p.scheduled ? (p.scheduled.error ? 'Publish stopped' : `Approved · publishes ${longDate(p.scheduled.at)}`)
    : p.held ? 'AI draft · no approvers yet'
    : objected.length ? `Objection from ${objected.map(roleOf).join(' and ')}`
    : ready ? `Ready to publish · effective ${longDate(p.effectiveDate)}`
    : `Waiting on ${pending.map(roleOf).join(' and ')}`;
  const queue = queueOf();
  const place = queue.find((q) => q.proposalId === p.id);
  const ahead = place ? queue.filter((q) => q.position < place.position) : [];
  const mnote = el('p', 'small');
  const out: HTMLElement[] = [];

  // Your approval: the one decision, with the read gate and the no. Hidden once this wording is approved.
  const approvalBlock = (): HTMLElement | null => {
    if (!mine || !isOpen(p) || p.held) return null;
    const box = el('div', 'rail-block review');
    if (selfBlocked) {
      box.append(el('p', 'label', 'Your approval'), el('p', undefined, `You proposed this · ${p.reviewers.filter((r) => r.accountId !== me.accountId).map(roleOf).join(' and ')} decide`));
      return box;
    }
    const myObjection = p.objections?.[me.accountId];
    const myApproval = p.approvals[me.accountId];
    if (!myObjection && !pending.some((r) => r.accountId === me.accountId)) return null;
    const note = el('p', 'small');
    box.append(el('p', 'label', `Your approval · ${roleOf(mine)}`));
    if (myObjection) box.append(el('p', undefined, `You objected · ${when(myObjection.at)} · “${myObjection.reason}”`));
    else if (myApproval && myApproval.revision !== p.revision) box.append(el('p', undefined, 'You approved the earlier wording'));
    const read = p.changes.filter((_, i) => seen.has(`${p.id}:${i}`)).length;
    const allRead = read >= p.changes.length;
    const left = p.changes.length - read;
    const approveButton = button(allRead ? 'Approve this wording' : `Approve · ${left} sentence${left === 1 ? '' : 's'} to read first`, async () => { const err = await act('approve', { proposalId: p.id }, () => { if (p.objections) delete p.objections[me.accountId]; p.approvals[me.accountId] = { name: me.displayName, revision: p.revision, at: new Date().toISOString() }; }); if (err) note.textContent = err; }, myObjection ? 'button' : 'button primary');
    approveButton.disabled = !allRead;
    // Each press scrolls to the next marked sentence, wrapping; the dwell on each one is what unlocks Approve.
    if (!allRead) box.append(button('Show next sentence', () => { const i = jumpAt % p.changes.length; jumpAt += 1; document.getElementById(`change-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 'link'));
    const objectForm = el('div', 'compose form'); objectForm.style.display = 'none';
    const reason = el('textarea'); reason.rows = 2; reason.placeholder = 'Why not, in one line';
    const send = button('Object', async () => { const err = await act('object', { proposalId: p.id, reason: reason.value.trim() }, () => { p.objections = { ...(p.objections ?? {}), [me.accountId]: { name: me.displayName, role: mine.role, reason: reason.value.trim(), at: new Date().toISOString() } }; delete p.approvals[me.accountId]; }); if (err) note.textContent = err; }, 'button');
    const objectRow = el('div', 'compose-actions'); objectRow.append(send, button('Cancel', () => { objectForm.style.display = 'none'; }, 'link'));
    objectForm.append(reason, objectRow);
    const actions = el('div', 'compose-actions');
    if (myObjection) actions.append(button('Withdraw my objection', async () => { const err = await act('withdrawObjection', { proposalId: p.id }, () => { if (p.objections) delete p.objections[me.accountId]; }); if (err) note.textContent = err; }, 'button primary'), approveButton);
    else actions.append(approveButton, button('Object', () => { objectForm.style.display = ''; reason.focus(); }, 'link'));
    box.append(actions, objectForm, note);
    return box;
  };

  // Change: the state, the facts, and for the proposer the catch-up and their two moves.
  const changeBlock = (lead: boolean): HTMLElement => {
    const box = el('div', lead ? 'rail-block status' : 'rail-block');
    box.append(el('p', 'label', 'Change'), el('h2', 'rail-title', stateText));
    const kv = el('dl', 'kv');
    const row = (k: string, v: string | HTMLElement): void => { kv.append(el('dt', undefined, k)); const dd = el('dd'); if (typeof v === 'string') dd.textContent = v; else dd.append(v); kv.append(dd); };
    row('By', `${p.author} · ${when(p.createdAt)}`);
    if (p.draftedBy) row('Drafted by', p.draftedBy);
    if (p.reason) row('Why', p.reason);
    row('Effective', longDate(p.effectiveDate));
    const show = el('a', undefined, `Show ${changeCount(p.changes.length)}`); show.href = '#change-0';
    show.addEventListener('click', (e) => { e.preventDefault(); document.getElementById('change-0')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    row('On the page', show);
    if (ahead.length) row('After', ahead.map((q) => `“${q.title}” · ${longDate(q.effectiveDate)}`).join(', '));
    const behind = p.stale && isOpen(p) && !p.scheduled;
    if (behind) row('Page', `now version ${page.version}`);
    box.append(kv);
    if (behind && isAuthor) box.append(button(`Catch up to version ${page.version}`, async () => { const err = await act('rebase', { proposalId: p.id }, () => { p.baseVersion = page.version; p.stale = false; }); if (err) mnote.textContent = err; }));
    // The proposer's two moves while it is open: reword it from the page draft, or take it back.
    if (isAuthor && isOpen(p) && !p.scheduled) {
      const anote = el('p', 'small');
      const cleared = Object.keys(p.approvals).length;
      const reword = button(cleared ? `Reword · clears ${cleared} approval${cleared === 1 ? '' : 's'}` : 'Reword from your edits', async () => {
        const err = await act('revise', { proposalId: p.id }, () => { p.changes = demoDraftChanges(); p.revision += 1; p.approvals = {}; p.objections = {}; });
        if (err) anote.textContent = err;
      });
      const confirm = el('div', 'compose-actions'); confirm.style.display = 'none';
      confirm.append(el('span', 'small', 'Withdraw it?'), button('Yes, withdraw', async () => {
        const err = await act('withdraw', { proposalId: p.id }, () => { p.withdrawn = { at: new Date().toISOString(), by: me.displayName, byId: me.accountId }; const row = pagesList.find((r) => String(r.pageId) === String(pageId)); if (row && row.open > 0) row.open -= 1; });
        if (err) anote.textContent = err;
      }, 'link'), button('Keep it', () => { confirm.style.display = 'none'; }, 'link'));
      const actions = el('div', 'compose-actions');
      actions.append(reword, button('Withdraw', () => { confirm.style.display = ''; }, 'link'));
      box.append(actions, confirm, anote);
    }
    box.append(mnote);
    return box;
  };

  // Conflict: another live change edits the same sentence. The proposer answers it; anyone else sees who will.
  const conflictBlock = (): HTMLElement | null => {
    const live = new Set(data!.proposals.filter((x) => !x.merged && !x.withdrawn).map((x) => x.id));
    const clashes = (p.clashes ?? []).filter((c) => live.has(c.proposalId));
    if (!clashes.length || p.merged || p.withdrawn) return null;
    const box = el('div', 'rail-block warn');
    box.append(el('p', 'label', 'Conflict'));
    const cnote = el('p', 'small');
    for (const c of clashes) {
      const line = el('p'); const open = el('a', 'clash-title', `“${c.title}”`); open.href = '#';
      open.addEventListener('click', (e) => { e.preventDefault(); boardMode = { kind: 'proposal', id: c.proposalId }; render(); });
      line.append(open, document.createTextNode(' also changes this sentence'));
      box.append(line, el('q', 'picked-q', c.sentence));
      if (c.kept) box.append(el('p', 'small', `Kept · ${when(c.kept)}`));
      else if (isAuthor && isOpen(p) && !p.scheduled) {
        const actions = el('div', 'compose-actions');
        actions.append(
          button('Drop my sentence', async () => { const err = await act('resolveClash', { proposalId: p.id, otherId: c.proposalId, action: 'drop' }, () => { p.changes = p.changes.filter((x) => x.oldText !== c.sentence); p.revision += 1; p.approvals = {}; p.clashes = (p.clashes ?? []).filter((x) => x.proposalId !== c.proposalId); }); if (err) cnote.textContent = err; }),
          button('Keep mine', async () => { const err = await act('resolveClash', { proposalId: p.id, otherId: c.proposalId, action: 'keep' }, () => { c.kept = new Date().toISOString(); }); if (err) cnote.textContent = err; }, 'link'));
        box.append(actions);
      } else box.append(el('p', 'small', `${p.author} decides`));
    }
    box.append(cnote);
    return box;
  };

  // Approvals: who has, who has not, in two lines; the print link lives here, with the people it is for.
  const approvalsBlock = (): HTMLElement => {
    const box = el('div', 'rail-block');
    box.append(el('p', 'label', `Approvals · ${approved.length} of ${p.reviewers.length}`));
    const name = (r: Reviewer): string => `${r.name} (${roleOf(r)})`;
    if (approved.length) box.append(el('p', 'small ok', `Approved · ${approved.map((r) => `${name(r)} ${when(p.approvals[r.accountId].at)}`).join(', ')}`));
    const waiting = pending.filter((r) => !p.objections?.[r.accountId]);
    if (waiting.length) box.append(el('p', 'small', `Waiting · ${waiting.map((r) => `${r.name} (${roleOf(r)}${p.approvals[r.accountId] ? ' · earlier wording' : ''})`).join(', ')}`));
    if (objected.length) box.append(el('p', 'small error', `Objected · ${objected.map((r) => `${name(r)}: “${p.objections![r.accountId].reason}”`).join(', ')}`));
    box.append(button('Print for approvers outside Confluence', () => window.print(), 'link'));
    return box;
  };

  const approval = approvalBlock();
  if (approval && !isAuthor) out.push(approval);
  out.push(changeBlock(!approval || isAuthor));
  if (approval && isAuthor) out.push(approval);
  const conflict = conflictBlock();
  if (conflict) out.push(conflict);
  out.push(approvalsBlock());
  if (p.withdrawn || (p.stale && !p.merged && !p.scheduled)) return out; // nothing to publish yet
  const merge = el('div', 'rail-block');
  merge.append(el('p', 'label', p.merged ? 'Published' : 'Publish'));
  if (p.merged) {
    merge.append(el('p', undefined, `Version ${p.merged.version} · by ${p.merged.by}`));
    merge.append(oldDraftLine(p));
  } else if (p.scheduled) {
    // The version it writes counts the queue ahead of it: each earlier publish moves the page one version on.
    merge.append(el('p', 'small', p.scheduled.error ? `Scheduled publish stopped: ${p.scheduled.error}` : `Publishes as version ${page.version + (place?.position ?? 1)} on ${longDate(p.scheduled.at)}.`));
    merge.append(button(`Cancel the ${longDate(p.scheduled.at)} publish`, async () => { const err = await act('unschedule', { proposalId: p.id }, () => { p.scheduled = null; }); if (err) mnote.textContent = err; }, 'link'));
  } else {
    const future = isFuture(p.effectiveDate);
    const b = button(ready ? (future ? `Publish on ${longDate(p.effectiveDate)}` : `Publish as version ${p.baseVersion + 1}`) : `Waiting on ${pending.map(roleOf).join(' and ') || 'review'}`, async () => {
      const result = await actResult('merge', { proposalId: p.id, tzOffsetMinutes: new Date().getTimezoneOffset() }, () => {
        if (future) p.scheduled = { at: p.effectiveDate as string, since: new Date().toISOString(), by: me.displayName, byId: me.accountId };
        else { p.merged = { version: p.baseVersion + 1, at: new Date().toISOString(), by: me.displayName }; data!.page.version = p.baseVersion + 1; draftStatus = { stale: true, basedOnVersion: p.baseVersion }; }
      });
      if (result.error) mnote.textContent = result.error;
      else if (result.draftDiscarded === true) { discarded.add(p.id); render(); }
    }, 'button primary');
    b.disabled = !ready;
    merge.append(b);
  }
  merge.append(mnote);
  out.push(merge);
  return out;
}
// After a merge the proposer's draft still holds the old wording; publishing it later would undo the merge.
function oldDraftLine(p: Proposal): HTMLElement {
  if (discarded.has(p.id)) return el('p', 'small ok', 'The old draft was discarded.');
  const stale = draftStatus?.stale === true;
  const line = el('p', stale ? 'small warn-text' : 'small');
  line.append(document.createTextNode(stale ? 'Old draft still open · discard it · ' : 'Discard the old draft · '));
  const a = el('a', undefined, 'Open the editor'); a.href = `${siteUrl}/wiki/pages/resumedraft.action?draftId=${data!.page.id}`; a.target = '_blank'; a.rel = 'noopener';
  line.append(a);
  return line;
}
// Propose from the draft, in four steps: which sentences, why, when and who, then a read-back before it is sent.
// Only the open step shows its fields; the others fold to one line each with what was entered. The page shows the
// draft's sentences in place with a tick each throughout.
interface Compose { step: number; reached: number; tried: Set<number>; ticks: Set<number>; title: string; why: string; effective: string; reviewers: Reviewer[]; extra: Notify[]; message: string; sendError: string; adoptId?: string }
let compose: Compose | null = null; // the propose form across renders; null until the draft is read
const STEPS = [
  { tag: 'Changes', guide: 'Which sentences change?' },
  { tag: 'Why', guide: 'What is this change, and why?' },
  { tag: 'When and who', guide: 'From when, and who signs it off?' },
  { tag: 'Review', guide: 'Does this read right?' },
];
function composeState(): Compose {
  compose ??= { step: 1, reached: 1, tried: new Set(), ticks: new Set((draft?.changes ?? []).map((_, i) => i)), title: '', why: '', effective: '', reviewers: demo() ? REVIEWERS.map((r) => ({ ...r })) : [], extra: [], message: `A change to ${data!.page.title} needs your review.`, sendError: '' };
  return compose;
}
const tickedChanges = (s: Compose): Change[] => (draft?.changes ?? []).filter((_, i) => s.ticks.has(i));
const ownAndOthers = (s: Compose): boolean => s.reviewers.length > 1 && s.reviewers.some((r) => r.accountId === data!.me.accountId);
// What a step still lacks, as the one line under Next; empty when the step is complete. The date is optional.
function stepMissing(s: Compose, step: number): string {
  if (step === 1) return s.ticks.size ? '' : 'Tick at least one change';
  if (step === 2) return s.title.trim() ? '' : 'Give it a title';
  if (step === 3) {
    if (!s.reviewers.length) return 'Add at least one approver';
    if (ownAndOthers(s)) return 'Approvers: only you, or only other people';
  }
  return '';
}
const firstIncomplete = (s: Compose): number => [1, 2, 3].find((n) => stepMissing(s, n)) ?? 0;
const reviewerLine = (r: Reviewer): string => (r.role.trim() ? `${r.role.trim()} (${r.name})` : r.name);
const changeCount = (n: number): string => `${n} sentence${n === 1 ? '' : 's'}`;
// The folded row's one line: what this step holds so far.
function stepSummary(s: Compose, step: number): string {
  const total = draft?.changes.length ?? 0;
  if (step === 1) return !s.ticks.size ? 'No sentences ticked' : s.ticks.size === total ? changeCount(total) : `${s.ticks.size} of ${total} sentences`;
  if (step === 2) return s.title.trim() || 'No title yet';
  if (step === 3) {
    const date = s.effective ? longDate(s.effective) : 'No date';
    if (!s.reviewers.length) return `${date} · no approvers yet`;
    return `${date} · ${s.reviewers.length === 1 ? reviewerLine(s.reviewers[0]) : s.reviewers.map(roleOf).join(', ')}`;
  }
  return firstIncomplete(s) ? 'Not ready yet' : 'Ready to send';
}
// A Rovo draft becomes a change the moment someone picks its approvers: the form opens on its sentences and title.
function adoptDraft(p: Proposal): void {
  boardMode = { kind: 'propose' }; picked = null;
  draft = { changes: p.changes.map((c) => ({ ...c })) };
  compose = null; const s = composeState(); s.title = p.title; s.why = p.reason; s.adoptId = p.id; s.step = 2; s.reached = 2;
  render();
}
function proposeRail(): HTMLElement[] {
  const page = data!.page;
  if (!draft) { setTimeout(() => void loadDraft(), 0); return [el('p', 'small', 'Reading your unpublished edits…')]; }
  const s = composeState();
  const box = el('div', 'rail-block steps');
  const head = el('div', 'steps-head');
  const bar = el('div', 'steps-bar'); const fill = el('div', 'steps-fill'); fill.style.width = `${(s.step / STEPS.length) * 100}%`; bar.append(fill);
  head.append(bar, el('p', 'small', `Step ${s.step} of ${STEPS.length}`));
  box.append(head);
  const goTo = (n: number): void => { s.step = n; s.reached = Math.max(s.reached, n); s.sendError = ''; render(); };
  const err = el('p', 'small error');
  // After one blocked Next, the line follows the fields as they change.
  const live = (): void => { if (s.tried.has(s.step)) err.textContent = stepMissing(s, s.step); };
  const wrap = (name: string, field: HTMLElement): HTMLLabelElement => { const l = el('label', undefined, name); l.append(field); return l; };
  const text = (value: string, placeholder: string, onInput: (v: string) => void): HTMLInputElement => { const i = el('input'); i.value = value; i.placeholder = placeholder; i.addEventListener('input', () => { onInput(i.value); live(); }); return i; };
  const changesStep = (): HTMLElement[] => [el('p', undefined, draft!.changes.length ? `${draft!.changes.length} unpublished change${draft!.changes.length === 1 ? '' : 's'} · marked on the page` : (draft!.error ?? 'No unpublished edits yet · Edit the page, Close without publishing, come back'))];
  const whyStep = (): HTMLElement[] => [wrap('Title', text(s.title, 'e.g. Raise the meal allowance', (v) => { s.title = v; })), wrap('Why', text(s.why, 'e.g. backlash: fee capped, self-reported', (v) => { s.why = v; }))];
  const whenWhoStep = (): HTMLElement[] => {
    const effective = el('input'); effective.type = 'date'; effective.value = s.effective; effective.addEventListener('input', () => { s.effective = effective.value; });
    const chosen = el('div', 'reviewers');
    const drawChosen = (): void => { chosen.replaceChildren(); for (const r of s.reviewers) { const chip = el('span', 'chip'); const role = el('input', 'role'); role.value = r.role; role.placeholder = 'Approves as (Legal, HR, CFO)'; role.addEventListener('input', () => { r.role = role.value; }); chip.append(document.createTextNode(`${r.name} · `), role, button('×', () => { s.reviewers.splice(s.reviewers.indexOf(r), 1); drawChosen(); live(); }, 'link')); chosen.append(chip); } if (!s.reviewers.length) chosen.append(el('span', 'small', 'No reviewers yet')); };
    drawChosen();
    const search = el('input'); search.placeholder = 'Add an approver by name';
    const results = el('div', 'results');
    search.addEventListener('input', async () => {
      const q = search.value.trim(); results.replaceChildren(); if (q.length < 2) return;
      const seq = ++searchSeq;
      const found = demo() ? REVIEWERS.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => ({ accountId: r.accountId, displayName: r.name })) : ((await invoke('users', { query: q })) as { users: { accountId: string; displayName: string }[] }).users;
      if (seq !== searchSeq) return; results.replaceChildren();
      const seen = new Set<string>();
      for (const u of found) { if (seen.has(u.accountId)) continue; seen.add(u.accountId); results.append(button(u.displayName, () => { if (!s.reviewers.some((r) => r.accountId === u.accountId)) s.reviewers.push({ name: u.displayName, accountId: u.accountId, role: '' }); drawChosen(); results.replaceChildren(); search.value = ''; live(); }, 'link')); }
      if (!seen.size) results.append(el('span', 'small', 'Nobody found by that name'));
    });
    const who = el('div', 'who-reviews'); who.append(chosen, search, results);
    const message = el('textarea'); message.rows = 2; message.value = s.message; message.addEventListener('input', () => { s.message = message.value; });
    // Who else hears about the merge: Jira issues by key, people by name. Issues already on the page are covered and stay.
    const hearChips = el('div', 'reviewers');
    const drawHear = (): void => {
      hearChips.replaceChildren();
      for (const key of pageIssues) { const c = el('span', 'chip covered', key); c.title = 'Already on the page; told when it publishes'; hearChips.append(c); }
      for (const n of s.extra) { const c = el('span', 'chip'); c.append(document.createTextNode(`${n.type === 'issue' ? n.key : n.name} `), button('×', () => { s.extra.splice(s.extra.indexOf(n), 1); drawHear(); }, 'link')); hearChips.append(c); }
      if (!pageIssues.length && !s.extra.length) hearChips.append(el('span', 'small', 'Nobody beyond the approvers yet'));
    };
    drawHear();
    const hearInput = el('input'); hearInput.placeholder = 'An issue key like PAY-512, or a name';
    const hearResults = el('div', 'results');
    const hearNote = el('p', 'small');
    const addIssue = (key: string): void => { if (!pageIssues.includes(key) && !s.extra.some((n) => n.type === 'issue' && n.key === key)) s.extra.push({ type: 'issue', key }); drawHear(); hearResults.replaceChildren(); hearInput.value = ''; hearNote.textContent = ''; };
    hearInput.addEventListener('input', async () => {
      const q = hearInput.value.trim(); hearResults.replaceChildren(); hearNote.textContent = ''; if (q.length < 2) return;
      const key = q.toUpperCase();
      if (ISSUE_KEY.test(key)) { hearResults.append(button(`Notify ${key}`, () => addIssue(key), 'link')); return; }
      const seq = ++searchSeq;
      const found = demo() ? REVIEWERS.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => ({ accountId: r.accountId, displayName: r.name })) : ((await invoke('users', { query: q })) as { users: { accountId: string; displayName: string }[] }).users;
      if (seq !== searchSeq) return; hearResults.replaceChildren();
      const shown = new Set<string>();
      for (const u of found) { if (shown.has(u.accountId)) continue; shown.add(u.accountId); hearResults.append(button(u.displayName, () => { if (!s.extra.some((n) => n.type === 'user' && n.accountId === u.accountId)) s.extra.push({ type: 'user', accountId: u.accountId, name: u.displayName }); drawHear(); hearResults.replaceChildren(); hearInput.value = ''; }, 'link')); }
      if (!shown.size) hearResults.append(el('span', 'small', 'Nobody found by that name'));
    });
    hearInput.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const key = hearInput.value.trim().toUpperCase(); if (ISSUE_KEY.test(key)) addIssue(key); else hearNote.textContent = 'Not an issue key like PAY-512'; });
    const hear = el('div', 'who-reviews'); hear.append(hearChips, hearInput, hearResults, hearNote);
    return [wrap('Effective from', effective), wrap('Approvers', who), wrap('Also notify', hear), wrap('Message to approvers', message)];
  };
  // The read-back: what will be sent, the comment the reviewers get (the same lines the app posts on the page), and a
  // checklist whose amber links go back to the step that still needs something.
  const reviewStep = (): HTMLElement[] => {
    // The read-back says it once: what, when, who. Only what is missing is listed; the comment sits behind a disclosure.
    const n = tickedChanges(s).length;
    const title = s.title.trim();
    const told = [...pageIssues, ...s.extra.map((x) => (x.type === 'issue' ? x.key : x.name))];
    const out: HTMLElement[] = [];
    out.push(el('p', 'readback-title', title || 'No title yet'));
    out.push(el('p', undefined, `${changeCount(n)} · ${s.effective ? `effective ${longDate(s.effective)}` : 'publishes on approval'}`));
    out.push(el('p', undefined, s.reviewers.length ? `Approvers: ${s.reviewers.map(reviewerLine).join(', ')}` : 'No approvers yet'));
    if (told.length) out.push(el('p', 'small', `Also notified: ${told.join(', ')}`));
    const comment = el('blockquote', 'comment-preview');
    if (s.message.trim() && s.reviewers.length) {
      comment.append(el('p', undefined, s.message.trim()), el('p', undefined, `Approvers: ${s.reviewers.map((r) => `@${r.name}`).join(' ')}`));
      const users = s.extra.filter((x) => x.type === 'user');
      if (users.length) comment.append(el('p', undefined, `Also notified: ${users.map((u) => `@${u.name}`).join(' ')}`));
      const last = el('p', undefined, `“${title}” · ${changeCount(n)}`);
      if (data!.board) { const a = el('a', undefined, 'board link'); a.href = data!.board; a.target = '_blank'; a.rel = 'noopener'; last.append(document.createTextNode(' · '), a); }
      comment.append(last);
    } else comment.append(el('p', 'small', 'No message · approvers are not notified'));
    const more = el('details', 'comment-details'); more.append(el('summary', 'small', 'Comment approvers will get'), comment);
    out.push(more);
    const rule = ownAndOthers(s);
    const missing: [string, string, number][] = [];
    if (!(n > 0)) missing.push(['a change', 'Tick a change', 1]);
    if (!title) missing.push(['a title', 'Add a title', 2]);
    if (!s.reviewers.length) missing.push(['an approver', 'Add an approver', 3]);
    else if (rule) missing.push(['you or the others, not both', 'Fix the approvers', 3]);
    if (missing.length) {
      const list = el('ul', 'checklist');
      for (const [what, fix, step] of missing) { const li = el('li', 'amber'); li.append(el('span', 'mark', '!'), document.createTextNode(`${what} · `), button(fix, () => goTo(step), 'link')); list.append(li); }
      out.push(list, el('p', 'closing amber-text', `Still needs: ${missing.map(([w]) => w).join(', ')}`));
    } else out.push(el('p', 'closing ok', 'Ready to send'));
    return out;
  };
  const content = [changesStep, whyStep, whenWhoStep, reviewStep];
  STEPS.forEach((def, i) => {
    const n = i + 1;
    const finished = n !== s.step && n <= s.reached && n < STEPS.length && !stepMissing(s, n);
    const tag = el('span', `step-tag${finished ? ' done' : ''}`, `${finished ? '✓ ' : ''}${def.tag}`);
    if (n === s.step) { const card = el('div', 'step open'); card.append(tag, el('p', 'step-guide', def.guide), ...content[i]()); box.append(card); return; }
    if (n <= s.reached) { const row = button('', () => goTo(n), 'step-row'); row.append(tag, el('span', 'step-sum', stepSummary(s, n)), el('span', 'step-edit', 'Edit')); box.append(row); return; }
    const row = el('div', 'step-row faint'); row.append(tag, el('span', 'step-sum', def.guide)); box.append(row);
  });
  const send = async (): Promise<void> => {
    const bad = firstIncomplete(s);
    if (bad) { s.tried.add(bad); goTo(bad); return; }
    const list = tickedChanges(s);
    const notify: Notify[] = [...pageIssues.map((key): Notify => ({ type: 'issue', key })), ...s.extra];
    const payload = { title: s.title.trim(), changes: list, reviewers: s.reviewers.map((r) => ({ ...r, role: r.role.trim() })), effectiveDate: s.effective || null, reason: s.why.trim(), message: s.message.trim(), notify, ...(s.adoptId ? { adoptId: s.adoptId } : {}) };
    if (demo()) { const id = s.adoptId ?? `1-${data!.proposals.length + 3}`; const fresh = { id, pageId: '1', baseVersion: page.version, author: data!.me.displayName, authorId: data!.me.accountId, revision: 1, approvals: {}, held: false, createdAt: new Date().toISOString(), merged: null, scheduled: null, ...payload }; data!.proposals = withClashes(s.adoptId ? data!.proposals.map((x) => (x.id === id ? fresh : x)) : [...data!.proposals, fresh], id); boardMode = { kind: 'proposal', id }; draft = null; compose = null; render(); return; }
    const result = (await invoke('propose', { pageId, ...payload })) as { error?: string; notified?: boolean; proposal?: Proposal };
    if (result.error) { s.sendError = result.error; err.textContent = result.error; return; }
    draft = null; compose = null; await reload();
    boardMode = result.proposal ? { kind: 'proposal', id: result.proposal.id } : { kind: 'read' };
    render();
    if (!result.notified && payload.message) panel.prepend(el('p', 'error', 'Sent · approvers not notified · tell them yourself'));
  };
  const actions = el('div', 'steps-actions');
  actions.append(button('Cancel', () => { boardMode = { kind: 'read' }; draft = null; compose = null; render(); }, 'link'));
  const nav = el('div', 'steps-nav');
  if (s.step > 1) nav.append(button('Back', () => goTo(s.step - 1), 'button'));
  if (s.step < STEPS.length) nav.append(button('Next', () => { const m = stepMissing(s, s.step); if (m) { s.tried.add(s.step); err.textContent = m; return; } goTo(s.step + 1); }, 'button'));
  else nav.append(button('Send for approval', () => void send(), 'button primary'));
  actions.append(nav);
  err.textContent = s.sendError || (s.tried.has(s.step) ? stepMissing(s, s.step) : '');
  box.append(actions, err);
  return [box];
}
// Every open change across pages still waiting on someone, longest wait first; a row opens the change.
function reportView(): HTMLElement {
  const wrap = el('div', 'doc-wrap');
  wrap.append(el('h1', 'title', 'Waiting on someone'));
  if (!report.length) { wrap.append(el('p', 'small', 'Nothing is waiting.')); return wrap; }
  const table = el('table', 'report');
  const head = el('tr'); for (const h of ['Page', 'Change', 'Waiting on', 'Days']) head.append(el('th', undefined, h)); table.append(head);
  for (const r of report) {
    const tr = el('tr', r.late ? 'late-row' : undefined);
    tr.append(el('td', undefined, r.pageTitle));
    const td = el('td'); const open = el('a', undefined, `“${r.title}” · ${r.author}`); open.href = '#';
    open.addEventListener('click', async (e) => { e.preventDefault(); pageId = r.pageId; picked = null; if (!demo()) await reload(); boardMode = { kind: 'proposal', id: r.proposalId }; render(); });
    td.append(open); tr.append(td);
    tr.append(el('td', undefined, r.pending.map((x) => x.role ? `${x.role} (${x.name})` : x.name).join(', ')));
    const days = el('td', undefined, String(r.days)); if (r.late) days.append(el('span', 'late', 'late')); tr.append(days);
    table.append(tr);
  }
  wrap.append(table, el('p', 'small', 'Late after seven days without an answer.'));
  return wrap;
}
// The byline popup: where this page's proposals stand, and the way to the board.
function popupView(): HTMLElement[] {
  document.body.classList.add('popup');
  const open = data!.proposals.filter(isOpen);
  const v = data!.page.version;
  // First line: what is in force and who signed it, from the last merge; without one, the version alone.
  const f = data!.inForce;
  const inForce = el('p', 'in-force', f && f.version === v
    ? `Version ${v} · approved by ${f.approvals.map((a) => `${a.role} (${a.name})`).join(', ') || 'nobody on record'} · effective ${longDate(f.effectiveDate)}`
    : `Version ${v} in force`);
  const row = el('div', 'popup-row');
  row.append(button(open.length ? `Open the board · ${open.length} open` : 'Open the board', () => void openBoard(), 'button primary'));
  const status = el('p', 'small', open.length
    ? open.map((p) => `“${p.title}” · ${p.author} · ${p.scheduled ? `effective ${longDate(p.scheduled.at)}` : reviewState(p).ready ? 'ready to publish' : `waiting on ${reviewState(p).pending.map(roleOf).join(' and ')}`}`).join(' · ')
    : 'No open changes');
  // One line for the read receipt: the popup has a fixed height, so the full box lives on the board.
  const mine = (data!.acks ?? {})[data!.me.accountId];
  const ack = mine?.version === v ? el('p', 'small ok', `✓ You read version ${v} on ${when(mine.at)}`) : button(`I’ve read version ${v}`, async () => { await act('ack', { version: v }, () => { data!.acks[data!.me.accountId] = { name: data!.me.displayName, version: v, at: new Date().toISOString() }; }); }, 'link');
  const decisions = data!.decisions?.length ?? 0;
  if (decisions) status.append(document.createTextNode(` · ${decisions} Jira decision${decisions === 1 ? '' : 's'}`));
  return [inForce, row, status, ack];
}

function render(): void {
  if (surface === 'board') { panel.replaceChildren(el('p', 'crumbs', 'Policy review'), ...boardView()); return; }
  if (data && surface === 'popup') panel.replaceChildren(...popupView());
}

load().catch((error: Error) => panel.replaceChildren(el('p', 'error', `Couldn’t read this page. ${error.message} · reload to retry`)));
