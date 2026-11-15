// Policy review: a proposal is a pull request for a page. The current version stays in force while the proposal is
// reviewed; approvals bind to the exact wording; the merge writes the page once, with a receipt and an effective date.
// Rule for every screen: the context for the next action is already there on arrival.
import './panel.css';
import { blame as blameUntyped, reviewState as reviewStateUntyped } from '../../../src/proposals.js';
const reviewState = reviewStateUntyped as (p: Proposal) => { approved: Reviewer[]; pending: Reviewer[]; ready: boolean };
const blame = blameUntyped as (receipts: Receipt[], text: string) => Receipt | null;
import { blocksOf as blocksOfUntyped, diffBlocks as diffBlocksUntyped } from '../../../src/storage-text.js';
const blocksOf = blocksOfUntyped as (storage: string) => Block[];
const diffBlocks = diffBlocksUntyped as (before: Block[], after: Block[]) => Change[];

interface Block { tag: string; text: string; heading: string; index: number }
interface Reviewer { name: string; accountId: string; role: string }
interface Change { oldText: string | null; newText: string; after?: string }
interface Proposal { id: string; pageId: string; baseVersion: number; title: string; author: string; authorId: string; reason: string; changes: Change[]; reviewers: Reviewer[]; effectiveDate: string | null; revision: number; approvals: Record<string, { name: string; revision: number; at: string }>; objections?: Record<string, { name: string; role: string; reason: string; at: string }>; held: boolean; createdAt: string; merged: { version: number; at: string; by: string } | null; scheduled?: { at: string; by: string; byId: string; error?: string } | null; stale?: boolean }
interface Receipt { id: string; proposalId: string; version: number; oldText: string | null; newText: string; proposedBy: string; approvedBy: { name: string; role: string; at: string }[]; mergedBy: string; mergedAt: string; effectiveDate: string | null }
interface Page { id: string; title: string; version: number; storage: string; blocks: Block[] }
interface Ack { name: string; version: number; at: string }
interface Person { accountId: string; name: string }
interface Decision { issueKey: string; commentId: string; text: string; by: string; at: string }
interface Data { page: Page; proposals: Proposal[]; receipts: Receipt[]; me: { accountId: string; displayName: string }; acks: Record<string, Ack>; audience?: Person[]; review?: { dueDate: string; by: string } | null; decisions?: Decision[] }

type Bridge = { invoke: (key: string, payload?: Record<string, unknown>) => Promise<unknown>; view: { getContext: () => Promise<unknown> }; router: { navigate: (url: string) => Promise<void>; open: (url: string) => Promise<void> } };
let bridge: Bridge | null = null;
const invoke = async (key: string, payload?: Record<string, unknown>): Promise<unknown> => (bridge ??= (await import('@forge/bridge')) as unknown as Bridge).invoke(key, payload);
const getContext = async (): Promise<unknown> => (bridge ??= (await import('@forge/bridge')) as unknown as Bridge).view.getContext();

const panel = document.getElementById('panel') as HTMLElement;
let pageId = '';
let spaceId = '';
let data: Data | null = null;
let view: { kind: 'list' } | { kind: 'proposal'; id: string } | { kind: 'propose' } | { kind: 'blame' } = { kind: 'list' };
// Surfaces: the byline popup (a summary that opens the board) and the board itself (a global page the app owns).
let surface: 'popup' | 'board' | 'modal' | 'admin' = 'modal';
let siteUrl = ''; // https://site.atlassian.net, for the links in Slack posts
let appPath = ''; // /wiki/apps/{appId}/{envId}, parsed from the extension id, for the popup to open the board
interface PageRow { pageId: string; title: string; open: number; total: number }
let pagesList: PageRow[] = [];
let boardMode: { kind: 'read' } | { kind: 'proposal'; id: string } | { kind: 'propose' } = { kind: 'read' };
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
const longDate = (iso: string | null): string => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) : 'on merge');
const lozenge = (text: string, kind: string): HTMLElement => el('span', `lozenge lz-${kind}`, text);
const button = (text: string, onClick: () => void, className = 'button'): HTMLButtonElement => { const b = el('button', className, text); b.type = 'button'; b.addEventListener('click', onClick); return b; };
const initials = (name: string): string => name.split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase();
const avatar = (name: string): HTMLElement => el('span', 'avatar', initials(name));
const label = (text: string, className = 'label'): HTMLElement => el('p', className, text);

// Outside Confluence the panel shows the expense policy demo: one proposal under review, one held draft, one old receipt.
const DEMO_STORAGE = '<p>This policy covers expenses claimed by staff while working away from their usual place of work.</p><h2>Meals</h2><p>Staff may claim meals while travelling for work.</p><p>The allowance is RM 40 per day.</p><h2>Receipts</h2><p>Claims are submitted in the expenses tool within 30 days.</p><p>A card statement line is accepted as proof of payment.</p><h2>Travel</h2><p>Economy class applies to flights under six hours.</p>';
const demoBlocks = (): Block[] => { const out: Block[] = []; let heading = ''; for (const m of DEMO_STORAGE.matchAll(/<(p|h2)>([^<]*)<\/\1>/g)) { if (m[1] === 'h2') heading = m[2]; out.push({ tag: m[1], text: m[2], heading, index: m.index ?? 0 }); } return out; };
const REVIEWERS: Reviewer[] = [{ name: 'Lim Wei', accountId: 'lim', role: 'Legal' }, { name: 'Dana Ong', accountId: 'dana', role: 'HR' }, { name: 'Mei Tan', accountId: 'mei', role: 'CFO' }];
const DEMO: Data = {
  me: { accountId: 'dana', displayName: 'Dana Ong' },
  page: { id: '1', title: 'Expense policy', version: 7, storage: DEMO_STORAGE, blocks: demoBlocks() },
  proposals: [
    { id: '1-3', pageId: '1', baseVersion: 7, title: 'Raise the meal allowance and require itemised receipts', author: 'Priya', authorId: 'priya', reason: 'Meal prices rose; card lines were being claimed without receipts.', revision: 1, held: false, createdAt: '2026-11-10T09:00:00.000Z', merged: null, effectiveDate: '2026-12-01',
      changes: [
        { oldText: 'The allowance is RM 40 per day.', newText: 'The allowance is RM 60 per day, or RM 90 in Singapore.' },
        { oldText: 'A card statement line is accepted as proof of payment.', newText: 'Any single claim above RM 50 needs an itemised receipt. A card statement line is not a receipt.' },
      ],
      reviewers: REVIEWERS, approvals: { lim: { name: 'Lim Wei', revision: 1, at: '2026-11-11T10:00:00.000Z' }, mei: { name: 'Mei Tan', revision: 1, at: '2026-11-12T08:30:00.000Z' } } }, // demo: Legal and the CFO have approved; HR (you) is the last
    { id: '1-4', pageId: '1', baseVersion: 7, title: 'Align travel class with the new budget', author: 'Rovo', authorId: 'rovo', reason: 'Drafted from the budget page', revision: 1, held: true, createdAt: '2026-11-11T12:00:00.000Z', merged: null, effectiveDate: null,
      changes: [{ oldText: 'Economy class applies to flights under six hours.', newText: 'Economy class applies to flights under eight hours.' }], reviewers: [], approvals: {} },
  ],
  acks: { lim: { name: 'Lim Wei', version: 7, at: '2026-10-02T09:00:00.000Z' }, sam: { name: 'Sam Lee', version: 6, at: '2026-08-14T09:00:00.000Z' } },
  decisions: [{ issueKey: 'PAY-512', commentId: 'c4', text: 'Decided: retries use the payout budget; meal claims over RM 60 need a receipt', by: 'Arjun', at: '2026-11-04T10:12:00.000Z' }],
  audience: [{ accountId: 'lim', name: 'Lim Wei' }, { accountId: 'sam', name: 'Sam Lee' }, { accountId: 'dana', name: 'Dana Ong' }, { accountId: 'priya', name: 'Priya' }],
  review: { dueDate: '2027-05-01', by: 'Dana Ong' },
  receipts: [{ id: '1-2:0', proposalId: '1-2', version: 7, oldText: 'Economy class applies to flights under four hours.', newText: 'Economy class applies to flights under six hours.', proposedBy: 'Sam Lee', approvedBy: [{ name: 'Mei Tan', role: 'CFO', at: '2026-09-28T09:00:00.000Z' }], mergedBy: 'Sam Lee', mergedAt: '2026-09-30T09:00:00.000Z', effectiveDate: '2026-10-01' }],
};
const demo = (): boolean => data === DEMO;
// The demo's unpublished draft: the allowance edited in the page editor, and one sentence added under Meals.
const DEMO_DRAFT_STORAGE = DEMO_STORAGE.replace('The allowance is RM 40 per day.', 'The allowance is RM 60 per day, or RM 90 in Singapore.').replace('</p><h2>Receipts</h2>', '</p><p>Breakfast is not claimable when the hotel includes it.</p><h2>Receipts</h2>');

