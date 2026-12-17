// Policy review: a proposal is a pull request for a page. The current version stays in force while the proposal is
// reviewed; approvals bind to the exact wording; the merge writes the page once, with a receipt and an effective date.
// Rule for every screen: the context for the next action is already there on arrival.
import './panel.css';
import qrcode from 'qrcode-generator';
import { intentLine as intentLineUntyped, verifyCode as verifyCodeUntyped, base32Encode as base32EncodeUntyped, otpauthUri as otpauthUriUntyped, SIGN_ERRORS } from '../../../src/signing.js';
const intentLine = intentLineUntyped as (r: { role: string; name: string }) => string;
type Hmac = (key: Uint8Array, msg: Uint8Array) => Promise<Uint8Array>;
const verifyCode = verifyCodeUntyped as (a: { secret: string | null; code: string; now: number; lastStep: number | null }, hmac: Hmac) => Promise<{ ok: boolean; step?: number; reason?: string }>;
const base32Encode = base32EncodeUntyped as (b: Uint8Array) => string;
const otpauthUri = otpauthUriUntyped as (a: { secret: string; account: string; issuer: string }) => string;
const signErrors = SIGN_ERRORS as Record<string, string>;
// Web Crypto HMAC-SHA1, for the demo's own check; the live check runs on the server.
const hmacSha1: Hmac = async (key, msg) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']), msg as BufferSource));
import { headline as headlineUntyped } from '../../../src/delivery.js';
const headline = headlineUntyped as (event: string, p: { changes: Change[]; reviewers: Reviewer[]; approvals: Record<string, unknown>; objections: Record<string, unknown>; revision: number; effectiveDate: string | null; author?: string }) => string;
import { statusLine as statusLineUntyped, diffTokens as diffTokensUntyped, inCreationOrder as inCreationOrderUntyped, inReceiptOrder as inReceiptOrderUntyped } from '../../../src/proposals.js';
const statusLine = statusLineUntyped as (a: { toRead: { title: string; dueDate: string | null }[]; waiting: { days: number }[]; mine: SentRow[]; today: string }) => string[];
import { allOk as allOkUntyped, blame as blameUntyped, clashesFor as clashesForUntyped, moneyChanges as moneyChangesUntyped, objectionNotes as objectionNotesUntyped, objectionText as objectionTextUntyped, publishCalendar as publishCalendarUntyped, queueFor as queueForUntyped, questions as questionsUntyped, reviewProgress as reviewProgressUntyped, review as reviewUntyped, verdictsAt as verdictsAtUntyped, reviewState as reviewStateUntyped, reviewerFor as reviewerForUntyped, addMonths as addMonthsUntyped, replaceEverywhere as replaceEverywhereUntyped, decisionsAfter as decisionsAfterUntyped, swapInList as swapInListUntyped, revise as reviseUntyped, sentBy as sentByUntyped, signedCopy as signedCopyUntyped, signedSentences as signedSentencesUntyped, waitingReport as waitingReportUntyped, withClashes as withClashesUntyped, wordingAt as wordingAtUntyped, railWarnings as railWarningsUntyped, receiptsCheckText as receiptsCheckTextUntyped, unrecordedVersionLabel as unrecordedVersionLabelUntyped, overdueTone as overdueToneUntyped, mustReadState as mustReadStateUntyped, mustReadChange as mustReadChangeUntyped, keepInPeriod as keepInPeriodUntyped, dueDateResults as dueDateResultsUntyped, chainAppend as chainAppendUntyped, verifyChain as verifyChainUntyped, effectiveAudience as effectiveAudienceUntyped, waitsOn as waitsOnUntyped, titleAmountMismatch as titleAmountMismatchUntyped, chainLine as chainLineUntyped, selfApproved as selfApprovedUntyped, carriedOverLine as carriedOverLineUntyped, carriedOverReceipts as carriedOverReceiptsUntyped, carryOverError as carryOverErrorUntyped, changeEvents as changeEventsUntyped, historySteps as historyStepsUntyped, draftDrift as draftDriftUntyped, driftLine as driftLineUntyped, withdrawObjection as withdrawObjectionUntyped, clearStopped as clearStoppedUntyped, outsideWho as outsideWhoUntyped, readsIn as readsInUntyped, AUDIT_RECORD_LINE, CARRY_SOURCES } from '../../../src/proposals.js';
type Check = NonNullable<Data['receiptsCheck']>;
const railWarnings = railWarningsUntyped as (a: { receiptsCheck: Data['receiptsCheck'] | undefined; outside: Outside[] }) => { receipts: string[] | null; outside: Outside[] };
const receiptsCheckText = receiptsCheckTextUntyped as (c: Check) => string;
const unrecordedVersionLabel = unrecordedVersionLabelUntyped as (v: number, receiptVersions: number[]) => string;
const overdueTone = overdueToneUntyped as (dueDate: string | null, today: string) => 'warn' | 'error' | null;
const mustReadState = mustReadStateUntyped as (ack: Ack | undefined, version: number, due: string | null, today: string) => string;
const mustReadChange = mustReadChangeUntyped as (log: AudienceLogEntry[] | undefined) => AudienceLogEntry | null;
const keepInPeriod = keepInPeriodUntyped as (row: { type: string; at: string }, range: { from: string; to: string }, today: string) => boolean;
interface DueItem { pageId: string; pageTitle: string; snapshot: MustReadSnapshot }
interface DueResult { pageId: string; pageTitle: string; dueDate: string; version: number; total: number; onTime: number; notRead: string[]; notReadCount: number; groups: { name: string; count: number; read: boolean }[] }
const dueDateResults = dueDateResultsUntyped as (items: DueItem[]) => DueResult[];
const inCreationOrder = inCreationOrderUntyped as (proposals: Proposal[]) => Proposal[];
const inReceiptOrder = inReceiptOrderUntyped as (receipts: Receipt[]) => Receipt[];
interface ChainRecord { n: number; prev: string | null; entry: Record<string, unknown>; hash: string }
interface ChainCheck { ok: boolean; count: number; brokenAt: number | null; earlier?: number }
const chainAppend = chainAppendUntyped as (chain: ChainRecord[], entry: Record<string, unknown>, sha: (t: string) => Promise<string>) => Promise<ChainRecord[]>;
const verifyChain = verifyChainUntyped as (chain: ChainRecord[], sha: (t: string) => Promise<string>) => Promise<ChainCheck>;
interface Group { id: string; name: string; members?: Person[] | null }
const effectiveAudience = effectiveAudienceUntyped as (named: Person[], groups: Group[]) => (Person & { via?: string })[];
const shaHex = async (text: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const revise = reviseUntyped as (p: Proposal, changes: Change[], at: string, restated?: { title?: string; reason?: string }) => Proposal;
const waitsOn = waitsOnUntyped as (row: ReportRow, accountId: string) => boolean;
const titleAmountMismatch = titleAmountMismatchUntyped as (p: { title: string; changes: Change[] }) => string[];
const chainLine = chainLineUntyped as (c: ChainCheck | null) => string | null;
const reviewerForRaw = reviewerForUntyped as (p: Proposal, accountId: string, standing?: Record<string, Delegate>) => { reviewer: Reviewer; delegate: Delegate | null } | null;
const reviewerFor = (p: Proposal, accountId: string): { reviewer: Reviewer; delegate: Delegate | null } | null => reviewerForRaw(p, accountId, data?.standing ?? {});
const questions = questionsUntyped as (p: Proposal) => { index: number; by: Reviewer; question: string; answer: Answer | null }[];
const moneyChanges = moneyChangesUntyped as (changes: Change[]) => { from: string | null; to: string; pct: number | null }[];
const publishCalendar = publishCalendarUntyped as (pages: { pageId: string; title: string; proposals: Proposal[] }[]) => CalendarRow[];
const selfApproved = selfApprovedUntyped as (r: { proposedBy?: string; proposedById?: string }, a: Signoff) => boolean;
const reviewState = reviewStateUntyped as (p: Proposal) => { approved: Reviewer[]; pending: Reviewer[]; ready: boolean };
const outsideWho = outsideWhoUntyped as (x: OutsideStamp) => string;
const blame = blameUntyped as (receipts: Receipt[], text: string) => Receipt | null;
const carriedOverLine = carriedOverLineUntyped as (r: Receipt, dayOf?: (iso: string) => string) => string;
const changeEvents = changeEventsUntyped as (p: Proposal) => { type: string; at: string; revision: number; by: string; byId: string; role?: string; detail: string; state: string }[];
type HistoryStep = { type: string; at: string; by: string; when: string; detail: string; open?: boolean };
const historySteps = historyStepsUntyped as (p: Proposal, o: { now: string; dayOf: (iso: string) => string }) => HistoryStep[];
type Drift = { kind: 'differs' | 'extra' | 'missing'; oldText: string | null; approved?: string; draft?: string };
const draftDrift = draftDriftUntyped as (approved: Change[], draft: Change[]) => Drift[];
const driftLine = driftLineUntyped as (drift: Drift[]) => string;
const withdrawObjection = withdrawObjectionUntyped as (p: Proposal, accountId: string, at: string, how?: string) => Proposal;
const carriedOverReceipts = carriedOverReceiptsUntyped as (a: { pageId: string; version: number; blocks: Block[]; source: string; approvers: Reviewer[]; approvedOn: string; link: string; by: string; byId: string; at: string; storageSha: string }) => Receipt[];
const carryOverError = carryOverErrorUntyped as (a: { receipts: Receipt[]; proposals: Proposal[]; source: string; approvers: Reviewer[]; approvedOn: string; today: string }) => string | null;
const queueFor = queueForUntyped as (proposals: Proposal[]) => QueueItem[];
const withClashes = withClashesUntyped as (proposals: Proposal[], id: string) => Proposal[];
const clashesFor = clashesForUntyped as (p: { id: string; changes: Change[] }, others: Proposal[]) => Clash[];
const wordingAt = wordingAtUntyped as (p: Proposal, revision: number) => Change[] | null;
const replaceEverywhere = replaceEverywhereUntyped as (pages: { pageId: string; title: string; proposals: Proposal[] }[], fromId: string, to: { accountId: string; name: string }, canEdit: (pageId: string) => boolean) => { pages: { pageId: string; title: string; proposals: Proposal[] }[]; replaced: { pageId: string; proposalId: string; author: string }[]; skipped: number };
const signedCopy = signedCopyUntyped as (a: { pageTitle: string; proposal: Proposal; accountId: string; sha256?: string | null }) => string | null;
const swapInList = swapInListUntyped as (list: Reviewer[], fromId: string, to: { accountId: string; name: string }) => Reviewer[];
const addMonthsTo = addMonthsUntyped as (day: string, months: number) => string;
const decisionsAfter = decisionsAfterUntyped as (d: Decision[], a: { version: number; versionAt?: string | null; check?: Data['decisionCheck'] }) => Decision[];
const signedSentences = signedSentencesUntyped as (p: Proposal, accountId: string) => string | null;
// The viewer's own live changes across pages; `stuck` says why one can never publish.
interface SentRow { pageId: string; pageTitle: string; proposalId: string; title: string; state: string; stuck: string | null; publishesAt: string | null; since: string; sentAt?: string; remindable?: boolean; remindedAt?: string | null; remindedCommentId?: string | null; staleTitle?: string[] }
const sentBy = sentByUntyped as (pages: { pageId: string; title: string; proposals: Proposal[] }[], accountId: string) => SentRow[];
// One verdict on one sentence; a question is not a verdict.
interface Verdict { verdict: 'ok' | 'no' | 'wording' | 'ask'; reason?: string; wording?: string; question?: string; used?: boolean; at: string }
interface Answer { text: string; by: string; byId: string; at: string }
interface Delegate { accountId: string; name: string; until?: string | null }
// An approved change waiting for its date, from the pages resolver: the publish calendar.
interface CalendarRow { pageId: string; pageTitle: string; proposalId: string; title: string; author: string; at: string }
interface Progress { total: number; reviewed: number; unreviewed: number; ok: number; no: number; wording: number; asked: number; sentences: Record<string, Verdict> }
const reviewProgress = reviewProgressUntyped as (p: Proposal, accountId: string) => Progress;
// One approver's verdicts at this revision; an approval with no ticks reads as every sentence ticked.
const clearStopped = clearStoppedUntyped as (p: Proposal, by: { at: string; by: string; byId: string }, how: string) => Proposal;
const verdictsAt = verdictsAtUntyped as (p: Proposal, accountId: string) => Record<string, Verdict>;
const review = reviewUntyped as (p: Proposal, reviewer: Reviewer, index: number, v: { verdict: Verdict['verdict'] | 'clear'; reason?: string; wording?: string }, at: string) => Proposal;
const allOk = allOkUntyped as (p: Proposal, accountId: string) => boolean;
const objectionText = objectionTextUntyped as (p: Proposal, accountId: string) => string;
const objectionNotes = objectionNotesUntyped as (p: Proposal, accountId: string) => { index: number; verdict: 'no' | 'wording'; text: string }[];
const waitingReport = waitingReportUntyped as (pages: { pageId: string; title: string; proposals: Proposal[] }[], now: string, days?: number, standing?: Record<string, Delegate>) => ReportRow[];
// One open change still waiting on someone, from the pages resolver; late after seven days.
interface ReportRow { pageId: string; pageTitle: string; proposalId: string; title: string; author: string; authorId?: string; authorMayApprove?: boolean; pending: { name: string; role: string; accountId?: string; delegate?: string | null }[]; objectedBy?: string[]; since: string; days: number; late: boolean; remindedAt?: string | null; remindedCommentId?: string | null; reminderFailedAt?: string | null; amount?: { text: string; delta: number } | null; what?: string }
import { blocksOf as blocksOfUntyped, diffBlocks as diffBlocksUntyped, withJiraKeys } from '../../../src/storage-text.js';
const blocksOf = blocksOfUntyped as (storage: string) => Block[];
const diffBlocks = diffBlocksUntyped as (before: Block[], after: Block[]) => Change[];

interface Block { tag: string; text: string; heading: string; index: number }
interface Reviewer { name: string; accountId: string; role: string }
interface Change { oldText: string | null; newText: string; after?: string; atStart?: boolean; occurrence?: number }
// A clash: another live proposal changes the same sentence, so whichever publishes second will stop.
interface Clash { proposalId: string; title: string; sentence: string; kept?: string }
// The page's publish queue, in the order the app will write it.
interface QueueItem { proposalId: string; title: string; effectiveDate: string; position: number }
interface Approval { name: string; revision: number; at: string; via?: string; byId?: string; for?: string; signature?: { method: string; intent: string } }
interface Proposal { externalApprovals?: OutsideStamp[]; id: string; pageId: string; baseVersion: number; title: string; author: string; authorId: string; reason: string; changes: Change[]; reviewers: Reviewer[]; effectiveDate: string | null; revision: number; approvals: Record<string, Approval>; verdicts?: Record<string, { revision: number; sentences: Record<string, Verdict> }>; objections?: Record<string, { name: string; role: string; reason: string; at: string; revision?: number }>; pastObjections?: { accountId: string; name: string; role: string; reason: string; at: string; revision: number; ended: string; endedAt: string }[]; answers?: Record<string, Answer>; cancelled?: { at: string; by: string; byId: string; was: string; reason?: string }[]; remindedAt?: string | null; held: boolean; createdAt: string; revisedAt?: string; history?: { revision: number; changes: Change[]; at: string }[]; merged: { version: number; at: string; by: string } | null; scheduled?: { at: string; since?: string; by: string; byId: string; error?: string } | null; clashes?: Clash[]; stale?: boolean; draftedBy?: string; reverts?: Reverts; withdrawn?: { at: string; by: string; byId: string; reason?: string } | null; required?: Reviewer[] }
interface Signoff { name: string; role: string; at: string; via?: string; accountId?: string; for?: string; signature?: { method: string; intent: string } }
interface CarriedOver { from: string; approvedOn: string; link: string; recordedBy: string; recordedAt: string; storageSha: string }
interface Receipt { id: string; proposalId: string | null; carriedOver?: CarriedOver; version: number; oldText: string | null; newText: string; proposedBy: string; proposedById?: string; approvedBy: Signoff[]; mergedBy: string; mergedById?: string; mergedAt: string; effectiveDate: string | null; title?: string; reason?: string; reviewedBy?: { name: string; role: string; at: string }[]; revision?: number; external?: OutsideStamp[] }
// One edit to the Must read list or its date, as the backend logs it.
// Must read as of a due date, written once by the hourly job; the register keeps every row of it.
// A due-date result: a header (counts, first 100 not read) and, once fetched or when small, every person's row.
interface MustReadSnapshot { dueDate: string; version: number; takenAt: string; total?: number; onTime?: number; notRead?: string[]; notReadCount?: number; groups?: { id: string; name: string; members?: string[]; count?: number; read: boolean }[]; people?: { accountId: string; name: string; state: string; readVersion: number | null; readAt: string | null }[]; auditRecord?: 'matches' | 'differs' | 'missing' | 'unknown' }
// A periodic review: the named approvers confirm the page's wording still holds; closed, it is a review receipt.
interface PeriodicReview { pageId: string; version: number; reviewers: Reviewer[]; confirmations: Record<string, { name: string; at: string }>; openedAt: string; closedAt: string | null }
interface AudienceLogEntry { at: string; by: string; byId: string; added: string[]; removed: string[]; dueDate?: string }
interface Page { id: string; title: string; version: number; storage: string; blocks: Block[]; versionAt?: string | null }
interface Ack { name: string; version: number; at: string; history?: { version: number; at: string }[] }
interface ReadRecord { accountId: string; name: string; version: number; at: string } // one read of one version, as the register lists it
const readsIn = readsInUntyped as (ack: Ack | undefined) => { version: number; at: string }[];
interface Person { accountId: string; name: string }
interface Decision { issueKey: string; commentId: string; text: string; by: string; at: string }
// The version in force and the sign-offs that put it there; null when the page has no merge on record.
interface InForce { version: number; publishedAt?: string; proposalId?: string; approvals: Signoff[]; effectiveDate: string | null; title: string; proposedBy?: string; proposedById?: string; reverts?: Reverts }
// What a revert undid: the version and change it swapped back.
interface Reverts { proposalId: string; version: number; title: string }
interface Data { page: Page; proposals: Proposal[]; pastCount?: number; queue?: QueueItem[]; receipts: Receipt[]; me: { accountId: string; displayName: string }; acks: Record<string, Ack>; audience?: Person[]; review?: { dueDate: string; by: string } | null; decisions?: Decision[]; jiraIssues?: string[]; inForce?: InForce | null; board?: string; canEdit?: boolean; usual?: Reviewer[]; usualFrom?: UsualSource; audienceLog?: AudienceLogEntry[]; standing?: Record<string, Delegate>; myDelegate?: Delegate | null; mustReadSnapshots?: MustReadSnapshot[]; required?: Reviewer[]; cycle?: { months: number; next: string; by: string } | null; periodic?: PeriodicReview | null; reviews?: PeriodicReview[]; decisionCheck?: { version: number; at: string; by: string } | null; receiptsCheck?: { state: 'match' | 'mismatch' | 'missing' | 'unknown' | 'none'; differing: string[] } | null; controlId?: string | null; audienceGroups?: Group[]; lock?: { on: boolean; locked: boolean; error: string | null }; signing?: { required: boolean; state: 'none' | 'active' | 'expired'; expires: string | null } }
// A page version written outside a proposal: no receipt, no sign-offs, so the board says so.
interface Outside { version: number; by: string; at: string; message?: string }
type Notify = { type: 'issue'; key: string } | { type: 'user'; accountId: string; name: string }
const ISSUE_KEY = /^[A-Z][A-Z0-9]+-\d+$/;

type Bridge = { invoke: (key: string, payload?: Record<string, unknown>) => Promise<unknown>; view: { theme?: { enable: () => Promise<void> }; getContext: () => Promise<unknown>; createHistory?: () => Promise<{ location: { pathname: string; search: string } }> }; router: { navigate: (url: string) => Promise<void>; open: (url: string) => Promise<void> } };
let bridge: Bridge | null = null;
const invoke = async (key: string, payload?: Record<string, unknown>): Promise<unknown> => (bridge ??= (await import('@forge/bridge')) as unknown as Bridge).invoke(key, payload);
const getContext = async (): Promise<unknown> => (bridge ??= (await import('@forge/bridge')) as unknown as Bridge).view.getContext();

const APP_NAME = 'Policy Approvals for Confluence';
const panel = document.getElementById('panel') as HTMLElement;
// One polite live region outside the panel, so a screen reader hears each done line once.
const live = Object.assign(document.createElement('p'), { className: 'sr-only' }); live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); document.body.append(live);
let pageId = '';
let data: Data | null = null;
// Surfaces: the byline popup (a summary that opens the board) and the board itself (a global page the app owns).
let surface: 'popup' | 'board' | 'admin' = 'board';
let integrity: Outside[] = []; // versions published outside a proposal, newest first
let signingSetupOpen = false; // the signing-code setup is unfolded on Current
// The demo's signing code: a secret made in the browser and checked with Web Crypto; live, both stay on the server.
const demoSigning: { state: 'none' | 'active' | 'expired'; secret: string | null; lastStep: number | null } = { state: 'none', secret: null, lastStep: null };
let chainCheck: ChainCheck | null = null; // the page's audit chain re-hashed; null: not read
const demoChains = new Map<string, ChainRecord[]>(); // each demo page's own chain, built in the browser
const demoChainCheck = async (id: string): Promise<ChainCheck | null> => { const chain = demoChains.get(id) ?? []; return chain.length ? verifyChain(chain, shaHex) : null; };
// The demo's chains, one per page: a record per receipt, approval and due date, as the server writes them.
async function buildDemoChain(breakIt: boolean): Promise<void> {
  const pages: [string, Receipt[], Proposal[], MustReadSnapshot[]][] = [['1', DEMO.receipts, DEMO.proposals, DEMO.mustReadSnapshots ?? []], ['2', [], DEMO_LEAVE, []]];
  for (const [id, receipts, proposals, snapshots] of pages) {
    const entries: Record<string, unknown>[] = [
      ...receipts.map((r) => ({ type: 'published', proposalId: r.proposalId, version: r.version, receipts: [r.id], at: r.mergedAt })),
      ...proposals.flatMap((p) => Object.entries(p.approvals).map(([who, a]) => ({ type: 'approval', proposalId: p.id, revision: a.revision, for: who, at: a.at }))),
      ...snapshots.map((m) => ({ type: 'must read at due date', dueDate: m.dueDate, version: m.version, at: m.takenAt })),
    ].sort((a, b) => String(a.at).localeCompare(String(b.at)));
    let chain: ChainRecord[] = [];
    for (const e of entries) chain = await chainAppend(chain, e, shaHex);
    // ?demo&chainbreak: one record on page 1 edited after the fact, the way a tampered store would read.
    if (breakIt && id === '1' && chain.length > 2) chain[2] = { ...chain[2], entry: { ...chain[2].entry, version: 99 } };
    demoChains.set(id, chain);
  }
  chainCheck = await demoChainCheck(pageId);
}
let draftStatus: { stale: boolean; basedOnVersion: number; changes: number; sentences: Change[] } | null = null; // null: unknown, nothing shown
let pageIssues: string[] = []; // Jira keys already on the page; the propose form shows them as covered
const discarded = new Set<string>(); // proposal ids whose merge also discarded the old draft
let focusAt = 0; // the sentence the keyboard is on, by change index
let openForm: { index: number; kind: 'no' | 'wording' | 'ask' | 'answer' } | null = null; // the one sentence form open on the page
let said: { key: string; text: string; at: number; next?: { pageId: string; proposalId: string; title: string } } | null = null; // the one line that confirms the last action, shown on the screen it happened on
let askOpen = false; // the reader's question form on the record card
let earlierFor: string | null = null; // the approver whose earlier-wording approval is unfolded in the Approvals block
let siteUrl = ''; // https://site.atlassian.net, for the links in Slack posts
let appPath = ''; // /wiki/apps/{appId}/{envId}, parsed from the extension id, for the popup to open the board
interface PageRow { canEdit?: boolean; pageId: string; title: string; open: number; queued?: number; total: number; late?: number; audience?: number; toRead?: number; meToRead?: boolean; dueDate?: string | null }
let report: ReportRow[] = []; // every open change across pages still waiting on someone
let calendar: CalendarRow[] = []; // every approved change across pages waiting for its date
let reportMine = false; // the report filtered to what waits on the viewer
let reportSort: 'days' | 'amount' = 'days'; // the report's order: longest wait, or largest amount
let sent: SentRow[] = []; // the viewer's own live changes across pages
let dueItems: DueItem[] = []; // Must read as of each due date, across pages
let pagesList: PageRow[] = [];
let boardMode: { kind: 'read' } | { kind: 'settings' } | { kind: 'proposal'; id: string } | { kind: 'propose' } | { kind: 'report'; register?: true } = { kind: 'read' };
let picked: Block | null = null;
let whyOnPage = ''; // the change whose Why the page already shows, so the rail does not repeat it
let searchSeq = 0; // the newest people search wins; older responses are dropped // the sentence clicked on the board, for its receipt

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
// Every date carries its year: an effective date or a sign-off outlives the year it was written in.
// One date format everywhere: "1 Dec 2026".
// A bare "2026-12-01" is a calendar day, read in UTC so it never shows a day early west of UTC.
const gbDate = (iso: string): string => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? { timeZone: 'UTC' } : {}) });
const when = (iso: string | null): string => (iso ? gbDate(iso) : '');
const isFuture = (date: string | null): boolean => Boolean(date && date > new Date().toISOString().slice(0, 10));
const longDate = (iso: string | null): string => (iso ? gbDate(iso) : 'on publish');
// The popup's date: "1 Oct 2026", short enough to sit before the names in the 328px frame.
// The popup's 288px line: "14 Nov", the year only when it is not this year.
const dayMonth = (iso: string | null): string => { if (!iso) return 'on publish'; const d = new Date(iso); const utc = /^\d{4}-\d{2}-\d{2}$/.test(iso); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(utc ? { timeZone: 'UTC' } : {}), ...((utc ? d.getUTCFullYear() : d.getFullYear()) === new Date().getFullYear() ? {} : { year: 'numeric' }) }); };
const shortDate = longDate;
// A stored time as the viewer's own calendar day (YYYY-MM-DD): before 8am in Kuala Lumpur, UTC is still yesterday.
const localDayOf = (iso: string): string => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// A Jira key: a link to the site's issue, or plain text when the site is unknown (the demo), never a link to this host.
// Forge's iframe drops target=_blank clicks, so outside links open through the bridge; the demo lets the browser open them.
const outsideLink = (href: string, text: string, className?: string): HTMLAnchorElement => {
  const a = el('a', className, text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.addEventListener('click', (e) => { if (demo()) return; e.preventDefault(); void (async () => (bridge ??= (await import('@forge/bridge')) as unknown as Bridge).router.open(href))(); });
  return a;
};
const jiraKey = (key: string, text = key, query = '', className = 'key'): HTMLElement => (siteUrl ? outsideLink(`${siteUrl}/browse/${key}${query}`, text, className) : el('span', className, text));
// A Confluence page link: the panel runs on the CDN host, so a bare /wiki/… path opens nothing; plain text in the demo.
const wikiLink = (path: string, text: string): HTMLElement => (siteUrl ? outsideLink(`${siteUrl}${path}`, text) : el('span', undefined, text));
const daysSince = (iso: string): number => Math.floor((Date.now() - Date.parse(iso)) / 86400000);
// A button whose action is still running is disabled, so a double click never sends the action twice.
const button = (text: string, onClick: () => void | Promise<void>, className = 'button'): HTMLButtonElement => { const b = el('button', className, text); b.type = 'button'; const icon = ({ '×': 'Remove', '‹': 'Previous sentence', '›': 'Next sentence' } as Record<string, string>)[text]; if (icon) b.setAttribute('aria-label', icon); b.addEventListener('click', () => { if (b.dataset.busy) return; const r = onClick(); if (r instanceof Promise) { b.dataset.busy = '1'; b.disabled = true; void r.finally(() => { delete b.dataset.busy; b.disabled = false; }); } }); return b; };
// What the last action did, said once where it happened; a different screen or page drops it for good.
const screenKey = (): string => `${pageId}|${JSON.stringify(boardMode)}`;
const say = (text: string, next?: { pageId: string; proposalId: string; title: string }): void => { said = { key: screenKey(), text, at: Date.now(), next }; live.textContent = text; };
const SAID_FOR = 6000; // the done line fades out after six seconds
// Changes the viewer must approve, as an approver or a delegate. A proposer's own change never counts here: the
// status line's owner part says when it needs their approval or their move on an objection, so nothing counts twice.
const waitsOnMe = (r: ReportRow): boolean => waitsOn(r, data?.me.accountId ?? '');
// The approver's ten seconds: the amounts that moved, and whether this press is the last one.
const currentApprovals = (p: Proposal): number => Object.values(p.approvals).filter((a) => a.revision === p.revision).length;
const rewordNote = (p: Proposal): string => { const n = currentApprovals(p); return n ? ` ${n} approval${n === 1 ? '' : 's'} back to waiting` : ''; };
const doneLine = (): HTMLElement | null => {
  if (!said || said.key !== screenKey()) return null;
  const left = SAID_FOR - (Date.now() - said.at);
  if (left <= 0) { said = null; return null; }
  const line = el('p', 'done-line', `✓ ${said.text}`);
  line.style.animationDelay = `0ms, ${Math.max(0, left - 400)}ms`; // arrive now, fade at the end
  const shown = said; setTimeout(() => { if (said === shown) { said = null; line.remove(); } }, left); line.title = 'Click to dismiss'; line.addEventListener('click', () => { said = null; render(); });
  // The next thing waiting on the viewer, one click away, at the moment of the reward.
  if (said.next && window.innerHeight > 500) { const n = said.next; const a = el('a', 'next-link', `Next for you · “${n.title}”`); a.href = '#'; a.addEventListener('click', async (e) => { e.preventDefault(); e.stopPropagation(); pageId = n.pageId; picked = null; await reload(); boardMode = { kind: 'proposal', id: n.proposalId }; said = null; render(); }); line.append(document.createTextNode(' · '), a); }
  return line;
};
const andList = (xs: string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// The demo was written as of 17 Nov 2026. Every date in it moves with today, so its effective dates are never past
// and its waits never grow; e2e checks read dates through the same shift (test/e2e/run.cjs, demoDay).
const DEMO_WRITTEN = Date.UTC(2026, 10, 17);
const DEMO_SHIFT_DAYS = Math.round((Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`) - DEMO_WRITTEN) / 86400000);
const demoDay = (iso: string): string => { const day = iso.length === 10; const t = Date.parse(day ? `${iso}T00:00:00Z` : iso) + DEMO_SHIFT_DAYS * 86400000; const out = new Date(t).toISOString(); return day ? out.slice(0, 10) : out; };
const DATE_LITERAL = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?Z)?$/;
const shiftDates = <T>(value: T): T => (typeof value === 'string' ? (DATE_LITERAL.test(value) ? demoDay(value) : value) : Array.isArray(value) ? value.map(shiftDates) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shiftDates(v)])) : value) as T;
// Outside Confluence the panel shows the fee-schedule demo page: one proposal under review at revision 2 (Legal approved
// revision 1, the CFO revision 2), one held draft, two approved proposals queued for January and February (the second
// clashes with the held draft on one sentence), and four receipts so any sentence answers where it came from.
const DEMO_STORAGE = '<p>This schedule sets the fees clients pay for support services.</p><h2>Support</h2><p>Support is available on working days, 9am to 6pm.</p><p>The support fee is RM 40 per seat a month.</p><h2>Billing</h2><p>Invoices are payable within 30 days.</p><p>A bank transfer reference is accepted as proof of payment.</p><h2>Response times</h2><p>Urgent tickets are answered within six hours.</p>';
const demoBlocks = (storage = DEMO_STORAGE): Block[] => { const out: Block[] = []; let heading = ''; for (const m of storage.matchAll(/<(p|h2)>([^<]*)<\/\1>/g)) { if (m[1] === 'h2') heading = m[2]; out.push({ tag: m[1], text: m[2], heading, index: m.index ?? 0 }); } return out; };
const REVIEWERS: Reviewer[] = [{ name: 'Lim Wei', accountId: 'lim', role: 'Legal' }, { name: 'Dana Ong', accountId: 'dana', role: 'HR' }, { name: 'Mei Tan', accountId: 'mei', role: 'CFO' }];
// A second demo page with one change waiting three weeks, so the report has a late row from another page.
const DEMO_LEAVE: Proposal[] = shiftDates<Proposal[]>([{ id: '2-1', pageId: '2', baseVersion: 3, title: 'Count public holidays in leave', author: 'Priya', authorId: 'priya', reason: 'Payroll asked for one rule.', revision: 1, held: false, createdAt: '2026-10-24T09:00:00.000Z', merged: null, effectiveDate: '2027-01-01', changes: [{ oldText: 'Leave is counted in working days.', newText: 'Leave is counted in working days; public holidays inside a leave period are not deducted.' }], reviewers: REVIEWERS, approvals: { mei: { name: 'Mei Tan', revision: 1, at: '2026-10-25T09:00:00.000Z' } } },
  // The viewer's own change that can never publish: she named herself beside the CFO, and may not approve it.
  { id: '2-2', pageId: '2', baseVersion: 3, title: 'Carry over five unused leave days', author: 'Dana Ong', authorId: 'dana', reason: 'Staff lost leave over year end.', revision: 1, held: false, createdAt: '2026-11-03T09:00:00.000Z', merged: null, effectiveDate: '2027-01-01', changes: [{ oldText: 'Unused leave lapses at year end.', newText: 'Up to five unused leave days carry over to the next year.' }], reviewers: [{ name: 'Dana Ong', accountId: 'dana', role: 'HR' }, { name: 'Mei Tan', accountId: 'mei', role: 'CFO' }], approvals: {} }]);
// The space's usual approvers, as the owner set them.
const DEMO_SPACE_USUAL: Reviewer[] = REVIEWERS.map((r) => ({ ...r }));
const DEMO: Data = shiftDates<Data>({
  me: { accountId: 'dana', displayName: 'Dana Ong' },
  page: { id: '1', title: 'Service fee schedule', version: 7, storage: DEMO_STORAGE, blocks: demoBlocks(), versionAt: '2026-09-30T09:00:00.000Z' },
  proposals: [
    { id: '1-3', pageId: '1', baseVersion: 7, title: 'Raise the support fee and require purchase orders', author: 'Priya', authorId: 'priya', reason: 'Support costs rose; large invoices were paid without purchase orders.', revision: 2, held: false, createdAt: '2026-11-10T09:00:00.000Z', revisedAt: '2026-11-12T07:00:00.000Z', merged: null, effectiveDate: '2026-12-01',
      history: [{ revision: 1, at: '2026-11-10T09:00:00.000Z', changes: [{ oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 55 per seat a month.' }, { oldText: 'A bank transfer reference is accepted as proof of payment.', newText: 'Any invoice above RM 50 needs a purchase order number.' }] }],
      changes: [
        { oldText: 'The support fee is RM 40 per seat a month.', newText: 'The support fee is RM 60 per seat a month, or RM 90 for premium seats.' },
        { oldText: 'A bank transfer reference is accepted as proof of payment.', newText: 'Any single invoice above RM 50 needs a purchase order number. A bank reference is not a purchase order.' },
      ],
      // Priya reworded it after Legal's first approval; Legal and the CFO approved revision 2, so the viewer (HR) is the
      // last approver and Publish is two presses away. The viewer has ticked sentence 1.
      reviewers: REVIEWERS, approvals: { lim: { name: 'Lim Wei', revision: 2, at: '2026-11-13T09:30:00.000Z' }, mei: { name: 'Mei Tan', revision: 2, at: '2026-11-12T08:30:00.000Z' } },
      verdicts: { lim: { revision: 2, sentences: { 0: { verdict: 'ok', at: '2026-11-13T09:00:00.000Z' }, 1: { verdict: 'ok', at: '2026-11-13T09:05:00.000Z' } } }, mei: { revision: 2, sentences: { 0: { verdict: 'ok', question: 'Does RM 60 include GST?', at: '2026-11-12T08:00:00.000Z' }, 1: { verdict: 'ok', at: '2026-11-12T08:20:00.000Z' } } }, dana: { revision: 2, sentences: { 0: { verdict: 'ok', at: '2026-11-14T09:00:00.000Z' } } } } },
    { id: '1-4', pageId: '1', baseVersion: 7, title: 'Align response times with the new budget', author: 'Rovo', authorId: 'rovo', reason: 'Drafted from the budget page', revision: 1, held: true, createdAt: '2026-11-11T12:00:00.000Z', merged: null, effectiveDate: null,
      changes: [{ oldText: 'Urgent tickets are answered within six hours.', newText: 'Urgent tickets are answered within eight hours.' }], reviewers: [], approvals: {},
      clashes: [{ proposalId: '1-6', title: 'Premium tickets answered within two hours', sentence: 'Urgent tickets are answered within six hours.' }] },
    // Two approved proposals waiting for their dates. The first publishes as version 8; the second is carried onto 8 and publishes as 9.
    { id: '1-5', pageId: '1', baseVersion: 7, title: 'Answer disputed invoices within 10 days', author: 'Sam Lee', authorId: 'sam', reason: 'Finance asked for a deadline on disputed invoices.', revision: 1, held: false, createdAt: '2026-11-08T09:00:00.000Z', merged: null, effectiveDate: '2027-01-01',
      changes: [{ oldText: 'Invoices are payable within 30 days.', newText: 'Invoices are payable within 30 days; a disputed invoice is answered within 10 working days.' }],
      reviewers: REVIEWERS, approvals: { lim: { name: 'Lim Wei', revision: 1, at: '2026-11-09T10:00:00.000Z' }, dana: { name: 'Dana Ong', revision: 1, at: '2026-11-09T11:00:00.000Z' }, mei: { name: 'Mei Tan', revision: 1, at: '2026-11-09T14:00:00.000Z' } },
      scheduled: { at: '2027-01-01', since: '2026-11-09T15:00:00.000Z', by: 'Sam Lee', byId: 'sam' } },
    { id: '1-6', pageId: '1', baseVersion: 7, title: 'Premium tickets answered within two hours', author: 'Sam Lee', authorId: 'sam', reason: 'Premium seats pay for a faster answer.', revision: 1, held: false, createdAt: '2026-11-12T09:00:00.000Z', merged: null, effectiveDate: '2027-02-01',
      changes: [{ oldText: 'Urgent tickets are answered within six hours.', newText: 'Urgent tickets are answered within eight hours, and premium tickets within two.' }],
      reviewers: REVIEWERS, approvals: { lim: { name: 'Lim Wei', revision: 1, at: '2026-11-13T10:00:00.000Z' }, dana: { name: 'Dana Ong', revision: 1, at: '2026-11-13T11:00:00.000Z' }, mei: { name: 'Mei Tan', revision: 1, at: '2026-11-13T14:00:00.000Z' } },
      scheduled: { at: '2027-02-01', since: '2026-11-13T15:00:00.000Z', by: 'Sam Lee', byId: 'sam' },
      clashes: [{ proposalId: '1-4', title: 'Align response times with the new budget', sentence: 'Urgent tickets are answered within six hours.' }] },
  ],
  acks: { lim: { name: 'Lim Wei', version: 7, at: '2026-10-02T09:00:00.000Z' }, sam: { name: 'Sam Lee', version: 6, at: '2026-08-14T09:00:00.000Z' }, dana: { name: 'Dana Ong', version: 6, at: '2026-08-20T09:00:00.000Z' } },
  jiraIssues: ['PAY-512', 'PAY-530'],
  decisions: [{ issueKey: 'PAY-512', commentId: 'c4', text: 'Decided: retries use the payout budget; invoices over RM 60 need a purchase order', by: 'Arjun', at: '2026-11-04T10:12:00.000Z' }],
  audience: [{ accountId: 'lim', name: 'Lim Wei' }, { accountId: 'sam', name: 'Sam Lee' }, { accountId: 'dana', name: 'Dana Ong' }, { accountId: 'priya', name: 'Priya' }],
  review: { dueDate: '2027-05-01', by: 'Dana Ong' },
  receipts: [
    { id: '1-0:0', proposalId: '1-0', version: 4, oldText: 'Support is available on weekdays, 9am to 5pm.', newText: 'Support is available on working days, 9am to 6pm.', proposedBy: 'Dana Ong', approvedBy: [{ name: 'Mei Tan', role: 'CFO', at: '2026-03-10T09:00:00.000Z', accountId: 'mei' }], mergedBy: 'Dana Ong', mergedById: 'dana', mergedAt: '2026-03-12T09:00:00.000Z', effectiveDate: '2026-04-01', title: 'Support on working days', reason: 'Clients asked for help on Saturdays.' },
    { id: '1-1:0', proposalId: '1-1', version: 5, oldText: 'Invoices are sent on paper and payable within 60 days.', newText: 'Invoices are payable within 30 days.', proposedBy: 'Sam Lee', approvedBy: [{ name: 'Mei Tan', role: 'CFO', at: '2026-05-30T09:00:00.000Z', accountId: 'mei' }, { name: 'Lim Wei', role: 'Legal', at: '2026-06-01T09:00:00.000Z', accountId: 'lim' }], mergedBy: 'Sam Lee', mergedById: 'sam', mergedAt: '2026-06-02T09:00:00.000Z', effectiveDate: '2026-07-01', title: 'Move invoices online', reason: 'Paper invoices went missing; online ones keep the payment with the invoice.' },
    { id: '1-1:1', proposalId: '1-1', version: 5, oldText: null, newText: 'A bank transfer reference is accepted as proof of payment.', proposedBy: 'Sam Lee', approvedBy: [{ name: 'Mei Tan', role: 'CFO', at: '2026-05-30T09:00:00.000Z', accountId: 'mei' }, { name: 'Lim Wei', role: 'Legal', at: '2026-06-01T09:00:00.000Z', accountId: 'lim' }], mergedBy: 'Sam Lee', mergedById: 'sam', mergedAt: '2026-06-02T09:00:00.000Z', effectiveDate: '2026-07-01', title: 'Move invoices online', reason: 'Paper invoices went missing; online ones keep the payment with the invoice.' },
    { id: '1-2:0', proposalId: '1-2', version: 7, oldText: 'Urgent tickets are answered within four hours.', newText: 'Urgent tickets are answered within six hours.', proposedBy: 'Sam Lee', approvedBy: [{ name: 'Lim Wei', role: 'Legal', at: '2026-09-27T09:00:00.000Z', accountId: 'lim' }, { name: 'Mei Tan', role: 'CFO', at: '2026-09-28T09:00:00.000Z', accountId: 'mei' }], mergedBy: 'Sam Lee', mergedById: 'sam', mergedAt: '2026-09-30T09:00:00.000Z', effectiveDate: '2026-10-01', title: 'Six-hour urgent response', reason: 'The four-hour promise was missed every week.' },
  ],
  inForce: { version: 7, proposalId: '1-2', approvals: [{ name: 'Lim Wei', role: 'Legal', at: '2026-09-27T09:00:00.000Z', accountId: 'lim' }, { name: 'Mei Tan', role: 'CFO', at: '2026-09-28T09:00:00.000Z', accountId: 'mei' }], effectiveDate: '2026-10-01', title: 'Six-hour urgent response' },
  receiptsCheck: { state: 'match', differing: [] },
  board: 'https://acme.atlassian.net/wiki/apps/policy-review/board', // the link the reviewers' comment carries
  canEdit: true,
  usual: REVIEWERS.map((r) => ({ ...r })), usualFrom: 'page', standing: {}, myDelegate: null,
  // Farah was on the list at the 15 October due date and removed after; her row in that snapshot stays.
  audienceLog: [{ at: '2026-10-05T09:00:00.000Z', by: 'Dana Ong', byId: 'dana', added: ['Lim Wei', 'Sam Lee', 'Dana Ong', 'Priya', 'Farah Lim'], removed: [], dueDate: '2026-10-15' }, { at: '2026-10-20T09:00:00.000Z', by: 'Dana Ong', byId: 'dana', added: [], removed: ['Farah Lim'], dueDate: '2027-05-01' }],
  // A yearly review cycle: last year's review closed, this year's is open and the CFO has confirmed.
  cycle: { months: 12, next: '2027-11-18', by: 'Dana Ong' },
  periodic: { pageId: '1', version: 7, reviewers: REVIEWERS.map((r) => ({ ...r })), confirmations: { mei: { name: 'Mei Tan', at: '2026-11-16T08:00:00.000Z' } }, openedAt: '2026-11-16T01:00:00.000Z', closedAt: null },
  reviews: [{ pageId: '1', version: 5, reviewers: REVIEWERS.slice(0, 1).map((r) => ({ ...r })), confirmations: { lim: { name: 'Lim Wei', at: '2025-11-20T09:00:00.000Z' } }, openedAt: '2025-11-18T01:00:00.000Z', closedAt: '2025-11-20T09:00:00.000Z' }],
  mustReadSnapshots: [{ dueDate: '2026-10-15', version: 7, takenAt: '2026-10-16T00:05:00.000Z', people: [{ accountId: 'lim', name: 'Lim Wei', state: 'read on time', readVersion: 7, readAt: '2026-10-02T09:00:00.000Z' }, { accountId: 'sam', name: 'Sam Lee', state: 'not read', readVersion: 6, readAt: null }, { accountId: 'dana', name: 'Dana Ong', state: 'not read', readVersion: 6, readAt: null }, { accountId: 'priya', name: 'Priya', state: 'not read', readVersion: null, readAt: null }, { accountId: 'farah', name: 'Farah Lim', state: 'not read', readVersion: null, readAt: null }] }],
});
// The other demo pages as the register reads them: their changes, no receipts or reads on record.
const DEMO_LEAVE_STORAGE = '<p>This policy covers paid leave for all staff.</p><h2>Counting</h2><p>Leave is counted in working days.</p><h2>Year end</h2><p>Unused leave lapses at year end.</p>';
// Travel policy's own Must read: the twelve people the left list counts, seven of whom read version 1.
const DEMO_TRAVEL_AUDIENCE: Person[] = ['Dana Ong', 'Lim Wei', 'Mei Tan', 'Sam Lee', 'Priya', 'Farah Lim', 'Arjun Rao', 'Hui Min', 'Rashid Khan', 'Grace Ho', 'Marcus Tan', 'Wei Jie'].map((name) => ({ accountId: name.split(' ')[0].toLowerCase(), name }));
const DEMO_TRAVEL_ACKS: Record<string, Ack> = Object.fromEntries(DEMO_TRAVEL_AUDIENCE.slice(5).map((p) => [p.accountId, { name: p.name, version: 1, at: demoDay('2026-11-16T09:00:00.000Z') }]));
// The other demo pages, built once so what is done on them stays while the demo runs.
const demoPages = new Map<string, Data>();
const demoPage = (row: { pageId: string; title: string }): Data => {
  const known = demoPages.get(row.pageId); if (known) return known;
  const storage = row.pageId === '2' ? DEMO_LEAVE_STORAGE : '<p>Travel is booked through the travel desk.</p>';
  const travel = row.pageId === '3';
  const d: Data = { ...DEMO, page: { id: row.pageId, title: row.title, version: row.pageId === '2' ? 3 : 1, storage, blocks: demoBlocks(storage) }, proposals: row.pageId === '2' ? DEMO_LEAVE : [], receipts: [], receiptsCheck: { state: 'none', differing: [] }, controlId: null, audienceGroups: [], acks: travel ? DEMO_TRAVEL_ACKS : {}, audience: travel ? DEMO_TRAVEL_AUDIENCE : [], review: travel ? { dueDate: demoDay('2026-12-01'), by: 'Dana Ong' } : null, decisions: [], jiraIssues: [], inForce: null, audienceLog: [], mustReadSnapshots: [], usual: DEMO.usual, usualFrom: DEMO.usualFrom, cycle: null, periodic: null, reviews: [] };
  demoPages.set(row.pageId, d); return d;
};
const DEMO_ISSUES = ['PAY-512']; // the key the pinned decision came from, so it shows as already covered
// The demo keeps its ticks and approvals for the tab's session, the way the live board keeps them on the server.
const DEMO_STATE_KEY = 'policy-review:demo-state';
// Everything the demo did this session, per link: a reload or an interruption brings it back as it was.
const demoStateKey = (): string => `${DEMO_STATE_KEY}:${location.search}`;
function saveDemoState(): void { if (!demo()) return; try { sessionStorage.setItem(demoStateKey(), JSON.stringify({ proposals: DEMO.proposals, receipts: DEMO.receipts, inForce: DEMO.inForce, leave: DEMO_LEAVE, audience: DEMO.audience, review: DEMO.review, acks: DEMO.acks, audienceLog: DEMO.audienceLog, standing: DEMO.standing, myDelegate: DEMO.myDelegate, usual: DEMO.usual, usualFrom: DEMO.usualFrom, required: DEMO.required, cycle: DEMO.cycle, periodic: DEMO.periodic, reviews: DEMO.reviews, decisionCheck: DEMO.decisionCheck, spaceUsual: DEMO_SPACE_USUAL })); } catch { /* storage blocked: the demo forgets on reload */ } }
function restoreDemoState(): void {
  try {
    const saved = JSON.parse(sessionStorage.getItem(demoStateKey()) ?? 'null') as (Partial<Data> & { leave: Proposal[]; spaceUsual: Reviewer[] }) | null;
    if (!saved) return;
    const { leave, spaceUsual: space, ...rest } = saved;
    Object.assign(DEMO, rest); DEMO_LEAVE.splice(0, DEMO_LEAVE.length, ...leave); DEMO_SPACE_USUAL.splice(0, DEMO_SPACE_USUAL.length, ...space);
  } catch { /* nothing saved */ }
}
let demoMode = false; // outside Confluence: every page is demo data
const demo = (): boolean => demoMode;
// The demo's unpublished draft: the support fee edited in the page editor, and one sentence added under Support.
const DEMO_DRAFT_STORAGE = DEMO_STORAGE.replace('The support fee is RM 40 per seat a month.', 'The support fee is RM 60 per seat a month, or RM 90 for premium seats.').replace('</p><h2>Billing</h2>', '</p><p>Training sessions are billed at RM 200 an hour.</p><h2>Billing</h2>');

// The proposer's draft, read once per visit to Propose a change; null until read.
let draft: { changes: Change[]; error?: string } | null = null;
// Only the fee schedule has a demo draft, and only someone who can edit it has one.
const demoDraftChanges = (): Change[] => (pageId === '1' && data?.canEdit !== false ? diffBlocks(blocksOf(DEMO_STORAGE), blocksOf(DEMO_DRAFT_STORAGE)) : []);
async function loadDraft(): Promise<void> {
  if (demo()) { draft = { changes: demoDraftChanges() }; pageIssues = DEMO_ISSUES; render(); return; }
  [draft, pageIssues] = await Promise.all([
    invoke('draft', { pageId }) as Promise<{ changes: Change[]; error?: string }>,
    invoke('pageIssues', { pageId }).then((r) => (r as { keys?: string[] }).keys ?? [], () => [] as string[]),
  ]);
  render();
}
// Side facts the board shows when they exist; a missing resolver or an error means unknown, and unknown shows nothing.
// The facts beside the page: each its own call, all at once, and alongside the page call itself.
type SideFacts = { outside: Outside[]; status: { stale?: boolean; basedOnVersion?: number; changes?: number; sentences?: Change[] } | null; chain: ChainCheck | null; receipts: Data['receiptsCheck'] };
const fetchSideFacts = (id: string): Promise<SideFacts> => Promise.all([
  invoke('integrity', { pageId: id }).then((r) => (r as { outside?: Outside[] }).outside ?? [], () => [] as Outside[]),
  invoke('draftStatus', { pageId: id }).then((r) => (r as { stale?: boolean; basedOnVersion?: number; changes?: number; sentences?: Change[] }), () => null),
  invoke('chain', { pageId: id }).then((x) => x as ChainCheck, () => null),
  invoke('receiptsProperty', { pageId: id }).then((x) => x as Data['receiptsCheck'], () => null),
]).then(([outside, status, chain, receipts]) => ({ outside, status, chain, receipts }));
function applySideFacts(side: SideFacts): void {
  if (!data) return;
  integrity = [...side.outside].sort((a, b) => b.version - a.version);
  chainCheck = side.chain;
  data.receiptsCheck = side.receipts;
  draftStatus = side.status && typeof side.status.stale === 'boolean' ? { stale: side.status.stale, basedOnVersion: side.status.basedOnVersion ?? 0, changes: side.status.changes ?? 0, sentences: side.status.sentences ?? [] } : null;
}
async function loadSideFacts(): Promise<void> {
  if (demo() || !data) return;
  applySideFacts(await fetchSideFacts(pageId));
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
    data = DEMO; pageId = '1'; demoMode = true;
    if (params.has('fresh')) { DEMO.receipts = []; DEMO.proposals = DEMO.proposals.filter((p) => !p.merged); DEMO.inForce = null; DEMO.cycle = null; DEMO.periodic = null; DEMO.reviews = []; } // a page with no Policy history yet
    if (params.get('view') === 'popup') { if (params.has('guest')) DEMO.me = { accountId: 'farah', displayName: 'Farah Lim' }; restoreDemoState(); surface = 'popup'; render(); return; } // a read in the popup survives a reload, as on the board
    // Every other demo link lands on the board; the old modal views are gone.
    surface = 'board'; pagesList = [{ pageId: '1', title: 'Service fee schedule', open: 1, queued: 2, total: 4, audience: 4, toRead: 3, dueDate: demoDay('2027-05-01') }, { pageId: '2', title: 'Leave policy', open: 2, total: 3 }, { pageId: '3', title: 'Travel policy', open: 0, total: 0, audience: 12, toRead: 5, meToRead: true, dueDate: demoDay('2026-12-01') }]; boardMode = { kind: 'proposal', id: '1-3' };
    // ?demo&propose=N opens the propose form on step N; from step 3 on, the earlier steps are filled so they fold.
    const at = Number(params.get('propose'));
    if (at >= 1 && at <= 4) {
      boardMode = { kind: 'propose' }; draft = { changes: demoDraftChanges() }; pageIssues = DEMO_ISSUES;
      compose = { ...composeState(), step: at, reached: at, ...(at >= 3 ? { title: 'Training fee and the support fee', why: 'Support costs rose; training was given free.', effective: demoDay('2026-12-01'), reviewers: REVIEWERS.filter((r) => r.accountId !== DEMO.me.accountId).map((r) => ({ ...r })) } : {}) };
    }
    // ?demo&mine opens the open proposal as its author and HR reviewer on a page that moved on, with a clash: the busiest rail.
    // ?demo&mine: the viewer proposed the open change (others decide), the page moved on, one conflict: the proposer's rail.
    // The clash names a sentence this change really edits, so Drop my sentence drops something.
    // ?demo&reader: a reader on the Must read list who cannot edit the page. ?demo&overdue: the due date has passed.
    if (params.has('reader')) { DEMO.me = { accountId: 'sam', displayName: 'Sam Lee' }; DEMO.canEdit = false; pagesList = pagesList.map((r) => ({ ...r, canEdit: false })); }
    // ?demo&approver: the CFO approves changes but may edit no page.
    if (params.has('approver')) { DEMO.me = { accountId: 'mei', displayName: 'Mei Tan' }; DEMO.canEdit = false; pagesList = pagesList.map((r) => ({ ...r, canEdit: false })); }
    // ?demo&scheduled: every change is approved and waiting for its date, as on the sample page after JUDGES step 4.
    if (params.has('scheduled')) { DEMO.proposals = DEMO.proposals.filter((p) => !isOpen(p) || p.scheduled); DEMO_LEAVE.length = 0; pagesList = pagesList.map((r) => (r.pageId === '2' ? { ...r, open: 0, total: 0 } : r)); }
    if (params.has('overdue')) DEMO.review = { dueDate: demoDay('2026-11-01'), by: 'Dana Ong' };
    // Integrity states the demo cannot reach on its own: edited receipts, a version published outside, a failed read.
    if (params.has('receiptsedited')) DEMO.receiptsCheck = { state: 'mismatch', differing: ['1-2:0'] };
    if (params.has('propertyunknown')) DEMO.receiptsCheck = { state: 'unknown', differing: [] };
    if (params.has('signing')) DEMO.signing = { required: true, state: 'none', expires: null };
    if (params.has('outside')) integrity = [{ version: 6, by: 'Sam Lee', at: demoDay('2026-08-01T09:00:00.000Z'), message: 'Fixed a typo' }];
    // The proposer's view keeps Legal's approval on the earlier wording and Legal's suggested wording for sentence 2.
    if (params.has('mine')) { const p = DEMO.proposals[0]; p.approvals.lim = { name: 'Lim Wei', revision: 1, at: demoDay('2026-11-11T10:00:00.000Z') }; p.verdicts!.lim.sentences[1] = { verdict: 'wording', wording: 'Any single invoice above RM 50 needs a purchase order number; a bank reference is not accepted as one.', at: demoDay('2026-11-13T09:05:00.000Z') }; p.authorId = DEMO.me.accountId; p.author = DEMO.me.displayName; p.stale = true; p.baseVersion = 6; delete p.verdicts?.dana; p.clashes = [{ proposalId: '1-5', title: 'Answer disputed invoices within 10 days', sentence: 'The support fee is RM 40 per seat a month.' }]; }
    // ?demo&stopped: the viewer is Sam, whose 1 February publish stopped because the page moved under it; &behind: written against an older version.
    if (params.has('stopped')) { DEMO.me = { accountId: 'sam', displayName: 'Sam Lee' }; const p = DEMO.proposals.find((x) => x.id === '1-6')!; p.scheduled = { ...p.scheduled!, error: 'Confluence kept refusing for a day (Confluence 503); publish it by hand or schedule it again' }; if (params.has('behind')) { p.stale = true; p.baseVersion = 6; } boardMode = { kind: 'proposal', id: '1-6' }; }
    restoreDemoState();
    // ?demo&edits: the viewer has unpublished edits, as on a live page; a reload returns to the tab that was open.
    if (boardMode.kind === 'proposal' && boardMode.id === '1-3') boardMode = landingMode(null, params.has('edits'));
    report = waitingReport([{ pageId: '1', title: 'Service fee schedule', proposals: DEMO.proposals }, { pageId: '2', title: 'Leave policy', proposals: DEMO_LEAVE }], new Date().toISOString());
    calendar = publishCalendar([{ pageId: '1', title: 'Service fee schedule', proposals: DEMO.proposals }, { pageId: '2', title: 'Leave policy', proposals: DEMO_LEAVE }]);
    pagesList = pagesList.map((r) => ({ ...r, late: report.filter((x) => x.pageId === r.pageId && x.late).length }));
    sent = sentBy([{ pageId: '1', title: 'Service fee schedule', proposals: DEMO.proposals }, { pageId: '2', title: 'Leave policy', proposals: DEMO_LEAVE }], DEMO.me.accountId);
    reportMine = report.some(waitsOnMe);
    dueItems = (DEMO.mustReadSnapshots ?? []).map((snapshot) => ({ pageId: '1', pageTitle: 'Service fee schedule', snapshot }));
    if (params.has('report')) boardMode = { kind: 'report' };
    // ?demo&page=1&change=1-5: the link a page comment carries.
    const wanted = linkTarget(params);
    // An approver who edits no page, with no page named and nothing waiting here: open the first page that waits on them.
    const firstWaiting = DEMO.canEdit === false && !wanted.page && !wanted.change && !['report', 'settings', 'current', 'sentence'].some((k) => params.has(k)) && !report.some((r) => r.pageId === '1' && waitsOnMe(r)) ? report.find(waitsOnMe)?.pageId : undefined;
    const landPage = wanted.page ?? firstWaiting;
    if (landPage && landPage !== '1' && pagesList.some((r) => r.pageId === landPage)) { pageId = landPage; data = demoPage(pagesList.find((r) => r.pageId === pageId)!); const open = firstOpenFor(); boardMode = open ? { kind: 'proposal', id: open.id } : { kind: 'read' }; }
    if (wanted.change) { if (data.proposals.some((x) => x.id === wanted.change)) boardMode = { kind: 'proposal', id: wanted.change }; else { boardMode = { kind: 'read' }; say('That change is not on this page'); } }
    // ?demo&sentence: a published sentence picked, so its record and its readers show.
    if (params.has('sentence')) { boardMode = { kind: 'read' }; const b = DEMO.page.blocks.find((x) => x.text.startsWith('Urgent tickets')); if (b) picked = { ...b }; if (window.innerWidth <= 900) setTimeout(() => document.getElementById('receipt-card')?.scrollIntoView({ block: 'start' }), 300); }
    if (params.has('current')) boardMode = { kind: 'read' };
    if (params.has('settings')) boardMode = { kind: 'settings' };
    // ?demo&empty: the first-run board, before any change or Must read list exists.
    if (params.has('empty')) { pagesList = []; report = []; calendar = []; sent = []; dueItems = []; data = null; render(); return; }
    // ?demo&admin: the site settings page, as a Confluence admin sees it.
    if (params.has('admin')) { surface = 'admin'; panel.replaceChildren(...settingsPage()); return; }
    if (!params.has('fresh')) await buildDemoChain(params.has('chainbreak')).catch(() => { chainCheck = null; }); // fresh: no Policy history, no chain yet
    if (surface === 'board') refreshPageRow(); // the demo page's row learns whether the viewer still has to read it
    openTabRestored = true;
    render(); landOnFirstSentence(); return;
  }
  // Inside Confluence the panel takes the user's theme: Atlassian design tokens, light or dark.
  try { await (bridge ??= (await import('@forge/bridge')) as unknown as Bridge).view.theme?.enable(); } catch { /* older host: the light fallbacks stand */ }
  const context = (await getContext()) as { localId?: string; siteUrl?: string; extension?: { type?: string; content?: { id?: string }; space?: { id?: string } } };
  siteUrl = context.siteUrl ?? '';
  if (context.extension?.type === 'confluence:globalSettings') { surface = 'admin'; panel.replaceChildren(...settingsPage()); return; }
  const m = /extension\/([^/]+)\/([^/]+)\//.exec(context.localId ?? '');
  if (m) appPath = `/wiki/apps/${m[1]}/${m[2]}`;
  pageId = context.extension?.content?.id ?? '';
  if (!pageId) { surface = 'board'; await loadBoard(); return; }
  surface = 'popup';
  await reload();
}
// The page and change a comment link names: in this frame's query string, or in the host page's through the bridge.
const linkTarget = (params: URLSearchParams): { page: string | null; change: string | null } => ({ page: params.get('page'), change: params.get('change') });
async function hostLinkTarget(): Promise<{ page: string | null; change: string | null }> {
  const own = linkTarget(new URLSearchParams(location.search));
  if (own.page || own.change) return own;
  try { const b = (bridge ??= (await import('@forge/bridge')) as unknown as Bridge); const h = b.view.createHistory ? await b.view.createHistory() : null; return h ? linkTarget(new URLSearchParams(h.location.search)) : own; } catch { return own; }
}
// The board: every page with proposals on the left, the chosen page in the middle, its rail on the right.
async function loadBoard(): Promise<void> {
  // A link that names the page starts its read alongside the page list: the two used to run one after the other.
  const named = linkTarget(new URLSearchParams(location.search)).page;
  const early = named ? { page: invoke('page', { pageId: named }) as Promise<Data>, side: fetchSideFacts(named) } : undefined;
  const [result, wanted] = await Promise.all([invoke('pages') as Promise<{ pages: PageRow[]; report?: ReportRow[]; calendar?: CalendarRow[]; sent?: SentRow[]; last: string | null; dueResults?: DueItem[]; busyPages?: number }>, hostLinkTarget()]);
  pagesList = result.pages; report = result.report ?? []; calendar = result.calendar ?? []; sent = result.sent ?? []; dueItems = result.dueResults ?? [];
  if (wanted.page) result.last = wanted.page;
  // The page the person came from opens even with no proposal yet: decisions pinned from Jira live there too.
  if (result.last && !pagesList.some((p) => p.pageId === result.last)) pagesList = [{ pageId: result.last, title: 'This page', open: 0, total: 0 }, ...pagesList];
  pageId = result.last ?? (pagesList[0]?.pageId ?? '');
  const busyLine = result.busyPages ? `Confluence was busy, so ${result.busyPages} page${result.busyPages === 1 ? ' is' : 's are'} missing from this list. Open the board again in a minute.` : '';
  if (!pageId) { data = null; render(); if (busyLine) say(busyLine); return; }
  await reload(wanted.page === pageId ? early : undefined);
  const placeholder = pagesList.find((r) => r.pageId === pageId && r.title === 'This page');
  if (placeholder && data) placeholder.title = data.page.title;
  boardMode = landingMode(wanted.change, (draftStatus?.changes ?? 0) > 0);
  openTabRestored = true;
  reportMine = report.some(waitsOnMe);
  if (busyLine) say(busyLine);
  render();
  landOnFirstSentence();
}
// The board tab open on each page, kept for this browser tab's session so a reload lands back on it.
const openTabKey = (id: string): string => `policy-review:open-tab:${id}`;
let openTabRestored = false; // nothing is written until the landing tab is chosen, so the first render never overwrites it
function rememberOpenTab(): void {
  if (!openTabRestored || !pageId) return;
  const tab = boardMode.kind === 'proposal' ? boardMode.id : boardMode.kind === 'read' ? 'current' : null;
  if (tab) try { sessionStorage.setItem(openTabKey(pageId), tab); } catch { /* storage blocked: a reload opens the default tab */ }
}
// The remembered tab for this page: "current", or a change id still on the page; null otherwise.
function rememberedTab(proposals: Proposal[]): string | null {
  let tab: string | null = null;
  try { tab = sessionStorage.getItem(openTabKey(pageId)); } catch { return null; }
  return tab === 'current' || proposals.some((x) => x.id === tab) ? tab : null;
}
// Where the board opens: the linked change, else the tab open before a reload, else Current when the viewer has
// unpublished edits (so Propose your edits leads), else the first open change.
function landingMode(linkedId: string | null, hasDraftEdits: boolean): typeof boardMode {
  const proposals = data?.proposals ?? [];
  const linked = linkedId ? proposals.find((x) => x.id === linkedId) : undefined;
  if (linked) return { kind: 'proposal', id: linked.id };
  const remembered = rememberedTab(proposals.filter((x) => !isReader() || waitsOnViewer(x)));
  if (remembered) return remembered === 'current' ? { kind: 'read' } : { kind: 'proposal', id: remembered };
  if (hasDraftEdits && data?.canEdit !== false) return { kind: 'read' };
  const open = firstOpenFor();
  return open ? { kind: 'proposal', id: open.id } : { kind: 'read' };
}
// An approver with sentences to review lands on the first one, not the page top.
function landOnFirstSentence(): void {
  if (boardMode.kind !== 'proposal' || !data) return;
  const p = data.proposals.find((x) => x.id === (boardMode as { id: string }).id);
  if (!p) return;
  const prog = reviewProgress(p, data.me.accountId);
  if (!p.reviewers.some((r) => r.accountId === data!.me.accountId) || prog.unreviewed === 0) return;
  focusAt = p.changes.findIndex((_, i) => !prog.sentences[String(i)] || prog.sentences[String(i)].verdict === 'ask');
  if (focusAt < 0) focusAt = 0;
  // The page opens at its top so the whole is seen first; the strip and the focus ring say where the reading starts.
  render();
}
async function openBoard(): Promise<void> {
  if (demo()) { surface = 'board'; pagesList = [{ pageId: '1', title: 'Service fee schedule', open: 1, queued: 2, total: 4 }]; boardMode = { kind: 'proposal', id: '1-3' }; render(); return; }
  await invoke('openBoard', { pageId });
  const b = (bridge ??= (await import('@forge/bridge')) as unknown as Bridge);
  const board = data?.board ?? (appPath ? `${appPath}/board` : '/wiki/apps');
  await b.router.open(board); // a new tab: the page you were reading stays put
}

async function reload(started?: { page: Promise<Data>; side: Promise<SideFacts> }): Promise<void> {
  if (demo()) { data = pageId === '1' ? DEMO : demoPage(pagesList.find((r) => r.pageId === pageId) ?? { pageId, title: `Page ${pageId}` }); chainCheck = await demoChainCheck(pageId); refreshPageRow(); render(); return; } // each page shows its own chain
  // The popup shows no integrity, draft or chain facts: one lean read instead of five calls.
  if (surface === 'popup') { data = (await invoke('page', { pageId, view: 'popup' })) as Data; render(); return; }
  // The page renders as soon as it is read; the history, draft and audit-chain checks fill in when they land.
  const { page, side } = started ?? { page: invoke('page', { pageId }) as Promise<Data>, side: fetchSideFacts(pageId) };
  const forPage = pageId;
  data = await page;
  integrity = []; chainCheck = null; draftStatus = null; // the last page's checks never show on this one
  refreshPageRow();
  render();
  const facts = await side;
  if (pageId !== forPage) return; // moved on to another page meanwhile
  applySideFacts(facts);
  render();
}
// The left list's row for this page and its rows in the report, recomputed from the page just read; other pages keep
// what the board loaded. Without this the counts said what was true on arrival.
function refreshPageRow(): void {
  if (!data) return;
  const ps = data.proposals;
  const mine = waitingReport([{ pageId, title: data.page.title, proposals: ps }], new Date().toISOString());
  report = [...report.filter((r) => String(r.pageId) !== String(pageId)), ...mine].sort((a, b) => b.days - a.days);
  calendar = [...calendar.filter((r) => String(r.pageId) !== String(pageId)), ...publishCalendar([{ pageId, title: data.page.title, proposals: ps }])].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  sent = [...sent.filter((r) => String(r.pageId) !== String(pageId)), ...sentBy([{ pageId, title: data.page.title, proposals: ps }], data.me.accountId)].sort((a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : 0));
  const meToRead = effectiveAudience(data.audience ?? [], data.audienceGroups ?? []).some((a) => a.accountId === data!.me.accountId) && (data.acks ?? {})[data.me.accountId]?.version !== data.page.version;
  pagesList = pagesList.map((r) => (String(r.pageId) === String(pageId) ? { ...r, title: data!.page.title, open: ps.filter((x) => isOpen(x) && !x.scheduled).length, queued: queueOf().length, total: ps.length, late: mine.filter((x) => x.late).length, meToRead, dueDate: data!.review?.dueDate ?? r.dueDate ?? null } : r));
}

// Open: still under review. Merged, scheduled, withdrawn and held drafts are not.
const isOpen = (p: Proposal): boolean => !p.merged && !p.held && !p.withdrawn;
const roleOf = (r: { role: string; name: string }): string => r.role || r.name; // a reviewer with no role is named instead

type ActResult = { error?: string; [key: string]: unknown };
async function actResult(key: string, payload: Record<string, unknown>, local: () => void): Promise<ActResult> {
  if (demo()) { local(); saveDemoState(); refreshPageRow(); render(); return {}; }
  const result = (await invoke(key, { pageId, ...payload })) as ActResult;
  if (result.error) return result;
  await reload();
  return result;
}
async function act(key: string, payload: Record<string, unknown>, local: () => void): Promise<string | null> {
  return (await actResult(key, payload, local)).error ?? null;
}

// The demo's read, as the backend keeps it: the earlier read moves into history, never dropped.
function ackLocal(v: number): void { const me = data!.me; const before = data!.acks[me.accountId]; data!.acks[me.accountId] = { name: me.displayName, version: v, at: new Date().toISOString(), history: before ? [...(before.history ?? []), { version: before.version, at: before.at }] : [] }; }
// A carried-over version laid out like an approved one: where, who and when, then the line that Policy did not see it.
const carriedOverRows = (r: Receipt): HTMLElement => {
  const c = r.carriedOver!;
  const keep = (text: string): HTMLElement => el('span', 'nowrap', text); // a name or a date never breaks across lines
  const line = (...parts: (string | HTMLElement)[]): HTMLElement => { const span = el('span'); span.append(...parts); return span; };
  const approvers = r.approvedBy.flatMap((a, k) => [...(k ? [', '] : []), keep(a.role ? `${a.role} (${a.name})` : a.name)]);
  const box = rows([['Approved in', c.from], ['Approved by', line(...approvers, ' · ', keep(when(c.approvedOn)))], ['Recorded by', line(keep(c.recordedBy), ' · ', keep(when(c.recordedAt)))], ...(c.link ? [['Old record', oldRecordLink(c.link)] as [string, Node | string]] : [])]);
  box.classList.add('carried-over');
  box.append(el('p', 'small muted', 'Not approved in Policy'));
  return box;
};
// The old app's record: a link showing only its host when it is https, plain text otherwise; one line, ellipsised.
const oldRecordLink = (link: string): HTMLElement => {
  let url: URL | null = null; try { url = new URL(link); } catch { /* not a URL: shown as typed */ }
  if (!url || url.protocol !== 'https:') return el('span', 'old-record', link);
  const a = outsideLink(url.href, `${url.host} ›`, 'old-record'); a.title = url.href; return a;
};
// Today where the viewer is, as YYYY-MM-DD: UTC's date is yesterday until 8am in Kuala Lumpur.
const localDay = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Carried over: recorded once by a page editor, for a page approved in another app before Policy Approvals.
let carryDraft: { source: string; other: string; approvers: Reviewer[]; approvedOn: string; link: string } | null = null;
// A page editor on a page with no approval on record: recording the old approval is the page's next step.
const carryOverDue = (): boolean => data!.canEdit !== false && !data!.receipts.length && !data!.proposals.some((p) => p.merged);
function carryOverBlock(v: number): HTMLElement {
  if (!carryDraft) { const line = el('p', 'small carry-over-link next-step'); line.append(document.createTextNode('Next step '), button('Record approval from your old app', () => { carryDraft = { source: CARRY_SOURCES[0], other: '', approvers: [], approvedOn: '', link: '' }; render(); }, 'button primary')); return line; }
  const block = el('div', 'rail-block carry-over');
  const d = carryDraft;
  const field = (label: string, input: HTMLElement): HTMLElement => { const l = el('label', 'small field'); l.append(document.createTextNode(`${label} `), input); return l; };
  const source = el('select'); for (const name of CARRY_SOURCES) { const o = el('option', undefined, name); o.value = name; source.append(o); } source.value = d.source;
  const other = el('input'); other.placeholder = 'Name of the app'; other.value = d.other; other.style.display = d.source === 'Other' ? '' : 'none';
  source.addEventListener('change', () => { d.source = source.value; other.style.display = d.source === 'Other' ? '' : 'none'; });
  other.addEventListener('input', () => { d.other = other.value; });
  const chips = el('div', 'reviewers');
  const drawChips = (): void => {
    chips.replaceChildren();
    for (const r of d.approvers) { const chip = el('span', 'chip'); const role = el('input', 'role'); role.value = r.role; role.placeholder = 'Role (Legal, HR, CFO)'; role.addEventListener('input', () => { r.role = role.value; }); chip.append(document.createTextNode(`${r.name} · `), role, button('×', () => { d.approvers = d.approvers.filter((x) => x.accountId !== r.accountId); drawChips(); }, 'link')); chips.append(chip); }
    if (!d.approvers.length) chips.append(el('span', 'small', 'Nobody added yet'));
  };
  drawChips();
  const picker = peoplePicker('Add an approver', 'Approved by', (u) => { if (!d.approvers.some((x) => x.accountId === u.accountId)) d.approvers.push({ accountId: u.accountId, name: u.displayName, role: '' }); drawChips(); });
  const date = el('input'); date.type = 'date'; date.max = localDay(); date.value = d.approvedOn; date.addEventListener('input', () => { d.approvedOn = date.value; });
  const link = el('input'); link.placeholder = 'https://…'; link.value = d.link; link.addEventListener('input', () => { d.link = link.value; });
  const note = el('p', 'small');
  const save = button('Record as carried over', async () => {
    const payload = { source: d.source === 'Other' ? d.other.trim() : d.source, approvers: d.approvers, approvedOn: d.approvedOn, link: d.link.trim(), version: v, today: localDay() };
    const invalid = carryOverError({ receipts: data!.receipts, proposals: data!.proposals, ...payload });
    if (invalid) { note.textContent = invalid; return; }
    const err = await act('carryOver', payload, () => { data!.receipts = carriedOverReceipts({ pageId, blocks: data!.page.blocks, ...payload, by: data!.me.displayName, byId: data!.me.accountId, at: new Date().toISOString(), storageSha: '' }); });
    if (err) { note.textContent = err; return; }
    carryDraft = null; say(`Version ${v} recorded as carried over from ${payload.source}`); render();
  }, 'button primary');
  const cancel = button('Cancel', () => { carryDraft = null; render(); }, 'link');
  const row = el('div', 'compose-actions'); row.append(save, cancel);
  block.append(el('p', 'label', `Who approved version ${v} before Policy`), field('Approved in', source), other, el('p', 'small', 'Approved by'), chips, picker, field('Approved on', date), field('Link to the old record (optional)', link), el('p', 'small muted', `This records version ${v} as it is on the page now. Policy did not see this approval, and every receipt will say so.`), row, note);
  return block;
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
  left.append(el('p', 'label', `Version ${v} is live`));
  // The version's own receipt: the change that made it, who approved it, from when. A page with no merge says so.
  const f = data!.inForce;
  if (f && f.version === v) left.append(rows([['Change', `“${f.title}”`], ['Approved by', f.approvals.map((a) => `${roleOf(a)} (${a.name}${a.for ? ` for ${a.for}` : ''}) · ${when(a.at)}${a.via === 'slack' ? ' · from Slack' : ''}${selfApproved(f, a) ? ' · self-approved' : ''}`).join(', ') || 'nobody on record'], ['Effective', f.effectiveDate ? longDate(f.effectiveDate) : f.publishedAt ? `${longDate(f.publishedAt)} · on publish` : 'on publish'], ...(f.reverts ? [['Reverts', `version ${f.reverts.version} “${f.reverts.title}”`] as [string, string]] : [])]));
  else {
    const carried = data!.receipts.find((r) => r.carriedOver && r.version === v);
    if (carried) left.append(carriedOverRows(carried));
    else { left.append(el('p', 'small', 'No approval on record for this version')); if (carryOverDue()) left.append(carryOverBlock(v)); }
  }
  // The viewer's own lines first: what moved since they last read, and whether they are on the list with a date.
  const since = sinceLastRead();
  if (since) { const line = el('p', 'small'); const go = el('a', undefined, `${changeCount(since.receipts.length)} changed`); go.href = '#'; go.addEventListener('click', (e) => { e.preventDefault(); openFirstSince(since); }); line.append(document.createTextNode(since.read ? `Changed since version ${since.version} · ` : `Since you read version ${since.version} · `), go, document.createTextNode(' · marked on the page')); left.append(line); }
  if (!isReader()) left.append(el('p', 'small', current.length ? `${current.length} ${current.length === 1 ? 'person has' : 'people have'} read version ${v}` : `Nobody has read version ${v} yet`)); // a reader never sees who else read
  // Downloads, revert, the audit chain and older readers: one fold, so a reader meets the version and one button.
  const details = el('details', 'version-details');
  details.append(el('summary', 'link', 'Version details'));
  if ((f && f.version === v) || data!.receipts.some((r) => r.carriedOver && r.version === v)) { const dl = el('p', 'small download-version'); dl.append(document.createTextNode('Download this version · '), button('Word', () => void downloadVersion('docx'), 'link'), document.createTextNode(' · '), button('PDF', () => void downloadVersion('pdf'), 'link')); details.append(dl); }
  const chain = chainEvidence(); if (chain) details.append(chain);
  if (older.length && !isReader()) details.append(el('p', 'small', `Read an older version: ${older.map((a) => `${a.name} (v${a.version})`).join(', ')}`));
  if (f && f.version === v && f.proposalId && data!.canEdit !== false) details.append(revertBlock(f));
  if (details.children.length > 1) left.append(details);
  box.append(left);
  const note = el('p', 'small');
  if (mine?.version === v) box.append(el('span', 'small ok', `✓ You read version ${v} on ${when(mine.at)}`));
  else box.append(button(`I’ve read version ${v}`, async () => { const err = await act('ack', { version: v }, () => { ackLocal(v); }); if (err) { say(err); await reload(); render(); } else { say(`Read version ${v} · recorded ${when(new Date().toISOString())}`); render(); } }, meToRead() && !carryOverDue() ? 'button primary' : 'button')); // the next step leads on a page with no approval on record
  box.append(note);
  return box;
}
// The viewer's own Must read line: always grey; the Must read block is the one place overdue is loud.
const mustReadOverdue = (): boolean => Boolean(data?.review && data.review.dueDate < new Date().toISOString().slice(0, 10));
const mustReadLine = (v: number): string => (!data?.review ? `You must read version ${v}` : mustReadOverdue() ? `Version ${v} · overdue since ${longDate(data.review.dueDate)}` : `You must read version ${v} by ${longDate(data.review.dueDate)}`);
// The sentences published since the viewer's last read receipt: the app holds both and joins them here.
// After the read the marks stay, measured from the read before it, until the page moves to another version.
function sinceLastRead(): { version: number; receipts: Receipt[]; read: boolean } | null {
  const mine = (data?.acks ?? {})[data?.me.accountId ?? ''];
  if (!data || !mine) return null;
  const read = mine.version >= data.page.version;
  const base = read ? Math.max(-1, ...(mine.history ?? []).map((h) => h.version).filter((v) => v < data!.page.version)) : mine.version;
  if (base < 0) return null;
  const receipts = data.receipts.filter((r) => !r.carriedOver && r.version > base && data!.page.blocks.some((b) => b.text === r.newText));
  return receipts.length ? { version: base, receipts, read } : null;
}
// Opens the record card on the first sentence that changed since the viewer's last read.
function openFirstSince(since: { receipts: Receipt[] }): void {
  const b = data!.page.blocks.find((x) => since.receipts.some((r) => r.newText === x.text));
  if (!b) return;
  picked = { ...b }; askOpen = false; render();
  document.querySelector(window.innerWidth <= 900 ? '#receipt-card' : '.doc .since')?.scrollIntoView({ behavior: 'smooth', block: window.innerWidth <= 900 ? 'start' : 'center' });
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
const diffTokens = diffTokensUntyped as (text: string) => string[];
function wordDiff(oldText: string, newText: string): { added: Set<number>; removed: Set<number> } {
  // Words are compared without trailing punctuation, so "day." and "day," are the same word.
  const bare = (t: string): string => t.replace(/[.,;:!?)]+$/, '');
  const a = diffTokens(oldText).map(bare), b = diffTokens(newText).map(bare);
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
  const nb = diffTokens(newText).length, na = diffTokens(oldText).length;
  if (runs(d.added, nb) > 3 || runs(d.removed, na) > 3) return { added: new Set(Array.from({ length: nb }, (_, k) => k)), removed: new Set(Array.from({ length: na }, (_, k) => k)) };
  return d;
}
function withMarks(text: string, marked: Set<number>, tag: 'mark' | 's'): HTMLElement {
  // Changed words that sit next to each other share one mark, so a rewritten clause reads as one run, not a stutter.
  const span = el('span');
  const toks = diffTokens(text);
  let run: HTMLElement | null = null;
  toks.forEach((tok, k) => {
    const changed = marked.has(k) && tok.trim() !== '';
    const bridge = !tok.trim() && run !== null && marked.has(k + 1) && (toks[k + 1] ?? '').trim() !== '';
    if (changed || bridge) { if (!run) { run = el(tag); span.append(run); } run.append(document.createTextNode(tok)); }
    else { run = null; span.append(document.createTextNode(tok)); }
  });
  return span;
}
// The demo's "Try a reword": one figure changed as the proposer would, and the way back.
let rewordUndo: { id: string; before: Proposal } | null = null;
let rewordedAt = 0; // when the demo reword ran, so the approval count can flash once
function tryReword(p: Proposal): void {
  rewordUndo = { id: p.id, before: structuredClone(p) };
  const first = p.changes[0];
  const bumped = first.newText.replace(/\d+/, (n) => String(Number(n) + 5));
  const changes = [{ ...first, newText: bumped === first.newText ? `${first.newText} (reworded)` : bumped }, ...p.changes.slice(1)];
  const back = currentApprovals(p);
  Object.assign(p, revise(p, changes, new Date().toISOString())); rewordedAt = Date.now();
  say(`Reworded · ${back} approval${back === 1 ? '' : 's'} back to waiting · ticks on unchanged sentences stay`); render();
}
function undoReword(p: Proposal): void {
  if (rewordUndo?.id === p.id) Object.assign(p, rewordUndo.before);
  rewordUndo = null; say('Reword undone'); render();
}
// On a reworded sentence: whose approval was of the earlier wording, and that it no longer counts.
function rewordHero(p: Proposal, c: Change, i: number): HTMLElement | null {
  if (!isOpen(p) || p.held || p.scheduled) return null;
  const stale = p.reviewers.filter((r) => { const a = p.approvals[r.accountId]; if (!a || a.revision === p.revision || p.objections?.[r.accountId]) return false; const signed = wordingAt(p, a.revision); return !signed || !signed.some((x) => x.oldText === c.oldText && x.newText === c.newText); });
  const line = el('p', 'reword-note');
  if (stale.length) line.append(`${andList(stale.map((r) => r.name))} approved the earlier wording · it no longer counts${p.revisedAt ? ` · reworded ${daysSince(p.revisedAt) === 0 ? 'today' : `${daysSince(p.revisedAt)} day${daysSince(p.revisedAt) === 1 ? '' : 's'} ago`}` : ''}`);
  const canTry = demo() && i === 0 && p.authorId !== data!.me.accountId && data!.canEdit !== false;
  if (canTry) {
    if (stale.length) line.append(' · ');
    line.append(rewordUndo?.id === p.id ? button('Undo the reword', () => undoReword(p), 'link') : button('Try a reword', () => tryReword(p), 'link'));
  }
  return line.childNodes.length ? line : null;
}
function docView(page: Page, changes: Change[], ticks?: Set<number>): HTMLElement {
  const doc = el('article', 'doc');
  whyOnPage = '';
  const viewing = boardMode.kind === 'proposal' ? data?.proposals.find((x) => x.id === (boardMode as { id: string }).id) ?? null : null;
  doc.append(el('h1', 'doc-title', page.title));
  const count = (re: RegExp): number => (page.storage.match(re) ?? []).length;
  const hidden = [[count(/<table\b/g), 'table'], [count(/<ac:image\b/g), 'image'], [count(/<ac:structured-macro\b/g), 'macro']].filter(([n]) => (n as number) > 0) as [number, string][];
  if (hidden.length) {
    const note = el('p', 'doc-note');
    note.append(document.createTextNode(`Text only · ${hidden.map(([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`).join(', ')} not shown · `));
    note.append(wikiLink(`/wiki/pages/viewpage.action?pageId=${page.id}`, 'open the page'));
    doc.append(note);
  }
  // The one affordance the page needs: every sentence answers "where did this come from" on a click.
  if (boardMode.kind === 'read' && data?.receipts.length) doc.append(el('p', 'doc-note', 'Click a sentence to see who approved it'));
  const byOld = new Map<string, { c: Change; i: number }>();
  const additions = new Map<string, { c: Change; i: number }[]>();
  // Identical paragraphs: a change marks only the copy it names (occurrence), not every copy.
  const seenText = new Map<string, number>();
  const TOP = '\u0001top'; // a sentence added above the first block, where publish puts it
  changes.forEach((c, i) => { if (c.oldText) byOld.set(`${c.oldText}\u0000${c.occurrence ?? 0}`, { c, i }); else { const k = c.atStart ? TOP : c.after ?? ''; additions.set(k, [...(additions.get(k) ?? []), { c, i }]); } });
  const tagOf = (b: Block): 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'li' | 'p' => (/^h[1-6]$/.test(b.tag) ? (b.tag as 'h2') : b.tag === 'li' ? 'li' : 'p');
  // On a phone the record card sits under the page, so a tap brings it into view instead of changing nothing on screen.
  const sinceTexts = new Set(boardMode.kind === 'read' ? (sinceLastRead()?.receipts ?? []).map((r) => r.newText) : []);
  const sentence = (b: Block, text: string): HTMLElement => {
    const heading = /^h[1-6]$/.test(b.tag);
    const node = el(tagOf(b), heading ? 'heading' : 'sentence', text);
    if (b.tag === 'li') node.classList.add('li');
    if (!heading) { node.tabIndex = 0; (node as HTMLElement).addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); node.click(); } }); }
    if (!heading) node.addEventListener('click', () => { picked = { ...b, text }; askOpen = false; render(); if (window.innerWidth <= 900) document.getElementById('receipt-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    if (picked && picked.text === text) node.classList.add('picked');
    if (sinceTexts.has(text)) { node.classList.add('since'); node.title = 'Changed since you last read'; }
    if (sinceTexts.has(text)) { const wrap = el('div', 'since-wrap'); wrap.append(node, el('p', 'since-note', `Changed since version ${sinceLastRead()?.version ?? ''}`)); return wrap; }
    return node;
  };
  const mark = (node: HTMLElement, c: Change, i: number): HTMLElement => {
    const wrap = el('div', `changed${c.oldText && !c.newText ? ' removed' : ''}`);
    wrap.id = `change-${i}`;
    if (ticks) { const t = el('input'); t.type = 'checkbox'; t.checked = ticks.has(i); t.className = 'tick'; t.setAttribute('aria-label', `Include “${c.newText || c.oldText}”`); t.addEventListener('change', () => { if (t.checked) ticks.add(i); else ticks.delete(i); render(); }); wrap.append(t); }
    if (c.oldText && c.newText) { const d = readableDiff(c.oldText, c.newText); node.replaceChildren(withMarks(c.newText, d.added, 'mark')); wrap.append(node); const was = el('p', 'was'); was.append(document.createTextNode('was: '), withMarks(c.oldText, d.removed, 's')); wrap.append(was); }
    else wrap.append(node);
    if (!c.oldText) wrap.append(el('p', 'was', 'new sentence'));
    if (c.oldText && !c.newText) wrap.append(el('p', 'was', 'removed'));
    if (viewing) { const hero = rewordHero(viewing, c, i); if (hero) wrap.append(hero); }
    if (viewing) sentenceReview(wrap, viewing, i);
    return wrap;
  };
  // A change whose old sentence is gone but whose new sentence is on the page (merged, or merged by another proposal)
  // is shown against that sentence; one with neither is listed at the end as no longer matching the page.
  const onPage = new Set(page.blocks.map((b) => b.text));
  const byNew = new Map<string, { c: Change; i: number }>();
  changes.forEach((c, i) => { if (c.oldText && !onPage.has(c.oldText) && c.newText && onPage.has(c.newText)) byNew.set(c.newText, { c, i }); });
  const shown = new Set<number>();
  // On Current, a sentence an open change edits says so under it, so a reader does not lean on wording about to move.
  const underReview = new Map<string, Proposal>();
  if (boardMode.kind === 'read') for (const p of data?.proposals ?? []) if (isOpen(p) && !p.scheduled && (!isReader() || waitsOnViewer(p))) for (const c of p.changes) if (c.oldText && !underReview.has(c.oldText)) underReview.set(c.oldText, p);
  for (const { c, i } of additions.get(TOP) ?? []) { doc.append(mark(el('p', 'sentence', c.newText), c, i)); shown.add(i); }
  for (const block of page.blocks) {
    const nth = seenText.get(block.text) ?? 0; seenText.set(block.text, nth + 1);
    const hit = byOld.get(`${block.text}\u0000${nth}`) ?? byNew.get(block.text);
    if (hit) { doc.append(mark(sentence(block, hit.c.newText || block.text), hit.c, hit.i)); shown.add(hit.i); }
    else {
      doc.append(sentence(block, block.text));
      const p = underReview.get(block.text);
      if (p) { const a = el('a', 'under-review', 'change under review ›'); a.href = '#'; a.title = `“${p.title}”`; a.addEventListener('click', (e) => { e.preventDefault(); boardMode = { kind: 'proposal', id: p.id }; picked = null; focusAt = 0; openForm = null; render(); }); doc.append(a); }
    }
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
// What a changed sentence carries beyond its text: the proposer's why, everyone's verdicts, and for a pending approver
// the four moves. A ticked sentence folds to one line. The proposer gets "Use this wording" on a suggestion.
// Petal's shapes: a lozenge for a state, a card head (lozenge + byline), folded rows (TAG · one line), related rows.
const lozenge = (text: string, kind: string): HTMLElement => el('span', `lozenge lz-${kind}`, text);
const cardHead = (state: HTMLElement, byline: string): HTMLElement => { const h = el('div', 'card-head'); h.append(state, el('span', 'date', byline)); return h; };
const rows = (specs: ([string, Node | string] | null)[]): HTMLElement => {
  const box = el('div', 'rows');
  for (const spec of specs) { if (!spec) continue; const row = el('div', 'row'); row.append(el('span', 'row-tag', spec[0]), typeof spec[1] === 'string' ? el('span', undefined, spec[1]) : spec[1]); box.append(row); }
  return box;
};
const relatedRow = (head: (Node | string)[], right: string, sub?: Node | string): HTMLElement => {
  const row = el('div', 'related-row');
  const h = el('p', 'related-head'); for (const x of head) h.append(typeof x === 'string' ? document.createTextNode(x) : x);
  row.append(h, el('span', 'related-relation small', right));
  if (sub) { const sl = el('span', 'related-state small'); if (typeof sub === 'string') sl.textContent = sub; else sl.append(sub); row.append(sl); }
  return row;
};
// A change's history as steps, oldest first, ending in what it waits on now; dates as the rest of the card reads them.
// Folded: it answers "which wording was approved, and when" without pushing the change's facts down.
const STEP_WORD: Record<string, string> = { proposed: 'Proposed', reworded: 'Reworded', objection: 'Objection', scheduled: 'Scheduled', 'outside approval': 'Approved outside', approved: 'Approved', published: 'Published', now: 'Now' };
const openHistoryIds = new Set<string>(); // changes whose History fold the viewer opened; render() rebuilds the fold
function changeHistory(p: Proposal): HTMLElement | null {
  const steps = historySteps(p, { now: new Date().toISOString(), dayOf: when });
  if (steps.length < 2) return null; // a published change with one step has nothing to trace
  const fold = el('details', 'change-history');
  fold.open = openHistoryIds.has(p.id);
  fold.addEventListener('toggle', () => { if (fold.open) openHistoryIds.add(p.id); else openHistoryIds.delete(p.id); });
  fold.append(el('summary', 'small', `History · ${steps.length} steps`));
  const list = el('ol', 'trail');
  for (const e of steps) {
    const li = el('li', `step${e.type === 'reworded' || e.detail.includes('no longer counts') ? ' turned' : ''}${e.open ? ' waiting' : ''}`); // a reword is the step that drops approvals
    li.append(el('span', 'dot'), el('span', 'name', STEP_WORD[e.type] ?? e.type), el('span', 'detail', e.open ? e.detail : `${e.by} · ${e.when}${e.detail ? ` · ${e.detail}` : ''}`));
    list.append(li);
  }
  fold.append(list);
  return fold;
}
// The state of a change as a lozenge: one word, one colour.
const stateLozenge = (p: Proposal): HTMLElement => {
  const { ready, objected } = reviewState(p) as unknown as { ready: boolean; objected: Reviewer[] };
  return p.merged ? lozenge(`Published · v${p.merged.version}`, 'decided') : p.withdrawn ? lozenge('Withdrawn', 'neutral') : p.scheduled ? (p.scheduled.error ? lozenge('Publish stopped', 'blocked') : lozenge(`Publishes ${longDate(p.scheduled.at)}`, 'decided'))
    : p.held ? lozenge('AI draft', 'neutral') : objected.length ? lozenge('Objection', 'blocked') : ready ? lozenge('Ready to publish', 'decided') : p.stale ? lozenge('Behind the page', 'warn') : lozenge('Waiting', 'next');
};
function sentenceReview(wrap: HTMLElement, p: Proposal, i: number): void {
  const me = data!.me;
  if (p.reason && i === 0) { wrap.append(el('p', 'why', `Why · ${p.reason}`)); whyOnPage = p.id; }
  const chips = el('details', 'verdicts');
  const label = (v: Verdict): string => (v.verdict === 'ok' ? `Looks right${v.used ? ' · their wording was used' : ''}` : v.verdict === 'no' ? `Not this${v.reason ? `: ${v.reason}` : ''}` : v.verdict === 'wording' ? `Suggests “${v.wording}”` : `Asks: ${v.reason ?? ''}`) + (v.question ? ` · asked: ${v.question}` : '');
  // A delegate reviews under the reviewer's name; what they see of themselves is that reviewer's slot.
  const slot = reviewerFor(p, me.accountId);
  const mineId = slot?.reviewer.accountId ?? me.accountId;
  for (const r of p.reviewers) {
    const mine = verdictsAt(p, r.accountId)[String(i)];
    if (!mine || r.accountId === mineId) continue;
    const chip = el('p', 'verdict'); chip.append(el('span', 'role-tag', roleOf(r)), document.createTextNode(` ${label(mine)}`)); chips.append(chip);
  }
  // Other approvers' words wait behind one quiet line, so the reader forms their own view first.
  if (chips.childElementCount) {
    const others = p.reviewers.filter((r) => r.accountId !== mineId).map((r) => verdictsAt(p, r.accountId)[String(i)]).filter(Boolean);
    const noes = others.filter((v) => v.verdict === 'no').length, wordings = others.filter((v) => v.verdict === 'wording').length;
    const who = [...chips.querySelectorAll('.role-tag')].map((x) => x.textContent ?? '');
    const asks = questions(p).filter((q) => q.index === i && q.by.accountId !== mineId).length;
    const flags = [noes ? `${noes} not this` : '', wordings ? `${wordings} suggestion${wordings === 1 ? '' : 's'}` : '', asks ? `${asks} question${asks === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
    chips.prepend(el('summary', 'small muted', `${andList(who)} ${who.length === 1 ? 'has' : 'have'} answered${flags ? ` · ${flags}` : ''}`));
    // The proposer has to act on a no or a wording, so for them it is open.
    if (p.authorId === me.accountId && (noes || wordings)) chips.open = true;
    wrap.append(chips);
  }
  const isAuthor = p.authorId === me.accountId;
  const mine = slot?.reviewer;
  const canReview = !!mine && isOpen(p) && !p.held && !(isAuthor && p.reviewers.length > 1) && !p.scheduled;
  const myVerdict = reviewProgress(p, mineId).sentences[String(i)];
  if (i === focusAt && boardMode.kind === 'proposal' && reviewerFor(p, me.accountId) && !(p.authorId === me.accountId && p.reviewers.length > 1)) wrap.classList.add('focus');
  // The questions on this sentence, with the proposer's answer under each; the proposer gets a reply box.
  const asked = questions(p).filter((q) => q.index === i);
  for (const q of asked) {
    const line = el('p', 'small question'); line.append(el('span', 'role-tag', roleOf(q.by)), document.createTextNode(` asks: ${q.question}`));
    wrap.append(line);
    if (q.answer) wrap.append(el('p', 'small answer', `${p.author.split(' ')[0]} answered ${when(q.answer.at)}: ${q.answer.text}`));
  }
  if (isAuthor && asked.some((q) => !q.answer) && isOpen(p) && !p.scheduled) {
    const form = openForm && openForm.index === i && openForm.kind === 'answer' ? openForm : null;
    if (form) {
      const box = el('div', 'compose form sentence-form');
      const input = el('textarea'); input.rows = 2; input.placeholder = 'Your answer, in one line';
      const send = button('Send answer', async () => {
        const text = input.value.trim();
        const err = await act('answer', { proposalId: p.id, index: i, text }, () => { p.answers = { ...(p.answers ?? {}), [String(i)]: { text, by: me.displayName, byId: me.accountId, at: new Date().toISOString() } }; openForm = null; });
        if (err) box.append(el('p', 'small error', err)); else { say(`Answered · ${andList(asked.filter((q) => !q.answer).map((q) => q.by.name))} told on the page`); render(); }
      }, 'button primary');
      send.disabled = true; input.addEventListener('input', () => { send.disabled = !input.value.trim(); });
      const actions = el('div', 'compose-actions'); actions.append(send, button('Cancel', () => { openForm = null; render(); }, 'link'));
      box.append(input, actions); wrap.append(box); setTimeout(() => input.focus(), 0);
    } else wrap.append(button('Answer', () => { openForm = { index: i, kind: 'answer' }; render(); }, 'link'));
  }
  // The proposer takes a suggested wording into the change; the reword keeps every other tick.
  if (isAuthor && isOpen(p) && !p.scheduled) {
    for (const r of p.reviewers) {
      const w = verdictsAt(p, r.accountId)[String(i)];
      if (!w || w.verdict !== 'wording' || !w.wording) continue;
      // One confirm step that says what carries: approvals go back to waiting, ticks on unchanged sentences stay.
      const confirm = el('div', 'compose-actions'); confirm.style.display = 'none';
      confirm.append(el('span', 'small', `Use ${roleOf(r)}’s wording?${rewordNote(p)}`), button('Yes, reword', async () => {
        const changes = p.changes.map((c, k) => (k === i ? { ...c, newText: w.wording as string } : c));
        const err = await act('revise', { proposalId: p.id, changes }, () => { Object.assign(p, revise(p, changes, new Date().toISOString())); });
        if (err) wrap.append(el('p', 'small error', err));
        else { say(`Reworded with ${roleOf(r)}’s wording · their tick stays`); render(); }
      }, 'link'), button('Not now', () => { confirm.style.display = 'none'; }, 'link'));
      wrap.append(button(`Use ${roleOf(r)}’s wording`, () => { confirm.style.display = ''; }, 'button'), confirm);
    }
  }
  if (!canReview || !mine) return;
  const note = el('p', 'small');
  const set = async (verdict: Verdict['verdict'] | 'clear', reason = '', wording = ''): Promise<void> => {
    const hadApproved = p.approvals[mineId]?.revision === p.revision;
    const err = await act('review', { proposalId: p.id, index: i, verdict, reason, wording, revision: p.revision, text: p.changes[i]?.newText }, () => {
      Object.assign(p, review(p, mine, i, { verdict, reason, wording }, new Date().toISOString())); // the server's own step, so History keeps a retired approval
      openForm = null; if (verdict === 'ok') focusAt = Math.min(i + 1, p.changes.length - 1);
    });
    if (err) { note.textContent = err; return; }
    const fresh = data!.proposals.find((x) => x.id === p.id) ?? p;
    if (hadApproved && !fresh.approvals[mineId]) { say('Your approval is taken back · tick every sentence to approve again'); render(); }
  };
  if (myVerdict) {
    wrap.classList.add(`mine-${myVerdict.verdict}`);
    const line = el('p', 'my-verdict');
    line.append(el('span', 'mark', myVerdict.verdict === 'ok' ? '✓' : myVerdict.verdict === 'no' ? '✗' : myVerdict.verdict === 'wording' ? '✎' : '?'), document.createTextNode(` ${myVerdict.used ? 'Looks right · your wording was used' : label(myVerdict)} `), button('Change', () => void set('clear'), 'link'));
    wrap.append(line);
    if (myVerdict.verdict !== 'ask') return;
  }
  const form = openForm && openForm.index === i && openForm.kind !== 'answer' ? openForm.kind : null;
  const row = el('div', 'verdict-actions');
  row.append(
    button('Looks right', () => void set('ok'), 'button verdict-ok'),
    button('Not this', () => { openForm = { index: i, kind: 'no' }; render(); }, form === 'no' ? 'link on' : 'link'),
    button('Suggest wording', () => { openForm = { index: i, kind: 'wording' }; render(); }, form === 'wording' ? 'link on' : 'link'),
    button(`Ask ${p.author.split(' ')[0]}`, () => { openForm = { index: i, kind: 'ask' }; render(); }, form === 'ask' ? 'link on' : 'link'));
  wrap.append(row);
  if (form) {
    const box = el('div', 'compose form sentence-form');
    const input = el('textarea'); input.rows = form === 'wording' ? 3 : 2;
    if (form === 'wording') input.value = p.changes[i].newText; else input.placeholder = form === 'no' ? 'Why not, in one line' : `One question for ${p.author.split(' ')[0]}`;
    const sendLabel = form === 'wording' ? 'Send wording' : form === 'no' ? 'Send' : 'Ask';
    const actions = el('div', 'compose-actions');
    const sendButton = button(sendLabel, () => void set(form, form === 'wording' ? '' : input.value.trim(), form === 'wording' ? input.value.trim() : ''), 'button primary');
    input.maxLength = 1000;
    // A suggested wording that reads exactly like the sentence suggests nothing, so Send waits for an edit.
    const unchanged = (): boolean => !input.value.trim() || (form === 'wording' && input.value.trim() === p.changes[i].newText.trim());
    sendButton.disabled = unchanged(); input.addEventListener('input', () => { sendButton.disabled = unchanged(); });
    actions.append(sendButton, button('Cancel', () => { openForm = null; render(); }, 'link'));
    box.append(input, actions);
    wrap.append(box);
    setTimeout(() => input.focus(), 0);
  }
  wrap.append(note);
}
// The strip over the page for a pending approver: one segment per sentence, coloured by verdict; a click goes there.
function progressStrip(p: Proposal): HTMLElement | null {
  const me = data!.me;
  const mine = reviewerFor(p, me.accountId)?.reviewer;
  if (!mine || !isOpen(p) || p.held || p.scheduled || (p.authorId === me.accountId && p.reviewers.length > 1)) return null;
  const prog = reviewProgress(p, mine.accountId);
  const strip = el('div', 'strip');
  strip.append(el('span', 'strip-count', `${prog.reviewed} of ${prog.total} sentence${prog.total === 1 ? '' : 's'}`));
  const segs = el('div', 'segments');
  for (let i = 0; i < prog.total; i++) {
    const v = prog.sentences[String(i)];
    const seg = button('', () => { focusAt = i; render(); document.getElementById(`change-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, `seg ${v && v.verdict !== 'ask' ? `seg-${v.verdict}` : 'seg-none'}${i === focusAt ? ' at' : ''}`);
    seg.title = `Sentence ${i + 1}`; seg.setAttribute('aria-label', `Sentence ${i + 1}${v && v.verdict !== 'ask' ? ` · ${v.verdict === 'ok' ? 'looks right' : v.verdict === 'no' ? 'not this' : 'wording suggested'}` : ' · not reviewed'}`);
    segs.append(seg);
  }
  strip.append(segs);
  const nav = el('div', 'strip-nav');
  const go = (d: number): void => { const n = p.changes.length; focusAt = ((focusAt + d) % n + n) % n; render(); document.getElementById(`change-${focusAt}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  nav.append(button('‹', () => go(-1), 'link'), button('›', () => go(1), 'link'));
  strip.append(nav);
  // Once every sentence is ticked the strip offers the way to the approve block; it never scrolls anyone there on its own.
  if (prog.ok === prog.total && prog.total > 0 && p.approvals[mine.accountId]?.revision !== p.revision) strip.append(button('Go to approve', () => document.querySelector('.rail-block.review')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 'link strip-approve'));
  return strip;
}
// The approver's first line on landing: the amounts that moved, and whether this press is the last one.
function approverSummary(p: Proposal): HTMLElement | null {
  const me = data!.me;
  const slot = reviewerFor(p, me.accountId);
  if (!slot || !isOpen(p) || p.held || p.scheduled || (p.authorId === me.accountId && p.reviewers.length > 1)) return null;
  const parts: string[] = [];
  for (const m of moneyChanges(p.changes)) parts.push(m.from ? `${m.from} → ${m.to}${m.pct !== null ? ` (${m.pct > 0 ? '+' : ''}${m.pct}%)` : ''}` : `${m.to} new`);
  const { pending, approved } = reviewState(p);
  const myPending = pending.some((r) => r.accountId === slot.reviewer.accountId);
  parts.push(myPending && pending.length === 1 ? 'you are the last approver' : `${approved.length} of ${p.reviewers.length} approved`);
  if (slot.delegate) parts.push(`you approve for ${slot.reviewer.name}`);
  if (!parts.length) return null;
  return el('p', `summary-line${Date.now() - rewordedAt < 2000 ? ' count-drop' : ''}`, parts.join(' · '));
}
function receiptCard(): HTMLElement | null {
  if (!picked || !data) return null;
  const card = el('div', 'rail-block'); card.id = 'receipt-card';
  card.append(el('p', 'label', 'This sentence'), el('q', 'picked-q', picked.text));
  const r = blame(data.receipts, picked.text);
  const viewing = boardMode.kind === 'proposal' ? data.proposals.find((x) => x.id === (boardMode as { id: string }).id) : undefined;
  const proposed = viewing && !data.page.blocks.some((b) => b.text === picked!.text) && viewing.changes.some((c) => c.newText === picked!.text);
  if (proposed) card.append(el('p', 'small', `Proposed in “${viewing!.title}” · not live yet · effective ${longDate(viewing!.effectiveDate)} if approved`));
  else if (!r) card.append(el('p', 'small', `No approval on record · from before version ${data.page.version}`));
  else if (r.carriedOver) card.append(el('p', 'receipt-title', 'Carried over'), carriedOverRows(r));
  else {
    if (r.title) card.append(el('p', 'receipt-title', r.title));
    card.append(el('p', undefined, `Version ${r.version}, published ${when(r.mergedAt)} by ${r.mergedBy}, effective ${longDate(r.effectiveDate)}.`));
    if (r.reason) card.append(el('p', 'small', `Why: ${r.reason}`));
    card.append(el('p', 'small', `Proposed by ${r.proposedBy}. Approved by ${r.approvedBy.map((a) => `${a.name} (${a.role}${a.for ? ` for ${a.for}` : ''}, ${when(a.at)}${a.via === 'slack' ? ', from Slack' : ''}${selfApproved(r, a) ? ', self-approved' : ''})`).join(', ') || 'nobody on record'}.`));
    if (r.oldText) card.append(el('p', 'small', `Replaced: “${r.oldText}”`));
    if (r.reviewedBy?.length) card.append(el('p', 'small', `Ticked by ${r.reviewedBy.map((a) => `${a.name} (${a.role})`).join(', ')}.`));
  }
  // Anyone can ask about a published sentence; the question lands on the page as a comment to its proposer.
  const anote = el('p', 'small');
  if (askOpen) {
    const form = el('div', 'compose form sentence-form');
    const q = el('textarea'); q.rows = 2; q.placeholder = 'One question about this sentence'; q.maxLength = 500;
    const actions = el('div', 'compose-actions');
    // A question on a proposed sentence goes to that change's proposer; on a published one, to whoever proposed it.
    const asks = proposed ? viewing!.author : r?.proposedBy;
    const askButton = button('Ask', async () => {
      const question = q.value.trim(); if (!question) return;
      const err = await act('askSentence', { text: picked!.text, question, ...(proposed ? { proposalId: viewing!.id } : {}) }, () => { /* demo: nothing to store */ });
      if (err) anote.textContent = err; else { askOpen = false; say(`Asked · ${asks ? `${asks} is mentioned on the page` : 'posted on the page as a comment'}`); render(); }
    }, 'button primary');
    askButton.disabled = true; q.addEventListener('input', () => { askButton.disabled = !q.value.trim(); });
    actions.append(askButton, button('Cancel', () => { askOpen = false; render(); }, 'link'));
    form.append(q, actions); card.append(form, anote);
    setTimeout(() => q.focus(), 0);
  } else card.append(button('Ask about this sentence', () => { askOpen = true; render(); }, 'link'));
  card.append(button('Close', () => { picked = null; askOpen = false; render(); }, 'link'));
  return card;
}
// A Jira decision newer than the version in force: one quiet line on Current. Opening it goes to the decision; the
// page owner can start a change with it as the Why, or confirm the page still holds, which clears the line.
let fromDecision: Decision | null = null; // the decision a new change starts from; consumed by step 1
function decisionFlag(): HTMLElement | null {
  const newer = decisionsAfter(data!.decisions ?? [], { version: data!.page.version, versionAt: data!.page.versionAt, check: data!.decisionCheck });
  const d = newer[0]; if (!d) return null;
  const line = el('p', 'rail-block small decision-flag');
  const open = jiraKey(d.issueKey, `Decided in ${d.issueKey} after this version · ${when(d.at)}${siteUrl ? ' ›' : ''}`, d.commentId ? `?focusedCommentId=${d.commentId}` : '', 'decision-open'); open.title = d.text.replace(/^decided:\s*/i, '');
  line.append(open);
  if (data!.canEdit === false) return line;
  const propose = button('Propose a change from it', () => { fromDecision = d; boardMode = { kind: 'propose' }; picked = null; draft = null; compose = null; forgetCompose(); render(); }, 'link');
  const still = button('Still correct', async () => {
    const at = new Date().toISOString();
    if (demo()) data!.decisionCheck = { version: data!.page.version, at, by: data!.me.displayName };
    else { const r = (await invoke('decisionStillCorrect', { pageId })) as { decisionCheck?: Data['decisionCheck']; error?: string }; if (r.error) { say(r.error); render(); return; } data!.decisionCheck = r.decisionCheck ?? null; }
    say(`Version ${data!.page.version} still correct · recorded`); render();
  }, 'link');
  // On a page with no approval on record both fold under ⋯, so the next step stays the one thing to press.
  if (carryOverDue()) { const more = el('details', 'row-more'); const sum = el('summary', 'link', '⋯'); sum.setAttribute('aria-label', 'More for this decision'); more.append(sum, propose, document.createTextNode(' · '), still); line.append(document.createTextNode(' '), more); }
  else line.append(document.createTextNode(' · '), propose, document.createTextNode(' · '), still);
  return line;
}
// Where the viewer stands, by role, before any queue: what to read, what waits on them, when their own change goes live.
// The reader part is a link to the first page to read, soonest due first, opened on its Current tab.
function statusBar(): HTMLElement {
  const toRead = pagesList.filter((r) => r.meToRead).sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
  const parts = statusLine({ toRead: toRead.map((r) => ({ title: r.title, dueDate: r.dueDate ?? null })), waiting: report.filter(waitsOnMe), mine: sent, today: new Date().toISOString().slice(0, 10) });
  const line = el('p', 'status-line');
  line.setAttribute('role', 'status');
  // One clause and one count, the most urgent; the rest are the rows below it.
  const [first] = parts;
  line.append(el('span', 'status-main', first));
  const soonest = toRead[0];
  if (soonest) {
    const go = button('Read now', async () => { pageId = soonest.pageId; picked = null; await reload(); boardMode = { kind: 'read' }; render(); window.scrollTo(0, 0); }, 'button status-read');
    go.title = `Open “${soonest.title}” to read it`;
    line.append(go);
  }
  return line;
}
let navOpen = false; // phone: the page list folds to the open page until asked
function boardView(): HTMLElement[] {
  const board = el('div', 'board');
  const nav = el('nav', `board-nav${navOpen ? '' : ' folded'}`);
  nav.append(el('p', 'label', 'Pages'));
  if (pagesList.length > 1) nav.append(button(navOpen ? 'Show fewer pages' : `Show all ${pagesList.length} pages`, () => { navOpen = !navOpen; render(); }, 'link nav-toggle')); // shown under 600px only
  const waitingPages = new Set(report.filter(waitsOnMe).map((r) => String(r.pageId)));
  for (const row of pagesList) {
    const waits = waitingPages.has(String(row.pageId));
    const b = button(row.title, async () => { pageId = row.pageId; picked = null; navOpen = false; await reload(); const open = firstOpenFor(); boardMode = open ? { kind: 'proposal', id: open.id } : { kind: 'read' }; render(); }, `nav-row${row.pageId === pageId && boardMode.kind !== 'report' ? ' on' : ''}${waits ? ' waits' : ''}`);
    // A reader sees only their own read on each row, never how many others have read.
    const dateInTopBar = row.pageId === pageId && boardMode.kind === 'read'; // said once, in the top bar line
    const counts = row.canEdit === false ? (row.meToRead ? `To read${row.dueDate && !dateInTopBar ? ` by ${when(row.dueDate)}` : ''}` : '') : row.total || !row.audience ? [row.open && !waits ? `${row.open} in review` : '', row.queued ? `${row.queued} scheduled` : '', row.late ? `${row.late} overdue` : ''].filter(Boolean).join(' · ') : `${row.toRead ?? 0} of ${row.audience} to read${row.dueDate ? ` · by ${when(row.dueDate)}` : ''}`; // "waiting on you" stands in for "in review": one line at 1280
    const cue = [waits ? 'waiting on you' : '', counts].filter(Boolean).join(' · ');
    if (cue) b.append(el('span', 'small', cue)); // nothing waiting: the title alone
    nav.append(b);
  }
  const onReport = boardMode.kind === 'report', onRegister = boardMode.kind === 'report' && boardMode.register === true;
  // Kept while something is scheduled, so Publishes soon stays reachable.
  if ((openChangesCount() || calendar.length) && (waitingPages.size || editsAnyPage())) nav.append(button(`All open changes · ${openChangesCount()}`, () => { boardMode = { kind: 'report' }; reportMine = false; picked = null; render(); }, `nav-row report-row${onReport && !onRegister ? ' on' : ''}`));
  if (editsAnyPage()) nav.append(button('Audit', showRegister, `nav-row audit-row${onRegister ? ' on' : ''}`));
  if (!pagesList.length) nav.append(el('p', 'small muted', 'No changes yet · start from a page byline'));
  board.append(nav);
  if (!pagesList.length && boardMode.kind !== 'report') {
    // First run: the one-click sample comes first, in the main column, before any byline hunting.
    const card = el('div', 'doc-wrap empty-board');
    card.append(el('h1', 'title', 'See it on a sample page'), el('p', undefined, 'Creates one policy page with a change waiting on you.'), seedButton());
    board.append(card, el('div', 'rail'));
    return [board];
  }
  if (boardMode.kind === 'report') { board.append(reportView()); return [board]; }
  if (!data) { board.append(el('div', 'doc-wrap'), el('div', 'rail')); return [board]; }
  if (boardMode.kind === 'settings') { board.append(settingsView()); return [board]; }
  const page = data.page;
  const wrap = el('div', 'doc-wrap');
  const ticks = boardMode.kind === 'propose' && draft ? composeState().ticks : undefined;
  wrap.append(topBar());
  const done = doneLine();
  if (done) wrap.append(done);
  const current = boardMode.kind === 'proposal' ? data.proposals.find((x) => x.id === (boardMode as { id: string }).id) : undefined;
  const strip = current ? progressStrip(current) : null;
  if (strip) wrap.append(strip);
  const summary = current ? approverSummary(current) : null;
  if (summary) wrap.append(summary);
  if (current && !current.merged) wrap.append(el('p', 'doc-note', current.withdrawn ? `Withdrawn · not live${current.withdrawn.reason ? ` · ${current.withdrawn.reason}` : ''}` : current.scheduled ? (current.scheduled.error ? 'Publish stopped · not live' : `Approved · live from ${longDate(current.scheduled.at)}`) : reviewState(current).ready ? `Approved · not live until published${current.effectiveDate ? ` · effective ${longDate(current.effectiveDate)}` : ''}` : `Proposed · not live yet${current.effectiveDate ? ` · effective ${longDate(current.effectiveDate)} if approved` : ''}`));
  wrap.append(docView(page, changesFor(), ticks));
  board.append(wrap);
  const rail = el('div', 'rail');
  const railWarning = integrityBanner();
  if (railWarning) rail.append(railWarning);
  const receipt = receiptCard();
  if (receipt) rail.append(receipt);
  if (boardMode.kind === 'proposal') {
    const id = boardMode.id;
    const p = data.proposals.find((x) => x.id === id);
    if (p) rail.append(...proposalRail(p));
  } else if (boardMode.kind === 'propose') {
    rail.append(...proposeRail());
  } else {
    const flag = decisionFlag(), decisions = decisionsBlock();
    rail.append(readReceipts(), ...[flag, decisions].filter((x): x is HTMLElement => x !== null));
  }
  board.append(rail);
  return [board];
}
// The page's publish queue: approved proposals in the order the app will write them, each onto the version before it.
// The demo computes it from its proposals so a local schedule shows up; Confluence sends it with the page.
const queueOf = (): QueueItem[] => (demo() ? queueFor(data!.proposals) : data!.queue ?? []);
// "2 records · 2 in the older format": records hashed before format 2 are verified by the rule they were written with.
const chainCount = (c: ChainCheck): string => `${c.count} record${c.count === 1 ? '' : 's'}${c.earlier ? ` · ${c.earlier} in the older format` : ''}`;
// The audit chain's evidence line, in the version box and the approvals block; a break is the rail warning instead.
const chainEvidence = (): HTMLElement | null => { const t = chainCheck?.ok ? chainLine(chainCheck) : null; return t ? el('p', 'small chain-line', t) : null; };
// The Audit register link: opens the report and brings its downloads into sight.
function showRegister(): void {
  boardMode = { kind: 'report', register: true }; reportMine = false; picked = null; render(); // the list under the register shows everyone, as All open changes does
  const block = document.querySelector<HTMLElement>('.rail-block.register');
  if (!block) return;
  block.scrollIntoView({ block: 'center' }); block.classList.add('arrived'); block.focus({ preventScroll: true });
}
// Page settings: three titled groups across the full width. A reader gets their own lines only, and no audit.
function settingsView(): HTMLElement {
  const wrap = el('div', 'doc-wrap settings-view');
  wrap.append(topBar());
  const done = doneLine(); if (done) wrap.append(done);
  const group = (title: string, ...blocks: (HTMLElement | null)[]): HTMLElement => { const g = el('section', 'settings-group'); g.append(el('h2', undefined, title), ...blocks.filter((b): b is HTMLElement => b !== null)); return g; };
  const groups = el('div', `settings-groups rail${isReader() ? ' two' : ''}`); // the page's tool column, laid out across the width
  groups.append(group('Readers', isReader() ? ownReadBlock() : audienceBlock()), group('Approvers', usualBlock(), periodicBlock(), signingBlock(), channelsMine()));
  if (!isReader()) groups.append(group('Audit', integrityBanner(), auditBlock()));
  wrap.append(groups);
  return wrap;
}
// A reader's Must read: their own date and read, nobody else's.
function ownReadBlock(): HTMLElement {
  const block = el('div', 'rail-block');
  const v = data!.page.version, mine = (data!.acks ?? {})[data!.me.accountId];
  block.append(el('p', 'label', 'Must read'), el('p', 'small', mine?.version === v ? `You read version ${v} on ${when(mine.at)}` : meToRead() ? mustReadLine(v) : 'You are not on the Must read list'), el('p', 'small muted', 'Set by whoever can edit this page'));
  return block;
}
// Versions written past the proposals, newest first: the page changed with no sign-off and no receipt.
function integrityBanner(): HTMLElement | null {
  // The receipts copy on the page was edited around the app: said in the rail, listed in the register.
  // Edited receipts and versions published outside are separate facts: both show when both are true.
  const w = railWarnings({ receiptsCheck: data?.receiptsCheck, outside: integrity });
  const broken = chainCheck && !chainCheck.ok ? chainCheck : null;
  if (!w.receipts && !w.outside.length && !broken) return null;
  // A reader gets one muted line; the facts and the register are the page editor's.
  if (data?.canEdit === false) return el('p', 'small muted integrity-note', 'Some changes to this page were made outside approval');
  // One sentence per fact; the versions and records themselves are in the register, one click away.
  const box = el('div', 'rail-block integrity');
  if (broken) box.append(el('p', undefined, `The audit record is broken at record ${broken.brokenAt} of ${broken.count}.`));
  if (w.outside.length) box.append(el('p', undefined, w.outside.length === 1 ? `Version ${w.outside[0].version} was published in Confluence without approval.` : `${w.outside.length} versions were published in Confluence without approval.`));
  if (w.receipts) box.append(el('p', undefined, `${w.receipts.length} approval note${w.receipts.length === 1 ? ' on the page was' : 's on the page were'} edited outside the app.`));
  const count = (broken ? 1 : 0) + w.outside.length + (w.receipts?.length ?? 0);
  box.append(button(count === 1 ? 'See it' : 'Review them', showRegister, 'link'));
  return box;
}
// Must read: the owner names who has to read this page; the block then says who has, and who has not.
// Jira, two lists: the issues this page names or a change told (the ones Flora shows the page changing under), and
// decisions made in Jira that someone picked as touching this page. Flora wrote the decisions; nothing is inferred.
function decisionsBlock(): HTMLElement | null {
  const list = data!.decisions ?? [];
  const issues = data!.jiraIssues ?? [];
  if (!list.length && !issues.length) return null; // nothing linked: no empty card
  const block = el('div', 'rail-block jira');
  block.append(el('p', 'label', `Jira · ${issues.length} issue${issues.length === 1 ? '' : 's'} · ${list.length} decision${list.length === 1 ? '' : 's'}`));
  if (issues.length) {
    const line = el('p', 'small jira-issues');
    line.append(document.createTextNode('Told when this page changes · '));
    issues.forEach((key, k) => { const a = jiraKey(key); line.append(...(k ? [document.createTextNode(', '), a] : [a])); });
    block.append(line);
  }
  if (!list.length) block.append(el('p', 'small', 'No decisions picked for this page yet'));
  // One decision per row: the issue, what was decided, who and when.
  for (const d of list.slice(-5).reverse()) {
    const a = jiraKey(d.issueKey);
    block.append(relatedRow([a, ' ', lozenge('Decided', 'decided')], `${d.by} · ${longDate(d.at.slice(0, 10))}`, d.text.replace(/^decided:\s*/i, '')));
  }
  return block;
}
let removing: string | null = null; // the Must read person whose removal waits for a yes
function audienceBlock(): HTMLElement {
  const block = el('div', 'rail-block');
  const v = data!.page.version;
  const people = data!.audience ?? [];
  const groups = data!.audienceGroups ?? [];
  // Named people plus each group's members now; the record stays per person.
  const everyone = effectiveAudience(people, groups);
  const acks = data!.acks ?? {};
  const read = everyone.filter((p) => acks[p.accountId]?.version === v);
  const notRead = everyone.filter((p) => acks[p.accountId]?.version !== v);
  const r = data!.review;
  const today = new Date().toISOString().slice(0, 10);
  block.append(el('p', 'label', `Must read · ${everyone.length}`));
  // The date is said once on the board: in the viewer's own top bar line (Current only) when they still have to read, else here.
  const dateAbove = boardMode.kind === 'read' && Boolean(r) && everyone.some((x) => x.accountId === data!.me.accountId) && acks[data!.me.accountId]?.version !== v;
  // Amber for the first week past the date, red after.
  const tone = r ? overdueTone(r.dueDate, today) : null;
  const overdueShown = Boolean(tone && notRead.length);
  if (overdueShown) block.append(el('p', tone === 'warn' ? 'small warn-text overdue' : 'error overdue', `Overdue${dateAbove ? '' : ` since ${longDate(r!.dueDate)}`} · ${notRead.length} still to read`));
  if (r) block.append(el('p', 'small due-line', dateAbove || overdueShown ? `Due date set by ${r.by}` : `Due ${longDate(r.dueDate)} · set by ${r.by}`));
  for (const g of groups) block.append(el('p', 'small group-line', g.members ? `Group ${g.name} · ${g.members.length} ${g.members.length === 1 ? 'person' : 'people'} now · kept as of each due date` : `Group ${g.name} · couldn’t read its members`));
  if (everyone.length) {
    block.append(el('p', 'small ok', `${read.length} read version ${v}`));
    // One line per reader: on time or late against the due date, or not read.
    const list = el('ul', 'readers');
    for (const p of everyone) {
      const ack = acks[p.accountId];
      const state = mustReadState(ack, v, r?.dueDate ?? null, today);
      const li = el('li', `small reader ${state.startsWith('read') ? 'ok' : state.includes('overdue') ? 'warn-text' : ''}`.trim(), `${p.name} · ${state}${ack?.version === v ? ` ${when(ack.at)}` : ack ? ` · last read v${ack.version}` : ''}${p.via ? ` · via ${p.via}` : ''}`);
      list.append(li);
    }
    block.append(list);
    if (!notRead.length) block.append(el('p', 'small', 'Everyone has read it.'));
  } else block.append(el('p', 'small', 'Nobody named yet'));
  // The list changed after it was first set: said once, with who and when; the register keeps every edit.
  const changed = mustReadChange(data!.audienceLog);
  if (changed) block.append(el('p', 'small muted list-changed', `List changed ${when(changed.at)} by ${changed.by} · ${[changed.added.length ? `added ${changed.added.join(', ')}` : '', changed.removed.length ? `removed ${changed.removed.join(', ')}` : ''].filter(Boolean).join(' · ')}`));
  // Each edit to the list is logged for the register.
  const search = el('input'); search.placeholder = 'Add a person by name';
  const results = el('div', 'results');
  const logLocal = (entry: Partial<AudienceLogEntry>): void => { data!.audienceLog = [...(data!.audienceLog ?? []), { at: new Date().toISOString(), by: data!.me.displayName, byId: data!.me.accountId, added: [], removed: [], ...entry }]; };
  const save = async (next: Person[], did: string): Promise<void> => {
    if (!demo()) { const res = (await invoke('audience', { pageId, people: next })) as { error?: string; logged?: AudienceLogEntry }; if (res.error) { results.replaceChildren(el('span', 'small error', res.error)); return; } if (res.logged) data!.audienceLog = [...(data!.audienceLog ?? []), res.logged]; }
    else logLocal({ added: next.filter((n) => !people.some((p) => p.accountId === n.accountId)).map((n) => n.name), removed: people.filter((p) => !next.some((n) => n.accountId === p.accountId)).map((p) => p.name) });
    data!.audience = next; say(did); render();
  };
  search.addEventListener('input', async () => {
    const q = search.value.trim(); results.replaceChildren(); if (q.length < 2) return;
    const seq = ++searchSeq;
    const found = demo() ? REVIEWERS.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => ({ accountId: r.accountId, displayName: r.name })) : ((await invoke('users', { query: q })) as { users: { accountId: string; displayName: string }[] }).users;
    if (seq !== searchSeq) return; results.replaceChildren();
    for (const u of found) results.append(button(u.displayName, () => { if (people.some((p) => p.accountId === u.accountId)) { results.replaceChildren(el('span', 'small', `${u.displayName} is already on the list`)); return; } void save([...people, { accountId: u.accountId, name: u.displayName }], `Added ${u.displayName} to Must read${r ? ` · by ${longDate(r.dueDate)}` : ''}`); }, 'link'));
    if (!found.length) results.append(el('span', 'small', 'Nobody found by that name'));
  });
  // A group: expanded to its people when it is added, so the list and the record stay per person.
  const groupSearch = el('input'); groupSearch.placeholder = 'Add a group by name';
  const groupResults = el('div', 'results');
  const DEMO_GROUPS = [{ id: 'sales', name: 'Sales', members: [{ accountId: 'mei', name: 'Mei Tan' }, { accountId: 'priya', name: 'Priya' }, { accountId: 'farah', name: 'Farah Lim' }] }];
  groupSearch.addEventListener('input', async () => {
    const q = groupSearch.value.trim(); groupResults.replaceChildren(); if (q.length < 2) return;
    const seq = ++searchSeq;
    const found = demo() ? DEMO_GROUPS.filter((g) => g.name.toLowerCase().includes(q.toLowerCase())) : ((await invoke('groups', { query: q })) as { groups: { id: string; name: string }[] }).groups;
    if (seq !== searchSeq) return; groupResults.replaceChildren();
    // A group stays a group: its members are read again at each due date, so joiners and leavers count.
    for (const g of found) groupResults.append(button(g.name, async () => {
      if (groups.some((x) => x.id === g.id)) { groupResults.replaceChildren(el('span', 'small', `${g.name} is already on the list`)); return; }
      const next = [...groups.map((x) => ({ id: x.id, name: x.name })), { id: g.id, name: g.name }];
      if (demo()) { data!.audienceGroups = [...groups, { id: g.id, name: g.name, members: DEMO_GROUPS.find((x) => x.id === g.id)?.members ?? [] }]; logLocal({ added: [`group ${g.name}`] }); }
      else { const res = (await invoke('audienceGroups', { pageId, groups: next })) as { error?: string; groups?: Group[]; logged?: AudienceLogEntry }; if (res.error) { groupResults.replaceChildren(el('span', 'small error', res.error)); return; } data!.audienceGroups = res.groups ?? []; if (res.logged) data!.audienceLog = [...(data!.audienceLog ?? []), res.logged]; }
      const n = data!.audienceGroups!.find((x) => x.id === g.id)?.members?.length ?? 0;
      say(`Added group ${g.name} to Must read · ${n} ${n === 1 ? 'person' : 'people'} now · read again at each due date`); render();
    }, 'link'));
    if (!found.length) groupResults.append(el('span', 'small', 'No group by that name'));
  });
  block.append(search, results, groupSearch, groupResults);
  if (groups.length) {
    const chips = el('div', 'reviewers');
    for (const g of groups) { const c = el('span', 'chip'); c.append(document.createTextNode(`Group ${g.name} `), button('×', async () => {
      const next = groups.filter((x) => x.id !== g.id);
      if (demo()) { data!.audienceGroups = next; logLocal({ removed: [`group ${g.name}`] }); }
      else { const res = (await invoke('audienceGroups', { pageId, groups: next.map((x) => ({ id: x.id, name: x.name })) })) as { error?: string; groups?: Group[]; logged?: AudienceLogEntry }; if (res.error) { groupResults.replaceChildren(el('span', 'small error', res.error)); return; } data!.audienceGroups = res.groups ?? []; if (res.logged) data!.audienceLog = [...(data!.audienceLog ?? []), res.logged]; }
      say(`Removed group ${g.name} from Must read`); render();
    }, 'link')); chips.append(c); }
    block.append(chips);
  }
  if (people.length) { const chips = el('div', 'reviewers'); for (const p of people) { const c = el('span', 'chip'); c.append(document.createTextNode(p.name + ' '), button('×', () => { removing = p.accountId; render(); }, 'link')); chips.append(c); } block.append(chips); }
  // Taking someone off the list asks once: their live Must read row goes with them.
  const leaving = people.find((p) => p.accountId === removing);
  if (leaving) { const confirm = el('div', 'compose-actions'); confirm.append(el('span', 'small', `Remove ${leaving.name} from Must read?`), button('Yes, remove', () => { removing = null; void save(people.filter((x) => x.accountId !== leaving.accountId), `Removed ${leaving.name} from Must read`); }, 'link'), button('Keep', () => { removing = null; render(); }, 'link')); block.append(confirm); }
  // The date they must have read it by. Three days before, and on the day, the app reminds whoever has not.
  const dueInput = el('input'); dueInput.type = 'date'; dueInput.value = r?.dueDate ?? '';
  const dueNote = el('p', 'small error');
  const dueSave = button(r ? 'Change date' : 'Set a date', async () => {
    if (demo()) { data!.review = dueInput.value ? { dueDate: dueInput.value, by: data!.me.displayName } : null; logLocal({ dueDate: dueInput.value || 'cleared' }); }
    else { const res = (await invoke('reviewDue', { pageId, dueDate: dueInput.value || null })) as { error?: string; review: Data['review']; logged?: AudienceLogEntry }; if (res.error) { dueNote.textContent = res.error; return; } data!.review = res.review; if (res.logged) data!.audienceLog = [...(data!.audienceLog ?? []), res.logged]; }
    say(!data!.review ? 'Due date cleared · no reminders' : data!.review.dueDate < today ? `Must read by ${longDate(data!.review.dueDate)} · that date is past` : `Must read by ${longDate(data!.review.dueDate)} · reminders three days before and on the day`); render();
  }, 'link');
  const pastNote = (): void => { dueNote.textContent = dueInput.value && dueInput.value < today ? 'That date is past' : ''; };
  dueInput.addEventListener('input', pastNote);
  block.append(dueNote);
  const dueRow = el('div', 'compose-actions'); dueRow.append(dueInput, dueSave);
  block.append(dueRow);
  return block;
}
// Review cycle: every N months the page's approvers confirm the wording still holds. Nothing about the wording is
// proposed; each "Still correct" is recorded, and the last one closes the review into a receipt.
function periodicBlock(): HTMLElement {
  const block = el('div', 'rail-block');
  const c = data!.cycle; const open = data!.periodic;
  block.append(el('p', 'label', c ? `Review cycle · every ${c.months} months` : 'Review cycle'));
  const note = el('p', 'small error');
  if (open) {
    block.append(el('p', undefined, `Periodic review · version ${open.version}`));
    for (const r of open.reviewers) { const done = open.confirmations[r.accountId]; block.append(relatedRow([el('span', 'key', r.name), ' ', done ? lozenge('Still correct', 'decided') : lozenge('Waiting', 'next')], roleOf(r), done ? when(done.at) : undefined)); }
    if (open.reviewers.some((r) => r.accountId === data!.me.accountId) && !open.confirmations[data!.me.accountId]) block.append(button('Still correct', async () => {
      const me = data!.me; const at = new Date().toISOString();
      if (demo()) { open.confirmations[me.accountId] = { name: me.displayName, at }; if (open.reviewers.every((r) => open.confirmations[r.accountId])) { open.closedAt = at; data!.reviews = [...(data!.reviews ?? []), open]; data!.periodic = null; } }
      else { const res = (await invoke('confirmReview', { pageId })) as { error?: string }; if (res.error) { note.textContent = res.error; return; } await reload(); }
      say(data!.periodic ? 'Still correct · recorded' : 'Still correct · review closed and recorded'); render();
    }, 'button still-correct'));
  } else if (c) block.append(el('p', 'small', `Next review ${longDate(c.next)}`));
  const last = (data!.reviews ?? []).slice(-1)[0];
  if (last?.closedAt) block.append(el('p', 'small ok', `Last confirmed ${when(last.closedAt)} · version ${last.version}`));
  if (data!.canEdit !== false) {
    const pick = el('select'); for (const m of [0, 3, 6, 12]) { const o = el('option', undefined, m ? `Every ${m} months` : 'No cycle'); o.value = String(m); o.selected = (c?.months ?? 0) === m; pick.append(o); }
    pick.setAttribute('aria-label', 'Review cycle');
    pick.addEventListener('change', async () => {
      const months = Number(pick.value);
      if (demo()) data!.cycle = months ? { months, next: addMonthsTo(new Date().toISOString().slice(0, 10), months), by: data!.me.displayName } : null;
      else { const res = (await invoke('reviewCycle', { pageId, months })) as { error?: string; cycle?: Data['cycle'] }; if (res.error) { note.textContent = res.error; return; } data!.cycle = res.cycle ?? null; }
      say(months ? `Review every ${months} months · next ${longDate(data!.cycle!.next)}` : 'Review cycle off'); render();
    });
    block.append(pick);
  }
  block.append(note);
  return block;
}
// The space's usual approvers: who a new change in the space starts with. An editor sets the list here, and swaps a
// person who left on every open change at once.
let spaceUsual: { pageId: string; usual: Reviewer[]; canEdit: boolean; required: boolean } | null = null; // read once per page
let requiredDraft: boolean | null = null; // the Required toggle being edited, until Save
let usualDraft: Reviewer[] | null = null; // the list being edited, until Save
function usualBlock(): HTMLElement {
  const block = el('div', 'rail-block usual');
  block.append(el('p', 'label', 'Usual approvers'));
  if (!spaceUsual || spaceUsual.pageId !== pageId) {
    usualDraft = null;
    if (demo()) spaceUsual = { pageId, usual: DEMO_SPACE_USUAL.map((r) => ({ ...r })), canEdit: data!.canEdit !== false, required: (data!.required ?? []).length > 0 };
    else { block.append(el('p', 'small muted', 'Reading…')); const at = pageId; void (invoke('spaceUsual', { pageId: at }) as Promise<{ usual?: Reviewer[]; canEdit?: boolean; required?: boolean }>).then((r) => { spaceUsual = { pageId: at, usual: r.usual ?? [], canEdit: r.canEdit === true, required: r.required === true }; render(); }, () => { spaceUsual = { pageId: at, usual: [], canEdit: false, required: false }; render(); }); return block; }
  }
  const saved = spaceUsual.usual;
  const siteLine = !saved.length && data!.usualFrom === 'site' ? [el('p', 'small muted site-default', `Site default · ${(data!.usual ?? []).map(reviewerLine).join(', ')}`)] : [];
  if (!spaceUsual.canEdit) {
    block.append(el('p', 'small', saved.length ? saved.map(reviewerLine).join(', ') : 'None set for this space'), ...siteLine, ...(spaceUsual.required ? [el('p', 'small', 'Required on every change')] : []), ...(data!.lock?.on ? [el('p', 'small', data!.lock.locked ? 'Page locked while a change is under review' : 'Pages lock while a change is under review')] : []), el('p', 'small muted', 'Set by whoever can edit this page'));
    return block;
  }
  const list = usualDraft ?? saved;
  const note = el('p', 'small error');
  const chips = el('div', 'reviewers');
  for (const r of list) {
    const chip = el('span', 'chip'); const role = el('input', 'role'); role.value = r.role; role.placeholder = 'Approves as (Legal, HR, CFO)';
    role.addEventListener('input', () => { usualDraft = (usualDraft ?? saved.map((x) => ({ ...x }))).map((x) => (x.accountId === r.accountId ? { ...x, role: role.value } : x)); saveRow.style.display = ''; });
    chip.append(document.createTextNode(`${r.name} · `), role, button('×', () => { usualDraft = (usualDraft ?? saved).filter((x) => x.accountId !== r.accountId); render(); }, 'link'));
    chips.append(chip);
  }
  if (!list.length) chips.append(el('span', 'small', 'None set for this space'));
  block.append(el('p', 'small muted', 'New changes in this space start here'), chips, ...siteLine);
  block.append(peoplePicker('Add an approver', 'Who approves by default', (u) => { if (list.some((x) => x.accountId === u.accountId)) { note.textContent = `${u.displayName} is already on the list`; return; } usualDraft = [...list.map((x) => ({ ...x })), { accountId: u.accountId, name: u.displayName, role: '' }]; render(); }));
  // An approval template: the list can be required on every change in the space, refused at send without them.
  const requiredBox = el('label', 'small required-toggle'); const req = el('input'); req.type = 'checkbox'; req.checked = requiredDraft ?? spaceUsual.required; req.addEventListener('change', () => { requiredDraft = req.checked; saveRow.style.display = ''; }); requiredBox.append(req, document.createTextNode(' Required on every change'));
  block.append(requiredBox);
  // Lock while under review: only the app and the proposer can edit the page, so nothing publishes around the review.
  const lock = data!.lock ?? { on: false, locked: false, error: null };
  const lockBox = el('label', 'small lock-toggle'); const lk = el('input'); lk.type = 'checkbox'; lk.checked = lock.on;
  lk.addEventListener('change', async () => {
    if (demo()) { const open = data!.proposals.some((x) => isOpen(x)); data!.lock = { on: lk.checked, locked: lk.checked && open, error: null }; }
    else { const res = (await invoke('spaceLock', { pageId, on: lk.checked })) as { error?: string; on?: boolean; locked?: boolean; lockError?: string | null }; if (res.error) { note.textContent = res.error; lk.checked = !lk.checked; return; } data!.lock = { on: Boolean(res.on), locked: Boolean(res.locked), error: res.lockError ?? null }; }
    say(data!.lock!.on ? `Pages in this space lock while a change is under review${data!.lock!.locked ? ' · this page is locked now' : ''}` : 'Pages in this space stay editable during review'); render();
  });
  lockBox.append(lk, document.createTextNode(' Lock the page while a change is under review'));
  block.append(lockBox);
  // Signing codes for the space: every approval here then takes the intent line and a code from the approver's app.
  const signBox = el('label', 'small signing-toggle'); const sg = el('input'); sg.type = 'checkbox'; sg.checked = Boolean(data!.signing?.required);
  sg.addEventListener('change', async () => {
    if (!demo()) { const res = (await invoke('signingSpace', { pageId, on: sg.checked })) as { error?: string; required?: boolean }; if (res.error) { note.textContent = res.error; sg.checked = !sg.checked; return; } }
    data!.signing = { state: data!.signing?.state ?? 'none', expires: data!.signing?.expires ?? null, required: sg.checked };
    say(sg.checked ? 'Approvals in this space need a signing code' : 'Approvals in this space need no signing code'); render();
  });
  signBox.append(sg, document.createTextNode(' Approvals need a signing code'));
  block.append(signBox);
  block.append(el('p', 'small muted signing-explain', 'A signing code is a six-digit number from the approver’s authenticator app, so an approval proves the person signed, not just their session.'));
  if (lock.on) block.append(el('p', lock.error ? 'small warn-text' : 'small muted', lock.error ?? (lock.locked ? 'Locked now · only the app and the proposer can edit' : 'Not locked · nothing under review')));
  const saveRow = el('div', 'compose-actions'); saveRow.style.display = usualDraft || requiredDraft !== null ? '' : 'none';
  saveRow.append(button('Save usual approvers', async () => {
    const next = (usualDraft ?? saved).map((r) => ({ ...r, role: r.role.trim() }));
    const required = (requiredDraft ?? spaceUsual!.required) && next.length > 0;
    if (!demo()) { const res = (await invoke('setSpaceUsual', { pageId, usual: next, required })) as { error?: string; usual?: Reviewer[] }; if (res.error) { note.textContent = res.error; return; } }
    if (demo()) DEMO_SPACE_USUAL.splice(0, DEMO_SPACE_USUAL.length, ...next);
    data!.usual = next.map((r) => ({ ...r })); data!.usualFrom = 'space'; // the newer list wins in step 3
    data!.required = required ? next.map((r) => ({ ...r })) : [];
    spaceUsual = { ...spaceUsual!, usual: next, required }; usualDraft = null; requiredDraft = null; say(`Usual approvers saved · ${next.length ? next.map(roleOf).join(', ') : 'none'}${required ? ' · required' : ''}`); render();
  }, 'button primary'), button('Cancel', () => { usualDraft = null; requiredDraft = null; render(); }, 'link'));
  block.append(saveRow, note);
  // Someone left: every open, unscheduled change that names them gets the new person in the same role.
  const seen = new Map<string, string>();
  for (const r of saved) seen.set(r.accountId, r.name);
  for (const row of report) for (const x of row.pending) if (x.accountId && x.role !== 'proposer' && !seen.has(x.accountId)) seen.set(x.accountId, x.name);
  if (seen.size) {
    const fold = el('details', 'replace-all'); fold.append(el('summary', 'small', 'Replace someone everywhere'));
    for (const [fromId, name] of seen) fold.append(peoplePicker(`Replace ${name} everywhere`, 'Who takes their place', (u) => void replaceAll(fromId, u), [fromId]));
    block.append(fold);
  }
  return block;
}
async function replaceAll(fromId: string, u: { accountId: string; displayName: string }): Promise<void> {
  const to = { accountId: u.accountId, name: u.displayName };
  if (u.accountId === fromId) return;
  let replaced = 0, skipped = 0, authors: string[] = [], listsKept = 0;
  if (demo()) {
    const res = replaceEverywhere([{ pageId: '1', title: 'Service fee schedule', proposals: DEMO.proposals }, { pageId: '2', title: 'Leave policy', proposals: DEMO_LEAVE }], fromId, to, () => true);
    DEMO.proposals = res.pages[0].proposals; DEMO_LEAVE.splice(0, DEMO_LEAVE.length, ...res.pages[1].proposals);
    replaced = res.replaced.length; skipped = res.skipped; authors = [...new Set(res.replaced.map((x) => x.author))];
    // The usual lists follow, so the next change does not bring the person back.
    DEMO_SPACE_USUAL.splice(0, DEMO_SPACE_USUAL.length, ...swapInList(DEMO_SPACE_USUAL, fromId, to));
    data!.usual = swapInList(data!.usual ?? [], fromId, to); spaceUsual = null;
    report = waitingReport([{ pageId: '1', title: 'Service fee schedule', proposals: DEMO.proposals }, { pageId: '2', title: 'Leave policy', proposals: DEMO_LEAVE }], new Date().toISOString());
    sent = sentBy([{ pageId: '1', title: 'Service fee schedule', proposals: DEMO.proposals }, { pageId: '2', title: 'Leave policy', proposals: DEMO_LEAVE }], DEMO.me.accountId);
  } else {
    const res = (await invoke('replaceEverywhere', { pageId, fromId, to })) as { error?: string; replaced?: number; skipped?: number; authors?: string[]; listsKept?: number };
    if (res.error) { say(res.error); render(); return; }
    replaced = res.replaced ?? 0; skipped = res.skipped ?? 0; authors = res.authors ?? []; listsKept = res.listsKept ?? 0; spaceUsual = null;
    const fresh = (await invoke('pages')) as { pages: PageRow[]; report?: ReportRow[]; calendar?: CalendarRow[]; sent?: SentRow[] };
    pagesList = fresh.pages; report = fresh.report ?? []; calendar = fresh.calendar ?? []; sent = fresh.sent ?? [];
    await reload();
  }
  say(`Replaced on ${replaced} change${replaced === 1 ? '' : 's'}${authors.length && authors.length <= 3 ? ` by ${andList(authors)}` : ''} · skipped ${skipped} · usual lists updated${listsKept ? ` · ${listsKept} kept (you can't edit there; the site default is set in Settings)` : ''}`); render();
}
// Review cycle: a date the page must be reviewed by, shown plainly, overdue when past.
// The audit register: every receipt, every read, the audience and the review date, as a CSV the auditor keeps.
// 19 columns. "at" is when the row's own event happened; "state" is the change's state when the register was pulled;
// "proposal" and "revision" tie every row to one change and one wording; people carry their account id.
const REGISTER_HEAD = ['type', 'page', 'version', 'proposal', 'wording', 'title', 'why', 'sentence', 'replaced', 'proposed by', 'approved by', 'published by', 'published at', 'effective', 'person', 'read version', 'read at', 'at', 'state', 'due', 'control'];
const DUE = REGISTER_HEAD.indexOf('due'), CONTROL = REGISTER_HEAD.indexOf('control');
const formulaSafe = (v: string): string => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v); // Excel runs a cell starting = + - @ as a formula
// Every read in the page's acks map, latest and history: what the register lists when no fuller history was fetched.
const readsOfAcks = (acks: Record<string, Ack> | undefined): ReadRecord[] => Object.entries(acks ?? {}).flatMap(([accountId, a]) => readsIn(a).map((r) => ({ accountId, name: a.name, version: r.version, at: r.at })));
// Each person's reads, one per version at its first time; older versions first, then everyone's latest, as the register lists them.
function readRows(reads: ReadRecord[], title: string, pageVersion: number): string[][] {
  const byPerson = new Map<string, Map<number, ReadRecord>>();
  for (const r of reads) {
    const versions = byPerson.get(r.accountId) ?? new Map<number, ReadRecord>();
    const known = versions.get(r.version);
    if (!known || r.at < known.at) versions.set(r.version, r);
    byPerson.set(r.accountId, versions);
  }
  const row = (id: string, name: string, r: ReadRecord, state: string): string[] => ['read', title, String(pageVersion), '', '', '', '', '', '', '', '', '', '', '', `${name} (${id})`, String(r.version), r.at, r.at, state];
  const people = [...byPerson].map(([id, versions]) => { const sorted = [...versions.values()].sort((a, b) => a.version - b.version); return { id, latest: sorted[sorted.length - 1], older: sorted.slice(0, -1) }; });
  return [
    ...people.flatMap((p) => p.older.map((r) => row(p.id, p.latest.name, r, 'older version'))),
    ...people.map((p) => row(p.id, p.latest.name, p.latest, p.latest.version === pageVersion ? 'current' : 'older version')),
  ];
}
function registerRows(d: Data, outside: Outside[], reads: ReadRecord[] = readsOfAcks(d.acks)): string[][] {
  const rows: string[][] = [];
  const title = d.page.title;
  const stateOf = (p: Proposal): string => (p.merged ? 'published' : p.withdrawn ? 'withdrawn' : p.scheduled ? (p.scheduled.error ? 'publish stopped' : 'scheduled') : p.held ? 'draft' : 'open');
  const signed = (a: Signoff): string => `${a.name}${a.for ? ` for ${a.for}` : ''} (${a.role ? `${a.role}, ` : ''}${a.accountId ?? ''}, ${a.at}${a.via === 'slack' ? ', from Slack' : ''}${a.signature ? `, signed with ${a.signature.method}: ${a.signature.intent}` : ''})`;
  const f = d.inForce;
  if (f && f.version === d.page.version) { const rec = d.receipts.find((r) => r.version === f.version); rows.push(['version', title, String(f.version), rec?.proposalId ?? '', rec?.revision ? String(rec.revision) : '', f.title, '', '', '', rec?.proposedBy ?? '', f.approvals.map(signed).join('; '), rec ? `${rec.mergedBy}${rec.mergedById ? ` (${rec.mergedById})` : ''}` : '', rec?.mergedAt ?? '', f.effectiveDate ?? 'on publish', '', '', '', rec?.mergedAt ?? '', 'in force']); }
  for (const o of outside) rows.push(['outside', title, String(o.version), '', '', o.message ?? '', 'published without approval', '', '', '', '', o.by, o.at, '', '', '', '', o.at, 'in history']);
  const carried = d.receipts.find((r) => r.carriedOver); // one row for the version, as the server's evidence pack writes it
  if (carried) rows.push(['carried over', title, String(carried.version), '', '', carried.title ?? '', '', '', '', '', carried.approvedBy.map(signed).join('; '), `recorded by ${carried.carriedOver!.recordedBy}`, carried.carriedOver!.recordedAt, carried.carriedOver!.approvedOn, '', '', '', carried.carriedOver!.recordedAt, 'carried over · not approved in Policy']);
  for (const r of d.receipts.filter((x) => !x.carriedOver)) rows.push(['receipt', title, String(r.version), r.proposalId ?? '', r.revision ? String(r.revision) : '', r.title ?? '', r.reason ?? '', r.newText, r.oldText ?? '', r.proposedBy, r.approvedBy.map((a) => `${signed(a)}${selfApproved(r, a) ? ' · self-approved' : ''}`).join('; '), `${r.mergedBy}${r.mergedById ? ` (${r.mergedById})` : ''}`, r.mergedAt, r.effectiveDate ?? 'on publish', '', '', '', r.mergedAt, 'published']);
  for (const p of d.proposals) {
    const roleFor = (id: string): string => { const r = p.reviewers.find((x) => x.accountId === id); return r ? `${r.name} (${roleOf(r)}, ${id})` : id; };
    const state = stateOf(p);
    if (p.withdrawn) rows.push(['withdrawn', title, String(p.baseVersion), p.id, String(p.revision), p.title, p.withdrawn.reason ?? 'no reason recorded', '', '', p.author, '', '', '', '', `${p.withdrawn.by} (${p.withdrawn.byId})`, '', '', p.withdrawn.at, state]);
    for (const c of p.cancelled ?? []) rows.push(['publish cancelled', title, String(p.baseVersion), p.id, String(p.revision), p.title, `was to publish ${c.was}${c.reason ? ` · ${c.reason}` : ''}`, '', '', p.author, '', '', '', c.was, `${c.by} (${c.byId})`, '', '', c.at, state]);
    for (const [id, a] of Object.entries(p.approvals)) {
      const self = p.authorId === id && p.reviewers.length === 1;
      rows.push(['approval', title, String(p.baseVersion), p.id, String(a.revision), p.title, `wording ${a.revision}${a.revision !== p.revision ? ' (earlier)' : ''}${a.via === 'slack' ? ' · from Slack' : ''}${a.for ? ` · by ${a.name} for ${a.for}` : ''}${self ? ' · self-approved · sole approver' : ''}${a.signature ? ` · signed with ${a.signature.method}: ${a.signature.intent}` : ''}`, (wordingAt(p, a.revision) ?? []).map((c) => c.newText).join(' | '), '', p.author, a.for ? `${a.name} (${a.byId ?? ''}) for ${roleFor(id)}` : roleFor(id), '', '', '', roleFor(id), '', '', a.at, state]);
    }
    // Proposed, reworded, every objection ever raised, the schedule and outside approvals: a reword drops none of them.
    for (const e of changeEvents(p)) {
      const person = e.type === 'objection' ? roleFor(e.byId) : e.byId ? `${e.by} (${e.byId})` : e.by;
      const why = e.type === 'objection' && e.state !== 'stands' ? `${e.detail} · ${e.state}` : e.detail;
      rows.push([e.type, title, String(p.baseVersion), p.id, String(e.revision), p.title, why, e.type === 'outside approval' ? (wordingAt(p, e.revision) ?? []).map((c) => c.newText).join(' | ') : '', '', p.author, e.type === 'outside approval' ? `${e.by} · outside Confluence` : '', '', '', e.type === 'scheduled' ? p.scheduled?.at ?? '' : '', person, '', '', e.at, e.type === 'scheduled' ? e.state : state]);
    }
    for (const [id, v] of Object.entries(p.verdicts ?? {})) for (const [i, sv] of Object.entries(v.sentences)) if (sv.verdict === 'wording' || sv.verdict === 'no') rows.push([sv.verdict === 'wording' ? 'suggestion' : 'objection', title, String(p.baseVersion), p.id, String(v.revision), p.title, sv.verdict === 'wording' ? sv.wording ?? '' : sv.reason ?? 'not this', p.changes[Number(i)]?.newText ?? '', '', p.author, '', '', '', '', roleFor(id), '', '', sv.at, state]);
    for (const [i, a] of Object.entries(p.answers ?? {})) rows.push(['answer', title, String(p.baseVersion), p.id, String(p.revision), p.title, a.text, p.changes[Number(i)]?.newText ?? '', '', p.author, '', '', '', '', `${a.by} (${a.byId})`, '', '', a.at, state]);
  }
  rows.push(...readRows(reads, title, d.page.version));
  // Must read rows answer "read by the due date": the state is read on time, read late, or not read.
  const due = d.review?.dueDate ?? '';
  for (const p of d.audience ?? []) {
    const ack = (d.acks ?? {})[p.accountId];
    const read = ack?.version === d.page.version;
    const state = read ? (!due ? 'read' : ack.at.slice(0, 10) > due ? 'read late' : 'read on time') : due && due < new Date().toISOString().slice(0, 10) ? 'not read · overdue' : 'not read';
    rows.push(['must read', title, String(d.page.version), '', '', '', '', '', '', '', '', '', '', due, `${p.name} (${p.accountId})`, ack ? String(ack.version) : 'never', read ? ack.at : '', '', state]);
  }
  // Frozen at each due date: dated by the due date itself, kept when the list or the date changes later.
  for (const snap of d.mustReadSnapshots ?? []) for (const p of snap.people ?? []) rows.push(['must read at due date', title, String(snap.version), '', '', '', '', '', '', '', '', '', '', snap.dueDate, `${p.name} (${p.accountId})`, p.readVersion === null ? 'never' : String(p.readVersion), p.readAt ?? '', snap.dueDate, p.state]);
  // Whether each result still matches the audit record taken with it; known only once the server has checked.
  for (const snap of d.mustReadSnapshots ?? []) { const line = (AUDIT_RECORD_LINE as Record<string, string>)[snap.auditRecord ?? '']; if (line) rows.push(['must read result', title, String(snap.version), '', '', '', `due ${snap.dueDate} · ${line}`, '', '', '', '', '', '', snap.dueDate, '', '', '', snap.dueDate, snap.auditRecord!]); }
  for (const e of d.audienceLog ?? []) rows.push(['must read changed', title, String(d.page.version), '', '', '', [e.added.length ? `added ${e.added.join(', ')}` : '', e.removed.length ? `removed ${e.removed.join(', ')}` : '', e.dueDate ? `due date ${e.dueDate}` : ''].filter(Boolean).join(' · '), '', '', '', '', '', '', e.dueDate && e.dueDate !== 'cleared' ? e.dueDate : '', `${e.by} (${e.byId})`, '', '', e.at, '']);
  if (d.review) rows.push(['review due', title, String(d.page.version), '', '', '', '', '', '', '', '', '', '', d.review.dueDate, d.review.by, '', '', '', '']);
  if (d.receiptsCheck) rows.push(['receipts property', title, String(d.page.version), '', '', '', receiptsCheckText(d.receiptsCheck), '', '', '', '', '', '', '', '', '', '', '', d.receiptsCheck.state]);
  // Required approvers next to the ones who approved, per change; and each periodic review, per approver.
  rows.push(...evidenceRows(d, []).filter((r) => r[0] === 'approvers'));
  for (const rv of [...(d.reviews ?? []), ...(d.periodic ? [d.periodic] : [])]) for (const r of rv.reviewers) { const c = rv.confirmations[r.accountId]; rows.push(['periodic review', title, String(rv.version), '', '', 'Periodic review', rv.closedAt ? `closed ${rv.closedAt}` : `opened ${rv.openedAt}`, '', '', '', c ? `${c.name} (${roleOf(r)}, ${r.accountId})` : '', '', '', '', `${r.name} (${r.accountId})`, '', '', c?.at ?? rv.openedAt, c ? 'still correct' : 'waiting']); }
  // A due date sits in its own column, not under "effective".
  // The page's control ID rides on every row, so a filtered sheet still maps to the control.
  for (const row of rows) { row.length = DUE; row.push('', d.controlId ?? ''); if (['must read', 'must read at due date', 'must read result', 'must read changed', 'review due'].includes(row[0])) { row[DUE] = row[13]; row[13] = ''; } }
  return rows;
}
const RANGE_KEY = 'policy-review:register-range';
// The date range the register is cut to; empty means all time. Kept for the tab's session so a reload does not clear it.
let registerRange: { from: string; to: string } = (() => { try { return { from: '', to: '', ...JSON.parse(sessionStorage.getItem(RANGE_KEY) ?? '{}') }; } catch { return { from: '', to: '' }; } })();
const setRange = (next: { from: string; to: string }): void => { registerRange = next; try { sessionStorage.setItem(RANGE_KEY, JSON.stringify(next)); } catch { /* storage blocked: the range lives in memory only */ } };
// A range typed backwards is read the right way round.
const range = (): { from: string; to: string } => (registerRange.from && registerRange.to && registerRange.from > registerRange.to ? { from: registerRange.to, to: registerRange.from } : registerRange);
// The period as the pack button says it: "all time", or "1 Oct 2026 to today".
const periodLabel = (): string => { const r = range(); return r.from || r.to ? `${r.from ? longDate(r.from) : 'start'} to ${r.to ? longDate(r.to) : 'today'}` : 'all time'; };
const periodName = (): string => { const r = range(); return r.from || r.to ? `${r.from || 'start'}-to-${r.to || 'today'}` : 'all-time'; };
const AT = REGISTER_HEAD.indexOf('at');
// A period file keeps the row for the version in force; live must read rows are today's state, so only a period that
// includes today keeps them. Any other undated row is current state, not an event in the period.
const inPeriod = (day: string): boolean => { const r = range(); return (!r.from || day >= r.from) && (!r.to || day <= r.to); };
const inRange = (row: string[]): boolean => keepInPeriod({ type: row[0], at: row[AT] ?? '' }, range(), new Date().toISOString().slice(0, 10));
function saveCsv(name: string, allRows: string[][], head: string[] = REGISTER_HEAD, note = ''): void {
  const rows = allRows.filter(inRange);
  const q = (s: unknown): string => `"${formulaSafe(String(s ?? '')).replace(/"/g, '""')}"`;
  const csv = [head, ...rows].map((r) => r.map(q).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; a.click();
  // The toast says what kinds of rows went out, not just how many.
  const byType = new Map<string, number>(); for (const r of rows) byType.set(r[0], (byType.get(r[0]) ?? 0) + 1);
  const top = [...byType.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([t, n]) => `${n} ${t}`);
  say(`Downloaded ${a.download} · ${rows.length} row${rows.length === 1 ? '' : 's'}${top.length ? ` · ${top.join(' · ')}` : ''}${note}`); render();
}
// The signed copy with a SHA-256 of the exact sentences, so a later copy can be checked against the record.
async function downloadSigned(p: Proposal, r: Reviewer): Promise<void> {
  const sentences = signedSentences(p, r.accountId);
  const sha256 = sentences === null ? null : [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sentences)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  downloadText(`${data!.page.title.replace(/[^\w]+/g, '-')}-${p.id}-${r.name.replace(/[^\w]+/g, '-')}-signed.txt`, signedCopy({ pageTitle: data!.page.title, proposal: p, accountId: r.accountId, sha256 }) ?? '');
}
// The approved version with its approval record as the last page. The file libraries load only on this click.
async function downloadVersion(kind: 'docx' | 'pdf'): Promise<void> {
  const { approvedVersionRecord, recordDocx, recordPdf, versionText } = await import('../../../src/export.js');
  const page = data!.page;
  const keyed = blocksOf(withJiraKeys(page.storage)); // printed with issue keys; matched to receipts without, as stored
  const shown = keyed.length === page.blocks.length ? keyed : page.blocks;
  // The hash covers exactly the lines the file prints, so anyone can check the file against itself.
  const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(versionText(shown))))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const readCount = Object.values(data!.acks ?? {}).filter((a) => a.version === page.version).length;
  const record = approvedVersionRecord({ page, inForce: data!.inForce, receipts: data!.receipts, readCount, chain: chainLine(chainCheck), sha256, generatedAt: new Date().toISOString(), shown, dayOf: localDayOf });
  const bytes = kind === 'docx' ? await recordDocx(record) : await recordPdf(record);
  const type = kind === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/pdf';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type })); a.download = `${record.fileBase}.${kind}`; a.click();
  // The confirmation sits by the link that was pressed, not in the next box down.
  const line = document.querySelector('.download-version'); line?.querySelector('.download-done')?.remove(); line?.append(el('span', 'small ok download-done', ` · ✓ ${a.download}`));
}
function downloadText(name: string, text: string, note = ''): void { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click(); say(`Downloaded ${name}${note}`); render(); }
// "Reading page n of N" beside the download buttons while a many-page file is read; empty text clears it.
function downloadProgress(text: string): void {
  const block = document.querySelector('.rail-block.register');
  let line = block?.querySelector<HTMLElement>('.download-progress') ?? null;
  if (!text) { line?.remove(); return; }
  if (!line && block) { line = el('p', 'small muted download-progress'); block.append(line); }
  if (line) line.textContent = text;
}
// Each board page read in turn for a many-page file; a page that fails is named in the file, not the end of it.
async function readEachPage<T>(read: (row: PageRow) => Promise<T>): Promise<{ read: T[]; failed: string[] }> {
  const out: T[] = [], failed: string[] = [];
  for (const [k, row] of pagesList.entries()) {
    downloadProgress(`Reading page ${k + 1} of ${pagesList.length}`);
    try { out.push(await read(row)); } catch { failed.push(row.title); }
  }
  downloadProgress('');
  return { read: out, failed };
}
// The demo's pages; ?demo&unreadable makes Leave policy fail, as a page the viewer lost access to would.
const demoRead = (row: PageRow): Data => { if (row.pageId === '2' && new URLSearchParams(location.search).has('unreadable')) throw new Error('not readable'); return row.pageId === '1' ? DEMO : demoPage(row); };
const notReadRow = (title: string): string[] => REGISTER_HEAD.map((h) => (h === 'type' ? 'page not read' : h === 'page' ? title : h === 'at' ? new Date().toISOString() : h === 'state' ? 'not read · try the download again' : ''));
const notReadNote = (failed: string[]): string => (failed.length ? ` · ${failed.length} page${failed.length === 1 ? '' : 's'} not read: ${failed.join(', ')}` : '');
// Every page on the board in one file: each page is read as the register reads it, outside versions included.
// The register's full history, paged from the server: every read on record and each due-date result's rows.
async function withFullHistory(pageId: string, d: Data): Promise<{ data: Data; reads: ReadRecord[] }> {
  const reads = readsOfAcks(d.acks); // the reads just loaded; history paging can lag a few seconds behind them
  let cursor: string | null = null;
  do { const page = (await invoke('ackHistory', { pageId, cursor })) as { reads: ReadRecord[]; cursor: string | null }; reads.push(...page.reads); cursor = page.cursor; } while (cursor);
  const snapshots = await Promise.all((d.mustReadSnapshots ?? []).map((header) => invoke('mustReadSnapshot', { pageId, dueDate: header.dueDate }).then((r) => ((r as { error?: string }).error ? header : (r as MustReadSnapshot)), () => header)));
  const { proposals, receipts } = await allChangesOf(pageId, d);
  return { data: { ...d, mustReadSnapshots: snapshots, proposals, receipts }, reads };
}
// Every change and receipt on the page: the page load carries only the open changes and the newest closed ones.
// Changes just loaded win over the history copy, which can lag a few seconds behind them.
async function allChangesOf(pageId: string, d: Data): Promise<{ proposals: Proposal[]; receipts: Receipt[] }> {
  const all = async <T,>(kind: string): Promise<T[]> => { const items: T[] = []; let cursor: string | null = null; do { const page = (await invoke('history', { pageId, kind, cursor })) as { items: T[]; cursor: string | null }; items.push(...page.items); cursor = page.cursor; } while (cursor); return items; };
  const [proposals, receipts] = await Promise.all([all<Proposal>('proposals'), all<Receipt>('receipts')]);
  const loaded = new Map(d.proposals.map((p) => [p.id, p]));
  const kept = new Map(d.receipts.map((r) => [r.id, r]));
  return {
    proposals: inCreationOrder([...new Map([...proposals, ...d.proposals].map((p) => [p.id, loaded.get(p.id) ?? p])).values()]),
    receipts: inReceiptOrder([...new Map([...receipts, ...d.receipts].map((r) => [r.id, kept.get(r.id) ?? r])).values()]),
  };
}
async function downloadRegisterAll(): Promise<void> {
  const { read, failed } = await readEachPage(async (row) => {
    if (demo()) return registerRows(demoRead(row), row.pageId === '1' ? integrity : []); // ?demo&outside marks page 1 only
    const [page, outside] = await Promise.all([invoke('page', { pageId: row.pageId }) as Promise<Data>, invoke('integrity', { pageId: row.pageId }).then((r) => (r as { outside?: Outside[] }).outside ?? [], () => [] as Outside[])]);
    const { data: d, reads } = await withFullHistory(row.pageId, page);
    return registerRows(d, outside, reads);
  });
  saveCsv(`audit-register-all-pages-${periodName()}.csv`, [...read.flat(), ...failed.map(notReadRow)], REGISTER_HEAD, notReadNote(failed));
}
// Rows the evidence pack adds to the register: every page version the app knows (its own publishes and the ones
// written around it), and per change the approvers it required next to the ones who approved.
function evidenceRows(d: Data, outside: Outside[]): string[][] {
  const rows: string[][] = [];
  const title = d.page.title;
  const pad = (r: string[]): string[] => { while (r.length < REGISTER_HEAD.length) r.push(''); r[CONTROL] = d.controlId ?? ''; return r; };
  const published = new Map<number, Receipt>(); for (const r of d.receipts) if (!published.has(r.version)) published.set(r.version, r);
  for (const [v, r] of published) rows.push(pad(['page version', title, String(v), r.proposalId ?? '', r.revision ? String(r.revision) : '', r.title ?? '', r.carriedOver ? carriedOverLine(r, localDayOf) : 'published by the app', '', '', r.proposedBy, r.approvedBy.map((a) => `${a.name} (${a.role}, ${a.accountId ?? ''})`).join('; '), `${r.mergedBy}${r.mergedById ? ` (${r.mergedById})` : ''}`, r.mergedAt, r.effectiveDate ?? 'on publish', '', '', '', r.mergedAt, 'published']));
  for (const o of outside) rows.push(pad(['page version', title, String(o.version), '', '', o.message ?? '', 'published without approval', '', '', '', '', o.by, o.at, '', '', '', '', o.at, 'outside the app']));
  // Every version up to the one in force has a row; one with neither a receipt nor an outside record says so.
  for (let v = 1; v <= d.page.version; v++) if (!published.has(v) && !outside.some((o) => o.version === v)) rows.push(pad(['page version', title, String(v), '', '', '', unrecordedVersionLabel(v, [...published.keys()]), '', '', '', '', '', '', '', '', '', '', '', 'no receipt']));
  rows.sort((a, b) => (a[0] === 'page version' && b[0] === 'page version' ? Number(a[2]) - Number(b[2]) : 0));
  // Published changes whose change record is gone: what the receipt proves, and that the required list is not on record.
  const live = new Set(d.proposals.map((p) => p.id));
  for (const [id, rs] of Object.entries(d.receipts.filter((r) => r.proposalId).reduce<Record<string, Receipt[]>>((m, r) => ((m[r.proposalId!] ??= []).push(r), m), {}))) {
    if (live.has(id)) continue;
    const r = rs[0];
    rows.push(pad(['approvers', title, String(r.version), id, r.revision ? String(r.revision) : '', r.title ?? '', 'required: not on record (published before required approvers were kept)', '', '', r.proposedBy, r.approvedBy.map((a) => `${a.role} (${a.name}, ${a.accountId ?? ''})`).join('; ') || 'none', '', r.mergedAt, r.effectiveDate ?? '', '', '', '', r.mergedAt, 'published · required not on record']));
  }
  // A Jira decision newer than the version in force, the same flag Current shows.
  for (const dec of decisionsAfter(d.decisions ?? [], { version: d.page.version, versionAt: d.page.versionAt, check: d.decisionCheck })) rows.push(pad(['decision after version', title, String(d.page.version), '', '', dec.issueKey, dec.text.replace(/^decided:\s*/i, ''), '', '', '', '', '', '', '', dec.by, '', '', dec.at, 'not yet reviewed against the page']));
  for (const p of d.proposals) {
    if (p.held) continue;
    const { approved } = reviewState(p);
    const named = p.reviewers.map((r) => `${roleOf(r)} (${r.name}, ${r.accountId})`).join('; ');
    const required = (p.required ?? []).map((r) => `${roleOf(r)} (${r.name}, ${r.accountId})`).join('; ');
    const actual = approved.map((r) => `${roleOf(r)} (${p.approvals[r.accountId].name}, ${p.approvals[r.accountId].byId ?? r.accountId})`).join('; ');
    // Checked against the space's required approvers when the change carries them; otherwise against everyone named.
    const against = p.required?.length ? p.required : p.reviewers;
    const missing = against.filter((r) => !approved.some((x) => x.accountId === r.accountId)).map(roleOf);
    const verdict = missing.length ? `missing ${p.required?.length ? 'required ' : ''}${andList(missing)}` : p.required?.length ? 'all required approved' : 'no space requirement · all named approved';
    rows.push(pad(['approvers', title, String(p.merged?.version ?? p.baseVersion), p.id, String(p.revision), p.title, `${required ? `required by the space: ${required} · ` : ''}named: ${named || 'none'}`, '', '', p.author, actual || 'none', '', '', p.effectiveDate ?? '', '', '', '', p.merged?.at ?? p.revisedAt ?? p.createdAt, verdict]));
  }
  return rows;
}
// One file for an auditor: a cover line (period, when, by whom, row counts, SHA-256 of everything under it), then the
// register of every page plus versions and required-versus-actual approvers, cut to the period.
async function downloadEvidencePack(): Promise<void> {
  // The audit chain per page, re-hashed: verified with its record count, or the page and record where it breaks.
  const { read, failed } = await readEachPage(async (row): Promise<{ rows: string[][]; chain: { title: string; check: ChainCheck | null } }> => {
    if (demo()) { const d = demoRead(row); return { rows: [...registerRows(d, []), ...evidenceRows(d, []).filter((r) => r[0] !== 'approvers')], chain: { title: d.page.title, check: await demoChainCheck(row.pageId) } }; }
    const [page, outside, check] = await Promise.all([invoke('page', { pageId: row.pageId }) as Promise<Data>, invoke('integrity', { pageId: row.pageId }).then((r) => (r as { outside?: Outside[] }).outside ?? [], () => [] as Outside[]), invoke('chain', { pageId: row.pageId }).then((r) => r as ChainCheck, () => null)]);
    const { data: d, reads } = await withFullHistory(row.pageId, page);
    return { rows: [...registerRows({ ...d, receiptsCheck: await invoke('receiptsProperty', { pageId: row.pageId }).then((x) => x as Data['receiptsCheck'], () => null) }, outside, reads), ...evidenceRows(d, outside).filter((r) => r[0] !== 'approvers')], chain: { title: d.page.title, check } };
  });
  const rows = [...read.flatMap((x) => x.rows), ...failed.map(notReadRow)];
  const chains = [...read.map((x) => x.chain), ...failed.map((title) => ({ title, check: null }))]; // a page not read counts in "not read" on the cover
  const kept = rows.filter(inRange);
  const q = (v: unknown): string => `"${formulaSafe(String(v ?? '')).replace(/"/g, '""')}"`;
  const body = [REGISTER_HEAD, ...kept].map((r) => r.map(q).join(',')).join('\n');
  const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const counts = new Map<string, number>(); for (const r of kept) counts.set(r[0], (counts.get(r[0]) ?? 0) + 1);
  const r = range();
  // What a dated file leaves out, said on its cover so a reader does not mistake a period file for everything.
  const today = new Date().toISOString().slice(0, 10);
  const excluded = !r.from && !r.to ? 'nothing excluded' : `excluded: rows dated outside the period; undated current state${inPeriod(today) ? '' : ', including today’s live Must read (Must read at each due date in the period is kept)'}`;
  const brokenChains = chains.filter((c) => c.check && !c.check.ok);
  const unread = chains.filter((c) => !c.check).length;
  const records = chains.reduce((n, c) => n + (c.check?.count ?? 0), 0);
  const unreadNote = unread ? ` · ${unread} page${unread === 1 ? '' : 's'} not read` : '';
  const chainNote = brokenChains.length ? `chain BROKEN: ${brokenChains.map((c) => `${c.title} at record ${c.check!.brokenAt} of ${c.check!.count}`).join('; ')}` : records ? `chain verified · ${chainCount({ ok: true, brokenAt: null, count: records, earlier: chains.reduce((n, c) => n + (c.check?.earlier ?? 0), 0) })}${unreadNote}` : `no chain records yet${unreadNote}`;
  const cover = `# Evidence pack · ${pagesList.length} page${pagesList.length === 1 ? '' : 's'} · period ${r.from || 'start'} to ${r.to || 'today'} · generated ${new Date().toISOString()} by ${data!.me.displayName} (${data!.me.accountId}) · ${kept.length} rows: ${[...counts].map(([t, n]) => `${n} ${t}`).join(', ')} · ${excluded} · ${chainNote} · SHA-256 of the lines below: ${sha}`;
  downloadText(`evidence-pack-${periodName()}.csv`, `${cover}\n${body}`, notReadNote(failed));
}
// The audit downloads, on the report: every page in one evidence pack or one CSV, cut to a date range.
function registerBlock(): HTMLElement {
  const block = el('div', 'rail-block register');
  block.tabIndex = -1;
  if (chainCheck && !chainCheck.ok) block.append(el('p', 'small error', `${data!.page.title} · ${chainLine(chainCheck) ?? ''}`)); // verified is said once, in the version box
  // What See it promised: one line per version published outside and per edited approval note.
  const w = railWarnings({ receiptsCheck: data?.receiptsCheck, outside: integrity });
  for (const o of w.outside) block.append(el('p', 'small error register-flag', `${data!.page.title} · version ${o.version} published in Confluence without approval · by ${o.by} · ${when(o.at)}`));
  for (const id of w.receipts ?? []) block.append(el('p', 'small error register-flag', `${data!.page.title} · approval note for change ${id.split(':')[0]} edited outside the app`));
  const from = el('input'); from.type = 'date'; from.value = registerRange.from; from.title = 'From';
  const to = el('input'); to.type = 'date'; to.value = registerRange.to; to.title = 'To';
  from.addEventListener('input', () => setRange({ ...registerRange, from: from.value })); to.addEventListener('input', () => setRange({ ...registerRange, to: to.value }));
  const labelled = (text: string, input: HTMLInputElement): HTMLLabelElement => { const l = el('label', 'range-field small', text); l.append(input); return l; };
  const range = el('div', 'compose-actions'); range.append(labelled('From', from), labelled('To', to));
  const row = el('div', 'compose-actions');
  row.append(button(`Download evidence pack · ${periodLabel()}`, () => downloadEvidencePack()), button('Download the register (CSV)', () => downloadRegisterAll(), 'link'));
  block.append(range, row);
  if (said && /^Downloaded/.test(said.text) && said.key === screenKey()) block.append(el('p', 'small ok', `✓ ${said.text}`)); // said where the button is, not only at the page top
  return block;
}
// This page's audit settings: the control it evidences, a pack saved as a page, outside approvers' emails.
function auditBlock(): HTMLElement {
  const block = el('div', 'rail-block audit');
  // The control this page evidences (SOC 2 CC5.3, ISO 27001 A.5.1): one column on every register and pack row.
  const cnote = el('p', 'small error');
  const control = el('input', 'control-input'); control.value = data!.controlId ?? ''; control.placeholder = 'Control ID, e.g. CC5.3'; control.maxLength = 40; control.setAttribute('aria-label', 'Control ID');
  const clabel = el('label', 'control-field small', 'Control ID'); clabel.append(control);
  const crow = el('div', 'compose-actions'); crow.append(clabel, button('Save', async () => {
    const id = control.value.trim();
    if (!demo()) { const res = (await invoke('controlId', { pageId, controlId: id })) as { error?: string; controlId?: string | null }; if (res.error) { cnote.textContent = res.error; return; } data!.controlId = res.controlId ?? null; }
    else data!.controlId = id || null;
    say(data!.controlId ? `Control ID ${data!.controlId} · on every register row` : 'Control ID cleared'); render();
  }, 'link'));
  block.append(crow, cnote);
  // The scheduled pack page waits for the quarter to end; an editor saves this quarter so far as a page now.
  block.append(button('Save quarter so far as a page', async () => {
    const res = demo() ? { label: 'Q4 2026 to today', rows: 12 } : (await invoke('savePackSoFar', { pageId })) as { error?: string; label?: string; rows?: number };
    say(res.error ?? `Evidence pack ${res.label} saved as a page in this space · ${res.rows} rows`); render();
  }, 'link'));
  if (said && /^Evidence pack/.test(said.text) && said.key === screenKey()) block.append(el('p', 'small ok', `✓ ${said.text}`));
  block.append(...outsideEmails());
  block.append(button('Evidence pack and CSV · in Audit ›', showRegister, 'link'));
  return block;
}
// Outside approvers' emails on this page's records: an editor removes one; the name, date and wording hash stay.
function outsideEmails(): HTMLElement[] {
  const stamps = [...data!.receipts.flatMap((r) => r.external ?? []), ...data!.proposals.flatMap((p) => p.externalApprovals ?? [])];
  const people = [...new Map(stamps.filter((x) => x.email).map((x) => [x.email, x.name])).entries()];
  if (!people.length) return [];
  const note = el('p', 'small');
  const rows = people.map(([email, name]) => {
    const row = el('div', 'compose-actions');
    row.append(el('span', 'small', `${name} (${email})`), button('Remove email', async () => {
      const res = demo() ? {} : (await invoke('removeOutsideEmail', { pageId, email })) as { error?: string };
      if (res.error) { note.textContent = res.error; return; }
      say(`${name}’s email removed from this page’s receipts · their name and approval stay`); await reload();
    }, 'link'));
    return row;
  });
  return [el('p', 'label', 'Outside approvers’ emails'), el('p', 'small muted', 'Receipts keep each outside approval. Remove an email to keep only the name, date and wording.'), ...rows, note];
}
// Channels, two halves. Site half (admin page only): the Slack and Teams webhooks and the Slack signing secret.
// Person half (board / My focus): link my Slack with the code Slack gave me. Nothing about who-is-who is inferred.
interface ChannelSettings { slack: boolean; teams: boolean; signing: boolean; commentAll?: boolean; tellReaders?: boolean; inbound: string | null; slackUserId: string | null; suggested?: { slackUserId: string; from: string } | null }
const field = (placeholder: string, type = 'url'): HTMLInputElement => { const i = el('input'); i.type = type; i.placeholder = placeholder; i.autocomplete = 'off'; return i; };
const linkButton = (text: string, onClick: () => void): HTMLButtonElement => { const b = el('button', 'link', text); b.type = 'button'; b.addEventListener('click', onClick); return b; };
// The judges' path: a real sample page with one published change, one waiting, one scheduled and a Must read list.
// The settings page: the same sections in the demo and live, each under one h2 heading.
const settingsPage = (): HTMLElement[] => [el('p', 'crumbs', APP_NAME), el('h1', 'title', 'Settings'), el('p', 'small muted app-line', 'Policy changes in Confluence are proposed, approved by named people and published on a set date, with a record of who read them.'), el('h2', undefined, 'Channels'), channelsAdmin(), el('h2', undefined, 'Default approvers'), siteUsualAdmin(), el('h2', undefined, 'Signing codes'), el('p', 'small muted', 'Reset a person’s authenticator code for signing approvals, in spaces that need one.'), signingAdmin(), el('h2', undefined, 'Sample page'), seedButton()];
interface SamplePage { pageId: string; title: string }
let storedSample: SamplePage | null | undefined; // undefined until the first read
const sampleLink = (s: SamplePage): HTMLElement => wikiLink(`/wiki/pages/viewpage.action?pageId=${s.pageId}`, s.title);
function seedButton(): HTMLElement {
  const box = el('div', surface === 'admin' ? 'rail-block seed' : undefined); const note = el('p', 'small');
  const showStored = (): void => { if (storedSample) note.replaceChildren('Sample page · ', sampleLink(storedSample)); };
  if (!demo() && storedSample === undefined) void (invoke('samplePage') as Promise<{ sample?: SamplePage | null }>).then((r) => { storedSample = r.sample ?? null; showStored(); });
  else showStored();
  const create = button('Create a sample page', async () => {
    if (demo()) { note.textContent = 'Demo · no page was created'; return; }
    note.textContent = 'Creating the sample page…';
    const r = (await invoke('seedSample', {})) as { error?: string; pageId?: string; title?: string; existing?: boolean };
    if (r.error) { note.textContent = r.error; return; }
    if (r.pageId && r.title) storedSample = { pageId: r.pageId, title: r.title };
    if (r.existing && storedSample) { note.replaceChildren('This site already has a sample: ', sampleLink(storedSample)); return; }
    if (surface === 'admin') { note.replaceChildren('Sample page created · ', storedSample ? sampleLink(storedSample) : 'open it from Apps'); return; }
    await loadBoard(); say('Sample page created · one change waits on you');
    render();
  }, pagesList.length ? 'button' : 'button primary'); // the one primary on first run only
  // The admin page has no page list loaded: ask once whether any page has a change yet.
  if (surface === 'admin' && !demo()) void (invoke('pages') as Promise<{ pages?: PageRow[]; busyPages?: number }>).then((r) => { create.classList.toggle('primary', !r.pages?.length && !r.busyPages); }).catch(() => { /* no answer: the button stays plain */ });
  box.append(create, note);
  return box;
}
// The QR for an otpauth URI, drawn as SVG squares: no image service, nothing leaves the page.
function qrSvg(text: string): SVGSVGElement {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `-2 -2 ${n + 4} ${n + 4}`); svg.setAttribute('class', 'qr'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR code for your authenticator app');
  const bg = document.createElementNS(ns, 'rect'); bg.setAttribute('x', '-2'); bg.setAttribute('y', '-2'); bg.setAttribute('width', String(n + 4)); bg.setAttribute('height', String(n + 4)); bg.setAttribute('fill', '#fff'); svg.append(bg);
  let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  const path = document.createElementNS(ns, 'path'); path.setAttribute('d', d); path.setAttribute('fill', '#000'); svg.append(path);
  return svg;
}
// Your signing code: set up once by scanning a QR into an authenticator app, then a six-digit code signs each approval.
let signingSetup: { uri: string; secret: string } | null = null;
function signingBlock(): HTMLElement {
  const block = el('div', 'rail-block signing');
  const state = demo() ? demoSigning.state : data!.signing?.state ?? 'none';
  block.append(el('p', 'label', 'Your signing code'));
  block.append(el('p', 'small', state === 'active' ? `Set up · approvals that need a code take the one from your authenticator app${data!.signing?.expires ? ` · expires ${longDate(data!.signing.expires)}` : ''}` : state === 'expired' ? 'Expired · set it up again' : data!.signing?.required ? 'Not set up · approvals on this page need one' : 'Not set up'));
  const note = el('p', 'small error');
  if (!signingSetupOpen) { block.append(button(state === 'active' ? 'Set up again' : 'Set up your signing code', () => { signingSetupOpen = true; signingSetup = null; render(); }, 'link')); return block; }
  if (!signingSetup) {
    if (demo()) { const secret = base32Encode(crypto.getRandomValues(new Uint8Array(20))); signingSetup = { secret, uri: otpauthUri({ secret, account: data!.me.displayName, issuer: APP_NAME }) }; }
    else { block.append(el('p', 'small muted', 'Making your code…')); void (invoke('signingStart') as Promise<{ uri: string; secret: string; error?: string }>).then((r) => { if (!r.error) signingSetup = r; render(); }); return block; }
  }
  block.append(el('p', 'small', 'Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password), then type the code it shows.'), qrSvg(signingSetup.uri));
  const key = el('p', 'small muted signing-secret', signingSetup.secret.replace(/(.{4})/g, '$1 ').trim()); key.title = 'Type this instead of scanning';
  const code = el('input', 'code-input'); code.inputMode = 'numeric'; code.maxLength = 6; code.placeholder = '6-digit code'; code.autocomplete = 'one-time-code'; code.setAttribute('aria-label', 'Code from your authenticator app');
  const validate = button('Validate', async () => {
    const value = code.value.trim();
    if (demo()) { const r = await verifyCode({ secret: signingSetup!.secret, code: value, now: Date.now(), lastStep: null }, hmacSha1); if (!r.ok) { note.textContent = signErrors[r.reason ?? 'wrong']; return; } Object.assign(demoSigning, { state: 'active', secret: signingSetup!.secret, lastStep: r.step ?? null }); }
    else { const r = (await invoke('signingValidate', { code: value })) as { error?: string; state?: 'active'; expires?: string | null }; if (r.error) { note.textContent = r.error; return; } data!.signing = { required: data!.signing?.required ?? false, state: r.state ?? 'active', expires: r.expires ?? null }; }
    signingSetupOpen = false; signingSetup = null; say('Signing code set up · the setup code is not shown again'); render();
  }, 'button primary');
  const row = el('div', 'compose-actions'); row.append(code, validate, button('Cancel', () => { signingSetupOpen = false; signingSetup = null; render(); }, 'link'));
  block.append(key, row, note);
  return block;
}
// Admin: reset a person's signing code (their next approval asks them to set up again) or set when it expires.
function signingAdmin(): HTMLElement {
  const block = el('div', 'rail-block signing-admin');
  const note = el('p', 'small');
  let who: { accountId: string; displayName: string } | null = null;
  const picked$ = el('p', 'small', 'Nobody picked');
  const expires = el('input'); expires.type = 'date'; expires.setAttribute('aria-label', 'Expires on');
  const row = el('div', 'compose-actions'); row.hidden = true; // the actions appear once someone is picked
  row.append(button('Reset their setup', () => run('reset'), 'link'), el('label', 'small', 'Expires on'), expires, button('Save expiry', () => run('expires'), 'link'));
  const run = async (action: 'reset' | 'expires'): Promise<void> => {
    if (!who) { note.textContent = 'Pick a person first.'; return; }
    if (demo()) { note.textContent = action === 'reset' ? `Reset · ${who.displayName} sets up again at their next approval` : `Expires ${expires.value || 'never'}`; return; }
    const r = (await invoke('signingAdmin', { accountId: who.accountId, action, expires: expires.value || null })) as { error?: string; state?: string; expires?: string | null };
    note.textContent = r.error ?? (action === 'reset' ? `Reset · ${who.displayName} sets up again at their next approval` : `${who.displayName} · expires ${r.expires ? longDate(r.expires) : 'never'}`);
  };
  // Their setup is read on pick, so Reset is pressed knowing what it undoes.
  const showState = (u: { displayName: string }, r: { error?: string; state?: string; expires?: string | null }): void => { picked$.textContent = r.error ? `${u.displayName} · ${r.error}` : `${u.displayName} · ${r.state === 'active' ? `set up · ${r.expires ? `expires ${longDate(r.expires)}` : 'no expiry'}` : r.state === 'expired' ? `expired ${longDate(r.expires ?? null)}` : 'not set up'}`; expires.value = r.expires ?? ''; };
  block.append(peoplePicker('Pick a person', 'Name', async (u) => {
    who = u; row.hidden = false; note.textContent = ''; picked$.textContent = `${u.displayName} · reading…`;
    showState(u, demo() ? { state: u.accountId === 'mei' ? 'active' : 'none', expires: u.accountId === 'mei' ? demoDay('2027-03-31') : null } : (await invoke('signingAdmin', { accountId: u.accountId })) as { error?: string; state?: string; expires?: string | null });
  }), picked$);
  block.append(row, note);
  return block;
}
// Admin: the site default approvers, for a page whose page and space lists are both empty.
let siteUsualApprovers: Reviewer[] | null = null; // as saved; null until read
function siteUsualAdmin(): HTMLElement {
  const block = el('div', 'rail-block site-usual');
  block.append(el('p', 'small muted', 'New changes start here when the page and its space have no usual approvers'));
  const chips = el('div', 'reviewers'); const note = el('p', 'small');
  let draft: Reviewer[] = [];
  const draw = (): void => {
    chips.replaceChildren();
    for (const r of draft) {
      const chip = el('span', 'chip'); const role = el('input', 'role'); role.value = r.role; role.placeholder = 'Approves as (Legal, HR, CFO)';
      role.addEventListener('input', () => { r.role = role.value; });
      chip.append(document.createTextNode(`${r.name} · `), role, button('×', () => { draft = draft.filter((x) => x.accountId !== r.accountId); draw(); }, 'link'));
      chips.append(chip);
    }
    if (!draft.length) chips.append(el('span', 'small', 'None set for this site'));
  };
  const load = (usual: Reviewer[]): void => { siteUsualApprovers = usual; draft = usual.map((r) => ({ ...r })); draw(); };
  const picker = peoplePicker('Add an approver', 'Who approves by default', (u) => { if (draft.some((x) => x.accountId === u.accountId)) { note.textContent = `${u.displayName} is already on the list`; return; } draft = [...draft, { accountId: u.accountId, name: u.displayName, role: '' }]; note.textContent = ''; draw(); });
  const save = button('Save default approvers', async () => {
    const next = draft.map((r) => ({ ...r, role: r.role.trim() }));
    let saved: { by: string; at: string } = { by: data?.me.displayName ?? 'you', at: new Date().toISOString() };
    if (!demo()) { const r = (await invoke('setSiteUsualApprovers', { usual: next })) as { error?: string; usual?: Reviewer[]; saved?: { by: string; at: string } }; if (r.error) { note.textContent = r.error; return; } if (r.saved) saved = r.saved; }
    load(next); note.textContent = `Saved · default approvers: ${next.length ? next.map(reviewerLine).join(', ') : 'none'}`; savedLine.textContent = `Last saved by ${saved.by} · ${shortDate(saved.at)}`;
  }, 'button');
  const row = el('div', 'compose-actions'); row.append(save);
  const savedLine = el('p', 'small muted');
  block.append(chips, picker, row, note, savedLine);
  if (demo() || siteUsualApprovers) load(siteUsualApprovers ?? []);
  else { chips.append(el('span', 'small muted', 'Reading…')); void (invoke('siteUsualApprovers') as Promise<{ usual?: Reviewer[]; error?: string; saved?: { by: string; at: string } | null }>).then((r) => { if (r.error) note.textContent = r.error; load(r.usual ?? []); if (r.saved) savedLine.textContent = `Last saved by ${r.saved.by} · ${shortDate(r.saved.at)}`; }); }
  return block;
}
function channelsAdmin(): HTMLElement {
  const block = el('div', 'rail-block channels-admin');
  const status = el('p', 'small', demo() ? '' : 'Checking…');
  const slack = field('Slack incoming webhook · https://hooks.slack.com/services/…');
  const teams = field('Teams workflow webhook · https://….webhook.office.com/…');
  const signing = field('Slack signing secret', 'password');
  // A connected channel reads "Connected", with Replace for a new URL; an empty box only where nothing is set.
  const channelRow = (name: string, input: HTMLInputElement): { row: HTMLElement; set: (on: boolean) => void } => {
    const row = el('div', 'channel-row'); const state = el('span', 'small');
    const replace = linkButton('Replace', () => { input.hidden = false; replace.hidden = true; status.textContent = ''; showSave(); input.focus(); });
    row.append(el('span', 'channel-name', name), state, replace, input);
    return { row, set: (on) => { state.textContent = on ? 'Connected' : 'Not connected'; state.className = on ? 'small ok' : 'small muted'; input.hidden = on; replace.hidden = !on; showSave(); } };
  };
  // Save shows only while a box is open to type in: nothing to save otherwise.
  const showSave = (): void => { save.hidden = [slack, teams, signing].every((f) => f.hidden); if (save.hidden) saveNote.textContent = ''; };
  const rows$ = [channelRow('Slack', slack), channelRow('Teams', teams), channelRow('Slack signing secret', signing)];
  const inbound = el('p', 'small muted', '');
  const show = (s: ChannelSettings): void => {
    status.textContent = '';
    rows$[0].set(s.slack); rows$[1].set(s.teams); rows$[2].set(s.signing);
    inbound.textContent = s.inbound ? `Interactivity request URL: ${s.inbound}` : '';
    box.checked = s.commentAll === true;
    readersBox.checked = s.tellReaders !== false;
  };
  const refresh = async (): Promise<void> => { if (!demo()) show((await invoke('channelSettings')) as ChannelSettings); };
  const saveNote = el('p', 'small error');
  const save = button('Save channels', async () => {
    saveNote.textContent = '';
    if (![slack, teams, signing].some((f) => f.value.trim())) { saveNote.textContent = 'Type a webhook or secret to save.'; return; } // nothing typed: nothing to save, said instead of silence
    if (demo()) { show({ slack: true, teams: true, signing: true, inbound: null, slackUserId: null }); status.textContent = 'Saved.'; slack.value = teams.value = signing.value = ''; return; }
    const payload: Record<string, unknown> = { siteUrl };
    if (slack.value.trim()) payload.slackUrl = slack.value.trim();
    if (teams.value.trim()) payload.teamsUrl = teams.value.trim();
    if (signing.value.trim()) payload.signingSecret = signing.value.trim();
    const r = (await invoke('channelSet', payload)) as { error?: string; delivered?: { slack?: boolean; teams?: boolean } };
    if (r.error) { status.textContent = r.error; return; }
    const failed = Object.entries(r.delivered ?? {}).filter(([, ok]) => !ok).map(([k]) => k);
    if (failed.length) { status.textContent = `Test post to ${failed.join(' and ')} failed · check the URL`; return; }
    slack.value = teams.value = signing.value = '';
    await refresh();
  });
  // Disconnecting stops every post, so it asks once, in place, then says what it did.
  const toast = (text: string): void => { say(text); block.querySelector('.done-line')?.remove(); const line = doneLine(); if (line) block.append(line); };
  const confirmRow = el('div', 'compose-actions disconnect-confirm'); confirmRow.style.display = 'none';
  const disconnect = linkButton('Disconnect all', () => { confirmRow.style.display = ''; });
  confirmRow.append(el('span', 'small', 'Disconnect Slack, Teams and the signing secret? Posts stop until you connect again.'), button('Yes, disconnect', async () => {
    confirmRow.style.display = 'none';
    if (demo()) { toast('Demo · nothing was disconnected'); return; }
    const r = (await invoke('channelSet', { slackUrl: '', teamsUrl: '', signingSecret: '' })) as { error?: string };
    if (r?.error) { status.textContent = r.error; return; }
    await refresh(); toast('Disconnected Slack, Teams and the signing secret');
  }, 'link'), button('Keep them', () => { confirmRow.style.display = 'none'; }, 'link'));
  const row = el('div', 'compose-actions'); row.append(save, disconnect);
  // Off by default: page comments only where someone must act; every other event stays on the change's record.
  const every = el('label', 'small admin-toggle'); const box = el('input'); box.type = 'checkbox'; every.append(box, document.createTextNode(' Post every event as a page comment'));
  box.addEventListener('change', async () => { if (demo()) return; const r = (await invoke('channelSet', { siteUrl, commentAll: box.checked })) as { error?: string }; if (r.error) status.textContent = r.error; });
  // On by default: Must read readers are mentioned on the page when a version goes live, so "on time" starts that day.
  const readers = el('label', 'small admin-toggle readers-at-publish'); const readersBox = el('input'); readersBox.type = 'checkbox'; readersBox.checked = true; readers.append(readersBox, document.createTextNode(' Tell Must read readers on the page when a version goes live'));
  readersBox.addEventListener('change', async () => { if (demo()) return; const r = (await invoke('channelSet', { siteUrl, tellReaders: readersBox.checked })) as { error?: string }; if (r.error) status.textContent = r.error; });
  block.append(status, ...rows$.map((r) => r.row), row, saveNote, confirmRow, readers, every, inbound);
  if (demo()) show({ slack: true, teams: true, signing: true, inbound: null, slackUserId: null }); else void refresh();
  return block;
}
// Collapsed by default: pairing is done once, and the rail is for the page.
function channelsMine(): HTMLElement {
  const block = el('details', 'rail-block');
  block.append(el('summary', 'label', 'Slack pairing'));
  const status = el('p', 'small', demo() && !new URLSearchParams(location.search).has('slackfound') ? 'Linked as U02ABCDEF' : 'Checking…');
  const code = field('Pairing code from Slack', 'text');
  const found = el('p', 'small'); found.hidden = true;
  const show = (s: ChannelSettings): void => {
    status.textContent = s.slackUserId ? `Linked as ${s.slackUserId}` : 'Your Slack is not linked';
    found.replaceChildren(); found.hidden = !s.suggested;
    // A member ID alone never links (anyone can copy one); the code Slack sends proves it is theirs.
    if (s.suggested) found.textContent = `${s.suggested.from} knows your Slack as ${s.suggested.slackUserId} · press Approve on a Slack post for a code, then paste it here`;
  };
  // ?demo&slackfound: the sister app already knows this person's Slack.
  const refresh = async (): Promise<void> => { if (!demo()) show((await invoke('channelSettings')) as ChannelSettings); else if (new URLSearchParams(location.search).has('slackfound')) show({ slackUserId: null, suggested: { slackUserId: 'U02ABCDEF', from: 'Flora' } } as ChannelSettings); };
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
  const { approved, pending, ready } = reviewState(p);
  const isAuthor = p.authorId === me.accountId;
  const slot = reviewerFor(p, me.accountId);
  const mine = slot?.reviewer;
  const mineId = mine?.accountId ?? me.accountId;
  const selfBlocked = isAuthor && p.reviewers.length > 1;   // the proposer approves alone or not at all
  const standInBlocked = isAuthor && Boolean(slot?.delegate); // the server refuses a proposer reviewing for someone they stand in for
  const queued = Boolean(p.scheduled && !p.scheduled.error); // a stopped publish is back in the proposer's hands
  const SELF_SLOT_FIX = 'replace yourself under Approvals'; // one instruction for the proposer in their own approver slot
  const queue = queueOf();
  const place = queue.find((q) => q.proposalId === p.id);
  const ahead = place ? queue.filter((q) => q.position < place.position) : [];
  const mnote = el('p', 'small');
  const out: HTMLElement[] = [];

  // Your approval: the one decision, with the read gate and the no. Hidden once this wording is approved.
  const approvalBlock = (): HTMLElement | null => {
    if (!mine || !isOpen(p) || p.held) return null;
    // Quiet while the approver is still reading: a plain block after the facts. It fills in only once every sentence has a verdict.
    const progress = reviewProgress(p, mineId);
    const finished = progress.reviewed === progress.total && progress.total > 0;
    const box = el('div', selfBlocked ? 'rail-block' : finished && !p.objections?.[mineId] ? 'rail-block review' : 'rail-block quiet');
    if (standInBlocked) {
      box.append(cardHead(el('span', 'label', 'Your approval'), 'you proposed this'), el('p', 'small', `You stand in for ${mine.name}, but you proposed this change · ${mine.name} reviews and approves it themselves`));
      return box;
    }
    if (selfBlocked) {
      box.append(cardHead(el('span', 'label', 'Your approval'), 'you proposed this'), el('p', 'small', `You can’t approve your own change · ${SELF_SLOT_FIX} · ${andList([...p.reviewers.filter((r) => r.accountId !== me.accountId).map((r) => `${roleOf(r)} (${r.name})`), 'your replacement'])} decide`));
      return box;
    }
    const myObjection = p.objections?.[mineId];
    const myApproval = p.approvals[mineId];
    if (!myObjection && !pending.some((r) => r.accountId === mineId)) return null;
    const note = el('p', 'small');
    box.append(cardHead(el('span', 'label', 'Your approval'), slot?.delegate ? `${roleOf(mine)} · for ${mine.name}` : roleOf(mine)));
    if (myObjection) box.append(el('p', undefined, `You objected · ${when(myObjection.at)}`));
    else if (myApproval && myApproval.revision !== p.revision) box.append(el('p', undefined, 'You approved the earlier wording · ticks on unchanged sentences stay'));
    const prog = reviewProgress(p, mineId);
    const done = prog.reviewed === prog.total && prog.total > 0;
    const clean = allOk(p, mineId);
    const first = p.author.split(' ')[0];
    const notes = !clean ? objectionNotes(p, mineId) : [];
    // The button is the counter: it fills as verdicts land, approves when every sentence is ticked, and turns into
    // "Object with my notes" when the verdicts hold a no or a suggested wording; the notes sit above it.
    if (notes.length) box.append(rows(notes.map((n) => [`Sentence ${n.index + 1}`, n.verdict === 'no' ? `Not this: ${n.text}` : n.text])));
    const approveButton = button(clean ? 'Approve this wording' : done ? 'Object with my notes' : `Approve · ${prog.unreviewed} sentence${prog.unreviewed === 1 ? '' : 's'} to go`, async () => {
      if (clean) {
        const hadObjection = Boolean(myObjection);
        const code = codeInput.value.trim();
        const signature = signingRequired ? { method: 'signing code', intent } : undefined;
        if (signingRequired && demo()) { const r = await verifyCode({ secret: demoSigning.secret, code, now: Date.now(), lastStep: demoSigning.lastStep }, hmacSha1); if (!r.ok) { note.textContent = signErrors[r.reason ?? 'wrong']; return; } demoSigning.lastStep = r.step ?? null; }
        const err = await act('approve', { proposalId: p.id, revision: p.revision, ...(signingRequired ? { code, intent } : {}) }, () => { Object.assign(p, withdrawObjection(p, mineId, new Date().toISOString(), 'approved')); p.approvals[mineId] = { name: me.displayName, byId: me.accountId, ...(slot?.delegate ? { for: mine.name } : {}), revision: p.revision, at: new Date().toISOString(), ...(signature ? { signature } : {}) }; });
        if (err) { note.textContent = err; return; }
        const fresh = data!.proposals.find((x) => x.id === p.id) ?? p; const left = reviewState(fresh).pending;
        const next = report.find((r) => r.proposalId !== p.id && waitsOnMe(r));
        say(`Approved${slot?.delegate ? ` for ${mine.name}` : ''}${hadObjection ? ' · your objection is withdrawn' : ''} · ${left.length ? `${andList(left.map(roleOf))} still to go` : `approved by everyone · ${data!.canEdit === false ? 'someone who can edit the page publishes it' : isFuture(fresh.effectiveDate) ? `Publish on ${longDate(fresh.effectiveDate)}` : 'ready to publish'}`}`, next ? { pageId: next.pageId, proposalId: next.proposalId, title: next.title } : undefined); render(); return;
      }
      const err = await act('object', { proposalId: p.id, reason: '' }, () => { p.objections = { ...(p.objections ?? {}), [mineId]: { name: me.displayName, role: mine.role, reason: objectionText(p, mineId), at: new Date().toISOString() } }; delete p.approvals[mineId]; });
      if (err) { note.textContent = err; return; }
      say(`Sent to ${first} · ${notes.length} note${notes.length === 1 ? '' : 's'} · posted on the page`); render();
    }, done ? 'button primary' : 'button');
    // A space that needs signing codes: the intent line and the six-digit code from the approver's authenticator app,
    // the method Comala Cloud uses. Both are checked on the server; the intent line goes into the signed copy's hash.
    const signingRequired = Boolean(data!.signing?.required);
    const intent = intentLine(mine);
    const codeInput = el('input', 'code-input'); codeInput.inputMode = 'numeric'; codeInput.autocomplete = 'one-time-code'; codeInput.maxLength = 6; codeInput.placeholder = '6-digit code'; codeInput.setAttribute('aria-label', 'Signing code');
    const intentBox = el('input'); intentBox.type = 'checkbox'; intentBox.className = 'intent-check';
    const signRow = el('div', 'sign small');
    const signState = demo() ? demoSigning.state : data!.signing?.state ?? 'none';
    const ready = (): boolean => intentBox.checked && /^\d{6}$/.test(codeInput.value.trim());
    if (signingRequired && signState === 'active') {
      const intentLabel = el('label', 'intent'); intentLabel.append(intentBox, document.createTextNode(` ${intent}`));
      const codeLabel = el('label', 'code'); codeLabel.append(document.createTextNode('Signing code '), codeInput);
      signRow.append(intentLabel, codeLabel);
    } else if (signingRequired) signRow.append(el('p', 'small warn-text', signState === 'expired' ? 'Your signing code setup has expired · approvals here need one' : 'Approvals here need a signing code'), button('Set up your signing code', () => { signingSetupOpen = true; boardMode = { kind: 'settings' }; render(); setTimeout(() => document.querySelector('.rail-block.signing')?.scrollIntoView({ block: 'center' }), 50); }, 'link'));
    approveButton.disabled = !done || (clean && signingRequired && !(signState === 'active' && ready()));
    if (clean && signingRequired) { const update = (): void => { approveButton.disabled = !(signState === 'active' && ready()); }; codeInput.addEventListener('input', update); intentBox.addEventListener('change', update); }
    const toGo = button(`Review the next sentence · ${prog.unreviewed} left`, () => showSentence(p.changes.findIndex((_, i) => !prog.sentences[String(i)] || prog.sentences[String(i)].verdict === 'ask')), 'button primary to-go');
    toGo.title = 'Keys: j k next and previous · y looks right · n not this · s suggest wording';
    // An open question is not a blocker, but the approver sees it before pressing.
    const openQs = questions(p).filter((q) => !q.answer);
    if (openQs.length) box.append(el('p', 'small muted open-question', `${roleOf(openQs[0].by)} asked ${first}: “${openQs[0].question}” · not answered yet${openQs.length > 1 ? ` · ${openQs.length - 1} more` : ''}`));
    const objectForm = el('div', 'compose form'); objectForm.style.display = 'none';
    const reason = el('textarea'); reason.rows = 2; reason.placeholder = 'Why not, in one line';
    const send = button('Object', async () => { if (!reason.value.trim()) { note.textContent = 'Say why, in one line.'; return; } const err = await act('object', { proposalId: p.id, reason: reason.value.trim() }, () => { p.objections = { ...(p.objections ?? {}), [mineId]: { name: me.displayName, role: mine.role, reason: reason.value.trim(), at: new Date().toISOString() } }; delete p.approvals[mineId]; }); if (err) note.textContent = err; else { say(`Objected · ${first} is told on the page`); render(); } }, 'button');
    send.disabled = true; reason.addEventListener('input', () => { send.disabled = !reason.value.trim(); });
    const objectRow = el('div', 'compose-actions'); objectRow.append(send, button('Cancel', () => { objectForm.style.display = 'none'; }, 'link'));
    objectForm.append(reason, objectRow);
    const actions = el('div', 'compose-actions');
    if (myObjection) { actions.append(button('Withdraw my objection', async () => { const err = await act('withdrawObjection', { proposalId: p.id }, () => { Object.assign(p, withdrawObjection(p, mineId, new Date().toISOString())); }); if (err) note.textContent = err; else { say('Objection withdrawn'); render(); } }, 'link')); if (clean) actions.append(approveButton); }
    else actions.append(done ? approveButton : toGo, button('Object', () => { objectForm.style.display = ''; reason.focus(); }, 'link'));
    // On a phone the next step docks to the screen bottom from the first look: "Review the next sentence", then Approve.
    const dock = el('div', myObjection ? 'approve-row' : 'approve-dock'); if (clean && signingRequired) dock.append(signRow); dock.append(actions);
    box.append(dock, objectForm, note);
    // Away for a while: hand every approval to someone until a date; their press is recorded in their name, for you.
    if (!slot?.delegate && mine.accountId === me.accountId) {
      const current = data!.myDelegate;
      const dnote = el('p', 'small');
      if (current) { const line = el('p', 'small'); line.append(document.createTextNode(`Delegated to ${current.name}${current.until ? ` · until ${longDate(current.until)}` : ''} · `), button('Take it back', async () => { const err = await act('delegate', { proposalId: p.id, to: null }, () => { data!.myDelegate = null; if (data!.standing) delete data!.standing[me.accountId]; }); if (err) dnote.textContent = err; else { say('Delegation ended · approvals are yours again'); render(); } }, 'link')); box.append(line); }
      else {
        const until = el('input'); until.type = 'date';
        const pick = peoplePicker('Delegate to…', 'Who approves in your place', async (u) => {
          const d = { accountId: u.accountId, name: u.displayName, until: until.value || null };
          const err = await act('delegate', { proposalId: p.id, to: { accountId: u.accountId, name: u.displayName }, until: until.value || null, tzOffsetMinutes: new Date().getTimezoneOffset() }, () => { data!.myDelegate = d; data!.standing = { ...(data!.standing ?? {}), [me.accountId]: d }; });
          if (err) dnote.textContent = err; else { say(`Delegated to ${u.displayName}${d.until ? ` · until ${longDate(d.until)}` : ''} · told on the page`); render(); }
        }, [me.accountId]);
        const untilRow = el('label', 'until', 'Until'); untilRow.append(until); untilRow.style.display = 'none';
        pick.insertBefore(untilRow, pick.querySelector('.results'));
        pick.querySelector('button')?.addEventListener('click', () => { untilRow.style.display = untilRow.style.display === 'none' ? '' : 'none'; });
        box.append(pick);
      }
      box.append(dnote);
    }
    return box;
  };

  // Change: the state, the facts, and for the proposer the catch-up and their two moves.
  const changeBlock = (lead: boolean): HTMLElement => {
    const box = el('div', lead ? 'rail-block status' : 'rail-block');
    box.append(cardHead(stateLozenge(p), `${p.author} · ${when(p.createdAt)}`));
    box.append(el('h2', 'card-title', p.title));
    if (p.scheduled?.error) box.append(el('p', 'small blocked-text stopped-why', `Stopped · ${p.scheduled.error}`));
    const stale = isOpen(p) ? titleAmountMismatch(p) : [];
    if (stale.length) box.append(el('p', 'small warn-text title-flag', `Title names ${andList(stale)} · no changed sentence does`));
    const show = el('a', 'row-link', `Show ${changeCount(p.changes.length)}`); show.href = '#change-0';
    show.addEventListener('click', (e) => { e.preventDefault(); document.getElementById('change-0')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    const behind = p.stale && isOpen(p) && !queued;
    const afterList = ahead.length ? (() => { const ul = el('span'); ul.textContent = ahead.map((q) => `“${q.title}” · ${longDate(q.effectiveDate)}`).join(' · '); return ul; })() : null;
    box.append(rows([
      p.reason && whyOnPage !== p.id ? ['Why', p.reason] : null,
      ['Effective', longDate(p.effectiveDate)],
      ['Sentences', show],
      p.draftedBy ? ['Drafted by', p.draftedBy] : null,
      afterList ? ['After', afterList] : null,
      p.withdrawn ? ['Withdrawn', `${when(p.withdrawn.at)} by ${p.withdrawn.by}${p.withdrawn.reason ? ` · ${p.withdrawn.reason}` : ''}`] : null,
      ...(p.cancelled ?? []).map((c): [string, string] => ['Cancelled', `${when(c.at)} by ${c.by} · was ${longDate(c.was)}${c.reason ? ` · ${c.reason}` : ''}`]),
      behind ? ['Page', `now version ${page.version}`] : null,
    ]));
    const history = changeHistory(p);
    if (history) box.append(history);
    // A change that can never publish says so here, with the way out, not only on the report.
    if (isOpen(p) && !queued) {
      const selfSlot = p.reviewers.length > 1 && pending.some((r) => r.accountId === p.authorId);
      const objectors = p.reviewers.filter((r) => p.objections?.[r.accountId]).map(roleOf);
      const why = selfSlot ? (isAuthor ? `you are an approver on it · ${SELF_SLOT_FIX}` : `${p.author.split(' ')[0]} is an approver on it`) : objectors.length ? `objection from ${andList(objectors)}${isAuthor ? ' · reword it, or ask them to withdraw' : ''}` : '';
      if (why && (isAuthor || data!.canEdit !== false)) box.append(el('p', 'small warn-text cannot', `Can’t publish · ${why}`));
    }
    if (behind && isAuthor) box.append(button(`Catch up to version ${page.version}`, async () => { const err = await act('rebase', { proposalId: p.id }, () => { p.baseVersion = page.version; p.stale = false; }); if (err) mnote.textContent = err; else { say(`Caught up to version ${page.version} · approvals kept`); render(); } }));
    // The proposer's two moves while it is open: reword it from the page draft, or take it back.
    if (isAuthor && isOpen(p) && !queued) {
      const anote = el('p', 'small');
      const cleared = currentApprovals(p);
      // New sentences can leave the title and reason behind, so both are confirmed with them, filled in and editable.
      const rewordConfirm = el('div', 'reword-confirm'); rewordConfirm.style.display = 'none';
      const titleIn = el('input', 'reword-title'); titleIn.value = p.title; titleIn.maxLength = 200; titleIn.setAttribute('aria-label', 'Title');
      const reasonIn = el('input', 'reword-reason'); reasonIn.value = p.reason ?? ''; reasonIn.maxLength = 300; reasonIn.setAttribute('aria-label', 'Why, in one line');
      const flag = el('p', 'small warn-text title-flag');
      let newSentences: Change[] | null = demo() ? demoDraftChanges() : null; // the draft the reword will send; read when the confirm opens
      const checkTitle = (): void => { const miss = newSentences ? titleAmountMismatch({ title: titleIn.value, changes: newSentences }) : []; flag.textContent = miss.length ? `Title names ${andList(miss)} · none of the new sentences do` : ''; flag.style.display = miss.length ? '' : 'none'; };
      titleIn.addEventListener('input', checkTitle);
      const labelled = (text: string, input: HTMLInputElement): HTMLLabelElement => { const l = el('label', 'small reword-field', text); l.append(input); return l; };
      const yesRow = el('div', 'compose-actions');
      yesRow.append(el('span', 'small', `Reword from your edits?${rewordNote(p)}`), button('Yes, reword', async () => {
        const title = titleIn.value.trim(), reason = reasonIn.value.trim();
        if (!title) { anote.textContent = 'Give the change a title.'; return; }
        if (demo() && !demoDraftChanges().length) { anote.textContent = 'No unpublished changes to reword from.'; return; } // the server's answer
        // Same sentences with a new title or reason saves just those; approvals bind to the sentences and stand.
        const sameSentences = demo() && JSON.stringify(demoDraftChanges()) === JSON.stringify(p.changes);
        const retitled = title !== p.title || reason !== (p.reason ?? '');
        if (sameSentences && !retitled) { anote.textContent = 'Same wording as now · nothing to reword'; return; }
        const revision = p.revision;
        const res = await actResult('revise', { proposalId: p.id, title, reason }, () => {
          if (sameSentences) { p.title = title; p.reason = reason; return; }
          // A reword from the page draft is diffed against the page as it is now, so the change is no longer behind it.
          Object.assign(p, revise(p, demoDraftChanges(), new Date().toISOString(), { title, reason })); p.baseVersion = page.version; p.stale = false;
        });
        if (res.error) { anote.textContent = res.error; return; }
        const fresh = data!.proposals.find((x) => x.id === p.id) ?? p;
        say(fresh.revision === revision ? 'Title and reason saved · sentences unchanged · approvals stand' : fresh.reviewers.length ? 'Reworded · unchanged ticks stay · approvers asked again' : 'Reworded · no approvers named'); render();
      }, 'link'), button('Keep as is', () => { rewordConfirm.style.display = 'none'; }, 'link'));
      rewordConfirm.append(labelled('Title', titleIn), labelled('Why', reasonIn), flag, yesRow);
      checkTitle();
      const reword = button(cleared ? `Reword · ${cleared} approval${cleared === 1 ? '' : 's'} back to waiting` : 'Reword from your edits', async () => {
        rewordConfirm.style.display = '';
        if (!newSentences) { const r = (await invoke('draft', { pageId }).catch(() => null)) as { changes?: Change[] } | null; newSentences = r?.changes ?? null; checkTitle(); }
      }, p.scheduled?.error && (data!.canEdit === false || p.stale) ? 'button primary' : 'button'); // a stopped publish the viewer cannot publish: reword is the way on
      const confirm = el('div', 'compose-actions'); confirm.style.display = 'none';
      // The reason is kept on the change, in the register and in the evidence pack.
      const why = el('input', 'reason-input'); why.placeholder = 'Why, in one line'; why.maxLength = 300; why.setAttribute('aria-label', 'Why withdraw, in one line');
      const yes = button('Yes, withdraw', async () => {
        const reason = why.value.trim(); if (!reason) { anote.textContent = 'Say why, in one line.'; return; }
        const err = await act('withdraw', { proposalId: p.id, reason }, () => { p.withdrawn = { at: new Date().toISOString(), by: me.displayName, byId: me.accountId, reason }; });
        if (err) anote.textContent = err; else { say(`Withdrawn · ${p.reviewers.length ? 'approvers are told on the page' : 'closed'} · reason kept`); render(); }
      }, 'link');
      yes.disabled = true; why.addEventListener('input', () => { yes.disabled = !why.value.trim(); });
      confirm.append(el('span', 'small', 'Withdraw it?'), why, yes, button('Keep it', () => { confirm.style.display = 'none'; }, 'link'));
      const actions = el('div', 'compose-actions');
      actions.append(reword, button('Withdraw', () => { confirm.style.display = ''; }, 'link'));
      box.append(actions, rewordConfirm, confirm, anote);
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
    box.append(cardHead(lozenge('Conflict', 'warn'), 'same sentence'));
    const cnote = el('p', 'small');
    for (const c of clashes) {
      const open = el('a', 'key', `“${c.title}”`); open.href = '#';
      open.addEventListener('click', (e) => { e.preventDefault(); boardMode = { kind: 'proposal', id: c.proposalId }; render(); });
      box.append(relatedRow([open], c.kept ? `kept ${when(c.kept)}` : isAuthor ? '' : `${p.author.split(' ')[0]} decides`, el('q', 'picked-q', c.sentence)));
      if (!c.kept && isAuthor && isOpen(p) && !p.scheduled) {
        const actions = el('div', 'compose-actions');
        const dropConfirm = el('div', 'compose-actions'); dropConfirm.style.display = 'none';
        dropConfirm.append(el('span', 'small', `Drop the sentence?${rewordNote(p)}`), button('Yes, drop', async () => {
          const err = await act('resolveClash', { proposalId: p.id, otherId: c.proposalId, action: 'drop' }, () => { Object.assign(p, revise(p, p.changes.filter((x) => x.oldText !== c.sentence), new Date().toISOString())); p.clashes = (p.clashes ?? []).filter((x) => x.proposalId !== c.proposalId); });
          if (err) cnote.textContent = err; else { say('Dropped the sentence · approvers asked again'); render(); }
        }, 'link'), button('Keep it', () => { dropConfirm.style.display = 'none'; }, 'link'));
        actions.append(
          button('Drop my sentence', () => { dropConfirm.style.display = ''; }),
          button('Keep mine', async () => { const err = await act('resolveClash', { proposalId: p.id, otherId: c.proposalId, action: 'keep' }, () => { c.kept = new Date().toISOString(); }); if (err) cnote.textContent = err; else { say('Kept yours · the other stops if second'); render(); } }, 'link'));
        box.append(actions, dropConfirm);
      }
    }
    box.append(cnote);
    return box;
  };

  // Approvals: who has, who has not, in two lines; the print link lives here, with the people it is for.
  const approvalsBlock = (): HTMLElement => {
    const box = el('div', 'rail-block');
    box.append(el('p', 'label', `Approvals · ${approved.length} of ${p.reviewers.length} · named by ${p.author}`));
    // Days since it was sent, and since the last reword when there was one; nothing on a closed or scheduled change.
    const sent = daysSince(p.createdAt); const reworded = p.revisedAt ? daysSince(p.revisedAt) : null;
    // One day count, the report's: days since first sent; a reword is named after it.
    const waitText = isOpen(p) && !p.scheduled ? `${sent === 0 ? 'waiting since today' : `waiting ${sent} day${sent === 1 ? '' : 's'}`}${reworded !== null ? ` · reworded ${reworded === 0 ? 'today' : `${reworded} day${reworded === 1 ? '' : 's'} ago`}` : ''}` : '';
    const canReplace = (isAuthor || data!.canEdit === true) && isOpen(p) && !p.scheduled;
    const asked = questions(p);
    for (const r of p.reviewers) {
      const a = p.approvals[r.accountId]; const o = p.objections?.[r.accountId];
      const pr = reviewProgress(p, r.accountId);
      const earlier = !o && a && a.revision !== p.revision;
      const state = o ? lozenge('Objected', 'blocked') : a?.revision === p.revision ? lozenge('Approved', 'decided') : earlier ? button('', () => { earlierFor = earlierFor === r.accountId ? null : r.accountId; render(); }, 'lozenge-button') : lozenge('Waiting', 'next');
      if (earlier) { state.append(lozenge('Earlier wording', 'warn')); state.title = 'Show the wording they approved'; state.setAttribute('aria-label', `Earlier wording · show what ${r.name} approved`); state.setAttribute('aria-expanded', String(earlierFor === r.accountId)); }
      const pill = !o && a?.revision !== p.revision && pr.reviewed ? el('span', 'count-pill', `${pr.reviewed} of ${pr.total}`) : null;
      const waitLine = !o && a?.revision !== p.revision ? waitText : '';
      // Questions read "open" until the proposer answers; an answered one says so instead of vanishing.
      const qs = asked.filter((q) => q.by.accountId === r.accountId); const openQ = qs.filter((q) => !q.answer).length;
      const qText = qs.length ? `${qs.length} question${qs.length === 1 ? '' : 's'} · ${openQ ? `${openQ} open` : 'answered'}` : '';
      const d = data!.standing?.[r.accountId];
      const sub = [o ? 'objected · notes on the sentences' : a?.revision === p.revision ? `${when(a.at)}${a.for ? ` · by ${a.name} for ${a.for}` : ''}${a.via === 'slack' ? ' · from Slack' : ''}${r.accountId === p.authorId ? ' · self-approved' : ''}` : [pr.wording ? `${pr.wording} suggestion${pr.wording === 1 ? '' : 's'}` : '', pr.no ? `${pr.no} not this` : '', waitLine].filter(Boolean).join(' · '), qText, d && a?.revision !== p.revision ? `delegated to ${d.name}${d.until ? ` · until ${longDate(d.until)}` : ''}` : ''].filter(Boolean).join(' · ');
      const head: (Node | string)[] = pill ? [el('span', 'key', r.name), ' ', state, pill] : [el('span', 'key', r.name), ' ', state];
      box.append(relatedRow(head, roleOf(r), sub || undefined));
      // The proposer swaps an approver who cannot answer; the other approvals stand.
      const own = r.accountId === me.accountId;
      if (canReplace && !o && a?.revision !== p.revision && (!own || isAuthor)) box.append(rowMore(r.name, peoplePicker(own ? 'Replace yourself' : `Replace ${r.name}`, 'Who takes their place', async (u) => {
        if (p.reviewers.some((x) => x.accountId === u.accountId) || u.accountId === p.authorId) { mnote.textContent = `${u.displayName} is already on this change.`; return; } const err = await act('replaceApprover', { proposalId: p.id, fromId: r.accountId, to: { accountId: u.accountId, name: u.displayName } }, () => { p.reviewers = p.reviewers.map((x) => (x.accountId === r.accountId ? { ...x, accountId: u.accountId, name: u.displayName } : x)); delete p.approvals[r.accountId]; if (p.verdicts) delete p.verdicts[r.accountId]; if (p.objections) delete p.objections[r.accountId]; refreshPageRow(); }); if (err) mnote.textContent = err; else { say(`${u.displayName} replaces ${r.name} as ${roleOf(r)} · told on the page · other approvals stand`); render(); } }, [...p.reviewers.map((x) => x.accountId), p.authorId])));
      // Unfolded: the sentences as they read when this approver signed, so "earlier wording" is a thing they can see.
      if (earlier && earlierFor === r.accountId) {
        const signed = wordingAt(p, a.revision);
        const fold = el('div', 'signed');
        fold.append(el('p', 'small', `Earlier wording · approved ${when(a.at)}`));
        if (!signed) fold.append(el('p', 'small', 'That wording was not kept.'));
        else signed.forEach((c, k) => {
          // Paired by the sentence each one replaces, not by position: a reword can add or drop sentences in between.
          const now = c.oldText ? p.changes.find((x) => x.oldText === c.oldText) : p.changes.find((x) => !x.oldText && x.after === c.after) ?? (p.changes[k] && !p.changes[k].oldText ? p.changes[k] : undefined); const q = el('q', 'picked-q');
          if (!now) { q.append(withMarks(c.newText || c.oldText || '', new Set(Array.from({ length: diffTokens(c.newText || c.oldText || '').length }, (_, n) => n)), 's')); fold.append(q, el('p', 'signed-now small', 'Dropped since')); return; }
          if (now && now.newText && c.newText && now.newText !== c.newText) {
            // Signed text with what went struck, then the sentence now with what came in marked.
            const d = readableDiff(c.newText, now.newText);
            q.append(withMarks(c.newText, d.removed, 's'));
            const line = el('p', 'signed-now small'); line.append(el('span', 'row-tag', 'Now'), withMarks(now.newText, d.added, 'mark'));
            fold.append(q, line);
          } else { q.textContent = c.newText || `(removed) ${c.oldText ?? ''}`; fold.append(q); }
        });
        box.append(fold);
      }
    }
    box.append(evidenceRow(p, isAuthor || Boolean(slot), isAuthor || data!.canEdit === true));
    return box;
  };

  // The change's facts come first; the approver's own block follows, so the whole is read before the decision is asked for.
  // For the proposer the Approvals list is what they open the change for, so it comes before a conflict.
  const approval = approvalBlock();
  out.push(changeBlock(true));
  if (approval) out.push(approval);
  const conflict = conflictBlock();
  if (isAuthor) { out.push(approvalsBlock()); if (conflict) out.push(conflict); }
  else { if (conflict) out.push(conflict); out.push(approvalsBlock()); }
  if (p.withdrawn || (p.stale && !p.merged && !queued)) return out; // nothing to publish yet
  const merge = el('div', 'rail-block');
  merge.append(el('p', 'label', p.merged ? 'Published' : 'Publish'));
  if (p.merged) {
    merge.append(el('p', undefined, `Version ${p.merged.version} · by ${p.merged.by}`));
    merge.append(oldDraftLine(p));
  } else if (p.scheduled && queued) {
    // The version it writes counts the queue ahead of it: each earlier publish moves the page one version on.
    merge.append(el('p', 'small', `Publishes as version ${page.version + (place?.position ?? 1)} on ${longDate(p.scheduled.at)}.`));
    const cancelConfirm = el('div', 'compose-actions'); cancelConfirm.style.display = 'none';
    // The proposer or a named approver cancels; anyone else reads who can.
    const cwhy = el('input', 'reason-input'); cwhy.placeholder = 'Why, in one line'; cwhy.maxLength = 300; cwhy.setAttribute('aria-label', 'Why cancel, in one line');
    const cyes = button('Yes, cancel', async () => { const reason = cwhy.value.trim(); if (!reason) { mnote.textContent = 'Say why, in one line.'; return; } const was = p.scheduled!.at; const err = await act('unschedule', { proposalId: p.id, reason }, () => { p.scheduled = null; p.cancelled = [...(p.cancelled ?? []), { at: new Date().toISOString(), by: me.displayName, byId: me.accountId, was, reason }]; }); if (err) mnote.textContent = err; else { say(`Publish cancelled · approvals stand · ${data!.canEdit === false ? 'someone who can edit the page publishes it' : 'press Publish when ready'} · reason kept`); render(); } }, 'link');
    cyes.disabled = true; cwhy.addEventListener('input', () => { cyes.disabled = !cwhy.value.trim(); });
    cancelConfirm.append(el('span', 'small', `Cancel the ${longDate(p.scheduled.at)} publish? Approvals stay.`), cwhy, cyes, button('Keep it', () => { cancelConfirm.style.display = 'none'; }, 'link'));
    if (isAuthor || slot) merge.append(button(`Cancel the ${longDate(p.scheduled.at)} publish`, () => { cancelConfirm.style.display = ''; }, 'link'), cancelConfirm);
    else merge.append(el('p', 'small muted', `${p.author.split(' ')[0]} or an approver can cancel it`));
  } else {
    const future = isFuture(p.effectiveDate);
    const stopped = p.scheduled?.error ? p.scheduled : null; // a stopped publish: Publish again, or cancel it
    // The proposer or a named approver sets the stopped publish aside; the approvals stand and the stop stays on the record.
    const cancelStopped = (): void => {
      if (!stopped || !(isAuthor || slot)) return;
      const cancelConfirm = el('div', 'compose-actions'); cancelConfirm.style.display = 'none';
      const cwhy = el('input', 'reason-input'); cwhy.placeholder = 'Why, in one line'; cwhy.maxLength = 300; cwhy.setAttribute('aria-label', 'Why cancel, in one line');
      const cyes = button('Yes, cancel', async () => { const reason = cwhy.value.trim(); if (!reason) { mnote.textContent = 'Say why, in one line.'; return; } const err = await act('unschedule', { proposalId: p.id, reason }, () => { p.scheduled = null; p.cancelled = [...(p.cancelled ?? []), { at: new Date().toISOString(), by: me.displayName, byId: me.accountId, was: stopped.at, reason }]; }); if (err) mnote.textContent = err; else { say('Stopped publish cancelled · approvals stand · reason kept'); render(); } }, 'link');
      cyes.disabled = true; cwhy.addEventListener('input', () => { cyes.disabled = !cwhy.value.trim(); });
      cancelConfirm.append(el('span', 'small', 'Cancel the stopped publish? Approvals stay.'), cwhy, cyes, button('Keep it', () => { cancelConfirm.style.display = 'none'; }, 'link'));
      merge.append(button('Cancel the stopped publish', () => { cancelConfirm.style.display = ''; }, 'link'), cancelConfirm);
    };
    // Stopped on the date over an objection or a missing approval: no Publish, but it can be set aside so review reopens.
    if (!ready) {
      if (!stopped || !(isAuthor || slot)) return out;
      cancelStopped(); merge.append(mnote); out.push(merge); return out;
    }
    // The viewer's page draft against the approved wording: any difference is named above Publish, never written over unseen.
    const drift = draftDrift(p.changes, demo() ? demoDraftChanges() : draftStatus?.sentences ?? []);
    const driftWarning = drift.length ? driftLine(drift) : serverDriftLines.get(p.id) ?? '';
    if (driftWarning) {
      const warn = el('div', 'drift-warn');
      warn.append(el('p', 'small warn-text', driftWarning));
      if (data!.canEdit !== false) warn.append(button('Propose your edits', () => { boardMode = { kind: 'propose' }; picked = null; draft = null; compose = null; render(); }, 'link'));
      merge.append(warn);
    }
    // The server lets only page editors publish, so anyone else reads who does it.
    if (data!.canEdit === false) { merge.append(el('p', 'small', 'Ready · someone who can edit the page publishes it')); out.push(merge); return out; }
    const b = button(future ? `Publish on ${longDate(p.effectiveDate)}` : `Publish as version ${p.baseVersion + 1}`, async () => {
      const result = await actResult('merge', { proposalId: p.id, tzOffsetMinutes: new Date().getTimezoneOffset(), publishApprovedWording: Boolean(driftWarning) }, () => {
        const at = new Date().toISOString();
        Object.assign(p, clearStopped(p, { at, by: me.displayName, byId: me.accountId }, future ? 'scheduled again' : 'published by hand')); // the server's own step
        if (future) p.scheduled = { at: p.effectiveDate as string, since: at, by: me.displayName, byId: me.accountId };
        else { p.scheduled = null; p.merged = { version: p.baseVersion + 1, at: new Date().toISOString(), by: me.displayName }; data!.page.version = p.baseVersion + 1; draftStatus = { stale: true, basedOnVersion: p.baseVersion, changes: draftStatus?.changes ?? 0, sentences: draftStatus?.sentences ?? [] }; }
      });
      if (result.drift) { serverDriftLines.set(p.id, result.error ?? ''); render(); return; } // the draft changed since the board read it: show the warning, the next press publishes
      if (result.error) { mnote.textContent = result.error; return; }
      if (result.draftDiscarded === true) discarded.add(p.id);
      const fresh = data!.proposals.find((x) => x.id === p.id) ?? p;
      say(fresh.merged ? `Published as version ${fresh.merged.version}` : `Publishes ${longDate(fresh.scheduled?.at ?? p.effectiveDate)} · approvals stand until then`); render();
    }, 'button primary');
    merge.append(b);
    cancelStopped();
  }
  merge.append(mnote);
  out.push(merge);
  return out;
}
const serverDriftLines = new Map<string, string>(); // proposal id → the server's warning when it stopped Publish over a differing draft
// After a merge the proposer's draft still holds the old wording; publishing it later would undo the merge.
function oldDraftLine(p: Proposal): HTMLElement {
  if (discarded.has(p.id)) return el('p', 'small ok', 'The old draft was discarded.');
  const stale = draftStatus?.stale === true;
  const line = el('p', stale ? 'small warn-text' : 'small');
  line.append(document.createTextNode(stale ? 'Old draft still open · discard it · ' : 'Discard the old draft · '));
  const a = outsideLink(`${siteUrl}/wiki/pages/resumedraft.action?draftId=${data!.page.id}`, 'Open the editor');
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
const composeKey = (): string => `policy-review:compose:${pageId}`;
type SavedCompose = Omit<Compose, 'tried' | 'ticks'> & { ticks: number[] };
function savedCompose(): SavedCompose | null { try { const raw = sessionStorage.getItem(composeKey()); return raw ? (JSON.parse(raw) as SavedCompose) : null; } catch { return null; } }
function saveCompose(): void { try { if (compose) sessionStorage.setItem(composeKey(), JSON.stringify({ ...compose, tried: undefined, ticks: [...compose.ticks] })); } catch { /* storage blocked: the form lives in memory only */ } }
function forgetCompose(): void { compose = null; try { sessionStorage.removeItem(composeKey()); } catch { /* nothing saved */ } }
function composeState(): Compose {
  if (!compose) {
    const saved = savedCompose();
    const total = draft?.changes.length ?? 0;
    compose = saved
      ? { ...saved, tried: new Set(), ticks: new Set(saved.ticks.filter((i) => i < total)), sendError: '' }
      // Step 3 starts from the page's usual approvers: the ones the last change on it named, minus the proposer.
      : { step: total && !fromDecision ? 2 : 1, reached: total && !fromDecision ? 2 : 1, tried: new Set(), ticks: new Set((draft?.changes ?? []).map((_, i) => i)), title: '', why: fromDecision ? `${fromDecision.issueKey}: “${fromDecision.text.replace(/^decided:\s*/i, '')}”` : '', effective: '', reviewers: [...(data!.usual ?? []), ...(data!.required ?? []).filter((q) => !(data!.usual ?? []).some((u) => u.accountId === q.accountId))].filter((r) => r.accountId !== data!.me.accountId).map((r) => ({ ...r })), extra: [], message: `A change to ${data!.page.title} needs your review.`, sendError: '' };
  }
  fromDecision = null;
  return compose;
}
// The ticked sentences clash with another open change: Send is "Send anyway".
const sendsOverClash = (s: Compose): boolean => clashesFor({ id: 'draft', changes: tickedChanges(s) }, data!.proposals.filter((x) => isOpen(x) && x.id !== s.adoptId)).length > 0;
const tickedChanges = (s: Compose): Change[] => (draft?.changes ?? []).filter((_, i) => s.ticks.has(i));
const ownAndOthers = (s: Compose): boolean => s.reviewers.length > 1 && s.reviewers.some((r) => r.accountId === data!.me.accountId);
// What a step still lacks, as the one line under Next; empty when the step is complete. The date is optional.
function stepMissing(s: Compose, step: number): string {
  if (step === 1) return s.ticks.size ? '' : 'Tick at least one change';
  if (step === 2) return s.title.trim() ? '' : 'Give it a title';
  if (step === 3) {
    const missing = requiredFor(s);
    if (missing.length) return `Required: ${andList(missing.map(roleOf))}`;
    if (!s.reviewers.length) return 'Add at least one approver';
    if (ownAndOthers(s)) return 'Approvers: only you, or only other people';
  }
  return '';
}
// Required approvers this change still leaves out; the proposer is never required on their own change.
const requiredFor = (s: Compose): Reviewer[] => (data!.required ?? []).filter((r) => r.accountId !== data!.me.accountId && !s.reviewers.some((x) => x.accountId === r.accountId));
const firstIncomplete = (s: Compose): number => [1, 2, 3].find((n) => stepMissing(s, n)) ?? 0;
// Where step 3's usual approvers came from, in the words the panel shows.
type UsualSource = 'page' | 'space' | 'site' | null;
const usualSourceLine = (from: UsualSource | undefined): string => (from === 'space' ? 'From this space' : from === 'site' ? 'Site default' : 'Usual approvers for this page');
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
const isOpenDraft = (p: Proposal): boolean => p.held && !p.merged && !p.withdrawn;
// An AI draft nobody wants: a page editor withdraws it, with a reason, since no person proposed it.
function withdrawDraft(p: Proposal): HTMLElement {
  const box = el('div', 'compose-actions withdraw-draft');
  const note = el('p', 'small');
  const why = el('input', 'reason-input'); why.placeholder = 'Why, in one line'; why.maxLength = 300; why.setAttribute('aria-label', 'Why withdraw the draft, in one line'); why.style.display = 'none';
  const yes = button('Yes, withdraw', async () => {
    const reason = why.value.trim(); if (!reason) { note.textContent = 'Say why, in one line.'; return; }
    const err = await act('withdraw', { proposalId: p.id, reason }, () => { p.withdrawn = { at: new Date().toISOString(), by: data!.me.displayName, byId: data!.me.accountId, reason }; });
    if (err) { note.textContent = err; return; }
    forgetCompose(); boardMode = { kind: 'read' }; say('Draft withdrawn · reason kept'); render();
  }, 'link'); yes.style.display = 'none'; yes.disabled = true;
  why.addEventListener('input', () => { yes.disabled = !why.value.trim(); });
  box.append(el('span', 'small muted', `AI draft from ${p.author}`), button('Withdraw this draft', () => { why.style.display = ''; yes.style.display = ''; why.focus(); }, 'link'), why, yes, note);
  return box;
}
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
  const held = s.adoptId ? data!.proposals.find((x) => x.id === s.adoptId && x.held && isOpenDraft(x)) : undefined;
  if (held && data!.canEdit === true) box.append(withdrawDraft(held));
  const goTo = (n: number): void => { s.step = n; s.reached = Math.max(s.reached, n); s.sendError = ''; render(); };
  const err = el('p', 'small error');
  // After one blocked Next, the line follows the fields as they change.
  const live = (): void => { if (s.tried.has(s.step)) err.textContent = stepMissing(s, s.step); };
  const wrap = (name: string, field: HTMLElement): HTMLLabelElement => { const l = el('label', undefined, name); l.append(field); return l; };
  const text = (value: string, placeholder: string, onInput: (v: string) => void): HTMLInputElement => { const i = el('input'); i.value = value; i.placeholder = placeholder; i.addEventListener('input', () => { onInput(i.value); live(); saveCompose(); }); return i; };
  const changesStep = (): HTMLElement[] => {
    if (draft!.changes.length) return [el('p', undefined, `${draft!.changes.length} unpublished change${draft!.changes.length === 1 ? '' : 's'} · marked on the page`)];
    return [el('p', undefined, draft!.error ?? 'No unpublished edits yet'), button('Edit the page', openEditor, 'button')];
  };
  const whyStep = (): HTMLElement[] => [wrap('Title', text(s.title, 'e.g. Raise the support fee', (v) => { s.title = v; })), wrap('Why', text(s.why, 'e.g. Support costs rose; invoices were late', (v) => { s.why = v; }))];
  const whenWhoStep = (): HTMLElement[] => {
    const effective = el('input'); effective.type = 'date'; effective.value = s.effective;
    const dateNote = el('p', 'small warn-text');
    const checkDate = (): void => { dateNote.textContent = s.effective && s.effective < new Date().toISOString().slice(0, 10) ? `${longDate(s.effective)} is past · it publishes as soon as everyone approves` : ''; };
    effective.addEventListener('input', () => { s.effective = effective.value; checkDate(); saveCompose(); }); checkDate();
    const dateField = el('div', 'who-reviews'); dateField.append(effective, dateNote);
    const chosen = el('div', 'reviewers');
    const usualNote = el('p', 'small muted');
    const usual = (data!.usual ?? []).filter((r) => r.accountId !== data!.me.accountId);
    const drawChosen = (): void => { usualNote.textContent = usual.length && usual.every((u) => s.reviewers.some((r) => r.accountId === u.accountId)) ? `${usualSourceLine(data!.usualFrom)} · change them here` : ''; saveCompose(); chosen.replaceChildren(); for (const r of s.reviewers) { const chip = el('span', 'chip'); const role = el('input', 'role'); role.value = r.role; role.placeholder = 'Approves as (Legal, HR, CFO)'; role.addEventListener('input', () => { r.role = role.value; saveCompose(); }); const isRequired = (data!.required ?? []).some((q) => q.accountId === r.accountId); chip.append(document.createTextNode(`${r.name} · `), role, isRequired ? el('span', 'small muted', 'Required for this space') : button('×', () => { s.reviewers.splice(s.reviewers.indexOf(r), 1); drawChosen(); live(); }, 'link')); chosen.append(chip); } if (!s.reviewers.length) chosen.append(el('span', 'small', 'No reviewers yet')); };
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
    const who = el('div', 'who-reviews');
    who.append(usualNote, chosen, search, results, el('p', 'small muted', 'Sending saves these as this page’s usual'));
    const message = el('textarea'); message.rows = 2; message.value = s.message; message.addEventListener('input', () => { s.message = message.value; saveCompose(); });
    // Who else hears about the merge: Jira issues by key, people by name. Issues already on the page are covered and stay.
    const hearChips = el('div', 'reviewers');
    const drawHear = (): void => {
      saveCompose(); hearChips.replaceChildren();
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
    return [wrap('Effective from', dateField), wrap('Approvers', who), wrap('Also notify', hear), wrap('Message to approvers', message)];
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
    const pastDate = s.effective && s.effective < new Date().toISOString().slice(0, 10);
    out.push(el('p', undefined, `${changeCount(n)} · ${s.effective ? `effective ${longDate(s.effective)}` : 'publishes on approval'}`));
    if (s.why.trim()) out.push(el('p', 'small', `Why · ${s.why.trim()}`));
    if (pastDate) out.push(el('p', 'small warn-text', `${longDate(s.effective)} is past · it publishes as soon as everyone approves`));
    out.push(el('p', undefined, s.reviewers.length ? `Approvers: ${s.reviewers.map(reviewerLine).join(', ')}` : 'No approvers yet'));
    if (told.length) out.push(el('p', 'small', `Also notified: ${told.join(', ')}`));
    const comment = el('blockquote', 'comment-preview');
    if (s.reviewers.length) {
      // The comment the server posts: each approver mentioned with the money line, then the proposer's words if typed.
      const head = headline('proposed', { changes: tickedChanges(s), reviewers: s.reviewers, approvals: {}, objections: {}, revision: 1, effectiveDate: s.effective || null });
      comment.append(el('p', undefined, `${s.reviewers.map((r) => `@${r.name}`).join(' ')} ${head}`));
      if (s.message.trim()) comment.append(el('p', undefined, s.message.trim()));
      const users = s.extra.filter((x) => x.type === 'user');
      if (users.length) comment.append(el('p', undefined, `Also notified: ${users.map((u) => `@${u.name}`).join(' ')}`));
      const last = el('p', undefined, `“${title}” · ${changeCount(n)}${s.why.trim() ? ` · Why: ${s.why.trim()}` : ''}`);
      if (data!.board) last.append(document.createTextNode(' · '), outsideLink(data!.board, 'board link'));
      comment.append(last);
    } else comment.append(el('p', 'small', 'No approvers yet · nobody is notified'));
    const more = el('details', 'comment-details'); more.append(el('summary', 'small', 'Comment approvers will get'), comment);
    out.push(more);
    const rule = ownAndOthers(s);
    const missing: [string, string, number][] = [];
    if (!(n > 0)) missing.push(['a change', 'Tick a change', 1]);
    if (!title) missing.push(['a title', 'Add a title', 2]);
    if (!s.reviewers.length) missing.push(['an approver', 'Add an approver', 3]);
    else if (rule) missing.push(['you or the others, not both', 'Fix the approvers', 3]);
    // Said before Send, not after: a sentence another open change also edits, and an approver with no role.
    const liveChanges = data!.proposals.filter((x) => isOpen(x) && x.id !== s.adoptId);
    const clashes = clashesFor({ id: 'draft', changes: tickedChanges(s) }, liveChanges);
    for (const c of clashes) out.push(el('p', 'small warn-text', `Conflict · “${c.title}” also changes “${c.sentence}” · whichever publishes second stops`));
    for (const r of s.reviewers.filter((x) => !x.role.trim())) { const line = el('p', 'small warn-text'); line.append(document.createTextNode(`No role for ${r.name} · approves as themselves · `), button('Add a role', () => goTo(3), 'link')); out.push(line); }
    if (missing.length) {
      const list = el('ul', 'checklist');
      for (const [what, fix, step] of missing) { const li = el('li', 'amber'); li.append(el('span', 'mark', '!'), document.createTextNode(`${what} · `), button(fix, () => goTo(step), 'link')); list.append(li); }
      out.push(list, el('p', 'closing amber-text', `Still needs: ${missing.map(([w]) => w).join(', ')}`));
    } else out.push(clashes.length ? el('p', 'closing amber-text', 'Send anyway?') : el('p', 'closing ok', 'Ready to send'));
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
    const sentLine = `Sent to ${andList(payload.reviewers.map(roleOf))}`;
    if (demo()) { const id = s.adoptId ?? `1-${data!.proposals.length + 3}`; const fresh = { id, pageId: '1', baseVersion: page.version, author: data!.me.displayName, authorId: data!.me.accountId, revision: 1, approvals: {}, held: false, createdAt: new Date().toISOString(), merged: null, scheduled: null, ...payload, ...((data!.required ?? []).length ? { required: data!.required!.filter((r) => r.accountId !== data!.me.accountId) } : {}) }; data!.proposals = withClashes(s.adoptId ? data!.proposals.map((x) => (x.id === id ? fresh : x)) : [...data!.proposals, fresh], id); data!.usual = payload.reviewers.map((r) => ({ ...r })); data!.usualFrom = 'page'; boardMode = { kind: 'proposal', id }; draft = null; forgetCompose(); say(`${sentLine} · they are told on the page`); refreshPageRow(); render(); return; }
    const result = (await invoke('propose', { pageId, ...payload })) as { error?: string; notified?: boolean; proposal?: Proposal };
    if (result.error) { s.sendError = result.error; err.textContent = result.error; return; }
    draft = null; forgetCompose(); await reload();
    boardMode = result.proposal ? { kind: 'proposal', id: result.proposal.id } : { kind: 'read' };
    say(result.notified ? `${sentLine} · they are told on the page` : `${sentLine} · not notified, tell them yourself`);
    render();
    if (!result.notified) panel.prepend(el('p', 'error', 'Sent · approvers not notified · tell them yourself'));
  };
  const actions = el('div', 'steps-actions');
  actions.append(button('Cancel', () => { boardMode = { kind: 'read' }; draft = null; forgetCompose(); render(); }, 'link'));
  const nav = el('div', 'steps-nav');
  if (s.step > 1) nav.append(button('Back', () => goTo(s.step - 1), 'button'));
  if (s.step < STEPS.length) nav.append(button('Next', () => { const m = stepMissing(s, s.step); if (m) { s.tried.add(s.step); err.textContent = m; return; } goTo(s.step + 1); }, 'button primary'));
  else nav.append(button(sendsOverClash(s) ? 'Send anyway' : 'Send for approval', () => void send(), 'button primary'));
  actions.append(nav);
  err.textContent = s.sendError || (s.tried.has(s.step) ? stepMissing(s, s.step) : '');
  box.append(actions, err);
  return [box];
}
// Back from the editor: the board re-reads the draft and the side facts when its tab is seen again, no reload needed.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || surface !== 'board' || !data || demo()) return;
  if (boardMode.kind === 'propose') { draft = null; void loadDraft(); } else void loadSideFacts().then(render);
});
// Esc closes a sentence form; focus goes back to that sentence's first button, not to whatever now sits where the form was.
function closeSentenceForm(): void {
  const at = openForm?.index;
  openForm = null; render();
  const back = at === undefined ? null : document.querySelector<HTMLElement>(`#change-${at} .verdict-actions button, #change-${at} button`);
  if (back) back.focus({ preventScroll: true });
}
// Keys on the board while a change is open: j k move between sentences, y n s act on the one in focus, Esc closes a form.
document.addEventListener('keydown', (e) => {
  if (surface !== 'board' || boardMode.kind !== 'proposal' || !data || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target as HTMLElement | null;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) { if (e.key === 'Escape') { if (openForm) closeSentenceForm(); else render(); } return; }
  const p = data.proposals.find((x) => x.id === (boardMode as { id: string }).id);
  if (!p || !p.changes.length) return;
  const n = p.changes.length;
  const goto = (i: number): void => { focusAt = ((i % n) + n) % n; render(); document.getElementById(`change-${focusAt}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  if (e.key === 'j') goto(focusAt + 1);
  else if (e.key === 'k') goto(focusAt - 1);
  else if (e.key === 'Escape' && openForm) closeSentenceForm();
  else if (['y', 'n', 's'].includes(e.key) && !document.querySelector(`#change-${focusAt} .verdict-actions`)) { say(`Sentence ${focusAt + 1} already answered · press Change to redo`); render(); }
  else if (e.key === 'y') (document.querySelector(`#change-${focusAt} .verdict-ok`) as HTMLButtonElement | null)?.click();
  else if (e.key === 'n') { openForm = { index: focusAt, kind: 'no' }; render(); }
  else if (e.key === 's') { openForm = { index: focusAt, kind: 'wording' }; render(); }
  else return;
  e.preventDefault();
});
// The bar over the page: what page and version, the changes under review as chips (one row), and on Current only,
// the way in for a proposer: their unpublished edits, or the editor. An approver never sees a propose control.
// The viewer is on Must read and has not read the version in force.
const meToRead = (): boolean => effectiveAudience(data!.audience ?? [], data!.audienceGroups ?? []).some((p) => p.accountId === data!.me.accountId) && (data!.acks ?? {})[data!.me.accountId]?.version !== data!.page.version;
// The same rule as the approver card: a slot that is still pending, and never the proposer's own multi-approver change.
const waitsOnViewer = (p: Proposal): boolean => {
  const me = data!.me.accountId, slot = reviewerFor(p, me);
  if (!slot || p.scheduled || (p.authorId === me && p.reviewers.length > 1)) return false;
  return reviewState(p).pending.some((r) => r.accountId === slot.reviewer.accountId);
};
// A reader cannot edit the page: the page, its record and their read. A change waiting on their approval keeps its tab.
const isReader = (): boolean => data?.canEdit === false;
const editsAnyPage = (): boolean => pagesList.some((r) => r.canEdit !== false); // each row's own edit right
// The change a page opens on: the first open one; for a reader, only one that waits on their approval.
const firstOpenFor = (): Proposal | undefined => data?.proposals.find((p) => isOpen(p) && (!isReader() || waitsOnViewer(p)));
function topBar(): HTMLElement {
  const page = data!.page;
  const bar = el('div', 'topbar');
  const chips = el('div', 'modes');
  const viewing = boardMode.kind === 'proposal' ? boardMode.id : '';
  const reader = isReader();
  chips.append(button('Current', () => { boardMode = { kind: 'read' }; render(); }, `tab${boardMode.kind === 'read' ? ' on' : ''}`));
  const short = (t: string): string => (t.length > 28 ? `${t.slice(0, 26)}…` : t);
  const stateWord = (p: Proposal): string => p.scheduled ? `live from ${longDate(p.scheduled.at)}` : reviewState(p).ready ? 'ready to publish' : waitsOnViewer(p) ? 'waiting on you' : `waiting on ${andList(reviewState(p).pending.map(roleOf))}`;
  // The tab names the change; its state is the tooltip, except "waiting on you", which is the approver's cue.
  const tabFor = (p: Proposal, state: string): HTMLButtonElement => {
    const tab = button(waitsOnViewer(p) ? `${short(p.title)} · waiting on you` : short(p.title), () => { boardMode = { kind: 'proposal', id: p.id }; picked = null; focusAt = 0; openForm = null; render(); }, `tab${viewing === p.id ? ' on' : ''}${waitsOnViewer(p) ? ' mine' : ''}`);
    tab.title = `“${p.title}” · ${state}`;
    return tab;
  };
  const live = data!.proposals.filter((x) => isOpen(x) && (!reader || waitsOnViewer(x) || x.id === viewing));
  const drafts = reader ? [] : data!.proposals.filter(isOpenDraft);
  const past = reader ? [] : data!.proposals.filter((x) => x.merged || x.withdrawn);
  // One change as a tab, the viewer's own wait first; the rest fold under one "N more" tab so the row stays one line.
  const ordered = [...live].sort((a, b) => Number(waitsOnViewer(b)) - Number(waitsOnViewer(a)));
  const shown = ordered.slice(0, 1), folded = ordered.slice(1);
  if (folded.some((p) => p.id === viewing)) shown.push(...folded.splice(folded.findIndex((p) => p.id === viewing), 1));
  for (const p of shown) chips.append(tabFor(p, stateWord(p)));
  if (folded.length) {
    const more = el('details', 'more-changes');
    more.append(el('summary', 'tab', `${folded.length} more change${folded.length === 1 ? '' : 's'}`));
    for (const p of folded) more.append(tabFor(p, stateWord(p)));
    chips.append(more);
  }
  // AI drafts sit under the tabs as one quiet line each, not as tabs beside the real changes.
  const quiet = boardMode.kind === 'read' && carryOverDue(); // page with no approval on record: the next step leads
  const draftLine = drafts.length ? el(quiet ? 'details' : 'div', 'drafts-line') : null;
  if (draftLine && quiet) draftLine.append(el('summary', 'link', `${drafts.length} AI draft${drafts.length === 1 ? '' : 's'}`));
  for (const p of drafts) { const b = button('', () => adoptDraft(p), 'tab draft'); b.append(lozenge('AI draft', 'neutral'), document.createTextNode(` “${short(p.title)}” from ${p.author} · pick approvers`)); draftLine!.append(b); }
  if (past.length) {
    const fold = el('details', 'past'); if (past.some((p) => p.id === viewing)) fold.open = true;
    const sum = el('summary'); sum.append(document.createTextNode('Past'), el('span', 'count', String(past.length))); fold.append(sum);
    for (const p of past) fold.append(tabFor(p, p.merged ? `published as version ${p.merged.version}` : 'withdrawn'));
    // The page load carries the newest past changes; the rest come from history when asked for.
    const older = (data!.pastCount ?? past.length) - past.length;
    if (older > 0) fold.append(button(`Show ${older} older`, async () => { const at = pageId; const all = await allChangesOf(at, data!); if (pageId !== at || !data) return; data.proposals = all.proposals; data.receipts = all.receipts; data.pastCount = data.proposals.filter((x) => x.merged || x.withdrawn).length; render(); }, 'link'));
    chips.append(fold);
  }
  if (!reader) chips.append(button('Page settings', () => { boardMode = { kind: 'settings' }; picked = null; render(); }, `tab settings-tab${boardMode.kind === 'settings' ? ' on' : ''}`));
  if (chips.children.length > 1 || boardMode.kind === 'settings') bar.append(chips); // Current alone is no choice, except as the way back from settings
  if (draftLine) bar.append(draftLine);
  if (boardMode.kind === 'read') {
    const right = el('div', 'topbar-right');
    if (meToRead()) right.append(el('p', mustReadOverdue() ? 'small warn-text' : 'small muted', mustReadLine(page.version))); // the viewer's own lateness, amber
    const edits = demo() ? demoDraftChanges().length : draftStatus?.changes ?? 0;
    if (edits && data!.canEdit !== false) right.append(el('span', 'small muted edits-why', 'You have unpublished edits on this page'), button(savedCompose() ? `Continue your change · ${changeCount(edits)}` : `Propose your edits · ${changeCount(edits)}`, () => { boardMode = { kind: 'propose' }; picked = null; draft = null; compose = null; render(); if (window.innerWidth <= 900) setTimeout(() => document.querySelector('.rail-block.steps')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }, quiet ? 'link' : meToRead() ? 'button' : 'button primary')); // one primary: an owed read leads; drafts lead once it is done
    else if (data!.canEdit !== false) right.append(button('Propose a change', openEditor, quiet ? 'link' : meToRead() ? 'button' : 'button primary')); // one primary: an owed read leads
    bar.append(right);
  }
  return bar;
}
// Every open change across pages still waiting on someone, longest wait first; a row opens the change.
// The report has inputs: mine only, a nudge per row, the publish calendar, and a CSV of what is on screen.
// One nudge from a row: the pending approvers are mentioned on the page; once a day per change.
function remindCell(r: { pageId: string; proposalId: string; remindedAt?: string | null; remindedCommentId?: string | null; reminderFailedAt?: string | null }, names: string[]): HTMLElement { const td = el('td'); td.append(remindControl(r, names)); return td; }
// "reminded 27 Nov" as a link to the comment the chase posted, so it can be checked on the page the same day.
function remindedLabel(r: { pageId: string; remindedAt?: string | null; remindedCommentId?: string | null }, words: string): HTMLElement {
  const s = el('span', 'small muted');
  if (!r.remindedCommentId) { s.append(`${words} ${when(r.remindedAt!)} (comment not recorded)`); return s; }
  s.append(wikiLink(`/wiki/pages/viewpage.action?pageId=${r.pageId}&focusedCommentId=${r.remindedCommentId}`, `${words} ${when(r.remindedAt!)}`)); return s;
}
function remindControl(r: { pageId: string; proposalId: string; remindedAt?: string | null; remindedCommentId?: string | null; reminderFailedAt?: string | null }, names: string[]): HTMLElement {
  const td = el('span', 'remind');
  if (r.reminderFailedAt && (!r.remindedAt || r.reminderFailedAt > r.remindedAt)) td.append(el('span', 'small error', `last chase failed ${when(r.reminderFailedAt)} · `));
  const today = r.remindedAt && Date.now() - Date.parse(r.remindedAt) < 86400000;
  // The last chase is always named, so a row never looks silent when it was chased, or chased when it was not.
  // The chase links to the comment it posted, so "last reminded" can be checked on the page.
  if (r.remindedAt && !today) { const s = remindedLabel(r, 'last reminded'); s.append(' · '); td.append(s); }
  td.append(today ? remindedLabel(r, 'reminded') : button('Remind', async () => {
    if (demo()) { const at = new Date().toISOString(); for (const x of [...report, ...sent]) if (x.proposalId === r.proposalId) { x.remindedAt = at; x.remindedCommentId = 'demo'; } say(`Reminded ${andList(names) || 'the approvers'} · on the page`); render(); return; }
    const res = (await invoke('remind', { pageId: r.pageId, proposalId: r.proposalId })) as { error?: string; reminded?: string[]; proposal?: { remindedCommentId?: string | null } };
    if (res.error) { td.querySelector('.remind-error')?.remove(); td.prepend(el('span', 'small error remind-error', `${res.error} `)); return; } // the button stays for another try
    const at = new Date().toISOString(); for (const x of [...report, ...sent]) if (x.proposalId === r.proposalId) { x.remindedAt = at; x.remindedCommentId = res.proposal?.remindedCommentId ?? null; }
    say(`Reminded ${andList(res.reminded ?? [])} · on the page`); render();
  }, 'link'));
  return td;
}
// Remind is the proposer's, an approver's or a page editor's, as the server allows; never on a row waiting on the viewer.
// The viewer's own changes in neither table (ready to publish, publish stopped): the next press is theirs.
const yoursOnlyRows = (): SentRow[] => sent.filter((x) => !x.publishesAt && !report.some((r) => r.proposalId === x.proposalId));
const openChangesCount = (): number => report.length + yoursOnlyRows().length; // the nav row and the report title
const canRemind = (r: ReportRow): boolean => !waitsOnMe(r) && (r.authorId === data?.me.accountId || (demo() ? data?.canEdit !== false : pagesList.find((x) => x.pageId === r.pageId)?.canEdit === true));
function reportView(): HTMLElement {
  const wrap = el('div', 'doc-wrap report-view');
  const done = doneLine(); if (done) wrap.append(done);
  const byAmount = (a: ReportRow, b: ReportRow): number => (b.amount?.delta ?? -1) - (a.amount?.delta ?? -1) || b.days - a.days;
  const shown = (reportMine ? report.filter(waitsOnMe) : [...report]).sort(reportSort === 'amount' ? byAmount : (a, b) => b.days - a.days);
  // No "Sent by you" table: each of the viewer's own changes is a row here (waiting) or in Publishes soon (scheduled).
  // What only that table held is kept: the can't-publish reason on the row, own changes in neither table (ready to
  // publish, publish stopped) as rows that wait on the viewer, and, under Waiting on you, one line per own change
  // that waits on others, since those rows are filtered out.
  const me = data?.me.accountId ?? '';
  const sentRow = new Map(sent.map((x) => [x.proposalId, x]));
  const yoursOnly = yoursOnlyRows();
  const yoursHidden = reportMine ? report.filter((r) => r.authorId === me && !waitsOnMe(r)) : [];
  const registerFirst = boardMode.kind === 'report' && boardMode.register === true && editsAnyPage();
  if (registerFirst) wrap.prepend(el('h1', 'title', 'Audit register'), registerBlock(), el('h2', undefined, `All open changes · ${openChangesCount()}`)); // Audit: the register leads
  else wrap.prepend(el('h1', 'title', `All open changes · ${openChangesCount()}`)); // the nav row's words and count
  if (reportMine) wrap.append(el('p', 'small muted report-filter', `Showing the ${shown.length + yoursOnly.length} waiting on you`));
  const controls = el('div', 'compose-actions report-controls');
  const mineCount = report.filter(waitsOnMe).length + yoursOnly.length;
  if (reportMine || mineCount) controls.append(button(reportMine ? `Show everyone · ${report.length + yoursOnly.length}` : `Show mine · ${mineCount}`, () => { reportMine = !reportMine; render(); }, 'link')); // nothing of yours: no toggle
  controls.append(button('Download this list', () => {
    const rows = shown.map((r) => ['waiting', r.pageTitle, '', r.proposalId, '', r.title, '', '', '', r.author, '', '', '', '', r.pending.map((x) => `${x.name} (${x.role}, ${x.accountId ?? ''})`).join('; '), '', '', r.since, r.late ? `late · ${r.days} days` : `${r.days} days`, '', '', r.amount?.text ?? r.what ?? '']);
    for (const x of yoursOnly) rows.push(['waiting', x.pageTitle, '', x.proposalId, '', x.title, '', '', '', data!.me.displayName, '', '', '', '', `${data!.me.displayName} (proposer, ${data!.me.accountId})`, '', '', x.sentAt ?? x.since, x.state, '', '', '']);
    for (const c of calendar) rows.push(['publishes', c.pageTitle, '', c.proposalId, '', c.title, '', '', '', c.author, '', '', '', c.at, '', '', '', '', 'scheduled', '', '', '']);
    saveCsv('waiting-on-someone.csv', rows, [...REGISTER_HEAD, 'amount']);
  }, 'link'));
  // Who new changes start with lives on a page's Current view; one click there from the report.
  if (pagesList.length) controls.append(button('Usual approvers ›', async () => { if (!data || data.page.id !== pageId) await reload(); boardMode = { kind: 'settings' }; picked = null; render(); setTimeout(() => document.querySelector('.rail-block.usual')?.scrollIntoView({ block: 'center' }), 50); }, 'link usual-link'));
  wrap.append(controls);
  const open = (r: { pageId: string; proposalId: string }) => async (e: Event): Promise<void> => { e.preventDefault(); pageId = r.pageId; picked = null; await reload(); boardMode = { kind: 'proposal', id: r.proposalId }; render(); };
  if (!shown.length && !yoursOnly.length) wrap.append(el('p', 'small', reportMine ? 'Nothing is waiting on you.' : 'Nothing is waiting.'));
  else {
    const table = el('table', 'report waiting');
    const head = el('tr');
    // Amount and Days sort the rows; the one in use is marked.
    const sortBy = (label: string, key: 'days' | 'amount'): HTMLElement => { const th = el('th', reportSort === key ? 'sorted' : undefined); th.append(button(`${label}${reportSort === key ? ' ↓' : ''}`, () => { reportSort = key; render(); }, 'th-sort')); return th; };
    head.append(el('th', undefined, 'Page'), el('th', undefined, 'Change'), el('th', undefined, 'Waiting on'), sortBy('Amount', 'amount'), sortBy('Days', 'days'), el('th', undefined, ''));
    table.append(head);
    for (const r of shown) {
      const tr = el('tr', r.late ? 'late-row' : undefined);
      tr.append(el('td', undefined, r.pageTitle));
      const mineRow = r.authorId === me;
      const td = el('td'); const link = el('a', undefined, `“${r.title}” · ${mineRow ? 'yours' : r.author}`); link.href = '#'; link.addEventListener('click', open(r)); td.append(link); tr.append(td);
      const on = el('td', undefined, `${r.pending.map((x) => x.role ? `${x.role} (${x.name})` : x.name).join(', ')}${r.objectedBy?.length ? ` · objection from ${andList(r.objectedBy)}` : ''}`);
      const stuck = sentRow.get(r.proposalId)?.stuck;
      if (stuck) on.append(document.createTextNode(' '), lozenge('Can’t publish', 'blocked'), el('span', 'small', ` ${stuck}`));
      tr.append(on);
      tr.append(el('td', 'amount', r.amount?.text ?? r.what ?? '')); // the largest move; with no amount, what moved
      const days = el('td', 'days', String(r.days)); days.append(el('span', 'unit', ' days')); if (r.late) days.append(el('span', 'late', 'late')); tr.append(days);
      // One nudge from the row: the pending approvers are mentioned on the page; once a day.
      tr.append(canRemind(r) ? remindCell(r, r.pending.map((x) => x.name)) : el('td'));
      table.append(tr);
    }
    // The viewer's own changes that wait on nobody else: the next press is theirs.
    for (const x of yoursOnly) {
      const tr = el('tr');
      tr.append(el('td', undefined, x.pageTitle));
      const td = el('td'); const link = el('a', undefined, `“${x.title}” · yours`); link.href = '#'; link.addEventListener('click', open(x)); td.append(link); tr.append(td);
      const on = el('td', undefined, `you · ${x.state}`);
      if (x.stuck) on.append(document.createTextNode(' '), lozenge('Can’t publish', 'blocked'), el('span', 'small', ` ${x.stuck}`));
      tr.append(on, el('td', 'amount', ''));
      const days = el('td', 'days', String(daysSince(x.sentAt ?? x.since))); days.append(el('span', 'unit', ' days')); tr.append(days, el('td'));
      table.append(tr);
    }
    wrap.append(table, el('p', 'small', 'Days since first sent · late after seven · reminded weekly'));
  }
  // Waiting on you leaves out the viewer's own changes that wait on others; each is one line here, with its nudge.
  if (yoursHidden.length) {
    wrap.append(el('h2', undefined, `Your changes · ${yoursHidden.length}`));
    const table = el('table', 'report yours-elsewhere');
    const head = el('tr'); for (const h of ['Page', 'Change', 'Waiting on', '']) head.append(el('th', undefined, h)); table.append(head);
    for (const r of yoursHidden) {
      const tr = el('tr');
      const td = el('td'); const link = el('a', undefined, `“${r.title}”`); link.href = '#'; link.addEventListener('click', open(r)); td.append(link);
      const on = el('td', undefined, r.pending.map((x) => x.role || x.name).join(', '));
      const stuck = sentRow.get(r.proposalId)?.stuck;
      if (stuck) on.append(document.createTextNode(' '), lozenge('Can’t publish', 'blocked'), el('span', 'small', ` ${stuck}`));
      tr.append(el('td', undefined, r.pageTitle), td, on, canRemind(r) ? remindCell(r, r.pending.map((x) => x.name)) : el('td'));
      table.append(tr);
    }
    wrap.append(table);
  }
  // Must read as of each due date, on screen: who read on time, who had not, frozen when the date passed.
  const due = isReader() ? [] : dueDateResults(dueItems); // other people's reads: never a reader's
  if (due.length) {
    wrap.append(el('h2', undefined, `Must read at each due date · ${due.length}`));
    const table = el('table', 'report due-results');
    const head = el('tr'); for (const h of ['Page', 'Due', 'On time', 'Not read by then']) head.append(el('th', undefined, h)); table.append(head);
    for (const d of due) {
      const tr = el('tr');
      const onTime = el('td', undefined, `${d.onTime} of ${d.total}`); onTime.append(el('span', 'unit', ' on time')); // the header is hidden on a phone
      tr.append(el('td', undefined, d.pageTitle), el('td', undefined, `${longDate(d.dueDate)} · version ${d.version}`), onTime);
      const groupsNote = d.groups.length ? ` · ${d.groups.map((g) => (g.read ? `${g.name} had ${g.count}` : `${g.name} not read`)).join(', ')}` : '';
      const more = d.notReadCount - d.notRead.length;
      tr.append(el('td', undefined, `${d.notRead.length ? `${d.notRead.join(', ')}${more > 0 ? ` and ${more} more` : ''}` : 'nobody'}${groupsNote}`));
      table.append(tr);
    }
    wrap.append(table);
  }
  // Approved changes waiting for their date: what publishes when, across every page.
  wrap.append(el('h2', undefined, `Publishes soon · ${calendar.length}`));
  if (!calendar.length) wrap.append(el('p', 'small', 'Nothing is scheduled.'));
  else {
    const table = el('table', 'report');
    const head = el('tr'); for (const h of ['Page', 'Change', 'Publishes']) head.append(el('th', undefined, h)); table.append(head);
    for (const c of calendar) {
      const tr = el('tr');
      tr.append(el('td', undefined, c.pageTitle));
      const td = el('td'); const link = el('a', undefined, `“${c.title}” · ${c.author}`); link.href = '#'; link.addEventListener('click', open(c)); td.append(link); tr.append(td);
      tr.append(el('td', undefined, longDate(c.at)));
      table.append(tr);
    }
    wrap.append(table);
  }
  if (!registerFirst && editsAnyPage()) wrap.append(el('h2', undefined, 'Audit register'), registerBlock());
  return wrap;
}
// A name search that lands on one person: used to delegate an approval and to replace an approver.
function peoplePicker(label: string, placeholder: string, onPick: (u: { accountId: string; displayName: string }) => void, exclude: string[] = []): HTMLElement {
  const box = el('div', 'picker');
  const search = el('input'); search.placeholder = placeholder; search.style.display = 'none';
  const results = el('div', 'results');
  const toggle = button(label, () => { search.style.display = search.style.display === 'none' ? '' : 'none'; results.replaceChildren(); if (search.style.display === '') search.focus(); }, 'link');
  search.addEventListener('input', async () => {
    const q = search.value.trim(); results.replaceChildren(); if (q.length < 2) return;
    const seq = ++searchSeq;
    const found = demo() ? [...REVIEWERS, { name: 'Farah Lim', accountId: 'farah', role: '' }].filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => ({ accountId: r.accountId, displayName: r.name })) : ((await invoke('users', { query: q })) as { users: { accountId: string; displayName: string }[] }).users;
    if (seq !== searchSeq) return; results.replaceChildren();
    const offered = found.filter((u) => !exclude.includes(u.accountId)); // people the pick would refuse are not offered
    for (const u of offered) results.append(button(u.displayName, () => { onPick(u); search.value = ''; results.replaceChildren(); }, 'link'));
    if (!offered.length) results.append(el('span', 'small', 'Nobody found by that name'));
  });
  box.append(toggle, search, results);
  return box;
}
// The editor, in a new tab; the board re-reads the draft when this tab is seen again.
const openEditor = (): void => { if (demo() || !data) return; const id = data.page.id; void (async () => { const b = (bridge ??= (await import('@forge/bridge')) as unknown as Bridge); await b.router.open(`${siteUrl}/wiki/pages/resumedraft.action?draftId=${id}`); })(); };
// The popup's Must read line: the due date first and short, so the frame never cuts it.
const popupMustReadLine = (): string => (!data?.review ? 'Must read' : mustReadOverdue() ? `Read overdue since ${shortDate(data.review.dueDate)}` : `Read by ${shortDate(data.review.dueDate)}`);
// Revert: a reverse proposal back to the wording before this version, sent to the page's usual approvers with a reason.
// Outside approvals: who approved this wording through a one-time link, and, for the proposer or an editor, a way to
// ask someone without a Confluence login. The link is shown to copy and send; the app sends nothing itself.
interface OutsideStamp { name: string; email: string; at: string; revision: number; sha256: string; sentBy: string; emailRemoved?: { at: string; by: string } }
// The next sentence to read: focus ring on it and scrolled into view.
function showSentence(index: number): void {
  focusAt = Math.max(0, index); render();
  document.getElementById(`change-${focusAt}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
// A row's rarer action (Replace) behind one "⋯", so the approver list reads as names and states.
function rowMore(name: string, inner: HTMLElement): HTMLElement {
  const more = el('details', 'row-more');
  const summary = el('summary', 'link', '⋯'); summary.setAttribute('aria-label', `More for ${name}`);
  more.append(summary, inner);
  return more;
}
// The evidence under Approvals, in one row: each approver's signed copy, asking someone outside, the chain check.
function evidenceRow(p: Proposal, canSign: boolean, canAsk: boolean): HTMLElement {
  const row = el('div', 'evidence-row small');
  const signers = p.reviewers.filter((r) => p.approvals[r.accountId]);
  if (canSign && signers.length) {
    const copies = el('details', 'signed-copies');
    copies.append(el('summary', 'link', 'Signed copies'), ...signers.map((r) => button(r.name, () => void downloadSigned(p, r), 'link signed-copy')));
    row.append(copies);
  }
  row.append(outsideApprovals(p, canAsk));
  const chain = chainEvidence(); if (chain) row.append(chain);
  return row;
}
function outsideApprovals(p: Proposal, canAsk: boolean): HTMLElement {
  const wrap = el('div', 'outside');
  for (const x of (p.externalApprovals ?? []).filter((x) => x.revision === p.revision)) wrap.append(el('p', 'small ok', `✓ ${outsideWho(x)} approved outside Confluence · ${when(x.at)} · wording ${x.sha256.slice(0, 12)}`));
  if (!canAsk || !isOpen(p) || p.scheduled) return wrap;
  const ask = el('details', 'ask-outside');
  const askSummary = el('summary', 'link', 'Ask outside'); askSummary.title = 'Ask someone outside Confluence'; ask.append(askSummary);
  const name = el('input'); name.placeholder = 'Their name'; name.setAttribute('aria-label', 'Their name');
  const email = el('input'); email.type = 'email'; email.placeholder = 'Their email'; email.setAttribute('aria-label', 'Their email');
  const out = el('p', 'small');
  ask.append(el('p', 'small', 'They get a page with these exact sentences and one button. The link works once, for 7 days, and never approves different words.'), name, email, button('Create a one-time link', async () => {
    if (demo()) { out.textContent = 'https://…/external-approval?t=demo · copy it into your email to them'; return; }
    const res = (await invoke('externalLink', { pageId, proposalId: p.id, name: name.value, email: email.value })) as { error?: string; url?: string; expires?: string };
    if (res.error || !res.url) { out.className = 'small error'; out.textContent = res.error ?? 'No link was made.'; return; }
    out.className = 'small'; out.replaceChildren();
    const field = el('input'); field.readOnly = true; field.value = res.url; field.setAttribute('aria-label', 'One-time link');
    // The app frame has no clipboard permission, so writeText can resolve and copy nothing. Select the text and use the
    // document copy command, which works on a click; when even that is refused, leave it selected for ⌘C.
    const copy = button('Copy', () => { field.focus(); field.select(); const ok = document.execCommand('copy'); copy.textContent = ok ? 'Copied · send it to them yourself' : 'Selected · press ⌘C or Ctrl+C'; }, 'link'); // no re-render: the link must stay on screen
    out.append(field, copy, document.createTextNode(` Works once, until ${longDate(res.expires!)}.`));
  }, 'button'), out);
  wrap.append(ask);
  return wrap;
}
function revertBlock(f: InForce): HTMLElement {
  const wrap = el('details', 'revert');
  wrap.append(el('summary', 'link', `Revert version ${f.version}`));
  // The page's usual approvers, less the person reverting (a proposer may not approve beside others); with none, they pick.
  const reviewers: Reviewer[] = (data!.usual ?? []).filter((r) => r.accountId !== data!.me.accountId);
  const asks = el('p', 'small');
  const sayAsks = (): void => { asks.textContent = reviewers.length ? `Proposes the wording before “${f.title}” and asks ${andList(reviewers.map(roleOf))} to approve it. Nothing changes on the page until they do.` : `Proposes the wording before “${f.title}”. Pick who approves it; nothing changes on the page until they do.`; };
  sayAsks(); wrap.append(asks);
  if (!reviewers.length) wrap.append(peoplePicker('Add an approver', 'Who approves the revert', (u) => { if (reviewers.some((r) => r.accountId === u.accountId)) return; reviewers.push({ accountId: u.accountId, name: u.displayName, role: '' }); sayAsks(); }, [data!.me.accountId]));
  const reason = el('textarea'); reason.rows = 2; reason.placeholder = 'Why this version is being reverted'; reason.setAttribute('aria-label', 'Reason for the revert');
  const note = el('p', 'small error');
  wrap.append(reason, button('Send revert for approval', async () => {
    if (!reason.value.trim()) { note.textContent = 'Say why this version is being reverted.'; return; }
    if (!reviewers.length) { note.textContent = 'Pick at least one approver for the revert.'; return; }
    if (demo()) { say(`Revert of version ${f.version} sent · waiting on ${andList(reviewers.map(roleOf))}`); render(); return; }
    const res = (await invoke('propose', { pageId, reverts: { proposalId: f.proposalId }, reason: reason.value, reviewers, changes: [], title: '' })) as { error?: string; proposal?: Proposal };
    if (res.error || !res.proposal) { note.textContent = res.error ?? 'The revert was not sent.'; return; }
    await reload();
    boardMode = { kind: 'proposal', id: res.proposal.id };
    say(`Revert of version ${f.version} sent · waiting on ${andList(reviewers.map(roleOf))}`); render();
  }), note);
  return wrap;
}
// The byline popup: where this page's proposals stand, and the way to the board.
function popupView(): HTMLElement[] {
  document.body.classList.add('popup');
  const open = data!.proposals.filter((p) => isOpen(p) && !p.scheduled);
  const queued = data!.proposals.filter((p) => isOpen(p) && p.scheduled && !p.scheduled.error).length;
  const v = data!.page.version;
  // First line: what is in force and who signed it, from the last merge; without one, the version alone.
  const f = data!.inForce;
  const inForce = el('p', 'in-force', f && f.version === v
    ? `Version ${v} · ${dayMonth(f.effectiveDate ?? f.publishedAt ?? null)} · ${f.approvals.map((a) => (selfApproved(f, a) ? `${a.name} (self-approved)` : `${a.role} (${a.name})`)).join(', ') || 'approved by nobody on record'}` // 288px: a self-approval drops the role so the name and the flag both fit
    : (() => { const c = data!.receipts.find((r) => r.carriedOver && r.version === v)?.carriedOver; return c ? `Version ${v} · carried over from ${c.from}` : `Version ${v} is live`; })());
  const since = sinceLastRead();
  const listedHere = effectiveAudience(data!.audience ?? [], data!.audienceGroups ?? []).some((a) => a.accountId === data!.me.accountId) && (data!.acks ?? {})[data!.me.accountId]?.version !== data!.page.version;
  let sinceLine: HTMLElement | null = null;
  if (since || listedHere) {
    sinceLine = el('p', listedHere ? 'small must-read-line' : 'small');
    // A listed reader's date leads, so the 288px line never cuts it; the version they last read gives way.
    if (listedHere) sinceLine.append(document.createTextNode(popupMustReadLine()));
    if (since) { const go = el('a', undefined, `${changeCount(since.receipts.length)} changed`); go.href = '#'; go.addEventListener('click', (e) => { e.preventDefault(); void openBoard(); }); sinceLine.append(document.createTextNode(listedHere ? ' · ' : `Since version ${since.version} · `), go); }
  }
  const row = el('div', 'popup-row');
  // A refused read (the page moved on) says why and reloads, so the button offers the version now in force.
  const ackNow = async (): Promise<void> => { const err = await act('ack', { version: v }, () => { ackLocal(v); }); if (err) { say(err); await reload(); } render(); };
  // One primary for everyone: the read, while it is owed by anyone viewing; the board is the short link beside it.
  const mine = (data!.acks ?? {})[data!.me.accountId];
  const counts = [open.length ? `${open.length} open` : '', queued ? `${queued} queued` : ''].filter(Boolean).join(' · ');
  if (mine?.version !== v) { row.append(button(`I’ve read version ${v}`, ackNow, 'button primary')); const b = button('Board', () => void openBoard(), 'link'); if (counts) b.title = counts; row.append(b); } // 288px: counts beside the read button wrap below the frame
  else row.append(button(counts ? `Open the board · ${counts}` : 'Open the board', () => void openBoard(), 'button primary'));
  // One line per open change, not one run-on line.
  const status = el('div', 'small');
  if (!open.length) status.append(el('p', undefined, queued ? `${queued} queued to publish · none waiting on anyone` : 'No open changes'));
  // State first: at 288px the end of the line is what gets cut, so only the title may run out; the author is on the board.
  for (const p of open) status.append(el('p', undefined, `${p.scheduled ? `Effective ${longDate(p.scheduled.at)}` : reviewState(p).ready ? 'Ready to publish' : `Waiting on ${andList(reviewState(p).pending.map(roleOf))}`} · “${p.title}”`));
  // One line for the read receipt: the popup has a fixed height, so the full box lives on the board.
  const readLine = mine?.version === v ? el('p', 'small ok read-line', `✓ You read version ${v} on ${when(mine.at)}`) : null;
  const decisions = data!.decisions?.length ?? 0;
  if (decisions) status.append(el('p', undefined, `${decisions} Jira decision${decisions === 1 ? '' : 's'}`));
  // The frame is 112px: version, then the Read by line, then the buttons; anything lower is cut off.
  return [inForce, sinceLine, row, readLine, status].filter((x): x is HTMLElement => x !== null);
}

let heldFor = ''; // the screen whose height the panel holds
// Keyboard focus survives a re-render: back to the same control, or to the one now in its place (the next row).
const FOCUSABLE = 'button, a[href], input, select, textarea, summary, [tabindex="0"]';
const focusKeyOf = (node: Element): string => `${node.closest('[id]')?.id ?? ''}|${node.tagName}|${node.getAttribute('aria-label') ?? ''}|${(node.textContent ?? '').trim().slice(0, 80)}`;
let lastFocus: { key: string; index: number } | null = null;
panel.addEventListener('focusin', (e) => { const t = e.target as Element; lastFocus = { key: focusKeyOf(t), index: [...panel.querySelectorAll(FOCUSABLE)].indexOf(t) }; });
function restoreFocus(): void {
  const active = document.activeElement;
  if (!lastFocus || (active && active !== document.body && !panel.contains(active)) || (active && panel.contains(active) && active.isConnected)) return;
  const all = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => !(x as HTMLButtonElement).disabled && x.getClientRects().length > 0);
  const target = all.find((x) => focusKeyOf(x) === lastFocus!.key) ?? all[Math.min(Math.max(lastFocus.index, 0), all.length - 1)];
  target?.focus({ preventScroll: true });
}
function render(): void {
  saveDemoState();
  // A done line belongs to the screen it happened on; once the screen changes it is gone, not waiting to come back.
  if (said && said.key !== screenKey()) said = null;
  if (surface === 'board') {
    // On the same screen the page never shrinks under the reader: a fold at the page end would pull the scroll up.
    const key = screenKey(), y = window.scrollY;
    if (key !== heldFor) { panel.style.minHeight = ''; heldFor = key; } else panel.style.minHeight = `${Math.max(panel.offsetHeight, parseFloat(panel.style.minHeight) || 0)}px`;
    rememberOpenTab();
    // The to-do line belongs to the to-do view; every other screen is one person's one job.
    panel.replaceChildren(el('p', 'crumbs', APP_NAME), ...(boardMode.kind === 'report' && !boardMode.register ? [statusBar()] : []), ...boardView());
    document.body.classList.toggle('docked', Boolean(panel.querySelector('.approve-dock')));
    restoreFocus();
    if (key === heldFor && window.scrollY !== y) window.scrollTo(0, y);
    if (boardMode.kind === 'propose' && compose) saveCompose(); return;
  }
  if (data && surface === 'popup') { panel.replaceChildren(...popupView()); fitPopup(); }
}
// The live popup frame is fixed (328 by 112 px on 2026-11-21) and cuts what runs past it. Every line is one line,
// ellipsed with its full text as a tooltip; lines past the frame's bottom are dropped from the end (the version and
// the buttons always stay) and named in the board button's tooltip; the board has them in full.
function fitPopup(): void {
  const lines = [...panel.querySelectorAll<HTMLElement>(':scope > p, :scope > .small > p')];
  for (const l of lines) if (l.scrollWidth > l.clientWidth + 1) l.title = l.textContent?.trim() ?? '';
  // A Must read reader keeps the Read by line: it is the one date they act on.
  const keep = new Set<Element>([panel.querySelector('.in-force'), panel.querySelector('.must-read-line'), panel.querySelector('.popup-row'), panel.querySelector('.read-line')].filter((x): x is Element => x !== null)); // the ✓ line is the proof a read was recorded
  const optional = [...panel.querySelectorAll<HTMLElement>(':scope > p, :scope > .small > p, :scope > .link')].filter((x) => !keep.has(x));
  const dropped: string[] = [];
  const bottom = (): number => Math.max(...[...panel.querySelectorAll<HTMLElement>('p, button, a')].map((x) => x.getBoundingClientRect().bottom));
  const frame = window.innerHeight - (parseFloat(getComputedStyle(panel).paddingBottom) || 0); // the padding is inside the frame too
  while (optional.length && frame > 0 && bottom() > frame) {
    const last = optional.pop()!; dropped.unshift(last.textContent?.trim() ?? ''); const parent = last.parentElement; last.remove();
    if (parent && parent !== panel && !parent.children.length) parent.remove();
  }
  const board = panel.querySelector<HTMLElement>('.popup-row button:last-child');
  if (board && dropped.length) board.title = [board.title, `On the board · ${dropped.join(' · ')}`].filter(Boolean).join(' · '); // keep the counts it already carries
}

load().catch((error: Error) => panel.replaceChildren(el('p', 'error', `Couldn’t read this page. ${error.message} · reload to retry`)));