// The proposer's draft, read once per visit to Propose a change; null until read.
let draft: { changes: Change[]; error?: string } | null = null;
async function loadDraft(): Promise<void> {
  if (demo()) draft = { changes: diffBlocks(blocksOf(DEMO_STORAGE), blocksOf(DEMO_DRAFT_STORAGE)) };
  else draft = (await invoke('draft', { pageId })) as { changes: Change[]; error?: string };
  render();
}

async function load(): Promise<void> {
  const params = new URLSearchParams(location.search);
  // Published as a Claude artifact: a global marks demo mode and the hash picks the view (#proposal, #propose, #blame).
  const host = window as unknown as { __PETAL_DEMO__?: string };
  if (host.__PETAL_DEMO__) document.body.classList.add('demo');
  if (host.__PETAL_DEMO__ && !params.has('demo')) { params.set('demo', '1'); const v = location.hash.slice(1); params.set('view', ['board', 'popup', 'propose', 'blame', 'proposal'].includes(v) ? v : 'board'); }
  const theme = params.get('theme');
  if (theme) document.documentElement.dataset.theme = theme;
  if (params.has('demo')) {
    data = DEMO; pageId = '1';
    const v = params.get('view');
    if (!v || v === 'board') { surface = 'board'; pagesList = [{ pageId: '1', title: 'Expense policy', open: 1, total: 2 }, { pageId: '2', title: 'Leave policy', open: 0, total: 3 }]; boardMode = { kind: 'proposal', id: '1-3' }; render(); return; }
    if (v === 'popup') { surface = 'popup'; render(); return; }
    view = v === 'propose' ? { kind: 'propose' } : v === 'blame' ? { kind: 'blame' } : { kind: 'proposal', id: '1-3' }; render(); return;
  }
  const context = (await getContext()) as { localId?: string; siteUrl?: string; extension?: { type?: string; content?: { id?: string }; space?: { id?: string } } };
  siteUrl = context.siteUrl ?? '';
  if (context.extension?.type === 'confluence:globalSettings') { surface = 'admin'; panel.replaceChildren(el('p', 'crumbs', 'Policy review'), el('h1', 'title', 'Channels'), channelsAdmin()); return; }
  const m = /extension\/([^/]+)\/([^/]+)\//.exec(context.localId ?? '');
  if (m) appPath = `/wiki/apps/${m[1]}/${m[2]}`;
  pageId = context.extension?.content?.id ?? '';
  spaceId = context.extension?.space?.id ?? '';
  if (!pageId) { surface = 'board'; await loadBoard(); return; }
  surface = 'popup';
  await reload();
}
// The board: every page with proposals on the left, the chosen page in the middle, its rail on the right.
async function loadBoard(): Promise<void> {
  const result = (await invoke('pages')) as { pages: PageRow[]; last: string | null };
  pagesList = result.pages;
  // The page the person came from opens even with no proposal yet: decisions pinned from Jira live there too.
  if (result.last && !pagesList.some((p) => p.pageId === result.last)) pagesList = [{ pageId: result.last, title: 'This page', open: 0, total: 0 }, ...pagesList];
  pageId = result.last ?? (pagesList[0]?.pageId ?? '');
  if (!pageId) { data = null; render(); return; }
  await reload();
  const placeholder = pagesList.find((r) => r.pageId === pageId && r.title === 'This page');
  if (placeholder && data) placeholder.title = data.page.title;
  const open = data!.proposals.find((p) => !p.merged && !p.held);
  boardMode = open ? { kind: 'proposal', id: open.id } : { kind: 'read' };
  render();
}
async function openBoard(): Promise<void> {
  if (demo()) { surface = 'board'; pagesList = [{ pageId: '1', title: 'Expense policy', open: 1, total: 2 }]; boardMode = { kind: 'proposal', id: '1-3' }; render(); return; }
  await invoke('openBoard', { pageId });
  const b = (bridge ??= (await import('@forge/bridge')) as unknown as Bridge);
  await b.router.open(appPath ? `${appPath}/board` : '/wiki/apps'); // a new tab: the page you were reading stays put
}

async function reload(): Promise<void> {
  if (demo()) { render(); return; }
  data = (await invoke('page', { pageId })) as Data;
  render();
}

async function act(key: string, payload: Record<string, unknown>, local: () => void): Promise<string | null> {
  if (demo()) { local(); render(); return null; }
  const result = (await invoke(key, { pageId, ...payload })) as { error?: string };
  if (result.error) return result.error;
  await reload();
  return null;
}

function header(): HTMLElement[] {
  const page = data!.page;
  const open = data!.proposals.filter((p) => !p.merged && !p.held);
  const crumbs = el('p', 'crumbs', `Policy review · ${page.title}`);
  const title = el('h1', 'title');
  title.append(el('span', undefined, page.title), open.length ? lozenge(`${open.length} in review`, 'open') : lozenge(`Version ${page.version} in force`, 'done'));
  const bar = el('div', 'tabbar');
  const tabs = [['Proposals', { kind: 'list' } as typeof view], ['Propose a change', { kind: 'propose' } as typeof view], ['Where did this sentence come from?', { kind: 'blame' } as typeof view]] as const;
  for (const [name, target] of tabs) bar.append(button(name, () => { view = target; render(); }, `tab${view.kind === target.kind || (view.kind === 'proposal' && target.kind === 'list') ? ' on' : ''}`));
  if (view.kind === 'proposal') bar.append(button('Print for approvers outside Confluence', () => window.print(), 'link print'));
  return [crumbs, title, bar];
}

function listView(): HTMLElement[] {
  const parts: HTMLElement[] = [];
  const list = el('ul', 'list');
  for (const p of data!.proposals) {
    const li = el('li');
    const left = button(`${p.title}`, () => { view = { kind: 'proposal', id: p.id }; render(); }, 'link');
    const state = p.merged ? lozenge(`Merged as v${p.merged.version}`, 'done') : p.scheduled ? lozenge(p.scheduled.error ? 'Publish stopped' : `Publishes ${when(p.scheduled.at)}`, p.scheduled.error ? 'warn' : 'open') : p.held ? lozenge('Held', 'warn') : p.stale ? lozenge('Needs rebase', 'warn') : Object.keys(p.objections ?? {}).length ? lozenge('Objection', 'warn') : lozenge(`${reviewState(p).approved.length} of ${p.reviewers.length} approved`, 'open');
    const right = el('span', 'small', `${p.author} · ${when(p.createdAt)} `);
    right.append(state);
    li.append(left, right);
    list.append(li);
  }
  if (!data!.proposals.length) parts.push(el('p', 'muted', 'No proposals yet. Propose the first change to this page.'));
  else parts.push(list);
  return [readReceipts(), ...parts];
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
  left.append(el('p', 'label', `Version ${v} is the policy in force`));
  left.append(el('p', 'small', `${current.length} ${current.length === 1 ? 'person has' : 'people have'} read it${older.length ? ` · last read an older version: ${older.map((a) => `${a.name} (v${a.version})`).join(', ')}` : ''}`));
  box.append(left);
  const note = el('p', 'small');
  if (mine?.version === v) box.append(el('span', 'small ok', `✓ You read version ${v} on ${when(mine.at)}`));
  else box.append(button(`I’ve read version ${v}`, async () => { const err = await act('ack', { version: v }, () => { data!.acks[data!.me.accountId] = { name: data!.me.displayName, version: v, at: new Date().toISOString() }; }); if (err) note.textContent = err; }));
  box.append(note);
  return box;
}

function diffBlock(change: Change, blocks: Block[]): HTMLElement {
  const wrap = el('div', 'diff');
  const anchor = blocks.find((b) => b.text === (change.oldText ?? change.after));
  if (anchor) {
    const before = blocks[blocks.indexOf(anchor) - 1];
    if (before && before.tag === 'p') wrap.append(el('p', 'ctx', before.text));
  }
  if (change.oldText) wrap.append(el('p', 'del', change.oldText));
  wrap.append(el('p', 'add', change.newText));
  return wrap;
}

function proposalView(p: Proposal): HTMLElement[] {
  const page = data!.page;
  const me = data!.me;
  const { approved, pending, ready, objected } = reviewState(p) as { approved: Reviewer[]; pending: Reviewer[]; ready: boolean; objected: Reviewer[] };
  const parts: HTMLElement[] = [];

  // The banner: where this proposal stands and what happens next, then the version it changes and from when.
  const hero = el('section', 'hero');
  const left = el('div', 'hero-main');
  const stateText = p.merged ? `Merged as version ${p.merged.version}`
    : p.scheduled ? (p.scheduled.error ? 'Publish stopped' : `Approved · publishes ${longDate(p.scheduled.at)}`)
    : p.held ? 'Held: an AI draft, waiting for a person'
    : p.stale ? `Needs a rebase onto version ${page.version}`
    : objected.length ? `Objection from ${objected.map((r) => r.role).join(' and ')}`
    : ready ? `Ready to merge · effective ${longDate(p.effectiveDate)}`
    : `Waiting on ${pending.map((r) => r.role).join(' and ')}`;
  left.append(label(p.merged ? 'Merged' : 'Status', 'label hero-label'), el('h2', 'hero-title', stateText));
  const meta = el('p', 'hero-meta');
  meta.append(avatar(p.author), document.createTextNode(`${p.author} · ${when(p.createdAt)} · ${p.changes.length} change${p.changes.length === 1 ? '' : 's'} · revision ${p.revision}`));
  left.append(meta);
  const signs = el('p', 'hero-q');
  signs.append(el('span', 'hero-q-label', 'Sign-offs'), document.createTextNode(p.reviewers.map((r) => `${r.role} ${p.objections?.[r.accountId] ? '✗' : p.approvals[r.accountId]?.revision === p.revision ? '✓' : '·'}`).join('   ') || 'none named'));
  left.append(signs);
  for (const r of objected) { const o = el('p', 'before-quote'); o.append(el('q', undefined, p.objections![r.accountId].reason), document.createTextNode(` · ${r.role} (${r.name}) · ${when(p.objections![r.accountId].at)}`)); left.append(o); }
  hero.append(left);
  const right = el('div', 'hero-before');
  right.append(label('Version'));
  const v = el('p', 'before-key');
  v.append(el('b', 'key', `${page.version} in force`), document.createTextNode(p.merged ? ` → ${p.merged.version} merged ${when(p.merged.at)}` : ` → ${p.baseVersion + 1} after merge`));
  right.append(v, el('p', 'small', `Effective ${longDate(p.effectiveDate)}`));
  hero.append(right);
  parts.push(hero);

  const mine = p.reviewers.find((r) => r.accountId === me.accountId);
  const myObjection = p.objections?.[me.accountId];
  if (mine && !p.merged && !p.held && (myObjection || pending.some((r) => r.accountId === me.accountId))) {
    const box = el('section', 'review');
    const text = el('div');
    text.append(el('p', 'label', `Your review · ${me.displayName} · ${mine.role}`), el('h2', undefined, myObjection ? 'You objected. The merge waits on you.' : 'Your sign-off is the one missing.'), el('p', 'small', myObjection ? `“${myObjection.reason}” · ${when(myObjection.at)}` : `${approved.map((r) => r.role).join(', ') || 'Nobody'} approved. ${pending.map((r) => r.role).join(' and ')} still pending.`));
    const actions = el('div', 'review-actions');
    const note = el('p', 'small');
    // No: one line of reason. It drops your approval, holds the merge and tells the proposer on the page.
    const objectForm = el('div', 'compose form'); objectForm.style.display = 'none'; // the class sets display, so hidden alone would lose
    const reason = el('textarea'); reason.rows = 2; reason.placeholder = 'Why not, in one line';
    const send = button('Object', async () => { const err = await act('object', { proposalId: p.id, reason: reason.value.trim() }, () => { p.objections = { ...(p.objections ?? {}), [me.accountId]: { name: me.displayName, role: mine.role, reason: reason.value.trim(), at: new Date().toISOString() } }; delete p.approvals[me.accountId]; }); if (err) note.textContent = err; }, 'button');
    const cancelObject = button('Cancel', () => { objectForm.style.display = 'none'; }, 'link');
    const objectRow = el('div', 'compose-actions'); objectRow.append(send, cancelObject);
    objectForm.append(reason, objectRow);
    if (myObjection) actions.append(button('Withdraw my objection', async () => { const err = await act('withdrawObjection', { proposalId: p.id }, () => { delete p.objections![me.accountId]; }); if (err) note.textContent = err; }, 'button'), button(`Approve revision ${p.revision} ✓`, async () => { const err = await act('approve', { proposalId: p.id }, () => { delete p.objections![me.accountId]; p.approvals[me.accountId] = { name: me.displayName, revision: p.revision, at: new Date().toISOString() }; }); if (err) note.textContent = err; }, 'link'), note);
    else actions.append(button(`Approve revision ${p.revision} ✓`, async () => { const err = await act('approve', { proposalId: p.id }, () => { p.approvals[me.accountId] = { name: me.displayName, revision: p.revision, at: new Date().toISOString() }; }); if (err) note.textContent = err; }, 'button primary'), button('Object', () => { objectForm.style.display = ''; reason.focus(); }, 'link'), button('Request changes', () => { view = { kind: 'propose' }; render(); }, 'link'), note);
    box.append(text, actions, objectForm);
    parts.push(box);
  }

  const grid = el('div', 'grid');
  const main = el('div', 'main');
  const head = el('div', 'section-head'); head.append(el('h2', undefined, 'What changes'), el('span', 'small', `${p.author} · ${when(p.createdAt)} · revision ${p.revision}${p.reason ? ` · ${p.reason}` : ''}`));
  main.append(head);
  for (const change of p.changes) {
    const card = el('article', 'card');
    const anchor = page.blocks.find((b) => b.text === (change.oldText ?? change.after));
    const ch = el('div', 'card-head'); ch.append(el('span', 'label', anchor?.heading || 'Page'), lozenge(change.oldText ? 'Updated' : 'New requirement', change.oldText ? 'indeterminate' : 'done'));
    card.append(ch, diffBlock(change, page.blocks));
    main.append(card);
  }
  const side = el('div', 'sidebar');
  const signoff = el('aside', 'side');
  signoff.append(el('h3', 'side-title', 'Sign-offs for this wording'), el('p', 'small side-sub', `${approved.length} of ${p.reviewers.length} approved · revision ${p.revision}`));
  for (const r of p.reviewers) {
    const row = el('div', 'reviewer');
    const who = el('div'); who.append(el('div', 'name', r.name + (r.accountId === me.accountId ? ' (you)' : '')), el('div', 'role', r.role));
    const a = p.approvals[r.accountId];
    row.append(avatar(r.name), who, a?.revision === p.revision ? el('span', 'small ok', `✓ Approved ${when(a.at)}`) : el('span', 'small', a ? `Approved revision ${a.revision}, not this one` : 'Pending'));
    signoff.append(row);
  }
  side.append(signoff);
  const merge = el('aside', 'side');
  merge.append(el('p', 'label', p.merged ? 'Merged' : 'Merge'), el('h3', 'merge-title', p.merged ? `Version ${p.merged.version} · by ${p.merged.by}` : `As version ${p.baseVersion + 1}`), el('p', 'small', p.merged ? `Effective ${longDate(p.effectiveDate)}.` : ''));
  const note = el('p', 'small');
  if (p.scheduled && !p.merged) {
    merge.append(lozenge(p.scheduled.error ? 'Publish stopped' : `Publishes ${longDate(p.scheduled.at)}`, p.scheduled.error ? 'warn' : 'open'));
    merge.append(el('p', 'small', p.scheduled.error ? `Scheduled publish stopped: ${p.scheduled.error}` : `Writes version ${p.baseVersion + 1} on ${longDate(p.scheduled.at)}.`));
    merge.append(button('Cancel the scheduled publish', async () => { const err = await act('unschedule', { proposalId: p.id }, () => { p.scheduled = null; }); if (err) note.textContent = err; }, 'link'), note);
  } else if (!p.merged) {
    if (p.stale) merge.append(button(`Rebase onto version ${page.version}`, async () => { const err = await act('rebase', { proposalId: p.id }, () => { p.baseVersion = page.version; p.stale = false; p.revision += 1; p.approvals = {}; }); if (err) note.textContent = err; }));
    else {
      const future = isFuture(p.effectiveDate);
      const b = button(ready ? (future ? `Approve the merge · publishes ${longDate(p.effectiveDate)}` : `Merge version ${p.baseVersion + 1} · effective ${longDate(p.effectiveDate)}`) : `Awaiting ${pending.map((r) => r.role).join(' and ') || 'review'}`, async () => {
        const err = await act('merge', { proposalId: p.id, tzOffsetMinutes: new Date().getTimezoneOffset() }, () => {
          if (future) p.scheduled = { at: p.effectiveDate as string, by: me.displayName, byId: me.accountId };
          else { p.merged = { version: p.baseVersion + 1, at: new Date().toISOString(), by: me.displayName }; data!.page.version = p.baseVersion + 1; }
        });
        if (err) note.textContent = err;
      }, 'button primary');
      b.disabled = !ready;
      merge.append(b);
    }
    merge.append(note);
  }
  side.append(merge);
  grid.append(main, side);
  parts.push(grid);

  const held = data!.proposals.filter((h) => h.held && !h.merged && view.kind === 'list');
  if (held.length) {
    const box = el('section', 'held');
    box.append(el('h3', undefined, 'Held for human review'));
    for (const h of held) { const line = el('p', undefined, h.title); line.append(el('span', 'small', ` · ${h.author} · proposal ${h.id.split('-')[1]} · no approvals · separate from this proposal`)); box.append(line); }
    box.append(el('p', 'small', 'AI-made proposals never merge on their own. Open one to edit it; editing makes it yours.'));
    parts.push(box);
  }
  return parts;
}

// Propose a change: the sentences that differ between the published page and the proposer's draft, each tickable;
// one sentence can still be changed by hand. Reviewers are real accounts found by name, so their approvals match.
function proposeView(): HTMLElement[] {
  const page = data!.page;
  if (!draft) { setTimeout(() => void loadDraft(), 0); return [el('p', 'muted', 'Reading your unpublished draft of this page…')]; } // after this render, so its own render is not overwritten
  const parts: HTMLElement[] = [el('p', 'muted', `Version ${page.version} is in force. Approvals are for the exact wording.`)];
  const form = el('form', 'form');
  const wrap = (label: string, field: HTMLElement): HTMLLabelElement => { const l = el('label', undefined, label); l.append(field); return l; };

  const picked = new Set<number>(draft.changes.map((_, i) => i));
  const changes = el('section', 'changes');
  if (draft.changes.length) {
    changes.append(el('h3', undefined, `${draft.changes.length} change${draft.changes.length === 1 ? '' : 's'} in your draft`), el('p', 'small', 'From your unpublished draft.'));
    draft.changes.forEach((c, i) => {
      const row = el('label', 'change-row');
      const tick = el('input'); tick.type = 'checkbox'; tick.checked = true;
      tick.addEventListener('change', () => { if (tick.checked) picked.add(i); else picked.delete(i); });
      const body = diffBlock(c, page.blocks);
      if (!c.newText) body.append(el('p', 'small', 'Removed'));
      row.append(tick, body);
      changes.append(row);
    });
  } else {
    changes.append(el('h3', undefined, draft.error ? 'Couldn’t read a draft' : 'No unpublished edits yet'), el('p', 'small', draft.error ?? 'Edit the page as usual and save it as a draft without publishing. Come back here and the changed sentences appear as the proposal.'));
  }
  form.append(changes);

  const manual = el('details', 'manual');
  manual.append(el('summary', undefined, 'Or change one sentence here'));
  const sentence = el('select');
  sentence.append(new Option('Pick the sentence to change', ''));
  for (const b of page.blocks.filter((b) => b.tag === 'p')) sentence.append(new Option(`${b.heading ? b.heading + ' · ' : ''}${b.text}`, b.text));
  const newText = el('textarea'); newText.placeholder = 'The exact new sentence';
  manual.append(wrap('Sentence', sentence), wrap('Replace it with', newText));
  form.append(manual);

  const title = el('input'); title.placeholder = 'What this proposal does, in one line';
  const why = el('input'); why.placeholder = 'Why this change, in one line; it goes into the page history';
  const effective = el('input'); effective.type = 'date';
  form.append(wrap('Title', title), wrap('Why', why), wrap('Effective from', effective));

  const reviewers: Reviewer[] = demo() ? REVIEWERS.map((r) => ({ ...r })) : [];
  const chosen = el('div', 'reviewers');
  const drawChosen = (): void => {
    chosen.replaceChildren();
    for (const r of reviewers) {
      const chip = el('span', 'chip');
      const role = el('input', 'role'); role.value = r.role; role.placeholder = 'Role (HR, CFO, Legal)';
      role.addEventListener('input', () => { r.role = role.value; });
      chip.append(document.createTextNode(`${r.name} · `), role, button('×', () => { reviewers.splice(reviewers.indexOf(r), 1); drawChosen(); }, 'link'));
      chosen.append(chip);
    }
    if (!reviewers.length) chosen.append(el('span', 'small', 'No reviewers yet'));
  };
  drawChosen();
  const search = el('input'); search.placeholder = 'Add a reviewer by name';
  const results = el('div', 'results');
  search.addEventListener('input', async () => {
    const q = search.value.trim();
    results.replaceChildren();
    if (q.length < 2) return;
    const seq = ++searchSeq;
    const found = demo()
      ? REVIEWERS.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => ({ accountId: r.accountId, displayName: r.name }))
      : ((await invoke('users', { query: q })) as { users: { accountId: string; displayName: string }[]; error?: string }).users;
    if (seq !== searchSeq) return; results.replaceChildren();
    if (!found.length) { results.append(el('span', 'small', 'Nobody found by that name')); return; }
    for (const u of found) results.append(button(u.displayName, () => {
      if (!reviewers.some((r) => r.accountId === u.accountId)) reviewers.push({ name: u.displayName, accountId: u.accountId, role: '' });
      drawChosen(); results.replaceChildren(); search.value = '';
    }, 'link'));
  });
  const who = el('div', 'who-reviews');
  who.append(chosen, search, results);
  form.append(wrap('Reviewers · each approves as themselves', who));

  const message = el('textarea'); message.rows = 2;
  message.value = `A change to ${page.title} needs your review.`;
  form.append(wrap('Message to reviewers · posted once as a page comment that mentions them', message));

  const note = el('p', 'small');
  form.append(button('Open the proposal', async () => {
    const list: Change[] = draft!.changes.filter((_, i) => picked.has(i));
    if (sentence.value && newText.value.trim()) list.push({ oldText: sentence.value, newText: newText.value.trim() });
    if (!list.length) { note.textContent = 'Nothing to propose yet: save a draft of the page, or change one sentence below.'; return; }
    if (!title.value.trim()) { note.textContent = 'Give the proposal a title.'; return; }
    if (!reviewers.length) { note.textContent = 'Add at least one reviewer.'; return; }
    if (reviewers.length > 1 && reviewers.some((r) => r.accountId === data!.me.accountId)) { note.textContent = 'You are a reviewer on your own proposal. Either review it alone, or name only other people.'; return; }
    const payload = { title: title.value.trim(), changes: list, reviewers: reviewers.map((r) => ({ ...r, role: r.role.trim() || 'Reviewer' })), effectiveDate: effective.value || null, reason: why.value.trim(), message: message.value.trim() };
    if (demo()) { data!.proposals.push({ id: `1-${data!.proposals.length + 3}`, pageId: '1', baseVersion: page.version, author: data!.me.displayName, authorId: data!.me.accountId, revision: 1, approvals: {}, held: false, createdAt: new Date().toISOString(), merged: null, scheduled: null, ...payload }); view = { kind: 'list' }; draft = null; render(); return; }
    // Not through act(): the answer says whether the reviewer comment was posted, and a silent failure is the complaint.
    const result = (await invoke('propose', { pageId, ...payload })) as { error?: string; notified?: boolean };
    if (result.error) { note.textContent = result.error; return; }
    draft = null;
    await reload();
    if (!result.notified && payload.message) { const warn = el('p', 'error', 'The proposal is open, but the comment to the reviewers could not be posted. Tell them yourself.'); panel.prepend(warn); }
  }, 'button primary'), note);
  parts.push(form, el('p', 'small', 'After the merge, discard the draft in Confluence so it cannot republish the old wording later.'));
  return parts;
}

function blameView(): HTMLElement[] {
  const page = data!.page;
  const pick = el('select', 'pick');
  pick.append(new Option('Pick a sentence on the page', ''));
  for (const b of page.blocks.filter((b) => b.tag === 'p')) pick.append(new Option(`${b.heading ? b.heading + ' · ' : ''}${b.text}`, b.text));
  const out = el('div', 'blame');
  out.textContent = 'Each merged change leaves a receipt: who proposed the sentence, who approved that exact wording, when it merged, and from when it applies.';
  pick.addEventListener('change', () => {
    const r = blame(data!.receipts, pick.value);
    out.replaceChildren();
    if (!pick.value) return;
    if (!r) { out.textContent = 'No receipt: this sentence predates the app or was edited outside a proposal.'; return; }
    out.append(el('p', undefined, `Introduced in version ${r.version}, merged ${when(r.mergedAt)} by ${r.mergedBy}, effective ${longDate(r.effectiveDate)}.`));
    out.append(el('p', undefined, `Proposed by ${r.proposedBy}. Approved by ${r.approvedBy.map((a) => `${a.name} (${a.role}, ${when(a.at)})`).join(', ') || 'nobody on record'}.`));
    if (r.oldText) out.append(el('p', 'small', `Replaced: “${r.oldText}”`));
  });
  return [pick, out];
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
    note.append(document.createTextNode(`Text only · ${hidden.map(([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`).join(', ')} on the real page ${hidden.length === 1 && hidden[0][0] === 1 ? 'is' : 'are'} not shown · `));
    const a = el('a', undefined, 'open the page'); a.href = `/wiki/pages/viewpage.action?pageId=${page.id}`; a.target = '_blank'; a.rel = 'noopener';
    note.append(a);
    doc.append(note);
  }
  // The one affordance the page needs: every sentence answers "where did this come from" on a click.
  if (boardMode.kind === 'read' && data?.receipts.length) doc.append(el('p', 'doc-note', 'Click any sentence for its receipt: who proposed it, who approved it, and from when.'));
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
    if (ticks) { const t = el('input'); t.type = 'checkbox'; t.checked = ticks.has(i); t.className = 'tick'; t.addEventListener('change', () => { if (t.checked) ticks.add(i); else ticks.delete(i); }); wrap.append(t); }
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
    for (const { c, i } of gone) { const w = el('div', 'changed removed'); w.id = `change-${i}`; w.append(el('p', 'sentence', c.oldText ?? c.newText), el('p', 'was', 'the page moved on since this was proposed; rebase it to see it in place')); doc.append(w); }
  }
  return doc;
}
function receiptCard(): HTMLElement | null {
  if (!picked || !data) return null;
  const card = el('div', 'rail-block');
  card.append(el('p', 'label', 'This sentence'), el('q', 'picked-q', picked.text));
  const r = blame(data.receipts, picked.text);
  if (!r) card.append(el('p', 'small', 'No receipt: it predates the app or was edited outside a proposal.'));
  else {
    card.append(el('p', undefined, `Version ${r.version}, merged ${when(r.mergedAt)} by ${r.mergedBy}, effective ${longDate(r.effectiveDate)}.`));
    card.append(el('p', 'small', `Proposed by ${r.proposedBy}. Approved by ${r.approvedBy.map((a) => `${a.name} (${a.role}, ${when(a.at)})`).join(', ') || 'nobody on record'}.`));
    if (r.oldText) card.append(el('p', 'small', `Replaced: “${r.oldText}”`));
  }
  card.append(button('Close', () => { picked = null; render(); }, 'link'));
  return card;
}
function boardView(): HTMLElement[] {
  const board = el('div', 'board');
  const nav = el('nav', 'board-nav');
  nav.append(el('p', 'label', 'Pages with proposals'));
  for (const row of pagesList) {
    const b = button(row.title, async () => { pageId = row.pageId; picked = null; if (!demo()) await reload(); const open = data?.proposals.find((p) => !p.merged && !p.held); boardMode = open ? { kind: 'proposal', id: open.id } : { kind: 'read' }; render(); }, `nav-row${row.pageId === pageId ? ' on' : ''}`);
    b.append(el('span', 'small', row.open ? `${row.open} open` : 'none open'));
    nav.append(b);
  }
  if (!pagesList.length) nav.append(el('p', 'small muted', 'No page has a proposal yet. Open Proposals under a page title to start one.'));
  board.append(nav);
  if (!data) { board.append(el('div', 'doc-wrap'), el('div', 'rail')); return [board]; }
  const page = data.page;
  const wrap = el('div', 'doc-wrap');
  const ticks = boardMode.kind === 'propose' ? new Set<number>((draft?.changes ?? []).map((_, i) => i)) : undefined;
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
  const picker = el('div', 'rail-block');
  picker.append(el('p', 'label', `${page.title} · version ${page.version} in force`));
  const modes = el('div', 'modes');
  modes.append(button('Read', () => { boardMode = { kind: 'read' }; render(); }, `tab${boardMode.kind === 'read' ? ' on' : ''}`));
  for (const p of data.proposals.filter((x) => !x.held)) modes.append(button(p.merged ? `${p.title} · merged` : p.title, () => { boardMode = { kind: 'proposal', id: p.id }; picked = null; render(); }, `tab${boardMode.kind === 'proposal' && boardMode.id === p.id ? ' on' : ''}`));
  modes.append(button('Propose from my draft', () => { boardMode = { kind: 'propose' }; picked = null; draft = null; render(); }, `tab${boardMode.kind === 'propose' ? ' on' : ''}`));
  picker.append(modes);
  if (boardMode.kind === 'proposal') picker.append(button('Print for approvers outside Confluence', () => window.print(), 'link'));
  rail.append(picker);
  const receipt = receiptCard();
  if (receipt) rail.append(receipt);
  if (boardMode.kind === 'proposal') {
    const id = boardMode.id;
    const p = data.proposals.find((x) => x.id === id);
    if (p) rail.append(...proposalRail(p));
  } else if (boardMode.kind === 'propose') {
    rail.append(...proposeRail(ticks as Set<number>));
  } else {
    rail.append(readReceipts(), decisionsBlock(), audienceBlock(), exportBlock(), channelsMine());
  }
  board.append(rail);
  return [board];
}
// Must read: the owner names who has to read this policy; the block then says who has, and who has not.
// Decisions made in Jira that someone picked as touching this page. Petal for Jira wrote them; nothing is inferred.
function decisionsBlock(): HTMLElement {
  const block = el('div', 'rail-block');
  const list = data!.decisions ?? [];
  block.append(el('p', 'label', `Decisions touching this page · ${list.length}`));
  if (!list.length) block.append(el('p', 'small', 'None picked. In Jira, a decision’s Touches can name this page.'));
  for (const d of list.slice(-5).reverse()) {
    const p = el('p', 'small');
    const a = el('a', undefined, d.issueKey); a.href = `${siteUrl}/browse/${d.issueKey}`; a.target = '_blank'; a.rel = 'noopener';
    p.append(a, document.createTextNode(` · ${d.text} · picked by ${d.by} · ${longDate(d.at.slice(0, 10))}`));
    block.append(p);
  }
  if (list.length) block.append(el('p', 'small', 'Propose from my draft if the page has to change; otherwise the owner says it is unaffected on the issue.'));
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
  } else block.append(el('p', 'small', 'Nobody named yet. Name who must read this policy, and the board lists who has not.'));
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
// Review cycle: a date the policy must be reviewed by, shown plainly, overdue when past.
function reviewBlock(): HTMLElement {
  const block = el('div', 'rail-block');
  const r = data!.review;
  const today = new Date().toISOString().slice(0, 10);
  block.append(el('p', 'label', 'Review due'));
  if (r) block.append(el('p', r.dueDate < today ? 'error' : undefined, `${longDate(r.dueDate)}${r.dueDate < today ? ' · overdue' : ''} · set by ${r.by}`));
  else block.append(el('p', 'small', 'No review date set.'));
  const input = el('input'); input.type = 'date'; input.value = r?.dueDate ?? '';
  const set = button('Save', async () => { if (demo()) { data!.review = input.value ? { dueDate: input.value, by: data!.me.displayName } : null; render(); return; } const res = (await invoke('reviewDue', { pageId, dueDate: input.value || null })) as { review: Data['review'] }; data!.review = res.review; render(); }, 'link');
  const row = el('div', 'compose-actions'); row.append(input, set);
  block.append(row);
  return block;
}
// The audit register: every receipt, every read, the audience and the review date, as a CSV the auditor keeps.
function exportBlock(): HTMLElement {
  const block = el('div', 'rail-block');
  block.append(el('p', 'label', 'Audit register'));
  block.append(button('Download CSV', () => {
    const q = (s: unknown): string => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows: string[][] = [['type', 'page', 'version', 'sentence', 'replaced', 'proposed by', 'approved by', 'merged by', 'merged at', 'effective', 'person', 'read version', 'read at']];
    for (const r of data!.receipts) rows.push(['receipt', data!.page.title, String(r.version), r.newText, r.oldText ?? '', r.proposedBy, r.approvedBy.map((a) => `${a.name} (${a.role}, ${a.at})`).join('; '), r.mergedBy, r.mergedAt, r.effectiveDate ?? 'on merge', '', '', '']);
    for (const [id, a] of Object.entries(data!.acks ?? {})) rows.push(['read', data!.page.title, String(data!.page.version), '', '', '', '', '', '', '', `${a.name} (${id})`, String(a.version), a.at]);
    for (const p of data!.audience ?? []) rows.push(['must read', data!.page.title, String(data!.page.version), '', '', '', '', '', '', '', p.name, (data!.acks ?? {})[p.accountId] ? String((data!.acks ?? {})[p.accountId].version) : 'never', '']);
    if (data!.review) rows.push(['review due', data!.page.title, String(data!.page.version), '', '', '', '', '', '', data!.review.dueDate, data!.review.by, '', '']);
    const csv = rows.map((r) => r.map(q).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `${data!.page.title.replace(/[^\w]+/g, '-')}-audit-register.csv`; a.click();
  }, 'link'));
  block.append(el('p', 'small', 'Receipts also sit on the page as a content property, so they stay if the app goes.'));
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
  const signing = field('Slack signing secret, for the way back in', 'password');
  const inbound = el('p', 'small muted', '');
  const show = (s: ChannelSettings): void => {
    status.textContent = `${s.slack ? 'Slack connected' : 'Slack not connected'} · ${s.teams ? 'Teams connected' : 'Teams not connected'} · ${s.signing ? 'signing secret set' : 'no signing secret, so nothing comes back in'}.`;
    inbound.textContent = s.inbound ? `One Slack app serves both apps. Paste this URL as the Slack app’s Interactivity request URL: ${s.inbound} · Petal for Jira's URL goes under Slash Commands, and the same signing secret is saved on both admin pages.` : '';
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
    if (failed.length) { status.textContent = `Saved, but the test post to ${failed.join(' and ')} failed. Check the URL.`; return; }
    slack.value = teams.value = signing.value = '';
    await refresh();
  });
  const disconnect = linkButton('Disconnect all', async () => { if (demo()) return; await invoke('channelSet', { slackUrl: '', teamsUrl: '', signingSecret: '' }); await refresh(); });
  const row = el('div', 'compose-actions'); row.append(save, disconnect);
  block.append(status, slack, teams, signing, row, inbound, el('p', 'small muted', 'Out: every proposal, approval, rewording, merge and scheduled publish posts one line to Slack and Teams. In: the Approve button on the Slack post approves as the paired reviewer.'), el('p', 'small muted', 'The signing secret is kept per Forge app, so it is pasted here and on Petal for Jira’s admin page. There is no shared store between two apps for a secret.'));
  void refresh();
  return block;
}
function channelsMine(): HTMLElement {
  const block = el('div', 'rail-block');
  block.append(el('p', 'label', 'Channels'));
  const status = el('p', 'small', demo() ? 'Slack connected · Teams connected · you are linked as U02ABCDEF.' : 'Checking…');
  const code = field('Pairing code from Slack, or your member ID', 'text');
  const found = el('p', 'small'); found.hidden = true;
  const show = (s: ChannelSettings): void => {
    status.textContent = `${s.slackUserId ? `You are linked as ${s.slackUserId}` : 'Your Slack is not linked'} · site webhooks: Slack ${s.slack ? 'set' : 'not set'}, Teams ${s.teams ? 'set' : 'not set'} (an admin's, under Settings → Policy review channels).`;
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
  block.append(status, found, code, row, el('p', 'small muted', 'Press Approve in Slack once; it answers with a 6-character code. Type the code here and that approval is recorded. Already linked in Petal for Jira? Paste the same member ID. Nothing is matched by name or email.'));
  void refresh();
  return block;
}

// The proposal's status, the reviewer's own action, sign-offs and the merge, as rail blocks.
function proposalRail(p: Proposal): HTMLElement[] {
  const page = data!.page;
  const me = data!.me;
  const { approved, pending, ready, objected } = reviewState(p) as { approved: Reviewer[]; pending: Reviewer[]; ready: boolean; objected: Reviewer[] };
  const out: HTMLElement[] = [];
  const stateText = p.merged ? `Merged as version ${p.merged.version}`
    : p.scheduled ? (p.scheduled.error ? 'Publish stopped' : `Approved · publishes ${longDate(p.scheduled.at)}`)
    : p.stale ? `Needs a rebase onto version ${page.version}`
    : objected.length ? `Objection from ${objected.map((r) => r.role).join(' and ')}`
    : ready ? `Ready to merge · effective ${longDate(p.effectiveDate)}`
    : `Waiting on ${pending.map((r) => r.role).join(' and ')}`;
  const status = el('div', 'rail-block status');
  status.append(el('p', 'label', 'Status'), el('h2', 'rail-title', stateText));
  // One fact per row, labelled, so the block scans instead of reading as a sentence.
  const kv = el('dl', 'kv');
  const row = (k: string, v: string | HTMLElement): void => { kv.append(el('dt', undefined, k)); const dd = el('dd'); if (typeof v === 'string') dd.textContent = v; else dd.append(v); kv.append(dd); };
  row('By', `${p.author} · ${when(p.createdAt)} · revision ${p.revision}`);
  if (p.reason) row('Why', p.reason);
  row('Effective', longDate(p.effectiveDate));
  const jump = el('span', 'jumps');
  p.changes.forEach((c, i) => { const under = page.blocks.find((b) => b.text === (c.oldText ?? c.after))?.heading; const a = el('a', undefined, `${under ? under + ' · ' : ''}${(c.newText || c.oldText || '').slice(0, 42)}${(c.newText || c.oldText || '').length > 42 ? '…' : ''}`); a.href = `#change-${i}`; a.addEventListener('click', (e) => { e.preventDefault(); document.getElementById(`change-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); jump.append(a); });
  row(`${p.changes.length} change${p.changes.length === 1 ? '' : 's'}`, jump);
  status.append(kv);
  out.push(status);
  const mine = p.reviewers.find((r) => r.accountId === me.accountId);
  const note = el('p', 'small');
  const myObjection = p.objections?.[me.accountId];
  if (mine && !p.merged && !p.held && (myObjection || pending.some((r) => r.accountId === me.accountId))) {
    const box = el('div', 'rail-block review');
    box.append(el('p', 'label', `Your sign-off · ${mine.role}`), el('p', undefined, myObjection ? `You objected: “${myObjection.reason}” · ${when(myObjection.at)}. The merge waits on you.` : `${approved.map((r) => r.role).join(', ') || 'Nobody'} approved. ${pending.map((r) => r.role).join(' and ')} still pending.`));
    const read = p.changes.filter((_, i) => seen.has(`${p.id}:${i}`)).length;
    const allRead = read >= p.changes.length;
    const approveButton = button(allRead ? `Approve revision ${p.revision} ✓` : `Approve · ${read} of ${p.changes.length} read`, async () => { const err = await act('approve', { proposalId: p.id }, () => { if (p.objections) delete p.objections[me.accountId]; p.approvals[me.accountId] = { name: me.displayName, revision: p.revision, at: new Date().toISOString() }; }); if (err) note.textContent = err; }, myObjection ? 'button' : 'button primary');
    approveButton.disabled = !allRead;
    if (!allRead) box.append(el('p', 'small', 'Scroll past each marked change to approve.'));
    // The no: one line of reason. It drops your approval, holds the merge and tells the proposer on the page.
    const objectForm = el('div', 'compose form'); objectForm.style.display = 'none';
    const reason = el('textarea'); reason.rows = 2; reason.placeholder = 'Why not, in one line';
    const send = button('Object', async () => { const err = await act('object', { proposalId: p.id, reason: reason.value.trim() }, () => { p.objections = { ...(p.objections ?? {}), [me.accountId]: { name: me.displayName, role: mine.role, reason: reason.value.trim(), at: new Date().toISOString() } }; delete p.approvals[me.accountId]; }); if (err) note.textContent = err; }, 'button');
    const objectRow = el('div', 'compose-actions'); objectRow.append(send, button('Cancel', () => { objectForm.style.display = 'none'; }, 'link'));
    objectForm.append(reason, objectRow);
    const actions = el('div', 'compose-actions');
    if (myObjection) actions.append(button('Withdraw my objection', async () => { const err = await act('withdrawObjection', { proposalId: p.id }, () => { if (p.objections) delete p.objections[me.accountId]; }); if (err) note.textContent = err; }, 'button primary'), approveButton);
    else actions.append(approveButton, button('Object', () => { objectForm.style.display = ''; reason.focus(); }, 'link'));
    box.append(actions, objectForm, note);
    out.push(box);
  }
  const signs = el('div', 'rail-block');
  signs.append(el('p', 'label', `Sign-offs · ${approved.length} of ${p.reviewers.length}`));
  for (const r of p.reviewers) { const a = p.approvals[r.accountId]; const row = el('p', 'sign-row'); row.append(avatar(r.name), document.createTextNode(` ${r.name} · ${r.role} · `), el('span', a?.revision === p.revision ? 'ok' : 'small', a?.revision === p.revision ? `approved ${when(a.at)}` : a ? `approved revision ${a.revision}, not this one` : 'pending')); signs.append(row); }
  out.push(signs);
  const merge = el('div', 'rail-block');
  merge.append(el('p', 'label', p.merged ? 'Merged' : 'Merge'));
  const mnote = el('p', 'small');
  if (p.merged) merge.append(el('p', undefined, `Version ${p.merged.version} · by ${p.merged.by}`));
  else if (p.scheduled) {
    merge.append(el('p', 'small', p.scheduled.error ? `Scheduled publish stopped: ${p.scheduled.error}` : `Writes version ${p.baseVersion + 1} on ${longDate(p.scheduled.at)}.`));
    merge.append(button('Cancel the scheduled publish', async () => { const err = await act('unschedule', { proposalId: p.id }, () => { p.scheduled = null; }); if (err) mnote.textContent = err; }, 'link'));
  } else if (p.stale) merge.append(button(`Rebase onto version ${page.version}`, async () => { const err = await act('rebase', { proposalId: p.id }, () => { p.baseVersion = page.version; p.stale = false; p.revision += 1; p.approvals = {}; }); if (err) mnote.textContent = err; }));
  else {
    const future = isFuture(p.effectiveDate);
    const b = button(ready ? (future ? `Approve the merge · publishes ${longDate(p.effectiveDate)}` : `Merge as version ${p.baseVersion + 1}`) : `Awaiting ${pending.map((r) => r.role).join(' and ') || 'review'}`, async () => {
      const err = await act('merge', { proposalId: p.id, tzOffsetMinutes: new Date().getTimezoneOffset() }, () => {
        if (future) p.scheduled = { at: p.effectiveDate as string, by: me.displayName, byId: me.accountId };
        else { p.merged = { version: p.baseVersion + 1, at: new Date().toISOString(), by: me.displayName }; data!.page.version = p.baseVersion + 1; }
      });
      if (err) mnote.textContent = err;
    }, 'button primary');
    b.disabled = !ready;
    merge.append(b);
  }
  merge.append(mnote);
  out.push(merge);
  return out;
}
// Propose from the draft: the page shows the draft's sentences in place with a tick each; the rail holds the rest.
function proposeRail(ticks: Set<number>): HTMLElement[] {
  const page = data!.page;
  if (!draft) { setTimeout(() => void loadDraft(), 0); return [el('p', 'small', 'Reading your unpublished draft…')]; }
  const out: HTMLElement[] = [];
  const head = el('div', 'rail-block');
  head.append(el('p', 'label', 'Propose'), el('p', undefined, draft.changes.length ? `${draft.changes.length} change${draft.changes.length === 1 ? '' : 's'} in your draft, marked on the page.` : (draft.error ?? 'No unpublished edits yet. Edit the page as usual, close without publishing, and come back.')));
  out.push(head);
  const form = el('div', 'rail-block form');
  const title = el('input'); title.placeholder = 'Title, one line';
  const why = el('input'); why.placeholder = 'Why, one line; it goes into the page history';
  const effective = el('input'); effective.type = 'date';
  const wrap = (name: string, field: HTMLElement): HTMLLabelElement => { const l = el('label', undefined, name); l.append(field); return l; };
  const reviewers: Reviewer[] = demo() ? REVIEWERS.map((r) => ({ ...r })) : [];
  const chosen = el('div', 'reviewers');
  const drawChosen = (): void => { chosen.replaceChildren(); for (const r of reviewers) { const chip = el('span', 'chip'); const role = el('input', 'role'); role.value = r.role; role.placeholder = 'Role'; role.addEventListener('input', () => { r.role = role.value; }); chip.append(document.createTextNode(`${r.name} · `), role, button('×', () => { reviewers.splice(reviewers.indexOf(r), 1); drawChosen(); }, 'link')); chosen.append(chip); } if (!reviewers.length) chosen.append(el('span', 'small', 'No reviewers yet')); };
  drawChosen();
  const search = el('input'); search.placeholder = 'Add a reviewer by name';
  const results = el('div', 'results');
  search.addEventListener('input', async () => {
    const q = search.value.trim(); results.replaceChildren(); if (q.length < 2) return;
    const seq = ++searchSeq;
    const found = demo() ? REVIEWERS.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => ({ accountId: r.accountId, displayName: r.name })) : ((await invoke('users', { query: q })) as { users: { accountId: string; displayName: string }[] }).users;
    if (seq !== searchSeq) return; results.replaceChildren();
    const seen = new Set<string>();
    for (const u of found) { if (seen.has(u.accountId)) continue; seen.add(u.accountId); results.append(button(u.displayName, () => { if (!reviewers.some((r) => r.accountId === u.accountId)) reviewers.push({ name: u.displayName, accountId: u.accountId, role: '' }); drawChosen(); results.replaceChildren(); search.value = ''; }, 'link')); }
    if (!seen.size) results.append(el('span', 'small', 'Nobody found by that name'));
  });
  const who = el('div', 'who-reviews'); who.append(chosen, search, results);
  const message = el('textarea'); message.rows = 2; message.value = `A change to ${page.title} needs your review.`;
  const note = el('p', 'small');
  form.append(wrap('Title', title), wrap('Why', why), wrap('Effective from', effective), wrap('Reviewers', who), wrap('Message to reviewers', message));
  form.append(button('Open the proposal', async () => {
    const list = (draft as { changes: Change[] }).changes.filter((_, i) => ticks.has(i));
    if (!list.length) { note.textContent = 'Nothing ticked.'; return; }
    if (!title.value.trim()) { note.textContent = 'Give it a title.'; return; }
    if (!reviewers.length) { note.textContent = 'Add at least one reviewer.'; return; }
    if (reviewers.length > 1 && reviewers.some((r) => r.accountId === data!.me.accountId)) { note.textContent = 'You are a reviewer on your own proposal. Review it alone, or name only other people.'; return; }
    const payload = { title: title.value.trim(), changes: list, reviewers: reviewers.map((r) => ({ ...r, role: r.role.trim() || 'Reviewer' })), effectiveDate: effective.value || null, reason: why.value.trim(), message: message.value.trim() };
    if (demo()) { const id = `1-${data!.proposals.length + 3}`; data!.proposals.push({ id, pageId: '1', baseVersion: page.version, author: data!.me.displayName, authorId: data!.me.accountId, revision: 1, approvals: {}, held: false, createdAt: new Date().toISOString(), merged: null, scheduled: null, ...payload }); boardMode = { kind: 'proposal', id }; draft = null; render(); return; }
    const result = (await invoke('propose', { pageId, ...payload })) as { error?: string; notified?: boolean; proposal?: Proposal };
    if (result.error) { note.textContent = result.error; return; }
    draft = null; await reload();
    boardMode = result.proposal ? { kind: 'proposal', id: result.proposal.id } : { kind: 'read' };
    render();
    if (!result.notified && payload.message) panel.prepend(el('p', 'error', 'The proposal is open, but the comment to the reviewers could not be posted. Tell them yourself.'));
  }, 'button primary'), note);
  out.push(form);
  return out;
}
// The byline popup: where this page's proposals stand, and the way to the board.
function popupView(): HTMLElement[] {
  document.body.classList.add('popup');
  const open = data!.proposals.filter((p) => !p.merged && !p.held);
  const row = el('div', 'popup-row');
  row.append(button(open.length ? `Open the board in a new tab · ${open.length} open` : 'Open the board in a new tab', () => void openBoard(), 'button primary'));
  const status = el('p', 'small', open.length ? open.map((p) => `${p.title}: ${reviewState(p).ready ? 'ready to merge' : `waiting on ${reviewState(p).pending.map((r) => r.role).join(' and ')}`}`).join(' · ') : `No open proposals · version ${data!.page.version} in force`);
  // One line for the read receipt: the popup has a fixed height, so the full box lives on the board.
  const v = data!.page.version; const mine = (data!.acks ?? {})[data!.me.accountId];
  const ack = mine?.version === v ? el('p', 'small ok', `✓ You read version ${v} on ${when(mine.at)}`) : button(`I’ve read version ${v}`, async () => { await act('ack', { version: v }, () => { data!.acks[data!.me.accountId] = { name: data!.me.displayName, version: v, at: new Date().toISOString() }; }); }, 'link');
  const decisions = data!.decisions?.length ?? 0;
  if (decisions) status.append(document.createTextNode(` · ${decisions} decision${decisions === 1 ? '' : 's'} from Jira touch${decisions === 1 ? 'es' : ''} this page`));
  return [row, status, ack];
}

function render(): void {
  if (surface === 'board') { panel.replaceChildren(el('p', 'crumbs', 'Policy review'), ...boardView()); return; }
  if (!data) return;
  if (surface === 'popup') { panel.replaceChildren(...popupView()); return; }
  const parts: HTMLElement[] = [...header()];
  if (view.kind === 'proposal') { const p = data.proposals.find((x) => x.id === (view as { id: string }).id); parts.push(...(p ? proposalView(p) : listView())); }
  else if (view.kind === 'propose') parts.push(...proposeView());
  else if (view.kind === 'blame') parts.push(...blameView());
  else parts.push(...listView());
  if (!demo() && data.proposals.length === 0 && view.kind === 'list') {
    const seed = button('Create a sample policy page in this space', async () => { seed.disabled = true; const r = (await invoke('seedSample', { spaceId })) as { id?: string; error?: string }; seed.textContent = r.error ?? `Created page ${r.id}. Open it and use Proposals there.`; });
    parts.push(seed);
  }
  const foot = el('div', 'foot');
  foot.append(el('span', 'small', `${data.receipts.length} receipt${data.receipts.length === 1 ? '' : 's'} on this page · version ${data.page.version} in force`), el('span', 'small', ''));
  parts.push(foot);
  panel.replaceChildren(...parts);
}

load().catch((error: Error) => panel.replaceChildren(el('p', 'error', `Couldn’t read this page. ${error.message} · reload to retry`)));
